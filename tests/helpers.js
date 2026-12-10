// Ajudantes dos testes: conferir números, construir rápido e a "Manu robô" que joga o sítio todo.
import assert from 'node:assert/strict';
import { LINKS } from '../src/config/cycles.js';
import { MODULES } from '../src/config/modules.js';

/** Confere se nenhum número ficou estranho (negativo, infinito, passando do limite). */
export function sane(sim) {
  for (const m of sim.modules.values()) {
    for (const [k, v] of Object.entries(m.store)) {
      assert.ok(Number.isFinite(v) && v >= 0, `${m.id}.store.${k} = ${v}`);
    }
    for (const [k, v] of Object.entries(m.output)) {
      assert.ok(Number.isFinite(v) && v >= 0, `${m.id}.output.${k} = ${v}`);
      const cap = m.outputCap ? m.outputCap(k) : m.def.outputs[k].cap;
      assert.ok(v <= cap + 1e-9, `${m.id}.output.${k} = ${v} passou do limite ${cap}`);
    }
    for (const r of m.outputKeys()) assert.ok(Number.isFinite(m.available(r)) && m.available(r) >= 0, `${m.id}.available(${r})`);
    for (const k of ['energy', 'gas', 'umidade', 'sujeira', 'pop', 'fill', 'adubo', 'galinhas', 'polinizado']) {
      if (typeof m[k] !== 'function' && m[k] !== undefined) assert.ok(Number.isFinite(m[k]) && m[k] >= -1e-9, `${m.id}.${k} = ${m[k]}`);
    }
    for (const k of ['maturity', 'galhada', 'pragas', 'forca', 'honey', 'fruitProgress']) {
      if (typeof m[k] !== 'function' && m[k] !== undefined) assert.ok(Number.isFinite(m[k]) && m[k] >= -1e-9 && m[k] <= 1 + 1e-9, `${m.id}.${k} = ${m[k]}`);
    }
  }
  const col = sim.modules.get('colmeias');
  if (col && !col.isSite) assert.ok(col.colonies >= 1 && col.colonies <= col.def.maxColonies, `colmeias ${col.colonies}`);
  const h = sim.modules.get('horta');
  assert.ok(h.umidade >= 0 && h.umidade <= 1, `umidade ${h.umidade}`);
  const p = sim.modules.get('painel');
  if (p && !p.isSite) assert.ok(p.energy <= p.cap + 1e-9 && p.sujeira <= 1, `painel ${p.energy} / ${p.sujeira}`);
  const b = sim.modules.get('biodigestor');
  if (b && !b.isSite) assert.ok(b.gas <= b.gasCap + 1e-9, `gás ${b.gas}`);
  assert.ok(sim.inventory.total <= sim.inventory.capacity);
  assert.ok(Number.isFinite(sim.coins) && sim.coins >= 0, `moedas ${sim.coins}`);
  const health = sim.health();
  assert.ok(health >= 0 && health <= 1, `saúde ${health}`);
}

/** Módulos que a Manu constrói, até a etapa `ate`. */
export function obras(ate = 99) {
  return MODULES.filter((d) => d.build && (d.etapa ?? 2) <= ate).map((d) => d.id);
}

/** Entrega os materiais direto no terreno e constrói (atalho para os testes). */
export function construir(sim, ids) {
  for (const id of ids) {
    const site = sim.modules.get(id);
    if (!site.isSite) continue;
    for (const [res, n] of Object.entries(site.def.build.needs)) site.store[res] = n;
    assert.ok(sim.action(id, 'construir'), `construir ${id}`);
  }
  return sim;
}

/** Leva um recurso de um módulo para outro (só o que cabe no destino). */
export function move(sim, from, res, to, max = Infinity) {
  if (sim.modules.get(from).isSite) return 0;
  const n = Math.min(sim.modules.get(to).inputSpace(res), max);
  if (n <= 0) return 0;
  sim.collect(from, res, n);
  return sim.deposit(to, res, n).given[res] ?? 0;
}

/** Quão "fresca" está a ligação res → to (1 = acabou de entregar, 0 = esfriou). */
export function fresh(sim, res, to) {
  const link = LINKS.find((l) => !l.auto && l.res === res && l.to === to);
  return link ? sim.links.freshness(link.id, sim.now) : 1;
}

/** Espalha um recurso entre vários destinos: primeiro onde a ligação está mais perto de esfriar. */
export function spread(sim, from, res, sinks) {
  const order = sinks.filter(([to]) => !sim.modules.get(to).isSite).sort(([a], [b]) => fresh(sim, res, a) - fresh(sim, res, b));
  for (const [to, max] of order) move(sim, from, res, to, max);
}

/** Ordem em que a Manu robô compra as melhorias e automações. */
export const COMPRAS = ['carrinho', 'balde-restos', 'bica-biodigestor', 'rampa-esterco', 'cisterna-maior', 'cano-biofert', 'bateria-maior', 'bolsa-maior'];

/** De onde vem cada material de obra. */
const FONTE = {
  composto: 'composteira',
  folhas: 'bosque',
  restos: 'casa',
  capim: 'milharal',
  palha: 'milharal',
  verdura: 'horta',
  ovo: 'galinheiro',
  leite: 'vaca',
  milho: 'milharal',
  esterco: 'vaca',
  agua: 'cisterna',
  humus: 'minhocario',
  minhoca: 'minhocario',
  lemna: 'lemna',
  biofertilizante: 'biodigestor',
  fruta: 'pomar',
  galhos: 'pomar',
  mel: 'colmeias',
};

/**
 * A "Manu robô": constrói o que der (até a etapa `ate`) e dá uma volta pelo sítio
 * fazendo o certo, um pouco de cada coisa em cada lugar, como uma boa jogadora faria.
 */
export function volta(sim, { ate = 99 } = {}) {
  const M = (id) => sim.modules.get(id);
  const ok = (id) => sim.isBuilt(id);
  for (const id of obras(ate)) {
    const m = M(id);
    if (!m.isSite) continue;
    for (const res of m.inputKeys()) {
      if (res === 'esterco') move(sim, ok('vaca') ? 'vaca' : 'galinheiro', res, id);
      else if (FONTE[res] && ok(FONTE[res])) move(sim, FONTE[res], res, id);
    }
    if (m.ready()) sim.action(id, 'construir');
  }
  const casa = M('casa');
  const g = M('galinheiro');
  const mh = M('minhocario');
  const comp = M('composteira');
  const falta = (m, res, n) => Math.max(0, n - m.store[res]); // completa até n
  const folga = () => (mh.isSite ? 0 : Math.max(0, Math.floor(mh.comfort - mh.storedTotal())));

  // comida para a cozinha, sem lotar a despensa
  move(sim, 'horta', 'verdura', 'casa', falta(casa, 'verdura', 10));
  move(sim, 'horta', 'verdura', 'galinheiro', falta(g, 'verdura', 2));
  move(sim, 'galinheiro', 'ovo', 'casa');
  if (ok('vaca')) {
    move(sim, 'vaca', 'leite', 'casa');
    move(sim, 'milharal', 'capim', 'vaca');
  }
  // pomar e abelhas: frutas e mel para a cozinha, poda, galinhas contra as lagartas
  if (ok('pomar')) {
    const pomar = M('pomar');
    move(sim, 'pomar', 'fruta', 'casa', falta(casa, 'fruta', 4));
    if (pomar.galhada >= 0.6) sim.action('pomar', 'podar');
    const chamar = pomar.pragas >= 0.4 || sim.links.freshness('galinhas-pomar', sim.now) < 0.4;
    if (chamar && pomar.galinhas <= 0 && !sim.clock.isNight) sim.action('pomar', 'galinhas');
    // um pouco de composto para as árvores (antes da horta levar tudo)
    move(sim, 'composteira', 'composto', 'pomar', Math.max(falta(pomar, 'composto', 2), fresh(sim, 'composto', 'pomar') < 0.4 ? 1 : 0));
  }
  if (ok('colmeias')) {
    move(sim, 'colmeias', 'mel', 'casa', falta(casa, 'mel', 2));
    if (M('colmeias').canSplit()) sim.action('colmeias', 'dividir');
  }

  // galinhas: um pouco de cada comida (e mais uma porção quando a ligação começa a esfriar)
  const repor = (res, n) => Math.max(falta(g, res, n), fresh(sim, res, 'galinheiro') < 0.5 ? 1 : 0);
  if (ok('milharal')) move(sim, 'milharal', 'milho', 'galinheiro', repor('milho', 3));
  move(sim, 'lemna', 'lemna', 'galinheiro', repor('lemna', 3));
  if (ok('minhocario') && mh.available('minhoca') >= 2) move(sim, 'minhocario', 'minhoca', 'galinheiro', repor('minhoca', 2));

  // água: com cuidado, sempre deixando uma reserva na cisterna para a seca
  if (ok('cisterna')) {
    const c = M('cisterna');
    const sobra = () => c.available('agua') - 4;
    const regar = ok('painel') ? (fresh(sim, 'agua', 'horta') < 0.3 ? 1 : 0) : falta(M('horta'), 'agua', 2);
    move(sim, 'cisterna', 'agua', 'horta', Math.min(regar, Math.max(0, sobra())));
    if (ok('biodigestor')) {
      const b = M('biodigestor');
      const quer = Math.max(Math.min(2, b.store.esterco) - b.store.agua, fresh(sim, 'agua', 'biodigestor') < 0.3 ? 1 : 0);
      move(sim, 'cisterna', 'agua', 'biodigestor', Math.min(quer, Math.max(0, sobra())));
    }
  }

  // esterco e restos: um pouco em cada lugar, sem azedar as minhocas nem encharcar a composteira
  const verdeDemais = () => comp.greens() > comp.browns() + 4;
  const roca = M('milharal');
  // a roça usa pouco adubo: completa até 3 de cada para nunca entupir
  const adubarRoca = (res) => (ok('milharal') ? Math.max(falta(roca, res, 3), fresh(sim, res, 'milharal') < 0.4 ? 1 : 0) : 0);
  for (const src of ['vaca', 'galinheiro']) {
    if (!ok(src)) continue;
    spread(sim, src, 'esterco', [
      ['biodigestor', ok('biodigestor') ? falta(M('biodigestor'), 'esterco', 3) : 0],
      ['lemna', 1],
      ['milharal', Math.min(1, adubarRoca('esterco'))],
      ['minhocario', Math.min(1, folga())],
      ['composteira', verdeDemais() ? 0 : 1],
    ]);
  }
  for (const src of ['casa', 'horta']) {
    spread(sim, src, 'restos', [
      ['galinheiro', repor('restos', 3)],
      ['minhocario', Math.min(2, folga())],
      ['composteira', verdeDemais() ? 0 : 2],
    ]);
  }
  // seco para a composteira, só o que equilibra
  const seco = () => Math.max(0, comp.greens() - comp.browns() + 2);
  spread(sim, 'bosque', 'folhas', [['composteira', Math.ceil(seco() / 2)]]);
  if (ok('milharal')) spread(sim, 'milharal', 'palha', [['composteira', Math.max(1, Math.floor(seco() / 2))]]);
  if (ok('pomar')) spread(sim, 'pomar', 'galhos', [['composteira', Math.max(fresh(sim, 'galhos', 'composteira') < 0.5 ? 1 : 0, Math.floor(seco() / 2))]]);
  if (comp.turnTime <= 0) sim.action('composteira', 'revirar');

  // adubo: húmus, composto e biofertilizante para a horta e a roça; o que sobrar aduba o bosque
  if (ok('minhocario')) move(sim, 'minhocario', 'humus', 'horta');
  move(sim, 'composteira', 'composto', 'horta');
  if (ok('milharal')) move(sim, 'composteira', 'composto', 'milharal', Math.min(2, adubarRoca('composto')));
  if (ok('biodigestor')) {
    const h = M('horta');
    spread(sim, 'biodigestor', 'biofertilizante', [
      ['milharal', adubarRoca('biofertilizante')],
      ['horta', Math.max(falta(h, 'biofertilizante', 2), fresh(sim, 'biofertilizante', 'horta') < 0.4 ? 1 : 0)],
    ]);
    if (M('biodigestor').output.biofertilizante >= 5) move(sim, 'biodigestor', 'biofertilizante', 'bosque');
  }
  if (ok('minhocario') && mh.output.humus >= 6) move(sim, 'minhocario', 'humus', 'bosque');
  if (comp.output.composto >= 6) move(sim, 'composteira', 'composto', 'bosque');

  // placas limpas
  if (ok('painel') && M('painel').sujeira > 0.3) sim.action('painel', 'limpar');

  // feira: o que sobrou depois de cuidar dos ciclos vai para a banca, e as moedas viram compras
  if (ok('feira')) {
    const vender = [
      ['horta', 'verdura'],
      ['galinheiro', 'ovo'],
      ['pomar', 'fruta'],
      ['colmeias', 'mel'],
      ['vaca', 'leite'],
      ['milharal', 'milho'],
      ['minhocario', 'humus'],
      ['biodigestor', 'biofertilizante'],
    ];
    for (const [src, res] of vender) if (ok(src)) move(sim, src, res, 'feira', 2);
    for (const id of COMPRAS) if (sim.canBuy(id).ok) sim.buy(id);
  }

  // segue o diário: se a missão pede uma entrega, faz uma (as automações podem estar fazendo por ela)
  const w = sim.missions.current?.when;
  if (w?.on === 'deposit' && w.module && w.res && ok(w.module)) {
    const src = w.res === 'esterco' && !ok('vaca') ? 'galinheiro' : FONTE[w.res];
    if (src && ok(src)) move(sim, src, w.res, w.module, 1);
  }

  // o que sobrar no carrinho volta para onde dá (o robô não fica com o carrinho entupido)
  sim.inventory.items = {};
}
