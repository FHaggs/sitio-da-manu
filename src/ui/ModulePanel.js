// Painel de um módulo: estado, o que dá para pegar, o que dá para entregar e ações.
// Com o mouse, os botões respondem no "pointerdown" e cada parte só é redesenhada quando muda,
// assim um clique nunca se perde enquanto as barrinhas se atualizam.
// Com o dedo, o botão só responde ao soltar sem ter arrastado: arrastar em cima dele rola o painel.
import { el, esc } from './dom.js';
import { resIcon, resName } from '../config/resources.js';
import { clamp } from '../utils/math.js';

export class ModulePanel {
  constructor(root, game) {
    this.game = game;
    this.id = null;
    this.parts = {};
    this.el = el('div', { class: 'card panel hidden', role: 'dialog', 'aria-label': 'Módulo' });
    for (const name of ['head', 'problem', 'status', 'collect', 'deposit', 'actions', 'tip']) {
      this.parts[name] = { el: el('div', { class: `panel-${name}` }), html: null };
    }
    const body = el('div', { class: 'panel-body' }, ['problem', 'status', 'collect', 'deposit', 'actions', 'tip'].map((n) => this.parts[n].el));
    this.el.append(this.parts.head.el, body);
    root.append(this.el);

    const act = (target) => {
      const b = target.closest('button[data-act]');
      if (!b || b.disabled) return;
      this.onAct(b.dataset);
    };
    this.touch = null; // { id, x, y, data }: toque que pode virar um aperto de botão
    this.el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      if (e.pointerType === 'mouse') {
        e.preventDefault();
        act(e.target);
        return;
      }
      // guarda o que o botão faz: ele pode ser redesenhado antes do dedo sair
      this.touch = b.disabled ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, data: { ...b.dataset } };
    });
    this.el.addEventListener('pointermove', (e) => {
      const t = this.touch;
      if (t && t.id === e.pointerId && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) this.touch = null;
    });
    this.el.addEventListener('pointerup', (e) => {
      const t = this.touch;
      this.touch = null;
      if (t && t.id === e.pointerId && Math.hypot(e.clientX - t.x, e.clientY - t.y) <= 10) this.onAct(t.data);
    });
    this.el.addEventListener('pointercancel', () => (this.touch = null)); // o navegador começou a rolar
    this.el.addEventListener('click', (e) => {
      // só o teclado (Enter/Espaço) chega com detail 0: o "click" do mouse e do toque já foi tratado acima
      if (e.detail === 0) act(e.target);
      // no celular a descrição mostra só duas linhas: um toque abre o texto todo
      e.target.closest('.panel-title p')?.classList.toggle('clamp');
    });
  }

  get isOpen() {
    return this.id !== null;
  }

  open(id) {
    this.id = id;
    for (const p of Object.values(this.parts)) p.html = null;
    this.el.classList.remove('hidden');
    document.getElementById('ui')?.classList.add('panel-open');
    this.render();
    this.parts.status.el.parentElement.scrollTop = 0;
  }

  close() {
    this.id = null;
    this.touch = null;
    this.el.classList.add('hidden');
    document.getElementById('ui')?.classList.remove('panel-open');
  }

  onAct(d) {
    const g = this.game;
    if (d.act === 'close') g.closePanel();
    else if (d.act === 'collect') g.collect(this.id, d.res || null);
    else if (d.act === 'deposit') g.deposit(this.id, d.res || null);
    else if (d.act === 'action') g.moduleAction(this.id, d.id);
  }

  set(name, html) {
    const p = this.parts[name];
    if (p.html === html) return;
    p.html = html;
    p.el.innerHTML = html;
    p.el.classList.toggle('hidden', html === '');
  }

  render() {
    if (!this.isOpen) return;
    const sim = this.game.sim;
    const m = sim.modules.get(this.id);
    const def = m.def;
    const inv = sim.inventory;

    this.set(
      'head',
      `<div class="panel-icon">${def.icon}</div>
       <div class="panel-title"><h2>${esc(def.name)}</h2><p class="clamp" title="toque para ler tudo">${esc(def.desc)}</p></div>
       <button class="icon-btn small" data-act="close" aria-label="Fechar">✕</button>`,
    );

    const problem = m.problem();
    this.set('problem', problem ? `<span>${m.problemIcon?.() ?? '🪰'}</span><p>${esc(problem)}</p>` : '');

    this.set(
      'status',
      m
        .status(sim)
        .map(
          (s) => `<div class="st ${s.tone ? `tone-${s.tone}` : ''}">
            <div class="st-top"><span class="st-label">${esc(s.label)}</span><span class="st-value">${esc(s.value)}</span></div>
            ${s.bar != null ? `<div class="st-bar"><i style="width:${(clamp(s.bar, 0, 1) * 100).toFixed(1)}%"></i></div>` : ''}
          </div>`,
        )
        .join(''),
    );

    if (def.future) {
      this.set('collect', '');
      this.set('deposit', '');
      this.set('actions', '');
      this.set('tip', `<span>🚧</span><p>Chega na etapa ${def.future}. Por enquanto o terreno está só demarcado.</p>`);
      return;
    }

    // ---- pegar (o verbo muda: colher, ordenhar, peneirar…)
    const verb = m.collectVerb();
    const outs = m.outputKeys().map((r) => ({ r, n: m.available(r) }));
    const space = inv.space();
    const anyOut = outs.some((o) => o.n > 0);
    this.set(
      'collect',
      outs.length
        ? `<h3>${verb} <kbd>C</kbd></h3>
          ${outs
            .map(
              (o) => `<div class="row ${o.n ? '' : 'empty'}">
                <span class="ico">${resIcon(o.r)}</span><span class="nm">${esc(resName(o.r))}</span>
                <span class="amt">${o.n}</span>
                <button class="btn small" data-act="collect" data-res="${o.r}" ${o.n && space ? '' : 'disabled'}>${m.collectVerb(o.r)}</button>
              </div>`,
            )
            .join('')}
          ${outs.length > 1 ? `<button class="btn wide" data-act="collect" data-res="" ${anyOut && space ? '' : 'disabled'}>${verb} tudo</button>` : ''}
          ${anyOut && !space ? '<div class="act-hint warn">O carrinho está cheio.</div>' : ''}`
        : '',
    );

    // ---- entregar
    // coisas de etapas que ainda não chegaram (ex.: biofertilizante antes do biodigestor) ficam escondidas
    const ins = m.inputKeys().filter((r) => m.isSite || sim.resourceUnlocked(r) || m.store[r] > 0);
    const anyIn = ins.some((r) => inv.count(r) > 0 && m.inputSpace(r) > 0);
    this.set(
      'deposit',
      ins.length
        ? `<h3>Entregar <kbd>V</kbd></h3>
          ${ins
            .map((r) => {
              const have = inv.count(r);
              const ok = have > 0 && m.inputSpace(r) > 0;
              return `<div class="row ${have ? '' : 'empty'}">
                <span class="ico">${resIcon(r)}</span>
                <span class="nm">${esc(resName(r))}<small>aqui: ${esc(m.storedLabel(r))}</small></span>
                <span class="amt" title="no carrinho">🧺 ${have}</span>
                <button class="btn small" data-act="deposit" data-res="${r}" ${ok ? '' : 'disabled'}>Entregar</button>
              </div>`;
            })
            .join('')}
          ${ins.length > 1 ? `<button class="btn wide" data-act="deposit" data-res="" ${anyIn ? '' : 'disabled'}>Entregar tudo</button>` : ''}`
        : '',
    );

    this.set(
      'actions',
      m
        .actions(sim)
        .map(
          (a) => `<button class="btn ${a.primary ? 'sun' : 'secondary'} wide" data-act="action" data-id="${a.id}" ${a.enabled === false ? 'disabled' : ''}>${esc(a.label)}</button>
            ${a.hint ? `<div class="act-hint">${esc(a.hint)}</div>` : ''}`,
        )
        .join(''),
    );

    const tip = m.tip(sim);
    this.set('tip', tip ? `<span>💡</span><p>${esc(tip)}</p>` : '');
  }
}
