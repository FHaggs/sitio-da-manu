// Carrinho da Manu, na parte de baixo da tela.
import { el, esc } from './dom.js';
import { RESOURCES, resIcon, resName } from '../config/resources.js';

export class InventoryBar {
  constructor(root) {
    this.el = el('div', { class: 'card inv' });
    root.append(this.el);
    this.sig = '';
  }

  update(sim) {
    const inv = sim.inventory;
    const sig = `${JSON.stringify(inv.items)}|${inv.capacity}`;
    if (sig === this.sig) return;
    const first = this.sig === '';
    this.sig = sig;
    const slots = Object.keys(RESOURCES)
      .filter((r) => inv.count(r) > 0)
      .map(
        (r) => `<div class="slot" title="${esc(resName(r))}">
          <span class="slot-icon">${resIcon(r)}</span><span class="slot-n">${inv.count(r)}</span>
        </div>`,
      )
      .join('');
    const full = inv.space() === 0;
    this.el.innerHTML = `
      <div class="inv-head"><span>🧺 Carrinho</span><span class="inv-cap ${full ? 'full' : ''}">${inv.total}/${inv.capacity}</span></div>
      <div class="inv-slots">${slots || '<span class="inv-empty">vazio · colha alguma coisa no sítio</span>'}</div>
      <div class="inv-bar"><i style="width:${(inv.total / inv.capacity) * 100}%"></i></div>`;
    if (!first) {
      this.el.classList.remove('bump');
      void this.el.offsetWidth;
      this.el.classList.add('bump');
    }
  }
}
