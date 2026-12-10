// Clima do sítio: as estações do ano e a chuva.
// O tempo de cada dia sai de um sorteio com semente (mesma semente = mesmo clima),
// então a previsão é a mesma na tela, no save e nos testes.
import { DAY_SECONDS } from './GameClock.js';
import { hash01 } from '../utils/noise.js';
import { clamp, smoothstep } from '../utils/math.js';

export const SEASON_DAYS = 3; // cada estação dura 3 dias de jogo (um ano = 12 dias)

// Como no interior do Brasil: verão é o tempo das águas, inverno é a seca.
export const SEASONS = [
  { id: 'primavera', name: 'Primavera', icon: '🌸', rain: 0.45, arrive: 'Chegou a primavera!', text: 'As chuvas estão voltando e tudo floresce.' },
  { id: 'verao', name: 'Verão', icon: '🌞', rain: 0.7, arrive: 'Chegou o verão!', text: 'Tempo das águas: chove quase todo dia e a cisterna enche.' },
  { id: 'outono', name: 'Outono', icon: '🍁', rain: 0.3, arrive: 'Chegou o outono!', text: 'As chuvas vão ficando raras. Bom momento para guardar água.' },
  { id: 'inverno', name: 'Inverno', icon: '🌵', rain: 0.08, dry: true, arrive: 'Chegou o inverno, tempo da seca!', text: 'Época da seca: quase não chove. A água guardada na cisterna faz falta!' },
];

const KIND_TEXT = { sol: 'sol', nublado: 'nublado', chuva: 'chuva' };

/** Parte do dia de uma hora (para a previsão). */
function period(h) {
  if (h < 12) return 'de manhã';
  if (h < 18) return 'à tarde';
  return 'à noite';
}

export class Weather {
  constructor(clock, seed = 1) {
    this.clock = clock;
    this.seed = seed;
    this.cache = new Map();
  }

  // ---------------------------------------------------------------- estações
  seasonIndex(day = this.clock.day) {
    return Math.floor((day - 1) / SEASON_DAYS) % SEASONS.length;
  }

  season(day = this.clock.day) {
    return SEASONS[this.seasonIndex(day)];
  }

  /** Dia dentro da estação: 1, 2 ou 3. */
  seasonDay(day = this.clock.day) {
    return ((day - 1) % SEASON_DAYS) + 1;
  }

  get dry() {
    return !!this.season().dry;
  }

  // ---------------------------------------------------------------- tempo do dia
  /** Como vai ser o dia: { kind: 'sol' | 'nublado' | 'chuva', start, end } (horas). */
  day(day) {
    let w = this.cache.get(day);
    if (w) return w;
    const r = (k) => hash01(day * 7 + k, this.seed * 13 + 5);
    const s = this.season(day);
    if (day === 1) w = { kind: 'sol' }; // o primeiro dia é sempre de sol
    else if (day === 2 || r(1) < s.rain) {
      // chuva de algumas horas, quase sempre de tarde (como as chuvas de verão)
      const start = day === 2 ? 14 : 9 + r(2) * 8.5;
      const len = day === 2 ? 2.5 : 2 + r(3) * 3;
      w = { kind: 'chuva', start, end: Math.min(23, start + len), strength: day === 2 ? 0.85 : 0.65 + r(5) * 0.35 };
    } else if (r(4) < 0.3) w = { kind: 'nublado' };
    else w = { kind: 'sol' };
    if (this.cache.size > 64) this.cache.clear();
    this.cache.set(day, w);
    return w;
  }

  at(t) {
    return { day: Math.floor(t / DAY_SECONDS) + 1, h: ((t % DAY_SECONDS) / DAY_SECONDS) * 24 };
  }

  /** Força da chuva agora (0 a 1), com começo e fim suaves. */
  rainAt(t = this.clock.t) {
    const { day, h } = this.at(t);
    const w = this.day(day);
    if (w.kind !== 'chuva' || h < w.start || h > w.end) return 0;
    return smoothstep(w.start, w.start + 0.4, h) * (1 - smoothstep(w.end - 0.4, w.end, h)) * w.strength;
  }

  get raining() {
    return this.rainAt() > 0.25;
  }

  /** Nuvens no céu: 0 = limpo, 1 = fechado de chuva. */
  cloudAt(t = this.clock.t) {
    const { day, h } = this.at(t);
    const w = this.day(day);
    if (w.kind === 'nublado') return 0.6;
    if (w.kind === 'chuva') {
      // as nuvens chegam 1,5 h antes da chuva e vão embora 1,5 h depois
      const k = smoothstep(w.start - 1.5, w.start, h) * (1 - smoothstep(w.end, w.end + 1.5, h));
      return Math.max(0.1, k);
    }
    return 0.1;
  }

  /** Quanto sol chega nas placas agora: 0 à noite, 1 ao meio-dia de céu limpo. */
  sunAt(t = this.clock.t) {
    const { h } = this.at(t);
    const light = clamp(Math.sin(((h - 6) / 12) * Math.PI), 0, 1);
    return light * (1 - 0.8 * this.cloudAt(t));
  }

  // ---------------------------------------------------------------- textos
  /** Tempo agora, para a tela: { icon, text }. */
  now() {
    const t = this.clock.t;
    if (this.rainAt(t) > 0.05) return { icon: '🌧️', text: 'chovendo' };
    const c = this.cloudAt(t);
    if (c > 0.5) return { icon: '☁️', text: 'nublado' };
    if (c > 0.3) return { icon: '⛅', text: 'nuvens chegando' };
    return null;
  }

  /** Previsão de um dia: { icon, text }. */
  forecast(day) {
    const w = this.day(day);
    if (w.kind === 'chuva') return { icon: '🌧️', text: `chuva ${period(w.start)}` };
    if (w.kind === 'nublado') return { icon: '☁️', text: KIND_TEXT.nublado };
    return { icon: '☀️', text: KIND_TEXT.sol };
  }

  serialize() {
    return { seed: this.seed };
  }

  load(d) {
    if (typeof d?.seed === 'number') {
      this.seed = d.seed;
      this.cache.clear();
    }
  }
}
