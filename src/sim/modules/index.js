import { Cozinha } from './Cozinha.js';
import { Horta } from './Horta.js';
import { Galinheiro } from './Galinheiro.js';
import { Composteira } from './Composteira.js';
import { Lemna } from './Lemna.js';
import { Bosque, Futuro } from './Bosque.js';
import { Minhocario } from './Minhocario.js';
import { Vaca } from './Vaca.js';
import { Milharal } from './Milharal.js';
import { Cisterna } from './Cisterna.js';
import { Painel } from './Painel.js';
import { Biodigestor } from './Biodigestor.js';
import { Pomar } from './Pomar.js';
import { Colmeias } from './Colmeias.js';
import { Feira } from './Feira.js';
import { ConstructionSite } from './ConstructionSite.js';

const KINDS = {
  casa: Cozinha,
  horta: Horta,
  galinheiro: Galinheiro,
  composteira: Composteira,
  lemna: Lemna,
  bosque: Bosque,
  minhocario: Minhocario,
  vaca: Vaca,
  milharal: Milharal,
  cisterna: Cisterna,
  painel: Painel,
  biodigestor: Biodigestor,
  pomar: Pomar,
  colmeias: Colmeias,
  feira: Feira,
  futuro: Futuro,
};

/** Cria o módulo. Os que precisam ser construídos começam como terreno demarcado. */
export function createModule(def, { built = false } = {}) {
  if (def.build && !built) return new ConstructionSite(def);
  const Kind = KINDS[def.kind] ?? Futuro;
  return new Kind(def);
}

export { ConstructionSite };
