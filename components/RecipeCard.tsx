import type { GameState } from "../lib/game";
import { Flag } from "./Flag";

type Props = {
  state: GameState;
  countryName: string;
  countdown: string;
  copied: boolean;
  onShare: () => void;
};

// Tela final: ganhando ou perdendo, a receita inteira aparece aqui, num cartão de caderno de receitas.
export function RecipeCard({ state, countryName, countdown, copied, onShare }: Props) {
  const result = state.result!;
  const won = state.status === "won";

  return (
    <section className="motion-safe:animate-fade">
      <article className="relative rounded-md bg-card px-6 pt-7 pb-8 shadow-[0_2px_0_rgb(0_0_0/0.05),0_14px_30px_-12px_rgb(60_40_20/0.35)] [background-image:repeating-linear-gradient(transparent_0_27px,rgb(95_122_58/0.13)_27px_28px)]">
        <span className="absolute inset-y-0 left-8 w-px bg-tomato/25" aria-hidden="true" />
        <div
          className={`absolute top-4 right-3 rounded-md border-[3px] px-2.5 py-1 font-display text-sm font-bold tracking-wide uppercase motion-safe:animate-stamp ${
            won ? "border-olive text-olive" : "border-tomato text-tomato"
          }`}
          style={{ transform: "rotate(-9deg)", opacity: 0.92 }}
        >
          {won ? `Acertou em ${state.wrong + 1}` : "Não foi dessa vez"}
        </div>

        <p className="font-hand text-xl text-ink-soft">{won ? "Boa! Esse prato é de..." : "Era de..."}</p>
        <p className="font-display text-3xl font-semibold text-tomato [font-variation-settings:'SOFT'_100,'WONK'_1]">
          {countryName}
          <Flag a2={result.a2} className="ml-3 h-6 w-9 bg-cover align-[2px]" />
        </p>
        <h2 className="mt-4 font-display text-2xl leading-tight font-semibold [font-variation-settings:'SOFT'_100]">
          {result.dish}
        </h2>

        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-soft">
          <span>{result.time}</span>
          <span aria-hidden="true">·</span>
          <span>rende {result.servings} {result.servings === 1 ? "porção" : "porções"}</span>
          <span aria-hidden="true">·</span>
          <span>{result.difficulty}</span>
        </p>

        <h3 className="mt-6 font-hand text-2xl text-olive">Ingredientes</h3>
        <ul className="mt-1 pl-4 leading-7">
          {result.ingredients.map((ing) => (
            <li key={ing.name} className="flex gap-2">
              <span className="w-28 shrink-0 text-right text-sm font-medium text-tomato">{ing.amount || "—"}</span>
              <span>{ing.name}</span>
            </li>
          ))}
        </ul>

        <h3 className="mt-6 font-hand text-2xl text-olive">Modo de fazer</h3>
        <ol className="mt-1 pl-4 leading-7">
          {result.steps.map((step, i) => (
            <li key={i} className="flex gap-2">
              <span className="w-6 shrink-0 text-right font-display font-semibold text-tomato">{i + 1}.</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 -rotate-1 rounded-sm bg-mustard/25 px-4 py-3 font-hand text-xl leading-snug text-ink shadow-[0_1px_0_rgb(0_0_0/0.06)]">
          {result.note}
        </p>
      </article>

      <div className="mt-6 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onShare}
          className="cursor-pointer rounded-full bg-ink px-6 py-3 font-semibold text-card shadow-[0_3px_0_#000] transition hover:brightness-125 active:translate-y-0.5 active:shadow-none"
        >
          {copied ? "Copiado!" : "Compartilhar resultado"}
        </button>
        <p className="text-center text-sm text-ink-soft">
          Próximo prato em <span className="font-display text-lg font-semibold text-ink tabular-nums">{countdown}</span>
        </p>
      </div>
    </section>
  );
}
