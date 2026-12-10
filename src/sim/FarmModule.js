// Base de todo módulo do sítio: guarda entradas (store) e produtos prontos (output).
// Cada módulo concreto decide como transformar uma coisa na outra em tick().

/**
 * Usa uma porção de um dos recursos da lista, revezando (m.aduboTurn guarda a vez).
 * Assim, com vários adubos guardados, todos vão sendo usados. Retorna o recurso usado.
 */
export function takeTurn(m, list) {
  const n = list.length;
  const start = (m.aduboTurn ?? 0) % n;
  for (let i = 0; i < n; i++) {
    const r = list[(start + i) % n];
    if ((m.store[r] ?? 0) >= 1) {
      m.store[r] -= 1;
      m.aduboTurn = (start + i + 1) % n;
      return r;
    }
  }
  return null;
}

export class FarmModule {
  constructor(def) {
    this.def = def;
    this.id = def.id;
    this.store = {};
    for (const r of Object.keys(def.inputs ?? {})) this.store[r] = 0;
    this.output = {};
    for (const r of Object.keys(def.outputs ?? {})) this.output[r] = 0;
  }

  get name() {
    return this.def.name;
  }

  /** Terreno ainda não construído (canteiro de obras ou etapa futura)? */
  get isSite() {
    return false;
  }

  // ---------------------------------------------------------------- entradas
  inputKeys() {
    return Object.keys(this.def.inputs ?? {});
  }

  accepts(res) {
    return !!this.def.inputs?.[res];
  }

  storedTotal() {
    let t = 0;
    for (const n of Object.values(this.store)) t += n;
    return t;
  }

  /** Quanto ainda cabe deste recurso. */
  inputSpace(res) {
    if (!this.accepts(res)) return 0;
    let space = this.def.inputs[res].cap - (this.store[res] ?? 0);
    if (this.def.sharedCap != null) space = Math.min(space, this.def.sharedCap - this.storedTotal());
    return Math.max(0, Math.floor(space));
  }

  receive(res, n) {
    const k = Math.min(n, this.inputSpace(res));
    if (k > 0) this.store[res] = (this.store[res] ?? 0) + k;
    return k;
  }

  /** Texto "quanto tem aqui" mostrado no painel ao lado do botão de entregar. */
  storedLabel(res) {
    const cap = this.def.sharedCap ?? this.def.inputs[res].cap;
    const have = this.def.sharedCap != null ? this.storedTotal() : this.store[res];
    return `${have}/${cap}`;
  }

  // ---------------------------------------------------------------- saídas
  outputKeys() {
    return Object.keys(this.def.outputs ?? {});
  }

  available(res) {
    return Math.floor(this.output[res] ?? 0);
  }

  take(res, n) {
    const k = Math.min(n, this.available(res));
    if (k > 0) this.output[res] -= k;
    return k;
  }

  /** Limite de uma saída (melhorias podem aumentar). */
  outputCap(res) {
    return this.def.outputs[res].cap;
  }

  /** Produz até o limite da saída. Retorna quanto realmente produziu. */
  produce(res, n) {
    const cap = this.outputCap(res);
    const room = Math.max(0, cap - this.output[res]);
    const k = Math.min(n, room);
    this.output[res] += k;
    return k;
  }

  isFull(res) {
    return this.output[res] >= this.outputCap(res);
  }

  // ---------------------------------------------------------------- comportamento
  tick(_dt, _sim) {}

  /** Botões extras do painel: [{ id, label, enabled, hint, primary }] */
  actions(_sim) {
    return [];
  }

  doAction(_id, _sim) {
    return null;
  }

  /** Verbo do botão de pegar ("Colher", "Pegar", "Juntar"...). res = null é o título da seção. */
  collectVerb(_res = null) {
    return 'Pegar';
  }

  /** Linhas de status do painel: [{ label, value, bar, tone }] */
  status(_sim) {
    return [];
  }

  /** Balãozinho sobre o módulo: { icon, text, tone } ou null. */
  bubble(_sim) {
    return null;
  }

  /** Texto do problema atual (atrai moscas) ou null. */
  problem() {
    return null;
  }

  tip() {
    return null;
  }

  // ---------------------------------------------------------------- salvar
  serialize() {
    const built = this.def.build ? { built: true } : {};
    return { ...built, store: { ...this.store }, output: { ...this.output }, ...this.saveExtra() };
  }

  load(data) {
    if (!data) return;
    for (const k of Object.keys(this.store)) if (data.store?.[k] != null) this.store[k] = data.store[k];
    for (const k of Object.keys(this.output)) if (data.output?.[k] != null) this.output[k] = data.output[k];
    this.loadExtra(data);
  }

  saveExtra() {
    return {};
  }

  loadExtra(_data) {}
}
