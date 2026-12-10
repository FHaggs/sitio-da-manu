// Banca da feira: a Manu deixa o que sobra no sítio e, de dia, os fregueses que entram
// pela porteira compram um produto cada um. As moedas vão direto para o cofrinho do sítio.
import { FarmModule } from '../FarmModule.js';
import { PRICES, SELLABLE } from '../../config/economy.js';
import { resIcon } from '../../config/resources.js';

export class Feira extends FarmModule {
  constructor(def) {
    super(def);
    this.timer = def.customerEvery;
    this.turn = 0; // cada freguês quer uma coisa: os pedidos vão revezando
    this.day = 0;
    this.soldToday = 0;
    this.earnedToday = 0;
    this.sales = 0; // vendas desde que a banca abriu (a vista usa para mandar o freguês embora)
    this.lastSale = null; // { res, price, age }
  }

  /** A feira está aberta agora? */
  isOpen(sim) {
    const h = sim.clock.hours;
    return h >= this.def.open[0] && h < this.def.open[1];
  }

  goods() {
    return SELLABLE.reduce((s, r) => s + (this.store[r] ?? 0), 0);
  }

  /** O próximo freguês leva o próximo produto da lista que tiver na banca. */
  pick() {
    const n = SELLABLE.length;
    for (let i = 0; i < n; i++) {
      const r = SELLABLE[(this.turn + i) % n];
      if (this.store[r] >= 1) {
        this.turn = (this.turn + i + 1) % n;
        return r;
      }
    }
    return null;
  }

  tick(dt, sim) {
    if (this.lastSale) this.lastSale.age += dt;
    const day = sim.clock.day;
    if (day !== this.day) {
      this.day = day;
      this.soldToday = 0;
      this.earnedToday = 0;
    }
    if (!this.isOpen(sim) || this.goods() <= 0) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += this.def.customerEvery;
    const res = this.pick();
    if (!res) return;
    this.store[res] -= 1;
    const price = PRICES[res];
    this.soldToday += 1;
    this.earnedToday += price;
    this.sales += 1;
    this.lastSale = { res, price, age: 0 };
    sim.stats.vendas = (sim.stats.vendas ?? 0) + 1;
    sim.earn(price);
    sim.emit('sale', { module: this.id, res, price });
  }

  actions(sim) {
    return [{ id: 'loja', label: '🪙 Melhorias e automações', primary: true, hint: `No cofrinho: ${sim.coins} 🪙` }];
  }

  /** "loja" só abre a janela de compras (quem cuida é a interface). */
  doAction(id) {
    return id === 'loja' ? { shop: true } : null;
  }

  status(sim) {
    const open = this.isOpen(sim);
    const goods = this.goods();
    const cap = SELLABLE.length * 6;
    return [
      {
        label: 'Fregueses',
        value: open ? (goods ? 'comprando até as 18h' : 'chegam, mas a banca está vazia') : 'a feira abre às 7h',
        tone: open && !goods ? 'warn' : open ? 'ok' : undefined,
      },
      { label: 'Produtos na banca', value: String(goods), bar: goods / cap },
      { label: 'Vendido hoje', value: `${this.soldToday} · ${this.earnedToday} 🪙` },
      { label: 'Cofrinho do sítio', value: `${sim.coins} 🪙`, tone: 'ok' },
      { label: 'Preços', value: SELLABLE.map((r) => `${resIcon(r)}${PRICES[r]}`).join(' ') },
    ];
  }

  bubble(sim) {
    if (this.lastSale && this.lastSale.age < 2.5) return { icon: '🪙', text: `+${this.lastSale.price}`, tone: 'ready' };
    if (this.isOpen(sim) && this.goods() === 0) return { icon: '🧺', text: 'vazia', tone: 'info' };
    return null;
  }

  tip() {
    return 'Cada freguês leva uma coisa e quer um produto diferente do anterior: banca variada vende mais. Húmus e leite valem mais. Com as moedas, compre melhorias e automações aqui na banca ou no botão 🪙.';
  }

  saveExtra() {
    return { timer: this.timer, turn: this.turn, day: this.day, soldToday: this.soldToday, earnedToday: this.earnedToday };
  }

  loadExtra(d) {
    for (const k of ['timer', 'turn', 'day', 'soldToday', 'earnedToday']) if (typeof d[k] === 'number') this[k] = d[k];
  }
}
