// Avisos entre partes do jogo. on('*') recebe todos os eventos.

export class EventBus {
  constructor() {
    this.map = new Map();
  }

  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type).add(fn);
    return () => this.map.get(type)?.delete(fn);
  }

  emit(type, data = {}) {
    const event = { type, ...data };
    for (const fn of [...(this.map.get(type) ?? [])]) fn(event);
    for (const fn of [...(this.map.get('*') ?? [])]) fn(event);
  }
}
