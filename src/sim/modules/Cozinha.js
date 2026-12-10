// Cozinha (dentro da casa): verduras, ovos, leite, frutas e mel → refeições para a família + restos orgânicos.
// O cardápio varia: depois de cada prato, a cozinha tenta a receita seguinte da lista que der para fazer
// (assim nenhum ingrediente fica encalhado na despensa).
// Com biogás do biodigestor o fogão esquenta na hora e cozinha quase duas vezes mais rápido.
import { FarmModule } from '../FarmModule.js';
import { resIcon } from '../../config/resources.js';

export class Cozinha extends FarmModule {
  constructor(def) {
    super(def);
    this.cooking = null; // { id, t, gas }
    this.menuTurn = 0; // de onde começa a procurar o próximo prato
  }

  recipe(id) {
    return this.def.recipes.find((r) => r.id === id);
  }

  canCook(r) {
    return Object.entries(r.needs).every(([res, n]) => this.store[res] >= n);
  }

  /** O próximo prato: a receita seguinte do cardápio que der para fazer. { r, k } ou null. */
  nextRecipe() {
    const list = this.def.recipes;
    for (let i = 0; i < list.length; i++) {
      const k = (this.menuTurn + i) % list.length;
      if (this.canCook(list[k])) return { r: list[k], k };
    }
    return null;
  }

  tick(dt, sim) {
    if (!this.cooking) {
      if (this.isFull('restos')) return; // lixeira cheia: a cozinha para
      const next = this.nextRecipe();
      if (!next) return;
      const r = next.r;
      this.menuTurn = (next.k + 1) % this.def.recipes.length;
      for (const [res, n] of Object.entries(r.needs)) this.store[res] -= n;
      this.cooking = { id: r.id, t: 0, gas: this.takeGas(sim) };
      return;
    }
    this.cooking.t += dt;
    if (this.cooking.t >= this.cookTime()) {
      const r = this.recipe(this.cooking.id);
      for (const [res, n] of Object.entries(r.gives)) this.produce(res, n);
      this.cooking = null;
      sim.stats.refeicoes++;
      sim.emit('meal', { recipe: r.id, name: r.name });
    }
  }

  /** Pega uma porção de biogás para o fogão (se o biodigestor tiver). */
  takeGas(sim) {
    const bio = sim.modules.get('biodigestor');
    if (!sim.isBuilt('biodigestor') || !bio.useGas()) return false;
    sim.touchLink('biogas-cozinha');
    sim.stats.biogas = (sim.stats.biogas ?? 0) + 1;
    return true;
  }

  cookTime() {
    return this.cooking?.gas ? this.def.cookTimeGas : this.def.cookTime;
  }

  problem() {
    return this.isFull('restos') ? 'A lixeira de restos encheu e a cozinha parou. Leve os restos para as galinhas, a composteira ou as minhocas.' : null;
  }

  status(sim) {
    const r = this.cooking && this.recipe(this.cooking.id);
    const restos = this.output.restos;
    const cap = this.def.outputs.restos.cap;
    const waiting = this.def.recipes.some((x) => this.canCook(x)) ? 'Começando…' : 'Esperando ingredientes';
    return [
      {
        label: this.cooking?.gas ? 'Fogão a biogás 🔥' : 'Fogão a lenha',
        value: r ? `Fazendo ${r.name.toLowerCase()}` : this.problem() ? 'Parado' : waiting,
        bar: r ? this.cooking.t / this.cookTime() : null,
        tone: this.problem() ? 'bad' : r ? 'ok' : undefined,
      },
      { label: 'Refeições servidas', value: `🍲 ${sim.stats.refeicoes}` },
      {
        label: 'Restos na lixeira',
        value: `${restos}/${cap}`,
        bar: restos / cap,
        tone: restos >= cap ? 'bad' : restos >= cap * 0.75 ? 'warn' : undefined,
      },
    ];
  }

  bubble() {
    if (this.problem()) return { icon: '🪰', text: 'lixeira cheia', tone: 'warn' };
    if (this.output.restos >= 4) return { icon: '🍃', text: String(this.output.restos), tone: 'ready' };
    if (this.cooking) return { icon: '🍳', text: '', tone: 'info' };
    return null;
  }

  actions(sim) {
    const h = sim.clock.hours;
    const late = sim.clock.isNight || h >= 18;
    return late ? [{ id: 'dormir', label: '😴 Dormir até de manhã', enabled: true, primary: true, hint: 'A noite passa e o sítio continua trabalhando.' }] : [];
  }

  doAction(id, sim) {
    if (id === 'dormir') return sim.sleep() ? { toast: `Bom dia! Começa o dia ${sim.clock.day}.` } : null;
    return null;
  }

  /** Receitas que já dá para fazer no sítio (os ingredientes já existem), com os ingredientes. */
  tip(sim) {
    const known = this.def.recipes.filter((r) => !sim || Object.keys(r.needs).every((res) => sim.resourceUnlocked(res)));
    const list = known.map((r) => {
      const needs = Object.entries(r.needs)
        .map(([res, n]) => `${n} ${resIcon(res)}`)
        .join(' + ');
      return `${r.name.toLowerCase()} (${needs})`;
    });
    return `Receitas: ${list.join(', ')}. O cardápio varia e cada prato devolve restos para o sítio.`;
  }

  saveExtra() {
    return { cooking: this.cooking, menuTurn: this.menuTurn };
  }

  loadExtra(d) {
    this.cooking = d.cooking && this.recipe(d.cooking.id) ? d.cooking : null;
    this.menuTurn = Number.isInteger(d.menuTurn) ? d.menuTurn % this.def.recipes.length : 0;
  }
}
