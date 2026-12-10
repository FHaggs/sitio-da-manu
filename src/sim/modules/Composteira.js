// Composteira: material verde (nitrogênio) + material seco (carbono) → composto.
// Desequilíbrio deixa o monte fedendo (verde demais) ou parado (seco demais).
import { FarmModule } from '../FarmModule.js';

const STATE_TEXT = {
  vazia: 'Vazia',
  ativa: 'Compostando 👍',
  fedendo: 'Verde demais: fedendo!',
  seca: 'Seca demais: quase parada',
  falta_seco: 'Falta material seco 🍂🌾',
  falta_verde: 'Falta material verde 🍃',
  cheia: 'Baia do composto cheia',
};
const SPEED = { ativa: 1, fedendo: 0.4, seca: 0.3 };

export class Composteira extends FarmModule {
  constructor(def) {
    super(def);
    this.progress = 0;
    this.turnTime = 0;
    this.store.restos = 2;
    this.store.folhas = 2;
    this.output.composto = 2;
    this.state = this.computeState();
  }

  greens() {
    return this.def.greens.reduce((s, r) => s + this.store[r], 0);
  }

  browns() {
    return this.def.browns.reduce((s, r) => s + this.store[r], 0);
  }

  computeState() {
    const v = this.greens();
    const s = this.browns();
    if (v + s === 0) return 'vazia';
    if (this.isFull('composto')) return 'cheia';
    if (s === 0) return v >= 4 ? 'fedendo' : 'falta_seco';
    if (v === 0) return s >= 4 ? 'seca' : 'falta_verde';
    const r = v / s;
    if (r > 3) return 'fedendo';
    if (r < 1 / 3) return 'seca';
    return 'ativa';
  }

  get speed() {
    return (SPEED[this.state] ?? 0) * (this.turnTime > 0 ? this.def.turnBoost : 1);
  }

  takeFrom(list) {
    for (const r of list) {
      if (this.store[r] > 0) {
        this.store[r] -= 1;
        return r;
      }
    }
    return null;
  }

  tick(dt, sim) {
    this.state = this.computeState();
    if (this.turnTime > 0) this.turnTime = Math.max(0, this.turnTime - dt);
    if (this.speed === 0) return;
    this.progress += (dt / this.def.unitTime) * this.speed;
    if (this.progress >= 1) {
      this.progress -= 1;
      const g = this.takeFrom(this.def.greens);
      const b = this.takeFrom(this.def.browns);
      if (!g) this.takeFrom(this.def.browns);
      if (!b) this.takeFrom(this.def.greens);
      this.produce('composto', 1);
      sim.stats.composto++;
      this.state = this.computeState();
    }
  }

  actions() {
    const pile = this.greens() + this.browns();
    return [
      {
        id: 'revirar',
        label: this.turnTime > 0 ? `🔱 Monte arejado (${Math.ceil(this.turnTime)}s)` : '🔱 Revirar o monte',
        enabled: pile > 0 && this.turnTime < 10,
        hint: 'Ar dentro do monte = composto 2x mais rápido por um tempo.',
      },
    ];
  }

  doAction(id) {
    if (id !== 'revirar') return null;
    this.turnTime = this.def.turnDuration;
    return { toast: 'Monte revirado! Com ar, o composto sai mais rápido.' };
  }

  problem() {
    if (this.state === 'fedendo') return 'Verde demais! O monte ficou molhado e fedido. Coloque folhas secas ou palha.';
    if (this.state === 'cheia') return 'A baia do composto encheu. Leve o composto para a horta (ou adube a roça e as árvores do bosque).';
    return null;
  }

  status(sim) {
    const v = this.greens();
    const s = this.browns();
    const cap = this.def.sharedCap;
    const tone = this.state === 'ativa' ? 'ok' : this.state === 'fedendo' || this.state === 'cheia' ? 'bad' : 'warn';
    return [
      { label: 'Estado', value: STATE_TEXT[this.state], tone: this.state === 'vazia' ? undefined : tone },
      { label: 'Verde (restos 🍃, esterco 💩)', value: String(v), bar: v / cap },
      { label: sim?.resourceUnlocked('galhos') ? 'Seco (folhas 🍂, palha 🌾, galhos 🪵)' : 'Seco (folhas 🍂, palha 🌾)', value: String(s), bar: s / cap },
      {
        label: 'Próximo composto',
        value: this.speed > 0 ? (this.turnTime > 0 ? 'rápido (arejado)' : 'curtindo…') : 'parado',
        bar: this.progress,
      },
      { label: 'Composto pronto', value: `${this.output.composto}/${this.def.outputs.composto.cap} 🟫` },
    ];
  }

  bubble() {
    if (this.state === 'fedendo') return { icon: '🪰', text: 'verde demais', tone: 'warn' };
    if (this.state === 'cheia') return { icon: '🟫', text: 'cheia', tone: 'warn' };
    if (this.output.composto >= 3) return { icon: '🟫', text: String(this.output.composto), tone: 'ready' };
    if (this.state === 'falta_seco') return { icon: '🍂', text: '?', tone: 'info' };
    if (this.state === 'falta_verde' || this.state === 'seca') return { icon: '🍃', text: '?', tone: 'info' };
    return null;
  }

  tip() {
    return 'Regra de ouro: mais ou menos uma parte de verde para uma de seco. Verde sozinho apodrece; seco sozinho não anda.';
  }

  saveExtra() {
    return { progress: this.progress, turnTime: this.turnTime };
  }

  loadExtra(d) {
    this.progress = d.progress ?? 0;
    this.turnTime = d.turnTime ?? 0;
    this.state = this.computeState();
  }
}
