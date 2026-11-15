import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// Executa o componente real para conferir estados independentes e o contrato acessível.
const require = createRequire(import.meta.url);
const compile = file => ts.transpile(fs.readFileSync(file, 'utf8'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX });
const display = { exports: {}, require };
vm.runInNewContext(compile('components/display-text.tsx'), display);
class Target {
  listeners = new Map();
  addEventListener(name, callback) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(callback); }
  removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
  emit(name, event) { for (const callback of this.listeners.get(name) ?? []) callback(event); }
}
let nextId = 0;
function mount(kind, mouse = true) {
  const card = new Target(), media = new Target(), container = { closest: () => card }, slots = [];
  media.matches = mouse;
  const id = `description-${++nextId}`;
  let index = 0, dirty = true, tree;
  const effects = [];
  const react = {
    useRef() { return slots[index++] ??= { current: container }; },
    useId: () => id,
    useState(initial) {
      const slot = index++;
      slots[slot] ??= { value: initial };
      return [slots[slot].value, value => { slots[slot].value = value; dirty = true; }];
    },
    useEffect(effect) {
      const slot = index++;
      if (!slots[slot]) { slots[slot] = {}; effects.push(() => { slots[slot].cleanup = effect(); }); }
    },
  };
  const context = { exports: {}, matchMedia: () => media, require: name => name === 'react' ? react : name.includes('display-text') ? display.exports : require(name) };
  vm.runInNewContext(compile('components/card-description.tsx'), context);
  const flush = () => {
    while (dirty) { dirty = false; index = 0; tree = context.exports.CardDescription({ kind, name: 'Exemplo', children: 'Descrição confirmada.' }); for (const effect of effects.splice(0)) effect(); }
  };
  flush();
  return {
    card, media, flush,
    get button() { return tree.props.children[0]; },
    get description() { return tree.props.children[1]; },
    get visible() { return tree.props['data-visible']; },
    cleanup() { for (const slot of slots) slot?.cleanup?.(); },
  };
}
const first = mount('project'), second = mount('game');
assert.equal(first.button.props.type, 'button');
assert.equal(first.button.props['aria-label'], 'Sobre o projeto: Exemplo');
assert.equal(second.button.props['aria-label'], 'Sobre o jogo: Exemplo');
assert.notEqual(first.description.props.id, second.description.props.id);
for (const item of [first, second]) {
  assert.equal(item.button.props['aria-controls'], item.description.props.id);
  assert.equal(item.button.props['aria-expanded'], false); assert.equal(item.description.props['aria-hidden'], true);
}
first.card.emit('pointerenter', { pointerType: 'mouse' }); first.flush();
assert.equal(first.visible, true); assert.equal(second.visible, false);
assert.equal(first.button.props['aria-expanded'], true); assert.equal(first.description.props['aria-hidden'], false);
first.card.emit('pointerleave'); first.flush(); assert.equal(first.visible, false);

// O navegador transforma Enter/Espaço no clique do botão nativo, sem controlar a prévia.
first.button.props.onClick(); first.flush(); assert.equal(first.visible, true); assert.equal(second.visible, false);
first.card.emit('pointerleave'); first.flush(); assert.equal(first.visible, true, 'A expansão explícita permanece aberta');
first.button.props.onClick(); first.flush(); assert.equal(first.visible, false);
first.card.emit('pointerenter', { pointerType: 'mouse' }); first.flush();
first.button.props.onClick(); first.flush(); assert.equal(first.visible, false, 'Fechar explicitamente funciona com o mouse parado');
first.card.emit('pointerleave'); first.card.emit('pointerenter', { pointerType: 'mouse' }); first.flush();
assert.equal(first.visible, true);
first.media.matches = false; first.media.emit('change'); first.flush(); assert.equal(first.visible, false);

const touch = mount('game', false);
touch.card.emit('pointerenter', { pointerType: 'touch' }); touch.flush(); assert.equal(touch.visible, false);
touch.button.props.onClick(); touch.flush(); assert.equal(touch.visible, true);
touch.card.emit('pointerleave'); touch.flush(); assert.equal(touch.visible, true);
touch.button.props.onClick(); touch.flush(); assert.equal(touch.visible, false);
for (const item of [first, second, touch]) {
  item.cleanup();
  assert.ok([...item.card.listeners.values(), ...item.media.listeners.values()].every(listeners => !listeners.size));
}
console.log('PASSOU: hover e saída; botão nativo para teclado/toque; abertura e fechamento; aria-expanded/controls/hidden; IDs e estados independentes; mudança de mídia; descarte.');
