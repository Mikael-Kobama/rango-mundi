"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { COUNTRIES } from "../lib/countries.generated";
import { Flag } from "./Flag";
import { CONTINENTS, HEMISPHERES, regionByKey } from "../lib/geo-views";
import type { GameState } from "../lib/game";
import { sfx } from "../lib/sfx";
import { GuessBox } from "./GuessBox";
import { Hearts } from "./Hearts";
import { RecipeCard } from "./RecipeCard";
import { WorldMap } from "./WorldMap";

const SAVE_KEY = "rango:v1";
const MUTE_KEY = "rango:mudo";
const SLOTS = 11; // 2 do começo + 8 erros + 1 de bônus na última vida

const NAME = new Map(COUNTRIES.map((c) => [c.a2, c.name]));

async function post(guesses: string[], number?: number): Promise<GameState> {
  const res = await fetch("/api/play", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ guesses, number }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};

function save(state: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ number: state.number, guesses: state.guesses }));
  } catch {
    // sem localStorage o jogo funciona igual, só não lembra do progresso se recarregar
  }
}

function Tag({ label, value, hint, fresh }: { label: string; value?: string; hint: string; fresh: boolean }) {
  return (
    <div
      className={`flex-1 basis-28 rounded-lg px-3 py-2 ${
        value
          ? "bg-mustard/30 text-ink ring-1 ring-mustard/60"
          : "border border-dashed border-ink/25 text-ink-soft"
      } ${fresh ? "motion-safe:animate-fade" : ""}`}
    >
      <p className="text-[11px] font-medium tracking-wide uppercase opacity-70">{label}</p>
      <p className={value ? "font-display text-base font-semibold" : "font-hand text-lg leading-tight"}>
        {value ?? hint}
      </p>
    </div>
  );
}

const TILTS = [-2.2, 1.6, -1.1, 2.4, -1.7, 1.2, -2.6, 1.9];

export function Game() {
  const [state, setState] = useState<GameState | null>(null);
  const [instant, setInstant] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [muted, setMuted] = useState(false);
  const [news, setNews] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  const [wobble, setWobble] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const renewing = useRef(false);

  // Ao abrir: lê o que esse navegador já jogou hoje e pede pro servidor refazer a partida.
  useEffect(() => {
    let saved: { number?: number; guesses?: string[] } | null = null;
    try {
      const isMuted = localStorage.getItem(MUTE_KEY) === "1";
      setMuted(isMuted);
      sfx.setMuted(isMuted);
      saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null");
    } catch {}

    post(Array.isArray(saved?.guesses) ? saved.guesses : [], saved?.number)
      .then((s) => {
        setInstant(s.guesses.length > 0); // já tinha jogado: o mapa vai direto pro zoom certo
        setState(s);
        save(s);
      })
      .catch(() => setError(true));
  }, []);

  // Relógio: contagem regressiva e virada do dia (meia-noite de Brasília).
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!state || now < state.resetsAt || renewing.current) return;
    renewing.current = true;
    post([])
      .then((s) => {
        setInstant(false);
        setNews(null);
        setFresh([]);
        setState(s);
        save(s);
      })
      .catch(() => {})
      .finally(() => {
        renewing.current = false;
      });
  }, [now, state]);

  const guess = useCallback(
    async (a2: string) => {
      if (!state || pending || state.status !== "playing") return;
      setPending(true);
      setError(false);
      try {
        const next = await post([...state.guesses, a2], state.number);
        const lostLife = next.wrong > state.wrong;
        const newFresh: string[] = [];

        if (next.status === "won") {
          sfx.win();
          setNews(null);
        } else if (next.status === "lost") {
          sfx.lose();
          setNews(null);
        } else if (lostLife) {
          const added = next.clues.ingredients.length - state.clues.ingredients.length;
          const parts = [added > 1 ? "última vida: dois ingredientes de uma vez" : "mais um ingrediente"];
          for (let n = state.clues.ingredients.length; n < next.clues.ingredients.length; n++) newFresh.push(`ing:${n}`);
          if (next.clues.hemisphere && !state.clues.hemisphere) {
            parts.push("hemisfério liberado");
            newFresh.push("hemi");
          }
          if (next.clues.region && !state.clues.region) {
            parts.push("região liberada");
            newFresh.push("region");
          }
          sfx.wrong();
          const hemi = newFresh.includes("hemi");
          const reg = newFresh.includes("region");
          setTimeout(() => (reg ? sfx.region() : hemi ? sfx.hemisphere() : sfx.reveal()), 380);
          setNews(`Errou! ${parts.join(" e ").replace(/^./, (c) => c.toUpperCase())}.`);
        }

        if (lostLife) setWobble((k) => k + 1);
        setFresh(newFresh);
        setState(next);
        save(next);
      } catch {
        setError(true);
      } finally {
        setPending(false);
      }
    },
    [state, pending],
  );

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sfx.setMuted(next);
    try {
      localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {}
  };

  const share = async () => {
    if (!state) return;
    const won = state.status === "won";
    const squares = state.guesses
      .map((_, i) => (won && i === state.guesses.length - 1 ? "🟩" : "🟥"))
      .join("");
    const text = `Rango Mundi #${state.number}\n🍽️ ${won ? state.wrong + 1 : "X"}/${state.maxLives}\n${squares}\n${window.location.origin}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // pessoa cancelou o compartilhamento: tudo bem
    }
  };

  if (!state) {
    return (
      <main className="grid min-h-dvh place-items-center px-4 text-center">
        {error ? (
          <p className="font-display text-xl">A cozinha fechou por um instante. Recarregue a página.</p>
        ) : (
          <p className="font-hand text-3xl text-ink-soft">Esquentando a panela...</p>
        )}
      </main>
    );
  }

  const { clues } = state;
  const playing = state.status === "playing";
  const wrongGuesses = state.guesses.slice(0, state.wrong);
  const region = clues.region ? regionByKey(clues.region) : undefined;
  const mapLabel = [CONTINENTS[clues.continent].label, clues.hemisphere && HEMISPHERES[clues.hemisphere], region?.label]
    .filter(Boolean)
    .join(", ");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-5 py-8">
      <header className="text-center">
        <h1 className="font-display text-5xl font-bold tracking-tight text-tomato [font-variation-settings:'SOFT'_100,'WONK'_1]">
          Rango Mundi
        </h1>
        <p className="mt-1 font-hand text-2xl text-ink-soft">
          prato nº {state.number} · de que país é essa receita?
        </p>
      </header>

      <div className="flex items-center justify-between">
        <Hearts total={state.maxLives} lost={state.wrong} />
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={muted}
          className="shrink-0 cursor-pointer rounded-full px-3 py-1 text-sm whitespace-nowrap text-ink-soft underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-tomato"
        >
          <span aria-hidden="true">{muted ? "🔇" : "🔊"}</span>
          <span className="sr-only sm:not-sr-only sm:ml-1.5">{muted ? "som desligado" : "som ligado"}</span>
        </button>
      </div>

      <div key={wobble} className={`flex flex-col gap-6 ${wobble ? "motion-safe:animate-shake" : ""}`}>
        <section aria-label="Mapa">
          <div className="relative -rotate-[0.6deg] rounded-md bg-card p-2.5 shadow-[0_14px_28px_-14px_rgb(60_40_20/0.45)]">
            <div className="relative overflow-hidden rounded-sm ring-1 ring-ink/15">
              <WorldMap
                continent={clues.continent}
                hemisphere={clues.hemisphere}
                region={clues.region}
                answer={state.result?.a2}
                instant={instant}
                label={`Mapa-múndi com zoom em: ${mapLabel}`}
              />
            </div>
            <span
              className="absolute -top-2 left-1/2 hidden h-5 w-20 -translate-x-1/2 rotate-2 bg-mustard/60 sm:block"
              aria-hidden="true"
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Tag label="Continente" value={CONTINENTS[clues.continent].label} hint="" fresh={false} />
            <Tag
              label="Hemisfério"
              value={clues.hemisphere && HEMISPHERES[clues.hemisphere].replace("Hemisfério ", "")}
              hint="com 3 erros"
              fresh={fresh.includes("hemi")}
            />
            <Tag label="Região" value={region?.label} hint="com 5 erros" fresh={fresh.includes("region")} />
          </div>
        </section>

        <section aria-label="Ingredientes">
          <h2 className="mb-2 font-hand text-2xl text-olive">Na despensa tem...</h2>
          <ul className="flex flex-wrap gap-2.5">
            {Array.from({ length: SLOTS }, (_, i) => {
              const name = clues.ingredients[i];
              const tilt = TILTS[i % TILTS.length];
              return name ? (
                <li
                  key={i}
                  style={{ "--tilt": `${tilt}deg`, transform: `rotate(${tilt}deg)` } as React.CSSProperties}
                  className={`rounded-sm bg-card px-3.5 py-2 text-[15px] font-medium shadow-[0_2px_0_rgb(0_0_0/0.06),0_8px_14px_-8px_rgb(60_40_20/0.4)] ring-1 ring-ink/10 ${
                    fresh.includes(`ing:${i}`) ? "motion-safe:animate-drop" : ""
                  }`}
                >
                  {name}
                </li>
              ) : (
                <li
                  key={i}
                  aria-label="ingrediente escondido"
                  className="rounded-sm border border-dashed border-ink/20 px-3.5 py-2 text-[15px] text-ink/25"
                >
                  ?
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {playing ? (
        <section className="flex flex-col gap-3">
          <GuessBox guessed={state.guesses} disabled={pending} onGuess={guess} />
          <p className="min-h-6 text-[15px] text-ink-soft">
            {error ? (
              <span className="text-tomato">Deu ruim na cozinha. Tenta de novo.</span>
            ) : (
              (news ?? (state.wrong === 0 ? "São 9 vidas. Cada erro libera uma pista." : null))
            )}
          </p>
          {wrongGuesses.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {wrongGuesses.map((a2) => (
                <li key={a2} className="rounded-full bg-tomato/10 px-3 py-1 text-sm text-tomato line-through decoration-tomato/50">
                  <Flag a2={a2} className="mr-1.5 align-[-1px]" />
                  {NAME.get(a2)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <RecipeCard
          state={state}
          countryName={NAME.get(state.result!.a2) ?? state.result!.a2}
          countdown={clock(state.resetsAt - now)}
          copied={copied}
          onShare={share}
        />
      )}

      {playing && (
        <p className="mt-auto pt-4 text-center text-sm text-ink-soft/80">
          Prato novo todo dia à meia-noite (horário de Brasília).
        </p>
      )}
    </main>
  );
}
