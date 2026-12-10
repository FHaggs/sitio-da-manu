// Simulação do sítio: relógio, módulos, carrinho, ligações e missões.
// Não sabe nada de 3D nem de HTML: dá para rodar e testar no Node.
import { MODULES } from '../config/modules.js';
import { CYCLES, LINK_BY_ID, linkSources } from '../config/cycles.js';
import { EventBus } from './EventBus.js';
import { GameClock } from './GameClock.js';
import { Inventory } from './Inventory.js';
import { LinkTracker } from './LinkTracker.js';
import { Missions } from './Missions.js';
import { Weather } from './Weather.js';
import { createModule } from './modules/index.js';
import { UPGRADES, UPGRADE_BY_ID } from '../config/economy.js';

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
  agua: 'agua',
  fruta: 'frutas',
  galhos: 'galhos',
  mel: 'mel',
};

export class Simulation {
  constructor() {
    this.events = new EventBus();
    this.clock = new GameClock();
    this.weather = new Weather(this.clock);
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
      agua: 0,
      biogas: 0,
      biofertilizante: 0,
      frutas: 0,
      galhos: 0,
      mel: 0,
      vendas: 0,
      moedas: 0, // moedas ganhas na feira (o cofrinho é sim.coins)
    };
    this.coins = 0; // moedas no cofrinho do sítio
    this.owned = new Set(); // melhorias e automações compradas
    this.autoTimers = {};
    this.autoTurns = {};
    this.autoCount = {}; // quantas entregas cada automação já fez
    this.missions = new Missions(this);
    this.acc = 0;
    this.lastHealth = 0;
    this.wasRaining = false;
    this.lastSeason = this.weather.seasonIndex();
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
    this.checkWeather();
    for (const m of this.modules.values()) m.tick(dt, this);
    this.runAutomations(dt);
    this.checkCycles();
  }

  /** Avisa quando começa/para de chover e quando muda a estação. */
  checkWeather() {
    const raining = this.weather.raining;
    if (raining !== this.wasRaining) {
      this.wasRaining = raining;
      this.emit('rain', { on: raining });
    }
    const s = this.weather.seasonIndex();
    if (s !== this.lastSeason) {
      this.lastSeason = s;
      this.emit('season', { season: this.weather.season() });
    }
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
    this.applyUpgrades();
    this.emit('built', { module: id, def: site.def });
    this.emit('action', { module: id, action: 'construir' });
    this.checkCycles();
    return { built: true };
  }

  /**
   * O recurso já existe no sítio? (algum lugar construído produz, ou a Manu tem no carrinho)
   * Serve para o painel não mostrar coisas de etapas que ainda não chegaram.
   */
  resourceUnlocked(res) {
    if (this.inventory.count(res) > 0) return true;
    for (const m of this.modules.values()) if (!m.isSite && m.outputKeys().includes(res)) return true;
    return false;
  }

  // ---------------------------------------------------------------- ligações automáticas
  /** Marca uma ligação automática (chuva, gás, energia…) que está funcionando agora. */
  touchLink(id) {
    const r = this.links.touch(id, this.now);
    if (r?.first) this.emit('link', { link: r.link });
  }

  /**
   * Leva um recurso de um módulo para outro sem a Manu (bomba, cano, esteira…).
   * Marca a ligação como uma entrega normal. Retorna quanto levou.
   */
  transfer(fromId, res, toId, n = 1) {
    const a = this.modules.get(fromId);
    const b = this.modules.get(toId);
    if (!a || !b || a.isSite || b.isSite) return 0;
    const k = Math.min(n, a.available(res), b.inputSpace(res));
    if (k <= 0) return 0;
    const got = a.take(res, k);
    const put = b.receive(res, got);
    if (put <= 0) return 0;
    const mark = this.links.mark(res, toId, this.now);
    if (mark?.first) this.emit('link', { link: mark.link });
    this.emit('auto', { module: toId, from: fromId, res, amount: put });
    return put;
  }

  // ---------------------------------------------------------------- feira, moedas e melhorias
  /** Moedas que entram no cofrinho (vendas da feira). */
  earn(n) {
    this.coins += n;
    this.stats.moedas = (this.stats.moedas ?? 0) + n;
    this.emit('coins', { amount: n, total: this.coins });
  }

  /** Dá para comprar? { ok, reason, missing } */
  canBuy(id) {
    const u = UPGRADE_BY_ID[id];
    if (!u) return { ok: false, reason: 'não existe' };
    if (this.owned.has(id)) return { ok: false, reason: 'comprado' };
    const missing = u.needs.filter((m) => !this.isBuilt(m));
    if (missing.length) return { ok: false, reason: 'construir', missing };
    if (this.coins < u.cost) return { ok: false, reason: 'moedas', missing: [], falta: u.cost - this.coins };
    return { ok: true };
  }

  buy(id) {
    const can = this.canBuy(id);
    if (!can.ok) return { ok: false, ...can };
    const u = UPGRADE_BY_ID[id];
    this.coins -= u.cost;
    this.owned.add(id);
    this.applyUpgrades();
    this.emit('buy', { id, kind: u.kind, upgrade: u });
    return { ok: true, upgrade: u };
  }

  /** Quantas compras de um tipo ('melhoria' ou 'automacao'). */
  ownedCount(kind) {
    return UPGRADES.filter((u) => u.kind === kind && this.owned.has(u.id)).length;
  }

  /** Aplica as melhorias compradas (depois de comprar, construir ou carregar o save). */
  applyUpgrades() {
    let capacity = 20;
    const bonus = {};
    for (const u of UPGRADES) {
      if (!this.owned.has(u.id)) continue;
      if (u.capacity) capacity = Math.max(capacity, u.capacity);
      for (const [mod, k] of Object.entries(u.bonus ?? {})) bonus[mod] = (bonus[mod] ?? 1) * k;
    }
    this.inventory.capacity = capacity;
    for (const m of this.modules.values()) if (!m.isSite) m.capBonus = bonus[m.id] ?? 1;
  }

  /** Automações compradas levam coisas sozinhas (e mantêm as ligações ativas). */
  runAutomations(dt) {
    for (const u of UPGRADES) {
      if (!u.auto || !this.owned.has(u.id)) continue;
      const a = u.auto;
      this.autoTimers[u.id] = (this.autoTimers[u.id] ?? 0) + dt;
      if (this.autoTimers[u.id] < a.every) continue;
      this.autoTimers[u.id] = 0;
      const from = a.from.find((id) => this.isBuilt(id) && this.modules.get(id).available(a.res) > (a.reserve ?? 0));
      if (!from) continue;
      // destinos revezam: o próximo que tiver pouco guardado recebe
      const n = a.to.length;
      const start = this.autoTurns[u.id] ?? 0;
      for (let i = 0; i < n; i++) {
        const to = a.to[(start + i) % n];
        const dest = this.modules.get(to);
        if (!this.isBuilt(to) || (dest.store[a.res] ?? 0) >= a.upTo) continue;
        if (this.transfer(from, a.res, to, 1)) {
          this.autoTurns[u.id] = (start + i + 1) % n;
          this.autoCount[u.id] = (this.autoCount[u.id] ?? 0) + 1;
          break;
        }
      }
    }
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
      weather: this.weather.serialize(),
      inventory: this.inventory.serialize(),
      modules,
      links: this.links.serialize(),
      stats: { ...this.stats },
      missions: this.missions.serialize(),
      coins: this.coins,
      owned: [...this.owned],
      autoCount: { ...this.autoCount },
    };
  }

  load(data) {
    if (!data || data.v !== SAVE_VERSION) return false;
    this.clock.t = data.t ?? this.clock.t;
    this.weather.load(data.weather);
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
    // saves de antes da etapa 6 não têm moedas nem compras
    this.coins = Number.isFinite(data.coins) ? data.coins : 0;
    this.owned = new Set((data.owned ?? []).filter((id) => UPGRADE_BY_ID[id]));
    this.autoCount = { ...(data.autoCount ?? {}) };
    this.applyUpgrades();
    this.lastHealth = this.health();
    this.wasRaining = this.weather.raining;
    this.lastSeason = this.weather.seasonIndex();
    return true;
  }
}
