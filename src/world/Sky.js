// Céu com ciclo de dia e noite: cores, sol, lua, estrelas, nuvens e luzes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, clamp } from '../utils/math.js';

// Quadros-chave do dia: a cada hora, as cores e intensidades se misturam.
const RAW_KEYS = [
  { h: 0, top: '#0b1233', bottom: '#1f2b55', light: '#9db4ff', li: 0.65, hs: '#5b6fb3', hg: '#1f2738', hi: 0.55, cloud: '#3b4675', stars: 1 },
  { h: 4.7, top: '#0e1638', bottom: '#26305c', light: '#9db4ff', li: 0.6, hs: '#5b6fb3', hg: '#1f2738', hi: 0.55, cloud: '#3b4675', stars: 1 },
  { h: 5.6, top: '#2c3c7a', bottom: '#d98d6c', light: '#ffb27a', li: 0.2, hs: '#8f93c4', hg: '#4b4138', hi: 0.55, cloud: '#e6a896', stars: 0.35 },
  { h: 6.6, top: '#5e94d6', bottom: '#f6c294', light: '#ffc58c', li: 1.7, hs: '#bfd8f0', hg: '#6d6a3c', hi: 0.95, cloud: '#ffe2cc', stars: 0 },
  { h: 8.6, top: '#3d8fe2', bottom: '#cfe7fb', light: '#fff3df', li: 2.9, hs: '#d2e8ff', hg: '#7d8b4b', hi: 1.3, cloud: '#ffffff', stars: 0 },
  { h: 16, top: '#3d8fe2', bottom: '#d3eafb', light: '#fff3df', li: 2.9, hs: '#d2e8ff', hg: '#7d8b4b', hi: 1.3, cloud: '#ffffff', stars: 0 },
  { h: 17.6, top: '#4c76c4', bottom: '#f5b585', light: '#ffb072', li: 1.9, hs: '#c9c6e0', hg: '#7a6a42', hi: 1.05, cloud: '#ffd9c0', stars: 0 },
  { h: 18.4, top: '#3a4890', bottom: '#ea8c68', light: '#ff8a5a', li: 0.25, hs: '#9a8fc0', hg: '#4d3d36', hi: 0.75, cloud: '#e59a8a', stars: 0.2 },
  { h: 19.6, top: '#121a45', bottom: '#2f3768', light: '#9db4ff', li: 0.65, hs: '#5b6fb3', hg: '#1f2738', hi: 0.55, cloud: '#3b4675', stars: 0.9 },
  { h: 24, top: '#0b1233', bottom: '#1f2b55', light: '#9db4ff', li: 0.65, hs: '#5b6fb3', hg: '#1f2738', hi: 0.55, cloud: '#3b4675', stars: 1 },
];
const COLOR_KEYS = ['top', 'bottom', 'light', 'hs', 'hg', 'cloud'];
const KEYS = RAW_KEYS.map((k) => {
  const o = { ...k };
  for (const c of COLOR_KEYS) o[c] = new THREE.Color(k[c]);
  return o;
});

const SUN_UP = 5.6;
const SUN_DOWN = 18.4;

const _grey = new THREE.Color();
/** Puxa uma cor para o cinza (céu fechado), escurecendo um pouco. */
function overcast(c, t, dark) {
  if (t <= 0) return;
  const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  _grey.setRGB(l * dark * 0.95, l * dark * 0.99, l * dark * 1.05);
  c.lerp(_grey, t);
}

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const skyFrag = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 bottomColor;
  uniform vec3 glowColor;
  uniform vec3 glowDir;
  uniform float glowStrength;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 col = mix(bottomColor, topColor, pow(h, 0.55));
    float s = max(dot(d, glowDir), 0.0);
    col += glowColor * (pow(s, 10.0) * 0.28 + pow(s, 220.0) * 0.6) * glowStrength;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.nightness = 0;
    this.sunDir = new THREE.Vector3();
    this.lightDir = new THREE.Vector3();

    // cúpula do céu (acompanha a câmera)
    this.uniforms = {
      topColor: { value: new THREE.Color() },
      bottomColor: { value: new THREE.Color() },
      glowColor: { value: new THREE.Color() },
      glowDir: { value: new THREE.Vector3(0, 1, 0) },
      glowStrength: { value: 1 },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(450, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    scene.fog = new THREE.Fog(0xcfe7fb, 75, 230);

    // luzes
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x777744, 1.2);
    scene.add(this.hemi);

    this.light = new THREE.DirectionalLight(0xffffff, 2.8);
    this.light.castShadow = true;
    const sc = this.light.shadow.camera;
    sc.left = -34;
    sc.right = 34;
    sc.top = 34;
    sc.bottom = -34;
    sc.near = 1;
    sc.far = 220;
    this.light.shadow.mapSize.set(2048, 2048);
    this.light.shadow.bias = -0.0004;
    this.light.shadow.normalBias = 0.035;
    scene.add(this.light);
    scene.add(this.light.target);

    // sol e lua
    this.sun = new THREE.Mesh(
      new THREE.SphereGeometry(14, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }),
    );
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(9, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xe8ecff, fog: false }),
    );
    scene.add(this.sun, this.moon);

    // estrelas
    const rng = mulberry32(7);
    const starPos = [];
    for (let i = 0; i < 900; i++) {
      const u = rng() * Math.PI * 2;
      const v = 0.08 + rng() * 0.92;
      const r = 420;
      const y = v;
      const rr = Math.sqrt(1 - y * y);
      starPos.push(Math.cos(u) * rr * r, y * r, Math.sin(u) * rr * r);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      sg,
      new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }),
    );
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    // nuvens fofinhas
    this.cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, fog: false, emissive: 0x222222 });
    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      const parts = [];
      const n = 3 + Math.floor(rng() * 4);
      for (let j = 0; j < n; j++) {
        const r = 2.2 + rng() * 2.6;
        const g = new THREE.IcosahedronGeometry(r, 0);
        g.translate((j - n / 2) * 3 + rng() * 1.5, rng() * 1.5, rng() * 2.5);
        parts.push(g);
      }
      const geo = mergeGeometries(parts);
      geo.scale(1, 0.6, 1);
      const cloud = new THREE.Mesh(geo, this.cloudMat);
      const ang = rng() * Math.PI * 2;
      const dist = 40 + rng() * 110;
      cloud.position.set(Math.cos(ang) * dist, 34 + rng() * 16, Math.sin(ang) * dist);
      cloud.userData.speed = 0.8 + rng() * 1.2;
      scene.add(cloud);
      this.clouds.push(cloud);
    }

    this._k = {
      top: new THREE.Color(),
      bottom: new THREE.Color(),
      light: new THREE.Color(),
      hs: new THREE.Color(),
      hg: new THREE.Color(),
      cloud: new THREE.Color(),
    };
  }

  sample(hours) {
    let i = 0;
    while (i < KEYS.length - 2 && hours >= KEYS[i + 1].h) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = clamp((hours - a.h) / (b.h - a.h), 0, 1);
    const k = this._k;
    for (const c of COLOR_KEYS) k[c].copy(a[c]).lerp(b[c], t);
    k.li = a.li + (b.li - a.li) * t;
    k.hi = a.hi + (b.hi - a.hi) * t;
    k.stars = a.stars + (b.stars - a.stars) * t;
    return k;
  }

  /** `wx` = { rain, cloud } do clima (0 a 1); sem ele o céu fica limpo. */
  update(dt, hours, focus, camera, wx = null) {
    const k = this.sample(hours);
    this.nightness = k.stars;
    // céu fechado: tudo fica mais cinza, a luz do sol enfraquece e a neblina chega perto
    const oc = wx ? clamp((wx.cloud - 0.1) / 0.9, 0, 1) : 0;
    const rain = wx?.rain ?? 0;
    this.overcast = oc;
    overcast(k.top, oc * 0.85, 0.7);
    overcast(k.bottom, oc * 0.8, 0.82);
    overcast(k.cloud, oc, 0.6);
    overcast(k.light, oc * 0.5, 0.9);
    overcast(k.hs, oc * 0.45, 0.9);

    this.uniforms.topColor.value.copy(k.top);
    this.uniforms.bottomColor.value.copy(k.bottom);
    this.scene.fog.color.copy(k.bottom);
    this.scene.fog.near = 75 - 38 * rain;
    this.scene.fog.far = 230 - 105 * rain;

    // posição do sol (de dia) ou da lua (à noite)
    const isSun = hours >= SUN_UP && hours <= SUN_DOWN;
    let a;
    if (isSun) a = ((hours - SUN_UP) / (SUN_DOWN - SUN_UP)) * Math.PI;
    else a = (((hours - SUN_DOWN + 24) % 24) / (24 - (SUN_DOWN - SUN_UP))) * Math.PI;
    // nasce a leste (+x), se põe a oeste (-x), um pouco ao sul (+z)
    this.sunDir.set(Math.cos(a), Math.sin(a), 0.45).normalize();
    this.lightDir.set(Math.cos(a), 0.18 + Math.sin(a) * 0.9, 0.5).normalize();

    this.light.position.copy(focus).addScaledVector(this.lightDir, 100);
    this.light.target.position.copy(focus);
    this.light.color.copy(k.light);
    this.light.intensity = k.li * (1 - 0.62 * oc);

    this.hemi.color.copy(k.hs);
    this.hemi.groundColor.copy(k.hg);
    this.hemi.intensity = k.hi * (1 - 0.12 * oc);

    this.dome.position.copy(camera.position);
    this.stars.position.copy(camera.position);
    this.stars.material.opacity = k.stars * (1 - oc);
    this.stars.visible = k.stars * (1 - oc) > 0.01;

    const body = isSun ? this.sun : this.moon;
    const other = isSun ? this.moon : this.sun;
    body.visible = this.sunDir.y > -0.05 && oc < 0.6;
    other.visible = false;
    body.position.copy(camera.position).addScaledVector(this.sunDir, 380);
    this.uniforms.glowDir.value.copy(this.sunDir);
    this.uniforms.glowColor.value.copy(isSun ? k.light : k.hs);
    this.uniforms.glowStrength.value = (isSun ? 1 : 0.35) * (1 - oc);

    this.cloudMat.color.copy(k.cloud);
    const grow = 1 + 0.9 * oc; // nuvens de chuva: maiores e mais carregadas
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt * (1 + oc);
      if (c.position.x > 170) c.position.x = -170;
      c.scale.set(grow, 1 + 0.5 * oc, grow);
    }
  }
}
