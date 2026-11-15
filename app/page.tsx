"use client";

import { useRef, useState } from "react";
import { DisplayText } from "../components/display-text";
import { VideoPreview } from "../components/video-preview";
import { CardDescription } from "../components/card-description";
import { AnimatedEyeCursor, CodeRain, HeroRings, HeroTorches, HybridPortrait, IntroPortrait, MagicRings } from "./portfolio-effects";
import { useTrajectoryReveal } from "./use-trajectory-reveal";

// Os arquivos de prévia foram conferidos em public/videos.
const PROJECTS = [
  { name: "OulDesign", skill: "FRONT-END", tech: "HTML · CSS · JavaScript · Three.js", preview: "/videos/ouldesign.mp4", poster: "/videos/ouldesign.png", description: "Desenvolvi um site institucional para o estúdio, com um logotipo 3D interativo que reage ao movimento do cursor." },
  { name: "Quick Filler", skill: "PYTHON / APIs", tech: "Python · FastAPI · OCR · Docker", preview: "/videos/quick-filler.mp4", poster: "/videos/quick-filler.png", description: "Ferramenta que usa OCR para extrair texto de documentos e agilizar o preenchimento de formulários. Desenvolvi a API em Python com FastAPI." },
  { name: "Project Pixel", skill: "NEXT.JS / TYPESCRIPT", tech: "Next.js · TypeScript · Tailwind CSS", preview: null, description: "Protótipo de uma plataforma de aprendizagem com missões, projetos e mapa de competências. A navegação usa dados demonstrativos." },
];

// Os nomes dos jogos e os links de abertura compartilham os destinos confirmados.
const GAME_URLS = {
  pixelDash: "https://pixel-dash-rosy.vercel.app",
  pirateBattle: "https://pirate-battle-mu.vercel.app/",
};

function Hero() {
  const [introPlaying, setIntroPlaying] = useState(false);
  const [introFinished, setIntroFinished] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  return <section className="hero" id="inicio" aria-labelledby="hero-title">
    <CodeRain active={introPlaying} />
    <div className="hero-visual">
      <p className="orbit-motto">SOLVE ET COAGULA</p>
      <div className="portrait-stage" ref={stageRef}><HeroRings stageRef={stageRef} enabled={introFinished} /><IntroPortrait onPlayingChange={setIntroPlaying} onFinishedChange={setIntroFinished} /><HeroTorches enabled={introFinished} /></div>
      <p className="orbit-caption display-type"><DisplayText>Experiência · Código · Transformação</DisplayText></p>
    </div>
    <div className="hero-copy">
      <p className="eyebrow display-type"><DisplayText>Portfólio · 2026</DisplayText></p>
      <h1 id="hero-title" className="chrome-title"><DisplayText>Rafael Amaral Silva</DisplayText></h1>
      <p className="job-title display-type"><DisplayText>Desenvolvedor de Software Júnior</DisplayText></p>
      <nav className="hero-actions" aria-label="Acessos principais">
        <a className="parchment-link display-type" href="#projetos"><span className="parchment-label"><DisplayText>Projetos</DisplayText></span></a><a className="parchment-link display-type" href="#contato"><span className="parchment-label"><DisplayText>Contato</DisplayText></span></a>
      </nav>
    </div>
    <a className="scroll-cue" href="#trajetoria" aria-label="Ir para trajetória">↓</a>
  </section>;
}

function Trajectory() {
  const sectionRef = useTrajectoryReveal();
  return <section className="trajectory section-pad" id="trajetoria" aria-labelledby="trajectory-title" ref={sectionRef}>
    <h2 id="trajectory-title" className="sr-only">Trajetória</h2>
    <div className="trajectory-grid">
      <article className="trajectory-copy trajectory-solve"><h3 className="chrome-title" data-reveal="solve-title" data-reveal-order="0"><DisplayText>Solve</DisplayText></h3><p className="display-type" data-reveal="solve-copy" data-reveal-order="0"><DisplayText>O Serviço Social me ensinou a compreender pessoas, contextos e problemas reais. Questionar estruturas e reorganizar caminhos faz parte da minha forma de trabalhar.</DisplayText></p></article>
      <div className="rings-stage"><div className="trajectory-rings-reveal" data-reveal="rings" data-reveal-order="1"><MagicRings /></div><p className="display-type" data-reveal="phrase" data-reveal-order="2"><span className="trajectory-phrase-line"><DisplayText>Experiência humana +</DisplayText></span>{" "}<span className="trajectory-phrase-line"><DisplayText>conhecimento + tecnologia</DisplayText></span></p></div>
      <article className="trajectory-copy trajectory-coagula" data-reveal="copy" data-reveal-order="3"><h3 className="chrome-title"><DisplayText>Coagula</DisplayText></h3><p className="display-type"><DisplayText>Na tecnologia, integro essa experiência ao desenvolvimento de interfaces, Python, APIs e automações com IA. Hoje estudo Análise e Desenvolvimento de Sistemas e construo projetos para atuar como Desenvolvedor de Software Júnior.</DisplayText></p></article>
    </div>
  </section>;
}

function Projects() {
  const [active, setActive] = useState(1);
  return <section className="projects section-pad" id="projetos" aria-labelledby="projects-title">
    <header className="section-heading"><h2 id="projects-title" className="chrome-title"><DisplayText>Projetos</DisplayText></h2><p>Competências demonstradas em projetos reais</p><span className="heading-divider" aria-hidden="true" /></header>
    <div className="skill-stage" id="project-skill" aria-live="polite" aria-atomic="true"><p className="skill-word chrome-title" key={active}><DisplayText>{PROJECTS[active].skill}</DisplayText></p></div>
    <div className="project-grid">{PROJECTS.map((project, index) =>
      <article className={`project-tile ${active === index ? "is-active" : ""}`} key={project.name} onPointerEnter={(event) => { if (event.pointerType === "mouse") setActive(index); }}>
        {project.preview ? <VideoPreview name={project.name} src={project.preview} poster={project.poster} /> : <div className="project-media" role="img" aria-label={`Mídia de ${project.name} ainda não disponível`}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span></div>}
        <h3><DisplayText>{project.name}</DisplayText></h3>
        <CardDescription name={project.name} kind="project">{project.description}</CardDescription>
        <div className="project-divider" aria-hidden="true" /><p>{project.tech}</p>
        <button type="button" className="project-select" aria-pressed={active === index} aria-controls="project-skill" onFocus={() => setActive(index)} onClick={() => setActive(index)} aria-label={`Destacar competência de ${project.name}`}>
          <span aria-hidden="true">{active === index ? "Em destaque" : "Destacar competência"}</span><span aria-hidden="true">↗</span>
        </button>
      </article>
    )}</div>
  </section>;
}

function Games() {
  const [open, setOpen] = useState(false);
  return <section className="games section-pad" id="jogos" aria-labelledby="games-title">
    <h2 id="games-title" className="sr-only">Jogos</h2>
    {/* A expansão nativa mantém os links fora do foco enquanto o painel está fechado. */}
    <details className="games-disclosure" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="games-toggle">
        <span className="games-play chrome-title"><DisplayText>JOGAR</DisplayText></span>
        <span className="games-hide">Ocultar jogos</span>
      </summary>
      <div className="games-content">
        <div className="games-divider" aria-hidden="true" />
        <div className="games-grid">
          <article className="game-card">
            <VideoPreview name="Pixel Dash" src="/videos/pixel-dash.mp4" poster="/videos/pixel-dash.png" enabled={open} projectHref={GAME_URLS.pixelDash} />
            <h3><a href={GAME_URLS.pixelDash} className="chrome-title"><DisplayText>Pixel Dash</DisplayText></a></h3>
            <CardDescription name="Pixel Dash" kind="game">Arcade 2D em que você move um coletor espacial para capturar esferas de energia e desviar de destroços em partidas de 30 segundos.</CardDescription>
            <p>React · TypeScript · PixiJS</p>
          </article>
          <article className="game-card">
            <VideoPreview name="Pirate Battle" src="/videos/pirate-battle.mp4" poster="/videos/pirate-battle.png" enabled={open} projectHref={GAME_URLS.pirateBattle} />
            <h3><a href={GAME_URLS.pirateBattle} className="chrome-title"><DisplayText>Pirate Battle</DisplayText></a></h3>
            <CardDescription name="Pirate Battle" kind="game">Combate naval em que você conduz um navio e enfrenta inimigos com canhões frontais e laterais. Destrua embarcações para somar pontos e preserve o casco até o tempo acabar.</CardDescription>
            <p>React · TypeScript · PixiJS</p>
          </article>
        </div>
      </div>
    </details>
  </section>;
}

function Contact() {
  return <section className="contact section-pad" id="contato" aria-labelledby="contact-title">
    <div className="contact-grid"><div className="contact-copy"><h2 id="contact-title" className="chrome-title"><DisplayText>Contato</DisplayText></h2><p className="contact-support display-type"><DisplayText>Conheça meus projetos e acompanhe minha trajetória profissional.</DisplayText></p><div className="contact-actions">
      <a className="parchment-link display-type" href="https://www.linkedin.com/in/rafael-amaral-silva-dev/" target="_blank" rel="noreferrer"><span className="parchment-label"><DisplayText>LinkedIn</DisplayText></span><span className="sr-only"> (abre em nova aba)</span></a>
      <a className="parchment-link display-type" href="https://github.com/faelmorningstar" target="_blank" rel="noreferrer"><span className="parchment-label"><DisplayText>GitHub</DisplayText></span><span className="sr-only"> (abre em nova aba)</span></a>
    </div></div><HybridPortrait /></div>
    <footer><span>Rafael Amaral Silva</span><span>Desenvolvedor de Software Júnior</span></footer>
  </section>;
}

export default function Home() {
  return <><a className="skip-link" href="#projetos">Pular para projetos</a><main><AnimatedEyeCursor /><Hero /><Trajectory /><Projects /><Games /><Contact /></main></>;
}
