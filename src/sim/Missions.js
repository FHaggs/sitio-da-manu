// Diário da Manu: acompanha a missão atual e avisa quando é cumprida.
import { MISSIONS, ETAPAS } from '../config/missions.js';

function matches(cond, e) {
  if (cond.on !== e.type) return false;
  for (const k of ['module', 'res', 'action', 'id', 'kind']) {
    if (cond[k] == null) continue;
    const want = Array.isArray(cond[k]) ? cond[k] : [cond[k]];
    if (!want.includes(e[k])) return false;
  }
  return true;
}

export class Missions {
  constructor(sim) {
    this.sim = sim;
    this.index = 0;
    this.progress = 0;
    this.parts = {};
    sim.on('*', (e) => this.onEvent(e));
  }

  get current() {
    return MISSIONS[this.index] ?? null;
  }

  get next() {
    return MISSIONS[this.index + 1] ?? null;
  }

  get total() {
    return MISSIONS.length;
  }

  get done() {
    return this.index >= MISSIONS.length;
  }

  /** Em que etapa está o diário: { etapa, name, number (1, 2, 3…), total, first } */
  etapaInfo() {
    const m = this.current ?? MISSIONS[MISSIONS.length - 1];
    const list = MISSIONS.filter((x) => x.etapa === m.etapa);
    const start = MISSIONS.indexOf(list[0]);
    const number = this.done ? list.length : this.index - start + 1;
    return { etapa: m.etapa, name: ETAPAS[m.etapa] ?? '', number, total: list.length, first: !this.done && number === 1 };
  }

  /** Progresso da missão atual: { value, target } ou null. */
  progressInfo() {
    const m = this.current;
    if (!m) return null;
    if (m.stat) return { value: Math.min(this.sim.stats[m.stat] ?? 0, m.target), target: m.target };
    if (m.when && (m.count ?? 1) > 1) return { value: this.progress, target: m.count };
    if (m.all) return { value: m.all.filter((_, i) => this.parts[i]).length, target: m.all.length };
    return null;
  }

  onEvent(e) {
    if (e.type === 'mission') return;
    const m = this.current;
    if (!m) return;
    if (m.all) {
      m.all.forEach((cond, i) => {
        if (matches(cond, e)) this.parts[i] = true;
      });
      if (m.all.every((_, i) => this.parts[i])) this.complete();
      return;
    }
    if (m.when) {
      if (matches(m.when, e)) {
        this.progress += 1;
        if (this.progress >= (m.count ?? 1)) this.complete();
      }
      return;
    }
    this.evaluate();
  }

  /** Missões de estado (check/stat) são conferidas a qualquer momento. */
  evaluate() {
    const m = this.current;
    if (!m) return;
    if ((m.check && m.check(this.sim)) || (m.stat && (this.sim.stats[m.stat] ?? 0) >= m.target)) this.complete();
  }

  complete() {
    const m = this.current;
    this.index++;
    this.progress = 0;
    this.parts = {};
    this.sim.emit('mission', { mission: m, next: this.current, number: this.index, total: MISSIONS.length });
    this.evaluate();
  }

  serialize() {
    return { index: this.index, progress: this.progress, parts: { ...this.parts } };
  }

  load(d) {
    if (!d) return;
    this.index = Math.min(d.index ?? 0, MISSIONS.length);
    this.progress = d.progress ?? 0;
    this.parts = { ...(d.parts ?? {}) };
  }
}
