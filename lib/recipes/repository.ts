import africa from "../../data/recipes/africa.json";
import americas from "../../data/recipes/americas.json";
import asia from "../../data/recipes/asia.json";
import europa from "../../data/recipes/europa.json";
import oceania from "../../data/recipes/oceania.json";
import type { Recipe } from "./types";
import { toRecipe } from "./validate";

/**
 * Tudo que o jogo precisa saber de onde vêm as receitas:
 * quantas existem e qual é a de posição `i` (ordenadas por slug, então a ordem é estável e igual em qualquer fonte).
 * Pra trocar de banco, basta implementar essa interface.
 */
export interface RecipeRepository {
  count(): Promise<number>;
  at(index: number): Promise<Recipe>;
}

/** Fonte padrão: os arquivos em data/recipes/*.json. Funciona sem banco nenhum. */
export class JsonRecipeRepository implements RecipeRepository {
  private readonly list: Recipe[];

  constructor(docs: unknown[] = [...europa, ...asia, ...africa, ...americas, ...oceania]) {
    this.list = docs.map(toRecipe).sort((a, b) => a.slug.localeCompare(b.slug));
    const dup = this.list.find((r, i) => i > 0 && r.slug === this.list[i - 1].slug);
    if (dup) throw new Error(`slug repetido: ${dup.slug}`);
  }

  async count() {
    return this.list.length;
  }

  async at(index: number) {
    return this.list[index];
  }
}

// Só o pedaço da API do driver que a gente usa. Facilita testar com uma coleção de mentira.
export type RecipeCollection = {
  countDocuments(): Promise<number>;
  find(): {
    sort(spec: { slug: 1 }): {
      skip(n: number): { limit(n: number): { toArray(): Promise<unknown[]> } };
    };
  };
};

/** Fonte MongoDB: coleção `recipes`, um documento por receita (mesmo formato do JSON; `_id` é ignorado). */
export class MongoRecipeRepository implements RecipeRepository {
  constructor(private readonly col: RecipeCollection) {}

  count() {
    return this.col.countDocuments();
  }

  async at(index: number) {
    const [doc] = await this.col.find().sort({ slug: 1 }).skip(index).limit(1).toArray();
    if (!doc) throw new Error(`sem receita na posição ${index}`);
    return toRecipe(doc);
  }
}

// ---------------------------------------------------------------------------------------------

let cached: Promise<RecipeRepository> | undefined;

/**
 * MONGODB_URI definida → usa o Mongo (MONGODB_DB, padrão "rangomundi"; MONGODB_COLLECTION, padrão "recipes").
 * Sem ela → usa os JSON. O resto do jogo não sabe a diferença.
 */
export function getRepository(): Promise<RecipeRepository> {
  cached ??= (async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) return new JsonRecipeRepository();
    const { MongoClient } = await import("mongodb");
    const client = new MongoClient(uri);
    await client.connect();
    const col = client.db(process.env.MONGODB_DB ?? "rangomundi").collection(process.env.MONGODB_COLLECTION ?? "recipes");
    return new MongoRecipeRepository(col as unknown as RecipeCollection);
  })().catch((e) => {
    cached = undefined; // tenta de novo na próxima requisição em vez de ficar preso no erro
    throw e;
  });
  return cached;
}
