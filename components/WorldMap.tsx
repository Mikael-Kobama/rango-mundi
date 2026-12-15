"use client";

import { useEffect, useRef } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { geoGraticule, geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { COUNTRIES, type Continent, type Country } from "../lib/countries.generated";
import {
  CONTINENTS,
  WORLD,
  hemisphereView,
  inBBox,
  WRAP,
  regionByKey,
  type BBox,
  type Hemisphere,
} from "../lib/geo-views";

// Paleta de atlas impresso: mar suave, terra cor de papel, destaque em ocre, resposta em vermelho-tomate.
const COLOR = {
  sea: "#c9ddd8",
  seaFar: "#b4cdc8", // mar do hemisfério que não é o da resposta
  grid: "rgba(43,33,26,0.10)",
  equator: "#a8432a",
  far: "#e6dcc3", // outros continentes
  near: "#ecd9a6", // mesmo continente, fora do recorte
  hi: "#e3a93b", // dentro do recorte
  answer: "#c8432b",
  border: "rgba(43,33,26,0.55)",
  label: "#2b211a",
  halo: "rgba(255,250,240,0.9)",
} as const;

const BASE = geoMercator().scale(1000).translate([0, 0]); // 1 rad = 1000 unidades; o zoom é só ctx.scale
// Path2D só existe no navegador: o "componente de cliente" também roda no servidor na hora de montar a página.
let graticule: Path2D | undefined;
function getGraticule() {
  graticule ??= new Path2D(geoPath(BASE)(geoGraticule().step([30, 30]).extent([[-180, -80], [180, 80]])()) ?? "");
  return graticule;
}
const MAX_K = 20;
const WRAP_X = (WRAP * Math.PI * 1000) / 180; // 360° em unidades do mapa: onde o mundo "repete" à direita

const BY_ID = new Map<string, Country>(COUNTRIES.map((c) => [c.id, c]));
type Shape = { country: Country; path: Path2D };
let shapesPromise: Promise<Shape[]> | undefined;

// O arquivo de 50m (bem mais detalhado que o de 110m) só é baixado quando o mapa aparece.
function loadShapes(): Promise<Shape[]> {
  shapesPromise ??= import("world-atlas/countries-50m.json").then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology;
    const make = geoPath(BASE);
    return feature(topo, topo.objects.countries as GeometryCollection).features.flatMap((f) => {
      const country = BY_ID.get(String(f.id).padStart(3, "0"));
      const d = country && make(f as GeoPermissibleObjects);
      return country && d ? [{ country, path: new Path2D(d) }] : [];
    });
  });
  return shapesPromise;
}

// `answer` só vem preenchido quando o jogo acaba: aí o país da resposta acende em vermelho.
type View = { continent: Continent; hemisphere?: Hemisphere; region?: string; answer?: string };
type Cam = { x: number; y: number; k: number }; // centro (em unidades do BASE) e zoom

function targetBox({ continent, hemisphere, region }: View): BBox {
  const r = region ? regionByKey(region) : undefined;
  if (r) return r.bbox;
  if (hemisphere) return hemisphereView(continent, hemisphere);
  return continent ? CONTINENTS[continent].bbox : WORLD;
}

function camFor(box: BBox, w: number, h: number): Cam {
  const [west, south, east, north] = box;
  const [x1, y1] = BASE([west, Math.min(north, 80)])!;
  const y2 = BASE([west, Math.max(south, -80)])![1];
  // O x do Mercator é linear na longitude. Não dá pra projetar 212° direto (o d3 devolve -148°), então soma a largura.
  const x2 = x1 + ((east - west) * Math.PI * 1000) / 180;
  const k = Math.min(w / (x2 - x1), h / (y2 - y1)) * 0.88; // sobra uma margem em volta
  return { x: (x1 + x2) / 2, y: (y1 + y2) / 2, k: Math.min(k, MAX_K) };
}

const MARKERS = COUNTRIES.filter((c) => c.marker); // sem polígono nenhum no mapa de 50m

function markDot(ctx: CanvasRenderingContext2D, c: Country, fill: string, px: number, dx: number) {
  const [x, y] = BASE([c.lon, c.lat])!;
  ctx.beginPath();
  ctx.arc(x + dx, y, px * 4.5, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = COLOR.border;
  ctx.stroke();
}

function isHi(c: Country, v: View): boolean {
  if (c.continent !== v.continent) return false;
  const r = v.region ? regionByKey(v.region) : undefined;
  if (r) return inBBox(c.lon, c.lat, r.bbox);
  if (v.hemisphere === "EQ") return Math.abs(c.lat) <= 20;
  if (v.hemisphere) return c.lat >= 0 === (v.hemisphere === "N");
  return true;
}

function draw(ctx: CanvasRenderingContext2D, shapes: Shape[], cam: Cam, view: View, w: number, h: number, font: string) {
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = COLOR.sea;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.k, cam.k);
  ctx.translate(-cam.x, -cam.y);
  const px = 1 / cam.k; // 1 pixel de tela, em unidades do mapa

  // hemisfério revelado: o mar do lado errado fica mais fechado
  if (view.hemisphere === "N" || view.hemisphere === "S") {
    ctx.fillStyle = COLOR.seaFar;
    if (view.hemisphere === "N") ctx.fillRect(-1e5, 0, 2e5, 1e5);
    else ctx.fillRect(-1e5, -1e5, 2e5, 1e5);
  }

  ctx.lineWidth = px;
  ctx.strokeStyle = COLOR.grid;
  ctx.stroke(getGraticule());

  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(px * 0.8, 0.0004);
  ctx.strokeStyle = COLOR.border;
  const colorOf = (country: Country) =>
    country.a2 === view.answer
      ? COLOR.answer
      : isHi(country, view)
        ? COLOR.hi
        : country.continent === view.continent
          ? COLOR.near
          : COLOR.far;
  // Pacífico: a janela passa de 180°, então o mundo é desenhado de novo 360° à direita.
  const wraps = targetBox(view)[2] > 180;
  for (const dx of wraps ? [0, WRAP_X] : [0]) {
    ctx.save();
    ctx.translate(dx, 0);
    for (const { country, path } of shapes) {
      ctx.fillStyle = colorOf(country);
      ctx.fill(path);
      ctx.stroke(path);
    }
    ctx.restore();
  }

  // Países pequenos demais pra aparecer como terra (Maldivas, Tuvalu...): ganham uma bolinha.
  if (view.hemisphere || view.region) {
    ctx.lineWidth = px;
    for (const { country } of shapes) {
      if (country.area >= 0.3 || !country.sovereign || !isHi(country, view)) continue;
      markDot(ctx, country, colorOf(country), px, wraps && country.lon < 0 ? WRAP_X : 0);
    }
    for (const country of MARKERS) if (isHi(country, view)) markDot(ctx, country, colorOf(country), px, wraps && country.lon < 0 ? WRAP_X : 0);
  }

  if (view.hemisphere) {
    ctx.strokeStyle = COLOR.equator;
    ctx.lineWidth = px * 1.6;
    ctx.setLineDash([px * 7, px * 5]);
    ctx.beginPath();
    ctx.moveTo(-1e5, 0);
    ctx.lineTo(1e5, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Nomes dos países do recorte, desenhados na tela (texto não pode esticar junto com o mapa).
  if (view.region) {
    ctx.font = `600 12px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.5;
    const placed: [number, number, number, number][] = []; // retângulos já ocupados por outros nomes
    const biggestFirst = [...shapes].sort((p, q) => q.country.area - p.country.area);
    for (const { country } of biggestFirst) {
      if (!isHi(country, view)) continue;
      const widthPx = Math.sqrt(country.area / 1e4) * 1000 * cam.k * 0.9;
      const [bx0, by] = BASE([country.lon, country.lat])!;
      const bx = wraps && country.lon < 0 ? bx0 + WRAP_X : bx0;
      const sx = (bx - cam.x) * cam.k + w / 2;
      const sy = (by - cam.y) * cam.k + h / 2;
      if (widthPx < Math.max(16, country.name.length * 3) || sx < 0 || sx > w || sy < 0 || sy > h) continue;
      const half = ctx.measureText(country.name).width / 2 + 3;
      if (placed.some(([x1, y1, x2, y2]) => sx - half < x2 && sx + half > x1 && sy - 9 < y2 && sy + 9 > y1)) continue;
      placed.push([sx - half, sy - 9, sx + half, sy + 9]);
      ctx.strokeStyle = COLOR.halo;
      ctx.strokeText(country.name, sx, sy);
      ctx.fillStyle = COLOR.label;
      ctx.fillText(country.name, sx, sy);
    }
  }
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a: Cam, b: Cam, t: number): Cam => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  k: Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * t), // zoom proporcional, não linear
});

const ZOOM_MS = 1200;
const INTRO_MS = 500; // pausa no mapa-múndi antes do primeiro zoom

type Props = View & {
  /** true = pula a animação (jogo restaurado ou já terminado) */
  instant?: boolean;
  label: string;
  className?: string;
};

export function WorldMap({ continent, hemisphere, region, answer, instant, label, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cam = useRef<Cam | null>(null);
  const first = useRef(true);
  const size = useRef({ w: 0, h: 0 });
  const redraw = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;

    let cancelled = false;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const view: View = { continent, hemisphere, region, answer };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wasFirst = first.current;
    first.current = false;

    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const { width, height } = el.getBoundingClientRect();
      size.current = { w: width, h: height };
      el.width = Math.round(width * dpr);
      el.height = Math.round(height * dpr);
    };

    loadShapes().then((shapes) => {
      if (cancelled) return;
      fit();
      const { w, h } = size.current;
      const font = getComputedStyle(el).fontFamily || "sans-serif";
      const paint = () => cam.current && draw(ctx, shapes, cam.current, view, size.current.w, size.current.h, font);
      redraw.current = paint;

      const to = camFor(targetBox(view), w, h);
      const instantStart = wasFirst && instant;
      const from = cam.current ?? (instantStart ? to : camFor(WORLD, w, h));
      cam.current = from;
      paint();

      if (reduce || instantStart || (from.x === to.x && from.y === to.y && from.k === to.k)) {
        cam.current = to;
        paint();
        return;
      }

      const run = () => {
        const t0 = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - t0) / ZOOM_MS);
          cam.current = mix(from, to, ease(t));
          paint();
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      };
      if (wasFirst) timer = setTimeout(run, INTRO_MS);
      else run();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [continent, hemisphere, region, answer, instant]);

  // Se a janela mudar de tamanho, redesenha na hora (sem animar).
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const { width, height } = el.getBoundingClientRect();
      if (!cam.current || (width === size.current.w && height === size.current.h)) return;
      const dpr = window.devicePixelRatio || 1;
      size.current = { w: width, h: height };
      el.width = Math.round(width * dpr);
      el.height = Math.round(height * dpr);
      redraw.current?.();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      className={`block aspect-[4/3] w-full ${className ?? ""}`}
    />
  );
}
