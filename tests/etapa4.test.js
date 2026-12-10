// Testes da etapa 4 (off-grid): clima e estações, cisterna, painel solar e biodigestor.
// Rode com: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/sim/Simulation.js';
import { DAY_SECONDS } from '../src/sim/GameClock.js';
import { SEASONS, SEASON_DAYS, Weather } from '../src/sim/Weather.js';
import { GameClock } from '../src/sim/GameClock.js';
import { CYCLES, LINK_BY_ID, linkSources } from '../src/config/cycles.js';
import { MISSIONS } from '../src/config/missions.js';
import { moduleEtapa } from '../src/config/modules.js';
import { sane, construir, obras, volta } from './helpers.js';

const ETAPA4 = ['cisterna', 'painel', 'biodigestor'];
const ateEtapa = (n) => (l) => moduleEtapa(l.to) <= n && linkSources(l).some((id) => moduleEtapa(id) <= n);
const CYCLES_4 = CYCLES.filter((c) => c.links.every((id) => ateEtapa(4)(LINK_BY_ID[id])));

/** Pula até uma hora do dia (de hoje ou de amanhã). */
function ateHora(sim, h) {
  sim.advance(sim.clock.secondsUntil(h));
}

/** Procura um dia (a partir de `from`) com o tempo pedido. */
function diaCom(weather, kind, from = 3, seasonId = null) {
  for (let d = from; d < from + 400; d++) {
    if (seasonId && weather.season(d).id !== seasonId) continue;
    if (weather.day(d).kind === kind) return d;
  }
  throw new Error(`nenhum dia de ${kind}`);
}

test('clima: estações de 3 dias, primeiro dia de sol, segundo com chuva e o mesmo sorteio para a mesma semente', () => {
  const sim = new Simulation();
  const w = sim.weather;
  assert.equal(w.season(1).id, 'primavera');
  assert.equal(w.season(SEASON_DAYS + 1).id, 'verao');
  assert.equal(w.season(3 * SEASON_DAYS + 1).id, 'inverno');
  assert.equal(w.season(4 * SEASON_DAYS + 1).id, 'primavera', 'o ano recomeça');
  assert.equal(w.day(1).kind, 'sol');
  assert.equal(w.day(2).kind, 'chuva');
  const other = new Weather(new GameClock(), w.seed);
  for (let d = 1; d < 60; d++) assert.deepEqual(other.day(d), w.day(d));

  // muita chuva no verão, quase nada na seca (contando vários anos e sementes)
  const count = Object.fromEntries(SEASONS.map((s) => [s.id, 0]));
  for (let seed = 1; seed <= 6; seed++) {
    const ww = new Weather(new GameClock(), seed);
    for (let d = 3; d < 3 + 12 * 20; d++) if (ww.day(d).kind === 'chuva') count[ww.season(d).id]++;
  }
  assert.ok(count.verao > count.inverno * 4, `verão ${count.verao}, inverno ${count.inverno}`);
  assert.ok(count.verao > count.outono, `verão ${count.verao}, outono ${count.outono}`);
});

test('chuva: a terra da horta molha, e sem chuva ela seca e cresce mais devagar', () => {
  const sim = new Simulation();
  const h = sim.modules.get('horta');
  ateHora(sim, 12); // dia 1, sol
  sim.advance(DAY_SECONDS); // dia 2: chove às 14h
  ateHora(sim, 16);
  assert.ok(sim.weather.rainAt(sim.now) > 0.5, 'está chovendo');
  assert.ok(h.umidade > 0.9, `umidade na chuva: ${h.umidade}`);

  // sem chuva e sem água, a terra seca (com a cisterna pronta o barril da casa não rega mais)
  const seca = construir(new Simulation(), ['cisterna']);
  const hs = seca.modules.get('horta');
  hs.umidade = 0;
  hs.store.agua = 0;
  hs.beds.forEach((b) => Object.assign(b, { growth: 0, adubado: true, left: 0 }));
  hs.store.composto = 0;
  const molhada = new Simulation();
  const hm = molhada.modules.get('horta');
  hm.beds.forEach((b) => Object.assign(b, { growth: 0, adubado: true, left: 0 }));
  hm.store.composto = 0;
  for (let i = 0; i < 40; i++) {
    hs.umidade = 0;
    hm.umidade = 1;
    seca.advance(1);
    molhada.advance(1);
  }
  assert.ok(hs.dry);
  assert.ok(hs.beds[0].growth < hm.beds[0].growth * 0.7, `seca ${hs.beds[0].growth}, molhada ${hm.beds[0].growth}`);
  assert.equal(hs.bubble().text, 'seca');
});

test('barril da casa: antes da cisterna a horta não seca, menos no inverno', () => {
  const sim = new Simulation();
  const h = sim.modules.get('horta');
  sim.clock.t = (diaCom(sim.weather, 'sol', 3, 'primavera') - 1) * DAY_SECONDS + DAY_SECONDS * 0.4;
  h.umidade = 0.36;
  sim.advance(60);
  assert.ok(h.umidade >= 0.3 && !h.dry, `primavera: umidade ${h.umidade}`);
  assert.match(h.status(sim).find((l) => l.label.startsWith('Umidade')).label, /barril/);

  const seca = new Simulation();
  const hs = seca.modules.get('horta');
  seca.clock.t = (diaCom(seca.weather, 'sol', 3, 'inverno') - 1) * DAY_SECONDS + DAY_SECONDS * 0.4;
  hs.umidade = 0.36;
  seca.advance(DAY_SECONDS * 0.3);
  assert.ok(hs.dry, `inverno sem cisterna: umidade ${hs.umidade}`);
});

test('regador: água deixada na horta molha a terra sozinha quando ela começa a secar', () => {
  const sim = construir(new Simulation(), ['cisterna']);
  const h = sim.modules.get('horta');
  h.umidade = 0.3;
  sim.inventory.add('agua', 3);
  const r = sim.deposit('horta', 'agua');
  assert.equal(r.given.agua, 3);
  sim.advance(0.5);
  assert.ok(h.umidade > 0.6, `umidade ${h.umidade}`);
  assert.equal(h.store.agua, 2);
});

test('cisterna: enche com a chuva do telhado e guarda água para a seca', () => {
  const sim = construir(new Simulation(), ['cisterna']);
  const c = sim.modules.get('cisterna');
  assert.equal(c.available('agua'), c.def.startWater);
  c.output.agua = 0;
  const d = diaCom(sim.weather, 'chuva', 3, 'verao');
  sim.clock.t = (d - 1) * DAY_SECONDS;
  sim.advance(DAY_SECONDS);
  assert.ok(c.available('agua') >= 6, `água depois de um dia de chuva: ${c.available('agua')}`);
  assert.ok(sim.links.isActive('chuva-cisterna', sim.now));
  const { gained } = sim.collect('cisterna', 'agua', 4);
  assert.equal(gained.agua, 4);
  assert.equal(sim.stats.agua, 4);
  sane(sim);
});

test('painel: carrega de dia, não à noite; poeira atrapalha; a Manu limpa e a chuva também lava', () => {
  const sim = construir(new Simulation(), ['painel']);
  const p = sim.modules.get('painel');
  p.energy = 0;
  ateHora(sim, 12);
  const e0 = p.energy;
  sim.advance(10);
  assert.ok(p.energy > e0 + 5, `meio-dia de sol: ${e0} → ${p.energy}`);
  ateHora(sim, 22);
  const e1 = p.energy;
  sim.advance(10);
  assert.ok(p.energy < e1, 'à noite só gasta (a casa acende)');
  assert.ok(p.lit, 'a casa está acesa com o sol');
  assert.ok(sim.links.isActive('energia-casa', sim.now));

  // placa suja rende menos
  const limpa = construir(new Simulation(), ['painel']);
  const suja = construir(new Simulation(), ['painel']);
  for (const s of [limpa, suja]) {
    ateHora(s, 11);
    s.modules.get('painel').energy = 0;
    s.modules.get('painel').sujeira = s === suja ? 1 : 0;
    s.advance(6);
  }
  const a = limpa.modules.get('painel').energy;
  const b = suja.modules.get('painel').energy;
  assert.ok(b < a * 0.5, `limpa ${a}, suja ${b}`);
  assert.ok(suja.modules.get('painel').problem());
  assert.ok(suja.action('painel', 'limpar'));
  assert.equal(suja.modules.get('painel').sujeira, 0);
  assert.equal(suja.action('painel', 'limpar'), null, 'já está limpa');

  // a chuva lava
  const chuva = construir(new Simulation(), ['painel']);
  const pc = chuva.modules.get('painel');
  ateHora(chuva, 13); // dia 1
  chuva.advance(DAY_SECONDS); // dia 2, chove das 14h às 16h30
  pc.sujeira = 0.8;
  chuva.advance(chuva.clock.secondsUntil(17));
  assert.ok(pc.sujeira < 0.3, `poeira depois da chuva: ${pc.sujeira}`);
});

test('casa no escuro: sem bateria a casa apaga e a ligação esfria', () => {
  const sim = construir(new Simulation(), ['painel']);
  const p = sim.modules.get('painel');
  ateHora(sim, 21);
  p.energy = 0.05;
  sim.advance(5);
  assert.equal(p.lit, false);
  assert.ok(p.status(sim).some((l) => l.tone === 'bad'));
});

test('bomba solar: leva a água da cisterna para a horta, gasta energia e marca as ligações', () => {
  const sim = construir(new Simulation(), ['cisterna', 'painel']);
  const c = sim.modules.get('cisterna');
  const p = sim.modules.get('painel');
  const h = sim.modules.get('horta');
  const autos = [];
  sim.on('auto', (e) => autos.push(e));
  h.store.agua = 0;
  p.energy = 30;
  const agua0 = c.output.agua;
  sim.advance(10);
  assert.ok(h.store.agua >= 2, `regador: ${h.store.agua}`);
  assert.ok(c.output.agua <= agua0 - 2);
  assert.ok(p.energy < 30);
  assert.ok(autos.some((e) => e.module === 'horta' && e.res === 'agua'));
  assert.ok(sim.links.isActive('agua-horta', sim.now));
  assert.ok(sim.links.isActive('energia-cisterna', sim.now));

  // sem energia a bomba não liga
  const semLuz = construir(new Simulation(), ['cisterna', 'painel']);
  ateHora(semLuz, 22);
  semLuz.modules.get('painel').energy = 0;
  semLuz.modules.get('horta').store.agua = 0;
  semLuz.advance(10);
  assert.equal(semLuz.modules.get('horta').store.agua, 0);
});

test('biodigestor: esterco com água vira gás e biofertilizante, e a cozinha cozinha mais rápido com gás', () => {
  const sim = construir(new Simulation(), ['milharal', 'vaca', 'cisterna', 'biodigestor']);
  const b = sim.modules.get('biodigestor');
  assert.equal(b.store.esterco, 6, 'a carga da obra vai para dentro');
  assert.equal(b.store.agua, 6);
  assert.equal(b.state, 'ativo');
  b.gas = 0;
  sim.advance(b.def.loadTime * 2 + 1);
  assert.equal(b.output.biofertilizante, 2);
  assert.equal(b.gas, 2 * b.def.gasPerLoad);
  assert.equal(b.store.esterco, 4);

  // a cozinha com gás e sem gás
  const com = construir(new Simulation(), ['cisterna', 'biodigestor']);
  const sem = new Simulation();
  for (const s of [com, sem]) {
    const casa = s.modules.get('casa');
    casa.store.verdura = 20;
    casa.store.ovo = 0;
    casa.output.restos = 0;
    s.advance(60);
  }
  assert.ok(com.stats.refeicoes > sem.stats.refeicoes * 1.4, `com gás ${com.stats.refeicoes}, sem gás ${sem.stats.refeicoes}`);
  assert.ok(com.stats.biogas >= 3);
  assert.ok(com.links.isActive('biogas-cozinha', com.now));
  sane(com);
});

test('biodigestor: sem água não fermenta, gás sobrando queima e caixa cheia faz parar', () => {
  const sim = construir(new Simulation(), ['cisterna', 'biodigestor']);
  const b = sim.modules.get('biodigestor');
  b.store.agua = 0;
  assert.equal(b.state, 'falta_agua');
  const p0 = b.progress;
  sim.advance(30);
  assert.equal(b.progress, p0);
  assert.equal(b.bubble().icon, '💧');

  b.store.agua = 6;
  b.store.esterco = 6;
  b.gas = b.gasCap;
  sim.modules.get('casa').store.verdura = 0; // ninguém usa o gás
  sim.advance(b.def.loadTime + 1);
  assert.ok(b.gas <= b.gasCap);
  assert.ok(b.output.biofertilizante >= 1, 'continua fazendo biofertilizante (o gás queima)');

  b.output.biofertilizante = b.def.outputs.biofertilizante.cap;
  assert.equal(b.state, 'cheio');
  assert.ok(b.problem());
  const e = b.store.esterco;
  sim.advance(40);
  assert.equal(b.store.esterco, e, 'parou');
});

test('biofertilizante aduba a horta, a roça e o bosque', () => {
  const sim = construir(new Simulation(), ['milharal', 'cisterna', 'biodigestor']);
  const h = sim.modules.get('horta');
  h.store.composto = 0;
  h.store.humus = 0;
  h.beds.forEach((b) => Object.assign(b, { growth: 0.2, adubado: false, humus: false, left: 0 }));
  sim.inventory.add('biofertilizante', 6);
  sim.deposit('horta', 'biofertilizante', 2);
  sim.deposit('milharal', 'biofertilizante', 2);
  sim.deposit('bosque', 'biofertilizante', 2);
  sim.advance(1);
  assert.ok(h.beds.filter((b) => b.adubado).length >= 2);
  assert.ok(sim.links.isActive('biofert-horta', sim.now));
  assert.ok(sim.links.isActive('biofert-milharal', sim.now));
  assert.ok(sim.modules.get('bosque').adubado);
});

test('capim cresce mais devagar na seca', () => {
  const chuvoso = construir(new Simulation(), ['milharal']);
  const seco = construir(new Simulation(), ['milharal']);
  seco.clock.t = (3 * SEASON_DAYS) * DAY_SECONDS + 100; // inverno
  chuvoso.clock.t = SEASON_DAYS * DAY_SECONDS + 100; // verão
  for (const s of [chuvoso, seco]) {
    const m = s.modules.get('milharal');
    m.output.capim = 0;
    m.store.esterco = 0;
    m.store.composto = 0;
    m.capimAdubo = 0;
    s.advance(100);
  }
  assert.ok(seco.weather.dry);
  assert.ok(seco.modules.get('milharal').output.capim < chuvoso.modules.get('milharal').output.capim);
});

test('ligações automáticas só contam para a saúde depois da obra', () => {
  const sim = construir(new Simulation(), obras(3));
  const ids = ['chuva-cisterna', 'energia-casa', 'biogas-cozinha'];
  for (const id of ids) assert.equal(sim.linkAvailable(LINK_BY_ID[id]), false, id);
  construir(sim, ETAPA4);
  for (const id of ids) assert.equal(sim.linkAvailable(LINK_BY_ID[id]), true, id);
  assert.equal(sim.availableCycles().length, CYCLES_4.length);
  assert.equal(CYCLES_4.length, 9);
});

test('save da etapa 3 completa começa a etapa 4 com os terrenos novos demarcados', () => {
  const old = construir(new Simulation(), obras(3));
  old.advance(DAY_SECONDS);
  const data = JSON.parse(JSON.stringify(old.serialize()));
  delete data.weather; // saves antigos não têm clima
  for (const id of ETAPA4) delete data.modules[id];
  delete data.modules.horta.umidade;
  delete data.modules.horta.store.agua;
  delete data.modules.horta.store.biofertilizante;
  data.missions.index = MISSIONS.findIndex((m) => m.etapa === 4);
  delete data.missions.id; // saves antigos guardavam só a posição no diário
  delete data.missions.last;

  const sim = new Simulation();
  assert.equal(sim.load(data), true);
  for (const id of ETAPA4) assert.equal(sim.isBuilt(id), false, id);
  assert.equal(sim.missions.current.id, 'cisterna');
  assert.deepEqual(sim.missions.etapaInfo(), { etapa: 4, name: 'Off-grid', number: 1, total: MISSIONS.filter((m) => m.etapa === 4).length, first: true });
  assert.equal(sim.modules.get('horta').umidade, 1);
  assert.equal(sim.modules.get('horta').store.agua, 0);
  sane(sim);
  for (let t = 0; t < DAY_SECONDS; t += 20) {
    volta(sim);
    sim.advance(20);
    sane(sim);
  }
});

test('salvar e carregar com a etapa 4 devolve o mesmo sítio, até o clima', () => {
  const sim = construir(new Simulation(), obras(4));
  sim.weather.seed = 777;
  sim.weather.cache.clear();
  for (let t = 0; t < DAY_SECONDS; t += 15) {
    volta(sim);
    sim.advance(15);
  }
  const data = JSON.parse(JSON.stringify(sim.serialize()));
  const copy = new Simulation();
  assert.equal(copy.load(data), true);
  assert.equal(copy.weather.seed, 777);
  for (const id of ETAPA4) assert.ok(copy.isBuilt(id), id);
  assert.deepEqual(copy.serialize(), sim.serialize());
  copy.advance(100);
  sim.advance(100);
  assert.deepEqual(copy.serialize(), sim.serialize(), 'e continuam iguais depois');
});

test('o sítio todo (até a etapa 4) roda 12 dias sozinho sem números estranhos', () => {
  const sim = construir(new Simulation(), obras(4));
  for (let i = 0; i < 12 * DAY_SECONDS; i += 10) {
    sim.advance(10);
    sane(sim);
  }
  // sem ninguém limpando, as placas ficam empoeiradas em algum momento (ou a chuva lavou)
  const p = sim.modules.get('painel');
  assert.ok(p.energy >= 0);
});

test('cuidando bem de tudo, a Manu constrói a etapa 4, fecha os 9 ciclos, chega a 100% e completa o diário da etapa 4', () => {
  const sim = new Simulation();
  const cycles = new Set();
  const built = [];
  sim.on('cycle', (e) => cycles.add(e.id));
  sim.on('built', (e) => built.push(e.module));
  let healthAll = 0;
  const ateEtapa4 = () => (sim.missions.current?.etapa ?? 99) <= 4;
  let t = 0;
  for (; t < 24 * DAY_SECONDS && ateEtapa4(); t += 15) {
    volta(sim, { ate: 4 });
    sim.advance(15);
    sane(sim);
    if (obras(4).every((id) => sim.isBuilt(id))) healthAll = Math.max(healthAll, sim.health());
  }
  assert.deepEqual(built.sort(), obras(4).sort(), 'construiu tudo');
  assert.deepEqual([...cycles].sort(), CYCLES_4.map((c) => c.id).sort());
  assert.equal(healthAll, 1, 'saúde 100% com tudo construído');
  assert.ok(sim.stats.biogas >= 5, `refeições com biogás: ${sim.stats.biogas}`);
  assert.ok(!ateEtapa4(), `missões: ${sim.missions.index}/${MISSIONS.length} (parou em ${sim.missions.current?.id})`);
  console.log(`  diário da etapa 4 completo no dia ${sim.clock.day}`);
});
