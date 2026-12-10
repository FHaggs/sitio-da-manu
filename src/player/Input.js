// Teclado, mouse e toque.
// - clique/toque rápido: "clique" (andar ou abrir módulo)
// - arrastar (botão esquerdo, direito ou dedo): girar a câmera
// - rodinha ou pinça: zoom
// No toque o dedo treme mais que o mouse: o "toque rápido" aceita mais movimento.
// E o "passar por cima" (nome do módulo embaixo do cursor) é só para o mouse.

const TAP_SLOP = { mouse: 6, pen: 8, touch: 14 };

const MOVE_KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.handlers = { click: null, rotate: null, zoom: null, hover: null };
    this.mouse = { x: 0, y: 0, inside: false };
    this.pointers = new Map();
    this.drag = null;
    this.pinch = null;
    this.enabled = true;

    window.addEventListener('keydown', (e) => {
      if (isTyping(e)) return;
      // Enter/Espaço num botão focado é do botão, não do jogo
      if (e.target?.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', (e) => this.onUp(e, true));
    // Safari do iPhone ignora o user-scalable=no: a pinça na interface aumentaria a página toda
    for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.handlers.zoom?.(Math.exp(e.deltaY * 0.0012));
      },
      { passive: false },
    );
  }

  on(name, fn) {
    this.handlers[name] = fn;
  }

  onDown(e) {
    this.canvas.focus({ preventScroll: true });
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) };
      this.drag = null;
      return;
    }
    const slop = TAP_SLOP[e.pointerType] ?? TAP_SLOP.mouse;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, moved: 0, button: e.button, slop };
  }

  onMove(e) {
    if (e.pointerType === 'touch') this.mouse.inside = false;
    else {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.inside = e.target === this.canvas;
    }
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist > 0 && this.pinch.dist > 0) this.handlers.zoom?.(this.pinch.dist / dist);
      this.pinch.dist = dist;
      return;
    }
    const d = this.drag;
    if (d && d.id === e.pointerId) {
      d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      if (d.moved > d.slop || d.button === 2) {
        this.handlers.rotate?.(e.clientX - d.lastX);
      }
      d.lastX = e.clientX;
    }
  }

  onUp(e, cancel = false) {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    const d = this.drag;
    if (d && d.id === e.pointerId) {
      if (!cancel && d.moved <= d.slop && d.button === 0) this.handlers.click?.(e.clientX, e.clientY);
      this.drag = null;
    }
  }

  /** Eixo de movimento: x = direita/esquerda, y = frente/trás. */
  moveAxis() {
    if (!this.enabled) return { x: 0, y: 0 };
    const k = (list) => list.some((c) => this.keys.has(c));
    return {
      x: (k(MOVE_KEYS.right) ? 1 : 0) - (k(MOVE_KEYS.left) ? 1 : 0),
      y: (k(MOVE_KEYS.up) ? 1 : 0) - (k(MOVE_KEYS.down) ? 1 : 0),
    };
  }

  /** Tecla apertada neste quadro? (consome o aperto) */
  consume(...codes) {
    for (const c of codes) {
      if (this.pressed.has(c)) {
        this.pressed.delete(c);
        return true;
      }
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
  }
}

function isTyping(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}
