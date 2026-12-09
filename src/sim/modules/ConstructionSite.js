// Terreno demarcado de um módulo que a Manu ainda vai construir.
// Recebe os materiais de def.build.needs; quando tem tudo, o botão "Construir" aparece
// e a Simulation troca este terreno pelo módulo de verdade (Simulation.build).
// Entregar material aqui não liga ciclos: só conta para a obra.
import { FarmModule } from '../FarmModule.js';
import { resIcon, resShort } from '../../config/resources.js';

export class ConstructionSite extends FarmModule {
  constructor(def) {
    super(def);
    this.store = {};
    for (const r of Object.keys(def.build.needs)) this.store[r] = 0;
    this.output = {};
  }

  get isSite() {
    return true;
  }

  get needs() {
    return this.def.build.needs;
  }

  inputKeys() {
    return Object.keys(this.needs);
  }

  accepts(res) {
    return this.needs[res] != null;
  }

  inputSpace(res) {
    return this.accepts(res) ? Math.max(0, this.needs[res] - this.store[res]) : 0;
  }

  storedLabel(res) {
    return `${this.store[res]}/${this.needs[res]}`;
  }

  outputKeys() {
    return [];
  }

  /** Quanto falta de cada material: [{ res, n }]. */
  missing() {
    return this.inputKeys()
      .map((res) => ({ res, n: this.needs[res] - this.store[res] }))
      .filter((m) => m.n > 0);
  }

  ready() {
    return this.missing().length === 0;
  }

  progress() {
    const total = Object.values(this.needs).reduce((s, n) => s + n, 0);
    return this.storedTotal() / total;
  }

  status() {
    const lines = [
      {
        label: 'Terreno demarcado',
        value: this.ready() ? 'tudo pronto para construir!' : 'esperando os materiais',
        bar: this.progress(),
        tone: this.ready() ? 'ok' : undefined,
      },
    ];
    for (const res of this.inputKeys()) {
      const have = this.store[res];
      const need = this.needs[res];
      lines.push({
        label: `${resIcon(res)} ${resShort(res)}`,
        value: have >= need ? `${have}/${need} ✓` : `${have}/${need}`,
        bar: have / need,
        tone: have >= need ? 'ok' : undefined,
      });
    }
    return lines;
  }

  actions() {
    const ready = this.ready();
    const falta = this.missing()
      .map((m) => `${m.n} ${resIcon(m.res)}`)
      .join(' + ');
    return [
      {
        id: 'construir',
        label: this.def.build.label,
        enabled: ready,
        primary: ready,
        hint: ready ? 'Tudo entregue. É só construir!' : `Ainda falta: ${falta}.`,
      },
    ];
  }

  bubble(sim) {
    if (this.ready()) return { icon: '🔨', text: 'construir!', tone: 'ready' };
    if (this.storedTotal() > 0) return { icon: '🔨', text: `${Math.round(this.progress() * 100)}%`, tone: 'info' };
    if (sim?.missions?.current?.build === this.id) return { icon: '🔨', text: 'aqui', tone: 'info' };
    return null;
  }

  tip() {
    return this.def.build.tip ?? 'Entregue os materiais aqui e clique em construir.';
  }

  serialize() {
    return { site: true, store: { ...this.store } };
  }

  load(data) {
    if (!data) return;
    for (const k of Object.keys(this.store)) {
      const n = data.store?.[k];
      if (typeof n === 'number') this.store[k] = Math.max(0, Math.min(n, this.needs[k]));
    }
  }
}
