// Testes da etapa 5 (pomar e abelhas): agrofloresta, poda, galinhas no pomar, meliponário e polinização.
// Rode com: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/sim/Simulation.js';
import { DAY_SECONDS } from '../src/sim/GameClock.js';
import { CYCLES, LINK_BY_ID, linkSources } from '../src/config/cycles.js';
import { MISSIONS } from '../src/config/missions.js';
import { moduleEtapa } from '../src/config/modules.js';
import { PRICES } from '../src/config/economy.js';
import { sane, construir, obras, volta } from './helpers.js';

const ETAPA5 = ['pomar', 'colmeias'];
const ateEtapa = (n) => (l) => moduleEtapa(l.to) <= n && linkSources(l).some((id) => moduleEtapa(id) <= n);
const CYCLES_5 = CYCLES.filter((c) => c.links.every((id) => ateEtapa(5)(LINK_BY_ID[id])));

/** Pula até uma hora do dia (de hoje ou de amanhã). */
function ateHora(sim, h) {
  sim.advance(sim.clock.secondsUntil(h));
}

/** Põe o relógio às `h` horas do primeiro dia (a partir de `from`) com o tempo pedido. */
function diaCom(sim, kind, h, from = 3, seasonId = null) {
  for (let d = from; d < from + 400; d++) {
    if (seasonId && sim.weather.season(d).id !== seasonId) continue;
    if (sim.weather.day(d).kind !== kind) continue;
    sim.clock.t = (d - 1) * DAY_SECONDS + (h / 24) * DAY_SECONDS;
    return d;
  }
  throw new Error(`nenhum dia de ${kind}`);
}

/** Sítio com o pomar e o meliponário prontos (e o que eles precisam antes). */
function sitio5() {
  return construir(new Simulation(), obras(5));
}

test('o pomar é plantado com húmus, água e folhas e as bananeiras já chegam com frutas', () => {
  const sim = new Simulation();
  const site = sim.modules.get('pomar');
  assert.ok(site.isSite);
  assert.deepEqual(site.def.build.needs, { humus: 4, agua: 6, folhas: 6 });
  assert.deepEqual(sim.modules.get('colmeias').def.build.needs, { galhos: 4, fruta: 4 });
  construir(sim, ['pomar']);
  const p = sim.modules.get('pomar');
  assert.ok(!p.isSite);
  assert.equal(p.output.fruta, 2);
  assert.equal(p.maturity, p.def.startMaturity);
  assert.deepEqual(p.inputKeys().sort(), ['biofertilizante', 'composto', 'humus']);
  const got = sim.collect('pomar', 'fruta');
  assert.equal(got.gained.fruta, 2);
  assert.equal(sim.stats.frutas, 2);
});

test('as árvores crescem e dão frutas; adubadas, crescem e dão frutas mais rápido', () => {
  const run = (adubar) => {
    const sim = construir(new Simulation(), ['pomar']);
    const p = sim.modules.get('pomar');
    p.output.fruta = 0;
    let frutas = 0;
    for (let t = 0; t < 200; t += 5) {
      if (adubar && p.storedTotal() < 2) p.store.composto += 2;
      p.galhada = 0.3; // sempre podado
      p.pragas = 0; // sem lagartas
      sim.advance(5);
      frutas += sim.collect('pomar', 'fruta').gained.fruta ?? 0;
      sim.inventory.items = {};
    }
    return { frutas, maturity: p.maturity, usados: p.aduboTurn };
  };
  const sem = run(false);
  const com = run(true);
  assert.ok(sem.frutas >= 6, `sem adubo deu ${sem.frutas} frutas`);
  assert.ok(com.frutas > sem.frutas * 1.3, `adubado ${com.frutas} × sem adubo ${sem.frutas}`);
  assert.ok(com.maturity > sem.maturity, `cresceu ${com.maturity} × ${sem.maturity}`);
  // a agrofloresta fica adulta em uns dois dias
  const sim = construir(new Simulation(), ['pomar']);
  sim.advance(2.2 * DAY_SECONDS);
  assert.equal(sim.modules.get('pomar').maturity, 1);
});

test('a copa fecha e falta luz; a poda abre a copa e rende galhos (o que não cabe vira adubo)', () => {
  const sim = construir(new Simulation(), ['pomar']);
  const p = sim.modules.get('pomar');
  assert.equal(sim.action('pomar', 'podar'), null, 'logo depois de plantar ainda não precisa podar');
  sim.advance(DAY_SECONDS * 1.2);
  assert.ok(p.copaFechada, `galhada ${p.galhada}`);
  assert.ok(p.luz < 0.7);
  assert.ok(p.lagartas, 'em um dia as lagartas também aparecem');
  assert.equal(p.problemIcon(), '🐛', 'e o aviso das lagartas vem primeiro');
  p.pragas = 0;
  assert.match(p.problem(), /Pode as árvores/);
  assert.equal(p.problemIcon(), '✂️');
  assert.equal(p.bubble().icon, '✂️');
  const acts = [];
  sim.on('action', (e) => acts.push(`${e.module}:${e.action}`));
  const r = sim.action('pomar', 'podar');
  assert.match(r.toast, /galhos/);
  assert.equal(p.galhada, 0);
  assert.equal(p.output.galhos, p.def.galhosPorPoda);
  assert.equal(p.luz, 1);
  assert.deepEqual(acts, ['pomar:podar']);

  // pilha de galhos quase cheia: o que não cabe fica no chão, cobrindo a terra, e aduba
  p.output.galhos = p.def.outputs.galhos.cap - 1;
  p.galhada = 1;
  p.adubo = 0;
  sim.action('pomar', 'podar');
  assert.equal(p.output.galhos, p.def.outputs.galhos.cap);
  assert.ok(p.adubado && p.adubo >= 40, `adubo ${p.adubo}`);
  sane(sim);
});

test('lagartas aparecem; as galinhas comem os bichinhos, ganham proteína e adubam o chão', () => {
  const sim = construir(new Simulation(), ['pomar']);
  const p = sim.modules.get('pomar');
  const g = sim.modules.get('galinheiro');
  ateHora(sim, 9);
  p.pragas = 0;
  sim.advance(p.def.pragaTime * 0.7);
  assert.ok(p.lagartas, `pragas ${p.pragas}`);
  assert.match(p.problem(), /Chame as galinhas/);
  assert.equal(p.problemIcon(), '🐛');
  assert.equal(p.bubble().icon, '🐛');
  const antes = p.fruitRate(sim);

  // de noite as galinhas dormem
  ateHora(sim, 21);
  assert.equal(p.actions(sim).find((a) => a.id === 'galinhas').enabled, false);
  assert.equal(sim.action('pomar', 'galinhas'), null);

  ateHora(sim, 8);
  g.protein = 0;
  const links = [];
  sim.on('link', (e) => links.push(e.link.id));
  const r = sim.action('pomar', 'galinhas');
  assert.match(r.toast, /lagartas/);
  assert.equal(p.galinhas, p.def.henTime);
  assert.equal(p.actions(sim).find((a) => a.id === 'galinhas').enabled, false, 'já estão lá');
  assert.ok(links.includes('galinhas-pomar'), 'primeira vez da ligação');
  sim.advance(p.def.henEat + 2);
  assert.ok(p.pragas < 0.05, `sobrou ${p.pragas}`);
  assert.ok(g.protein > 0.6, `proteína ${g.protein}`);
  assert.ok(p.adubado, 'o esterco das galinhas aduba');
  assert.ok(p.fruitRate(sim) > antes * 1.5, 'sem lagartas e adubado, dá mais frutas');
  sim.advance(p.def.henTime);
  assert.equal(p.galinhas, 0, 'voltaram para o galinheiro');
  assert.ok(sim.links.isActive('galinhas-pomar', sim.now));

  // ficaram no pomar até de noite: voltam para o poleiro
  ateHora(sim, 17);
  sim.action('pomar', 'galinhas');
  ateHora(sim, 19.5);
  assert.equal(p.galinhas, 0);
  sane(sim);
});

test('abelhas: voam de dia sem chuva, fazem mel, polinizam o pomar e a colmeia forte se divide', () => {
  const sim = sitio5();
  const c = sim.modules.get('colmeias');
  const p = sim.modules.get('pomar');
  assert.equal(c.colonies, 1);
  assert.equal(c.output.mel, 1, 'a colmeia chegou com um pouquinho de mel');
  diaCom(sim, 'sol', 7, 3, 'primavera');
  sim.advance(1);
  assert.ok(c.flying);
  assert.ok(p.polinizado > 0);
  for (const id of ['flores-abelhas', 'abelhas-pomar']) assert.ok(sim.links.isActive(id, sim.now), id);
  const sem = (() => {
    const s2 = construir(new Simulation(), ['pomar']);
    return s2.modules.get('pomar').fruitRate(sim);
  })();
  assert.ok(p.fruitRate(sim) > sem * 1.4, 'flor polinizada vira fruta');

  // mel e força com as flores do dia (agrofloresta adulta, primavera: flores por todo lado)
  p.maturity = 1;
  Object.assign(c, { forca: 0.5, honey: 0 });
  c.output.mel = 0;
  sim.advance(95); // das 7h até umas 16h30: ainda é hora de voar
  assert.ok(c.flying);
  assert.equal(c.flores, 1);
  assert.ok(c.output.mel >= 1, `mel ${c.output.mel}`);
  assert.ok(c.forca >= c.def.splitAt, `força ${c.forca}`);
  assert.ok(c.canSplit());
  const r = sim.action('colmeias', 'dividir');
  assert.match(r.toast, /2 caixas/);
  assert.equal(c.colonies, 2);
  assert.equal(c.canSplit(), false, 'depois de dividir, as duas ficam mais fracas');
  c.forca = 1;
  sim.action('colmeias', 'dividir');
  c.forca = 1;
  assert.equal(sim.action('colmeias', 'dividir'), null, 'o cavalete tem 3 caixas');
  assert.equal(c.colonies, c.def.maxColonies);

  // de noite as abelhas dormem
  ateHora(sim, 20);
  sim.advance(1);
  assert.equal(c.flying, false);
  // com chuva também não saem
  diaCom(sim, 'chuva', 0, 3);
  const w = sim.weather.day(sim.clock.day);
  sim.clock.t += (((w.start + w.end) / 2) / 24) * DAY_SECONDS;
  sim.advance(1);
  assert.ok(sim.weather.raining);
  assert.equal(c.flying, false);
  assert.match(c.status(sim)[1].value, /chuva/);
  sane(sim);
});

test('mais colmeias, mais mel; e na primavera tem mais flores que na seca', () => {
  const mel = (colonias) => {
    const sim = sitio5();
    const c = sim.modules.get('colmeias');
    c.colonies = colonias;
    c.forca = 0.6;
    diaCom(sim, 'sol', 8, 3, 'primavera');
    let total = 0;
    for (let t = 0; t < 90; t += 5) {
      sim.advance(5);
      total += c.take('mel', 99);
    }
    return total;
  };
  const um = mel(1);
  const tres = mel(3);
  assert.ok(um >= 1, `uma colmeia fez ${um}`);
  assert.ok(tres >= um * 2.5, `três colmeias ${tres} × uma ${um}`);
  const sim = sitio5();
  const p = sim.modules.get('pomar');
  diaCom(sim, 'sol', 10, 3, 'primavera');
  const primavera = p.flor(sim);
  diaCom(sim, 'sol', 10, 3, 'inverno');
  assert.ok(primavera > p.flor(sim) * 1.8, `flores ${primavera} × ${p.flor(sim)}`);
});

test('cozinha: frutas e mel viram salada de frutas, vitamina, bolo e doce, e o cardápio varia', () => {
  const sim = new Simulation();
  const casa = sim.modules.get('casa');
  const meals = [];
  sim.on('meal', (e) => meals.push(e.recipe));
  ateHora(sim, 8);
  Object.assign(casa.store, { verdura: 20, ovo: 12, leite: 8, fruta: 8, mel: 4 });
  for (let i = 0; i < 9; i++) {
    sim.advance(casa.def.cookTime + 0.5);
    sim.collect('casa', 'restos');
    sim.inventory.items = {};
  }
  assert.deepEqual(
    [...meals].sort(),
    casa.def.recipes.map((r) => r.id).sort(),
    'uma de cada receita, revezando',
  );
  assert.ok(sim.stats.refeicoes >= 9);

  // a dica só mostra as receitas que já dá para fazer no sítio
  const novo = new Simulation();
  assert.doesNotMatch(novo.modules.get('casa').tip(novo), /frutas/, 'sem pomar, nada de frutas');
  const s2 = construir(new Simulation(), ['pomar']);
  const dica = s2.modules.get('casa').tip(s2);
  assert.match(dica, /salada de frutas/, 'com o pomar plantado, já dá salada de frutas');
  assert.doesNotMatch(dica, /mel/, 'sem abelhas ainda, nada de receitas com mel');
  const s3 = sitio5();
  assert.match(s3.modules.get('casa').tip(s3), /bolo de mel/, 'com o meliponário, entram as receitas com mel');
});

test('composteira: os galhos da poda são material seco; a feira vende frutas e mel', () => {
  const sim = sitio5();
  const comp = sim.modules.get('composteira');
  for (const r of comp.inputKeys()) comp.store[r] = 0;
  comp.store.restos = 4;
  comp.store.galhos = 4;
  sim.advance(1);
  assert.equal(comp.state, 'ativa');
  assert.match(comp.status(sim)[2].label, /galhos/);

  construir(sim, ['feira']);
  const f = sim.modules.get('feira');
  sim.inventory.add('fruta', 2);
  sim.inventory.add('mel', 1);
  assert.deepEqual(sim.deposit('feira').given, { fruta: 2, mel: 1 });
  const sales = [];
  sim.on('sale', (e) => sales.push([e.res, e.price]));
  ateHora(sim, 8);
  sim.advance(f.def.customerEvery * 3 + 1);
  assert.deepEqual(sales.sort(), [
    ['fruta', PRICES.fruta],
    ['fruta', PRICES.fruta],
    ['mel', PRICES.mel],
  ]);
});

test('salvar e carregar guarda o pomar, as galinhas e as abelhas', () => {
  const sim = sitio5();
  diaCom(sim, 'sol', 9, 3);
  sim.action('pomar', 'galinhas');
  sim.modules.get('colmeias').colonies = 2;
  sim.modules.get('pomar').store.composto = 3;
  sim.advance(40);
  const data = JSON.parse(JSON.stringify(sim.serialize()));
  const copy = new Simulation();
  assert.equal(copy.load(data), true);
  assert.deepEqual(copy.serialize(), sim.serialize());
  const p = copy.modules.get('pomar');
  assert.ok(p.galinhas > 0 && p.maturity > p.def.startMaturity);
  assert.equal(copy.modules.get('colmeias').colonies, 2);
  for (let i = 0; i < 20; i++) {
    copy.advance(15);
    sim.advance(15);
  }
  assert.deepEqual(copy.serialize(), sim.serialize(), 'e continuam iguais depois');
});

test('ids das missões são únicos e o diário salvo pelo id volta ao lugar certo', () => {
  const ids = MISSIONS.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, 'ids repetidos no diário');
  const e5 = MISSIONS.filter((m) => m.etapa === 5);
  assert.ok(e5.length >= 12);
  assert.ok(MISSIONS.indexOf(e5[0]) > MISSIONS.findIndex((m) => m.etapa === 4), 'a etapa 5 vem depois da 4');
  assert.ok(MISSIONS.indexOf(e5[e5.length - 1]) < MISSIONS.findIndex((m) => m.etapa === 6), 'e antes da 6');

  const sim = new Simulation();
  const i = MISSIONS.findIndex((m) => m.id === 'mel');
  sim.missions.index = i;
  sim.missions.progress = 0;
  const data = JSON.parse(JSON.stringify(sim.serialize()));
  assert.equal(data.missions.id, 'mel');
  data.missions.index = 3; // mesmo se a posição estiver errada, vale o id
  const copy = new Simulation();
  copy.load(data);
  assert.equal(copy.missions.current.id, 'mel');

  // diário completo: guarda a última missão (se o diário crescer, segue para as novas)
  sim.missions.index = MISSIONS.length;
  const done = JSON.parse(JSON.stringify(sim.serialize()));
  assert.equal(done.missions.id, null);
  assert.equal(done.missions.last, MISSIONS[MISSIONS.length - 1].id);
  const c2 = new Simulation();
  c2.load(done);
  assert.ok(c2.missions.done);
});

test('save antigo (de antes da etapa 5): quem estava na etapa 6 volta para a etapa 5, quem estava na 4 continua', () => {
  const LEGACY = MISSIONS.filter((m) => m.etapa !== 5);
  /** Save no formato antigo: sem o id da missão, com o pomar como terreno "em breve". */
  const velho = (sim, legacyIndex) => {
    const data = JSON.parse(JSON.stringify(sim.serialize()));
    delete data.missions.id;
    delete data.missions.last;
    data.missions.index = legacyIndex;
    data.modules.pomar = { store: {}, output: {} };
    delete data.modules.colmeias;
    for (const k of ['fruta', 'mel']) {
      delete data.modules.casa.store[k];
      delete data.modules.feira?.store?.[k];
    }
    delete data.modules.composteira.store.galhos;
    delete data.modules.casa.menuTurn;
    for (const k of ['frutas', 'galhos', 'mel']) delete data.stats[k];
    return data;
  };

  // estava na etapa 6, com a feira montada e algumas vendas
  const old = construir(new Simulation(), obras(4).concat('feira'));
  old.stats.vendas = 7;
  const i6 = LEGACY.findIndex((m) => m.id === 'fregueses');
  old.missions.progress = 0;
  const sim = new Simulation();
  assert.equal(sim.load(velho(old, i6)), true);
  assert.equal(sim.missions.current.id, 'pomar');
  const e = sim.missions.etapaInfo();
  assert.equal(e.etapa, 5);
  assert.equal(e.name, 'Pomar e abelhas');
  assert.equal(e.first, true);
  for (const id of ETAPA5) assert.ok(sim.modules.get(id).isSite, `${id} demarcado`);
  assert.equal(sim.modules.get('casa').store.fruta, 0);
  assert.equal(sim.stats.frutas, 0);
  assert.ok(sim.isBuilt('feira'), 'a feira continua montada');
  sane(sim);
  // terminando a etapa 5, o que já foi feito da etapa 6 passa sozinho até a primeira missão nova
  sim.missions.index = MISSIONS.findIndex((m) => m.id === 'saude-5');
  sim.missions.complete();
  assert.equal(sim.missions.current.id, 'vender', 'a banca já estava montada');
  sim.inventory.add('ovo', 1);
  sim.deposit('feira', 'ovo');
  assert.equal(sim.missions.current.id, 'carrinho', 'e as 7 vendas já contaram');

  // estava no meio da etapa 4: continua de onde parou, com o progresso
  const old4 = construir(new Simulation(), obras(3));
  const i4 = LEGACY.findIndex((m) => m.id === 'agua');
  const s4 = new Simulation();
  s4.load(velho(old4, i4));
  assert.equal(s4.missions.current.id, 'agua');

  // tinha terminado o diário antigo: a etapa 5 é novidade
  const s5 = new Simulation();
  s5.load(velho(construir(new Simulation(), obras(4).concat('feira')), LEGACY.length));
  assert.equal(s5.missions.current.id, 'pomar');
});

test('o sítio todo (até a etapa 5) roda 12 dias sozinho sem números estranhos', () => {
  const sim = sitio5();
  for (let i = 0; i < 12 * DAY_SECONDS; i += 10) {
    sim.advance(10);
    sane(sim);
  }
  // sem ninguém cuidando, as lagartas e a copa fechada atrapalham, mas o pé fica carregado
  const p = sim.modules.get('pomar');
  assert.equal(p.maturity, 1);
  assert.ok(p.lagartas && p.copaFechada);
  assert.equal(p.output.fruta, p.def.outputs.fruta.cap);
  assert.equal(sim.modules.get('colmeias').output.mel, sim.modules.get('colmeias').def.outputs.mel.cap);
});

test('cuidando bem de tudo, a Manu planta a agrofloresta, traz as abelhas, fecha os 12 ciclos e completa o diário da etapa 5', () => {
  const sim = new Simulation();
  const cycles = new Set();
  const built = [];
  const dias = {};
  sim.on('cycle', (e) => cycles.add(e.id));
  sim.on('built', (e) => built.push(e.module));
  sim.on('mission', (e) => {
    if (!e.next || e.next.etapa !== e.mission.etapa) dias[e.mission.etapa] = sim.clock.day;
  });
  let healthAll = 0;
  const ateEtapa5 = () => (sim.missions.current?.etapa ?? 99) <= 5;
  for (let t = 0; t < 30 * DAY_SECONDS && ateEtapa5(); t += 15) {
    volta(sim, { ate: 5 });
    sim.advance(15);
    sane(sim);
    if (obras(5).every((id) => sim.isBuilt(id))) healthAll = Math.max(healthAll, sim.health());
  }
  assert.deepEqual(built.sort(), obras(5).sort(), 'construiu tudo');
  assert.equal(CYCLES_5.length, 12);
  assert.deepEqual([...cycles].sort(), CYCLES_5.map((c) => c.id).sort());
  assert.equal(healthAll, 1, 'saúde 100% com tudo construído');
  assert.ok(!ateEtapa5(), `missões: ${sim.missions.index}/${MISSIONS.length} (parou em ${sim.missions.current?.id})`);
  assert.ok(sim.stats.frutas >= 20 && sim.stats.mel >= 3, `frutas ${sim.stats.frutas}, mel ${sim.stats.mel}`);
  console.log(`  etapas completas nos dias ${JSON.stringify(dias)} · frutas ${sim.stats.frutas} · mel ${sim.stats.mel}`);
});
