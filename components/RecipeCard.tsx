import type { GameState } from "../lib/game";

type Props = {
  state: GameState;
  countryName: string;
  countdown: string;
  copied: boolean;
  onShare: () => void;
};

// Tela final: ganhando ou perdendo, a receita inteira aparece aqui.
export function RecipeCard({ state, countryName, countdown, copied, onShare }: Props) {
  const result = state.result!;
  const won = state.status === "won";

  return (
    <section className="drop-shadow-[4px_4px_0_rgb(0_0_0/0.45)]">
      <div className="pixel-corners bg-cream-shade p-1">
        <div className="pixel-corners bg-cream px-5 py-6 text-ink">
          <p className={`text-center text-[13px] leading-relaxed ${won ? "text-herb" : "text-tomato"}`}>
            {won ? `ACERTOU EM ${state.wrong + 1}/${state.maxLives}!` : "AS VIDAS ACABARAM!"}
          </p>
          <p className="mt-3 text-center text-[10px] leading-relaxed">
            O PAÍS ERA <span className="text-tomato">{countryName.toUpperCase()}</span>
          </p>

          <h2 className="mt-6 text-center text-[14px] leading-relaxed">{result.dish.toUpperCase()}</h2>

          <h3 className="mt-6 mb-3 flex items-center gap-2 text-[9px] text-tomato">
            <span className="h-1 flex-1 bg-cream-shade" />
            INGREDIENTES
            <span className="h-1 flex-1 bg-cream-shade" />
          </h3>
          <ul className="space-y-2.5 text-[9px] leading-relaxed">
            {result.ingredients.map((ing) => (
              <li key={ing.name}>
                <span className="text-tomato">{ing.amount || "—"}</span> {ing.name}
              </li>
            ))}
          </ul>

          <h3 className="mt-6 mb-3 flex items-center gap-2 text-[9px] text-tomato">
            <span className="h-1 flex-1 bg-cream-shade" />
            MODO DE FAZER
            <span className="h-1 flex-1 bg-cream-shade" />
          </h3>
          <ol className="space-y-3 text-[9px] leading-[1.9]">
            {result.steps.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="text-tomato">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="mt-5 flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={onShare}
          className="cursor-pointer bg-gold px-5 py-3 text-[11px] text-ink shadow-[4px_4px_0_var(--color-ink)] hover:brightness-110 active:translate-x-1 active:translate-y-1 active:shadow-none"
        >
          {copied ? "COPIADO!" : "COMPARTILHAR"}
        </button>
        <p className="text-center text-[9px] leading-loose text-cream-shade">
          PRÓXIMO RANGO EM
          <br />
          <span className="text-[13px] text-gold">{countdown}</span>
        </p>
      </div>
    </section>
  );
}
