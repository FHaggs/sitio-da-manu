// Painel solar com bateria: de dia as placas carregam a bateria (menos com nuvem,
// chuva ou poeira); a energia liga a bomba d'água da cisterna e acende a casa à noite.
// A poeira vai cobrindo as placas (mais rápido na seca). A chuva lava, e a Manu também.
import { FarmModule } from '../FarmModule.js';

export class Painel extends FarmModule {
  constructor(def) {
    super(def);
    this.energy = 0;
    this.sujeira = 0; // poeira nas placas (0 a 1)
    this.rate = 0; // energia por segundo agora
    this.lit = false; // a casa está acesa com a energia do sol?
  }

  afterBuild() {
    this.energy = this.cap * 0.5;
  }

  get cap() {
    return this.def.batteryCap * (this.capBonus ?? 1);
  }

  tick(dt, sim) {
    const w = sim.weather;
    const clean = 1 - this.def.dustLoss * this.sujeira;
    this.rate = this.def.peak * w.sunAt(sim.now) * clean;
    this.energy = Math.min(this.cap, this.energy + this.rate * dt);

    const rain = w.rainAt(sim.now);
    if (rain > 0.05) this.sujeira = Math.max(0, this.sujeira - dt * 0.03 * rain); // a chuva lava
    else this.sujeira = Math.min(1, this.sujeira + (dt / this.def.dustTime) * (w.dry ? 1.6 : 1));

    // à noite a casa acende com a bateria
    this.lit = false;
    if (sim.clock.isNight) {
      const need = this.def.houseUse * dt;
      if (this.energy >= need) {
        this.energy -= need;
        this.lit = true;
        sim.touchLink('energia-casa');
      }
    }
  }

  actions() {
    return [
      {
        id: 'limpar',
        label: this.sujeira > 0.04 ? '🧽 Limpar as placas' : '✨ Placas limpinhas',
        enabled: this.sujeira > 0.04,
        hint: 'Placa com poeira pega menos sol. A chuva também lava as placas.',
      },
    ];
  }

  doAction(id) {
    if (id !== 'limpar' || this.sujeira <= 0.04) return null;
    this.sujeira = 0;
    return { toast: 'Placas limpinhas! Agora elas pegam todo o sol.' };
  }

  problem() {
    return this.sujeira > 0.7 ? 'As placas estão cobertas de poeira e quase não geram energia. Limpe as placas!' : null;
  }

  problemIcon() {
    return '🌫️';
  }

  status(sim) {
    const cap = this.cap;
    const night = sim.clock.isNight;
    const pct = Math.round((this.energy / cap) * 100);
    let gen = 'pegando sol ☀️';
    if (night) gen = 'noite: só a bateria';
    else if (this.rate < 0.15) gen = 'pouco sol (nuvens ou chuva)';
    else if (this.sujeira > 0.4) gen = 'perdendo sol com a poeira';
    return [
      { label: 'Bateria', value: `${pct}% 🔋`, bar: this.energy / cap, tone: pct < 15 ? 'bad' : pct < 35 ? 'warn' : 'ok' },
      { label: 'Placas', value: gen, bar: this.rate / this.def.peak, tone: this.rate > 0.5 ? 'ok' : undefined },
      {
        label: 'Poeira nas placas',
        value: this.sujeira > 0.7 ? 'muita! limpe' : this.sujeira > 0.35 ? 'empoeirando' : 'limpas',
        bar: this.sujeira,
        tone: this.sujeira > 0.7 ? 'bad' : this.sujeira > 0.35 ? 'warn' : undefined,
      },
      {
        label: 'Casa à noite',
        value: this.lit ? 'acesa com o sol 💡' : night ? 'no escuro: bateria vazia' : 'a bateria guarda para a noite',
        tone: night && !this.lit ? 'bad' : undefined,
      },
    ];
  }

  bubble(sim) {
    if (this.sujeira > 0.7) return { icon: '🧽', text: 'poeira', tone: 'warn' };
    if (sim.clock.isNight && this.energy < 1) return { icon: '🔋', text: 'vazia', tone: 'warn' };
    return null;
  }

  tip() {
    return 'As placas ficam viradas para o sol. Na seca junta mais poeira: passe um pano de vez em quando para a bateria chegar cheia na noite.';
  }

  saveExtra() {
    return { energy: this.energy, sujeira: this.sujeira };
  }

  loadExtra(d) {
    if (typeof d.energy === 'number') this.energy = d.energy;
    if (typeof d.sujeira === 'number') this.sujeira = d.sujeira;
  }
}
