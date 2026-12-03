// Uma receita do jogo.
//
// `ingredients` está na ORDEM DE REVELAÇÃO: o começo é genérico (sal, ovo, cebola...)
// e o fim é o que entrega o país. Cada item é "nome|quantidade":
//   - o jogo mostra só o nome, uma pista por vez (2 no início, +1 a cada vida perdida, até 8);
//   - no final do jogo aparece a lista inteira, com quantidades.
// Por isso: pelo menos 8 ingredientes, e os 2 primeiros não podem entregar o país.
export type Recipe = {
  a2: string; // código ISO do país (ex.: "IT")
  dish: string; // nome do prato
  region: string; // chave de REGIONS em lib/geo-views.ts
  ingredients: string[];
  steps: string[];
};
