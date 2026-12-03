"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { COUNTRIES } from "../lib/countries.generated";
import { CONTINENTS, HEMISPHERES, regionByKey } from "../lib/geo-views";
import type { GameState } from "../lib/game";
import { sfx } from "../lib/sfx";
import { GuessBox } from "./GuessBox";
import { Hearts } from "./Hearts";
import { RecipeCard } from "./RecipeCard";
import { WorldMap } from "./WorldMap";

const SAVE_KEY = "rango:v1";
const MUTE_KEY = "rango:mudo";
const SLOTS = 8; // 2 do começo + 6 vidas perdidas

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

function Chip({ label, value, hint, fresh }: { label: string; value?: string; hint: string; fresh: boolean }) {
  return (
    <div
      className={`pixel-corners flex-1 basis-28 px-2.5 py-2 ${
        value ? "bg-gold text-ink" : "bg-ink text-cream-shade/60"
      } ${fresh ? "motion-safe:animate-pop" : ""}`}
    >
      <p className="text-[7px] leading-relaxed opacity-70">{label}</p>
      <p className="mt-1 text-[9px] leading-relaxed">{value ? value.toUpperCase() : `??? (${hint})`}</p>
    </div>
  );
}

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
          const parts = ["+1 INGREDIENTE"];
          newFresh.push(`ing:${next.clues.ingredients.length - 1}`);
          if (next.clues.hemisphere && !state.clues.hemisphere) {
            parts.push("HEMISFÉRIO + ZOOM");
            newFresh.push("hemi");
          }
          if (next.clues.region && !state.clues.region) {
            parts.push("REGIÃO + ZOOM");
            newFresh.push("region");
          }
          sfx.wrong();
          setTimeout(() => (newFresh.length > 1 ? sfx.zoom() : sfx.reveal()), 350);
          setNews(`ERROU! ${parts.join(" · ")}`);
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
      <main className="grid min-h-dvh place-items-center px-4 text-center text-[10px] leading-loose">
        {error ? (
          <p className="text-tomato">A COZINHA FECHOU.<br />RECARREGUE A PÁGINA.</p>
        ) : (
          <p className="text-gold motion-safe:animate-blink">ESQUENTANDO A PANELA...</p>
        )}
      </main>
    );
  }

  const { clues } = state;
  const playing = state.status === "playing";
  const wrongGuesses = state.guesses.slice(0, state.wrong);
  const region = clues.region ? regionByKey(clues.region) : undefined;
  const mapLabel = [
    CONTINENTS[clues.continent].label,
    clues.hemisphere && HEMISPHERES[clues.hemisphere],
    region?.label,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 py-8">
      <header className="text-center">
        <h1 className="text-3xl leading-tight text-gold [text-shadow:4px_4px_0_var(--color-tomato)]">
          RANGO
          <br />
          MUNDI
        </h1>
        <p className="mt-5 text-[8px] leading-loose text-cream-shade">
          #{state.number} · ADIVINHE O PAÍS PELA RECEITA
        </p>
      </header>

      <div className="flex items-center justify-between">
        <Hearts total={state.maxLives} lost={state.wrong} />
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={muted}
          className="cursor-pointer text-[9px] text-cream-shade hover:text-gold focus-visible:outline-2 focus-visible:outline-gold"
        >
          SOM: {muted ? "OFF" : "ON"}
        </button>
      </div>

      <div key={wobble} className={`flex flex-col gap-5 ${wobble ? "motion-safe:animate-wobble" : ""}`}>
        <section aria-label="Mapa">
          <div className="pixel-corners bg-cream-shade p-1">
            <div className="pixel-corners bg-ink p-1">
              <WorldMap
                continent={clues.continent}
                hemisphere={clues.hemisphere}
                region={clues.region}
                answer={state.result?.a2}
                instant={instant}
                label={`Mapa-múndi com zoom em: ${mapLabel}`}
              />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Chip label="CONTINENTE" value={CONTINENTS[clues.continent].label} hint="" fresh={false} />
            <Chip
              label="HEMISFÉRIO"
              value={clues.hemisphere && HEMISPHERES[clues.hemisphere].replace("Hemisfério ", "")}
              hint="3 ERROS"
              fresh={fresh.includes("hemi")}
            />
            <Chip label="REGIÃO" value={region?.label} hint="5 ERROS" fresh={fresh.includes("region")} />
          </div>
        </section>

        <section aria-label="Ingredientes">
          <h2 className="mb-3 text-[9px] text-cream-shade">INGREDIENTES</h2>
          <ul className="flex flex-wrap gap-2">
            {Array.from({ length: SLOTS }, (_, i) => {
              const name = clues.ingredients[i];
              return name ? (
                <li
                  key={i}
                  className={`pixel-corners bg-cream px-2.5 py-2 text-[9px] text-ink ${
                    fresh.includes(`ing:${i}`) ? "motion-safe:animate-pop" : ""
                  }`}
                >
                  {name}
                </li>
              ) : (
                <li
                  key={i}
                  aria-label="ingrediente escondido"
                  className="border-2 border-dashed border-cream-shade/30 px-3 py-1.5 text-[9px] text-cream-shade/30"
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
          <p className="min-h-8 text-[9px] leading-relaxed text-gold">
            {error ? (
              <span className="text-tomato">DEU RUIM NA COZINHA. TENTA DE NOVO.</span>
            ) : (
              (news ?? (state.wrong === 0 ? "7 VIDAS. CADA ERRO LIBERA UMA PISTA." : null))
            )}
          </p>
          {wrongGuesses.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {wrongGuesses.map((a2) => (
                <li key={a2} className="bg-tomato/20 px-2 py-1.5 text-[8px] text-tomato">
                  ✕ {NAME.get(a2)?.toUpperCase()}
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
        <p className="mt-auto pt-4 text-center text-[7px] leading-loose text-cream-shade/60">
          PRATO NOVO TODO DIA À MEIA-NOITE
          <br />
          (HORÁRIO DE BRASÍLIA)
        </p>
      )}
    </main>
  );
}
