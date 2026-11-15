export type PreviewState = { playing: boolean; error: string | null };

// O coordenador também interrompe uma reprodução que ainda aguarda o navegador.
let activePreview: (() => void) | null = null;

export function attachVideoPreview({ video, button, card, src, onState }: {
  video: HTMLVideoElement;
  button: HTMLButtonElement;
  card: Element;
  src: string;
  onState: (state: PreviewState) => void;
}) {
  const media = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const details = card.closest("details");
  let disposed = false, visible = false, attempt = 0;
  const stop = () => {
    attempt++;
    video.pause();
    try { video.currentTime = 0; } catch { /* Ainda pode não haver metadados para rebobinar. */ }
    if (activePreview === stop) activePreview = null;
    if (!disposed) onState({ playing: false, error: null });
  };
  const fail = () => {
    stop();
    if (!disposed) onState({ playing: false, error: "Não foi possível reproduzir a prévia. Tente novamente." });
  };
  const start = async () => {
    if (disposed || !visible || document.hidden || (details && !details.open)) return;
    if (activePreview && activePreview !== stop) activePreview();
    activePreview = stop;
    const current = ++attempt;
    onState({ playing: false, error: null });
    // preload="none" e ausência de src evitam até a busca de metadados antes do uso.
    if (video.getAttribute("src") !== src) { video.setAttribute("src", src); video.load(); }
    video.muted = true;
    try {
      await video.play();
      if (disposed || activePreview !== stop) { video.pause(); return; }
      if (attempt === current) onState({ playing: true, error: null });
    } catch {
      if (!disposed && attempt === current) fail();
    }
  };
  const enter = (event: Event) => { if ((event as PointerEvent).pointerType === "mouse" && media.matches) void start(); };
  const leave = (event: Event) => { if ((event as PointerEvent).pointerType === "mouse") stop(); };
  const toggle = () => { if (activePreview === stop && !video.paused) stop(); else void start(); };
  const visibility = () => { if (document.hidden) stop(); };
  const close = () => { if (!details?.open) stop(); };
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) stop(); }, { threshold: .05 });
  observer.observe(card);
  onState({ playing: false, error: null });
  card.addEventListener("pointerenter", enter, { passive: true }); card.addEventListener("pointerleave", leave, { passive: true });
  button.addEventListener("click", toggle); video.addEventListener("error", fail); video.addEventListener("ended", stop);
  document.addEventListener("visibilitychange", visibility); window.addEventListener("blur", stop);
  media.addEventListener("change", stop); details?.addEventListener("toggle", close);
  return () => {
    stop(); disposed = true; observer.disconnect();
    card.removeEventListener("pointerenter", enter); card.removeEventListener("pointerleave", leave);
    button.removeEventListener("click", toggle); video.removeEventListener("error", fail); video.removeEventListener("ended", stop);
    document.removeEventListener("visibilitychange", visibility); window.removeEventListener("blur", stop);
    media.removeEventListener("change", stop); details?.removeEventListener("toggle", close);
    video.removeAttribute("src"); video.load();
  };
}
