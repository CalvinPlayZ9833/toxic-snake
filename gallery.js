import {h} from './common.js';
const ALL = {tank: ['The tank', 344, 240], cool: ['Cool side', 164, 190], warm: ['Warm side', 164, 190], score: ['On target', 164, 190], last: ['Last done', 164, 190], temps: ['Temperature graph', 344, 164], hums: ['Humidity graph', 344, 164], lamps: ['Lamps', 344, 164], quick: ['Quick log', 344, 164], range: ['Low and high', 344, 164]};
const app = window.snakeApp, open = new Set(app ? await app.list() : []);
if (!app) document.getElementById('how').textContent = 'These go on your desktop with the Toxic Snake app for Mac. This is how they look.';
for (const [name, [label, width, height]] of Object.entries(ALL)) {
  const kids = [h('iframe', {src: 'widget.html#' + name, width, height, title: label}), h('div', {}, h('h3', {}, label))];
  if (app) {
    const b = h('button', {}), show = on => { b.ariaPressed = on; b.textContent = on ? 'Remove' : 'Add'; b.ariaLabel = `${on ? 'Remove' : 'Add'} ${label}`; }; show(open.has(name));
    b.onclick = async () => show(await app.toggle(name, width, height)); kids[1].append(b);
  }
  document.getElementById('shelf').append(h('section', {}, ...kids));
}
