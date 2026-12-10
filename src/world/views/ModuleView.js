// Base de toda "vista" 3D de um módulo: posição, colisões, área de clique.
import * as THREE from 'three';
import { localToWorld, interactPoint } from '../../config/world.js';
import { heightAt } from '../Terrain.js';
import { Flies } from './effects.js';
import { mergeStaticMeshes, mergeColoredMeshes } from '../merge.js';

const hitMat = new THREE.MeshBasicMaterial({ visible: false });

export class ModuleView {
  constructor(def) {
    this.def = def;
    this.id = def.id;
    this.group = new THREE.Group();
    this.group.name = def.id;
    const [x, z] = def.position;
    this.baseY = heightAt(x, z);
    this.group.position.set(x, this.baseY, z);
    this.group.rotation.y = def.rotation ?? 0;
    this.colliders = [];
    this.time = 0;
    this.target = this.group; // onde add()/box()/cyl() colocam as peças

    this.build();

    this.group.traverse((o) => {
      if (o.isMesh && !o.userData.noShadow) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    mergeStaticMeshes(this.group);

    // caixa invisível usada para clicar no módulo
    const [w, d] = def.footprint;
    const hh = def.hitHeight ?? 3;
    this.hitbox = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), hitMat);
    this.hitbox.position.y = hh / 2;
    this.hitbox.userData.moduleId = def.id;
    this.group.add(this.hitbox);

    const ip = interactPoint(def);
    this.interact = new THREE.Vector3(ip.x, heightAt(ip.x, ip.z), ip.z);
    this.bubbleAnchor = new THREE.Vector3(x, this.baseY + (def.bubbleHeight ?? 3), z);
    this.group.updateMatrixWorld(true);
  }

  /** Cada módulo monta seus objetos aqui. */
  build() {}

  /** Chamado todo quadro. ctx traz hora, noite, simulação etc. */
  update(dt, ctx) {
    this.time += dt;
  }

  add(object, x = 0, y = 0, z = 0) {
    object.position.set(x, y, z);
    this.target.add(object);
    return object;
  }

  box(w, h, d, material, x, y, z) {
    return this.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material), x, y, z);
  }

  cyl(rt, rb, h, seg, material, x, y, z) {
    return this.add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material), x, y, z);
  }

  /** Cano (cilindro) de um ponto `a` até um ponto `b` (THREE.Vector3, coordenadas de `parent`). */
  pipe(a, b, r, material, parent = this.target) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 8), material);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(m);
    return m;
  }

  /** Colisor retangular em coordenadas locais (rotação em múltiplos de 90°). */
  addBox(lx, lz, w, d) {
    const swap = Math.abs(Math.sin(this.def.rotation ?? 0)) > 0.5;
    const c = localToWorld(this.def, lx, lz);
    const W = swap ? d : w;
    const D = swap ? w : d;
    this.colliders.push({ type: 'box', minX: c.x - W / 2, maxX: c.x + W / 2, minZ: c.z - D / 2, maxZ: c.z + D / 2 });
  }

  addCircle(lx, lz, r) {
    const c = localToWorld(this.def, lx, lz);
    this.colliders.push({ type: 'circle', x: c.x, z: c.z, r });
  }

  /**
   * Grupo de peças que só aparece depois de uma compra da feira (melhoria ou automação).
   * As peças montadas dentro de `build` vão para o grupo, que começa escondido.
   */
  extra(build) {
    const g = this.dyn(new THREE.Group());
    this.target.add(g);
    const prev = this.target;
    this.target = g;
    build();
    this.target = prev;
    mergeColoredMeshes(g);
    g.visible = false;
    return g;
  }

  /** Marca um objeto que muda durante o jogo (não pode ser mesclado). */
  dyn(o) {
    o.userData.dynamic = true;
    return o;
  }

  makeFlies(lx, ly, lz) {
    return new Flies(this.target, new THREE.Vector3(lx, ly, lz));
  }
}
