# Rango Mundi

Um prato por dia. Adivinhe o país pela receita. Next.js (App Router) + Tailwind v4.

```bash
npm install
npm run dev   # http://localhost:3000
```

## Regras

7 vidas. Começa com o continente e 2 ingredientes. A cada vida perdida entra 1 ingrediente a mais (até 8).
Com 3 erros aparece o hemisfério (e o mapa dá zoom); com 5, a região (outro zoom, agora com o nome dos países).
No fim, ganhando ou perdendo, a receita inteira aparece. São 100 receitas, uma por país.

## Como funciona

- **Puzzle global por dia** (`lib/daily.ts`): igual pra todo mundo, vira à meia-noite de Brasília.
  Anda pela lista com um passo coprimo com o tamanho dela: nenhuma receita repete antes de todas saírem.
- **Servidor sem estado** (`lib/game.ts`, `app/api/play`): o navegador manda a lista de chutes e o servidor refaz a partida,
  devolvendo só as pistas liberadas. A resposta só sai quando o jogo acaba.
- **Mapa** (`components/WorldMap.tsx`): `world-atlas` 50m desenhado em canvas na resolução real da tela,
  uma câmera (centro + zoom) animada em 1,2 s. As janelas (continentes, regiões) ficam em `lib/geo-views.ts`.
- **Sons** (`lib/sfx.ts`): Web Audio, sem arquivos. Erro, zoom do hemisfério, zoom da região, acerto, derrota, pista nova.

## Receitas e MongoDB

As receitas são documentos JSON em `data/recipes/*.json`:

```json
{ "slug": "ht-arroz-de-feijao-preto", "country": "HT", "dish": "...", "region": "na-caribe",
  "ingredients": [{ "name": "Arroz", "amount": "2 xícaras" }, ...], "steps": ["..."] }
```

A ordem de `ingredients` é a ordem de revelação (do vago ao específico, mínimo 8).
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
e contém o centro do país, 8+ ingredientes. Receita inválida derruba a requisição em vez de virar um jogo quebrado.
Pra adicionar uma receita: inclua o documento no banco (ou no JSON); a ordem do sorteio é por `slug`.
Atenção: mudar a quantidade de receitas muda o sorteio dos dias seguintes.

## Produção

- Defina `GAME_SALT` (embaralha a ordem das receitas).
- `npm run gen` regenera `lib/countries.generated.ts` se trocar a fonte do mapa.
