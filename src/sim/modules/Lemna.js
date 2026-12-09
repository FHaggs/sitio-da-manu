// Aquário de Lemna: a plantinha cobre a água e se multiplica quando há nutrientes.
// Esterco = nutriente. Colher deixa um pouco na água para ela voltar a crescer.
import { FarmModule } from '../FarmModule.js';

export class Lemna extends FarmModule {
  constructor(def) {
    super(def);
    this.coverage = def.startCoverage;
    this.nutrients = def.startNutrients;
  }

  inputSpace(res) {
    if (res !== 'esterco') return 0;
    return Math.max(0, Math.floor((this.def.maxNutrients - this.nutrients) / this.def.nutrientPerEsterco));
  }

  receive(res, n) {
    const k = Math.min(n, this.inputSpace(res));
    this.nutrients += k * this.def.nutrientPerEsterco;
    return k;
  }

  storedLabel() {
    return `nutrientes ${Math.round(this.nutrients)}/${this.def.maxNutrients}`;
  }

  outputKeys() {
    return ['lemna'];
  }

  available() {
    if (this.coverage < this.def.minHarvest) return 0;
    return Math.max(0, Math.floor((this.coverage - this.def.harvestFloor) * this.def.unitsPerCover + 1e-6));
  }

  take(_res, n) {
    const k = Math.min(n, this.available());
    this.coverage -= k / this.def.unitsPerCover;
    return k;
  }

  /** 0 = amarelada (sem nutrientes), 1 = verdinha. */
  get vigor() {
    return Math.min(1, this.nutrients / 3);
  }

  tick(dt, sim) {
    if (this.nutrients > 0) {
      const rate = this.def.growthRate * (sim.clock.isNight ? this.def.nightGrowth : 1);
      const g = rate * this.coverage * (1 - this.coverage) * dt;
      this.coverage = Math.min(0.995, this.coverage + g);
      this.nutrients = Math.max(0, this.nutrients - g * this.def.nutrientUse);
    } else {
      this.coverage = Math.max(0.08, this.coverage - this.def.starveDecay * dt);
    }
  }

  collectVerb() {
    return 'Colher';
  }

  status(sim) {
    const n = this.nutrients;
    return [
      {
        label: 'Cobertura da água',
        value: `${Math.round(this.coverage * 100)}%${sim.clock.isNight ? ' · cresce devagar à noite' : ''}`,
        bar: this.coverage,
        tone: 'ok',
      },
      {
        label: 'Nutrientes na água',
        value: n > 6 ? 'bons' : n > 2 ? 'ok' : n > 0 ? 'acabando' : 'acabaram!',
        bar: n / this.def.maxNutrients,
        tone: n > 2 ? 'ok' : n > 0 ? 'warn' : 'bad',
      },
      { label: 'Pronta para colher', value: `${this.available()} 🌿` },
    ];
  }

  bubble() {
    if (this.nutrients <= 0) return { icon: '💩', text: 'sem adubo', tone: 'warn' };
    const a = this.available();
    if (a >= 4) return { icon: '🌿', text: String(a), tone: 'ready' };
    return null;
  }

  tip() {
    return 'Deixe sempre um pouco de Lemna na água: é ela que se multiplica. Cada esterco vira várias porções de Lemna.';
  }

  saveExtra() {
    return { coverage: this.coverage, nutrients: this.nutrients };
  }

  loadExtra(d) {
    if (typeof d.coverage === 'number') this.coverage = d.coverage;
    if (typeof d.nutrients === 'number') this.nutrients = d.nutrients;
  }
}
