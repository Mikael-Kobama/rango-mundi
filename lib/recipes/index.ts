import { AFRICA } from "./africa";
import { AMERICAS } from "./americas";
import { ASIA } from "./asia";
import { EUROPE } from "./europe";
import { OCEANIA } from "./oceania";
import type { Recipe } from "./types";

export type { Recipe } from "./types";

// A ordem aqui não importa: o dia escolhe a receita por um passo embaralhado (ver lib/daily.ts).
export const RECIPES: Recipe[] = [...EUROPE, ...ASIA, ...AFRICA, ...AMERICAS, ...OCEANIA];

// "nome|quantidade" -> { name, amount }
export function parseIngredient(line: string): { name: string; amount: string } {
  const [name, amount = ""] = line.split("|");
  return { name, amount };
}
