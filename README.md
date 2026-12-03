# Rango Mundi

Um prato por dia. Adivinhe o país pela receita. Next.js (App Router) + Tailwind v4, tudo em 8-bit.

```bash
npm install
npm run dev   # http://localhost:3000
```

## Regras

7 vidas. Começa com o continente e 2 ingredientes. A cada vida perdida entra 1 ingrediente a mais (até 8).
Com 3 erros aparece o hemisfério (e o mapa dá zoom); com 5, a região (outro zoom, agora mostrando os países).
No fim, ganhando ou perdendo, a receita inteira aparece.

## Como funciona

- **Puzzle global por dia** (`lib/daily.ts`): igual pra todo mundo, vira à meia-noite de Brasília, como o Termo.
  Anda pela lista de receitas com um passo coprimo com o tamanho dela: nenhuma repete antes de todas saírem.
- **Servidor sem banco** (`lib/game.ts`, `app/api/play`): o navegador manda a lista de chutes e o servidor refaz a partida
  do zero, devolvendo só as pistas que já foram liberadas. A resposta só sai quando o jogo acaba.
  O progresso fica no `localStorage`.
- **Mapa** (`components/WorldMap.tsx`): polígonos do `world-atlas` desenhados num canvas de 176x132 com d3-geo,
  depois cada pixel é puxado pra uma paleta de 7 cores (some o serrilhado borrado, fica 8-bit de verdade).
  O zoom é a janela do mapa interpolada em 8 quadros. As janelas (continentes, regiões) ficam em `lib/geo-views.ts`.
- **Receitas** (`lib/recipes/*.ts`): 32 hoje. Os ingredientes vão do genérico ao específico, na ordem em que são revelados.

## Pra adicionar uma receita

1. Escolha o país e ache a chave da região em `lib/geo-views.ts` (o centro do país tem que cair dentro da janela da região).
2. Acrescente em `lib/recipes/<continente>.ts`: pelo menos 8 ingredientes (`"nome|quantidade"`), do vago ao específico.
3. Evite países colados no Equador (hemisfério ambíguo) e nomes de prato que entreguem o país.

## Pra produção

- Defina `GAME_SALT` (embaralha a ordem das receitas).
- `npm run gen` regenera `lib/countries.generated.ts` se trocar a fonte do mapa.
