// Biodigestor: esterco com água fermenta sem ar dentro da bolsa.
// Sai biogás (vai pelo cano até o fogão da cozinha) e biofertilizante (adubo líquido).
// Gás demais escapa pelo queimador; só a caixa de biofertilizante cheia faz parar.
import { FarmModule } from '../FarmModule.js';

const STATE_TEXT = {
  ativo: 'Fermentando 👍',
  falta_agua: 'Falta água: esterco puro não fermenta',
  falta_esterco: 'Falta esterco 💩',
  vazio: 'Vazio: coloque esterco e água',
  cheio: 'Caixa de biofertilizante cheia',
};

export class Biodigestor extends FarmModule {
  constructor(def) {
    super(def);
    this.gas = 0;
    this.progress = 0;
    this.flare = 0; // segundos com o queimador aceso (gás sobrando)
  }

  /** A primeira carga da obra vai direto para dentro da bolsa. */
  afterBuild(supplied) {
    this.store.esterco = Math.min(this.def.inputs.esterco.cap, supplied?.esterco ?? 0);
    this.store.agua = Math.min(this.def.inputs.agua.cap, supplied?.agua ?? 0);
    this.gas = 2;
  }

  get state() {
    if (this.isFull('biofertilizante')) return 'cheio';
    const e = this.store.esterco >= 1;
    const a = this.store.agua >= 1;
    if (e && a) return 'ativo';
    if (e) return 'falta_agua';
    if (a) return 'falta_esterco';
    return 'vazio';
  }

  /** Quanto gás cabe na bolsa (a bolsa maior da feira aumenta). */
  get gasCap() {
    return this.def.gasCap * (this.capBonus ?? 1);
  }

  get gasFull() {
    return this.gas >= this.gasCap - 1e-9;
  }

  /** A cozinha pega uma porção de gás para cozinhar. */
  useGas() {
    if (this.gas < 1) return false;
    this.gas -= 1;
    return true;
  }

  tick(dt, sim) {
    if (this.flare > 0) this.flare -= dt;
    if (this.state !== 'ativo') return;
    this.progress += dt / this.def.loadTime;
    if (this.progress < 1) return;
    this.progress -= 1;
    this.store.esterco -= 1;
    this.store.agua -= 1;
    const room = this.gasCap - this.gas;
    if (room < this.def.gasPerLoad) this.flare = 6; // o que não cabe queima no queimador
    this.gas = Math.min(this.gasCap, this.gas + this.def.gasPerLoad);
    this.produce('biofertilizante', this.def.biofertPerLoad);
    sim.stats.biofertilizante = (sim.stats.biofertilizante ?? 0) + this.def.biofertPerLoad;
  }

  collectVerb() {
    return 'Pegar';
  }

  problem() {
    return this.state === 'cheio'
      ? 'A caixa de biofertilizante encheu e a fermentação parou. Leve o biofertilizante para a horta, a roça ou as árvores do bosque.'
      : null;
  }

  problemIcon() {
    return '🧪';
  }

  status() {
    const s = this.state;
    const tone = s === 'ativo' ? 'ok' : s === 'cheio' ? 'bad' : 'warn';
    const bf = this.output.biofertilizante;
    const bfCap = this.def.outputs.biofertilizante.cap;
    return [
      { label: 'Estado', value: STATE_TEXT[s], tone },
      { label: 'Esterco 💩 + água 💧', value: `${this.store.esterco} + ${this.store.agua}`, bar: Math.min(this.store.esterco, this.store.agua) / this.def.inputs.esterco.cap },
      { label: 'Próxima carga', value: s === 'ativo' ? 'fermentando…' : 'parada', bar: this.progress },
      {
        label: 'Biogás na bolsa',
        value: this.gasFull ? 'cheia: o que sobra queima 🔥' : `${Math.floor(this.gas)}/${this.gasCap} 🔥`,
        bar: this.gas / this.gasCap,
        tone: 'ok',
      },
      { label: 'Biofertilizante pronto', value: `${bf}/${bfCap} 🧪`, tone: s === 'cheio' ? 'bad' : undefined },
    ];
  }

  bubble() {
    const s = this.state;
    if (s === 'cheio') return { icon: '🧪', text: 'cheia', tone: 'warn' };
    if (this.output.biofertilizante >= 3) return { icon: '🧪', text: String(this.output.biofertilizante), tone: 'ready' };
    if (s === 'falta_agua') return { icon: '💧', text: '?', tone: 'info' };
    if (s === 'falta_esterco' || s === 'vazio') return { icon: '💩', text: '?', tone: 'info' };
    return null;
  }

  tip() {
    return 'Meio a meio: cada esterco com um balde de água vira 3 porções de gás e 1 de biofertilizante. O gás faz o fogão cozinhar quase duas vezes mais rápido.';
  }

  saveExtra() {
    return { gas: this.gas, progress: this.progress };
  }

  loadExtra(d) {
    if (typeof d.gas === 'number') this.gas = d.gas;
    if (typeof d.progress === 'number') this.progress = d.progress;
  }
}
