// Meliponário: caixas de abelhas jataí, que não têm ferrão.
// De dia, com sol e sem chuva, as abelhas saem para visitar as flores: muitas no pomar (mais ainda
// na primavera) e algumas no mato e no bosque. Com o néctar elas fazem mel e a colmeia fica forte;
// de flor em flor, polinizam o pomar, que dá mais frutas. Colmeia forte pode ser dividida em duas.
import { FarmModule } from '../FarmModule.js';

export class Colmeias extends FarmModule {
  constructor(def) {
    super(def);
    this.colonies = def.startColonies; // caixas com abelhas
    this.forca = 0.3; // 0 a 1: colmeia fraca → forte
    this.honey = 0; // 0 a 1: o próximo pote de mel
    this.flying = false; // as abelhas estão voando agora? (a vista usa)
    this.flores = 0; // flores por perto agora (0 a 1)
    this.divisoes = 0;
  }

  /** O vizinho trouxe a primeira colmeia com um pouquinho de mel. */
  afterBuild() {
    this.output.mel = 1;
  }

  canSplit() {
    return this.forca >= this.def.splitAt && this.colonies < this.def.maxColonies;
  }

  /** Flores para as abelhas agora (0 a 1): as do mato e do bosque, mais as do pomar. */
  floresAgora(sim) {
    const pomar = sim.isBuilt('pomar') ? sim.modules.get('pomar') : null;
    return Math.min(1, this.def.wildFlowers + (pomar ? 0.7 * pomar.flor(sim) : 0));
  }

  /** É hora de voar? (de dia e sem chuva) */
  canFly(sim) {
    const [h0, h1] = this.def.flyHours;
    const h = sim.clock.hours;
    return h >= h0 && h < h1 && !sim.weather.raining;
  }

  tick(dt, sim) {
    this.flying = this.canFly(sim);
    this.flores = this.floresAgora(sim);
    if (!this.flying) return;
    const d = this.def;
    this.forca = Math.min(1, this.forca + (dt * this.flores) / d.growTime);
    if (!this.isFull('mel')) {
      this.honey += (dt * this.colonies * (0.4 + 0.6 * this.forca) * this.flores) / d.honeyEvery;
      while (this.honey >= 1) {
        this.honey -= 1;
        this.produce('mel', 1);
      }
    }
    // de flor em flor: néctar para as abelhas, polinização para o pomar
    if (sim.isBuilt('pomar')) {
      sim.modules.get('pomar').polinizar(d.pollinationTime);
      sim.touchLink('flores-abelhas');
      sim.touchLink('abelhas-pomar');
    }
  }

  collectVerb() {
    return 'Colher';
  }

  actions() {
    const can = this.canSplit();
    const cheio = this.colonies >= this.def.maxColonies;
    return [
      {
        id: 'dividir',
        label: cheio ? `🐝 ${this.colonies} colmeias no cavalete` : '🐝 Dividir a colmeia',
        enabled: can,
        primary: can,
        hint: cheio
          ? 'O cavalete já está com todas as caixas.'
          : can
            ? 'Metade das abelhas vai para uma caixa nova e cria uma rainha nova.'
            : `A colmeia ainda está fraca para dividir: ${Math.round(this.forca * 100)}% de ${Math.round(this.def.splitAt * 100)}%.`,
      },
    ];
  }

  doAction(id) {
    if (id !== 'dividir' || !this.canSplit()) return null;
    this.colonies += 1;
    this.forca = Math.max(0.3, this.forca - 0.5);
    this.divisoes += 1;
    return { toast: `Colmeia dividida! Agora são ${this.colonies} caixas de jataí: mais mel e mais flores polinizadas.`, icon: '🐝' };
  }

  status(sim) {
    const night = !this.flying && !sim.weather.raining;
    return [
      { label: 'Colmeias', value: `${this.colonies} de ${this.def.maxColonies} caixas de jataí` },
      {
        label: 'Abelhas',
        value: this.flying ? 'visitando as flores 🌼' : night ? 'dormindo na caixa 💤' : 'esperando a chuva passar 🌧️',
        tone: this.flying ? 'ok' : undefined,
      },
      {
        label: 'Força da colmeia',
        value: this.canSplit() ? 'forte: dá para dividir!' : this.forca >= 0.6 ? 'boa' : 'crescendo',
        bar: this.forca,
        tone: this.canSplit() ? 'ok' : undefined,
      },
      {
        label: 'Flores por perto',
        value: this.flores >= 0.8 ? 'muitas 🌸' : this.flores >= 0.5 ? 'algumas' : 'poucas',
        bar: this.flores,
      },
      {
        label: 'Próximo pote de mel',
        value: this.isFull('mel') ? 'potes cheios: colha!' : this.flying ? 'enchendo…' : 'parado',
        bar: this.honey,
      },
    ];
  }

  bubble() {
    if (this.output.mel >= 2) return { icon: '🍯', text: String(this.output.mel), tone: 'ready' };
    if (this.canSplit()) return { icon: '🐝', text: 'dividir', tone: 'info' };
    return null;
  }

  tip() {
    return 'Abelha sem ferrão é nativa do Brasil e não pica. Quanto mais flores, mais mel: o pomar florido na primavera é uma festa! Colmeia forte pode ser dividida: metade das abelhas vai para uma caixa nova.';
  }

  saveExtra() {
    return { colonies: this.colonies, forca: this.forca, honey: this.honey, divisoes: this.divisoes };
  }

  loadExtra(d) {
    for (const k of ['colonies', 'forca', 'honey', 'divisoes']) if (typeof d[k] === 'number' && Number.isFinite(d[k])) this[k] = d[k];
    this.colonies = Math.max(1, Math.min(this.def.maxColonies, Math.round(this.colonies)));
  }
}
