"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DisplayText } from "./display-text";

export function CardDescription({ name, kind, children }: { name: string; kind: "project" | "game"; children: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const descriptionId = useId();
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const visible = expanded || hovered;
  const label = kind === "game" ? "Sobre o jogo" : "Sobre o projeto";
  useEffect(() => {
    const card = containerRef.current?.closest("article");
    if (!card) return;
    const media = matchMedia("(hover: hover) and (pointer: fine)");
    const enter = (event: Event) => { if (media.matches && (event as PointerEvent).pointerType === "mouse") setHovered(true); };
    const leave = () => setHovered(false);
    const change = () => { if (!media.matches) leave(); };
    card.addEventListener("pointerenter", enter, { passive: true }); card.addEventListener("pointerleave", leave, { passive: true });
    media.addEventListener("change", change);
    return () => { card.removeEventListener("pointerenter", enter); card.removeEventListener("pointerleave", leave); media.removeEventListener("change", change); };
  }, []);
  return <div className="card-description" ref={containerRef} data-visible={visible}>
    <button type="button" className="description-toggle display-type" aria-expanded={visible} aria-controls={descriptionId} aria-label={`${label}: ${name}`} onClick={() => {
      // A escolha explícita também permite fechar a descrição com o mouse parado no card.
      setExpanded(!visible); setHovered(false);
    }}><DisplayText>{label}</DisplayText></button>
    <p id={descriptionId} className="description-copy display-type" aria-hidden={!visible}><DisplayText>{children}</DisplayText></p>
  </div>;
}
