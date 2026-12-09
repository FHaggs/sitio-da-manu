// Ajudantes pequenos para montar HTML.

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c != null) node.append(c);
  return node;
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const CONTROLS_HTML = `
  <div class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><div>andar (ou setas)</div>
  <div class="keys"><kbd>clique</kbd></div><div>andar até o lugar ou módulo</div>
  <div class="keys"><kbd>E</kbd><kbd>espaço</kbd></div><div>mexer no que está perto</div>
  <div class="keys"><kbd>arrastar</kbd></div><div>girar a câmera</div>
  <div class="keys"><kbd>rodinha</kbd></div><div>aproximar e afastar</div>
`;
