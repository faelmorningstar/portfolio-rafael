import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';

// Testa o controlador real com promessas de reprodução e visibilidade controladas.
class Target {
  constructor() { this.listeners = new Map(); this.attributes = new Map(); }
  addEventListener(name, callback) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(callback); }
  removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
  emit(name, event = {}) { for (const callback of this.listeners.get(name) ?? []) callback(event); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
}
class Video extends Target {
  paused = true; currentTime = 0; muted = false; loads = 0; requests = [];
  load() { this.loads++; }
  pause() { this.paused = true; }
  play() {
    this.paused = false;
    return new Promise((resolve, reject) => this.requests.push({ resolve, reject }));
  }
}
const document = new Target(), window = new Target(), observers = [], media = [];
document.hidden = false;
class Observer {
  constructor(callback) { this.callback = callback; observers.push(this); }
  observe(target) { this.target = target; }
  disconnect() { this.disconnected = true; }
}
const context = {
  exports: {}, document, window, IntersectionObserver: Observer,
  matchMedia: () => { const query = new Target(); query.matches = true; media.push(query); return query; },
};
vm.runInNewContext(ts.transpile(fs.readFileSync('lib/video-preview.ts', 'utf8'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }), context);
const attach = (game = false) => {
  const video = new Video(), button = new Target(), card = new Target(), details = game ? new Target() : null;
  if (details) details.open = false;
  card.closest = () => details;
  let state;
  const cleanup = context.exports.attachVideoPreview({ video, button, card, src: game ? '/videos/pixel-dash.mp4' : '/videos/ouldesign.mp4', onState: value => { state = value; } });
  return { video, button, card, details, cleanup, observer: observers.at(-1), media: media.at(-1), get state() { return state; } };
};
const show = (preview, visible = true) => preview.observer.callback([{ isIntersecting: visible }]);
const enter = preview => preview.card.emit('pointerenter', { pointerType: 'mouse' });
const flush = () => new Promise(setImmediate);
const play = async preview => { preview.button.emit('click'); preview.video.requests.at(-1).resolve(); await flush(); };

const first = attach(), second = attach(), game = attach(true);
for (const preview of [first, second, game]) {
  assert.equal(preview.video.getAttribute('src'), null); assert.equal(preview.video.loads, 0, 'Nenhum carregamento antes de pedir a prévia');
  show(preview);
}
game.button.emit('click'); assert.equal(game.video.getAttribute('src'), null, 'Jogos fechados não carregam nem por ativação artificial');
enter(first); assert.equal(first.video.getAttribute('src'), '/videos/ouldesign.mp4'); assert.equal(first.video.muted, true);
first.video.currentTime = 3;
enter(second); assert.equal(first.video.paused, true); assert.equal(first.video.currentTime, 0, 'Trocar de card rebobina o anterior');
first.video.requests[0].resolve(); second.video.requests[0].resolve(); await flush();
assert.equal(first.state.playing, false, 'Uma promessa antiga não reativa outro vídeo'); assert.equal(second.state.playing, true);
second.card.emit('pointerleave', { pointerType: 'mouse' }); assert.equal(second.state.playing, false); assert.equal(second.video.currentTime, 0);

for (const mode of ['touch', 'reduced']) {
  first.media.matches = false; first.media.emit('change');
  enter(first); first.card.emit('pointerenter', { pointerType: 'touch' });
  const before = first.video.requests.length;
  assert.equal(first.state.playing, false, `${mode}: não inicia por hover`);
  await play(first); assert.equal(first.video.requests.length, before + 1); assert.equal(first.state.playing, true, `${mode}: botão explícito funciona`);
  first.card.emit('pointerleave', { pointerType: 'touch' }); assert.equal(first.state.playing, true, 'Soltar o toque não interrompe a prévia manual');
  first.button.emit('click'); assert.equal(first.state.playing, false);
}
first.media.matches = true;
await play(first); first.video.currentTime = 4; show(first, false);
assert.equal(first.video.paused, true); assert.equal(first.video.currentTime, 0);
show(first); assert.equal(first.state.playing, false, 'Não retoma sozinho ao voltar à tela');
await play(first); document.hidden = true; document.emit('visibilitychange');
assert.equal(first.video.paused, true); assert.equal(first.video.currentTime, 0);
document.hidden = false; document.emit('visibilitychange'); assert.equal(first.state.playing, false);
await play(first); window.emit('blur'); assert.equal(first.state.playing, false);

game.details.open = true; game.details.emit('toggle'); await play(game);
assert.equal(game.video.getAttribute('src'), '/videos/pixel-dash.mp4');
game.details.open = false; game.details.emit('toggle'); assert.equal(game.video.paused, true); assert.equal(game.video.currentTime, 0);
game.cleanup(); assert.equal(game.video.getAttribute('src'), null, 'Fechar e desmontar a prévia libera a mídia');

first.button.emit('click'); first.video.requests.at(-1).reject(new Error('Playback blocked')); await flush();
assert.ok(first.state.error); assert.equal(first.state.playing, false);
await play(first); assert.equal(first.state.error, null, 'Permite tentar novamente');
first.video.emit('error'); assert.ok(first.state.error); assert.equal(first.video.paused, true);
first.button.emit('click'); show(first, false); first.video.requests.at(-1).resolve(); await flush();
assert.equal(first.state.playing, false, 'Sair da tela durante o carregamento cancela a reprodução');

first.cleanup(); second.cleanup();
assert.ok(observers.every(observer => observer.disconnected));
assert.ok([document, window, ...media, first.card, first.button, first.video, second.card, second.button, second.video, game.card, game.button, game.video, game.details].every(target => [...target.listeners.values()].every(listeners => !listeners.size)));
console.log('PASSOU: carregamento sob demanda; uma prévia por vez; promessas concorrentes; hover; toque/teclado/redução via botão; pausa e reinício; aba oculta; fora da tela; fechar JOGAR; falhas e descarte.');
