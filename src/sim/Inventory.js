// O carrinho da Manu: tudo o que ela carrega, com limite de espaço.

export class Inventory {
  constructor(capacity = 20) {
    this.capacity = capacity;
    this.items = {};
  }

  get total() {
    let t = 0;
    for (const n of Object.values(this.items)) t += n;
    return t;
  }

  space() {
    return Math.max(0, this.capacity - this.total);
  }

  count(res) {
    return this.items[res] ?? 0;
  }

  add(res, n) {
    const k = Math.max(0, Math.min(Math.floor(n), this.space()));
    if (k > 0) this.items[res] = this.count(res) + k;
    return k;
  }

  remove(res, n) {
    const k = Math.max(0, Math.min(Math.floor(n), this.count(res)));
    if (k > 0) {
      this.items[res] -= k;
      if (this.items[res] <= 0) delete this.items[res];
    }
    return k;
  }

  list() {
    return Object.entries(this.items)
      .filter(([, n]) => n > 0)
      .map(([res, n]) => ({ res, n }));
  }

  serialize() {
    return { capacity: this.capacity, items: { ...this.items } };
  }

  load(data) {
    if (!data) return;
    this.capacity = data.capacity ?? this.capacity;
    this.items = { ...(data.items ?? {}) };
  }
}
