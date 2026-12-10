// Medidas gerais do mapa. Unidades em metros; x = leste, z = sul.

export const WORLD = {
  size: 160, // lado do terreno
  segments: 118, // resolução do terreno low-poly
  fence: 32, // raio da cerca do sítio
  walkRadius: 30.4, // até onde a Manu pode andar
  hillsStart: 36, // onde começam os morros
};

export const PLAYER_START = { x: 1.6, z: -8.2 };

/** Converte um ponto local de um módulo (lx, lz) para coordenadas do mundo. */
export function localToWorld(def, lx, lz) {
  const r = def.rotation ?? 0;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return {
    x: def.position[0] + lx * c + lz * s,
    z: def.position[1] - lx * s + lz * c,
  };
}

/** Ponto (no mundo) onde a Manu fica para mexer no módulo. */
export function interactPoint(def) {
  return localToWorld(def, def.interact[0], def.interact[1]);
}

/** Linha da frente da casa: módulos atrás dela ganham uma trilha que contorna a varanda. */
const HOUSE_FRONT = -10.2;

/**
 * Trilhas de terra: uma trilha principal da casa até a porteira e
 * um galho saindo dela até a frente de cada módulo.
 */
export function buildPathSegments(modules) {
  const segs = [[{ x: 0, z: -10.6 }, { x: 0, z: 34 }]];
  for (const def of modules) {
    if (def.id === 'casa') continue;
    const p = interactPoint(def);
    if (Math.abs(p.x) < 0.5) continue;
    if (p.z < HOUSE_FRONT - 0.2) {
      // atrás da linha da casa: desce até a frente da varanda e depois vai para a trilha principal
      const corner = { x: p.x, z: HOUSE_FRONT };
      segs.push([p, corner], [corner, { x: 0, z: HOUSE_FRONT }]);
    } else {
      segs.push([p, { x: 0, z: p.z }]);
    }
  }
  return segs;
}
