"use client";

import { useEffect, useId, useRef, useState } from "react";
import { attachVideoPreview, type PreviewState } from "../lib/video-preview";
import { DisplayText } from "./display-text";

export function VideoPreview({ name, src, poster, enabled = true, projectHref }: { name: string; src: string; poster: string; enabled?: boolean; projectHref?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null), buttonRef = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<PreviewState>({ playing: false, error: null });
  const [posterFailed, setPosterFailed] = useState(false);
  const videoId = useId();
  const previewLabel = state.playing ? "Pausar prévia" : "Reproduzir prévia";
  useEffect(() => {
    const video = videoRef.current, button = buttonRef.current, card = video?.closest("article");
    if (!enabled || !video || !button || !card) return;
    return attachVideoPreview({ video, button, card, src, onState: setState });
  }, [enabled, src]);
  return <div className="video-preview">
    <div className="preview-media">
      {/* O endereço só é associado ao vídeo quando a pessoa pede a reprodução. */}
      <video ref={videoRef} id={videoId} className={`preview-video${state.playing ? " is-playing" : ""}`} preload="none" muted playsInline loop aria-label={`Prévia de ${name}`} />
      {!state.playing && <span className="preview-name">{name}</span>}
      {/* A camada da capa volta em toda parada, inclusive ao sair do card com o mouse. */}
      {enabled && !posterFailed && <img className={`preview-poster${state.playing ? " is-hidden" : ""}`} src={poster} alt="" loading="lazy" decoding="async" onError={() => setPosterFailed(true)} />}
    </div>
    <div className="preview-actions">
      <button ref={buttonRef} type="button" className="parchment-link display-type preview-control" disabled={!enabled} aria-controls={videoId} aria-pressed={state.playing} aria-label={`${previewLabel} de ${name}`}><span className="parchment-label"><DisplayText>{previewLabel}</DisplayText></span></button>
      {/* O link é independente do botão e não recebe o controlador da prévia. */}
      {projectHref && <a className="parchment-link display-type project-open" href={projectHref} aria-label={`Abrir projeto ${name}`}><span className="parchment-label"><DisplayText>Abrir projeto</DisplayText> <span aria-hidden="true">↗</span></span></a>}
    </div>
    {state.error && <p className="preview-error" role="status">{state.error}</p>}
  </div>;
}
