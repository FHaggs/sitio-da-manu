// Acompanha as ligações entre módulos e os ciclos fechados (Saúde do Sítio).
import { LINKS, CYCLES, LINK_WINDOW } from '../config/cycles.js';

export class LinkTracker {
  constructor() {
    this.last = {}; // id da ligação → último momento em que foi usada
    this.closed = {}; // id do ciclo → fechado agora?
    this.everClosed = {};
  }

  /** Registra uma entrega. Retorna a ligação (e se é a primeira vez). */
  mark(res, to, now) {
    const link = LINKS.find((l) => l.res === res && l.to === to);
    if (!link) return null;
    const first = this.last[link.id] == null;
    this.last[link.id] = now;
    return { link, first };
  }

  isActive(id, now) {
    const t = this.last[id];
    return t != null && now - t <= LINK_WINDOW;
  }

  /** 1 = acabou de ser usada, 0 = esfriou. */
  freshness(id, now) {
    const t = this.last[id];
    if (t == null) return 0;
    return Math.max(0, 1 - (now - t) / LINK_WINDOW);
  }

  isClosed(cycleId, now) {
    const c = CYCLES.find((x) => x.id === cycleId);
    return !!c && c.links.every((id) => this.isActive(id, now));
  }

  /** Fração das ligações ativas. `available` diz quais ligações contam (as que já existem). */
  health(now, available = () => true) {
    const list = LINKS.filter(available);
    if (!list.length) return 0;
    return list.filter((l) => this.isActive(l.id, now)).length / list.length;
  }

  /** Compara com o estado anterior e diz quais ciclos fecharam ou abriram agora. */
  update(now) {
    const closedNow = [];
    const brokenNow = [];
    for (const c of CYCLES) {
      const isClosed = this.isClosed(c.id, now);
      const was = !!this.closed[c.id];
      if (isClosed && !was) {
        closedNow.push({ cycle: c, first: !this.everClosed[c.id] });
        this.everClosed[c.id] = true;
      } else if (!isClosed && was) {
        brokenNow.push({ cycle: c });
      }
      this.closed[c.id] = isClosed;
    }
    return { closedNow, brokenNow };
  }

  serialize() {
    return { last: { ...this.last }, closed: { ...this.closed }, everClosed: { ...this.everClosed } };
  }

  load(d) {
    if (!d) return;
    this.last = { ...(d.last ?? {}) };
    this.closed = { ...(d.closed ?? {}) };
    this.everClosed = { ...(d.everClosed ?? {}) };
  }
}
