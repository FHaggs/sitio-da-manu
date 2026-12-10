// Janela "Ciclos do sítio": quais ligações estão ativas e quais ciclos fecharam.
// Ligações de lugares que ainda não foram construídos aparecem com cadeado (🔒).
import { el, esc } from './dom.js';
import { LINKS, CYCLES, LINK_BY_ID, linkSources } from '../config/cycles.js';
import { MODULE_BY_ID } from '../config/modules.js';
import { resIcon } from '../config/resources.js';

export class CyclesPanel {
  constructor(root) {
    this.overlay = el('div', { class: 'overlay hidden' });
    this.overlay.addEventListener('pointerdown', (e) => {
      if (e.target === this.overlay) this.close();
    });
    const card = el('div', { class: 'card cycles', role: 'dialog', 'aria-label': 'Ciclos do sítio' });
    const head = el('div', {
      class: 'panel-head',
      html: `<div class="panel-icon">♻️</div>
        <div class="panel-title"><h2>Ciclos do sítio</h2>
        <p>Cada entrega da Manu liga um lugar ao outro. A ligação fica ativa por um dia e meio e depois esfria. A Saúde do Sítio é quantas ligações estão ativas entre os lugares já construídos: as que têm 🔒 só passam a contar depois da obra.</p></div>`,
    });
    head.append(el('button', { class: 'icon-btn small', 'aria-label': 'Fechar', text: '✕', onclick: () => this.close() }));
    this.content = el('div', { class: 'cycles-content' });
    card.append(head, this.content);
    this.overlay.append(card);
    root.append(this.overlay);
    this.timer = 0;
    this.html = '';
  }

  get isOpen() {
    return !this.overlay.classList.contains('hidden');
  }

  open() {
    this.overlay.classList.remove('hidden');
    this.timer = 0;
  }

  close() {
    this.overlay.classList.add('hidden');
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  update(dt, sim) {
    if (!this.isOpen) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.4;
    const now = sim.now;
    /** Lugares que ainda faltam construir para estas ligações existirem. */
    const missing = (links) => {
      const ids = new Set();
      for (const l of links) {
        if (!sim.isBuilt(l.to)) ids.add(l.to);
        const from = linkSources(l);
        if (!from.some((id) => sim.isBuilt(id))) ids.add(from[0]);
      }
      return [...ids].map((id) => MODULE_BY_ID[id].name);
    };
    const cycles = CYCLES.map((c) => {
      const need = missing(c.links.map((id) => LINK_BY_ID[id]));
      if (need.length) {
        return `<div class="cycle locked">
          <div class="cycle-top"><b>${esc(c.name)}</b><span class="badge">🔒</span></div>
          <div class="cycle-path">${esc(c.path)}</div>
          <div class="cycle-lock">Falta construir: ${esc(need.join(', '))}</div>
        </div>`;
      }
      const closed = sim.links.isClosed(c.id, now);
      const n = c.links.filter((id) => sim.links.isActive(id, now)).length;
      return `<div class="cycle ${closed ? 'closed' : ''}">
        <div class="cycle-top"><b>${esc(c.name)}</b><span class="badge">${closed ? 'fechado!' : `${n} de ${c.links.length}`}</span></div>
        <div class="cycle-path">${esc(c.path)}</div>
      </div>`;
    }).join('');
    const links = LINKS.map((l) => {
      const from = linkSources(l)
        .map((id) => MODULE_BY_ID[id].icon)
        .join('/');
      const route = l.route ?? `${from} ${resIcon(l.res)} → ${MODULE_BY_ID[l.to].icon}`;
      const auto = l.how ? `<small>${esc(l.how)}</small>` : l.auto ? '<small>automática: acontece sozinha quando funciona</small>' : '';
      const need = missing([l]);
      if (need.length) {
        return `<div class="link locked">
          <span class="link-dot">🔒</span>
          <span class="link-route">${route}</span>
          <span class="link-text">${esc(l.text)}<small>construa: ${esc(need.join(', '))}</small></span>
          <span class="fresh"><i style="width:0%"></i></span>
        </div>`;
      }
      const f = sim.links.freshness(l.id, now);
      return `<div class="link ${f > 0 ? 'on' : ''}">
        <span class="link-dot">${f > 0 ? '✓' : ''}</span>
        <span class="link-route">${route}</span>
        <span class="link-text">${esc(l.text)}${auto}</span>
        <span class="fresh" title="quanto falta para esfriar"><i style="width:${(f * 100).toFixed(0)}%"></i></span>
      </div>`;
    }).join('');
    const html = `<div class="cycle-list">${cycles}</div><h3>Ligações</h3><div class="link-list">${links}</div>`;
    if (html !== this.html) {
      this.html = html;
      this.content.innerHTML = html;
    }
  }
}
