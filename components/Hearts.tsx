// Coração de 7x6 pixels, desenhado por texto. X = pixel pintado.
const HEART = [
  ".XX.XX.",
  "XXXXXXX",
  "XXXXXXX",
  ".XXXXX.",
  "..XXX..",
  "...X...",
];

const PATH = HEART.flatMap((row, y) =>
  [...row].flatMap((ch, x) => (ch === "X" ? [`M${x} ${y}h1v1h-1z`] : [])),
).join("");

type Props = { total: number; lost: number };

export function Hearts({ total, lost }: Props) {
  return (
    <ul className="flex gap-1.5" aria-label={`${total - lost} vidas restantes de ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const gone = i >= total - lost; // as vidas somem da direita pra esquerda
        const justLost = gone && i === total - lost; // a última que caiu: faz o "tum"
        return (
          <li key={i}>
            <svg
              viewBox="0 0 7 6"
              shapeRendering="crispEdges"
              className={`h-5 w-6 ${gone ? "fill-cream-shade/20" : "fill-tomato"} ${
                justLost ? "motion-safe:animate-beat" : ""
              }`}
              aria-hidden="true"
            >
              <path d={PATH} />
            </svg>
          </li>
        );
      })}
    </ul>
  );
}
