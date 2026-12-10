// Horta: canteiros crescem sozinhos. Adubados (composto, húmus ou biofertilizante)
// crescem mais rápido e rendem mais. A terra precisa de umidade: a chuva molha e,
// na seca, a água da cisterna guardada no regador é usada sozinha (antes da cisterna,
// o barril da casa dá conta, menos no inverno).
import { FarmModule, takeTurn } from '../FarmModule.js';

const ADUBOS = ['humus', 'composto', 'biofertilizante'];

const CROPS = [
  { id: 'alface', name: 'Alface' },
  { id: 'couve', name: 'Couve' },
  { id: 'cenoura', name: 'Cenoura' },
  { id: 'alface', name: 'Alface' },
];

export class Horta extends FarmModule {
  constructor(def) {
    super(def);
    this.beds = [];
    for (let i = 0; i < def.beds; i++) {
      const ready = i < 2;
      this.beds.push({
        crop: CROPS[i % CROPS.length].id,
        growth: ready ? 1 : 0.3 + i * 0.12,
        adubado: ready,
        humus: false, // adubado com húmus de minhoca (rende ainda mais)
        left: ready ? def.yieldAdubado : 0,
      });
    }
    this.aduboTurn = 0; // os adubos se revezam: nenhum fica parado entupindo o balde
    this.umidade = 1; // terra molhada (0 a 1)
    this.regou = 0; // segundos desde que o regador molhou (para a animação)
  }

  cropName(id) {
    return CROPS.find((c) => c.id === id)?.name ?? id;
  }

  /** Aduba o canteiro revezando os adubos guardados: assim todos são usados e nenhum entope o balde. */
  adubar(bed) {
    if (bed.adubado) return;
    const r = takeTurn(this, ADUBOS);
    if (!r) return;
    bed.adubado = true;
    bed.humus = r === 'humus';
  }

  aduboTotal() {
    return ADUBOS.reduce((s, r) => s + (this.store[r] ?? 0), 0);
  }

  get dry() {
    return this.umidade < 0.08;
  }

  /** A bomba da cisterna enche o regador quando ele está quase vazio. */
  wantsWater() {
    return this.store.agua < 2;
  }

  /**
   * Antes da cisterna, a Manu molha a horta com o barril da casa. Ele é pequeno:
   * na seca (inverno) fica vazio e a terra resseca.
   */
  barril(sim) {
    return !!sim && !sim.isBuilt('cisterna') && !sim.weather?.dry;
  }

  /** Chuva molha a terra; sem chuva ela seca e o regador molha sozinho. */
  updateWater(dt, sim) {
    const rain = sim?.weather?.rainAt(sim.now) ?? 0;
    if (rain > 0.05) this.umidade = Math.min(1, this.umidade + dt * 0.12 * rain);
    else this.umidade = Math.max(0, this.umidade - dt / this.def.dryTime);
    if (this.regou < 99) this.regou += dt;
    if (this.umidade >= 0.35) return;
    if (this.store.agua >= 1) {
      this.store.agua -= 1;
      this.umidade = Math.min(1, this.umidade + this.def.waterPerBucket);
      this.regou = 0;
    } else if (this.barril(sim)) {
      this.umidade = Math.min(1, this.umidade + this.def.waterPerBucket);
      this.regou = 0;
    }
  }

  growTime(bed) {
    if (bed.humus) return this.def.growTimeHumus;
    return bed.adubado ? this.def.growTimeAdubado : this.def.growTime;
  }

  bedYield(bed) {
    if (bed.humus) return this.def.yieldHumus;
    return bed.adubado ? this.def.yieldAdubado : this.def.yield;
  }

  tick(dt, sim) {
    this.updateWater(dt, sim);
    const speed = this.dry ? this.def.dryFactor : 1;
    for (const bed of this.beds) {
      if (bed.growth >= 1) continue;
      // adubo guardado aduba na hora os canteiros que ainda estão crescendo
      this.adubar(bed);
      bed.growth += (dt * speed) / this.growTime(bed);
      if (bed.growth >= 1) {
        bed.growth = 1;
        bed.left = this.bedYield(bed);
      }
    }
  }

  replant(bed) {
    bed.growth = 0;
    bed.left = 0;
    bed.adubado = false;
    bed.humus = false;
    this.adubar(bed);
    this.produce('restos', 1); // folhas velhas da colheita
  }

  outputKeys() {
    return ['verdura', 'restos'];
  }

  available(res) {
    if (res === 'verdura') return this.beds.reduce((s, b) => s + (b.growth >= 1 ? b.left : 0), 0);
    return super.available(res);
  }

  take(res, n) {
    if (res !== 'verdura') return super.take(res, n);
    let taken = 0;
    for (const bed of this.beds) {
      if (taken >= n) break;
      if (bed.growth < 1 || bed.left <= 0) continue;
      const k = Math.min(bed.left, n - taken);
      bed.left -= k;
      taken += k;
      if (bed.left <= 0) this.replant(bed);
    }
    return taken;
  }

  collectVerb() {
    return 'Colher';
  }

  problem() {
    return this.isFull('restos') ? 'O monte de folhas velhas da horta está cheio. Leve para as galinhas ou para a composteira.' : null;
  }

  status(sim) {
    const lines = this.beds.map((b, i) => ({
      label: `Canteiro ${i + 1} · ${this.cropName(b.crop)}${b.humus ? ' · com húmus' : b.adubado ? ' · adubado' : ''}`,
      value: b.growth >= 1 ? `pronto! ${b.left} 🥬` : `${Math.floor(b.growth * 100)}%${this.dry ? ' · devagar' : ''}`,
      bar: b.growth,
      tone: b.growth >= 1 ? 'ok' : undefined,
    }));
    const known = (r) => !sim || sim.resourceUnlocked(r) || this.store[r] > 0;
    const u = this.umidade;
    lines.push({
      label: this.barril(sim) && !known('agua') ? 'Umidade da terra · barril da casa' : 'Umidade da terra',
      value: this.dry ? 'seca! crescendo devagar' : u > 0.6 ? 'molhadinha' : 'secando',
      bar: u,
      tone: this.dry ? 'bad' : u < 0.35 ? 'warn' : 'ok',
    });
    const adubo = [['composto', '🟫'], ['humus', '🟤'], ['biofertilizante', '🧪']]
      .filter(([r]) => r === 'composto' || known(r))
      .map(([r, icon]) => `${icon} ${this.store[r]}/${this.def.inputs[r].cap}`)
      .join('  ·  ');
    lines.push({ label: 'Adubo guardado', value: adubo });
    if (known('agua')) lines.push({ label: 'Água no regador', value: `${this.store.agua}/${this.def.inputs.agua.cap} 💧` });
    return lines;
  }

  bubble() {
    if (this.problem()) return { icon: '🪰', text: 'folhas velhas', tone: 'warn' };
    const ready = this.available('verdura');
    if (ready > 0) return { icon: '🥬', text: String(ready), tone: 'ready' };
    if (this.dry) return { icon: '💧', text: 'seca', tone: 'warn' };
    return null;
  }

  tip(sim) {
    const agua = sim && !sim.resourceUnlocked('agua')
      ? ' Enquanto não tem cisterna, a Manu rega com o barril da casa, mas na seca (inverno) ele fica vazio e a terra resseca.'
      : ' Água deixada aqui fica no regador e molha a terra sozinha.';
    return `Canteiro adubado cresce mais rápido: com composto ou biofertilizante dá 3 verduras e com húmus de minhoca dá 4, em vez de 1.${agua}`;
  }

  saveExtra() {
    return { beds: this.beds.map((b) => ({ ...b })), umidade: this.umidade, aduboTurn: this.aduboTurn };
  }

  loadExtra(d) {
    if (Array.isArray(d.beds)) d.beds.forEach((b, i) => this.beds[i] && Object.assign(this.beds[i], b));
    if (typeof d.umidade === 'number') this.umidade = d.umidade;
    if (typeof d.aduboTurn === 'number') this.aduboTurn = d.aduboTurn;
  }
}
