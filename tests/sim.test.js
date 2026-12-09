// Testes da simulação (sem 3D). Rode com: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/sim/Simulation.js';
import { DAY_SECONDS } from '../src/sim/GameClock.js';

function sane(sim) {
  for (const m of sim.modules.values()) {
    for (const [k, v] of Object.entries(m.store)) {
      assert.ok(Number.isFinite(v) && v >= 0, `${m.id}.store.${k} = ${v}`);
    }
    for (const [k, v] of Object.entries(m.output)) {
      assert.ok(Number.isFinite(v) && v >= 0, `${m.id}.output.${k} = ${v}`);
      assert.ok(v <= m.def.outputs[k].cap + 1e-9, `${m.id}.output.${k} passou do limite`);
    }
  }
  assert.ok(sim.inventory.total <= sim.inventory.capacity);
}

/** Uma "Manu robô" que dá uma volta pelo sítio fazendo o certo. */
function volta(sim) {
  sim.collect('horta');
  sim.deposit('horta', 'composto');
  sim.deposit('casa', 'verdura');
  sim.deposit('casa', 'ovo');
  sim.collect('casa');
  sim.collect('galinheiro');
  sim.collect('bosque');
  sim.collect('lemna');
  sim.deposit('galinheiro', 'lemna');
  // metade dos restos para as galinhas, o resto para a composteira
  const restos = sim.inventory.count('restos');
  if (restos > 0) sim.deposit('galinheiro', 'restos', Math.ceil(restos / 2));
  sim.deposit('lemna', 'esterco');
  sim.deposit('composteira');
  if (sim.modules.get('composteira').turnTime <= 0) sim.action('composteira', 'revirar');
  sim.collect('composteira');
  sim.deposit('horta', 'composto');
}

test('o sítio roda 5 dias sozinho sem números estranhos', () => {
  const sim = new Simulation();
  for (let i = 0; i < 5 * DAY_SECONDS; i += 10) {
    sim.advance(10);
    sane(sim);
  }
  // sem ninguém cuidando, as galinhas ficam com fome e a horta fica toda pronta esperando
  assert.ok(sim.modules.get('galinheiro').fill < 0.25);
  assert.ok(sim.modules.get('horta').beds.every((b) => b.growth >= 1));
});

test('cuidando bem, todos os ciclos fecham e a saúde chega a 100%', () => {
  const sim = new Simulation();
  let maxHealth = 0;
  const cycles = new Set();
  sim.on('cycle', (e) => cycles.add(e.id));
  for (let t = 0; t < 4 * DAY_SECONDS; t += 15) {
    volta(sim);
    sim.advance(15);
    sane(sim);
    maxHealth = Math.max(maxHealth, sim.health());
  }
  assert.equal(maxHealth, 1, 'saúde máxima');
  assert.deepEqual([...cycles].sort(), ['galinhas', 'lemna', 'terra']);
  assert.ok(sim.stats.refeicoes >= 15, `refeições: ${sim.stats.refeicoes}`);
  assert.ok(sim.stats.composto >= 10, `composto: ${sim.stats.composto}`);
  assert.ok(sim.missions.index >= 12, `missões cumpridas: ${sim.missions.index}`);
});

test('Lemna dá proteína e as galinhas botam mais ovos', () => {
  const comLemna = new Simulation();
  const semLemna = new Simulation();
  for (let t = 0; t < 2 * DAY_SECONDS; t += 10) {
    for (const sim of [comLemna, semLemna]) {
      const g = sim.modules.get('galinheiro');
      g.output.esterco = 0; // mantém limpo nos dois casos
      g.output.ovo = 0;
      if (sim === comLemna) g.store.lemna = Math.max(g.store.lemna, 6);
      g.store.restos = Math.max(g.store.restos, 6);
      sim.advance(10);
    }
  }
  const a = comLemna.stats.ovos;
  const b = semLemna.stats.ovos;
  assert.ok(a > b * 1.3, `com Lemna ${a} ovos, sem Lemna ${b}`);
});

test('composteira: só verde fede, verde + seco composta', () => {
  const sim = new Simulation();
  const c = sim.modules.get('composteira');
  c.store.restos = 0;
  c.store.folhas = 0;
  c.store.esterco = 0;
  c.output.composto = 0;
  sim.inventory.add('restos', 8);
  sim.deposit('composteira', 'restos');
  sim.advance(1);
  assert.equal(c.state, 'fedendo');
  assert.ok(c.problem());
  sim.inventory.add('folhas', 8);
  sim.deposit('composteira', 'folhas');
  sim.advance(1);
  assert.equal(c.state, 'ativa');
  sim.advance(100);
  assert.ok(c.output.composto >= 4, `composto: ${c.output.composto}`);
});

test('Lemna cresce com esterco e a colheita deixa um pouco na água', () => {
  const sim = new Simulation();
  const l = sim.modules.get('lemna');
  sim.inventory.add('esterco', 3);
  sim.deposit('lemna', 'esterco');
  const before = l.coverage;
  sim.advance(80);
  assert.ok(l.coverage > before + 0.2, `cobertura ${before} → ${l.coverage}`);
  const { gained } = sim.collect('lemna');
  assert.ok(gained.lemna >= 4, `colheu ${gained.lemna}`);
  assert.ok(l.coverage >= l.def.harvestFloor - 1e-9);
});

test('dormir pula a noite até as 6h', () => {
  const sim = new Simulation();
  sim.clock.t = DAY_SECONDS * (20 / 24);
  assert.equal(sim.sleep(), true);
  assert.ok(Math.abs(sim.clock.hours - 6) < 0.05, `hora: ${sim.clock.hours}`);
  assert.equal(sim.clock.day, 2);
});

test('salvar e carregar devolve o mesmo sítio', () => {
  const sim = new Simulation();
  for (let t = 0; t < DAY_SECONDS; t += 20) {
    volta(sim);
    sim.advance(20);
  }
  const data = JSON.parse(JSON.stringify(sim.serialize()));
  const copy = new Simulation();
  assert.equal(copy.load(data), true);
  assert.deepEqual(copy.serialize(), sim.serialize());
});
