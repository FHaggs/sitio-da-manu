# 🌻 Sítio da Manu

Jogo 3D de navegador sobre um sítio sustentável e off-grid. A ideia central: **nada é lixo**.
O que sobra de um lugar alimenta o outro, e o objetivo é fechar os ciclos do sítio.

Feito com [three.js](https://threejs.org) + [Vite](https://vite.dev), sem nenhum arquivo 3D externo:
todos os modelos (a Manu, as galinhas, a casa…) são montados por código, em estilo low-poly.

## Como rodar

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install      # instala three.js, Vite e a fonte
npm run dev      # abre em http://localhost:5173
npm test         # testes da simulação (sem 3D)
npm run build    # gera a versão final em dist/
npm run preview  # testa a versão final
```

## Como jogar

| Comando | O que faz |
| --- | --- |
| `W A S D` ou setas | andar |
| clique no chão | andar até lá |
| clique num módulo (ou no balão dele) | ir até ele e abrir o painel |
| `E` ou `espaço` | abrir/fechar o painel do módulo mais perto |
| `C` / `V` | pegar tudo / entregar tudo (com o painel aberto) |
| `M` | janela dos ciclos |
| arrastar / rodinha | girar a câmera / zoom |

O **Diário da Manu** (canto superior direito) guia as missões, etapa por etapa.
A **Saúde do Sítio** (canto superior esquerdo) é a porcentagem de ligações ativas entre os
lugares já construídos: cada entrega liga um módulo ao outro e fica ativa por um dia e meio de jogo.
O jogo salva sozinho no navegador.

### Construir

Os terrenos demarcados com a placa **"construa aqui!"** viram construções de verdade.
Abra o painel do terreno, entregue o material que ele pede e clique no botão de construir:

| Construção | Material | O que dá |
| --- | --- | --- |
| 🌽 Milharal e capineira | 4 🟫 composto + 4 🍂 folhas | milho, capim e palha seca |
| 🪱 Minhocário | 4 🍂 folhas + 4 🍃 restos | húmus e minhocas |
| 🐄 Curral da Mimosa | 6 🌱 capim + 4 🌾 palha | leite e esterco |

O capim e a palha do curral vêm do milharal, então a ordem natural é: milharal, curral, minhocário
(o Diário segue essa ordem). Dá para construir antes da missão pedir: ela conta do mesmo jeito.
O terreno do pomar continua só demarcado (chega na etapa 5).

## Os ciclos da etapa 2

```
Horta ──🥬──▶ Cozinha ──🍃 restos──▶ Composteira ──🟫 composto──▶ Horta
                 ▲                        ▲    ▲
                🥚                       💩   🍂 folhas (Bosque)
                 │                        │
            Galinheiro ◀──🌿 Lemna── Aquário de Lemna ◀──💩 esterco──┘
                 ▲
                 └──🍃 restos (Cozinha / Horta)
```

* **Ciclo da Terra**: Horta → Cozinha → Composteira → Horta
* **Ciclo da Lemna**: Galinhas → Esterco → Lemna → Galinhas
* **Ciclo das Galinhas**: Cozinha → Galinhas → Composteira → Horta → Cozinha

## Os ciclos da etapa 3 (ciclo animal)

```
Capineira ──🌱 capim──▶ Mimosa ──🥛 leite──▶ Cozinha ──🍃 restos──▶ Minhocário ──🟤 húmus──▶ Horta
    ▲                     │                                            │    ▲
    └─────💩 esterco──────┘                                  🪱 minhocas │    └──💩 esterco (Mimosa ou galinhas)
                                                                       ▼
Milharal ───────────────────────────🌽 milho──────────────────────▶ Galinhas
Milharal ──🌾 palha──▶ Composteira
```

* **Ciclo do Capim**: Capineira → Mimosa → Esterco → Capineira
* **Ciclo do Húmus**: Cozinha → Minhocas → Horta → Cozinha
* **Ciclo da Mimosa**: Capineira → Mimosa → Cozinha → Minhocas → Galinhas → Capineira

Itens novos no carrinho: 🥛 leite, 🌽 milho, 🌱 capim, 🌾 palha, 🟤 húmus e 🪱 minhocas.

* **Mimosa** come capim do cocho e dá leite o dia todo. A cozinha faz queijo minas (2 🥛) e
  panqueca (🥬 + 🥚 + 🥛).
* **Minhocário**: as minhocas comem restos e esterco (2 comidas viram 1 húmus) e se multiplicam.
  As que sobram viram proteína para as galinhas.
* **Húmus** é o adubo mais forte: canteiro com húmus dá 4 verduras (com composto, 3).
* **Milharal**: esterco ou composto guardado lá aduba sozinho. Milho adubado dá 4 espigas e o
  capim adubado rebrota 2x mais rápido. Ao colher o milho, o pé seco vira palha, que substitui as folhas
  na composteira.
* **Bosque**: as árvores também aceitam composto e húmus. Árvores adubadas soltam folhas 1,5x mais
  rápido, e o composto que sobra não entope mais a composteira.

Subproduto parado vira problema: lixeira cheia para a cozinha, esterco acumulado suja o
galinheiro (menos ovos) e o curral (menos leite), composteira só com verde fica fedendo e
minhocário com comida demais de uma vez azeda. Nesses casos aparecem moscas. 🪰

## Estrutura

```
src/
  config/          dados do jogo (mexa aqui para balancear)
    modules.js       cada módulo: posição, entradas, saídas, tempos
    resources.js     itens do carrinho (nome e ícone)
    cycles.js        ligações e ciclos (Saúde do Sítio)
    missions.js      missões do Diário
    world.js         tamanho do mapa, trilhas
  sim/             simulação pura (roda no Node, sem 3D)
    Simulation.js    relógio, módulos, carrinho, entregas, salvar
    modules/         regras de cada módulo (Horta, Galinheiro, Lemna, Vaca, Minhocário…)
                     e o ConstructionSite (terreno esperando material para a obra)
  world/           tudo que é 3D
    Terrain.js, Sky.js, Decor.js
    models/          Manu, galinha e vaca
    views/           a vista 3D de cada módulo (BuildableView: terreno → construção)
  player/          Manu (movimento), câmera e controles
  ui/              interface em HTML (painel, carrinho, diário, avisos)
tests/             testes da simulação (npm test)
```

A simulação não sabe nada de 3D: os módulos em `sim/` só trocam números.
As vistas em `world/views/` leem esse estado e desenham.

## Como adicionar um módulo novo

1. **Dados**: adicione um item em `src/config/modules.js` (posição, `inputs`, `outputs`, tempos).
   Se ele usa um item novo, registre em `src/config/resources.js`.
2. **Regras**: crie a classe em `src/sim/modules/` estendendo `FarmModule`
   (implemente `tick`, `status`, `bubble`…) e registre em `src/sim/modules/index.js`.
3. **3D**: crie a vista em `src/world/views/` estendendo `ModuleView`
   (monte os objetos em `build`, anime em `update`) e registre em `src/world/views/index.js`.
4. **Ciclos e missões**: adicione as ligações em `src/config/cycles.js` e,
   se quiser, missões em `src/config/missions.js`.
   Se o módulo precisa ser construído pela Manu, dê a ele `build: { needs, label, tip, done }`
   e faça a vista estender `BuildableView` (monte a construção em `buildStructure`).
5. Rode `npm test` para ver se a economia continua de pé.

## Etapas

- [x] **1. Base jogável**: terreno, céu, dia e noite, Manu andando, câmera
- [x] **2. Primeiro ciclo**: horta, cozinha, galinheiro, composteira, bosque e aquário de Lemna;
      carrinho, painéis, ligações, Saúde do Sítio, missões e salvamento
- [x] **3. Ciclo animal**: minhocário, vaca leiteira, milharal e capineira; construções
- [ ] **4. Off-grid**: cisterna e chuva, estações, painel solar, biodigestor
- [ ] **5. Pomar e abelhas**: agrofloresta, polinização, galinhas no pomar
- [ ] **6. Progressão**: feira, moedas, construções, automações
- [ ] **7. Acabamento**: sons, partículas, tela inicial completa
