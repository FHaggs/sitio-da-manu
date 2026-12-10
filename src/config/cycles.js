// Ligações entre módulos: "o que sobra de um alimenta o outro".
// Uma ligação fica ativa quando a Manu faz a entrega e esfria depois de LINK_WINDOW.
// A Saúde do Sítio é a porcentagem de ligações ativas entre os lugares já construídos.
//
// from: de onde o recurso costuma vir (pode ser uma lista). Só serve para mostrar
// e para saber se a ligação já existe: a entrega conta pelo recurso e pelo destino.
// auto: a ligação acontece sozinha (chuva, cano de gás, fios do painel), enquanto o
// sistema estiver funcionando. route: como mostrar a ligação na janela dos ciclos.
// how: o que a Manu faz para a ligação automática acontecer (quando depende dela).

export const LINK_WINDOW = 360; // segundos de jogo (um dia e meio)

export const LINKS = [
  { id: 'verdura-cozinha', res: 'verdura', from: 'horta', to: 'casa', text: 'Verduras da horta viram comida' },
  { id: 'ovo-cozinha', res: 'ovo', from: 'galinheiro', to: 'casa', text: 'Ovos das galinhas viram comida' },
  { id: 'restos-galinheiro', res: 'restos', from: 'casa', to: 'galinheiro', text: 'Restos alimentam as galinhas' },
  { id: 'restos-composteira', res: 'restos', from: 'casa', to: 'composteira', text: 'Restos verdes viram composto' },
  { id: 'folhas-composteira', res: 'folhas', from: 'bosque', to: 'composteira', text: 'Folhas secas equilibram o composto' },
  { id: 'esterco-composteira', res: 'esterco', from: 'galinheiro', to: 'composteira', text: 'Esterco acelera o composto' },
  { id: 'esterco-lemna', res: 'esterco', from: 'galinheiro', to: 'lemna', text: 'Esterco aduba a água da Lemna' },
  { id: 'lemna-galinheiro', res: 'lemna', from: 'lemna', to: 'galinheiro', text: 'Lemna é proteína para as galinhas' },
  { id: 'composto-horta', res: 'composto', from: 'composteira', to: 'horta', text: 'Composto aduba a horta' },

  // etapa 3 · ciclo animal
  { id: 'capim-vaca', res: 'capim', from: 'milharal', to: 'vaca', text: 'Capim alimenta a Mimosa' },
  { id: 'leite-cozinha', res: 'leite', from: 'vaca', to: 'casa', text: 'Leite da Mimosa vira comida' },
  { id: 'esterco-milharal', res: 'esterco', from: ['vaca', 'galinheiro'], to: 'milharal', text: 'Esterco aduba o milho e o capim' },
  { id: 'esterco-minhocario', res: 'esterco', from: ['vaca', 'galinheiro'], to: 'minhocario', text: 'Esterco alimenta as minhocas' },
  { id: 'restos-minhocario', res: 'restos', from: 'casa', to: 'minhocario', text: 'Restos da cozinha alimentam as minhocas' },
  { id: 'humus-horta', res: 'humus', from: 'minhocario', to: 'horta', text: 'Húmus de minhoca aduba a horta' },
  { id: 'minhoca-galinheiro', res: 'minhoca', from: 'minhocario', to: 'galinheiro', text: 'Minhocas são proteína para as galinhas' },
  { id: 'milho-galinheiro', res: 'milho', from: 'milharal', to: 'galinheiro', text: 'Milho enche a barriga das galinhas' },
  { id: 'palha-composteira', res: 'palha', from: 'milharal', to: 'composteira', text: 'Palha seca equilibra o composto' },

  // etapa 4 · off-grid
  { id: 'chuva-cisterna', res: 'agua', from: 'cisterna', to: 'cisterna', auto: true, route: '🌧️ 💧 → 🏺', text: 'A chuva do telhado fica guardada na cisterna' },
  { id: 'agua-horta', res: 'agua', from: 'cisterna', to: 'horta', text: 'Água da cisterna molha a horta' },
  { id: 'agua-biodigestor', res: 'agua', from: 'cisterna', to: 'biodigestor', text: 'Água dilui o esterco no biodigestor' },
  { id: 'esterco-biodigestor', res: 'esterco', from: ['vaca', 'galinheiro'], to: 'biodigestor', text: 'Esterco fermenta e vira biogás' },
  { id: 'biogas-cozinha', res: 'biogas', from: 'biodigestor', to: 'casa', auto: true, text: 'Biogás acende o fogão da cozinha' },
  { id: 'biofert-horta', res: 'biofertilizante', from: 'biodigestor', to: 'horta', text: 'Biofertilizante aduba a horta' },
  { id: 'biofert-milharal', res: 'biofertilizante', from: 'biodigestor', to: 'milharal', text: 'Biofertilizante aduba a roça' },
  { id: 'energia-cisterna', res: 'energia', from: 'painel', to: 'cisterna', auto: true, text: 'O sol liga a bomba d’água da cisterna' },
  { id: 'energia-casa', res: 'energia', from: 'painel', to: 'casa', auto: true, text: 'O sol guardado na bateria acende a casa à noite' },

  // etapa 5 · pomar e abelhas
  { id: 'frutas-cozinha', res: 'fruta', from: 'pomar', to: 'casa', text: 'Frutas do pomar viram comida' },
  { id: 'mel-cozinha', res: 'mel', from: 'colmeias', to: 'casa', text: 'O mel das abelhas adoça a cozinha' },
  { id: 'composto-pomar', res: 'composto', from: 'composteira', to: 'pomar', text: 'Composto aduba as árvores do pomar' },
  { id: 'galhos-composteira', res: 'galhos', from: 'pomar', to: 'composteira', text: 'Galhos da poda são material seco do composto' },
  {
    id: 'galinhas-pomar',
    res: 'esterco',
    from: 'galinheiro',
    to: 'pomar',
    auto: true,
    route: '🐔 🐛 → 🍊',
    how: 'chame as galinhas no painel do pomar',
    text: 'As galinhas comem as lagartas e adubam o chão do pomar',
  },
  { id: 'flores-abelhas', res: 'nectar', from: 'pomar', to: 'colmeias', auto: true, text: 'As flores do pomar dão néctar para as abelhas' },
  { id: 'abelhas-pomar', res: 'polinizacao', from: 'colmeias', to: 'pomar', auto: true, text: 'As abelhas polinizam as flores, que viram frutas' },
];

export const LINK_BY_ID = Object.fromEntries(LINKS.map((l) => [l.id, l]));

/** De onde vem o recurso da ligação (sempre uma lista). */
export const linkSources = (link) => [].concat(link.from);

export const CYCLES = [
  {
    id: 'terra',
    name: 'Ciclo da Terra',
    path: 'Horta → Cozinha → Composteira → Horta',
    links: ['verdura-cozinha', 'restos-composteira', 'folhas-composteira', 'composto-horta'],
  },
  {
    id: 'lemna',
    name: 'Ciclo da Lemna',
    path: 'Galinhas → Esterco → Lemna → Galinhas',
    links: ['esterco-lemna', 'lemna-galinheiro'],
  },
  {
    id: 'galinhas',
    name: 'Ciclo das Galinhas',
    path: 'Cozinha → Galinhas → Composteira → Horta → Cozinha',
    links: ['restos-galinheiro', 'ovo-cozinha', 'esterco-composteira', 'composto-horta', 'verdura-cozinha'],
  },

  // etapa 3
  {
    id: 'capim',
    name: 'Ciclo do Capim',
    path: 'Capineira → Mimosa → Esterco → Capineira',
    links: ['capim-vaca', 'esterco-milharal'],
  },
  {
    id: 'humus',
    name: 'Ciclo do Húmus',
    path: 'Cozinha → Minhocas → Horta → Cozinha',
    links: ['restos-minhocario', 'humus-horta', 'verdura-cozinha'],
  },
  {
    id: 'mimosa',
    name: 'Ciclo da Mimosa',
    path: 'Capineira → Mimosa → Cozinha → Minhocas → Galinhas → Capineira',
    links: ['capim-vaca', 'leite-cozinha', 'restos-minhocario', 'minhoca-galinheiro', 'esterco-milharal'],
  },

  // etapa 4
  {
    id: 'agua',
    name: 'Ciclo da Água',
    path: 'Chuva → Cisterna → Horta → Nuvens → Chuva',
    links: ['chuva-cisterna', 'agua-horta'],
  },
  {
    id: 'biogas',
    name: 'Ciclo do Biogás',
    path: 'Cozinha → Galinhas → Biodigestor → Cozinha',
    links: ['restos-galinheiro', 'esterco-biodigestor', 'biogas-cozinha'],
  },
  {
    id: 'biofert',
    name: 'Ciclo do Biofertilizante',
    path: 'Capineira → Mimosa → Biodigestor → Capineira',
    links: ['capim-vaca', 'esterco-biodigestor', 'biofert-milharal'],
  },

  // etapa 5
  {
    id: 'pomar',
    name: 'Ciclo do Pomar',
    path: 'Pomar → Cozinha → Composteira → Pomar',
    links: ['frutas-cozinha', 'restos-composteira', 'composto-pomar'],
  },
  {
    id: 'abelhas',
    name: 'Ciclo das Abelhas',
    path: 'Flores → Abelhas → Frutas e flores novas',
    links: ['flores-abelhas', 'abelhas-pomar'],
  },
  {
    id: 'agrofloresta',
    name: 'Ciclo da Agrofloresta',
    path: 'Poda → Composteira → Pomar ← Galinhas',
    links: ['galhos-composteira', 'composto-pomar', 'galinhas-pomar'],
  },
];
