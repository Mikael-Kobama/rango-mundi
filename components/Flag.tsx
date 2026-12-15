// Bandeira em SVG (pacote flag-icons). Emoji de bandeira não aparece no Windows, SVG aparece em todo lugar.
export function Flag({ a2, className = "" }: { a2: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`fi fi-${a2.toLowerCase()} inline-block rounded-[3px] shadow-[0_0_0_1px_rgb(43_33_26/0.18)] ${className}`}
    />
  );
}
