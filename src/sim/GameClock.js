// Relógio do sítio. Guarda o tempo em "segundos de jogo".
// Um dia tem 240 s de jogo. De dia, 1 s real = 1 s de jogo;
// à noite o tempo corre mais rápido para a espera não ficar chata.

export const DAY_SECONDS = 240;
export const NIGHT_SPEEDUP = 2.2;
export const NIGHT_START = 19; // 19:00
export const NIGHT_END = 5.5; // 05:30

export class GameClock {
  constructor(t = DAY_SECONDS * (6.5 / 24)) {
    this.t = t;
  }

  advance(dt) {
    this.t += dt;
  }

  /** Dia atual, começando em 1. */
  get day() {
    return Math.floor(this.t / DAY_SECONDS) + 1;
  }

  /** Hora do dia, de 0 a 24 (com fração). */
  get hours() {
    return ((this.t % DAY_SECONDS) / DAY_SECONDS) * 24;
  }

  get isNight() {
    const h = this.hours;
    return h >= NIGHT_START || h < NIGHT_END;
  }

  /** Multiplicador tempo real → tempo de jogo. */
  get speed() {
    return this.isNight ? NIGHT_SPEEDUP : 1;
  }

  /** Segundos de jogo até a próxima vez que o relógio marcar `hour`. */
  secondsUntil(hour) {
    let dh = hour - this.hours;
    if (dh <= 0) dh += 24;
    return (dh / 24) * DAY_SECONDS;
  }

  label() {
    const h = this.hours;
    const hh = Math.floor(h);
    const mm = Math.floor(((h - hh) * 60) / 10) * 10;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
}
