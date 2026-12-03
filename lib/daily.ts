import { createHash } from "node:crypto";
import { RECIPES, type Recipe } from "./recipes";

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

export type Today = { number: number; recipe: Recipe; resetsAt: number };

/**
 * Receita do dia: igual pra todo mundo (é um jogo diário, tipo Termo; não depende de IP).
 * Anda pela lista de "passo em passo" com um passo coprimo com o tamanho dela,
 * então nenhuma receita repete antes de todas terem saído, e a ordem não é a do arquivo.
 */
export function today(now = new Date()): Today {
  const { y, m, d, secsSinceMidnight } = spClock(now);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);

  const seed = createHash("sha256").update(SALT).digest();
  const n = RECIPES.length;
  const coprimes = Array.from({ length: n }, (_, i) => i + 1).filter((s) => gcd(s, n) === 1);
  const step = coprimes[seed.readUInt32BE(4) % coprimes.length];
  const start = seed.readUInt32BE(0) % n;
  const index = (((start + step * (dayNumber - LAUNCH_DAY)) % n) + n) % n;

  const msLeft = (86_400 - secsSinceMidnight) * 1000 - now.getMilliseconds();
  return {
    number: dayNumber - LAUNCH_DAY + 1,
    recipe: RECIPES[index],
    resetsAt: now.getTime() + msLeft,
  };
}
