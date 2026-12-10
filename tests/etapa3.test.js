// Testes da etapa 3 (ciclo animal): construções, minhocário, Mimosa, milharal e capineira.
// Rode com: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/sim/Simulation.js';
import { DAY_SECONDS } from '../src/sim/GameClock.js';
import { LINKS, CYCLES, LINK_BY_ID, linkSources } from '../src/config/cycles.js';
import { MISSIONS } from '../src/config/missions.js';
import { moduleEtapa } from '../src/config/modules.js';
import { Milharal } from '../src/sim/modules/Milharal.js';
import { Vaca } from '../src/sim/modules/Vaca.js';
import { Minhocario } from '../src/sim/modules/Minhocario.js';

const NOVOS = ['milharal', 'vaca', 'minhocario'];

/** Ligações e ciclos que existem até a etapa 3 (as das etapas seguintes ficam de fora aqui). */
const ateEtapa3 = (l) => moduleEtapa(l.to) <= 3 && linkSources(l).some((id) => moduleEtapa(id) <= 3);
const LINKS_3 = LINKS.filter(ateEtapa3);
const CYCLES_3 = CYCLES.filter((c) => c.links.every((id) => ateEtapa3(LINK_BY_ID[id])));

function sane(sim) {
  for (const m of sim.modules.values()) {
    for (const [k, v] of Object.entries(m.store)) {
      assert.ok(Number.isFinite(v) && v >= 0, `${m.id}.store.${k} = ${v}`);
    }
    for (const [k, v] of Object.entries(m.output)) {
      assert.ok(Number.isFinite(v) && v >= 0, `${m.id}.output.${k} = ${v}`);
      assert.ok(v <= m.def.outputs[k].cap + 1e-9, `${m.id}.output.${k} passou do limite`);
    }
    for (const r of m.outputKeys()) assert.ok(Number.isFinite(m.available(r)) && m.available(r) >= 0, `${m.id}.available(${r})`);
  }
  const mh = sim.modules.get('minhocario');
  if (!mh.isSite) assert.ok(mh.pop >= mh.def.minPop - 1e-9 && mh.pop <= mh.def.maxPop + 1e-9, `minhocas: ${mh.pop}`);
  const v = sim.modules.get('vaca');
  if (!v.isSite) assert.ok(v.fill >= 0 && v.fill <= 1, `barriga da Mimosa: ${v.fill}`);
  assert.ok(sim.inventory.total <= sim.inventory.capacity);
  const h = sim.health();
  assert.ok(h >= 0 && h <= 1, `saúde ${h}`);
}

/** Entrega os materiais direto no terreno e constrói (atalho para os testes). */
function construirTudo(sim) {
  for (const id of NOVOS) {
    const site = sim.modules.get(id);
    for (const [res, n] of Object.entries(site.def.build.needs)) site.store[res] = n;
    assert.ok(sim.action(id, 'construir'), `construir ${id}`);
  }
  return sim;
}

/** Leva um recurso de um módulo para outro (só o que cabe no destino). */
function move(sim, from, res, to, max = Infinity) {
  const n = Math.min(sim.modules.get(to).inputSpace(res), max);
  if (n <= 0) return 0;
  sim.collect(from, res, n);
  return sim.deposit(to, res, n).given[res] ?? 0;
}

const FONTE = { composto: 'composteira', folhas: 'bosque', restos: 'casa', capim: 'milharal', palha: 'milharal' };

/** Quão "fresca" está a ligação res → to (1 = acabou de entregar, 0 = esfriou). */
function fresh(sim, res, to) {
  const link = LINKS.find((l) => l.res === res && l.to === to);
  return link ? sim.links.freshness(link.id, sim.now) : 1;
}

/** Espalha um recurso entre vários destinos: primeiro onde a ligação está mais perto de esfriar. */
function spread(sim, from, res, sinks) {
  const order = sinks.filter(([to]) => !sim.modules.get(to).isSite).sort(([a], [b]) => fresh(sim, res, a) - fresh(sim, res, b));
  for (const [to, max] of order) move(sim, from, res, to, max);
}

/**
 * A "Manu robô" da etapa 3: constrói o que der e dá uma volta pelo sítio fazendo o certo,
 * um pouco de cada coisa em cada lugar, como uma boa jogadora faria.
 */
function volta(sim) {
  const M = (id) => sim.modules.get(id);
  for (const id of NOVOS) {
    const m = M(id);
    if (!m.isSite) continue;
    for (const res of m.inputKeys()) move(sim, FONTE[res], res, id);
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
  if (!M('vaca').isSite) {
    move(sim, 'vaca', 'leite', 'casa');
    move(sim, 'milharal', 'capim', 'vaca');
  }
  // galinhas: um pouco de cada comida (e mais uma porção quando a ligação começa a esfriar)
  const repor = (res, n) => Math.max(falta(g, res, n), fresh(sim, res, 'galinheiro') < 0.5 ? 1 : 0);
  if (!M('milharal').isSite) move(sim, 'milharal', 'milho', 'galinheiro', repor('milho', 3));
  move(sim, 'lemna', 'lemna', 'galinheiro', repor('lemna', 3));
  if (!mh.isSite && mh.available('minhoca') >= 2) move(sim, 'minhocario', 'minhoca', 'galinheiro', repor('minhoca', 2));

  // esterco e restos: um pouco em cada lugar, sem azedar as minhocas nem encharcar a composteira
  const verdeDemais = () => comp.greens() > comp.browns() + 4;
  for (const src of ['vaca', 'galinheiro']) {
    if (M(src).isSite) continue;
    spread(sim, src, 'esterco', [
      ['lemna', 1],
      ['milharal', 1],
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
  if (!M('milharal').isSite) spread(sim, 'milharal', 'palha', [['composteira', Math.max(1, Math.floor(seco() / 2))]]);
  if (comp.turnTime <= 0) sim.action('composteira', 'revirar');

  // adubo: húmus e composto para a horta e a roça; o que sobrar aduba as árvores do bosque
  if (!mh.isSite) move(sim, 'minhocario', 'humus', 'horta');
  move(sim, 'composteira', 'composto', 'horta');
  if (!M('milharal').isSite) move(sim, 'composteira', 'composto', 'milharal');
  if (!mh.isSite && mh.output.humus >= 6) move(sim, 'minhocario', 'humus', 'bosque');
  if (comp.output.composto >= 6) move(sim, 'composteira', 'composto', 'bosque');
}

test('os terrenos da etapa 3 começam demarcados e a saúde conta só o que existe', () => {
  const sim = new Simulation();
  for (const id of NOVOS) {
    assert.equal(sim.isBuilt(id), false, id);
    assert.equal(sim.modules.get(id).isSite, true, id);
  }
  assert.equal(sim.isBuilt('pomar'), false);
  assert.equal(sim.isBuilt('horta'), true);
  // só as 9 ligações da etapa 2 contam para a Saúde do Sítio
  assert.equal(LINKS.filter((l) => sim.linkAvailable(l)).length, 9);
  assert.deepEqual(sim.availableCycles().map((c) => c.id).sort(), ['galinhas', 'lemna', 'terra']);
  construirTudo(sim);
  assert.equal(LINKS.filter((l) => sim.linkAvailable(l)).length, LINKS_3.length);
  assert.equal(LINKS_3.length, 18);
  assert.deepEqual(sim.availableCycles().map((c) => c.id), CYCLES_3.map((c) => c.id));
  assert.equal(CYCLES_3.length, 6);
});

test('construir: só com todo o material, e material de obra não liga ciclos', () => {
  const sim = new Simulation();
  const events = [];
  sim.on('*', (e) => events.push(e.type));
  sim.inventory.add('composto', 4);
  sim.inventory.add('folhas', 2);
  sim.deposit('milharal');
  const site = sim.modules.get('milharal');
  assert.equal(site.store.composto, 4);
  assert.equal(site.store.folhas, 2);
  assert.equal(site.ready(), false);
  assert.equal(sim.action('milharal', 'construir'), null, 'falta folha: não constrói');
  assert.equal(sim.isBuilt('milharal'), false);

  sim.inventory.add('folhas', 5);
  const r = sim.deposit('milharal');
  assert.equal(r.given.folhas, 2, 'só aceita o que falta');
  assert.equal(sim.inventory.count('folhas'), 3);
  assert.deepEqual(sim.links.last, {}, 'nenhuma ligação foi feita');
  assert.ok(!events.includes('deposit') && events.includes('supply'));

  let built = null;
  sim.on('built', (e) => (built = e.module));
  assert.ok(sim.action('milharal', 'construir'));
  assert.equal(built, 'milharal');
  assert.ok(sim.isBuilt('milharal'));
  const m = sim.modules.get('milharal');
  assert.ok(m instanceof Milharal);
  assert.ok(m.output.capim > 0 && m.output.palha > 0, 'a roça já começa com capim e palha');
  assert.equal(sim.action('milharal', 'construir'), null, 'não constrói duas vezes');
});

test('o curral só sai com capim e palha da roça, e a Mimosa chega com o cocho cheio', () => {
  const sim = new Simulation();
  assert.equal(sim.modules.get('vaca').accepts('capim'), true);
  construirTudo(sim);
  const v = sim.modules.get('vaca');
  assert.ok(v instanceof Vaca);
  assert.equal(v.store.capim, 6, 'o capim da obra vira comida');
  const mh = sim.modules.get('minhocario');
  assert.ok(mh instanceof Minhocario);
  assert.equal(mh.store.restos, 4, 'os restos da obra viram a primeira comida');
});

test('Mimosa: com capim dá leite e esterco; com fome o leite para', () => {
  const fed = construirTudo(new Simulation());
  const starving = construirTudo(new Simulation());
  const esterco = new Map([
    [fed, 0],
    [starving, 0],
  ]);
  for (let t = 0; t < 2 * DAY_SECONDS; t += 10) {
    for (const sim of [fed, starving]) {
      const v = sim.modules.get('vaca');
      v.store.capim = sim === fed ? Math.max(v.store.capim, 6) : 0;
      esterco.set(sim, esterco.get(sim) + v.output.esterco);
      v.output.esterco = 0; // curral sempre limpo
      sim.collect('vaca', 'leite');
      sim.inventory.items = {};
      sim.advance(10);
      sane(sim);
    }
  }
  const a = fed.stats.leite;
  const b = starving.stats.leite;
  assert.ok(a >= 7, `leite com capim: ${a}`);
  assert.ok(a > b * 2, `com capim ${a} leites, sem capim ${b}`);
  assert.ok(esterco.get(fed) >= 6, `esterco: ${esterco.get(fed)}`);
  assert.ok(fed.modules.get('vaca').fill > 0.25);
  assert.ok(starving.modules.get('vaca').hungry);
  assert.ok(starving.modules.get('vaca').bubble(starving) !== null);
});

test('curral sujo: esterco acumulado corta o leite pela metade', () => {
  const limpo = construirTudo(new Simulation());
  const sujo = construirTudo(new Simulation());
  for (let t = 0; t < DAY_SECONDS; t += 10) {
    for (const sim of [limpo, sujo]) {
      const v = sim.modules.get('vaca');
      v.store.capim = Math.max(v.store.capim, 6);
      v.output.esterco = sim === sujo ? v.def.outputs.esterco.cap : 0;
      sim.collect('vaca', 'leite');
      sim.inventory.items = {};
      sim.advance(10);
    }
  }
  assert.ok(sujo.modules.get('vaca').problem());
  assert.ok(limpo.stats.leite > sujo.stats.leite * 1.5, `limpo ${limpo.stats.leite}, sujo ${sujo.stats.leite}`);
});

test('minhocário: minhocas comem, viram húmus, se multiplicam e a colheita deixa uma reserva', () => {
  const sim = construirTudo(new Simulation());
  const mh = sim.modules.get('minhocario');
  const pop0 = mh.pop;
  let humus = 0;
  for (let t = 0; t < 2 * DAY_SECONDS; t += 10) {
    // a Manu alimenta aos pouquinhos, sem azedar
    if (mh.storedTotal() < Math.floor(mh.comfort) - 1) {
      mh.store.restos += 1;
      mh.store.esterco += 1;
    }
    humus += mh.output.humus;
    mh.output.humus = 0;
    sim.advance(10);
    sane(sim);
    assert.ok(!mh.sour, 'não azedou');
  }
  assert.ok(mh.pop > pop0 * 1.8, `minhocas ${pop0} → ${mh.pop}`);
  assert.ok(humus >= 10, `húmus: ${humus}`);
  assert.equal(sim.stats.humus >= humus, true);

  const { gained } = sim.collect('minhocario', 'minhoca');
  assert.ok(gained.minhoca >= 4, `pegou ${gained.minhoca} porções de minhoca`);
  assert.ok(mh.pop >= mh.def.keepPop - 1e-9, 'sempre fica uma reserva');
  assert.equal(mh.available('minhoca'), 0);
});

test('minhocário: comida demais azeda (moscas), mas as minhocas dão conta com o tempo', () => {
  const sim = construirTudo(new Simulation());
  const mh = sim.modules.get('minhocario');
  sim.inventory.add('restos', 10);
  sim.deposit('minhocario', 'restos');
  assert.equal(mh.storedTotal(), mh.def.sharedCap);
  assert.ok(mh.sour, 'azedou');
  assert.ok(mh.problem());
  assert.equal(mh.bubble().icon, '🪰');
  const pop = mh.pop;
  sim.advance(20);
  assert.ok(mh.pop <= pop + 1e-9, 'azedo, não se multiplicam');
  sim.advance(220);
  assert.ok(!mh.sour, `ainda azedo com ${mh.storedTotal()} de comida`);
  assert.ok(mh.output.humus >= 2, `húmus: ${mh.output.humus}`); // cada 2 comidas viram 1 húmus
});

test('minhocário: sem comida as minhocas diminuem, mas nunca somem', () => {
  const sim = construirTudo(new Simulation());
  const mh = sim.modules.get('minhocario');
  mh.store.restos = 0;
  mh.store.esterco = 0;
  const pop = mh.pop;
  sim.advance(10 * DAY_SECONDS);
  assert.ok(mh.pop < pop);
  assert.ok(mh.pop >= mh.def.minPop - 1e-9);
});

test('capineira: esterco faz o capim rebrotar 2x mais rápido', () => {
  const com = construirTudo(new Simulation());
  const sem = construirTudo(new Simulation());
  for (const sim of [com, sem]) {
    const m = sim.modules.get('milharal');
    m.output.capim = 0;
    m.rows.forEach((r) => (r.adubado = true)); // o esterco fica só para o capim
    m.store.esterco = sim === com ? 8 : 0;
    sim.advance(100);
  }
  const a = com.modules.get('milharal').output.capim;
  const b = sem.modules.get('milharal').output.capim;
  assert.ok(a >= b * 1.7, `com esterco ${a}, sem ${b}`);
  assert.ok(com.modules.get('milharal').store.esterco < 8, 'o esterco foi usado');
});

test('milharal: colher o milho dá palha e replanta a fileira', () => {
  const sim = construirTudo(new Simulation());
  const mi = sim.modules.get('milharal');
  sim.advance(20); // a primeira fileira (adubada) fica pronta
  assert.ok(mi.rows[0].growth >= 1);
  assert.equal(mi.available('milho'), mi.def.yieldAdubado);
  const palha = mi.output.palha;
  const { gained } = sim.collect('milharal', 'milho');
  assert.equal(gained.milho, mi.def.yieldAdubado);
  assert.equal(mi.output.palha, palha + mi.def.palhaPerRow);
  assert.equal(mi.rows[0].growth, 0, 'replantou');
  // sem esterco, a fileira cresce mais devagar e dá menos
  mi.store.esterco = 0;
  sim.advance(mi.def.growTime + 1);
  assert.equal(mi.rows[0].left, mi.def.yield);
});

test('horta: canteiro com húmus cresce mais rápido e dá 4 verduras', () => {
  const sim = new Simulation();
  const h = sim.modules.get('horta');
  h.store.composto = 0;
  sim.inventory.add('humus', 1);
  sim.deposit('horta', 'humus');
  sim.advance(1);
  const bed = h.beds.find((b) => b.humus);
  assert.ok(bed, 'um canteiro foi adubado com húmus');
  sim.advance(h.def.growTimeHumus + 1);
  assert.equal(bed.left, h.def.yieldHumus);
});

test('cozinha: leite vira queijo e panqueca', () => {
  const sim = new Simulation();
  const c = sim.modules.get('casa');
  const meals = [];
  sim.on('meal', (e) => meals.push(e.recipe));
  sim.inventory.add('leite', 2);
  sim.deposit('casa', 'leite');
  sim.advance(c.def.cookTime + 2);
  assert.deepEqual(meals, ['queijo']);
  sim.inventory.add('leite', 1);
  sim.inventory.add('verdura', 1);
  sim.inventory.add('ovo', 1);
  sim.deposit('casa');
  sim.advance(c.def.cookTime + 2);
  assert.deepEqual(meals, ['queijo', 'panqueca']);
});

test('galinhas comem milho e minhoca; minhoca dá proteína', () => {
  const sim = construirTudo(new Simulation());
  const g = sim.modules.get('galinheiro');
  g.store.restos = 0;
  g.protein = 0;
  g.fill = 0.3;
  sim.inventory.add('minhoca', 2);
  sim.inventory.add('milho', 2);
  sim.deposit('galinheiro');
  assert.equal(g.store.minhoca, 2);
  assert.equal(g.store.milho, 2);
  sim.advance(1);
  assert.equal(g.store.minhoca, 1, 'com pouca proteína, come minhoca primeiro');
  assert.ok(g.protein > 0.5);
  sim.advance(30);
  assert.ok(g.store.milho < 2, 'depois come o milho');
});

test('missões de construir completam mesmo se a Manu já tinha construído antes', () => {
  const sim = construirTudo(new Simulation());
  const first = MISSIONS.findIndex((m) => m.etapa === 3);
  sim.missions.index = first;
  sim.missions.evaluate();
  assert.equal(sim.missions.index, first + 1, 'a missão da roça completou na hora');
  assert.equal(sim.missions.etapaInfo().etapa, 3);
  assert.equal(sim.missions.etapaInfo().number, 2);
});

test('save da etapa 2 carrega com os terrenos ainda demarcados', () => {
  // monta um save no formato antigo: sem "built", sem os recursos novos
  const old = new Simulation();
  for (let t = 0; t < DAY_SECONDS; t += 20) old.advance(20);
  const data = JSON.parse(JSON.stringify(old.serialize()));
  for (const id of NOVOS) data.modules[id] = { store: {}, output: {} };
  delete data.modules.casa.store.leite;
  delete data.modules.composteira.store.palha;
  delete data.modules.horta.store.humus;
  for (const b of data.modules.horta.beds) delete b.humus;
  for (const k of ['milho', 'minhoca']) delete data.modules.galinheiro.store[k];
  for (const k of ['leite', 'milho', 'capim', 'humus', 'minhocas']) delete data.stats[k];
  data.missions.index = 17; // tinha terminado o diário da etapa 2
  delete data.missions.id; // saves antigos guardavam só a posição no diário
  delete data.missions.last;

  const sim = new Simulation();
  assert.equal(sim.load(data), true);
  for (const id of NOVOS) assert.equal(sim.isBuilt(id), false, id);
  assert.equal(sim.missions.current.id, 'roca');
  assert.equal(sim.missions.etapaInfo().first, true);
  assert.equal(sim.stats.leite, 0);
  assert.equal(sim.modules.get('casa').store.leite, 0);
  sane(sim);
  for (let t = 0; t < DAY_SECONDS; t += 20) {
    volta(sim);
    sim.advance(20);
    sane(sim);
  }
});

test('salvar e carregar com tudo construído devolve o mesmo sítio', () => {
  const sim = construirTudo(new Simulation());
  for (let t = 0; t < DAY_SECONDS; t += 15) {
    volta(sim);
    sim.advance(15);
  }
  const data = JSON.parse(JSON.stringify(sim.serialize()));
  const copy = new Simulation();
  assert.equal(copy.load(data), true);
  for (const id of NOVOS) assert.ok(copy.isBuilt(id), id);
  assert.deepEqual(copy.serialize(), sim.serialize());
});

test('salvar com a obra pela metade guarda o material entregue', () => {
  const sim = new Simulation();
  sim.inventory.add('capim', 3);
  sim.deposit('vaca', 'capim');
  const copy = new Simulation();
  copy.load(JSON.parse(JSON.stringify(sim.serialize())));
  assert.equal(copy.isBuilt('vaca'), false);
  assert.equal(copy.modules.get('vaca').store.capim, 3);
});

test('o sítio todo construído roda 5 dias sozinho sem números estranhos', () => {
  const sim = construirTudo(new Simulation());
  for (let i = 0; i < 5 * DAY_SECONDS; i += 10) {
    sim.advance(10);
    sane(sim);
  }
  // sem ninguém cuidando: Mimosa com fome, curral sujo, milho todo pronto esperando
  const v = sim.modules.get('vaca');
  assert.ok(v.hungry);
  assert.ok(sim.modules.get('milharal').rows.every((r) => r.growth >= 1));
});

test('cuidando bem de tudo, a Manu constrói, fecha os 6 ciclos, chega a 100% e completa o diário da etapa 3', () => {
  const sim = new Simulation();
  const cycles = new Set();
  const built = [];
  sim.on('cycle', (e) => cycles.add(e.id));
  sim.on('built', (e) => built.push(e.module));
  let maxHealth = 0;
  let healthAllBuilt = 0;
  const naEtapa3 = () => (sim.missions.current?.etapa ?? 99) <= 3;
  for (let t = 0; t < 10 * DAY_SECONDS && naEtapa3(); t += 15) {
    volta(sim);
    sim.advance(15);
    sane(sim);
    maxHealth = Math.max(maxHealth, sim.health());
    if (NOVOS.every((id) => sim.isBuilt(id))) healthAllBuilt = Math.max(healthAllBuilt, sim.health());
  }
  assert.deepEqual(built.sort(), [...NOVOS].sort(), 'construiu tudo');
  assert.deepEqual([...cycles].sort(), CYCLES_3.map((c) => c.id).sort());
  assert.equal(healthAllBuilt, 1, 'saúde 100% com tudo construído');
  assert.ok(sim.stats.leite >= 12, `leite: ${sim.stats.leite}`);
  assert.ok(sim.stats.humus >= 5, `húmus: ${sim.stats.humus}`);
  assert.ok(!naEtapa3(), `missões: ${sim.missions.index}/${MISSIONS.length} (parou em ${sim.missions.current?.id})`);
  assert.equal(sim.missions.current.etapa, 4, 'o diário segue para a etapa 4');
});
