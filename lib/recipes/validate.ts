import { COUNTRIES } from "../countries.generated";
import { REGIONS, inBBox } from "../geo-views";
import type { Recipe } from "./types";

const BY_A2 = new Map(COUNTRIES.map((c) => [c.a2, c]));
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Lista de problemas de um documento (vazia = ok). Vale pra qualquer fonte: arquivo, Mongo, seed. */
export function recipeProblems(doc: unknown): string[] {
  const r = doc as Partial<Recipe> | null;
  if (!r || typeof r !== "object") return ["não é um objeto"];
  const out: string[] = [];
  if (!isStr(r.slug) || !/^[a-z0-9-]+$/.test(r.slug)) out.push("slug inválido");
  if (!isStr(r.dish)) out.push("sem dish");
  const country = isStr(r.country) ? BY_A2.get(r.country) : undefined;
  if (!country) out.push(`país desconhecido: ${r.country}`);
  const region = REGIONS.find((x) => x.key === r.region);
  if (!region) out.push(`região desconhecida: ${r.region}`);
  else if (country) {
    if (region.continent !== country.continent) out.push("região de outro continente");
    if (!inBBox(country.lon, country.lat, region.bbox)) out.push("centro do país fora da janela da região");
  }
  if (!Array.isArray(r.ingredients) || r.ingredients.length < 11) out.push("precisa de 11+ ingredientes");
  else if (r.ingredients.some((i) => !i || !isStr(i.name) || typeof i.amount !== "string"))
    out.push("ingrediente mal formado");
  if (!isStr(r.time)) out.push("sem time");
  if (!Number.isInteger(r.servings) || (r.servings as number) < 1) out.push("servings inválido");
  if (!["fácil", "médio", "trabalhoso"].includes(r.difficulty as string)) out.push("difficulty inválida");
  if (!isStr(r.note) || (r.note as string).length < 30) out.push("note curta demais");
  if (!Array.isArray(r.steps) || r.steps.length < 2 || r.steps.some((s) => !isStr(s))) out.push("passos inválidos");
  return out;
}

/** Aceita só documentos válidos e devolve só os campos do jogo (ignora `_id` e afins do Mongo). */
export function toRecipe(doc: unknown): Recipe {
  const problems = recipeProblems(doc);
  if (problems.length) throw new Error(`receita inválida (${(doc as Recipe)?.slug ?? "?"}): ${problems.join("; ")}`);
  const r = doc as Recipe;
  return {
    slug: r.slug,
    country: r.country,
    dish: r.dish,
    region: r.region,
    ingredients: r.ingredients.map(({ name, amount }) => ({ name, amount })),
    steps: [...r.steps],
    time: r.time,
    servings: r.servings,
    difficulty: r.difficulty,
    note: r.note,
  };
}
