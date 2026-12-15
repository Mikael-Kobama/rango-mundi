// Gera lib/countries.generated.ts a partir do world-atlas (mesmos polígonos que o mapa desenha).
// Rode de novo (npm run gen) se trocar a fonte do mapa.
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";
import { geoArea, geoCentroid } from "d3-geo";
import { countries } from "countries-list";
import isoCountries from "i18n-iso-countries";
import { createRequire } from "node:module";

const WC = createRequire(import.meta.url)("world-countries"); // independent: true = país soberano
const SOVEREIGN = new Set(WC.filter((c) => c.independent).map((c) => c.cca2));
SOVEREIGN.add("TW"); // Taiwan: governo próprio, entra no jogo (a lista da ONU não traz)
const LATLNG = new Map(WC.map((c) => [c.cca2, c.latlng]));

const topo = JSON.parse(readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"));
const names = new Intl.DisplayNames(["pt-BR"], { type: "region" });

// país com ilhas (França com a Guiana, EUA com o Alasca...): o centroide do país inteiro cai no meio do nada,
// então a gente usa só o maior pedaço de terra.
function latSpan(coords) {
  const lats = coords.flat(1).map((p) => p[1]);
  return [Math.min(...lats), Math.max(...lats)];
}

function mainLandCentroid(f) {
  if (f.geometry.type === "Polygon") return [geoCentroid(f), geoArea(f), latSpan(f.geometry.coordinates)];
  let best = null;
  let bestArea = -1;
  let bestSpan = [0, 0];
  for (const coords of f.geometry.coordinates) {
    const piece = { type: "Feature", geometry: { type: "Polygon", coordinates: coords } };
    const area = geoArea(piece);
    if (area > bestArea) {
      bestArea = area;
      best = piece;
      bestSpan = latSpan(coords);
    }
  }
  return [geoCentroid(best), geoArea(f), bestSpan];
}

const out = [];
for (const f of feature(topo, topo.objects.countries).features) {
  const a2 = f.id ? isoCountries.numericToAlpha2(String(f.id).padStart(3, "0")) : undefined;
  const info = a2 && countries[a2];
  if (!a2 || !info || info.continent === "AN") continue; // sem código ISO (Kosovo...) ou Antártida
  const [[lon, lat], area, [minLat, maxLat]] = mainLandCentroid(f);
  out.push({
    id: String(f.id).padStart(3, "0"),
    a2,
    name: names.of(a2),
    continent: info.continent,
    lon: +lon.toFixed(1),
    lat: +lat.toFixed(1),
    area: +(area * 1e4).toFixed(2), // estereorradianos x 10^4: só serve pra decidir o tamanho do rótulo
    sovereign: SOVEREIGN.has(a2),
    equator: (minLat < 0 && maxLat > 0 && Math.abs(lat) < 3.5) || a2 === "KI", // a linha do Equador passa por dentro do país
  });
}
// Algumas ilhas vêm como feature à parte com o mesmo código do país (ex.: Ilhas Ashmore e Cartier = AU): fica a maior.
const biggest = new Map();
for (const c of out) if (!biggest.has(c.a2) || c.area > biggest.get(c.a2).area) biggest.set(c.a2, c);
out.splice(0, out.length, ...biggest.values());

// Soberanos pequenos demais pro mapa de 50m: sem polígono, o mapa desenha um marcador.
const have = new Set(out.map((c) => c.a2));
for (const a2 of SOVEREIGN) {
  const info = countries[a2];
  const ll = LATLNG.get(a2);
  if (have.has(a2) || !info || !ll) continue;
  out.push({ id: a2, a2, name: names.of(a2), continent: info.continent, lon: +ll[1].toFixed(1), lat: +ll[0].toFixed(1), area: 0, sovereign: true, equator: false, marker: true });
}
out.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

const body = `// GERADO por scripts/gen-countries.mjs, não edite na mão.
export type Continent = "AF" | "AS" | "EU" | "NA" | "OC" | "SA";
export type Country = { id: string; a2: string; name: string; continent: Continent; lon: number; lat: number; area: number; sovereign: boolean; equator: boolean; marker?: boolean };

export const COUNTRIES: Country[] = ${JSON.stringify(out, null, 1).replace(/\n\s+/g, " ").replace(/\[ /, "[\n  ").replace(/ \}, \{/g, " },\n  {")};
`;
writeFileSync("lib/countries.generated.ts", body);
console.log(out.length, "países");
