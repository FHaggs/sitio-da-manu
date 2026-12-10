// Bosque: as árvores soltam folhas secas, que a Manu junta com o rastelo.
// Composto, húmus ou biofertilizante que sobrar pode adubar as árvores: elas absorvem o adubo
// aos poucos e, bem nutridas, soltam folhas mais rápido. É a "válvula" para o adubo nunca encalhar.
import { FarmModule, takeTurn } from '../FarmModule.js';

const ADUBOS = ['composto', 'humus', 'biofertilizante'];

export class Bosque extends FarmModule {
  constructor(def) {
    super(def);
    this.output.folhas = def.startAmount;
    this.timer = 0;
    this.absorb = 0; // 0 a 1: a próxima porção de adubo que as árvores absorvem
  }

  get adubado() {
    return this.storedTotal() > 0;
  }

  tick(dt) {
    if (this.adubado) {
      this.absorb += dt / this.def.aduboTime;
      while (this.absorb >= 1 && this.adubado) {
        this.absorb -= 1;
        takeTurn(this, ADUBOS);
      }
      if (!this.adubado) this.absorb = 0;
    }
    this.timer += dt * (this.adubado ? this.def.aduboBoost : 1);
    while (this.timer >= this.def.regenEvery) {
      this.timer -= this.def.regenEvery;
      this.produce('folhas', 1);
    }
  }

  collectVerb() {
    return 'Juntar';
  }

  status() {
    const cap = this.def.outputs.folhas.cap;
    const falling = this.isFull('folhas') ? 'o monte está cheio' : this.adubado ? 'rápido (árvores adubadas)' : 'aos pouquinhos';
    const lines = [
      { label: 'Folhas no chão', value: `${this.output.folhas}/${cap} 🍂`, bar: this.output.folhas / cap },
      { label: 'Caindo mais folhas', value: falling, bar: this.timer / this.def.regenEvery },
    ];
    if (this.adubado) {
      lines.push({
        label: 'Adubo nas árvores',
        value: `🟫 ${this.store.composto}  ·  🟤 ${this.store.humus}  ·  🧪 ${this.store.biofertilizante}`,
        bar: this.storedTotal() / this.def.sharedCap,
        tone: 'ok',
      });
    }
    return lines;
  }

  bubble() {
    return this.output.folhas >= 8 ? { icon: '🍂', text: String(this.output.folhas), tone: 'ready' } : null;
  }

  tip() {
    return 'Folha seca é o “marrom” da composteira. Sobrou composto, húmus ou biofertilizante? As árvores também comem: adubadas, ficam fortes e soltam mais folhas.';
  }

  saveExtra() {
    return { timer: this.timer, absorb: this.absorb, aduboTurn: this.aduboTurn ?? 0 };
  }

  loadExtra(d) {
    this.timer = d.timer ?? 0;
    this.absorb = d.absorb ?? 0;
    this.aduboTurn = d.aduboTurn ?? 0;
  }
}

/** Módulo das próximas etapas: só mostra a placa e a descrição. */
export class Futuro extends FarmModule {
  get isSite() {
    return true;
  }

  status() {
    return [{ label: 'Chega na', value: `etapa ${this.def.future}` }];
  }
}
