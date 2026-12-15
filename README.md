# Rango Mundi

Um prato por dia. Adivinhe o país pela receita. Next.js (App Router) + Tailwind v4.

```bash
npm install
npm run dev   # http://localhost:3000
```

## Regras

9 vidas. Começa com o continente e 2 ingredientes. A cada vida perdida entra 1 ingrediente a mais; na última vida entram 2 de uma vez (11 no total).
Com 4 erros aparece o hemisfério (e o mapa dá zoom); com 6, a região (outro zoom, agora com o nome dos países).
Países cortados pela linha do Equador (Equador, Quênia, Uganda...) recebem a pista "Sobre o Equador" em vez de Norte/Sul.
No fim, ganhando ou perdendo, aparece a receita inteira, com bandeira, tempo, rendimento, dificuldade e uma curiosidade.
São 194 receitas, uma por país soberano (menos o Vaticano, que não tem cozinha própria; dá pra chutar, mas nunca é a resposta).

## Como funciona

- **Puzzle global por dia** (`lib/daily.ts`): igual pra todo mundo, vira à meia-noite de Brasília.
  Anda pela lista com um passo coprimo com o tamanho dela: nenhuma receita repete antes de todas saírem.
- **Servidor sem estado** (`lib/game.ts`, `app/api/play`): o navegador manda a lista de chutes e o servidor refaz a partida,
  devolvendo só as pistas liberadas. A resposta só sai quando o jogo acaba.
- **Países** (`scripts/gen-countries.mjs`): lista de soberanos (`world-countries`), territórios só aparecem no mapa. Nações pequenas demais pro mapa viram bolinha. Janelas do Pacífico passam de 180° e o mapa repete o mundo à direita.
- **Mapa** (`components/WorldMap.tsx`): `world-atlas` 50m desenhado em canvas na resolução real da tela,
  uma câmera (centro + zoom) animada em 1,2 s. As janelas (continentes, regiões) ficam em `lib/geo-views.ts`.
- **Sons** (`lib/sfx.ts`): Web Audio, sem arquivos. Erro, zoom do hemisfério, zoom da região, acerto, derrota, pista nova.

## Receitas e MongoDB

As receitas são documentos JSON em `data/recipes/*.json`:

```json
{ "slug": "ht-arroz-de-feijao-preto", "country": "HT", "dish": "...", "region": "na-caribe",
  "ingredients": [{ "name": "Arroz", "amount": "2 xícaras" }, ...], "steps": ["..."],
  "time": "1h", "servings": 4, "difficulty": "médio", "note": "curiosidade ou dica" }
```

A ordem de `ingredients` é a ordem de revelação (do vago ao específico, mínimo 11).
O jogo lê tudo por `RecipeRepository` (`lib/recipes/repository.ts`):

- sem `MONGODB_URI`: usa os JSON;
- com `MONGODB_URI`: usa o MongoDB (`MONGODB_DB`, padrão `rangomundi`; `MONGODB_COLLECTION`, padrão `recipes`).

Pra migrar:

```bash
npm run seed -- --dry                       # confere os arquivos
MONGODB_URI="mongodb://localhost:27017" npm run seed   # upsert por slug + índice único
MONGODB_URI="mongodb://localhost:27017" npm run dev
```

Toda receita lida (arquivo ou banco) passa por `lib/recipes/validate.ts`: país existe, região é do mesmo continente
e contém o centro do país, 11+ ingredientes, detalhes completos. Receita inválida derruba a requisição em vez de virar um jogo quebrado.
Pra adicionar uma receita: inclua o documento no banco (ou no JSON); a ordem do sorteio é por `slug`.
Atenção: mudar a quantidade de receitas muda o sorteio dos dias seguintes.

## Produção

- Defina `GAME_SALT` (embaralha a ordem das receitas).
- `npm run gen` regenera `lib/countries.generated.ts` se trocar a fonte do mapa.
