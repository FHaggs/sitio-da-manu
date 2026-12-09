// Horta: canteiros crescem sozinhos. Com composto, crescem mais rápido e rendem o triplo.
import { FarmModule } from '../FarmModule.js';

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
  }

  cropName(id) {
    return CROPS.find((c) => c.id === id)?.name ?? id;
  }

  /**
   * Aduba o canteiro com o adubo que tiver mais guardado (empate: húmus).
   * Assim os dois são usados e nenhum fica parado entupindo o balde.
   */
  adubar(bed) {
    if (bed.adubado) return;
    const { humus, composto } = this.store;
    if (humus < 1 && composto < 1) return;
    bed.adubado = true;
    if (humus >= composto) {
      this.store.humus -= 1;
      bed.humus = true;
    } else {
      this.store.composto -= 1;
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

  tick(dt) {
    for (const bed of this.beds) {
      if (bed.growth >= 1) continue;
      // adubo guardado aduba na hora os canteiros que ainda estão crescendo
      this.adubar(bed);
      bed.growth += dt / this.growTime(bed);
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

  status() {
    const lines = this.beds.map((b, i) => ({
      label: `Canteiro ${i + 1} · ${this.cropName(b.crop)}${b.humus ? ' · com húmus' : b.adubado ? ' · adubado' : ''}`,
      value: b.growth >= 1 ? `pronto! ${b.left} 🥬` : `${Math.floor(b.growth * 100)}%`,
      bar: b.growth,
      tone: b.growth >= 1 ? 'ok' : undefined,
    }));
    lines.push({ label: 'Adubo guardado', value: `🟫 ${this.store.composto}/${this.def.inputs.composto.cap}  ·  🟤 ${this.store.humus}/${this.def.inputs.humus.cap}` });
    return lines;
  }

  bubble() {
    if (this.problem()) return { icon: '🪰', text: 'folhas velhas', tone: 'warn' };
    const ready = this.available('verdura');
    if (ready > 0) return { icon: '🥬', text: String(ready), tone: 'ready' };
    return null;
  }

  tip() {
    return 'Canteiro adubado cresce mais rápido: com composto dá 3 verduras e com húmus de minhoca dá 4, em vez de 1. O adubo que você deixa aqui é usado sozinho.';
  }

  saveExtra() {
    return { beds: this.beds.map((b) => ({ ...b })) };
  }

  loadExtra(d) {
    if (Array.isArray(d.beds)) d.beds.forEach((b, i) => this.beds[i] && Object.assign(this.beds[i], b));
  }
}
