// Testes da etapa 6 (progressão): feira, moedas, melhorias e automações.
// Rode com: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/sim/Simulation.js';
import { DAY_SECONDS } from '../src/sim/GameClock.js';
import { MISSIONS } from '../src/config/missions.js';
import { PRICES, SELLABLE, UPGRADES } from '../src/config/economy.js';
import { sane, construir, obras, volta } from './helpers.js';

/** Pula até uma hora do dia (de hoje ou de amanhã). */
function ateHora(sim, h) {
  sim.advance(sim.clock.secondsUntil(h));
}

/** Sítio com tudo construído até a etapa 6 e moedas no cofrinho. */
function sitioPronto(coins = 0) {
  const sim = construir(new Simulation(), obras(6));
  sim.coins = coins;
  return sim;
}

test('a banca da feira é construída com palha e milho e aceita os produtos do sítio', () => {
  const sim = new Simulation();
  const site = sim.modules.get('feira');
  assert.ok(site.isSite);
  assert.deepEqual(Object.keys(site.def.build.needs).sort(), ['milho', 'palha']);
  construir(sim, ['feira']);
  const f = sim.modules.get('feira');
  assert.deepEqual(f.inputKeys(), SELLABLE);
  sim.inventory.add('verdura', 3);
  const r = sim.deposit('feira', null);
  assert.equal(r.given.verdura, 3);
  assert.equal(f.goods(), 3);
});

test('fregueses compram de dia, um produto cada, revezando, e as moedas vão para o cofrinho', () => {
  const sim = construir(new Simulation(), ['feira']);
  const f = sim.modules.get('feira');
  for (const r of SELLABLE) f.store[r] = 2;
  const sales = [];
  sim.on('sale', (e) => sales.push(e.res));
  ateHora(sim, 7);
  const n = SELLABLE.length;
  sim.advance(f.def.customerEvery * n + 0.5);
  assert.equal(sales.length, n);
  assert.deepEqual([...sales].sort(), [...SELLABLE].sort(), 'cada freguês levou uma coisa diferente');
  const esperado = SELLABLE.reduce((s, r) => s + PRICES[r], 0);
  assert.equal(sim.coins, esperado);
  assert.equal(sim.stats.moedas, esperado);
  assert.equal(sim.stats.vendas, n);
  assert.equal(f.soldToday, n);
  assert.match(f.bubble(sim).text, /^\+\d/);
  sane(sim);
});

test('a feira fecha à noite e não vende com a banca vazia', () => {
  const sim = construir(new Simulation(), ['feira']);
  const f = sim.modules.get('feira');
  ateHora(sim, 19);
  f.store.leite = 6;
  sim.advance(DAY_SECONDS * 0.4); // até umas 4h da manhã
  assert.equal(sim.stats.vendas, 0, 'ninguém compra de noite');
  assert.equal(f.store.leite, 6);
  for (const r of SELLABLE) f.store[r] = 0;
  ateHora(sim, 9);
  sim.advance(30);
  assert.equal(sim.stats.vendas, 0, 'banca vazia não vende');
  assert.equal(f.bubble(sim).text, 'vazia');
  // vendeu ontem, hoje o "vendido hoje" começa do zero
  f.store.ovo = 1;
  sim.advance(f.def.customerEvery + 0.5);
  assert.equal(f.soldToday, 1);
  ateHora(sim, 8);
  assert.equal(f.soldToday, 0);
});

test('comprar: precisa de moedas e da construção; não compra duas vezes', () => {
  const sim = new Simulation();
  assert.equal(sim.canBuy('bolsa-maior').reason, 'construir');
  assert.deepEqual(sim.canBuy('bolsa-maior').missing, ['biodigestor']);
  assert.equal(sim.canBuy('carrinho').reason, 'moedas');
  assert.equal(sim.buy('carrinho').ok, false);
  sim.coins = 25;
  const bought = [];
  sim.on('buy', (e) => bought.push(e.id));
  assert.equal(sim.buy('carrinho').ok, true);
  assert.equal(sim.coins, 25 - UPGRADES.find((u) => u.id === 'carrinho').cost);
  assert.equal(sim.inventory.capacity, 30);
  assert.equal(sim.canBuy('carrinho').reason, 'comprado');
  assert.equal(sim.buy('carrinho').ok, false);
  assert.deepEqual(bought, ['carrinho']);
});

test('melhorias deixam a cisterna, a bateria e a bolsa de gás maiores', () => {
  const sim = sitioPronto(500);
  const c = sim.modules.get('cisterna');
  const p = sim.modules.get('painel');
  const b = sim.modules.get('biodigestor');
  const antes = { c: c.cap, p: p.cap, b: b.gasCap };
  for (const id of ['cisterna-maior', 'bateria-maior', 'bolsa-maior']) assert.equal(sim.buy(id).ok, true, id);
  assert.equal(c.cap, antes.c * 1.5);
  assert.equal(p.cap, antes.p * 1.5);
  assert.equal(b.gasCap, antes.b * 1.5);
  // a cisterna maior guarda mais chuva de verdade
  c.output.agua = antes.c;
  let d = 3;
  while (sim.weather.day(d).kind !== 'chuva' || sim.weather.season(d).id !== 'verao') d++;
  sim.clock.t = (d - 1) * DAY_SECONDS;
  sim.advance(DAY_SECONDS);
  assert.ok(c.output.agua > antes.c, `água ${c.output.agua}`);
  assert.ok(c.output.agua <= c.cap);
  sane(sim);
});

test('automações levam as coisas sozinhas e mantêm as ligações ativas', () => {
  const sim = sitioPronto(500);
  const casa = sim.modules.get('casa');
  const g = sim.modules.get('galinheiro');
  const c = sim.modules.get('cisterna');
  const b = sim.modules.get('biodigestor');
  const h = sim.modules.get('horta');
  const roca = sim.modules.get('milharal');
  for (const u of UPGRADES.filter((x) => x.kind === 'automacao')) assert.equal(sim.buy(u.id).ok, true, u.id);
  const auto = [];
  sim.on('auto', (e) => auto.push(`${e.from}>${e.res}>${e.module}`));

  // restos da cozinha para as galinhas, até 3 no comedouro
  casa.output.restos = 6;
  g.store.restos = 0;
  // água da cisterna para o biodigestor, sempre deixando 4 na cisterna
  // (o regador da horta cheio, para a bomba solar não levar a água antes)
  c.output.agua = 6;
  h.store.agua = h.def.inputs.agua.cap;
  b.store.agua = 0;
  b.store.esterco = 0;
  // biofertilizante revezando entre a horta e a roça
  b.output.biofertilizante = 4;
  h.store.biofertilizante = 0;
  roca.store.biofertilizante = 0;
  sim.advance(40);
  assert.ok(g.store.restos <= 3, `no comedouro fica no máximo 3: ${g.store.restos}`);
  assert.ok(c.available('agua') >= 4, `a cisterna guardou a reserva: ${c.available('agua')}`);
  assert.ok(auto.includes('casa>restos>galinheiro'));
  assert.ok(auto.includes('cisterna>agua>biodigestor'));
  assert.ok(auto.includes('vaca>esterco>biodigestor') || auto.includes('galinheiro>esterco>biodigestor'));
  assert.ok(auto.includes('biodigestor>biofertilizante>horta'));
  assert.ok(auto.includes('biodigestor>biofertilizante>milharal'));
  for (const id of ['restos-galinheiro', 'agua-biodigestor', 'esterco-biodigestor', 'biofert-horta', 'biofert-milharal']) {
    assert.ok(sim.links.isActive(id, sim.now), `ligação ${id}`);
  }
  assert.ok(sim.autoCount['balde-restos'] >= 2);
  sane(sim);
});

test('salvar e carregar guarda moedas, compras e o carrinho maior', () => {
  const sim = sitioPronto(200);
  for (const id of ['carrinho', 'cisterna-maior', 'bica-biodigestor']) sim.buy(id);
  sim.advance(30);
  const data = JSON.parse(JSON.stringify(sim.serialize()));
  const copy = new Simulation();
  assert.equal(copy.load(data), true);
  assert.equal(copy.coins, sim.coins);
  assert.deepEqual([...copy.owned].sort(), [...sim.owned].sort());
  assert.equal(copy.inventory.capacity, 30);
  assert.equal(copy.modules.get('cisterna').cap, sim.modules.get('cisterna').cap);
  assert.deepEqual(copy.serialize(), sim.serialize());
  copy.advance(60);
  sim.advance(60);
  assert.deepEqual(copy.serialize(), sim.serialize(), 'e continuam iguais depois');
});

test('save antigo (sem moedas) carrega com o cofrinho vazio e o diário segue para a etapa 6', () => {
  const sim = construir(new Simulation(), obras(4));
  sim.missions.index = MISSIONS.findIndex((m) => m.etapa === 6);
  const data = JSON.parse(JSON.stringify(sim.serialize()));
  delete data.coins;
  delete data.owned;
  delete data.autoCount;
  data.inventory.capacity = 20;
  const copy = new Simulation();
  assert.equal(copy.load(data), true);
  assert.equal(copy.coins, 0);
  assert.equal(copy.owned.size, 0);
  assert.equal(copy.inventory.capacity, 20);
  const e = copy.missions.etapaInfo();
  assert.equal(e.etapa, 6);
  assert.equal(e.first, true);
  assert.ok(copy.modules.get('feira').isSite, 'o terreno da feira está demarcado');
});

test('cuidando bem de tudo, a Manu monta a feira, compra tudo, chega a 100% e completa o diário inteiro', () => {
  const sim = new Simulation();
  const vendidos = {};
  sim.on('sale', (e) => (vendidos[e.res] = (vendidos[e.res] ?? 0) + 1));
  let t = 0;
  const acabou = () => sim.missions.done && sim.owned.size === UPGRADES.length;
  for (; t < 40 * DAY_SECONDS && !acabou(); t += 15) {
    volta(sim, { ate: 6 });
    sim.advance(15);
    sane(sim);
  }
  assert.ok(sim.missions.done, `missões: ${sim.missions.index}/${MISSIONS.length} (parou em ${sim.missions.current?.id})`);
  assert.equal(sim.owned.size, UPGRADES.length, `comprou ${[...sim.owned].join(', ')}`);
  assert.ok(Object.keys(vendidos).length >= 3, `vendeu ${JSON.stringify(vendidos)}`);
  console.log(`  diário completo no dia ${sim.clock.day} · vendas ${sim.stats.vendas} · moedas ganhas ${sim.stats.moedas}`);
});
