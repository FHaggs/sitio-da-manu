// Vista de um módulo que a Manu constrói: primeiro o terreno demarcado (com placa
// "construa aqui!"), depois a construção de verdade, que brota do chão numa nuvem de poeira.
// As subclasses montam a construção em buildStructure() e animam em updateStructure().
import * as THREE from 'three';
import { ModuleView } from './ModuleView.js';
import { buildSite } from './site.js';
import { DustBurst } from './effects.js';
import { mergeColoredMeshes } from '../merge.js';

/** Sobe passando um pouquinho do ponto e volta (efeito "boing"). */
function easeOutBack(t) {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

export class BuildableView extends ModuleView {
  build() {
    this.site = new THREE.Group();
    this.site.name = `${this.def.id}:terreno`;
    this.structure = new THREE.Group();
    this.structure.name = `${this.def.id}:construcao`;
    this.group.add(this.site, this.structure);

    this.target = this.site;
    buildSite(this, 'construa aqui!');

    this.target = this.structure;
    const before = this.colliders.length;
    this.buildStructure();
    mergeColoredMeshes(this.structure); // as peças paradas viram poucas malhas
    this.structureColliders = this.colliders.slice(before);
    this.target = this.group;

    const [w, d] = this.def.footprint;
    this.burst = new DustBurst(this.group, w, d);
    this.built = null; // ainda não sabe (save carregado ou jogo novo)
    this.grow = 0; // animação da construção brotando
  }

  /** Cada construção monta seus objetos aqui (dentro de this.structure). */
  buildStructure() {}

  /** Animação da construção, só depois de pronta. */
  updateStructure(_dt, _ctx) {}

  update(dt, ctx) {
    super.update(dt, ctx);
    const m = ctx.module;
    const built = !!m && !m.isSite;
    if (built !== this.built) {
      if (this.built === false && built) {
        this.grow = 1; // acabou de construir agora: brota do chão
        this.burst.play();
      }
      this.built = built;
      this.site.visible = !built;
      this.structure.visible = built;
      for (const c of this.structureColliders) c.off = !built;
    }
    if (this.grow > 0) {
      this.grow = Math.max(0, this.grow - dt / 0.8);
      const t = 1 - this.grow;
      const s = Math.max(0.02, easeOutBack(t));
      this.structure.scale.set(0.85 + 0.15 * t, s, 0.85 + 0.15 * t);
    }
    this.burst.update(dt);
    if (built) this.updateStructure(dt, ctx);
  }
}
