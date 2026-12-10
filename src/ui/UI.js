// Interface do jogo (HTML por cima do canvas 3D). Junta todas as partes da tela.
import { el, esc, controlsHTML, isTouch } from './dom.js';
import { Toasts } from './Toasts.js';
import { InventoryBar } from './InventoryBar.js';
import { ModulePanel } from './ModulePanel.js';
import { CyclesPanel } from './CyclesPanel.js';
import { ShopPanel } from './ShopPanel.js';
import { Diary } from './Diary.js';
import { WorldLabels } from './WorldLabels.js';
import { resIcon } from '../config/resources.js';
import { ETAPAS, ETAPA_INTRO } from '../config/missions.js';

export const VERSION = 'versão 0.7 · etapas 4, 5 e 6';

export class UI {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    const sim = game.sim;
    this.lastClock = '';
    this.healthSig = '';
    this.promptSig = '';
    this.panelTimer = 0;
    this.problemTimer = 0;
    this.problems = {};

    // balões ficam por baixo do resto da interface
    this.labels = new WorldLabels(root, game);

    // ---- canto superior esquerdo: nome, relógio e saúde do sítio
    this.tl = el('div', { class: 'hud-tl' });
    this.brand = el('div', {
      class: 'card brand',
      html: `<div class="brand-badge">🌻</div>
        <div>
          <div class="brand-title">Sítio da Manu</div>
          <div class="clock"><span class="clock-icon">☀️</span><span class="clock-day">Dia 1</span>·<span class="clock-time">06:30</span></div>
          <div class="weather"></div>
        </div>`,
    });
    this.weather = this.brand.querySelector('.weather');
    this.weatherSig = '';
    this.clockIcon = this.brand.querySelector('.clock-icon');
    this.clockDay = this.brand.querySelector('.clock-day');
    this.clockTime = this.brand.querySelector('.clock-time');
    this.healthBtn = el('button', { class: 'card health', 'aria-label': 'Saúde do Sítio: ver ciclos', onclick: () => this.cycles.toggle() });
    // cofrinho (aparece com a feira): abre as melhorias e automações
    this.coinBtn = el('button', { class: 'card coins-chip hidden', 'aria-label': 'Moedas: melhorias e automações', onclick: () => this.shop.toggle() });
    this.coinSig = '';
    this.tl.append(this.brand, this.healthBtn, this.coinBtn);

    // ---- coluna da direita: diário e painel do módulo
    this.tr = el('div', { class: 'hud-tr' });
    this.diary = new Diary(this.tr);
    this.panel = new ModulePanel(this.tr, game);

    // ---- embaixo: aviso de interação e carrinho
    this.bottom = el('div', { class: 'hud-bottom' });
    this.prompt = el('button', { class: 'prompt hidden', onclick: () => game.interact() });
    this.bottom.append(this.prompt);
    this.inventory = new InventoryBar(this.bottom);

    // ---- canto inferior direito: câmera, ciclos e ajuda
    this.helpCard = el('div', { class: 'card help hidden' });
    this.renderHelp();
    this.br = el('div', { class: 'hud-br' }, [
      el('button', { class: 'icon-btn', title: 'Girar câmera para a esquerda', 'aria-label': 'Girar câmera para a esquerda', text: '⟲', onclick: () => game.rig.rotateStep(-1) }),
      el('button', { class: 'icon-btn', title: 'Girar câmera para a direita', 'aria-label': 'Girar câmera para a direita', text: '⟳', onclick: () => game.rig.rotateStep(1) }),
      el('button', { class: 'icon-btn', title: 'Ciclos do sítio (M)', 'aria-label': 'Ciclos do sítio', text: '♻️', onclick: () => this.cycles.toggle() }),
      el('button', { class: 'icon-btn', title: 'Ajuda', 'aria-label': 'Ajuda e opções', text: '?', onclick: () => this.helpCard.classList.toggle('hidden') }),
    ]);

    this.hover = el('div', { class: 'hover-label hidden' });
    root.append(this.tl, this.tr, this.bottom, this.helpCard, this.br, this.hover);

    // o CSS do celular encaixa o diário em cima do carrinho e os avisos embaixo do relógio
    if (typeof ResizeObserver === 'function') {
      const measure = () => {
        root.style.setProperty('--top-h', `${Math.round(this.tl.getBoundingClientRect().bottom)}px`);
        root.style.setProperty('--bottom-h', `${Math.round(this.bottom.offsetHeight)}px`);
      };
      this.resizer = new ResizeObserver(measure);
      this.resizer.observe(this.tl);
      this.resizer.observe(this.bottom);
      window.addEventListener('resize', measure);
    }

    this.toasts = new Toasts(root);
    this.cycles = new CyclesPanel(root);
    this.shop = new ShopPanel(root, game);
    this.fade = el('div', { class: 'fade hidden', html: '<span>💤</span>' });
    root.append(this.fade);

    // ---- avisos de eventos do sítio
    sim.on('mission', (e) => {
      this.diary.flash();
      this.toast(e.mission.text, { title: 'Missão cumprida!', icon: '✅', tone: 'good' });
      if (!e.next) this.toast('Você completou o diário desta etapa. O sítio é seu!', { title: 'Diário completo!', icon: '🎉', tone: 'big', duration: 6000 });
      else if (e.next.etapa !== e.mission.etapa) this.announceEtapa(e.next.etapa);
    });
    sim.on('supply', (e) => {
      const m = sim.modules.get(e.module);
      if (m?.isSite && m.ready?.()) {
        this.toast('Todo o material chegou. Agora é só construir!', { title: `${m.def.icon} ${m.def.name}`, icon: '🔨', tone: 'good' });
      }
    });
    sim.on('built', (e) => {
      this.toast(e.def.build.done, { title: `${e.def.icon} ${e.def.name} pronto!`, icon: '🔨', tone: 'big', duration: 6500 });
    });
    sim.on('cycle', (e) => {
      this.toast(e.cycle.path, {
        title: `${e.cycle.name} ${e.first ? 'fechado pela primeira vez!' : 'fechado de novo!'}`,
        icon: '♻️',
        tone: 'big',
        duration: e.first ? 6000 : 4000,
      });
    });
    sim.on('cycleBroken', (e) => {
      this.toast('Uma ligação esfriou. Veja quais em Ciclos (♻️).', { title: `${e.cycle.name} parou`, icon: '⏸️', tone: 'warn' });
    });
    sim.on('link', (e) => {
      this.toast(e.link.text, { title: 'Nova ligação no sítio!', icon: resIcon(e.link.res), tone: 'good' });
    });
    sim.on('buy', (e) => {
      const u = e.upgrade;
      this.toast(u.desc, { title: `${u.icon} ${u.name}${u.kind === 'automacao' ? ': automação ligada!' : ': pronto!'}`, icon: '🪙', tone: 'good', duration: 5000 });
    });
    // entregas automáticas (bomba, canos, rampas…): um "+1" sobe em cima de quem recebeu
    this.autoPop = {};
    sim.on('auto', (e) => {
      const v = game.world.views.get(e.module);
      const now = performance.now();
      if (!v || now - (this.autoPop[e.module] ?? 0) < 1200) return;
      this.autoPop[e.module] = now;
      const p = v.interact.clone();
      p.y += 2.2;
      this.labels.popup(`+${e.amount} ${resIcon(e.res)}`, p, 'auto');
    });
    sim.on('season', (e) => {
      this.toast(e.season.text, { title: e.season.arrive, icon: e.season.icon, tone: e.season.dry ? 'warn' : 'good', duration: 6000 });
    });
    sim.on('rain', (e) => {
      if (!e.on || !sim.isBuilt('cisterna')) return;
      this.toast('A calha do telhado está enchendo a cisterna.', { title: 'Começou a chover!', icon: '🌧️', duration: 3500 });
    });
  }

  toast(text, opts) {
    this.toasts.show(text, opts);
  }

  /** Aviso grande de etapa nova do diário. */
  announceEtapa(etapa) {
    if (!ETAPA_INTRO[etapa]) return;
    this.toast(ETAPA_INTRO[etapa], { title: `Etapa ${etapa}: ${ETAPAS[etapa]}`, icon: '🚜', tone: 'big', duration: 9000 });
  }

  renderHelp() {
    this.helpCard.innerHTML = `
      <h3>Controles</h3>
      <div class="controls">${controlsHTML()}${
        isTouch()
          ? ''
          : `<div class="keys"><kbd>C</kbd><kbd>V</kbd></div><div>pegar tudo / entregar tudo</div>
        <div class="keys"><kbd>M</kbd></div><div>ciclos do sítio</div>`
      }
      </div>
      <p class="help-note">O jogo salva sozinho neste navegador.</p>
      <button class="btn secondary small" data-reset>Recomeçar o sítio do zero</button>
      <div class="version">${VERSION}</div>`;
    const btn = this.helpCard.querySelector('[data-reset]');
    let armed = false;
    btn.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        btn.textContent = 'Tem certeza? Clique de novo para apagar tudo';
        btn.classList.add('danger');
        setTimeout(() => {
          armed = false;
          btn.textContent = 'Recomeçar o sítio do zero';
          btn.classList.remove('danger');
        }, 4000);
        return;
      }
      this.game.resetGame();
    });
  }

  /** Tela inicial. Resolve com 'continuar' ou 'novo'. */
  showWelcome({ hasSave = false } = {}) {
    return new Promise((resolve) => {
      const done = (choice) => {
        overlay.remove();
        resolve(choice);
      };
      const actions = hasSave
        ? [
            el('button', { class: 'btn', text: 'Continuar', onclick: () => done('continuar') }),
            el('button', { class: 'btn secondary', text: 'Novo jogo', onclick: () => done('novo') }),
          ]
        : [el('button', { class: 'btn', text: 'Começar', onclick: () => done('novo') })];
      const overlay = el('div', { class: 'welcome' }, [
        el('div', { class: 'card welcome-card' }, [
          el('div', { class: 'welcome-sun', text: '🌻' }),
          el('h1', { text: 'Sítio da Manu' }),
          el('p', {
            text: 'Ajude a Manu a cuidar do sítio. Aqui nada vira lixo: o que sobra de um lugar alimenta o outro. Feche os ciclos e deixe o sítio com 100% de saúde!',
          }),
          el('div', { class: 'controls', html: controlsHTML() }),
          el('div', { class: 'welcome-actions' }, actions),
          el('div', { class: 'version', text: VERSION }),
        ]),
      ]);
      this.root.append(overlay);
      setTimeout(() => actions[0].focus(), 50);
    });
  }

  sleepFade() {
    this.fade.classList.remove('hidden', 'play');
    void this.fade.offsetWidth;
    this.fade.classList.add('play');
    setTimeout(() => this.fade.classList.add('hidden'), 1700);
  }

  setHover(text, x, y) {
    if (!text) {
      this.hover.classList.add('hidden');
      return;
    }
    this.hover.textContent = text;
    this.hover.style.transform = `translate(${x + 14}px, ${y + 12}px)`;
    this.hover.classList.remove('hidden');
  }

  /** Estação, tempo agora e a previsão de amanhã (embaixo do relógio). */
  updateWeather(sim) {
    const w = sim.weather;
    const s = w.season();
    const now = w.now();
    const amanha = w.forecast(sim.clock.day + 1);
    const sig = `${s.id}|${now?.text}|${amanha.text}`;
    if (sig === this.weatherSig) return;
    this.weatherSig = sig;
    this.weather.innerHTML = `<span title="${esc(s.text)}">${s.icon} ${esc(s.name)}</span>${
      now ? `<span>· ${now.icon} ${esc(now.text)}</span>` : ''
    }<span class="wx-next" title="previsão para amanhã">· amanhã ${amanha.icon}</span>`;
    this.weather.title = `${s.name} (dia ${w.seasonDay()} de 3): ${s.text}\nAmanhã: ${amanha.text}`;
  }

  update(dt) {
    const g = this.game;
    const sim = g.sim;
    const clock = sim.clock;

    const label = clock.label();
    if (label !== this.lastClock) {
      this.lastClock = label;
      this.clockTime.textContent = label;
      this.clockDay.textContent = `Dia ${clock.day}`;
      const h = clock.hours;
      this.clockIcon.textContent = clock.isNight ? '🌙' : h < 7 ? '🌅' : h > 17.5 ? '🌇' : '☀️';
      this.updateWeather(sim);
    }

    const health = Math.round(sim.health() * 100);
    // só contam os ciclos dos lugares já construídos
    const available = sim.availableCycles();
    const closed = available.filter((c) => sim.links.isClosed(c.id, sim.now)).length;
    const hs = `${health}|${closed}|${available.length}|${sim.stats.refeicoes}`;
    if (hs !== this.healthSig) {
      this.healthSig = hs;
      this.healthBtn.innerHTML = `
        <div class="health-top"><span>🌱 Saúde do Sítio</span><b>${health}%</b></div>
        <div class="health-bar"><i style="width:${health}%"></i></div>
        <div class="health-sub"><span>🍲 ${sim.stats.refeicoes}</span><span>♻️ ${closed}/${available.length} ciclos</span><u>ver ciclos</u></div>`;
      this.healthBtn.classList.toggle('full', health >= 100);
    }

    this.inventory.update(sim);
    this.diary.update(sim);

    const near = !g.paused && !this.panel.isOpen ? g.near : null;
    const ps = near ? near.id : '';
    if (ps !== this.promptSig) {
      this.promptSig = ps;
      if (near) this.prompt.innerHTML = `<kbd>E</kbd><span>${near.def.icon} ${esc(near.def.name)}</span>`;
      this.prompt.classList.toggle('hidden', !near);
    }

    this.panelTimer -= dt;
    if (this.panel.isOpen && this.panelTimer <= 0) {
      this.panelTimer = 0.2;
      this.panel.render();
    }
    this.cycles.update(dt, sim);
    this.shop.update(dt, sim);
    const showCoins = sim.isBuilt('feira') || sim.coins > 0 || sim.owned.size > 0;
    const cs = `${showCoins}|${sim.coins}`;
    if (cs !== this.coinSig) {
      this.coinSig = cs;
      this.coinBtn.classList.toggle('hidden', !showCoins);
      this.coinBtn.innerHTML = `<span class="coin-ico">🪙</span><b>${sim.coins}</b><u>melhorias</u>`;
    }
    this.labels.update(sim);

    // avisa quando um módulo começa a ter problema
    this.problemTimer -= dt;
    if (this.problemTimer <= 0 && !g.paused) {
      this.problemTimer = 0.5;
      for (const [id, m] of sim.modules) {
        const p = m.problem();
        if (p && !this.problems[id]) this.toast(p, { title: `${m.def.icon} ${m.def.name}`, icon: m.problemIcon?.() ?? '🪰', tone: 'warn', duration: 5000 });
        this.problems[id] = !!p;
      }
    }
  }
}
