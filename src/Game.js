// O jogo: junta simulação, mundo 3D, Manu, câmera, entrada e interface.
import * as THREE from 'three';
import { World } from './world/World.js';
import { Player } from './player/Player.js';
import { CameraRig } from './player/CameraRig.js';
import { Input } from './player/Input.js';
import { Simulation } from './sim/Simulation.js';
import { loadSave, writeSave, clearSave } from './sim/save.js';
import { resIcon } from './config/resources.js';
import { UI } from './ui/UI.js';

const NEAR_DIST = 2.5; // distância para mexer num módulo
const FAR_DIST = 3.8; // se afastar mais que isso fecha o painel

export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 1000);

    this.sim = new Simulation();
    this.world = new World(this.scene);
    this.player = new Player(this.world);
    this.scene.add(this.player.object);
    this.rig = new CameraRig(this.camera);
    this.rig.snap(this.player.position);

    this.input = new Input(canvas);
    this.input.on('click', (x, y) => this.handleClick(x, y));
    this.input.on('rotate', (dx) => this.rig.rotate(-dx * 0.008));
    this.input.on('zoom', (f) => this.rig.zoom(f));
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.focus = new THREE.Vector3();
    this.focusShift = 0;
    this.focusBack = 0; // no celular em pé: a câmera olha um pouco antes da Manu

    this.near = null; // vista do módulo mais próximo da Manu
    this.openId = null; // módulo com painel aberto
    this.paused = true;
    this.time = 0;
    this.last = performance.now();
    this.saveTimer = 12;
    this.hoverTimer = 0;
    this.lastMouse = '';

    this.ui = new UI(uiRoot, this);

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.saveNow();
    });
    window.addEventListener('beforeunload', () => this.saveNow());
    this.resize();
  }

  start() {
    const save = loadSave();
    this.ui.showWelcome({ hasSave: !!save }).then((choice) => {
      if (choice === 'continuar' && save) this.loadGame(save);
      else {
        clearSave();
        this.sim.weather.load({ seed: 1 + Math.floor(Math.random() * 1e6) }); // cada sítio novo tem seu próprio clima
      }
      this.paused = false;
      this.canvas.focus();
      // quem terminou a etapa 2 numa versão antiga cai direto no começo da etapa 3
      const e = this.sim.missions.etapaInfo();
      if (e.first && e.etapa >= 3) setTimeout(() => this.ui.announceEtapa(e.etapa), 600);
    });
    requestAnimationFrame(this.frame);
  }

  frame = (now) => {
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.frame);
  };

  update(dt) {
    this.time += dt;
    if (!this.paused) this.sim.update(dt);

    // movimento pelo teclado (relativo à câmera)
    let move = null;
    const axis = this.paused ? { x: 0, y: 0 } : this.input.moveAxis();
    if (axis.x || axis.y) {
      const f = this.rig.forward();
      const r = this.rig.right();
      const mx = f.x * axis.y + r.x * axis.x;
      const mz = f.z * axis.y + r.z * axis.x;
      const len = Math.hypot(mx, mz);
      move = { x: mx / len, z: mz / len };
    }
    this.player.update(dt, move, this.time);
    this.player.setCarrying(this.sim.inventory.total > 0);
    // com o painel aberto, a câmera desliza um pouco para a Manu não ficar atrás dele:
    // no computador o painel fica à direita; no celular em pé ele sobe de baixo
    const narrow = window.innerWidth <= 760;
    const portrait = narrow && window.innerHeight > window.innerWidth;
    const shift = this.openId && !narrow ? 3.4 : 0;
    const back = this.openId && portrait ? this.rig.distance * 0.36 : 0;
    const k = Math.min(1, dt * 4);
    this.focusShift += (shift - this.focusShift) * k;
    this.focusBack += (back - this.focusBack) * k;
    const r = this.rig.right();
    const f = this.rig.forward();
    this.focus.set(
      this.player.position.x + r.x * this.focusShift - f.x * this.focusBack,
      this.player.position.y,
      this.player.position.z + r.z * this.focusShift - f.z * this.focusBack,
    );
    this.rig.update(dt, this.focus);

    this.updateNear();
    if (!this.paused) this.handleKeys();

    this.world.update(dt, {
      time: this.time,
      hours: this.sim.clock.hours,
      focus: this.player.position,
      camera: this.camera,
      sim: this.sim,
    });
    if (this.pushOut) {
      // construção nova acabou de brotar: se a Manu estava dentro da área, ela sai para a beirada
      this.pushOut = false;
      this.world.resolveCollision(this.player.position, this.player.radius);
    }
    this.updateHover(dt);
    this.ui.update(dt);
    this.input.endFrame();

    if (!this.paused) {
      this.saveTimer -= dt;
      if (this.saveTimer <= 0) {
        this.saveTimer = 12;
        this.saveNow();
      }
    }
  }

  // ---------------------------------------------------------------- interação
  distTo(view) {
    return Math.hypot(this.player.position.x - view.interact.x, this.player.position.z - view.interact.z);
  }

  updateNear() {
    let best = null;
    let bestD = NEAR_DIST;
    for (const v of this.world.views.values()) {
      const d = this.distTo(v);
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    this.near = best;
    const open = this.openId ? this.world.views.get(this.openId) : null;
    if (open && this.distTo(open) > FAR_DIST) this.closePanel();
    this.world.showRing(open ?? best);
  }

  handleKeys() {
    const inp = this.input;
    if (inp.consume('KeyE', 'Space')) this.interact();
    if (inp.consume('Escape')) {
      if (this.ui.shop.isOpen) this.ui.shop.close();
      else if (this.ui.cycles.isOpen) this.ui.cycles.close();
      else if (this.openId) this.closePanel();
      else this.ui.helpCard.classList.add('hidden');
    }
    if (inp.consume('KeyM')) this.ui.cycles.toggle();
    if (this.openId) {
      if (inp.consume('KeyC')) this.collect(this.openId, null);
      if (inp.consume('KeyV')) this.deposit(this.openId, null);
    }
  }

  /** E / Espaço: abre ou fecha o painel do módulo mais perto. */
  interact() {
    if (this.openId && (!this.near || this.near.id === this.openId)) {
      this.closePanel();
      return;
    }
    if (this.near) this.openPanel(this.near.id);
  }

  openPanel(id) {
    const v = this.world.views.get(id);
    this.openId = id;
    this.player.face(v.group.position.x, v.group.position.z);
    this.ui.cycles.close();
    this.ui.shop.close();
    this.ui.panel.open(id);
    this.ui.diary.el.classList.add('under-panel');
  }

  closePanel() {
    this.openId = null;
    this.ui.panel.close();
    this.ui.diary.el.classList.remove('under-panel');
  }

  /** Anda até um módulo e abre o painel dele ao chegar. */
  goToModule(id) {
    const v = this.world.views.get(id);
    if (!v) return;
    if (this.distTo(v) < NEAR_DIST) {
      this.openPanel(id);
      return;
    }
    this.player.goTo(v.interact.x, v.interact.z, () => this.openPanel(id), 0.35);
    this.world.showMarker(v.interact);
  }

  collect(id, res) {
    const r = this.sim.collect(id, res);
    const got = Object.entries(r.gained);
    if (got.length) this.popupAtPlayer(got.map(([k, n]) => `+${n} ${resIcon(k)}`).join('  '));
    if (r.blocked) this.ui.toast('Entregue alguma coisa antes de pegar mais.', { title: 'Carrinho cheio!', icon: '🧺', tone: 'warn' });
    else if (!got.length) this.ui.toast('Nada para pegar aqui agora.', { icon: '🤷', duration: 1800 });
    this.ui.panel.render();
  }

  deposit(id, res) {
    const r = this.sim.deposit(id, res);
    const given = Object.entries(r.given);
    if (given.length) {
      this.popupAtPlayer(given.map(([k, n]) => `−${n} ${resIcon(k)}`).join('  '), 'give');
    } else {
      const m = this.sim.modules.get(id);
      const want = res ? [res] : m.inputKeys();
      const has = want.some((k) => this.sim.inventory.count(k) > 0);
      this.ui.toast(has ? 'Aqui já está cheio por enquanto.' : `Você não tem ${want.map(resIcon).join(' ')} no carrinho.`, { icon: has ? '📦' : '🧺', duration: 2200 });
    }
    this.ui.panel.render();
  }

  moduleAction(id, actionId) {
    if (actionId === 'dormir') this.ui.sleepFade();
    const r = this.sim.action(id, actionId);
    if (r?.shop) {
      this.ui.shop.open();
      return;
    }
    if (r?.built) this.pushOut = true;
    if (r?.toast) this.ui.toast(r.toast, { icon: r.icon ?? (actionId === 'dormir' ? '🌅' : actionId === 'construir' ? '🔨' : '✨'), tone: 'good' });
    if (actionId === 'dormir') {
      this.closePanel();
      this.saveNow();
    }
    this.ui.panel.render();
  }

  /** Compra uma melhoria ou automação com as moedas do cofrinho. */
  buy(id) {
    const r = this.sim.buy(id);
    if (!r.ok) {
      const why = r.reason === 'moedas' ? `Faltam ${r.falta} 🪙. Venda mais coisas na feira!` : 'Ainda não dá para comprar isso.';
      this.ui.toast(why, { icon: '🪙', tone: 'warn', duration: 2500 });
      return;
    }
    this.popupAtPlayer(`−${r.upgrade.cost} 🪙`, 'give');
    this.ui.panel.render();
    this.saveNow();
  }

  popupAtPlayer(text, tone = 'gain') {
    const p = this.player.position.clone();
    p.y += 2.2;
    this.ui.labels.popup(text, p, tone);
  }

  // ---------------------------------------------------------------- mouse
  pick(x, y) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hitModule = this.raycaster.intersectObjects(this.world.hitboxes, false)[0];
    const hitGround = this.raycaster.intersectObject(this.world.terrain.mesh, false)[0];
    return { module: hitModule?.object.userData.moduleId ?? null, point: hitGround?.point ?? null };
  }

  handleClick(x, y) {
    if (this.paused) return;
    const { module, point } = this.pick(x, y);
    if (module) {
      this.goToModule(module);
    } else if (point) {
      this.player.goTo(point.x, point.z);
      this.world.showMarker(point);
    }
  }

  updateHover(dt) {
    this.hoverTimer -= dt;
    const mouse = this.input.mouse;
    const key = `${mouse.x}|${mouse.y}|${mouse.inside}`;
    if (this.hoverTimer > 0 || key === this.lastMouse) return;
    this.hoverTimer = 0.08;
    this.lastMouse = key;
    if (!mouse.inside || this.paused || this.input.drag) {
      this.canvas.style.cursor = '';
      this.ui.setHover(null);
      return;
    }
    const { module } = this.pick(mouse.x, mouse.y);
    this.canvas.style.cursor = module ? 'pointer' : '';
    const def = module ? this.world.views.get(module).def : null;
    this.ui.setHover(def ? `${def.icon} ${def.name}` : null, mouse.x, mouse.y);
  }

  // ---------------------------------------------------------------- salvar
  saveNow() {
    if (this.paused) return;
    writeSave({
      sim: this.sim.serialize(),
      player: { x: this.player.position.x, z: this.player.position.z, heading: this.player.heading },
      camera: { yaw: this.rig.targetYaw, distance: this.rig.targetDistance },
    });
  }

  loadGame(save) {
    if (!this.sim.load(save.sim)) return;
    if (save.player) {
      this.player.position.x = save.player.x;
      this.player.position.z = save.player.z;
      this.player.heading = save.player.heading ?? 0;
    }
    if (save.camera) {
      this.rig.targetYaw = save.camera.yaw;
      this.rig.targetDistance = save.camera.distance;
    }
    this.rig.snap(this.player.position);
  }

  resetGame() {
    this.paused = true;
    clearSave();
    window.location.reload();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 50 : 38;
    this.camera.updateProjectionMatrix();
  }
}
