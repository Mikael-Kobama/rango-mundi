import { COUNTRIES, type Continent } from "./countries.generated";
import type { Hemisphere } from "./geo-views";
import { today } from "./daily";
import type { RecipeRepository } from "./recipes/repository";

export const MAX_LIVES = 7;
export const START_CLUES = 2; // ingredientes no começo
const MAX_CLUES = 8; // 2 + 6 vidas perdidas (a sétima encerra o jogo)
const HEMISPHERE_AT = 3; // vidas perdidas pra liberar o hemisfério
const REGION_AT = 5; // vidas perdidas pra liberar a região

const BY_A2 = new Map(COUNTRIES.map((c) => [c.a2, c]));

export type Clues = {
  continent: Continent;
  ingredients: string[];
  hemisphere?: Hemisphere;
  region?: string; // chave de REGIONS
};

export type GameState = {
  number: number; // "Rango Mundi #N"
  resetsAt: number;
  maxLives: number;
  wrong: number;
  status: "playing" | "won" | "lost";
  guesses: string[]; // chutes que o servidor aceitou, em ordem
  clues: Clues;
  // só vem quando o jogo acaba, nunca antes
  result?: {
    a2: string;
    dish: string;
    ingredients: { name: string; amount: string }[];
    steps: string[];
  };
};

/**
 * O servidor não guarda nada: recebe a lista de chutes e refaz a partida do zero.
 * Assim a resposta do dia só sai daqui quando o jogo termina de verdade.
 */
export async function play(
  rawGuesses: unknown,
  now = new Date(),
  forNumber?: number,
  repo?: RecipeRepository,
): Promise<GameState> {
  const { number, recipe, resetsAt } = await today(now, repo);
  const answer = BY_A2.get(recipe.country)!;

  const accepted: string[] = [];
  let wrong = 0;
  let status: GameState["status"] = "playing";

  // Chutes de um dia que já passou (aba aberta desde ontem) não valem pro puzzle de hoje.
  const sameDay = forNumber === undefined || forNumber === number;
  const list = Array.isArray(rawGuesses) && sameDay ? rawGuesses : [];
  for (const raw of list) {
    if (status !== "playing") break; // depois de ganhar/perder, o resto é ignorado
    const code = typeof raw === "string" ? raw.toUpperCase() : "";
    if (!BY_A2.has(code) || accepted.includes(code)) continue; // inválido ou repetido: não custa vida
    accepted.push(code);
    if (code === recipe.country) status = "won";
    else if (++wrong >= MAX_LIVES) status = "lost";
  }

  const shown = Math.min(START_CLUES + wrong, MAX_CLUES, recipe.ingredients.length);
  const clues: Clues = {
    continent: answer.continent,
    ingredients: recipe.ingredients.slice(0, shown).map((i) => i.name),
  };
  // Se o jogo acabou, o mapa mostra tudo (a região e o hemisfério fazem parte da "revelação" final).
  if (wrong >= HEMISPHERE_AT || status !== "playing") clues.hemisphere = answer.lat >= 0 ? "N" : "S";
  if (wrong >= REGION_AT || status !== "playing") clues.region = recipe.region;

  const state: GameState = { number, resetsAt, maxLives: MAX_LIVES, wrong, status, guesses: accepted, clues };
  if (status !== "playing") {
    state.result = {
      a2: recipe.country,
      dish: recipe.dish,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
    };
  }
  return state;
}
