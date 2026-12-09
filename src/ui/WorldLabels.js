// Balões sobre os módulos ("🥚 3", "🪰 sujo") e números flutuantes ("+3 🥬").
import * as THREE from 'three';
import { el, esc } from './dom.js';

export class WorldLabels {
  constructor(root, game) {
    this.game = game;
    this.layer = el('div', { class: 'labels' });
    root.append(this.layer);
    this.v = new THREE.Vector3();
    this.items = [];
    for (const view of game.world.views.values()) {
      const b = el('button', { class: 'bubble hidden', 'aria-label': view.def.name, onclick: () => game.goToModule(view.id) });
      this.layer.append(b);
      this.items.push({ view, el: b, sig: null });
    }
  }

  toScreen(pos) {
    const c = this.game.camera;
    this.v.copy(pos).project(c);
    const r = this.game.canvas.getBoundingClientRect();
    return {
      x: (this.v.x * 0.5 + 0.5) * r.width,
      y: (-this.v.y * 0.5 + 0.5) * r.height,
      ok: this.v.z < 1 && Math.abs(this.v.x) < 1.15 && Math.abs(this.v.y) < 1.15,
    };
  }

  update(sim) {
    for (const it of this.items) {
      const m = sim.modules.get(it.view.id);
      const b = m?.bubble(sim) ?? null;
      const sig = b ? `${b.icon}|${b.text}|${b.tone}` : '';
      if (sig !== it.sig) {
        it.sig = sig;
        if (b) {
          it.el.className = `bubble tone-${b.tone}`;
          it.el.innerHTML = `<span class="b-icon">${b.icon}</span>${b.text ? `<b>${esc(b.text)}</b>` : ''}`;
        } else {
          it.el.className = 'bubble hidden';
        }
      }
      if (!b) continue;
      const p = this.toScreen(it.view.bubbleAnchor);
      it.el.style.visibility = p.ok ? 'visible' : 'hidden';
      if (p.ok) it.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  popup(text, worldPos, tone = 'gain') {
    const p = this.toScreen(worldPos);
    if (!p.ok) return;
    const n = el('div', { class: `popup ${tone}`, text });
    n.style.left = `${p.x}px`;
    n.style.top = `${p.y}px`;
    n.addEventListener('animationend', () => n.remove());
    this.layer.append(n);
  }
}
