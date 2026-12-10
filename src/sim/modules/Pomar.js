// Pomar agroflorestal: bananeiras, laranjeiras e mangueiras crescendo juntas com o feijão-guandu.
// - As árvores crescem devagar (maturity) e, adultas, dão frutas mais rápido.
// - Adubo guardado aqui (composto, húmus ou biofertilizante) é absorvido aos poucos:
//   adubadas, as árvores crescem e dão frutas 1,5x mais rápido.
// - A galhada cresce e fecha a copa: falta luz embaixo e saem menos frutas. A poda abre a copa
//   e rende galhos para a composteira (o que não cabe na pilha fica no chão e vira adubo).
// - Com o tempo aparecem lagartas. As galinhas, chamadas pela Manu, comem os bichinhos
//   (proteína para elas!) e adubam o chão com o esterco. Nada de veneno.
// - As abelhas do meliponário polinizam as flores: flor polinizada vira fruta.
import { FarmModule, takeTurn } from '../FarmModule.js';

const ADUBOS = ['composto', 'humus', 'biofertilizante'];

/** Quanto o pomar floresce em cada estação. */
const FLORADA = { primavera: 1, verao: 0.8, outono: 0.6, inverno: 0.45 };

/** Lagartas a partir daqui viram problema. */
export const PRAGA_ALTA = 0.6;
/** Copa fechada a partir daqui. */
export const COPA_FECHADA = 0.9;

export class Pomar extends FarmModule {
  constructor(def) {
    super(def);
    this.maturity = def.startMaturity; // 0 a 1: mudas → agrofloresta adulta
    this.fruitProgress = 0; // 0 a 1: a próxima fruta
    this.adubo = 0; // segundos de "árvores adubadas" que ainda restam
    this.aduboTurn = 0; // os adubos se revezam
    this.galhada = 0.3; // 0 = copa aberta, 1 = copa fechada (falta luz embaixo)
    this.pragas = 0; // 0 a 1: lagartas nas folhas
    this.galinhas = 0; // segundos que as galinhas ainda ficam ciscando no pomar
    this.polinizado = 0; // segundos que as flores ainda ficam polinizadas
    this.podas = 0; // quantas podas a Manu já fez (a vista usa para soltar as folhinhas)
  }

  /** A Manu acabou de plantar (Simulation.build): as bananeiras já chegam com um cacho. */
  afterBuild() {
    this.output.fruta = 2;
  }

  /** Árvores adubadas agora? (adubo guardado ou o esterco das galinhas ciscando) */
  get adubado() {
    return this.adubo > 0 || this.galinhas > 0;
  }

  /** Luz embaixo da copa: com a copa fechada saem menos frutas (0,55 a 1). */
  get luz() {
    return this.galhada > 0.7 ? 1 - (this.galhada - 0.7) * 1.5 : 1;
  }

  /** Folhas sadias: muitas lagartas comem as folhas e as flores (0,4 a 1). */
  get saude() {
    return this.pragas > 0.3 ? 1 - ((this.pragas - 0.3) / 0.7) * 0.6 : 1;
  }

  get lagartas() {
    return this.pragas >= PRAGA_ALTA && this.galinhas <= 0;
  }

  get copaFechada() {
    return this.galhada >= COPA_FECHADA;
  }

  /** Quanto o pomar está florido agora (0 a 1): mais na primavera, menos na seca. */
  flor(sim) {
    const season = sim?.weather?.season().id ?? 'primavera';
    return (0.4 + 0.6 * this.maturity) * (FLORADA[season] ?? 1);
  }

  /** As abelhas visitaram as flores. */
  polinizar(seconds) {
    this.polinizado = Math.max(this.polinizado, seconds);
  }

  /** Frutas por segundo agora. */
  fruitRate(sim) {
    const d = this.def;
    let rate = (0.3 + 0.7 * this.maturity) / d.fruitEvery;
    if (this.adubado) rate *= d.aduboBoost;
    if (this.polinizado > 0) rate *= d.polinizacaoBoost;
    rate *= this.luz * this.saude;
    if (sim?.weather?.dry) rate *= d.seca;
    return rate;
  }

  tick(dt, sim) {
    const d = this.def;
    // adubo: quando acaba uma porção, as árvores absorvem a próxima
    if (this.adubo > 0) this.adubo = Math.max(0, this.adubo - dt);
    if (this.adubo <= 0 && takeTurn(this, ADUBOS)) this.adubo = d.aduboTime;
    const boost = this.adubado ? d.aduboBoost : 1;

    if (this.maturity < 1) this.maturity = Math.min(1, this.maturity + (dt / d.growTime) * boost);
    this.galhada = Math.min(1, this.galhada + (dt / d.galhadaTime) * (0.5 + 0.5 * this.maturity) * (this.adubado ? 1.3 : 1));
    if (this.polinizado > 0) this.polinizado = Math.max(0, this.polinizado - dt);

    // galinhas no pomar: comem as lagartas (proteína para elas) e o esterco aduba o chão
    if (this.galinhas > 0) {
      if (sim.clock.isNight) this.galinhas = 0; // de noite voltam para o poleiro
      else {
        this.galinhas = Math.max(0, this.galinhas - dt);
        const eaten = Math.min(this.pragas, dt / d.henEat);
        this.pragas -= eaten;
        const g = sim.modules.get('galinheiro');
        if (g && !g.isSite && g.protein !== undefined) {
          g.protein = Math.min(1, g.protein + eaten * 1.5);
          g.fill = Math.min(1, g.fill + eaten * 0.5);
        }
        sim.touchLink('galinhas-pomar');
      }
    } else {
      this.pragas = Math.min(1, this.pragas + dt / d.pragaTime);
    }

    // frutas (com o pé carregado, as frutas esperam a Manu colher)
    if (this.isFull('fruta')) return;
    this.fruitProgress += dt * this.fruitRate(sim);
    while (this.fruitProgress >= 1) {
      this.fruitProgress -= 1;
      this.produce('fruta', 1);
    }
  }

  /** Galhos que a poda de agora rende. */
  galhosDaPoda() {
    return Math.max(1, Math.round(this.galhada * this.def.galhosPorPoda));
  }

  collectVerb(res = null) {
    return res === 'galhos' ? 'Juntar' : 'Colher';
  }

  actions(sim) {
    const d = this.def;
    const night = sim.clock.isNight;
    const pode = this.galhada >= d.podaMin;
    const fora = this.galinhas > 0;
    return [
      {
        id: 'podar',
        label: this.copaFechada ? '✂️ Podar (a copa fechou!)' : '✂️ Podar as árvores',
        enabled: pode,
        primary: this.copaFechada,
        hint: pode ? `A poda abre a copa para o sol e rende ${this.galhosDaPoda()} 🪵 galhos para a composteira.` : 'Ainda não precisa: os galhos estão crescendo.',
      },
      {
        id: 'galinhas',
        label: fora ? `🐔 Galinhas no pomar (${Math.ceil(this.galinhas)}s)` : '🐔 Chamar as galinhas',
        enabled: !night && !fora,
        primary: this.lagartas && !night,
        hint: night
          ? 'As galinhas estão dormindo no poleiro. Amanhã cedo elas vêm.'
          : fora
            ? 'Elas estão ciscando o mato e comendo as lagartas.'
            : 'Elas comem as lagartas e ainda adubam o chão com o esterco.',
      },
    ];
  }

  doAction(id, sim) {
    if (id === 'podar') {
      if (this.galhada < this.def.podaMin) return null;
      const n = this.galhosDaPoda();
      const got = this.produce('galhos', n);
      // o que não cabe na pilha fica no chão, cobrindo a terra, e vira adubo
      if (n > got) this.adubo += (n - got) * 10;
      this.galhada = 0;
      this.podas += 1;
      const resto = n > got ? ' Os que não couberam na pilha ficaram no chão, cobrindo a terra.' : '';
      return { toast: `Poda feita! A luz entrou na agrofloresta e saíram ${n} 🪵 galhos.${resto}`, icon: '✂️' };
    }
    if (id === 'galinhas') {
      if (sim.clock.isNight || this.galinhas > 0) return null;
      this.galinhas = this.def.henTime;
      sim.touchLink('galinhas-pomar');
      return { toast: 'Piu, piu, piu! As galinhas vieram correndo ciscar o mato e comer as lagartas.', icon: '🐔' };
    }
    return null;
  }

  problem() {
    if (this.lagartas) return 'Lagartas comendo as folhas do pomar! Chame as galinhas: elas comem os bichinhos, sem precisar de veneno.';
    if (this.copaFechada) return 'A copa fechou e falta luz embaixo: o pomar quase não dá frutas. Pode as árvores!';
    return null;
  }

  problemIcon() {
    return this.lagartas ? '🐛' : '✂️';
  }

  /** Como vão as frutas (para o painel). */
  fruitNote(sim) {
    if (this.isFull('fruta')) return 'pé carregado: colha!';
    const k = this.fruitRate(sim) * this.def.fruitEvery;
    if (k >= 1.4) return 'rápido 👍';
    if (k >= 0.75) return 'amadurecendo…';
    if (this.saude < 0.8) return 'devagar: as lagartas comem as flores';
    if (this.luz < 0.8) return 'devagar: falta luz embaixo da copa';
    if (sim?.weather?.dry) return 'devagar: é tempo da seca';
    return 'devagar: as árvores ainda são novas';
  }

  status(sim) {
    const d = this.def;
    const lines = [
      {
        label: 'Agrofloresta',
        value: this.maturity >= 1 ? 'adulta 🌳' : `crescendo (${Math.round(this.maturity * 100)}%)`,
        bar: this.maturity,
        tone: this.maturity >= 1 ? 'ok' : undefined,
      },
      { label: 'Próxima fruta', value: this.fruitNote(sim), bar: this.fruitProgress },
      {
        label: 'Lagartas 🐛',
        value:
          this.galinhas > 0
            ? `as galinhas estão comendo (${Math.ceil(this.galinhas)}s)`
            : this.pragas >= PRAGA_ALTA
              ? 'muitas! chame as galinhas'
              : this.pragas >= 0.3
                ? 'algumas'
                : 'quase nenhuma',
        bar: this.pragas,
        tone: this.pragas >= PRAGA_ALTA ? 'bad' : this.pragas >= 0.3 ? 'warn' : 'ok',
      },
      {
        label: 'Galhada',
        value: this.copaFechada ? 'copa fechada: pode!' : this.galhada >= d.podaMin ? 'já dá para podar' : 'copa aberta, com luz',
        bar: this.galhada,
        tone: this.copaFechada ? 'bad' : this.galhada >= 0.7 ? 'warn' : 'ok',
      },
      {
        label: 'Abelhas 🐝',
        value: this.polinizado > 0 ? 'polinizando as flores 🌸' : sim.isBuilt('colmeias') ? 'sem visitas agora' : 'ainda não tem: monte o meliponário',
        tone: this.polinizado > 0 ? 'ok' : undefined,
      },
    ];
    if (this.adubado) {
      const guardado = `🟫 ${this.store.composto}  ·  🟤 ${this.store.humus}  ·  🧪 ${this.store.biofertilizante}`;
      lines.push({ label: 'Adubo nas árvores', value: this.adubo > 0 ? guardado : 'esterco das galinhas 💩', bar: this.storedTotal() / d.sharedCap, tone: 'ok' });
    }
    return lines;
  }

  bubble() {
    if (this.lagartas) return { icon: '🐛', text: 'lagartas', tone: 'warn' };
    if (this.copaFechada) return { icon: '✂️', text: 'podar', tone: 'warn' };
    if (this.output.fruta >= 3) return { icon: '🍊', text: String(this.output.fruta), tone: 'ready' };
    if (this.output.galhos >= 4) return { icon: '🪵', text: String(this.output.galhos), tone: 'ready' };
    if (this.galinhas > 0) return { icon: '🐔', text: '', tone: 'info' };
    return null;
  }

  tip() {
    return 'Agrofloresta é plantar junto o que cresce rápido e o que cresce devagar: a bananeira dá fruta logo, laranja e manga demoram. Pode quando a copa fechar: o sol entra e os galhos viram composto. Lagarta? Chame as galinhas, nada de veneno! E com abelhas por perto, mais flores viram frutas.';
  }

  saveExtra() {
    const keys = ['maturity', 'fruitProgress', 'adubo', 'aduboTurn', 'galhada', 'pragas', 'galinhas', 'polinizado', 'podas'];
    return Object.fromEntries(keys.map((k) => [k, this[k]]));
  }

  loadExtra(d) {
    for (const k of ['maturity', 'fruitProgress', 'adubo', 'aduboTurn', 'galhada', 'pragas', 'galinhas', 'polinizado', 'podas']) {
      if (typeof d[k] === 'number' && Number.isFinite(d[k])) this[k] = d[k];
    }
  }
}
