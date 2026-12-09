// Simulação do sítio: relógio, módulos, carrinho, ligações e missões.
// Não sabe nada de 3D nem de HTML: dá para rodar e testar no Node.
import { MODULES } from '../config/modules.js';
import { CYCLES, LINK_BY_ID, linkSources } from '../config/cycles.js';
import { EventBus } from './EventBus.js';
import { GameClock } from './GameClock.js';
import { Inventory } from './Inventory.js';
import { LinkTracker } from './LinkTracker.js';
import { Missions } from './Missions.js';
import { createModule } from './modules/index.js';

export const STEP = 0.25; // passo fixo da simulação, em segundos de jogo
export const SAVE_VERSION = 1;

/** Recurso pego pela Manu → contador em sim.stats. */
const COLLECT_STATS = {
  verdura: 'verduras',
  lemna: 'lemna',
  folhas: 'folhas',
  leite: 'leite',
  milho: 'milho',
  capim: 'capim',
  minhoca: 'minhocas',
};

export class Simulation {
  constructor() {
    this.events = new EventBus();
    this.clock = new GameClock();
    this.inventory = new Inventory(20);
    this.modules = new Map();
    for (const def of MODULES) this.modules.set(def.id, createModule(def));
    this.links = new LinkTracker();
    this.stats = {
      refeicoes: 0,
      ovos: 0,
      verduras: 0,
      composto: 0,
      lemna: 0,
      folhas: 0,
      leite: 0,
      milho: 0,
      capim: 0,
      humus: 0,
      minhocas: 0,
    };
    this.missions = new Missions(this);
    this.acc = 0;
    this.lastHealth = 0;
  }

  on(type, fn) {
    return this.events.on(type, fn);
  }

  emit(type, data) {
    this.events.emit(type, data);
  }

  get now() {
    return this.clock.t;
  }

  /** Avança com o tempo real do jogo (à noite corre mais rápido). */
  update(realDt) {
    this.acc += realDt * this.clock.speed;
    let guard = 0;
    while (this.acc >= STEP && guard++ < 200) {
      this.step(STEP);
      this.acc -= STEP;
    }
  }

  step(dt) {
    this.clock.advance(dt);
    for (const m of this.modules.values()) m.tick(dt, this);
    this.checkCycles();
  }

  /** Pula um tempo de uma vez (por exemplo, dormir). */
  advance(seconds) {
    const n = Math.max(1, Math.ceil(seconds / STEP));
    for (let i = 0; i < n; i++) this.step(seconds / n);
  }

  sleep() {
    if (!(this.clock.isNight || this.clock.hours >= 18)) return false;
    this.advance(this.clock.secondsUntil(6));
    this.emit('slept', { day: this.clock.day });
    return true;
  }

  // ---------------------------------------------------------------- construções
  /** O módulo já existe (não é terreno demarcado)? */
  isBuilt(id) {
    const m = this.modules.get(id);
    return !!m && !m.isSite;
  }

  /** A ligação já pode acontecer? (o destino e alguma origem já foram construídos) */
  linkAvailable(link) {
    return this.isBuilt(link.to) && linkSources(link).some((id) => this.isBuilt(id));
  }

  cycleAvailable(cycle) {
    return cycle.links.every((id) => this.linkAvailable(LINK_BY_ID[id]));
  }

  /** Troca o terreno demarcado pelo módulo de verdade, se os materiais estiverem lá. */
  build(id) {
    const site = this.modules.get(id);
    if (!site?.isSite || !site.ready?.()) return null;
    const m = createModule(site.def, { built: true });
    m.afterBuild?.({ ...site.store }, this);
    this.modules.set(id, m);
    this.emit('built', { module: id, def: site.def });
    this.emit('action', { module: id, action: 'construir' });
    this.checkCycles();
    return { built: true };
  }

  // ---------------------------------------------------------------- ciclos
  checkCycles() {
    const { closedNow, brokenNow } = this.links.update(this.now);
    for (const c of closedNow) this.emit('cycle', { id: c.cycle.id, cycle: c.cycle, first: c.first });
    for (const c of brokenNow) this.emit('cycleBroken', { id: c.cycle.id, cycle: c.cycle });
    const h = this.health();
    if (h !== this.lastHealth) {
      this.lastHealth = h;
      this.emit('health', { value: h });
    }
  }

  /** Saúde do Sítio: ligações ativas entre os lugares que já existem. */
  health() {
    return this.links.health(this.now, (l) => this.linkAvailable(l));
  }

  closedCycles() {
    return CYCLES.filter((c) => this.links.isClosed(c.id, this.now));
  }

  availableCycles() {
    return CYCLES.filter((c) => this.cycleAvailable(c));
  }

  // ---------------------------------------------------------------- ações da Manu
  /** Pega produtos de um módulo para o carrinho. res = null pega tudo; max limita cada recurso. */
  collect(moduleId, res = null, max = Infinity) {
    const m = this.modules.get(moduleId);
    const gained = {};
    let blocked = false;
    if (!m) return { gained, blocked };
    for (const r of res ? [res] : m.outputKeys()) {
      const avail = Math.min(m.available(r), max);
      if (avail <= 0) continue;
      const n = Math.min(avail, this.inventory.space());
      if (n < avail) blocked = true;
      if (n <= 0) continue;
      const got = m.take(r, n);
      if (got <= 0) continue;
      this.inventory.add(r, got);
      gained[r] = (gained[r] ?? 0) + got;
      if (COLLECT_STATS[r]) this.stats[COLLECT_STATS[r]] += got;
      this.emit('collect', { module: moduleId, res: r, amount: got });
    }
    return { gained, blocked };
  }

  /**
   * Entrega do carrinho para um módulo. res = null entrega tudo o que ele aceita.
   * Num terreno demarcado a entrega é material de obra: não liga ciclos.
   */
  deposit(moduleId, res = null, max = Infinity) {
    const m = this.modules.get(moduleId);
    const given = {};
    if (!m) return { given };
    for (const r of res ? [res] : m.inputKeys()) {
      const n = Math.min(this.inventory.count(r), m.inputSpace(r), max);
      if (n <= 0) continue;
      const k = m.receive(r, n);
      if (k <= 0) continue;
      this.inventory.remove(r, k);
      given[r] = k;
      if (m.isSite) {
        this.emit('supply', { module: moduleId, res: r, amount: k });
        continue;
      }
      const mark = this.links.mark(r, moduleId, this.now);
      if (mark?.first) this.emit('link', { link: mark.link });
      this.emit('deposit', { module: moduleId, res: r, amount: k });
    }
    this.checkCycles();
    return { given };
  }

  action(moduleId, actionId) {
    const m = this.modules.get(moduleId);
    if (!m) return null;
    if (actionId === 'construir') return this.build(moduleId);
    const result = m.doAction(actionId, this);
    if (result) this.emit('action', { module: moduleId, action: actionId });
    return result;
  }

  // ---------------------------------------------------------------- salvar
  serialize() {
    const modules = {};
    for (const [id, m] of this.modules) modules[id] = m.serialize();
    return {
      v: SAVE_VERSION,
      t: this.clock.t,
      inventory: this.inventory.serialize(),
      modules,
      links: this.links.serialize(),
      stats: { ...this.stats },
      missions: this.missions.serialize(),
    };
  }

  load(data) {
    if (!data || data.v !== SAVE_VERSION) return false;
    this.clock.t = data.t ?? this.clock.t;
    this.inventory.load(data.inventory);
    for (const def of MODULES) {
      const saved = data.modules?.[def.id];
      // saves antigos (etapa 2) não têm "built": o terreno continua demarcado
      if (def.build) this.modules.set(def.id, createModule(def, { built: !!saved?.built }));
      this.modules.get(def.id).load(saved);
    }
    this.links.load(data.links);
    Object.assign(this.stats, data.stats ?? {});
    this.missions.load(data.missions);
    this.lastHealth = this.health();
    return true;
  }
}
