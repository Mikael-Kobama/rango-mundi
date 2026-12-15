// Manda as receitas de data/recipes/*.json pro MongoDB (upsert por slug: pode rodar quantas vezes quiser).
//
//   MONGODB_URI="mongodb://localhost:27017" npm run seed
//   npm run seed -- --dry        # só confere os arquivos, não conecta em nada
//
// Depois disso, rode o app com a mesma MONGODB_URI e ele passa a ler do banco.
import { readFileSync, readdirSync } from "node:fs";

const dir = "data/recipes";
const docs = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));

const problems = [];
const seen = new Set();
for (const r of docs) {
  const bad = [];
  if (!/^[a-z0-9-]+$/.test(r.slug ?? "")) bad.push("slug");
  if (seen.has(r.slug)) bad.push("slug repetido");
  seen.add(r.slug);
  if (!/^[A-Z]{2}$/.test(r.country ?? "")) bad.push("country");
  if (!r.dish || !r.region) bad.push("dish/region");
  if (!Array.isArray(r.ingredients) || r.ingredients.length < 11) bad.push("ingredients (<11)");
  if (!Array.isArray(r.steps) || r.steps.length < 2) bad.push("steps");
  if (!r.time || !r.servings || !r.difficulty || !r.note) bad.push("time/servings/difficulty/note");
  if (bad.length) problems.push(`${r.slug ?? "?"}: ${bad.join(", ")}`);
}
if (problems.length) {
  console.error("Receitas com problema:\n" + problems.join("\n"));
  process.exit(1);
}
console.log(`${docs.length} receitas ok em ${dir}`);
if (process.argv.includes("--dry")) process.exit(0);

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Defina MONGODB_URI (ou use --dry).");
  process.exit(1);
}
const { MongoClient } = await import("mongodb");
const client = new MongoClient(uri);
try {
  await client.connect();
  const col = client.db(process.env.MONGODB_DB ?? "rangomundi").collection(process.env.MONGODB_COLLECTION ?? "recipes");
  await col.createIndex({ slug: 1 }, { unique: true });
  const res = await col.bulkWrite(docs.map((d) => ({ replaceOne: { filter: { slug: d.slug }, replacement: d, upsert: true } })));
  console.log(`inseridas: ${res.upsertedCount}, atualizadas: ${res.modifiedCount}`);
} finally {
  await client.close();
}
