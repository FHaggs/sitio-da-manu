// Galinheiro: galinhas comem (restos, verduras, Lemna), botam ovos e fazem esterco.
// Lemna dá proteína → mais ovos. Esterco acumulado deixa o galinheiro sujo → menos ovos.
import { FarmModule } from '../FarmModule.js';

export class Galinheiro extends FarmModule {
  constructor(def) {
    super(def);
    this.fill = 0.7; // barriguinhas cheias (0 a 1)
    this.protein = 0.1;
    this.eatTimer = 0;
    this.eggProgress = 0.4;
    this.manure = 0;
    this.eating = 0; // segundos de "hora do lanche" (para a animação)
    this.store.restos = 3;
    this.output.ovo = 2;
    this.output.esterco = 2;
  }

  get dirty() {
    return this.isFull('esterco');
  }

  /** O que tem no comedouro, do que tem mais para o que tem menos. */
  foods(list = FOODS) {
    return list.filter((r) => this.store[r] > 0).sort((a, b) => this.store[b] - this.store[a]);
  }

  pickFood() {
    // com pouca proteína, as galinhas procuram Lemna ou minhoca primeiro
    if (this.protein < 0.5) {
      const p = this.foods(PROTEIN);
      if (p.length) return p[0];
    }
    return this.foods()[0] ?? null;
  }

  tick(dt, sim) {
    const night = sim.clock.isNight;
    this.fill = Math.max(0, this.fill - (dt / this.def.hungerTime) * (night ? 0.35 : 1));
    this.protein = Math.max(0, this.protein - dt / this.def.proteinTime);
    this.eatTimer -= dt;
    if (this.eating > 0) this.eating -= dt;

    if (!night && this.eatTimer <= 0 && this.fill < 0.9) {
      const food = this.pickFood();
      if (food) {
        const f = this.def.food[food];
        this.store[food] -= 1;
        this.fill = Math.min(1, this.fill + f.fill);
        if (f.protein) this.protein = Math.min(1, this.protein + f.protein);
        this.manure += this.def.manurePerFood;
        this.eatTimer = this.def.eatEvery;
        this.eating = 2.5;
      }
    }
    while (this.manure >= 1) {
      this.manure -= 1;
      this.produce('esterco', 1);
    }

    if (!night && this.fill > 0.2 && !this.isFull('ovo')) {
      let rate = 1 / this.def.eggTime;
      if (this.protein > 0.25) rate *= this.def.proteinBonus;
      if (this.dirty) rate *= this.def.dirtyEggFactor;
      this.eggProgress += dt * rate;
      if (this.eggProgress >= 1) {
        this.eggProgress -= 1;
        this.produce('ovo', 1);
        sim.stats.ovos++;
      }
    }
  }

  problem() {
    return this.dirty ? 'O esterco acumulou e o galinheiro ficou sujo: as galinhas botam menos. Leve o esterco para a Lemna ou para a composteira.' : null;
  }

  status(sim) {
    const night = sim.clock.isNight;
    const feeder = FOODS.filter((r) => this.store[r] > 0);
    return [
      {
        label: 'Barriguinhas',
        value: this.fill > 0.6 ? 'cheias' : this.fill > 0.25 ? 'tudo bem' : 'com fome!',
        bar: this.fill,
        tone: this.fill > 0.25 ? 'ok' : 'bad',
      },
      {
        label: 'Proteína',
        value: this.protein > 0.25 ? 'em dia (+60% ovos)' : 'baixa: dê Lemna ou minhocas',
        bar: this.protein,
        tone: this.protein > 0.25 ? 'ok' : 'warn',
      },
      {
        label: 'Próximo ovo',
        value: night ? 'dormindo 💤' : this.fill <= 0.2 ? 'com fome, sem ovos' : this.isFull('ovo') ? 'ninho cheio' : 'chocando…',
        bar: this.eggProgress,
      },
      {
        label: 'Comedouro',
        value: feeder.length ? feeder.map((r) => `${ICONS[r]} ${this.store[r]}`).join('  ') : 'vazio',
        bar: this.storedTotal() / this.def.sharedCap,
        tone: feeder.length ? undefined : 'warn',
      },
      {
        label: 'Esterco',
        value: `${this.output.esterco}/${this.def.outputs.esterco.cap}`,
        bar: this.output.esterco / this.def.outputs.esterco.cap,
        tone: this.dirty ? 'bad' : this.output.esterco >= 4 ? 'warn' : undefined,
      },
    ];
  }

  bubble(sim) {
    if (this.dirty) return { icon: '🪰', text: 'sujo', tone: 'warn' };
    if (this.fill <= 0.25 && this.storedTotal() === 0 && !sim.clock.isNight) return { icon: '😟', text: 'fome', tone: 'warn' };
    if (this.output.ovo >= 3) return { icon: '🥚', text: String(this.output.ovo), tone: 'ready' };
    if (this.output.esterco >= 4) return { icon: '💩', text: String(this.output.esterco), tone: 'ready' };
    return null;
  }

  tip() {
    return 'Galinha come de tudo um pouco: restos, verduras, milho, Lemna e minhocas. Lemna e minhoca têm proteína e fazem as galinhas botarem mais.';
  }

  saveExtra() {
    return { fill: this.fill, protein: this.protein, eggProgress: this.eggProgress, manure: this.manure, eatTimer: this.eatTimer };
  }

  loadExtra(d) {
    for (const k of ['fill', 'protein', 'eggProgress', 'manure', 'eatTimer']) if (typeof d[k] === 'number') this[k] = d[k];
  }
}

const FOODS = ['restos', 'verdura', 'milho', 'lemna', 'minhoca'];
const PROTEIN = ['lemna', 'minhoca'];
const ICONS = { restos: '🍃', verdura: '🥬', milho: '🌽', lemna: '🌿', minhoca: '🪱' };
