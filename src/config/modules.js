// Cada módulo do sítio: onde fica, o que recebe, o que produz e suas regras.
//
// position: [x, z] no mapa · rotation: múltiplos de 90° · footprint: [largura, profundidade]
// interact: ponto local (na frente do módulo, lado +z) onde a Manu interage.
// build: se existir, o módulo começa como terreno demarcado e a Manu constrói
//        entregando os materiais de `needs` (veja sim/modules/ConstructionSite.js).
// etapa: em que etapa do diário o módulo chega (sem etapa = desde o começo).
// Tempos em segundos de jogo (um dia inteiro = 240 s; a noite passa mais rápido).

import { SELLABLE } from './economy.js';

const R90 = Math.PI / 2;

export const MODULES = [
  {
    id: 'casa',
    kind: 'casa',
    name: 'Casa e cozinha',
    icon: '🏡',
    position: [0, -15],
    rotation: 0,
    footprint: [7.8, 8.6],
    interact: [0, 4.3],
    bubbleHeight: 6.4,
    desc: 'A cozinha transforma verduras, ovos e leite em refeições para a família. Cascas e talos que sobram voltam para o sítio como restos orgânicos.',
    inputs: { verdura: { cap: 20 }, ovo: { cap: 12 }, leite: { cap: 8 }, fruta: { cap: 8 }, mel: { cap: 4 } },
    outputs: { restos: { cap: 12 } },
    cookTime: 16,
    cookTimeGas: 9, // com biogás o fogão esquenta na hora
    // o cardápio varia: depois de cada receita, a cozinha tenta a próxima da lista que der para fazer
    recipes: [
      { id: 'panqueca', name: 'Panqueca de couve', needs: { verdura: 1, ovo: 1, leite: 1 }, gives: { restos: 1 } },
      { id: 'fritada', name: 'Fritada de verduras', needs: { verdura: 2, ovo: 1 }, gives: { restos: 1 } },
      { id: 'salada', name: 'Salada da horta', needs: { verdura: 3 }, gives: { restos: 1 } },
      { id: 'queijo', name: 'Queijo minas', needs: { leite: 2 }, gives: { restos: 1 } },
      { id: 'ovos', name: 'Ovos mexidos', needs: { ovo: 2 }, gives: { restos: 1 } },
      // etapa 5: frutas do pomar e mel das abelhas
      { id: 'salada-frutas', name: 'Salada de frutas', needs: { fruta: 2 }, gives: { restos: 1 } },
      { id: 'vitamina', name: 'Vitamina de banana', needs: { fruta: 1, leite: 1 }, gives: { restos: 1 } },
      { id: 'bolo-mel', name: 'Bolo de mel', needs: { mel: 1, ovo: 1, leite: 1 }, gives: { restos: 1 } },
      { id: 'doce', name: 'Doce de manga com mel', needs: { fruta: 2, mel: 1 }, gives: { restos: 1 } },
    ],
  },
  {
    id: 'horta',
    kind: 'horta',
    name: 'Horta',
    icon: '🥬',
    position: [-12, -4],
    rotation: R90,
    footprint: [7.6, 6.4],
    interact: [0, 4.0],
    bubbleHeight: 2.8,
    desc: 'Quatro canteiros de alface, couve e cenoura. Canteiro adubado cresce mais rápido e rende mais: o triplo com composto ou biofertilizante, o quádruplo com húmus. Terra seca cresce devagar.',
    inputs: { composto: { cap: 8 }, humus: { cap: 8 }, biofertilizante: { cap: 8 }, agua: { cap: 6 } },
    outputs: { restos: { cap: 8 } },
    beds: 4,
    growTime: 100,
    growTimeAdubado: 70,
    growTimeHumus: 55,
    yield: 1,
    yieldAdubado: 3,
    yieldHumus: 4,
    dryTime: 220, // segundos para a terra molhada secar (sem chuva)
    waterPerBucket: 0.5, // quanto cada balde de água molha a terra
    dryFactor: 0.6, // terra seca: os canteiros crescem a 60%
  },
  {
    id: 'galinheiro',
    kind: 'galinheiro',
    name: 'Galinheiro',
    icon: '🐔',
    position: [13, -5],
    rotation: -R90,
    footprint: [9.6, 8.2],
    interact: [1.6, 4.8],
    bubbleHeight: 3.8,
    desc: 'Cinco galinhas caipiras. Comem restos, milho, Lemna e minhocas, botam ovos e produzem esterco, que aduba o resto do sítio.',
    inputs: { restos: { cap: 12 }, lemna: { cap: 12 }, verdura: { cap: 8 }, milho: { cap: 8 }, minhoca: { cap: 8 } },
    sharedCap: 20,
    outputs: { ovo: { cap: 12 }, esterco: { cap: 6 } },
    chickens: 5,
    food: {
      lemna: { fill: 0.3, protein: 0.5 },
      minhoca: { fill: 0.2, protein: 0.6 },
      restos: { fill: 0.3 },
      verdura: { fill: 0.3 },
      milho: { fill: 0.45 },
    },
    eatEvery: 8,
    hungerTime: 110,
    proteinTime: 140,
    eggTime: 26,
    proteinBonus: 1.6,
    manurePerFood: 0.7,
    dirtyEggFactor: 0.5,
  },
  {
    id: 'composteira',
    kind: 'composteira',
    name: 'Composteira',
    icon: '♻️',
    position: [-13, 8],
    rotation: R90,
    footprint: [5.8, 3.0],
    interact: [0, 2.6],
    bubbleHeight: 2.6,
    desc: 'Três baias de compostagem. Misture material verde (restos, esterco) com material seco (folhas, palha, galhos) e o tempo faz o resto.',
    inputs: { restos: { cap: 24 }, esterco: { cap: 24 }, folhas: { cap: 24 }, palha: { cap: 24 }, galhos: { cap: 24 } },
    sharedCap: 24,
    outputs: { composto: { cap: 12 } },
    greens: ['esterco', 'restos'],
    browns: ['folhas', 'palha', 'galhos'],
    unitTime: 20,
    turnDuration: 60,
    turnBoost: 2,
  },
  {
    id: 'lemna',
    kind: 'lemna',
    name: 'Aquário de Lemna',
    icon: '🌿',
    position: [12, 8],
    rotation: -R90,
    footprint: [4.8, 3.0],
    interact: [0, 2.6],
    bubbleHeight: 2.8,
    desc: 'Lemna (lentilha-d’água) dobra de tamanho em poucos dias quando a água tem nutrientes. É rica em proteína: comida ótima para as galinhas.',
    inputs: { esterco: { cap: 4 } },
    outputs: { lemna: { cap: 99 } },
    startCoverage: 0.35,
    startNutrients: 4,
    maxNutrients: 12,
    nutrientPerEsterco: 3,
    growthRate: 0.05,
    nightGrowth: 0.25,
    nutrientUse: 7,
    starveDecay: 0.0012,
    harvestFloor: 0.25,
    minHarvest: 0.35,
    unitsPerCover: 10,
  },
  {
    id: 'bosque',
    kind: 'bosque',
    name: 'Bosque',
    icon: '🍂',
    position: [-5.5, 19],
    rotation: R90,
    footprint: [8.6, 6.0],
    interact: [0, 3.4],
    bubbleHeight: 2.4,
    desc: 'As árvores do bosque soltam folhas o tempo todo. Folha seca é o “marrom” da composteira. Composto, húmus ou biofertilizante que sobrar aduba as árvores.',
    inputs: { composto: { cap: 12 }, humus: { cap: 12 }, biofertilizante: { cap: 12 } },
    sharedCap: 12,
    outputs: { folhas: { cap: 16 } },
    regenEvery: 11,
    startAmount: 8,
    aduboTime: 12, // as árvores absorvem uma porção de adubo a cada 12 s
    aduboBoost: 1.5, // adubadas, soltam folhas 1,5x mais rápido
  },

  // ---- Etapa 3 · ciclo animal: começam como terreno demarcado e a Manu constrói ----
  {
    id: 'minhocario',
    kind: 'minhocario',
    etapa: 3,
    name: 'Minhocário',
    icon: '🪱',
    position: [-5.5, 3.6],
    rotation: R90,
    footprint: [3.2, 2.6],
    interact: [0, 2.0],
    bubbleHeight: 2.5,
    desc: 'Minhocas comem restos e esterco e devolvem húmus, o adubo mais forte da horta. E ainda viram proteína para as galinhas.',
    build: {
      needs: { folhas: 4, restos: 4 },
      label: '🔨 Montar o minhocário',
      tip: 'As folhas secas fazem a cama das minhocas e os restos são a primeira comida. As minhocas da composteira vão se mudar para cá!',
      done: 'As minhocas da composteira se mudaram para a caixa nova. Dê restos e esterco aos pouquinhos.',
    },
    inputs: { restos: { cap: 10 }, esterco: { cap: 10 } },
    sharedCap: 10,
    outputs: { humus: { cap: 10 } },
    startPop: 40, // minhocas quando o minhocário fica pronto
    maxPop: 150, // a caixa lotada
    minPop: 15, // mesmo com fome, algumas sempre resistem
    keepPop: 30, // a Manu sempre deixa estas na caixa
    wormsPerPortion: 10, // minhocas em cada porção que vai para o carrinho
    eatRate: 0.0005, // comida por segundo, por minhoca
    humusPerFood: 0.5, // cada 2 comidas viram 1 húmus
    growth: 0.006, // multiplicação com comida
    decline: 0.0004, // quanto diminuem sem comida
    comfortBase: 4, // a caixa aguenta comfortBase + minhocas / comfortPerWorm sem azedar
    comfortPerWorm: 10,
  },
  {
    id: 'vaca',
    kind: 'vaca',
    etapa: 3,
    name: 'Curral da Mimosa',
    icon: '🐄',
    position: [22, 4],
    rotation: -R90,
    footprint: [7.2, 8.0],
    interact: [0, 4.4],
    bubbleHeight: 3.4,
    desc: 'A Mimosa é a vaca leiteira do sítio. Come capim, dá leite para a cozinha e esterco para as minhocas e a capineira.',
    build: {
      needs: { capim: 6, palha: 4 },
      label: '🔨 Construir o curral e buscar a Mimosa',
      tip: 'O capim é a comida da Mimosa quando ela chegar e a palha forra o chão do abrigo. Os dois vêm do milharal e capineira.',
      done: 'A Mimosa chegou! Deixe capim no cocho e tire o leite todo dia.',
    },
    inputs: { capim: { cap: 12 } },
    outputs: { leite: { cap: 6 }, esterco: { cap: 8 } },
    hungerTime: 150,
    eatEvery: 10,
    fillPerCapim: 0.22,
    manurePerCapim: 1,
    milkTime: 28,
    dirtyMilkFactor: 0.5,
  },
  {
    id: 'milharal',
    kind: 'milharal',
    etapa: 3,
    name: 'Milharal e capineira',
    icon: '🌽',
    position: [-23, 1.0],
    rotation: R90,
    footprint: [10, 5.2],
    interact: [0, 3.0],
    bubbleHeight: 3.2,
    desc: 'Milho para as galinhas, capim para a Mimosa e palha seca para a composteira. Esterco, composto ou biofertilizante guardado aqui aduba tudo.',
    build: {
      needs: { composto: 4, folhas: 4 },
      label: '🌱 Preparar a terra e plantar',
      tip: 'O composto aduba a terra nova e as folhas cobrem o chão para segurar a umidade. Depois é só plantar o milho e o capim.',
      done: 'Roça plantada! O capim já brotou e a primeira fileira de milho está quase no ponto.',
    },
    inputs: { esterco: { cap: 8 }, composto: { cap: 8 }, biofertilizante: { cap: 8 } },
    outputs: { capim: { cap: 12 }, palha: { cap: 10 } },
    rows: 3,
    growTime: 150,
    growTimeAdubado: 100,
    yield: 2,
    yieldAdubado: 4,
    palhaPerRow: 2,
    capimEvery: 20,
    capimEveryAdubado: 10,
    capimPerAdubo: 4, // cada porção de adubo deixa 4 capins crescendo rápido
    capimSeca: 0.7, // na seca o capim cresce mais devagar
  },

  // ---- Etapa 4 · off-grid: água da chuva, energia do sol e gás do esterco ----
  {
    id: 'cisterna',
    kind: 'cisterna',
    etapa: 4,
    name: 'Cisterna',
    icon: '🏺',
    position: [7.6, -13.6],
    rotation: 0,
    footprint: [3.6, 3.6],
    interact: [0, 2.3],
    bubbleHeight: 3.3,
    desc: 'Guarda a água da chuva que escorre do telhado da casa. Na seca é ela que molha a horta e dilui o esterco do biodigestor.',
    build: {
      needs: { verdura: 6, ovo: 6 },
      label: '🔨 Levantar a cisterna em mutirão',
      tip: 'Cisterna de placas se faz em mutirão: os vizinhos vêm ajudar e levam verduras e ovos do sítio para casa.',
      done: 'A cisterna ficou pronta e a calha do telhado já está ligada nela. Quando chover, ela enche sozinha!',
    },
    outputs: { agua: { cap: 50 } },
    startWater: 12, // a primeira água vem do barril da casa
    rainRate: 0.5, // água por segundo de chuva forte (o telhado da casa é grande)
    pumpEvery: 4, // a bomba solar leva um balde a cada 4 s
    pumpEnergy: 4, // energia por balde bombeado
    pumpReserve: 2, // a bomba sempre deixa um restinho no fundo
  },
  {
    id: 'painel',
    kind: 'painel',
    etapa: 4,
    name: 'Painel solar',
    icon: '🔆',
    position: [-9.5, -14.5],
    rotation: 0,
    footprint: [6.4, 3.6],
    interact: [0, 2.4],
    bubbleHeight: 3.0,
    desc: 'Placas que transformam a luz do sol em energia. A bateria guarda o que sobra do dia para ligar a bomba d’água e acender a casa à noite.',
    build: {
      needs: { leite: 6, milho: 6 },
      label: '🔨 Instalar as placas e a bateria',
      tip: 'A cooperativa de energia da cidade troca as placas e a bateria por leite e milho do sítio.',
      done: 'As placas já estão pegando sol! A bateria vai carregando durante o dia.',
    },
    batteryCap: 60,
    peak: 1.0, // energia por segundo ao meio-dia, com céu limpo e placas limpas
    dustTime: 600, // segundos para as placas ficarem bem empoeiradas (na seca é mais rápido)
    dustLoss: 0.65, // placa toda empoeirada perde 65% da energia
    houseUse: 0.15, // energia por segundo que a casa gasta à noite
  },
  {
    id: 'biodigestor',
    kind: 'biodigestor',
    etapa: 4,
    name: 'Biodigestor',
    icon: '♨️',
    position: [22.5, 12],
    rotation: -R90,
    footprint: [5.6, 3.2],
    interact: [0, 2.2],
    bubbleHeight: 2.6,
    desc: 'Uma bolsa fechada onde esterco com água fermenta sem ar. Sai biogás, que vai por um cano até o fogão da cozinha, e biofertilizante, um adubo líquido.',
    build: {
      needs: { esterco: 6, agua: 6 },
      label: '🔨 Instalar o biodigestor',
      tip: 'A primeira carga é esterco com água, meio a meio. A bolsa vai enchendo de gás aos pouquinhos.',
      done: 'O biodigestor está fermentando! O gás já vai pelo cano até o fogão da cozinha.',
    },
    inputs: { esterco: { cap: 10 }, agua: { cap: 10 } },
    outputs: { biofertilizante: { cap: 10 } },
    gasCap: 12,
    loadTime: 30, // segundos para digerir uma carga (1 esterco + 1 água)
    gasPerLoad: 3,
    biofertPerLoad: 1,
  },

  // ---- Etapa 5 · pomar e abelhas: a agrofloresta e o meliponário ----
  {
    id: 'pomar',
    kind: 'pomar',
    etapa: 5,
    name: 'Pomar agroflorestal',
    icon: '🍊',
    position: [12, 19],
    rotation: Math.PI,
    footprint: [10, 6.4],
    interact: [0, 3.6],
    bubbleHeight: 4.4,
    hitHeight: 4,
    desc: 'Uma agrofloresta: bananeiras, laranjeiras e mangueiras crescendo juntas com o feijão-guandu, que cresce rápido e vira adubo na poda. As abelhas polinizam as flores e as galinhas comem as lagartas.',
    build: {
      needs: { humus: 4, agua: 6, folhas: 6 },
      label: '🌱 Plantar a agrofloresta',
      tip: 'O húmus vai no fundo das covas, a água rega as mudas e as folhas secas cobrem o chão para segurar a umidade.',
      done: 'Mudas plantadas! As bananeiras crescem rápido e já têm as primeiras frutas. Laranja e manga demoram mais.',
    },
    inputs: { composto: { cap: 8 }, humus: { cap: 8 }, biofertilizante: { cap: 8 } },
    sharedCap: 8,
    outputs: { fruta: { cap: 10 }, galhos: { cap: 8 } },
    startMaturity: 0.3, // as mudas já chegam com um palmo (e as bananeiras crescem rápido)
    growTime: 480, // segundos para a agrofloresta ficar adulta (adubada cresce mais rápido)
    fruitEvery: 20, // uma fruta a cada 20 s com a agrofloresta adulta (sem adubo nem abelhas)
    aduboTime: 40, // cada porção de adubo deixa as árvores adubadas por 40 s
    aduboBoost: 1.5, // adubadas: crescem e dão frutas 1,5x mais rápido
    polinizacaoBoost: 1.6, // flores visitadas pelas abelhas: 1,6x mais frutas
    galhadaTime: 240, // em um dia a copa fecha e falta luz embaixo
    podaMin: 0.4, // a partir daqui já dá para podar
    galhosPorPoda: 6, // poda da copa toda fechada rende 6 galhos
    pragaTime: 300, // sem as galinhas, as lagartas tomam conta em 300 s
    henTime: 90, // as galinhas ficam 90 s ciscando no pomar
    henEat: 20, // e limpam todas as lagartas em 20 s
    seca: 0.7, // na seca as árvores dão menos frutas
  },
  {
    id: 'colmeias',
    kind: 'colmeias',
    etapa: 5,
    name: 'Meliponário',
    icon: '🐝',
    position: [14, 25],
    rotation: 0, // as entradas das caixas ficam para o sul (para a câmera)...
    footprint: [3.6, 2.2],
    interact: [0, -2.0], // ...e a Manu mexe por trás: na frente da entrada é o caminho das abelhas
    bubbleHeight: 2.5,
    desc: 'Caixas de abelhas jataí, que não têm ferrão, num cavalete de madeira. As abelhas visitam as flores do pomar: levam o néctar para fazer mel e, de flor em flor, polinizam as árvores.',
    build: {
      needs: { galhos: 4, fruta: 4 },
      label: '🔨 Montar o meliponário',
      tip: 'Os galhos da poda viram o cavalete e o telhadinho das caixas. O vizinho que cria abelhas troca a primeira colmeia de jataí por frutas do pomar.',
      done: 'A primeira colmeia chegou! Com sol e flores, as abelhas já saem para visitar o pomar.',
    },
    outputs: { mel: { cap: 6 } },
    startColonies: 1,
    maxColonies: 3,
    honeyEvery: 60, // segundos para uma colmeia forte fazer um pote de mel, com muitas flores
    growTime: 180, // com flores, uma colmeia fica forte em 180 s de sol
    splitAt: 0.8, // força para poder dividir a colmeia
    pollinationTime: 60, // as flores visitadas ficam polinizadas por 60 s
    wildFlowers: 0.3, // flores do mato e do bosque (o resto vem do pomar)
    flyHours: [6.5, 17.5], // as abelhas saem com sol
  },

  // ---- Etapa 6: progressão ----
  {
    id: 'feira',
    kind: 'feira',
    etapa: 6,
    name: 'Banca da feira',
    icon: '🏪',
    position: [6.5, 27],
    rotation: -R90,
    footprint: [5.0, 3.4],
    interact: [0, 2.4],
    bubbleHeight: 3.5,
    desc: 'Uma banca de bambu perto da porteira. De dia os vizinhos passam e compram o que sobra no sítio: cada produto vira moedas para melhorar o sítio.',
    build: {
      needs: { palha: 6, milho: 6 },
      label: '🔨 Montar a banca da feira',
      tip: 'A banca é de bambu coberta de palha. O vizinho do bambuzal troca as varas por milho.',
      done: 'A banca está pronta! Deixe verduras, ovos, frutas, mel, leite e adubo nela: os fregueses entram pela porteira das 7h às 18h.',
    },
    inputs: Object.fromEntries(SELLABLE.map((r) => [r, { cap: 6 }])), // tudo o que tem preço (config/economy.js)
    open: [7, 18], // horário da feira
    customerEvery: 7, // um freguês a cada 7 s com a feira aberta e a banca com produtos
  },
];

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));

/** Em que etapa o módulo chega (os da etapa 2 já existem desde o começo). */
export const moduleEtapa = (id) => MODULE_BY_ID[id]?.etapa ?? MODULE_BY_ID[id]?.future ?? 2;
