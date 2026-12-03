import { createHash } from "node:crypto";
import { getRepository, type RecipeRepository } from "./recipes/repository";
import type { Recipe } from "./recipes/types";

const TZ = "America/Sao_Paulo";

// Sal só pra ninguém prever a ordem das receitas lendo o repositório.
// Em produção: defina GAME_SALT nas variáveis de ambiente.
const SALT = process.env.GAME_SALT ?? "dev-salt-troque-em-producao";

// Dia 1 do jogo (meia-noite de São Paulo). O "#N" mostrado ao jogador sai daqui.
const LAUNCH_DAY = Math.floor(Date.UTC(2026, 11, 1) / 86_400_000);

function spClock(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    y: get("year"),
    m: get("month"),
    d: get("day"),
    secsSinceMidnight: get("hour") * 3600 + get("minute") * 60 + get("second"),
  };
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * Posição da receita do dia numa lista de `n`. Pura, pra poder testar sem banco.
 * Anda de "passo em passo" com um passo coprimo com `n`: nenhuma repete antes de todas saírem.
 */
export function pickIndex(n: number, daysSinceLaunch: number, salt = SALT): number {
  const seed = createHash("sha256").update(salt).digest();
  const coprimes = Array.from({ length: n }, (_, i) => i + 1).filter((s) => gcd(s, n) === 1);
  const step = coprimes[seed.readUInt32BE(4) % coprimes.length];
  const start = seed.readUInt32BE(0) % n;
  return (((start + step * daysSinceLaunch) % n) + n) % n;
}

export type Today = { number: number; recipe: Recipe; resetsAt: number };

// A receita do dia não muda até a virada: guarda em memória pra não bater no banco a cada chute.
const memo = new Map<string, Recipe>();

/** Receita do dia: igual pra todo mundo (é um jogo diário, tipo Termo; não depende de IP). */
export async function today(now = new Date(), repo?: RecipeRepository): Promise<Today> {
  const { y, m, d, secsSinceMidnight } = spClock(now);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const msLeft = (86_400 - secsSinceMidnight) * 1000 - now.getMilliseconds();

  const key = `${dayNumber}`;
  let recipe = repo ? undefined : memo.get(key);
  if (!recipe) {
    const r = repo ?? (await getRepository());
    recipe = await r.at(pickIndex(await r.count(), dayNumber - LAUNCH_DAY));
    if (!repo) {
      if (memo.size > 3) memo.clear();
      memo.set(key, recipe);
    }
  }
  return { number: dayNumber - LAUNCH_DAY + 1, recipe, resetsAt: now.getTime() + msLeft };
}
