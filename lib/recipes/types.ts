// Uma receita do jogo. É um documento puro (só JSON), pensado pra morar igual no arquivo e no MongoDB.
//
// `ingredients` está na ORDEM DE REVELAÇÃO: o começo é genérico (sal, ovo, cebola...)
// e o fim é o que entrega o país. O jogo mostra só o `name`, uma pista por vez
// (2 no início, +1 a cada vida perdida, +2 na última vida); no final aparece a lista toda com `amount`.
// Por isso: pelo menos 11 ingredientes (2 do começo + 8 erros + 1 extra na última vida), e os 2 primeiros não podem entregar o país.
export type Ingredient = { name: string; amount: string };

export type Recipe = {
  slug: string; // id estável e único (ex.: "it-lasanha"); define a ordem do sorteio do dia
  country: string; // código ISO do país (ex.: "IT")
  dish: string;
  region: string; // chave de REGIONS em lib/geo-views.ts
  ingredients: Ingredient[];
  steps: string[];
  // Detalhes que aparecem no cartão da receita, no fim do jogo.
  time: string; // "40 min", "1h30"
  servings: number;
  difficulty: "fácil" | "médio" | "trabalhoso";
  note: string; // curiosidade ou dica, uma ou duas frases, tom de bilhete escrito à mão
};
