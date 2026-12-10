// Tudo o que a Manu pode carregar no carrinho.
// "tipo" ajuda a composteira: verde = rico em nitrogênio, seco = rico em carbono.

export const RESOURCES = {
  verdura: {
    name: 'Verduras',
    icon: '🥬',
    tip: 'Alface, couve e cenoura da horta. Viram comida na cozinha.',
  },
  ovo: {
    name: 'Ovos',
    icon: '🥚',
    tip: 'As galinhas botam mais quando comem proteína (Lemna e minhocas!).',
  },
  leite: {
    name: 'Leite',
    icon: '🥛',
    tip: 'Leite fresquinho da Mimosa. Na cozinha vira queijo e panqueca.',
  },
  restos: {
    name: 'Restos orgânicos',
    short: 'Restos',
    icon: '🍃',
    tipo: 'verde',
    tip: 'Cascas, talos e folhas velhas. Material verde: rico em nitrogênio.',
  },
  folhas: {
    name: 'Folhas secas',
    icon: '🍂',
    tipo: 'seco',
    tip: 'Material seco: rico em carbono. Equilibra a composteira.',
  },
  palha: {
    name: 'Palha seca',
    short: 'Palha',
    icon: '🌾',
    tipo: 'seco',
    tip: 'O pé de milho seco depois da colheita. Material seco, como as folhas.',
  },
  esterco: {
    name: 'Esterco',
    icon: '💩',
    tipo: 'verde',
    tip: 'Cocô das galinhas e da Mimosa. Aduba a Lemna e a capineira, alimenta as minhocas e acelera o composto.',
  },
  composto: {
    name: 'Composto',
    icon: '🟫',
    tip: 'Terra preta e fofa feita na composteira. Aduba a horta.',
  },
  humus: {
    name: 'Húmus de minhoca',
    short: 'Húmus',
    icon: '🟤',
    tip: 'O cocô das minhocas: o adubo mais forte do sítio. Canteiro com húmus dá 4 verduras.',
  },
  lemna: {
    name: 'Lemna',
    icon: '🌿',
    tip: 'Plantinha que flutua na água e cresce muito rápido. Tem muita proteína.',
  },
  minhoca: {
    name: 'Minhocas',
    icon: '🪱',
    tip: 'Proteína para as galinhas. Deixe sempre algumas no minhocário para elas se multiplicarem.',
  },
  milho: {
    name: 'Milho',
    icon: '🌽',
    tip: 'Espigas do milharal. As galinhas adoram e ficam de barriga cheia.',
  },
  capim: {
    name: 'Capim',
    icon: '🌱',
    tip: 'Capim-elefante da capineira: a comida da Mimosa. Corta e ele rebrota.',
  },

  // etapa 4 · off-grid
  agua: {
    name: 'Água da chuva',
    short: 'Água',
    icon: '💧',
    tip: 'Água da chuva guardada na cisterna. Molha a horta e dilui o esterco no biodigestor.',
  },
  biofertilizante: {
    name: 'Biofertilizante',
    icon: '🧪',
    tip: 'Adubo líquido que sai do biodigestor. Serve para a horta, a roça e as árvores.',
  },

  // etapa 5 · pomar e abelhas
  fruta: {
    name: 'Frutas',
    icon: '🍊',
    tip: 'Banana, laranja e manga do pomar. Na cozinha viram salada de frutas, vitamina e doce, e as cascas voltam como restos.',
  },
  galhos: {
    name: 'Galhos da poda',
    short: 'Galhos',
    icon: '🪵',
    tipo: 'seco',
    tip: 'Galhos e folhas cortados na poda do pomar. Material seco, como as folhas e a palha.',
  },
  mel: {
    name: 'Mel',
    icon: '🍯',
    tip: 'Mel das abelhas jataí, que não têm ferrão. Adoça o bolo da cozinha e é o produto mais caro da feira.',
  },

  // não vão no carrinho: só aparecem nas ligações automáticas
  biogas: { name: 'Biogás', icon: '🔥', virtual: true },
  energia: { name: 'Energia do sol', icon: '⚡', virtual: true },
  nectar: { name: 'Néctar das flores', icon: '🌼', virtual: true },
  polinizacao: { name: 'Polinização', icon: '🐝', virtual: true },
};

export const resIcon = (id) => RESOURCES[id]?.icon ?? '❔';
export const resName = (id) => RESOURCES[id]?.name ?? id;
export const resShort = (id) => RESOURCES[id]?.short ?? RESOURCES[id]?.name ?? id;
