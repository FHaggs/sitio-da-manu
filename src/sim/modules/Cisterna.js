// Cisterna: guarda a água da chuva que escorre do telhado da casa pela calha.
// A Manu enche o balde aqui. Com o painel solar, uma bomba leva a água sozinha
// até a horta sempre que o regador de lá fica vazio.
import { FarmModule } from '../FarmModule.js';

export class Cisterna extends FarmModule {
  constructor(def) {
    super(def);
    this.filling = 0; // força da chuva entrando agora (para a animação)
    this.pumpTimer = 0;
    this.pumping = 0; // segundos de bomba ligada (para a animação)
  }

  afterBuild() {
    this.output.agua = this.def.startWater;
  }

  /** Quanto cabe (a caixa d'água extra da feira aumenta). */
  get cap() {
    return this.def.outputs.agua.cap * (this.capBonus ?? 1);
  }

  outputCap(res) {
    return res === 'agua' ? this.cap : super.outputCap(res);
  }

  tick(dt, sim) {
    const rain = sim.weather.rainAt(sim.now);
    this.filling = rain;
    if (rain > 0.05) this.output.agua = Math.min(this.cap, this.output.agua + this.def.rainRate * rain * dt);
    // enquanto tiver água guardada, a chuva "continua valendo"
    if (this.output.agua >= 1) sim.touchLink('chuva-cisterna');

    if (this.pumping > 0) this.pumping -= dt;
    this.pumpTimer -= dt;
    if (this.pumpTimer <= 0) {
      this.pumpTimer = this.def.pumpEvery;
      this.pump(sim);
    }
  }

  /** A bomba solar leva um balde para a horta, se ela precisar e tiver energia. */
  pump(sim) {
    const painel = sim.modules.get('painel');
    const horta = sim.modules.get('horta');
    if (!sim.isBuilt('painel') || !horta?.wantsWater?.() || this.available('agua') <= this.def.pumpReserve) return false;
    if (painel.energy < this.def.pumpEnergy) return false;
    if (!sim.transfer(this.id, 'agua', 'horta', 1)) return false;
    painel.energy -= this.def.pumpEnergy;
    sim.touchLink('energia-cisterna');
    this.pumping = 1.6;
    return true;
  }

  collectVerb() {
    return 'Encher o balde';
  }

  status(sim) {
    const cap = this.cap;
    const agua = this.output.agua;
    const season = sim.weather.season();
    const lines = [
      {
        label: 'Água guardada',
        value: `${Math.floor(agua)}/${cap} 💧`,
        bar: agua / cap,
        tone: agua < 3 ? 'warn' : 'ok',
      },
      {
        label: 'Calha do telhado',
        value: this.filling > 0.05 ? 'chovendo: enchendo! 🌧️' : season.dry ? 'seca: sem chuva por enquanto' : 'esperando a próxima chuva',
        tone: this.filling > 0.05 ? 'ok' : undefined,
      },
    ];
    if (sim.isBuilt('painel')) {
      lines.push({ label: 'Bomba solar', value: this.pumping > 0 ? 'levando água para a horta' : 'ligada, esperando a horta pedir' });
    }
    return lines;
  }

  bubble(sim) {
    if (this.filling > 0.05) return { icon: '🌧️', text: String(Math.floor(this.output.agua)), tone: 'info' };
    if (this.output.agua < 1 && sim.weather.dry) return { icon: '🏜️', text: 'vazia', tone: 'warn' };
    return null;
  }

  tip(sim) {
    const s = sim?.weather?.season();
    const seca = s?.dry ? ' Agora é seca: use a água com cuidado!' : '';
    return `Na época das chuvas a cisterna enche; na seca, é a água guardada que segura a horta.${seca}`;
  }

  saveExtra() {
    return { pumpTimer: this.pumpTimer };
  }

  loadExtra(d) {
    if (typeof d.pumpTimer === 'number') this.pumpTimer = d.pumpTimer;
  }
}
