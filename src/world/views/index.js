// Qual vista 3D usar para cada tipo de módulo.
import { CasaView } from './CasaView.js';
import { HortaView } from './HortaView.js';
import { GalinheiroView } from './GalinheiroView.js';
import { ComposteiraView } from './ComposteiraView.js';
import { LemnaView } from './LemnaView.js';
import { BosqueView } from './BosqueView.js';
import { MinhocarioView } from './MinhocarioView.js';
import { VacaView } from './VacaView.js';
import { MilharalView } from './MilharalView.js';
import { CisternaView } from './CisternaView.js';
import { PainelView } from './PainelView.js';
import { BiodigestorView } from './BiodigestorView.js';
import { PomarView } from './PomarView.js';
import { ColmeiaView } from './ColmeiaView.js';
import { FeiraView } from './FeiraView.js';
import { PlaceholderView } from './PlaceholderView.js';

const VIEWS = {
  casa: CasaView,
  horta: HortaView,
  galinheiro: GalinheiroView,
  composteira: ComposteiraView,
  lemna: LemnaView,
  bosque: BosqueView,
  minhocario: MinhocarioView,
  vaca: VacaView,
  milharal: MilharalView,
  cisterna: CisternaView,
  painel: PainelView,
  biodigestor: BiodigestorView,
  pomar: PomarView,
  colmeias: ColmeiaView,
  feira: FeiraView,
  futuro: PlaceholderView,
};

export function createView(def) {
  const View = VIEWS[def.kind] ?? PlaceholderView;
  return new View(def);
}
