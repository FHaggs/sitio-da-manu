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
  4: 'Off-grid',
  5: 'Pomar e abelhas',
  6: 'Progressão',
};

/** Aviso que aparece quando o diário entra numa etapa nova. */
export const ETAPA_INTRO = {
  3: 'O sítio vai ganhar roça e bichos: prepare o milharal, monte o minhocário e construa o curral da Mimosa. Cada terreno demarcado mostra o material que a obra precisa.',
  4: 'Agora o sítio vai viver do sol e da chuva: guarde água na cisterna, gere energia com o painel solar e transforme esterco em gás no biodigestor. Fique de olho nas estações: na seca, a água guardada faz falta!',
  5: 'Hora de plantar uma floresta que dá comida! No pomar, bananeiras, laranjeiras e mangueiras crescem juntas, como numa mata. Pode os galhos para o composto, chame as galinhas para comer as lagartas e traga abelhas sem ferrão para polinizar as flores.',
  6: 'Hora de vender o que sobra! Monte a banca da feira perto da porteira: os vizinhos compram verduras, ovos, frutas, mel, leite e adubo. Com as moedas, o sítio ganha melhorias e automações que trabalham sozinhas.',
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

const ETAPA_4 = [
  {
    id: 'cisterna',
    text: 'Levante a cisterna em mutirão',
    hint: 'O terreno fica do lado da casa. Os vizinhos ajudam e levam 6 🥬 verduras e 6 🥚 ovos.',
    build: 'cisterna',
    check: (sim) => sim.isBuilt('cisterna'),
  },
  {
    id: 'agua',
    text: 'Encha o balde na cisterna',
    hint: 'Ela guarda a chuva que escorre do telhado da casa.',
    when: { on: 'collect', module: 'cisterna', res: 'agua' },
  },
  {
    id: 'regar',
    text: 'Leve água para a horta',
    hint: 'Terra seca cresce devagar. A água fica no regador e molha a terra sozinha.',
    when: { on: 'deposit', module: 'horta', res: 'agua' },
  },
  {
    id: 'painel',
    text: 'Instale o painel solar',
    hint: 'O terreno fica do outro lado da casa. A cooperativa troca as placas por 6 🥛 leite e 6 🌽 milho.',
    build: 'painel',
    check: (sim) => sim.isBuilt('painel'),
  },
  {
    id: 'bomba',
    text: 'Deixe a bomba solar molhar a horta',
    hint: 'Com energia do sol, a bomba leva a água da cisterna até a horta quando o regador esvazia.',
    check: (sim) => sim.links.isActive('energia-cisterna', sim.now),
  },
  {
    id: 'biodigestor',
    text: 'Instale o biodigestor',
    hint: 'O terreno fica depois do curral da Mimosa. A primeira carga é 6 💩 esterco e 6 💧 água.',
    build: 'biodigestor',
    check: (sim) => sim.isBuilt('biodigestor'),
  },
  {
    id: 'gas',
    text: 'Cozinhe com biogás',
    hint: 'O gás vai por um cano até o fogão. É só ter comida na cozinha.',
    stat: 'biogas',
    target: 1,
  },
  {
    id: 'biofert-roca',
    text: 'Adube a roça com biofertilizante',
    hint: 'Biofertilizante é adubo líquido: serve para a roça, a horta e as árvores.',
    when: { on: 'deposit', module: 'milharal', res: 'biofertilizante' },
  },
  {
    id: 'limpar',
    text: 'Limpe as placas do painel solar',
    hint: 'Placa empoeirada pega menos sol. A chuva também lava as placas.',
    when: { on: 'action', module: 'painel', action: 'limpar' },
  },
  {
    id: 'ciclo-agua',
    text: 'Feche o Ciclo da Água',
    hint: 'Chuva → Cisterna → Horta → Nuvens → Chuva',
    check: (sim) => sim.links.isClosed('agua', sim.now),
  },
  {
    id: 'ciclo-biogas',
    text: 'Feche o Ciclo do Biogás',
    hint: 'Cozinha → Galinhas → Biodigestor → Cozinha',
    check: (sim) => sim.links.isClosed('biogas', sim.now),
  },
  {
    id: 'luz',
    text: 'Acenda a casa à noite com a energia do sol',
    hint: 'A bateria guarda a energia do dia. Placas limpas, bateria cheia!',
    check: (sim) => sim.links.isActive('energia-casa', sim.now),
  },
  {
    id: 'ciclo-biofert',
    text: 'Feche o Ciclo do Biofertilizante',
    hint: 'Capineira → Mimosa → Biodigestor → Capineira',
    check: (sim) => sim.links.isClosed('biofert', sim.now),
  },
  {
    id: 'saude-4',
    text: 'Saúde do Sítio em 100% com tudo construído',
    hint: 'Cisterna, painel e biodigestor prontos e todas as ligações ativas ao mesmo tempo.',
    check: (sim) => ['cisterna', 'painel', 'biodigestor'].every((id) => sim.isBuilt(id)) && sim.health() >= 0.999,
  },
];

const ETAPA_5 = [
  {
    id: 'pomar',
    text: 'Plante a agrofloresta no pomar',
    hint: 'O terreno fica entre o aquário de Lemna e a porteira. Leve 4 🟤 húmus para as covas, 6 💧 água para regar as mudas e 6 🍂 folhas para cobrir o chão.',
    build: 'pomar',
    check: (sim) => sim.isBuilt('pomar'),
  },
  {
    id: 'frutas',
    text: 'Colha as primeiras frutas',
    hint: 'A bananeira é a primeira a dar fruta. Laranja e manga demoram mais.',
    when: { on: 'collect', module: 'pomar', res: 'fruta' },
  },
  {
    id: 'frutas-cozinha',
    text: 'Leve frutas para a cozinha',
    hint: 'Salada de frutas, vitamina de banana… e as cascas voltam como restos.',
    when: { on: 'deposit', module: 'casa', res: 'fruta' },
  },
  {
    id: 'adubar-pomar',
    text: 'Adube o pomar com composto',
    hint: 'Árvore adubada cresce mais rápido e dá mais frutas. Húmus e biofertilizante também servem.',
    when: { on: 'deposit', module: 'pomar', res: 'composto' },
  },
  {
    id: 'podar',
    text: 'Pode as árvores do pomar',
    hint: 'A poda abre a copa para o sol entrar. E os galhos não são lixo!',
    when: { on: 'action', module: 'pomar', action: 'podar' },
  },
  {
    id: 'galhos',
    text: 'Leve os galhos da poda para a composteira',
    hint: 'Galho picado é material seco, como as folhas e a palha.',
    when: { on: 'deposit', module: 'composteira', res: 'galhos' },
  },
  {
    id: 'galinhas-pomar',
    text: 'Chame as galinhas para comer as lagartas',
    hint: 'É no painel do pomar. Elas comem os bichinhos (proteína para elas!) e adubam o chão. Nada de veneno.',
    when: { on: 'action', module: 'pomar', action: 'galinhas' },
  },
  {
    id: 'colmeias',
    text: 'Monte o meliponário',
    hint: 'O terreno fica atrás do pomar. Leve 4 🪵 galhos para o cavalete e 4 🍊 frutas para trocar pela primeira colmeia de jataí.',
    build: 'colmeias',
    check: (sim) => sim.isBuilt('colmeias'),
  },
  {
    id: 'polinizar',
    text: 'Deixe as abelhas polinizarem o pomar',
    hint: 'Com sol e sem chuva, as abelhas visitam as flores sozinhas. Flor polinizada vira fruta!',
    check: (sim) => sim.links.isActive('abelhas-pomar', sim.now),
  },
  {
    id: 'mel',
    text: 'Colha o mel',
    hint: 'As jataís não têm ferrão: dá para colher sem medo.',
    when: { on: 'collect', module: 'colmeias', res: 'mel' },
  },
  {
    id: 'mel-cozinha',
    text: 'Leve mel para a cozinha',
    hint: 'Bolo de mel e doce de manga com mel: a família adora.',
    when: { on: 'deposit', module: 'casa', res: 'mel' },
  },
  {
    id: 'dividir',
    text: 'Divida a colmeia em duas',
    hint: 'Quando a colmeia ficar forte, metade das abelhas vai para uma caixa nova. Mais abelhas, mais flores polinizadas.',
    check: (sim) => sim.isBuilt('colmeias') && sim.modules.get('colmeias').colonies >= 2,
  },
  {
    id: 'ciclo-pomar',
    text: 'Feche o Ciclo do Pomar',
    hint: 'Pomar → Cozinha → Composteira → Pomar',
    check: (sim) => sim.links.isClosed('pomar', sim.now),
  },
  {
    id: 'ciclo-abelhas',
    text: 'Feche o Ciclo das Abelhas',
    hint: 'As flores alimentam as abelhas e as abelhas fazem as flores virarem frutas.',
    check: (sim) => sim.links.isClosed('abelhas', sim.now),
  },
  {
    id: 'ciclo-agrofloresta',
    text: 'Feche o Ciclo da Agrofloresta',
    hint: 'Galhos da poda na composteira, composto no pomar e as galinhas ciscando embaixo das árvores.',
    check: (sim) => sim.links.isClosed('agrofloresta', sim.now),
  },
  {
    id: 'saude-5',
    text: 'Saúde do Sítio em 100% com o pomar e as abelhas',
    hint: 'Pomar e meliponário prontos e todas as ligações ativas ao mesmo tempo.',
    check: (sim) => ['pomar', 'colmeias'].every((id) => sim.isBuilt(id)) && sim.health() >= 0.999,
  },
];

const ETAPA_6 = [
  {
    id: 'feira',
    text: 'Monte a banca da feira',
    hint: 'O terreno fica perto da porteira. A banca é de bambu coberta de palha: leve 6 🌾 palha e 6 🌽 milho.',
    build: 'feira',
    check: (sim) => sim.isBuilt('feira'),
  },
  {
    id: 'vender',
    text: 'Deixe produtos na banca',
    hint: 'Verduras, ovos, frutas, milho, leite, adubo ou mel. Os fregueses compram das 7h às 18h.',
    when: { on: 'deposit', module: 'feira' },
  },
  {
    id: 'fregueses',
    text: 'Venda para 5 fregueses',
    hint: 'Cada freguês que entra pela porteira compra uma coisa. As moedas vão para o cofrinho 🪙.',
    stat: 'vendas',
    target: 5,
  },
  {
    id: 'carrinho',
    text: 'Compre um carrinho maior',
    hint: 'Abra as melhorias na banca da feira ou no botão 🪙 do canto de cima.',
    check: (sim) => sim.owned.has('carrinho'),
  },
  {
    id: 'automacao',
    text: 'Compre uma automação',
    hint: 'Automações levam as coisas sozinhas de um lugar para outro e deixam as ligações ativas.',
    check: (sim) => sim.ownedCount('automacao') >= 1,
  },
  {
    id: 'moedas',
    text: 'Ganhe 100 moedas na feira',
    hint: 'Banca variada vende mais: cada freguês quer uma coisa diferente.',
    stat: 'moedas',
    target: 100,
  },
  {
    id: 'melhorias',
    text: 'Deixe o sítio maior com mais 2 melhorias',
    hint: 'Caixa d’água extra, bateria maior ou bolsa de gás maior.',
    check: (sim) => sim.ownedCount('melhoria') >= 3,
  },
  {
    id: 'automacoes',
    text: 'Tenha 3 automações trabalhando',
    hint: 'Com as automações, a Manu tem mais tempo para cuidar do resto.',
    check: (sim) => sim.ownedCount('automacao') >= 3,
  },
  {
    id: 'saude-6',
    text: 'Saúde do Sítio em 100% com a feira aberta',
    hint: 'Todas as ligações ativas ao mesmo tempo. As automações ajudam!',
    check: (sim) => sim.isBuilt('feira') && sim.health() >= 0.999,
  },
];

export const MISSIONS = [
  ...ETAPA_2.map((m) => ({ ...m, etapa: 2 })),
  ...ETAPA_3.map((m) => ({ ...m, etapa: 3 })),
  ...ETAPA_4.map((m) => ({ ...m, etapa: 4 })),
  ...ETAPA_5.map((m) => ({ ...m, etapa: 5 })),
  ...ETAPA_6.map((m) => ({ ...m, etapa: 6 })),
];
