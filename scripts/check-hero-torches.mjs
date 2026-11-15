import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// Executa os componentes reais com relógio, mídia e visibilidade controlados.
// Estes testes verificam o comportamento; a composição visual exige um navegador.
const require = createRequire(import.meta.url);
const compile = path => ts.transpile(fs.readFileSync(path, 'utf8'), {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
});
const helpers = { exports: {} };
vm.runInNewContext(compile('lib/portfolio-motion.ts'), helpers);

class Target {
  constructor(rect = { left: 0, top: 0, width: 500, height: 500 }) {
    this.rect = rect; this.listeners = new Map(); this.attributes = new Map();
  }
  addEventListener(name, callback) {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set());
    this.listeners.get(name).add(callback);
  }
  removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
  emit(name, event) { for (const callback of this.listeners.get(name) ?? []) callback(event); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  getBoundingClientRect() { return this.rect; }
  count(name) { return this.listeners.get(name)?.size ?? 0; }
}
class Canvas extends Target {
  getContext() {
    return {
      drawImage() {}, clearRect() {}, fillRect() {}, save() {}, restore() {},
      beginPath() {}, rect() {}, clip() {}, fillText() {},
      getImageData: (_x, _y, width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    };
  }
}
function harness(name, { reduced = false, touch = false, narrow = false, enabled = true, loaded = true } = {}) {
  const slots = [], pending = [], frames = new Map(), timers = new Map(), observers = [], queries = new Map();
  const hero = new Target(), layer = new Target(), photo = new Target(), canvas = new Canvas();
  photo.complete = loaded; photo.naturalWidth = loaded ? 460 : 0;
  const torches = [180, 800].map(left => {
    const svg = new Target({ left, top: 200, width: 80.96, height: 182.16 });
    svg.flame = new Target(); svg.support = new Target();
    svg.embers = Array.from({ length: 3 }, () => { const ember = new Target(); ember.setAttribute('opacity', '0'); return ember; });
    svg.querySelector = () => svg.flame; svg.querySelectorAll = () => svg.embers;
    return svg;
  });
  layer.closest = () => hero; layer.querySelectorAll = () => torches;
  layer.parentElement = { querySelector: () => photo };
  const rings = Array.from({ length: 4 }, () => new Target());
  const refs = name === 'HeroTorches' ? [layer] : name === 'HeroRings' ? [...rings] : [canvas];
  const document = new Target(), window = new Target();
  let focused = false, finished = false, playing = false, index = 0, dirty = true, nextFrame = 0, nextTimer = 0, time = 0, tree;
  document.hidden = false; document.createElement = () => new Canvas();
  document.querySelector = () => ({ focus: options => { assert.equal(options.preventScroll, true); focused = true; } });
  class Observer {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target) { this.target = target; }
    disconnect() { this.disconnected = true; }
  }
  const react = {
    useRef() { const slot = index++; return slots[slot] ??= { current: refs.shift() }; },
    useState(initial) {
      const slot = index++;
      slots[slot] ??= { value: initial };
      return [slots[slot].value, value => {
        const next = typeof value === 'function' ? value(slots[slot].value) : value;
        if (next !== slots[slot].value) { slots[slot].value = next; dirty = true; }
      }];
    },
    useEffect(effect, deps) {
      const slot = index++, previous = slots[slot];
      if (!previous || deps.some((value, i) => value !== previous.deps[i])) {
        pending.push(() => { previous?.cleanup?.(); slots[slot] = { deps, cleanup: effect() }; });
      }
    },
    useSyncExternalStore: () => reduced,
  };
  const matchMedia = query => {
    if (!queries.has(query)) {
      const media = new Target();
      media.matches = query.includes('reduced-motion') ? reduced
        : query.includes('pointer: fine') ? !touch && (!query.includes('min-width') || !narrow)
          : query.includes('max-width') ? narrow : true;
      queries.set(query, media);
    }
    return queries.get(query);
  };
  const context = {
    exports: {}, require: path => path === 'react' ? react : path.includes('portfolio-motion') ? helpers.exports : require(path),
    document, window, matchMedia, IntersectionObserver: Observer,
    Image: class { naturalWidth = 32; naturalHeight = 32; width = 32; height = 32; decode() { return Promise.resolve(); } },
    performance: { now: () => time },
    setTimeout: (callback, delay) => { timers.set(++nextTimer, { callback, due: time + delay }); return nextTimer; },
    clearTimeout: id => timers.delete(id),
    requestAnimationFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
    cancelAnimationFrame: id => frames.delete(id),
  };
  vm.runInNewContext(compile('app/portfolio-effects.tsx'), context);
  const props = { enabled, stageRef: { current: hero }, onFinishedChange: value => { finished = value; }, onPlayingChange: value => { playing = value; } };
  const flush = () => {
    let limit = 0;
    while (dirty) {
      assert.ok(limit++ < 20, 'O componente estabiliza sem renderizações infinitas');
      dirty = false; index = 0; tree = context.exports[name](props);
      for (const effect of pending.splice(0)) effect();
    }
  };
  const visible = value => { for (const observer of observers) if (!observer.disconnected) observer.callback([{ target: observer.target, isIntersecting: value }]); };
  const advance = (count = 1) => {
    for (let i = 0; i < count; i++) {
      const callbacks = [...frames.values()]; frames.clear(); time += 16.7;
      for (const [id, timer] of timers) if (timer.due <= time) { timers.delete(id); timer.callback(); }
      for (const callback of callbacks) callback(time);
      flush();
    }
  };
  const findButton = node => {
    if (!node || typeof node !== 'object') return undefined;
    if (node.type === 'button') return node;
    return [node.props?.children].flat().map(findButton).find(Boolean);
  };
  flush();
  return {
    hero, layer, photo, torches, document, window, frames, observers, queries, rings, flush, advance, visible,
    get tree() { return tree; }, get button() { return findButton(tree); },
    get finished() { return finished; }, get playing() { return playing; }, get focused() { return focused; },
    updateEnabled(value) { props.enabled = value; dirty = true; flush(); },
    updateReduced(value) { reduced = value; for (const [query, media] of queries) if (query.includes('reduced-motion')) media.matches = value; dirty = true; flush(); },
    cleanup() { for (const slot of slots) slot?.cleanup?.(); },
  };
}

const descendants = node => !node || typeof node !== 'object' ? [] : [node, ...[node.props?.children].flat().flatMap(descendants)];
for (const mode of ['desktop-normal', 'desktop-skip', 'mobile-normal', 'mobile-skip', 'reduced']) {
  const h = harness('IntroPortrait', { narrow: mode.startsWith('mobile'), reduced: mode === 'reduced' });
  if (mode === 'reduced') {
    assert.equal(h.finished, true); assert.equal(h.playing, false); assert.equal(h.button, undefined); assert.equal(h.frames.size, 0);
  } else {
    assert.equal(h.finished, false);
    assert.equal(h.button.props.children, 'Pular animação', 'Pular existe antes da decodificação dos assets');
    await new Promise(setImmediate); h.flush(); h.visible(true);
    assert.equal(h.button.props.children, 'Pular animação'); assert.equal(h.playing, true);
    if (mode.endsWith('skip')) { h.button.props.onClick(); h.flush(); assert.ok(h.focused); }
    else h.advance(240);
    assert.equal(h.finished, true); assert.equal(h.playing, false);
    assert.equal(h.button, undefined, 'Nenhum botão permanece após concluir ou pular a entrada');
    assert.equal(h.frames.size, 0);
  }
  const nodes = descendants(h.tree);
  assert.equal(nodes.find(node => node.type === 'img').props.src, '/rafael.png');
  assert.equal(nodes.find(node => node.props?.className === 'intro-cover').props.hidden, true, 'A foto fica exposta após a entrada');
  assert.equal(nodes.filter(node => node.type === 'button').length, 0);
  h.updateReduced(true); h.updateReduced(false); await new Promise(setImmediate); h.flush();
  assert.equal(h.playing, false, 'Mudar a preferência depois da entrada não reinicia a sequência');
  assert.equal(h.button, undefined);
  // O mesmo sinal que conclui a entrada habilita os efeitos do retrato.
  const torches = harness('HeroTorches', { enabled: h.finished, narrow: mode.startsWith('mobile'), touch: mode.startsWith('mobile'), reduced: mode === 'reduced' });
  assert.equal(torches.tree.props.hidden, false, 'A decoração recebe o estado final da foto');
  torches.cleanup();
  h.cleanup(); assert.equal(h.frames.size, 0);
}

const waiting = harness('HeroTorches', { loaded: false });
assert.equal(waiting.tree.props.hidden, true, 'A foto precisa ter carregado');
waiting.photo.complete = true; waiting.photo.naturalWidth = 460; waiting.photo.emit('load'); waiting.flush();
assert.equal(waiting.tree.props.hidden, false);
waiting.updateEnabled(false); assert.equal(waiting.tree.props.hidden, true); assert.equal(waiting.hero.count('pointermove'), 0); waiting.cleanup();

for (const mode of ['desktop', 'touch', 'narrow', 'reduced']) {
  const h = harness('HeroTorches', { touch: mode === 'touch', narrow: mode === 'narrow', reduced: mode === 'reduced' });
  assert.equal(h.tree.props['aria-hidden'], 'true');
  if (mode !== 'desktop') {
    assert.equal(h.hero.count('pointermove'), 0); assert.equal(h.frames.size, 0);
    assert.equal(h.layer.attributes.has('data-torch-motion'), false, 'A chama permanece estática');
    h.cleanup(); continue;
  }
  h.visible(true); h.advance();
  const move = (clientX, clientY, timeStamp) => h.hero.emit('pointermove', { pointerType: 'mouse', clientX, clientY, timeStamp });
  move(100, 230, 900); move(240, 230, 1000); h.advance(4);
  assert.notEqual(h.torches[0].flame.attributes.get('transform'), 'rotate(0 16 26)');
  assert.equal(h.torches[1].flame.attributes.get('transform'), 'rotate(0 16 26)', 'Só a chama próxima inclina');
  assert.ok(h.torches[0].embers.some(ember => Number(ember.attributes.get('opacity')) > 0));
  assert.ok(h.torches[1].embers.every(ember => ember.attributes.get('opacity') === '0'));
  assert.ok(Number(h.torches[0].flame.attributes.get('transform').match(/rotate\(([^ ]+)/)[1]) > 0, 'Movimento à direita inclina a chama à direita');
  move(500, 500, 2000); h.advance(150);
  assert.equal(h.frames.size, 0, 'Nenhum loop JS continua em repouso');
  assert.equal(h.torches[0].flame.attributes.get('transform'), 'rotate(0 16 26)');
  move(925, 230, 2900); move(810, 230, 3000); h.advance(4);
  assert.notEqual(h.torches[1].flame.attributes.get('transform'), 'rotate(0 16 26)');
  assert.ok(Number(h.torches[1].flame.attributes.get('transform').match(/rotate\(([^ ]+)/)[1]) < 0, 'Movimento à esquerda inclina a chama à esquerda');
  h.visible(false); assert.equal(h.frames.size, 0); assert.equal(h.hero.attributes.get('data-animation-paused'), 'true');
  h.visible(true); h.advance(120);
  move(240, 230, 4000); h.advance(2);
  h.document.hidden = true; h.document.emit('visibilitychange'); assert.equal(h.frames.size, 0);
  assert.equal(h.hero.attributes.get('data-animation-paused'), 'true');
  h.document.hidden = false; h.document.emit('visibilitychange'); h.advance(150);
  assert.equal(h.frames.size, 0);
  assert.ok(h.torches.every(torch => !torch.support.attributes.size), 'Os suportes nunca se movimentam');
  const media = [...h.queries.values()][0]; media.matches = false; media.emit('change');
  assert.equal(h.hero.count('pointermove'), 0); assert.equal(h.layer.attributes.has('data-torch-motion'), false);
  media.matches = true; media.emit('change'); assert.equal(h.hero.count('pointermove'), 1);
  h.cleanup(); assert.equal(h.frames.size, 0); assert.equal(h.hero.count('pointermove'), 0);
  assert.ok(h.observers.every(observer => observer.disconnected));
  assert.ok([...h.document.listeners.values(), ...h.window.listeners.values(), ...media.listeners.values()].every(listeners => !listeners.size));
}

const rings = harness('HeroRings');
rings.visible(true); rings.advance();
rings.hero.emit('pointermove', { pointerType: 'mouse', clientX: 440, clientY: 250, timeStamp: 1000 });
rings.hero.emit('pointermove', { pointerType: 'mouse', clientX: 440, clientY: 280, timeStamp: 1020 });
rings.advance(5); assert.ok(rings.rings[0].attributes.get('transform')?.startsWith('rotate('));
rings.updateEnabled(false); assert.equal(rings.hero.count('pointermove'), 0); assert.equal(rings.frames.size, 0); rings.cleanup();
console.log('PASSOU: entrada normal e Pular em desktop/mobile; foto exposta e botão removido ao terminar; tochas habilitadas; chama mais próxima; três brasas; retorno; pausa; modos estáticos; mudança de mídia; descarte; interação dos anéis.');
