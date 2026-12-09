// Curral da Mimosa: a vaca come capim do cocho, dá leite e faz esterco.
// Com fome, o leite para. Esterco acumulado suja o curral e o leite cai pela metade.
import { FarmModule } from '../FarmModule.js';

export class Vaca extends FarmModule {
  constructor(def) {
    super(def);
    this.fill = 0.6; // barriga (0 a 1)
    this.eatTimer = 0;
    this.milk = 0.5; // progresso do próximo leite
    this.manure = 0;
    this.eating = 0; // segundos mastigando (para a animação)
  }

  /** O capim entregue na obra vira a primeira comida do cocho (Simulation.build). */
  afterBuild(supplied) {
    this.store.capim = Math.min(this.def.inputs.capim.cap, supplied?.capim ?? 0);
    this.output.leite = 1;
  }

  get dirty() {
    return this.isFull('esterco');
  }

  get hungry() {
    return this.fill <= 0.25;
  }

  tick(dt, sim) {
    const night = sim.clock.isNight;
    this.fill = Math.max(0, this.fill - (dt / this.def.hungerTime) * (night ? 0.4 : 1));
    this.eatTimer -= dt;
    if (this.eating > 0) this.eating -= dt;

    if (!night && this.eatTimer <= 0 && this.fill < 0.85 && this.store.capim >= 1) {
      this.store.capim -= 1;
      this.fill = Math.min(1, this.fill + this.def.fillPerCapim);
      this.manure += this.def.manurePerCapim;
      this.eatTimer = this.def.eatEvery;
      this.eating = 4;
    }
    while (this.manure >= 1) {
      this.manure -= 1;
      this.produce('esterco', 1);
    }

    if (!night && !this.hungry && !this.isFull('leite')) {
      let rate = 1 / this.def.milkTime;
      if (this.dirty) rate *= this.def.dirtyMilkFactor;
      this.milk += dt * rate;
      if (this.milk >= 1) {
        this.milk -= 1;
        this.produce('leite', 1);
      }
    }
  }

  collectVerb(res = null) {
    return res === 'leite' ? 'Ordenhar' : 'Pegar';
  }

  problem() {
    return this.dirty
      ? 'O curral encheu de esterco e a Mimosa está dando menos leite. Leve o esterco para as minhocas, a capineira ou a composteira.'
      : null;
  }

  status(sim) {
    const night = sim.clock.isNight;
    const capim = this.store.capim;
    const e = this.output.esterco;
    const eCap = this.def.outputs.esterco.cap;
    let next = 'enchendo…';
    if (night) next = 'dormindo 💤';
    else if (this.hungry) next = 'com fome, sem leite';
    else if (this.isFull('leite')) next = 'balde cheio: ordenhe!';
    else if (this.dirty) next = 'devagar (curral sujo)';
    return [
      {
        label: 'Barriga da Mimosa',
        value: this.fill > 0.6 ? 'cheia' : this.fill > 0.25 ? 'tudo bem' : 'com fome!',
        bar: this.fill,
        tone: this.hungry ? 'bad' : 'ok',
      },
      { label: 'Próximo leite', value: next, bar: this.milk, tone: this.isFull('leite') ? 'ok' : undefined },
      { label: 'Leite no balde', value: `${this.output.leite}/${this.def.outputs.leite.cap} 🥛` },
      {
        label: 'Cocho',
        value: capim ? `🌱 ${capim}` : 'vazio',
        bar: capim / this.def.inputs.capim.cap,
        tone: capim ? undefined : 'warn',
      },
      {
        label: 'Esterco no curral',
        value: `${e}/${eCap}`,
        bar: e / eCap,
        tone: this.dirty ? 'bad' : e >= eCap * 0.6 ? 'warn' : undefined,
      },
    ];
  }

  bubble(sim) {
    if (this.dirty) return { icon: '🪰', text: 'sujo', tone: 'warn' };
    if (this.hungry && this.store.capim === 0 && !sim.clock.isNight) return { icon: '😟', text: 'fome', tone: 'warn' };
    if (this.output.leite >= 2) return { icon: '🥛', text: String(this.output.leite), tone: 'ready' };
    if (this.output.esterco >= 5) return { icon: '💩', text: String(this.output.esterco), tone: 'ready' };
    return null;
  }

  tip() {
    return 'Vaca bem alimentada dá leite o dia todo. Capim no cocho e curral limpo: é só isso que a Mimosa pede.';
  }

  saveExtra() {
    return { fill: this.fill, milk: this.milk, manure: this.manure, eatTimer: this.eatTimer };
  }

  loadExtra(d) {
    for (const k of ['fill', 'milk', 'manure', 'eatTimer']) if (typeof d[k] === 'number') this[k] = d[k];
  }
}
