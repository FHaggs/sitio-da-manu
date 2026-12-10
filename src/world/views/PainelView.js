// Painel solar: quatro placas inclinadas para o sol numa estrutura de alumínio e o
// armário da bateria com uma barrinha de luzes mostrando a carga. A poeira deixa as
// placas amareladas; quando a Manu limpa, sobem brilhinhos.
import * as THREE from 'three';
import { BuildableView } from './BuildableView.js';
import { mat, uniqueMat, canvasTexture } from '../materials.js';
import { Sparkles } from './effects.js';

const TILT = 0.45; // inclinação das placas (viradas para o sol, lado +z)
const PANEL = { w: 1.35, l: 1.9 };
const XS = [-2.25, -0.75, 0.75, 2.25];
const ROW = { z: -0.3, low: 0.55 };
const BATTERY = { x: 2.55, z: 1.2 };
const CELLS = 5;

let cellTex = null;
function solarCells() {
  if (cellTex) return cellTex;
  cellTex = canvasTexture(128, 192, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#2b4f86');
    grad.addColorStop(1, '#16305c');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(190, 214, 240, 0.55)';
    g.lineWidth = 2;
    for (let x = 0; x <= w; x += w / 4) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y <= h; y += h / 6) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.fillStyle = 'rgba(255, 255, 255, 0.08)';
    g.fillRect(0, 0, w * 0.45, h);
  });
  cellTex.wrapS = cellTex.wrapT = THREE.ClampToEdgeWrapping;
  cellTex.repeat.set(1, 1);
  return cellTex;
}

const CLEAN = new THREE.Color('#ffffff');
const DUSTY = new THREE.Color('#d8bf8a');

export class PainelView extends BuildableView {
  buildStructure() {
    const alu = mat('#c7cdd1', { metalness: 0.5, roughness: 0.45 });
    const sin = Math.sin(TILT);
    const cos = Math.cos(TILT);
    const yc = ROW.low + (PANEL.l / 2) * sin;
    const zFront = ROW.z + (PANEL.l / 2) * cos;
    const zBack = ROW.z - (PANEL.l / 2) * cos;
    const yBack = ROW.low + PANEL.l * sin;

    // estrutura: vigas na frente e atrás, pés baixos na frente e altos atrás
    this.box(6.2, 0.07, 0.07, alu, 0, ROW.low - 0.06, zFront - 0.05);
    this.box(6.2, 0.07, 0.07, alu, 0, yBack - 0.06, zBack + 0.05);
    for (const x of [-2.95, -1.0, 1.0, 2.95]) {
      this.box(0.08, ROW.low, 0.08, alu, x, ROW.low / 2, zFront - 0.05);
      this.box(0.08, yBack, 0.08, alu, x, yBack / 2, zBack + 0.05);
      const brace = this.box(0.05, 0.05, Math.hypot(zFront - zBack, yBack - ROW.low), alu, x, (ROW.low + yBack) / 2 - 0.3, ROW.z);
      brace.rotation.x = TILT;
    }
    for (const x of [-2.95, -1.0, 1.0, 2.95]) {
      for (const z of [zFront - 0.05, zBack + 0.05]) this.box(0.2, 0.06, 0.2, mat('#a9a39a'), x, 0.03, z);
    }

    // as placas (uma material só, para a poeira pintar todas de uma vez)
    this.cellMat = new THREE.MeshStandardMaterial({ map: solarCells(), roughness: 0.3, metalness: 0.25, color: '#ffffff', emissive: '#a88a55', emissiveIntensity: 0 });
    this.panels = [];
    for (const x of XS) {
      const g = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(PANEL.w, 0.05, PANEL.l), alu);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w - 0.08, PANEL.l - 0.08), this.cellMat);
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.027;
      face.userData.noShadow = true;
      g.add(frame, face);
      g.rotation.x = TILT;
      this.add(g, x, yc, ROW.z);
      this.panels.push(g);
    }

    // armário da bateria com a barrinha de carga
    const bx = BATTERY.x;
    const bz = BATTERY.z;
    this.box(0.8, 1.0, 0.5, mat('#e3e6e8'), bx, 0.55, bz);
    this.box(0.86, 0.06, 0.56, mat('#b9c1c6'), bx, 1.08, bz);
    this.box(0.7, 0.88, 0.02, mat('#d0d5d8'), bx, 0.55, bz + 0.255);
    this.box(0.16, 0.24, 0.025, mat('#2f3b45'), bx, 0.6, bz + 0.265);
    this.box(0.1, 0.1, 0.03, mat('#f2c230'), bx - 0.22, 0.88, bz + 0.27); // plaquinha de raio
    this.box(0.86, 0.06, 0.56, mat('#9aa3a8'), bx, 0.03, bz);
    this.cells = [];
    for (let i = 0; i < CELLS; i++) {
      const m = uniqueMat('#2a2f33', { emissive: '#000000', emissiveIntensity: 1 });
      const c = this.dyn(this.box(0.1, 0.035, 0.02, m, bx, 0.52 + i * 0.05, bz + 0.282));
      c.userData.noShadow = true;
      this.cells.push(m);
    }
    // cabos: das placas até a bateria e da bateria para a casa (enterrado)
    this.box(0.05, 0.05, 1.1, mat('#1f1f1f'), 2.95, 0.05, 0.55);
    this.box(0.4, 0.05, 0.05, mat('#1f1f1f'), 2.75, 0.05, 1.12);
    this.box(0.4, 0.05, 0.05, mat('#1f1f1f'), 3.05, 0.05, 1.2);

    // bateria extra (melhoria da feira), do lado da primeira
    this.extraBattery = this.extra(() => {
      const x = bx - 0.95;
      this.box(0.8, 1.0, 0.5, mat('#dfe3e5'), x, 0.55, bz);
      this.box(0.86, 0.06, 0.56, mat('#b9c1c6'), x, 1.08, bz);
      this.box(0.7, 0.88, 0.02, mat('#d0d5d8'), x, 0.55, bz + 0.255);
      this.box(0.1, 0.1, 0.03, mat('#f2c230'), x - 0.22, 0.88, bz + 0.27);
      this.box(0.86, 0.06, 0.56, mat('#9aa3a8'), x, 0.03, bz);
      this.box(0.4, 0.05, 0.05, mat('#1f1f1f'), x + 0.45, 0.05, bz - 0.1);
    });
    this.batteryCollider = this.colliders.length;
    this.addBox(bx - 0.95, bz, 0.9, 0.6);

    this.sparkles = new Sparkles(this.structure, { color: '#e8f6ff', count: 18 });
    this.lastDust = 0;

    this.addBox(0, ROW.z, 6.3, zFront - zBack + 0.3);
    this.addBox(bx, bz, 0.9, 0.6);
  }

  updateStructure(dt, ctx) {
    const m = ctx.module;
    this.sparkles.update(dt);
    if (!m || m.sujeira === undefined) return;
    const extra = !!ctx.sim?.owned?.has('bateria-maior');
    this.extraBattery.visible = extra;
    this.colliders[this.batteryCollider].off = !extra;
    if (m.sujeira < this.lastDust - 0.15) this.sparkles.play(0, 1.2, ROW.z, 5.5, 1.6); // a Manu limpou
    this.lastDust = m.sujeira;
    // poeira: as placas ficam foscas e amareladas (o brilho "de pó" vem do emissive)
    const dust = Math.min(1, m.sujeira);
    this.cellMat.color.copy(CLEAN).lerp(DUSTY, dust * 0.9);
    this.cellMat.emissiveIntensity = dust * 0.55;
    this.cellMat.roughness = 0.3 + dust * 0.6;

    const lit = Math.ceil((m.energy / m.cap) * CELLS - 0.05);
    const tone = lit <= 1 ? '#ff4a3a' : lit <= 2 ? '#ffc23a' : '#46e05a';
    this.cells.forEach((c, i) => {
      const on = i < lit;
      c.emissive.set(on ? tone : '#000000');
      c.emissiveIntensity = on ? 1.6 : 0;
      c.color.set(on ? tone : '#2a2f33');
    });
  }
}
