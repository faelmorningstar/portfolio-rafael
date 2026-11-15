import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// Exercita o controlador e o agendador reais com rede, relógio e quadros controlados.
const require = createRequire(import.meta.url);
const code = ts.transpile(fs.readFileSync('app/portfolio-effects.tsx', 'utf8'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX });
class Target {
  listeners = new Map(); attributes = new Map();
  addEventListener(name, callback) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(callback); }
  removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
  emit(name) { for (const callback of this.listeners.get(name) ?? []) callback(); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
}
function harness({ mobile = false, load = 'success', canvasSupport = true } = {}) {
  const frames = new Map(), timers = new Map(), observers = [], images = [], canvases = [], reasons = [];
  const document = new Target(); document.hidden = false;
  let time = 0, nextFrame = 0, nextTimer = 0, started = false, failDraw = false;
  class Canvas extends Target {
    constructor() {
      super(); this.operations = []; this.reads = 0; canvases.push(this);
      const operations = this.operations, owner = this;
      this.context = {
        fillRect(...args) { operations.push({ op: 'fill', args, color: this.fillStyle, time }); },
        drawImage(...args) { if (failDraw && owner === canvas) throw new Error('Falha simulada no desenho'); operations.push({ op: 'draw', args, time }); },
        getImageData(_x, _y, width, height) { owner.reads++; return { data: new Uint8ClampedArray(width * height * 4) }; },
        save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillText() {},
      };
    }
    getContext() { return canvasSupport ? this.context : null; }
  }
  const canvas = new Canvas(); document.createElement = () => new Canvas();
  class Image {
    naturalWidth = 1254; naturalHeight = 1254;
    constructor() { images.push(this); }
    decode() {
      if (load === 'throw') throw new Error('Falha síncrona simulada no decode');
      if (load === 'failure') return Promise.reject(new Error('Falha simulada no asset'));
      if (load === 'pending') return new Promise(resolve => { this.resolve = resolve; });
      return Promise.resolve();
    }
  }
  class Observer {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
  }
  const context = {
    exports: {}, require: name => name.includes('portfolio-motion') ? {} : require(name),
    document, Image, IntersectionObserver: Observer, performance: { now: () => time },
    matchMedia: () => ({ matches: mobile }),
    requestAnimationFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
    cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (callback, delay) => { timers.set(++nextTimer, { callback, due: time + delay }); return nextTimer; },
    clearTimeout: id => timers.delete(id),
  };
  vm.runInNewContext(code, context);
  const settings = context.exports.EFFECT_SETTINGS;
  const handle = context.exports.startIntroSequence({ canvas, source: settings.dragonSrc, duration: settings.introDuration, frameDuration: settings.introFrameDuration, maxDuration: settings.introMaxDuration, onStart: () => { started = true; }, onFinish: reason => reasons.push(reason) });
  const at = (value, render = true, runTimers = true) => {
    assert.ok(value >= time); time = value;
    if (runTimers) for (const [id, timer] of timers) if (timer.due <= time) { timers.delete(id); timer.callback(); }
    if (render) { const callbacks = [...frames.values()]; frames.clear(); for (const callback of callbacks) callback(time); }
  };
  return {
    canvas, canvases, frames, timers, images, observers, document, handle, reasons, at, settings,
    get started() { return started; },
    show() { for (const observer of observers) if (!observer.disconnected) observer.callback([{ isIntersecting: true }]); },
    resolve() { for (const image of images) image.resolve?.(); },
    fail() { failDraw = true; },
    assertClean() {
      assert.equal(frames.size, 0); assert.equal(timers.size, 0);
      assert.ok(observers.every(observer => observer.disconnected));
      assert.ok([...document.listeners.values()].every(listeners => !listeners.size));
    },
  };
}
const settle = () => new Promise(setImmediate);
for (const mobile of [false, true]) {
  const h = harness({ mobile }); await settle(); h.show();
  assert.equal(h.started, true); assert.equal(h.images.filter(image => image.src === '/dragao-abertura.webp').length, 1);
  assert.equal(h.canvas.width, mobile ? 600 : 900);
  const spriteDraws = () => h.canvas.operations.filter(op => op.op === 'draw' && op.args[0] === h.images[0]);
  assert.equal(h.canvas.operations[0].op, 'fill'); assert.equal(h.canvas.operations[0].color, '#000');
  assert.deepEqual(h.canvas.operations[0].args, [0, 0, h.canvas.width, h.canvas.height]);
  h.at(119); assert.equal(spriteDraws().length, 1);
  h.at(120); h.at(239); h.at(240); h.at(360); h.at(480); h.at(679);
  assert.deepEqual(spriteDraws().map(op => op.args.slice(1, 5)), [[0, 0, 627, 627], [627, 0, 627, 627], [0, 627, 627, 627], [627, 627, 627, 627]]);
  assert.deepEqual(spriteDraws().map(op => op.time), [0, 120, 240, 360]);
  assert.equal(h.canvas.operations.at(-1).time, 360, 'O último quadro permanece sem repetir até a dissolução');
  h.at(680); assert.equal(spriteDraws().length, 4);
  h.at(2500); h.at(3400); assert.deepEqual(h.reasons, ['complete']);
  assert.equal(h.canvases.reduce((sum, canvas) => sum + canvas.reads, 0), 2, 'Pixels lidos só na preparação');
  h.handle.skip(); assert.deepEqual(h.reasons, ['complete']); h.assertClean();

  const slow = harness({ mobile, load: 'pending' });
  slow.at(1500); assert.equal(slow.started, false); assert.equal(slow.reasons.length, 0);
  slow.resolve(); await settle(); slow.show();
  slow.at(1620); slow.at(4900); assert.deepEqual(slow.reasons, ['complete']); slow.assertClean();

  const skipLoading = harness({ mobile, load: 'pending' });
  skipLoading.handle.skip(); skipLoading.resolve(); await settle();
  assert.deepEqual(skipLoading.reasons, ['skip']); assert.equal(skipLoading.started, false);
  assert.equal(skipLoading.canvas.operations.length, 0, 'Decodificação tardia não reativa uma entrada pulada'); skipLoading.assertClean();

  const skipFrames = harness({ mobile }); await settle(); skipFrames.show(); skipFrames.at(120);
  const beforeSkip = skipFrames.canvas.operations.length;
  skipFrames.handle.skip(); skipFrames.at(4000);
  assert.equal(skipFrames.canvas.operations.length, beforeSkip); assert.deepEqual(skipFrames.reasons, ['skip']); skipFrames.assertClean();

  const broken = harness({ mobile, load: 'failure' }); await settle();
  assert.deepEqual(broken.reasons, ['asset-error']); broken.assertClean();
  const syncError = harness({ mobile, load: 'throw' });
  assert.deepEqual(syncError.reasons, ['asset-error']); syncError.assertClean();
  const noCanvas = harness({ mobile, canvasSupport: false });
  assert.deepEqual(noCanvas.reasons, ['render-error']); noCanvas.assertClean();

  const neverLoads = harness({ mobile, load: 'pending' }); neverLoads.at(8000);
  assert.deepEqual(neverLoads.reasons, ['timeout']); neverLoads.resolve(); await settle(); neverLoads.assertClean();

  const stalled = harness({ mobile }); await settle(); stalled.show(); stalled.at(8000, false);
  assert.deepEqual(stalled.reasons, ['timeout'], 'O limite funciona mesmo sem quadros de animação'); stalled.assertClean();

  const hidden = harness({ mobile }); await settle(); hidden.show();
  hidden.document.hidden = true; hidden.document.emit('visibilitychange');
  hidden.at(9000, false, false); hidden.document.hidden = false; hidden.document.emit('visibilitychange');
  assert.deepEqual(hidden.reasons, ['timeout'], 'Voltar à aba verifica o prazo mesmo com temporizador atrasado'); hidden.assertClean();

  const renderError = harness({ mobile }); await settle(); renderError.show(); renderError.fail(); renderError.at(120);
  assert.deepEqual(renderError.reasons, ['render-error']); renderError.assertClean();

  const unmounted = harness({ mobile, load: 'pending' }); unmounted.handle.dispose(); unmounted.resolve(); await settle();
  assert.equal(unmounted.reasons.length, 0); unmounted.assertClean();
}
console.log('PASSOU: quatro recortes/120ms/ordem/último quadro; preto integral; desktop/mobile; rede lenta; falha de asset; Pular durante carga e quadros; prazo sem RAF; aba oculta; falha de desenho; cancelamento e descarte.');
