// Banca da feira perto da porteira: balcão de madeira, esteios de bambu, telhado de palha
// com bandeirinhas e os produtos à mostra em caixotes. De dia, fregueses entram pela
// porteira, olham a banca e vão embora com a sacola cheia a cada venda.
import * as THREE from 'three';
import { BuildableView } from './BuildableView.js';
import { mat, strawTexture, signTexture } from '../materials.js';
import { Sparkles } from './effects.js';
import { makeVillager, animateVillager } from '../models/villager.js';
import { localToWorld, WORLD } from '../../config/world.js';
import { heightAt } from '../Terrain.js';
import { SELLABLE } from '../../config/economy.js';
import { mulberry32 } from '../../utils/math.js';

const COUNTER = { z: 0.45, h: 0.88, w: 3.9 };
// um caixote por produto, repartindo o balcão (com mais produtos, caixotes e produtos menores)
const SLOT_W = Math.min(0.66, (COUNTER.w - 0.1) / SELLABLE.length);
const SLOT_X = SELLABLE.map((_, i) => (i - (SELLABLE.length - 1) / 2) * SLOT_W);
const CRATE_W = SLOT_W - 0.08;
const ITEM_STEP = Math.min(0.17, (CRATE_W - 0.12) / 2);
const GOODS_K = Math.min(1, SLOT_W / 0.6);
const TALL = new Set(['leite', 'biofertilizante', 'mel']); // ficam em pé no caixote
const FLAGS = ['#e0473a', '#f2c14e', '#3f88c5', '#7bb661', '#e07a2f', '#b565a7'];
const SPOTS = [-1.35, 1.35, -2.0]; // onde os fregueses param (x local, na frente do balcão; o meio é da Manu)
const SPOT_Z = 1.75;
const SPEED = 1.5;

/** Peça de um produto à mostra na banca (uma por unidade guardada). */
function goodsMesh(res) {
  switch (res) {
    case 'verdura':
      return new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), mat('#5aa845'));
    case 'ovo': {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('#f6ead2'));
      m.scale.y = 1.3;
      return m;
    }
    case 'milho': {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.18, 6), mat('#f2c23a'));
      m.rotation.z = Math.PI / 2;
      return m;
    }
    case 'leite':
      return new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 8), mat('#fbfbf6'));
    case 'biofertilizante':
      return new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 8), mat('#4f7f2c'));
    case 'fruta':
      return new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), mat('#f39a1e'));
    case 'mel': {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.13, 8), mat('#e39a14', { roughness: 0.35 }));
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 8), mat('#efe2c4'));
      lid.position.y = 0.075;
      jar.add(lid);
      return jar;
    }
    default:
      return new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.11), mat('#5b3a22')); // saquinho de húmus
  }
}

export class FeiraView extends BuildableView {
  buildStructure() {
    const wood = mat('#9a6a3e');
    const woodDark = mat('#7a4f2b');
    const bamboo = mat('#c9b458');
    const knot = mat('#9b8a3a');

    // chão batido e o balcão
    this.box(4.8, 0.05, 3.2, mat('#c9a372'), 0, 0.02, 0);
    this.box(COUNTER.w, COUNTER.h - 0.06, 0.8, wood, 0, (COUNTER.h - 0.06) / 2, COUNTER.z);
    this.box(COUNTER.w + 0.2, 0.06, 0.95, woodDark, 0, COUNTER.h, COUNTER.z);
    for (let i = 0; i < 6; i++) this.box(0.03, COUNTER.h - 0.12, 0.02, woodDark, -1.65 + i * 0.66, COUNTER.h / 2, COUNTER.z + 0.41);

    // esteios de bambu (com os nós) e o telhado de palha, mais baixo na frente
    const front = 0.95;
    const back = -1.25;
    for (const [z, h] of [
      [front, 2.25],
      [back, 2.6],
    ]) {
      for (const x of [-2.15, 2.15]) {
        this.cyl(0.06, 0.07, h, 8, bamboo, x, h / 2, z);
        for (let k = 1; k < 4; k++) this.cyl(0.075, 0.075, 0.04, 8, knot, x, (h * k) / 4, z);
      }
    }
    const thatch = new THREE.MeshStandardMaterial({ map: strawTexture(), roughness: 1, flatShading: true });
    const depth = Math.hypot(front - back + 0.6, 0.35);
    const roof = this.box(4.9, 0.14, depth, thatch, 0, 2.47, (front + back) / 2);
    roof.rotation.x = Math.atan2(0.35, front - back + 0.6);
    this.box(4.9, 0.18, 0.06, mat('#d9ad55'), 0, 2.2, front + 0.3); // franja da palha

    // bandeirinhas de festa na frente do telhado
    const flagGeo = new THREE.ConeGeometry(0.09, 0.2, 3);
    for (let i = 0; i < 14; i++) {
      const x = -2.1 + i * 0.32;
      const sag = Math.sin((i / 13) * Math.PI) * 0.12;
      const f = this.add(new THREE.Mesh(flagGeo, mat(FLAGS[i % FLAGS.length])), x, 2.02 - sag, front + 0.36);
      f.rotation.x = Math.PI;
      f.scale.z = 0.2;
    }
    this.box(4.4, 0.015, 0.015, mat('#f4efe2'), 0, 2.12 - 0.06, front + 0.36);

    // placa "Feira da Manu" na frente, presa embaixo do telhado
    const sign = signTexture(['Feira da Manu'], { w: 512, h: 128, sizes: [62], bg: '#3f7d3a' });
    this.box(1.9, 0.5, 0.06, woodDark, 0, 1.68, front + 0.05);
    this.add(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.44), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.9 })), 0, 1.68, front + 0.085);
    for (const x of [-0.7, 0.7]) this.box(0.03, 0.42, 0.03, mat('#555046'), x, 2.0, front + 0.05);

    // caixotes de cada produto em cima do balcão
    this.goods = [];
    SELLABLE.forEach((res, i) => {
      const x = SLOT_X[i];
      this.box(CRATE_W, 0.05, 0.5, mat('#c08d55'), x, COUNTER.h + 0.055, COUNTER.z);
      for (const dz of [-0.24, 0.24]) this.box(CRATE_W, 0.1, 0.03, mat('#b07d47'), x, COUNTER.h + 0.1, COUNTER.z + dz);
      const items = [];
      for (let k = 0; k < 6; k++) {
        const m = this.dyn(goodsMesh(res));
        const col = k % 3;
        const row = Math.floor(k / 3);
        m.scale.setScalar(GOODS_K);
        this.add(m, x + (col - 1) * ITEM_STEP, COUNTER.h + 0.16 + (TALL.has(res) ? 0.05 * GOODS_K : 0), COUNTER.z - 0.1 + row * 0.2);
        m.visible = false;
        items.push(m);
      }
      this.goods.push({ res, items });
    });

    // cofrinho, banquinho e caixotes de reserva atrás do balcão
    this.box(0.36, 0.22, 0.26, mat('#b5793f'), 1.6, 0.11 + 0.5, -0.45);
    this.box(0.5, 0.5, 0.4, woodDark, 1.6, 0.25, -0.45);
    this.box(0.12, 0.02, 0.03, mat('#2b1d14'), 1.6, 0.73, -0.45);
    this.cyl(0.2, 0.2, 0.05, 10, wood, -1.3, 0.5, -0.5);
    this.box(0.6, 0.4, 0.45, mat('#c08d55'), -0.8, 0.2, -0.9);
    this.box(0.6, 0.4, 0.45, mat('#b88550'), -0.15, 0.2, -0.95);
    this.box(0.6, 0.4, 0.45, mat('#b07d47'), -0.45, 0.6, -0.92);

    this.coins = new Sparkles(this.structure, { color: '#ffd54a', count: 10, life: 0.9 });
    this.addBox(0, COUNTER.z, COUNTER.w + 0.3, 0.95);
    this.addBox(0, -0.7, 4.4, 1.1);
    for (const x of [-2.15, 2.15]) this.addCircle(x, front, 0.12);

    // fregueses (vivem no mundo, não dentro da banca: entram pela porteira)
    this.crowd = new THREE.Group();
    this.crowd.name = 'feira:fregueses';
    const rng = mulberry32(99);
    this.people = [0, 1, 2].map((i) => ({ ...makeVillager(rng), state: 'fora', spot: i, path: [], wait: 1 + i * 2.5 }));
    for (const p of this.people) {
      p.root.visible = false;
      this.crowd.add(p.root);
    }
    this.lastSales = null;
    this.spawnTimer = 1.5;
    this.gateIn = { x: 0.9, z: WORLD.fence + 2.5 };
    this.turnPoint = { x: 0.9, z: localToWorld(this.def, 0, SPOT_Z).z };
  }

  /** Ponto do mundo onde o freguês `i` fica olhando a banca. */
  spotWorld(i) {
    return localToWorld(this.def, SPOTS[i], SPOT_Z);
  }

  send(p, state, path) {
    p.state = state;
    p.path = path.map((q) => ({ x: q.x, z: q.z }));
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    this.coins.update(dt);
    if (!m || m.goods === undefined) return;
    if (!this.crowd.parent && this.group.parent) this.group.parent.add(this.crowd);

    // produtos à mostra
    for (const g of this.goods) {
      const n = Math.min(6, Math.floor(m.store[g.res] ?? 0));
      g.items.forEach((it, k) => (it.visible = k < n));
    }

    // venda nova: moedinhas brilhando e um freguês vai embora com a sacola
    if (this.lastSales === null) this.lastSales = m.sales;
    if (m.sales > this.lastSales) {
      this.lastSales = m.sales;
      this.coins.play(0, COUNTER.h + 0.3, COUNTER.z, 3.4, 0.4);
      const buyer = this.people.find((p) => p.state === 'olhando') ?? this.people.find((p) => p.state === 'chegando');
      if (buyer) this.leave(buyer, true);
    }

    const open = ctx.sim && m.isOpen(ctx.sim);
    const want = open ? (m.goods() > 0 ? 2 : 1) : 0;
    const here = this.people.filter((p) => p.state === 'chegando' || p.state === 'olhando');
    if (here.length > want) {
      // fechou (ou acabou o produto): quem está olhando vai embora
      for (const p of here.slice(want)) this.leave(p, false);
    } else if (here.length < want) {
      this.spawnTimer -= dt;
      const free = this.people.find((p) => p.state === 'fora');
      if (free && this.spawnTimer <= 0) {
        this.spawnTimer = 2.5 + Math.random() * 3;
        const taken = new Set(this.people.filter((p) => p.state !== 'fora').map((p) => p.spot));
        free.spot = [0, 1, 2].find((i) => !taken.has(i)) ?? 0;
        free.bag.visible = false;
        free.root.visible = true;
        free.root.position.set(this.gateIn.x, heightAt(this.gateIn.x, this.gateIn.z), this.gateIn.z);
        this.send(free, 'chegando', [this.turnPoint, this.spotWorld(free.spot)]);
      }
    }

    for (const p of this.people) this.walk(p, dt);
  }

  leave(p, bought) {
    p.bag.visible = bought;
    this.send(p, 'saindo', [this.turnPoint, this.gateIn]);
  }

  walk(p, dt) {
    if (p.state === 'fora') return;
    let moving = false;
    const pos = p.root.position;
    const target = p.path[0];
    if (target) {
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.08) p.path.shift();
      else {
        const step = Math.min(d, SPEED * dt);
        pos.x += (dx / d) * step;
        pos.z += (dz / d) * step;
        p.root.rotation.y = Math.atan2(dx, dz);
        moving = true;
      }
    } else if (p.state === 'chegando') {
      p.state = 'olhando';
    } else if (p.state === 'saindo') {
      p.state = 'fora';
      p.root.visible = false;
    }
    if (p.state === 'olhando') {
      // vira de frente para a banca
      const c = localToWorld(this.def, SPOTS[p.spot], 0);
      p.root.rotation.y = Math.atan2(c.x - pos.x, c.z - pos.z);
    }
    pos.y = heightAt(pos.x, pos.z);
    p.walkK = (p.walkK ?? 0) + ((moving ? 1 : 0) - (p.walkK ?? 0)) * Math.min(1, dt * 8);
    animateVillager(p, this.time, p.walkK);
  }
}
