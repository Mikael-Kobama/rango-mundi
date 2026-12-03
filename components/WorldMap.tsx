"use client";

import { useEffect, useRef } from "react";
import type { MultiPoint } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import world from "world-atlas/countries-110m.json";
import { COUNTRIES, type Continent, type Country } from "../lib/countries.generated";
import {
  CONTINENTS,
  WORLD,
  hemisphereView,
  inBBox,
  regionByKey,
  type BBox,
  type Hemisphere,
} from "../lib/geo-views";

// Tamanho do canvas em pixels "de verdade". O CSS estica ele com image-rendering: pixelated.
const W = 176;
const H = 132;
const PAD = 6;

const FRAMES = 8; // quadros do zoom
const FRAME_MS = 90; // ~11 quadros por segundo
const INTRO_MS = 500; // pausa no mapa-múndi antes do primeiro zoom

// Paleta fechada: depois de desenhar, cada pixel é puxado pra cor mais próxima daqui.
// É isso que tira o "borrado" do vetor e deixa com cara de 8-bit.
const PALETTE = {
  sea: "#1d3b57",
  seaDark: "#132a3f",
  dim: "#34443a",
  mid: "#7a6330",
  hi: "#f2c04a",
  border: "#12100e",
  equator: "#e0482f",
} as const;
type Tone = "dim" | "mid" | "hi";

const RGB = Object.values(PALETTE).map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]);

const BY_ID = new Map<string, Country>(COUNTRIES.map((c) => [c.id, c]));
const topology = world as unknown as Topology;
const SHAPES = feature(topology, topology.objects.countries as GeometryCollection).features.flatMap((f) => {
  const country = BY_ID.get(String(f.id).padStart(3, "0"));
  return country ? [{ shape: f as GeoPermissibleObjects, country }] : []; // sem país no jogo (Antártida...): nem desenha
});

// `answer` só vem preenchido quando o jogo acaba: aí o país da resposta acende em vermelho.
type View = { continent: Continent; hemisphere?: Hemisphere; region?: string; answer?: string };

function targetOf({ continent, hemisphere, region }: View): BBox {
  const r = region ? regionByKey(region) : undefined;
  if (r) return r.bbox;
  if (hemisphere) return hemisphereView(continent, hemisphere);
  return CONTINENTS[continent].bbox;
}

function toneOf(c: Country, v: View): Tone {
  if (c.continent !== v.continent) return "dim";
  const r = v.region ? regionByKey(v.region) : undefined;
  if (r) return inBBox(c.lon, c.lat, r.bbox) ? "hi" : "mid";
  if (v.hemisphere) return c.lat >= 0 === (v.hemisphere === "N") ? "hi" : "mid";
  return "hi";
}

function snapToPalette(ctx: CanvasRenderingContext2D) {
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let best = 0;
    let bestDist = Infinity;
    for (let p = 0; p < RGB.length; p++) {
      const dr = d[i] - RGB[p][0];
      const dg = d[i + 1] - RGB[p][1];
      const db = d[i + 2] - RGB[p][2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }
    d[i] = RGB[best][0];
    d[i + 1] = RGB[best][1];
    d[i + 2] = RGB[best][2];
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function drawFrame(ctx: CanvasRenderingContext2D, bbox: BBox, view: View) {
  const [w, s, e, n] = bbox;
  const corners: MultiPoint = {
    type: "MultiPoint",
    coordinates: [
      [w, Math.max(s, -80)],
      [e, Math.min(n, 80)],
    ],
  };
  const projection = geoMercator().fitExtent(
    [
      [PAD, PAD],
      [W - PAD, H - PAD],
    ],
    corners,
  );
  const path = geoPath(projection, ctx);
  const equatorY = Math.round(projection([0, 0])![1]);

  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(0, 0, W, H);

  // hemisfério revelado: o lado errado do mar escurece
  if (view.hemisphere) {
    ctx.fillStyle = PALETTE.seaDark;
    if (view.hemisphere === "N") ctx.fillRect(0, equatorY, W, H - equatorY);
    else ctx.fillRect(0, 0, W, equatorY);
  }

  ctx.lineWidth = 1;
  ctx.strokeStyle = PALETTE.border;
  for (const { shape, country } of SHAPES) {
    ctx.beginPath();
    path(shape);
    ctx.fillStyle = country.a2 === view.answer ? PALETTE.equator : PALETTE[toneOf(country, view)];
    ctx.fill();
    ctx.stroke();
  }

  if (view.hemisphere) {
    ctx.strokeStyle = PALETTE.equator;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, equatorY + 0.5);
    ctx.lineTo(W, equatorY + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  snapToPalette(ctx);
}

const lerp = (a: BBox, b: BBox, t: number): BBox => a.map((v, i) => v + (b[i] - v) * t) as BBox;

type Props = View & {
  /** true = pula a animação (jogo restaurado ou já terminado) */
  instant?: boolean;
  label: string;
  className?: string;
};

export function WorldMap({ continent, hemisphere, region, answer, instant, label, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef<BBox>(instant ? targetOf({ continent, hemisphere, region }) : WORLD);
  const first = useRef(true);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const view: View = { continent, hemisphere, region, answer };
    const to = targetOf(view);
    const from = current.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const skip = reduce || (first.current && instant) || from.every((v, i) => v === to[i]);
    const wasFirst = first.current;
    first.current = false;

    if (skip) {
      current.current = to;
      drawFrame(ctx, to, view);
      return;
    }

    drawFrame(ctx, from, view); // mostra o ponto de partida enquanto espera
    let frame = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      frame += 1;
      const box = lerp(from, to, frame / FRAMES);
      current.current = box;
      drawFrame(ctx, box, view);
      if (frame < FRAMES) timer = setTimeout(step, FRAME_MS);
    };
    timer = setTimeout(step, wasFirst ? INTRO_MS : 0);
    return () => clearTimeout(timer);
  }, [continent, hemisphere, region, answer, instant]);

  return (
    <canvas
      ref={canvas}
      width={W}
      height={H}
      role="img"
      aria-label={label}
      className={`aspect-[4/3] w-full [image-rendering:pixelated] ${className ?? ""}`}
    />
  );
}
