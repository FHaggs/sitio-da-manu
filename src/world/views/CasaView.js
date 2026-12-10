// A casa da Manu, com varanda, chaminé, barril de chuva e janelas que acendem à noite.
import * as THREE from 'three';
import { ModuleView } from './ModuleView.js';
import { mat, uniqueMat } from '../materials.js';
import { Smoke, Flies } from './effects.js';

export class CasaView extends ModuleView {
  build() {
    const wall = mat('#f5ecd7');
    const wood = mat('#8a5a35');
    const woodLight = mat('#b8875a');
    const roof = mat('#c95f3e');
    const white = mat('#ffffff');
    const green = mat('#5a8f5e');
    this.glass = uniqueMat('#9fd3ee', { emissive: '#ffc960', emissiveIntensity: 0, roughness: 0.35 });

    // base, paredes e cantos
    this.box(6.4, 0.3, 5.0, mat('#b9aa94'), 0, 0.15, -0.6);
    this.box(6, 2.8, 4.6, wall, 0, 1.7, -0.6);
    this.box(6.08, 0.16, 4.68, mat('#a0775a'), 0, 0.42, -0.6);
    for (const x of [-3, 3]) for (const z of [1.7, -2.9]) this.box(0.2, 2.8, 0.2, wood, x, 1.7, z);

    // telhado (prisma triangular)
    const shape = new THREE.Shape();
    shape.moveTo(-3.65, 0);
    shape.lineTo(3.65, 0);
    shape.lineTo(0, 2.0);
    shape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 5.8, bevelEnabled: false });
    roofGeo.translate(0, 0, -2.9);
    this.add(new THREE.Mesh(roofGeo, roof), 0, 3.1, -0.6);
    this.box(0.25, 0.22, 5.9, mat('#a84b31'), 0, 5.08, -0.6); // cumeeira

    // porta
    this.box(1.22, 2.06, 0.06, white, 0, 1.33, 1.72);
    this.box(1.0, 1.9, 0.1, mat('#7a4b2a'), 0, 1.25, 1.75);
    this.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('#e0b040', { metalness: 0.5, roughness: 0.4 })), 0.34, 1.25, 1.84);

    // janelas da frente, com floreira
    for (const x of [-1.95, 1.95]) {
      this.box(1.15, 1.0, 0.1, white, x, 1.95, 1.73);
      this.box(0.92, 0.78, 0.12, this.glass, x, 1.95, 1.74);
      this.box(0.06, 0.78, 0.15, white, x, 1.95, 1.75);
      this.box(0.92, 0.06, 0.15, white, x, 1.95, 1.75);
      for (const s of [-1, 1]) this.box(0.34, 0.95, 0.06, green, x + s * 0.77, 1.95, 1.77);
      this.box(1.15, 0.22, 0.3, wood, x, 1.36, 1.87);
      const colors = ['#e8443a', '#ffd23f', '#ff7eb6', '#e8443a', '#ffffff'];
      colors.forEach((c, i) => {
        this.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), mat(c)), x - 0.42 + i * 0.21, 1.53, 1.87);
      });
    }
    // janelas laterais
    for (const s of [-1, 1]) {
      const fr = this.box(0.1, 1.0, 1.15, white, s * 3.02, 1.95, -0.6);
      const gl = this.box(0.12, 0.78, 0.92, this.glass, s * 3.03, 1.95, -0.6);
      fr.userData.side = gl.userData.side = s;
    }

    // varanda (deque de madeira) e toldinho sobre a porta
    this.box(6.6, 0.2, 2.2, woodLight, 0, 0.1, 2.8);
    for (let i = 0; i < 7; i++) this.box(0.03, 0.02, 2.2, wood, -3 + i, 0.205, 2.8);
    const awning = this.box(2.1, 0.12, 1.0, roof, 0, 2.62, 2.15);
    awning.rotation.x = 0.28;
    for (const x of [-0.9, 0.9]) {
      const bracket = this.box(0.08, 0.08, 0.75, wood, x, 2.32, 2.0);
      bracket.rotation.x = -0.75;
    }
    this.box(1.8, 0.12, 0.5, woodLight, 0, 0.06, 4.15);

    // banco da varanda
    this.box(1.5, 0.08, 0.45, woodLight, -2.0, 0.62, 2.35);
    this.box(1.5, 0.42, 0.06, woodLight, -2.0, 0.9, 2.12);
    for (const x of [-2.65, -1.35]) this.box(0.08, 0.42, 0.4, wood, x, 0.4, 2.35);

    // vasos ao lado da porta
    for (const x of [-0.95, 0.95]) {
      this.cyl(0.17, 0.13, 0.32, 8, mat('#c76b3c'), x, 0.36, 2.15);
      this.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), mat('#5aa845')), x, 0.66, 2.15);
    }

    // chaminé
    this.box(0.6, 1.8, 0.6, mat('#a5533a'), 1.9, 4.3, -1.6);
    this.box(0.75, 0.15, 0.75, mat('#6b4033'), 1.9, 5.25, -1.6);
    this.smoke = new Smoke(this.group, new THREE.Vector3(1.9, 5.5, -1.6), { color: '#f2f2f2', rate: 0.5, life: 3.2 });

    // lampião da varanda
    this.box(0.18, 0.26, 0.18, mat('#3b3b3b'), -0.95, 2.28, 1.84);
    this.bulb = this.dyn(this.add(
      new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), uniqueMat('#fff2c0', { emissive: '#ffcc66', emissiveIntensity: 0 })),
      -0.95,
      2.24,
      1.86,
    ));
    this.bulb.userData.noShadow = true;
    this.lamp = new THREE.PointLight('#ffc36b', 0, 11, 2);
    this.add(this.lamp, -0.95, 2.1, 2.4);

    // barril de água da chuva com calha (vida off-grid!)
    this.cyl(0.42, 0.42, 1.0, 12, mat('#4f7fb8'), 3.6, 0.5, 1.0);
    for (const y of [0.2, 0.8]) this.cyl(0.44, 0.44, 0.07, 12, mat('#3b5f8c'), 3.6, y, 1.0);
    this.box(0.12, 2.6, 0.12, mat('#9aa3a8'), 3.35, 1.95, 1.0);
    this.box(0.2, 0.12, 5.8, mat('#9aa3a8'), 3.55, 3.12, -0.6);

    this.flies = new Flies(this.group, new THREE.Vector3(2.6, 0.6, 2.6));

    // balde de restos (automação da feira): os restos vão sozinhos para as galinhas
    this.bucket = this.extra(() => {
      const x = -3.75;
      const z = 0.9;
      this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.38, 12), mat('#f0b429')), x, 0.19, z);
      this.cyl(0.25, 0.25, 0.03, 12, mat('#d99a1e'), x, 0.38, z);
      for (const [dx, dz, c] of [
        [-0.08, 0.02, '#6fae3f'],
        [0.07, -0.05, '#c98a3b'],
        [0.02, 0.09, '#8cc152'],
      ])
        this.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mat(c)), x + dx, 0.42, z + dz);
      const handle = this.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 4, 12, Math.PI), mat('#555046')), x, 0.4, z);
      handle.rotation.y = Math.PI / 2;
      this.box(0.05, 0.65, 0.05, mat('#8a5a35'), x - 0.32, 0.32, z);
      this.box(0.36, 0.22, 0.03, mat('#f4efe2'), x - 0.32, 0.62, z + 0.03); // plaquinha
    });

    // colisões
    this.addBox(0, -0.6, 6.7, 4.9);
    this.addCircle(3.6, 1.0, 0.5);
    this.addBox(-2.0, 2.35, 1.6, 0.5);
  }

  update(dt, ctx) {
    super.update(dt, ctx);
    const night = ctx.nightness ?? 0;
    // com o painel solar a casa acende lâmpadas de verdade; sem bateria, fica na vela
    const painel = ctx.sim?.modules?.get('painel');
    const solar = painel && !painel.isSite;
    const k = !solar ? 1 : painel.lit ? 1.45 : 0.35;
    this.glass.emissiveIntensity = night * 1.5 * k;
    this.bulb.material.emissiveIntensity = night * 3 * k;
    this.lamp.intensity = night * 9 * k;
    const m = ctx.module;
    this.bucket.visible = !!ctx.sim?.owned?.has('balde-restos');
    this.smoke.update(dt, !!m?.cooking && !m.cooking.gas); // o biogás queima limpo, sem fumaça
    this.flies.update(dt, !!m?.problem?.());
  }
}
