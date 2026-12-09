// Terreno demarcado com estacas e barbante, para os módulos das próximas etapas.
import { ModuleView } from './ModuleView.js';
import { buildSite } from './site.js';

export class PlaceholderView extends ModuleView {
  build() {
    buildSite(this, this.def.future ? `em breve · etapa ${this.def.future}` : 'em breve');
  }
}
