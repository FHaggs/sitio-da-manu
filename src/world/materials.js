// Materiais e texturas feitas por código (sem arquivos externos).
import * as THREE from 'three';

const cache = new Map();

/** Material low-poly com cache: mesma cor = mesmo material. */
export function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, metalness: 0, ...opts });
    cache.set(key, m);
  }
  return m;
}

/** Material novo (sem cache), para quando vamos animar a cor/brilho. */
export function uniqueMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, metalness: 0, ...opts });
}

export function canvasTexture(w, h, draw, { repeat = [1, 1] } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  return tex;
}

let plaid = null;
/** Xadrez vermelho da camisa da Manu. */
export function plaidTexture() {
  if (plaid) return plaid;
  plaid = canvasTexture(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#cf3a30';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(70, 8, 12, 0.5)';
      g.fillRect(0, 44, w, 40);
      g.fillRect(44, 0, 40, h);
      g.fillStyle = 'rgba(255, 236, 200, 0.55)';
      g.fillRect(0, 106, w, 5);
      g.fillRect(106, 0, 5, h);
      g.fillStyle = 'rgba(30, 0, 0, 0.3)';
      g.fillRect(0, 18, w, 4);
      g.fillRect(18, 0, 4, h);
    },
    { repeat: [3, 2] },
  );
  return plaid;
}

let straw = null;
/** Palha trançada do chapéu. */
export function strawTexture() {
  if (straw) return straw;
  straw = canvasTexture(
    64,
    64,
    (g, w, h) => {
      g.fillStyle = '#ecc86e';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(176, 124, 42, 0.55)';
      g.lineWidth = 2;
      for (let i = -h; i < w + h; i += 8) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + h, h);
        g.stroke();
        g.beginPath();
        g.moveTo(i + h, 0);
        g.lineTo(i, h);
        g.stroke();
      }
    },
    { repeat: [5, 2] },
  );
  return straw;
}

/** Plaquinha de madeira com texto pintado. */
export function signTexture(lines, { w = 512, h = 192, bg = '#a8743f', fg = '#fff4dc', sizes = [64, 38] } = {}) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // tábuas
    const planks = 3;
    for (let i = 0; i < planks; i++) {
      g.fillStyle = i % 2 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
      g.fillRect(0, (i * h) / planks, w, h / planks);
      g.fillStyle = 'rgba(60,30,10,0.35)';
      g.fillRect(0, ((i + 1) * h) / planks - 2, w, 3);
    }
    g.strokeStyle = 'rgba(60,30,10,0.55)';
    g.lineWidth = 10;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(50,25,5,0.6)';
    g.shadowOffsetY = 3;
    const n = lines.length;
    lines.forEach((text, i) => {
      const size = sizes[Math.min(i, sizes.length - 1)];
      g.font = `600 ${size}px Fredoka, "Trebuchet MS", sans-serif`;
      const y = n === 1 ? h / 2 : h / 2 + (i - (n - 1) / 2) * (size * 1.15);
      g.fillText(text, w / 2, y, w - 40);
    });
  });
}

/** Adiciona cor por vértice a uma geometria (e a torna não indexada). */
export function colorize(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
