type Props = { total: number; lost: number };

// Cada vida é um tomate. Os perdidos viram um tomate apagadinho com um "x".
export function Hearts({ total, lost }: Props) {
  return (
    <ul className="flex gap-1" aria-label={`${total - lost} vidas restantes de ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const gone = i >= total - lost; // as vidas somem da direita pra esquerda
        const justLost = gone && i === total - lost;
        return (
          <li key={i} className={justLost ? "motion-safe:animate-thud" : ""}>
            <svg viewBox="0 0 28 28" className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true">
              <ellipse cx="14" cy="16.5" rx="11" ry="10" fill={gone ? "#d9cdb6" : "#c8432b"} />
              {!gone && <ellipse cx="10" cy="12.5" rx="3" ry="2" fill="#fff" opacity="0.28" transform="rotate(-25 10 12.5)" />}
              <path
                d="M14 7.5c-1.5-1-3.8-1-5.2.3 1.6.1 2.6.6 3.3 1.5-1.4-.2-2.8.2-3.7 1.2 1.6-.1 2.9.2 3.8.9.5-.9 1-2.2 1.8-3.9zm0 0c1.5-1 3.8-1 5.2.3-1.6.1-2.6.6-3.3 1.5 1.4-.2 2.8.2 3.7 1.2-1.6-.1-2.9.2-3.8.9-.5-.9-1-2.2-1.8-3.9z"
                fill={gone ? "#b8ab92" : "#5f7a3a"}
              />
              {gone && (
                <path d="M10 14l8 8M18 14l-8 8" stroke="#8d7f68" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </svg>
          </li>
        );
      })}
    </ul>
  );
}
