// Milharal e capineira: fileiras de milho (colhe e replanta; o pé seco vira palha)
// e uma touceira de capim-elefante (corta e ele rebrota).
// Adubo guardado aqui (esterco, composto ou biofertilizante) é usado sozinho: milho adubado
// cresce mais rápido e dá o dobro, capim adubado rebrota 2x mais rápido. Na seca o capim demora mais.
import { FarmModule, takeTurn } from '../FarmModule.js';

const ADUBOS = ['esterco', 'composto', 'biofertilizante'];

export class Milharal extends FarmModule {
  constructor(def) {
    super(def);
    this.rows = [];
    for (let i = 0; i < def.rows; i++) this.rows.push({ growth: 0, adubado: false, left: 0 });
    this.capimProgress = 0; // 0 a 1: o próximo capim
    this.capimAdubo = 0; // quantos capins ainda crescem rápido com a última porção de adubo
    this.aduboTurn = 0; // os adubos se revezam
  }

  /** A Manu acabou de preparar a terra (Simulation.build). */
  afterBuild() {
    const start = [0.85, 0.5, 0.2];
    this.rows.forEach((row, i) => {
      row.growth = start[i] ?? 0;
      row.adubado = i === 0;
      row.left = 0;
    });
    this.output.capim = 4;
    this.output.palha = 2;
  }

  adubo() {
    return ADUBOS.reduce((s, r) => s + (this.store[r] ?? 0), 0);
  }

  /** Qual adubo tem mais guardado (empate: esterco). */
  mainAdubo() {
    let best = ADUBOS[0];
    for (const r of ADUBOS) if ((this.store[r] ?? 0) > (this.store[best] ?? 0)) best = r;
    return best;
  }

  /** Usa uma porção de adubo, revezando entre os que tiver guardados. */
  takeAdubo() {
    return takeTurn(this, ADUBOS) !== null;
  }

  adubar(row) {
    if (row.adubado || !this.takeAdubo()) return;
    row.adubado = true;
  }

  tick(dt, sim) {
    for (const row of this.rows) {
      if (row.growth >= 1) continue;
      this.adubar(row); // adubo guardado aduba na hora as fileiras que estão crescendo
      row.growth += dt / (row.adubado ? this.def.growTimeAdubado : this.def.growTime);
      if (row.growth >= 1) {
        row.growth = 1;
        row.left = row.adubado ? this.def.yieldAdubado : this.def.yield;
      }
    }

    if (this.isFull('capim')) return; // capim alto: para de crescer até a Manu cortar
    if (this.capimAdubo <= 0 && this.takeAdubo()) this.capimAdubo = this.def.capimPerAdubo;
    const every = this.capimAdubo > 0 ? this.def.capimEveryAdubado : this.def.capimEvery;
    const seca = sim?.weather?.dry ? this.def.capimSeca : 1;
    this.capimProgress += (dt * seca) / every;
    if (this.capimProgress >= 1) {
      this.capimProgress -= 1;
      this.produce('capim', 1);
      if (this.capimAdubo > 0) this.capimAdubo -= 1;
    }
  }

  replant(row) {
    row.growth = 0;
    row.left = 0;
    row.adubado = false;
    this.produce('palha', this.def.palhaPerRow); // o pé seco do milho vira palha
    this.adubar(row);
  }

  outputKeys() {
    return ['milho', 'capim', 'palha'];
  }

  available(res) {
    if (res === 'milho') return this.rows.reduce((s, r) => s + (r.growth >= 1 ? r.left : 0), 0);
    return super.available(res);
  }

  take(res, n) {
    if (res !== 'milho') return super.take(res, n);
    let taken = 0;
    for (const row of this.rows) {
      if (taken >= n) break;
      if (row.growth < 1 || row.left <= 0) continue;
      const k = Math.min(row.left, n - taken);
      row.left -= k;
      taken += k;
      if (row.left <= 0) this.replant(row);
    }
    return taken;
  }

  collectVerb(res = null) {
    if (res === 'capim') return 'Cortar';
    if (res === 'palha') return 'Juntar';
    return 'Colher';
  }

  status(sim) {
    const lines = this.rows.map((r, i) => ({
      label: `Fileira de milho ${i + 1}${r.adubado ? ' · adubada' : ''}`,
      value: r.growth >= 1 ? `pronta! ${r.left} 🌽` : `${Math.floor(r.growth * 100)}%`,
      bar: r.growth,
      tone: r.growth >= 1 ? 'ok' : undefined,
    }));
    const cap = this.def.outputs.capim.cap;
    const capim = this.output.capim;
    const seca = sim?.weather?.dry ? ' · seca, cresce devagar' : '';
    lines.push({
      label: `Capim${this.capimAdubo > 0 ? ' · adubado, cresce 2x' : ''}${seca}`,
      value: capim >= cap ? `${capim}/${cap} 🌱 alto! corte` : `${capim}/${cap} 🌱`,
      bar: capim / cap,
      tone: capim >= cap ? 'ok' : undefined,
    });
    lines.push({ label: 'Palha seca', value: `${this.output.palha}/${this.def.outputs.palha.cap} 🌾` });
    const known = (r) => !sim || sim.resourceUnlocked(r) || this.store[r] > 0;
    const adubo = [['esterco', '💩'], ['composto', '🟫'], ['biofertilizante', '🧪']]
      .filter(([r]) => r !== 'biofertilizante' || known(r))
      .map(([r, icon]) => `${icon} ${this.store[r]}/${this.def.inputs[r].cap}`)
      .join('  ·  ');
    lines.push({ label: 'Adubo guardado', value: adubo });
    return lines;
  }

  bubble() {
    const milho = this.available('milho');
    if (milho >= 2) return { icon: '🌽', text: String(milho), tone: 'ready' };
    if (this.output.capim >= 6) return { icon: '🌱', text: String(this.output.capim), tone: 'ready' };
    return null;
  }

  tip() {
    return 'Corte o capim que ele rebrota. Esterco, composto ou biofertilizante guardado aqui aduba sozinho: milho adubado dá 4 espigas e o capim cresce 2x mais rápido.';
  }

  saveExtra() {
    return { rows: this.rows.map((r) => ({ ...r })), capimProgress: this.capimProgress, capimAdubo: this.capimAdubo, aduboTurn: this.aduboTurn };
  }

  loadExtra(d) {
    if (Array.isArray(d.rows)) d.rows.forEach((r, i) => this.rows[i] && Object.assign(this.rows[i], r));
    if (typeof d.capimProgress === 'number') this.capimProgress = d.capimProgress;
    if (typeof d.capimAdubo === 'number') this.capimAdubo = d.capimAdubo;
    if (typeof d.aduboTurn === 'number') this.aduboTurn = d.aduboTurn;
  }
}
