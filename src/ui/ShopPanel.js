// Janela "Melhorias e automações": o que dá para comprar com as moedas da feira.
import { el, esc } from './dom.js';
import { UPGRADES } from '../config/economy.js';
import { MODULE_BY_ID } from '../config/modules.js';

const SECTIONS = [
  { kind: 'melhoria', title: 'Melhorias', text: 'Deixam o sítio maior.' },
  { kind: 'automacao', title: 'Automações', text: 'Levam as coisas sozinhas de um lugar para outro e mantêm as ligações ativas.' },
];

export class ShopPanel {
  constructor(root, game) {
    this.game = game;
    this.overlay = el('div', { class: 'overlay hidden' });
    this.overlay.addEventListener('pointerdown', (e) => {
      if (e.target === this.overlay) this.close();
    });
    const card = el('div', { class: 'card cycles shop', role: 'dialog', 'aria-label': 'Melhorias e automações' });
    const head = el('div', {
      class: 'panel-head',
      html: `<div class="panel-icon">🪙</div>
        <div class="panel-title"><h2>Melhorias e automações</h2>
        <p>As moedas vêm da banca da feira: os fregueses compram o que sobra no sítio. Aqui elas viram coisas novas para o sítio.</p></div>`,
    });
    head.append(el('button', { class: 'icon-btn small', 'aria-label': 'Fechar', text: '✕', onclick: () => this.close() }));
    this.content = el('div', { class: 'cycles-content' });
    this.content.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-buy]');
      if (btn && !btn.disabled) {
        game.buy(btn.dataset.buy);
        this.timer = 0;
        this.update(0, game.sim);
      }
    });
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

  item(u, sim) {
    const owned = sim.owned.has(u.id);
    const can = sim.canBuy(u.id);
    let note = '';
    if (owned && u.auto) note = `<small class="ok">funcionando · já levou ${sim.autoCount[u.id] ?? 0}</small>`;
    else if (owned) note = '<small class="ok">pronta!</small>';
    else if (can.reason === 'construir') note = `<small class="lock">🔒 construa antes: ${esc(can.missing.map((id) => MODULE_BY_ID[id].name).join(', '))}</small>`;
    else if (can.reason === 'moedas') note = `<small>faltam ${can.falta} 🪙</small>`;
    const label = owned ? '✓ comprado' : `${u.cost} 🪙`;
    return `<div class="shop-item ${owned ? 'owned' : ''} ${can.reason === 'construir' ? 'locked' : ''}">
      <span class="shop-icon">${u.icon}</span>
      <span class="shop-text"><b>${esc(u.name)}</b><span>${esc(u.desc)}</span>${note}</span>
      <button class="btn small ${can.ok ? 'sun' : 'secondary'}" data-buy="${u.id}" ${can.ok ? '' : 'disabled'}>${label}</button>
    </div>`;
  }

  update(dt, sim) {
    if (!this.isOpen) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.3;
    const feira = sim.isBuilt('feira');
    const top = `<div class="shop-coins"><span>No cofrinho</span><b>${sim.coins} 🪙</b></div>${
      feira ? '' : '<div class="shop-hint">🏪 Construa a banca da feira (perto da porteira) para começar a vender.</div>'
    }`;
    const sections = SECTIONS.map(
      (s) => `<h3>${s.title} <small>${esc(s.text)}</small></h3>
        ${UPGRADES.filter((u) => u.kind === s.kind)
          .map((u) => this.item(u, sim))
          .join('')}`,
    ).join('');
    const html = top + sections;
    if (html !== this.html) {
      this.html = html;
      this.content.innerHTML = html;
    }
  }
}
