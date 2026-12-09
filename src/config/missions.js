// Diário da Manu: missões em sequência que ensinam os ciclos do sítio.
//
// Tipos de missão:
//   when:  { on, module, res, action }  → acontece um evento (count vezes)
//   all:   [cond, cond]                 → todos os eventos acontecem (em qualquer ordem)
//   check: (sim) => boolean             → um estado do sítio fica verdadeiro
//   stat + target                       → um contador chega no alvo
// build: id do módulo que a missão manda construir (o terreno ganha um balão 🔨).

export const ETAPAS = {
  2: 'Primeiro ciclo',
  3: 'Ciclo animal',
};

/** Aviso que aparece quando o diário entra numa etapa nova. */
export const ETAPA_INTRO = {
  3: 'O sítio vai ganhar roça e bichos: prepare o milharal, monte o minhocário e construa o curral da Mimosa. Cada terreno demarcado mostra o material que a obra precisa.',
};

const ETAPA_2 = [
  {
    id: 'colher',
    text: 'Colha as verduras da horta',
    hint: 'Ande até a horta e aperte E (ou clique nela).',
    when: { on: 'collect', module: 'horta', res: 'verdura' },
  },
  {
    id: 'cozinha',
    text: 'Leve as verduras para a cozinha',
    hint: 'A cozinha fica na casa. Entregue pela porta da frente.',
    when: { on: 'deposit', module: 'casa', res: 'verdura' },
  },
  {
    id: 'ovos',
    text: 'Pegue os ovos no galinheiro',
    when: { on: 'collect', module: 'galinheiro', res: 'ovo' },
  },
  {
    id: 'ovos-cozinha',
    text: 'Leve os ovos para a cozinha',
    hint: 'Verdura + ovo = fritada. A cozinha cozinha sozinha.',
    when: { on: 'deposit', module: 'casa', res: 'ovo' },
  },
  {
    id: 'restos',
    text: 'Pegue os restos que sobraram na cozinha',
    hint: 'Cascas e talos não são lixo!',
    when: { on: 'collect', module: 'casa', res: 'restos' },
  },
  {
    id: 'galinhas',
    text: 'Dê restos para as galinhas',
    when: { on: 'deposit', module: 'galinheiro', res: 'restos' },
  },
  {
    id: 'folhas',
    text: 'Junte folhas secas no bosque',
    when: { on: 'collect', module: 'bosque', res: 'folhas' },
  },
  {
    id: 'compostar',
    text: 'Coloque verde e seco na composteira',
    hint: 'Verde = restos ou esterco. Seco = folhas. Meio a meio.',
    all: [
      { on: 'deposit', module: 'composteira', res: ['restos', 'esterco'] },
      { on: 'deposit', module: 'composteira', res: ['folhas', 'palha'] },
    ],
  },
  {
    id: 'esterco',
    text: 'Coloque esterco no aquário de Lemna',
    hint: 'O esterco das galinhas vira adubo para a água.',
    when: { on: 'deposit', module: 'lemna', res: 'esterco' },
  },
  {
    id: 'lemna',
    text: 'Colha Lemna e dê para as galinhas',
    hint: 'Lemna é proteína: com ela as galinhas botam mais ovos.',
    when: { on: 'deposit', module: 'galinheiro', res: 'lemna' },
  },
  {
    id: 'revirar',
    text: 'Revire o monte da composteira',
    hint: 'Ar dentro do monte faz o composto sair 2x mais rápido.',
    when: { on: 'action', module: 'composteira', action: 'revirar' },
  },
  {
    id: 'adubar',
    text: 'Adube a horta com composto',
    hint: 'Canteiro adubado rende 3 verduras em vez de 1.',
    when: { on: 'deposit', module: 'horta', res: 'composto' },
  },
  {
    id: 'ciclo-terra',
    text: 'Feche o Ciclo da Terra',
    hint: 'Horta → Cozinha → Composteira → Horta',
    check: (sim) => sim.links.isClosed('terra', sim.now),
  },
  {
    id: 'ciclo-lemna',
    text: 'Feche o Ciclo da Lemna',
    hint: 'Galinhas → Esterco → Lemna → Galinhas',
    check: (sim) => sim.links.isClosed('lemna', sim.now),
  },
  {
    id: 'refeicoes',
    text: 'Sirva 15 refeições para a família',
    stat: 'refeicoes',
    target: 15,
  },
  {
    id: 'ciclo-galinhas',
    text: 'Feche o Ciclo das Galinhas',
    hint: 'Cozinha → Galinhas → Composteira → Horta → Cozinha',
    check: (sim) => sim.links.isClosed('galinhas', sim.now),
  },
  {
    id: 'saude',
    text: 'Deixe a Saúde do Sítio em 100%',
    hint: 'Todas as ligações ativas ao mesmo tempo.',
    check: (sim) => sim.health() >= 0.999,
  },
];

const ETAPA_3 = [
  {
    id: 'roca',
    text: 'Prepare o milharal e a capineira',
    hint: 'É o terreno grande depois da horta. Entregue 4 🟫 composto e 4 🍂 folhas e clique em Construir.',
    build: 'milharal',
    check: (sim) => sim.isBuilt('milharal'),
  },
  {
    id: 'cortar-capim',
    text: 'Corte capim na capineira',
    hint: 'O capim rebrota sozinho depois de cortado.',
    when: { on: 'collect', module: 'milharal', res: 'capim' },
  },
  {
    id: 'milho-galinhas',
    text: 'Colha milho e dê para as galinhas',
    hint: 'Depois da colheita o pé de milho seco vira palha 🌾.',
    when: { on: 'deposit', module: 'galinheiro', res: 'milho' },
  },
  {
    id: 'curral',
    text: 'Construa o curral e traga a Mimosa',
    hint: 'O terreno fica depois do galinheiro. Precisa de 6 🌱 capim e 4 🌾 palha.',
    build: 'vaca',
    check: (sim) => sim.isBuilt('vaca'),
  },
  {
    id: 'ordenhar',
    text: 'Tire o leite da Mimosa',
    hint: 'Vaca de barriga cheia dá leite o dia todo.',
    when: { on: 'collect', module: 'vaca', res: 'leite' },
  },
  {
    id: 'leite-cozinha',
    text: 'Leve o leite para a cozinha',
    hint: 'Leite vira queijo minas e panqueca de couve.',
    when: { on: 'deposit', module: 'casa', res: 'leite' },
  },
  {
    id: 'capim-mimosa',
    text: 'Encha o cocho da Mimosa com capim',
    when: { on: 'deposit', module: 'vaca', res: 'capim' },
  },
  {
    id: 'adubar-capineira',
    text: 'Adube a capineira com esterco da Mimosa',
    hint: 'Com esterco o capim rebrota 2x mais rápido e o milho dá o dobro.',
    when: { on: 'deposit', module: 'milharal', res: 'esterco' },
  },
  {
    id: 'minhocario',
    text: 'Monte o minhocário',
    hint: 'Fica entre a horta e a trilha. Precisa de 4 🍂 folhas (a cama) e 4 🍃 restos (a primeira comida).',
    build: 'minhocario',
    check: (sim) => sim.isBuilt('minhocario'),
  },
  {
    id: 'esterco-minhocas',
    text: 'Dê esterco para as minhocas',
    hint: 'Pouquinho por vez: comida demais azeda a caixa.',
    when: { on: 'deposit', module: 'minhocario', res: 'esterco' },
  },
  {
    id: 'humus',
    text: 'Adube a horta com húmus de minhoca',
    hint: 'Canteiro com húmus dá 4 verduras.',
    when: { on: 'deposit', module: 'horta', res: 'humus' },
  },
  {
    id: 'minhocas-galinhas',
    text: 'Dê minhocas para as galinhas',
    hint: 'Minhoca é proteína, como a Lemna. Deixe sempre algumas na caixa.',
    when: { on: 'deposit', module: 'galinheiro', res: 'minhoca' },
  },
  {
    id: 'palha',
    text: 'Leve palha para a composteira',
    hint: 'Palha é material seco, igual às folhas.',
    when: { on: 'deposit', module: 'composteira', res: 'palha' },
  },
  {
    id: 'ciclo-capim',
    text: 'Feche o Ciclo do Capim',
    hint: 'Capineira → Mimosa → Esterco → Capineira',
    check: (sim) => sim.links.isClosed('capim', sim.now),
  },
  {
    id: 'ciclo-humus',
    text: 'Feche o Ciclo do Húmus',
    hint: 'Cozinha → Minhocas → Horta → Cozinha',
    check: (sim) => sim.links.isClosed('humus', sim.now),
  },
  {
    id: 'leite',
    text: 'Tire 12 leites da Mimosa',
    stat: 'leite',
    target: 12,
  },
  {
    id: 'ciclo-mimosa',
    text: 'Feche o Ciclo da Mimosa',
    hint: 'Capineira → Mimosa → Cozinha → Minhocas → Galinhas → Capineira',
    check: (sim) => sim.links.isClosed('mimosa', sim.now),
  },
  {
    id: 'saude-3',
    text: 'Saúde do Sítio em 100% com tudo construído',
    hint: 'Minhocário, curral e roça prontos e todas as ligações ativas ao mesmo tempo.',
    check: (sim) => ['minhocario', 'vaca', 'milharal'].every((id) => sim.isBuilt(id)) && sim.health() >= 0.999,
  },
];

export const MISSIONS = [...ETAPA_2.map((m) => ({ ...m, etapa: 2 })), ...ETAPA_3.map((m) => ({ ...m, etapa: 3 }))];
