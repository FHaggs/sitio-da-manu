// Etapa 6 (Progressão): a feira vende o que sobra e as moedas viram melhorias e automações.
// (frutas e mel chegam na etapa 5, com o pomar e as abelhas)
// Mexa aqui para balancear preços e custos.

/** Quanto cada freguês paga por produto (em moedas 🪙). */
export const PRICES = {
  verdura: 2,
  ovo: 2,
  fruta: 2,
  milho: 2,
  leite: 3,
  biofertilizante: 3,
  humus: 4,
  mel: 5,
};

/** Produtos que a banca aceita, na ordem em que aparecem. */
export const SELLABLE = Object.keys(PRICES);

/**
 * Coisas que dá para comprar com moedas.
 *  kind:  'melhoria' (deixa algo maior) ou 'automacao' (leva coisas sozinha de um lugar a outro)
 *  needs: lugares que precisam estar construídos antes
 *  bonus: { módulo: multiplicador } aplicado em capBonus (cisterna, bateria, bolsa de gás)
 *  auto:  { res, from, to, every, upTo, reserve }
 *         a cada `every` segundos leva 1 `res` da primeira origem que tiver (deixando `reserve`)
 *         para o próximo destino que tiver menos de `upTo` guardado.
 *         A entrega conta como a ligação normal (mantém a Saúde do Sítio).
 */
export const UPGRADES = [
  {
    id: 'carrinho',
    kind: 'melhoria',
    icon: '🛒',
    name: 'Carrinho maior',
    desc: 'A Manu passa a levar 30 coisas no carrinho, em vez de 20.',
    cost: 20,
    needs: [],
    capacity: 30,
  },
  {
    id: 'cisterna-maior',
    kind: 'melhoria',
    icon: '🛢️',
    name: 'Caixa d’água extra',
    desc: 'Uma caixa ao lado da cisterna: cabe 50% mais água da chuva para a seca.',
    cost: 30,
    needs: ['cisterna'],
    bonus: { cisterna: 1.5 },
  },
  {
    id: 'bateria-maior',
    kind: 'melhoria',
    icon: '🔋',
    name: 'Bateria maior',
    desc: 'Guarda 50% mais energia do sol para a bomba d’água e para a casa à noite.',
    cost: 30,
    needs: ['painel'],
    bonus: { painel: 1.5 },
  },
  {
    id: 'bolsa-maior',
    kind: 'melhoria',
    icon: '♨️',
    name: 'Bolsa de gás maior',
    desc: 'A bolsa do biodigestor guarda 50% mais biogás, e menos gás sobra para queimar.',
    cost: 25,
    needs: ['biodigestor'],
    bonus: { biodigestor: 1.5 },
  },
  {
    id: 'balde-restos',
    kind: 'automacao',
    icon: '🪣',
    name: 'Balde de restos',
    desc: 'Os restos da cozinha vão sozinhos para o comedouro das galinhas.',
    cost: 25,
    needs: [],
    auto: { res: 'restos', from: ['casa'], to: ['galinheiro'], every: 8, upTo: 3 },
  },
  {
    id: 'bica-biodigestor',
    kind: 'automacao',
    icon: '🚰',
    name: 'Bica da cisterna',
    desc: 'Um cano leva água da cisterna para o biodigestor sempre que lá falta.',
    cost: 30,
    needs: ['cisterna', 'biodigestor'],
    auto: { res: 'agua', from: ['cisterna'], to: ['biodigestor'], every: 6, upTo: 4, reserve: 4 },
  },
  {
    id: 'rampa-esterco',
    kind: 'automacao',
    icon: '🛝',
    name: 'Rampa de esterco',
    desc: 'O esterco do curral e do galinheiro desce por uma rampa até o biodigestor.',
    cost: 40,
    needs: ['biodigestor'],
    auto: { res: 'esterco', from: ['vaca', 'galinheiro'], to: ['biodigestor'], every: 8, upTo: 4 },
  },
  {
    id: 'cano-biofert',
    kind: 'automacao',
    icon: '🧪',
    name: 'Cano de biofertilizante',
    desc: 'O biofertilizante desce por um cano até a horta e a roça, revezando.',
    cost: 40,
    needs: ['biodigestor', 'milharal'],
    auto: { res: 'biofertilizante', from: ['biodigestor'], to: ['horta', 'milharal'], every: 8, upTo: 3 },
  },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
