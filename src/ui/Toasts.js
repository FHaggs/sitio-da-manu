// Avisos rápidos no topo da tela.
import { el } from './dom.js';

export class Toasts {
  constructor(root) {
    this.box = el('div', { class: 'toasts', 'aria-live': 'polite' });
    root.append(this.box);
  }

  show(text, { icon = '', tone = 'info', duration = 3400, title = '' } = {}) {
    const t = el('div', { class: `toast tone-${tone}` }, [
      icon ? el('span', { class: 'toast-icon', text: icon }) : null,
      el('div', { class: 'toast-body' }, [title ? el('b', { text: title }) : null, el('span', { text })]),
    ]);
    this.box.append(t);
    while (this.box.children.length > 4) this.box.firstChild.remove();
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 450);
    }, duration);
  }
}
