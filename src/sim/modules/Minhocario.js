// Minhocário: as minhocas comem restos e esterco e devolvem húmus, o adubo mais forte do sítio
// (cada 2 comidas viram 1 húmus). Com comida elas se multiplicam, e as que sobram viram
// proteína para as galinhas.
// Comida demais de uma vez (para poucas minhocas) azeda a caixa: junta mosca e elas param de crescer.
import { FarmModule } from '../FarmModule.js';

export class Minhocario extends FarmModule {
  constructor(def) {
    super(def);
    this.pop = def.startPop; // quantas minhocas tem na caixa
    this.eatProgress = 0; // 0 a 1: a próxima comida que as minhocas comem
    this.digest = 0; // comida já comida que ainda não virou húmus
  }

  /** Os restos entregues na obra viram a primeira comida (Simulation.build). */
  afterBuild(supplied) {
    this.store.restos = Math.min(this.def.inputs.restos.cap, supplied?.restos ?? 0);
  }

  /** Quanta comida a caixa aguenta sem azedar (mais minhocas = aguenta mais). */
  get comfort() {
    return this.def.comfortBase + this.pop / this.def.comfortPerWorm;
  }

  get sour() {
    return this.storedTotal() > this.comfort;
  }

  get full() {
    return this.isFull('humus');
  }

  get working() {
    return this.storedTotal() > 0 && !this.full;
  }

  takeFood() {
    const r = this.store.restos >= this.store.esterco ? 'restos' : 'esterco';
    if (this.store[r] <= 0) return false;
    this.store[r] -= 1;
    return true;
  }

  tick(dt, sim) {
    const d = this.def;
    if (this.working) {
      this.eatProgress += dt * this.pop * d.eatRate;
      while (this.eatProgress >= 1) {
        this.eatProgress -= 1;
        if (!this.takeFood()) {
          this.eatProgress = 0;
          break;
        }
        this.digest += d.humusPerFood;
        if (this.digest >= 1 - 1e-9) {
          this.digest = Math.max(0, this.digest - 1);
          this.produce('humus', 1);
          sim.stats.humus++;
        }
      }
      if (!this.sour) this.pop = Math.min(d.maxPop, this.pop + d.growth * this.pop * (1 - this.pop / d.maxPop) * dt);
    } else if (this.storedTotal() <= 0) {
      this.pop = Math.max(d.minPop, this.pop - d.decline * this.pop * dt);
    }
  }

  outputKeys() {
    return ['humus', 'minhoca'];
  }

  available(res) {
    if (res === 'minhoca') return Math.max(0, Math.floor((this.pop - this.def.keepPop) / this.def.wormsPerPortion + 1e-6));
    return super.available(res);
  }

  take(res, n) {
    if (res !== 'minhoca') return super.take(res, n);
    const k = Math.min(n, this.available('minhoca'));
    this.pop -= k * this.def.wormsPerPortion;
    return k;
  }

  collectVerb(res = null) {
    return res === 'humus' ? 'Peneirar' : 'Pegar';
  }

  problem() {
    if (this.sour) return 'Comida demais de uma vez: a caixa azedou e juntou mosca. Espere as minhocas comerem e dê menos por vez.';
    if (this.full) return 'A gaveta de húmus encheu e as minhocas pararam. Leve o húmus para a horta.';
    return null;
  }

  status() {
    const cap = this.def.sharedCap;
    const food = this.storedTotal();
    const lotada = this.pop >= this.def.maxPop * 0.95;
    return [
      {
        label: 'Minhocas na caixa',
        value: `uns ${Math.round(this.pop)}${lotada ? ' (lotada!)' : ''}`,
        bar: this.pop / this.def.maxPop,
        tone: 'ok',
      },
      {
        label: 'Comida (restos 🍃, esterco 💩)',
        value: food ? `${food}${this.sour ? ' · demais!' : ''}` : 'acabou!',
        bar: food / cap,
        tone: this.sour ? 'bad' : food ? undefined : 'warn',
      },
      {
        label: 'Próximo húmus',
        value: this.full ? 'gaveta cheia' : food ? 'as minhocas estão comendo…' : 'parado',
        bar: this.digest + this.eatProgress * this.def.humusPerFood,
      },
      { label: 'Húmus pronto', value: `${this.output.humus}/${this.def.outputs.humus.cap} 🟤`, tone: this.full ? 'bad' : undefined },
      { label: 'Minhocas para as galinhas', value: `${this.available('minhoca')} 🪱` },
    ];
  }

  bubble() {
    if (this.sour) return { icon: '🪰', text: 'azedou', tone: 'warn' };
    if (this.full) return { icon: '🟤', text: 'cheia', tone: 'warn' };
    if (this.output.humus >= 3) return { icon: '🟤', text: String(this.output.humus), tone: 'ready' };
    if (this.storedTotal() === 0) return { icon: '🍃', text: '?', tone: 'info' };
    return null;
  }

  tip() {
    return `Minhoca come pouquinho por vez: cada 2 comidas viram 1 húmus. Deixe sempre umas ${this.def.keepPop} na caixa, são elas que se multiplicam.`;
  }

  saveExtra() {
    return { pop: this.pop, eatProgress: this.eatProgress, digest: this.digest };
  }

  loadExtra(d) {
    if (typeof d.pop === 'number') this.pop = d.pop;
    if (typeof d.eatProgress === 'number') this.eatProgress = d.eatProgress;
    if (typeof d.digest === 'number') this.digest = d.digest;
  }
}
