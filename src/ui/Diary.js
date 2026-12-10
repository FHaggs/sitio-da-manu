// Diário da Manu (missões), no canto superior direito.
import { el, esc } from './dom.js';

export class Diary {
  constructor(root) {
    this.el = el('div', { class: 'card diary interactive' });
    this.el.addEventListener('click', (e) => {
      if (e.target.closest('.diary-head')) this.el.classList.toggle('min');
    });
    root.append(this.el);
    this.sig = '';
  }

  update(sim) {
    const ms = sim.missions;
    const m = ms.current;
    const p = ms.progressInfo();
    const sig = `${ms.index}|${p ? p.value : ''}`;
    if (sig === this.sig) return;
    this.sig = sig;
    const e = ms.etapaInfo();
    const count = `Etapa ${e.etapa} · ${e.number}/${e.total}`;
    if (!m) {
      this.el.innerHTML = `
        <div class="diary-head"><span>📔 Diário da Manu</span><span class="diary-count">${count}</span></div>
        <div class="diary-mission done"><div class="diary-check">✓</div>
          <div><div class="diary-text">Diário completo! 🎉</div>
          <div class="diary-hint">O sítio vive do sol e da chuva, a agrofloresta e as abelhas dão frutas e mel, e a feira transforma o que sobra em melhorias. Agora é cuidar de tudo e manter a Saúde do Sítio lá no alto!</div></div>
        </div>`;
      return;
    }
    this.el.innerHTML = `
      <div class="diary-head"><span>📔 Diário da Manu</span><span class="diary-count" title="${esc(e.name)}">${count}</span></div>
      <div class="diary-mission">
        <div class="diary-check"></div>
        <div>
          <div class="diary-text">${esc(m.text)}</div>
          ${m.hint ? `<div class="diary-hint">${esc(m.hint)}</div>` : ''}
          ${p ? `<div class="diary-prog"><i style="width:${(p.value / p.target) * 100}%"></i></div><div class="diary-hint">${p.value} de ${p.target}</div>` : ''}
        </div>
      </div>
      ${ms.next ? `<div class="diary-next">Depois: ${esc(ms.next.text)}</div>` : ''}`;
  }

  flash() {
    this.el.classList.remove('flash', 'min');
    void this.el.offsetWidth;
    this.el.classList.add('flash');
  }
}
