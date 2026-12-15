"use client";

import { useId, useMemo, useState } from "react";
import { Flag } from "./Flag";
import { sfx } from "../lib/sfx";
import { COUNTRIES, type Country } from "../lib/countries.generated";

// "São Tomé" == "sao tome": sem acento e sem maiúscula, pra digitar sem sofrer.
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const SEARCHABLE = COUNTRIES.filter((c) => c.sovereign).map((c) => ({ c, key: norm(c.name) }));

type Props = {
  /** países já chutados (códigos), pra sumirem da lista */
  guessed: string[];
  disabled?: boolean;
  onGuess: (a2: string) => void;
};

export function GuessBox({ guessed, disabled, onGuess }: Props) {
  const [text, setText] = useState("");
  const [cursor, setCursor] = useState(0);
  const [open, setOpen] = useState(false);
  const listId = useId();

  const matches = useMemo<Country[]>(() => {
    const q = norm(text);
    if (!q) return [];
    const free = SEARCHABLE.filter(({ c }) => !guessed.includes(c.a2));
    const starts = free.filter(({ key }) => key.startsWith(q));
    const contains = free.filter(({ key }) => !key.startsWith(q) && key.includes(q));
    return [...starts, ...contains].slice(0, 6).map(({ c }) => c);
  }, [text, guessed]);

  const pick = (c: Country) => {
    setText("");
    setCursor(0);
    setOpen(false);
    sfx.pick();
    onGuess(c.a2);
  };

  // Enter: usa o item destacado; se só digitou o nome inteiro, também vale.
  const submit = () => {
    const exact = matches.find((c) => norm(c.name) === norm(text));
    const target = exact ?? matches[cursor];
    if (target) pick(target);
  };

  return (
    <div className="relative">
      <div className="flex gap-2">
        <input
          type="text"
          role="combobox"
          aria-expanded={open && matches.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && matches[cursor] ? `${listId}-${cursor}` : undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          disabled={disabled}
          placeholder="Qual país é esse?"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setCursor(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setCursor((i) => Math.min(i + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setCursor((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="min-w-0 flex-1 rounded-xl border-2 border-ink/20 bg-card px-4 py-3 text-base text-ink shadow-inner placeholder:text-ink-soft/60 focus:border-tomato focus:outline-none disabled:opacity-40"
        />
        <button
          type="button"
          onClick={submit}
          disabled={disabled || matches.length === 0}
          className="cursor-pointer rounded-xl bg-tomato px-5 font-semibold text-card shadow-[0_3px_0_#8f2f1d] transition enabled:hover:brightness-110 enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:cursor-default disabled:opacity-40"
        >
          Chutar
        </button>
      </div>

      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-ink/15 bg-card shadow-lg"
        >
          {matches.map((c, i) => (
            <li
              key={c.a2}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === cursor}
              // mousedown (e não click) pra rodar antes do blur do input fechar a lista
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c);
              }}
              onMouseEnter={() => setCursor(i)}
              className={`cursor-pointer px-4 py-2.5 ${i === cursor ? "bg-mustard/40" : ""}`}
            >
              <Flag a2={c.a2} className="mr-2.5 align-[-2px]" />
              {c.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
