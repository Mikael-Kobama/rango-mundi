// Gera lib/countries.generated.ts a partir do world-atlas (mesmos polígonos que o mapa desenha).
// Rode de novo (npm run gen) se trocar a fonte do mapa.
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";
import { geoArea, geoCentroid } from "d3-geo";
import { countries } from "countries-list";
import isoCountries from "i18n-iso-countries";

const topo = JSON.parse(readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"));
const names = new Intl.DisplayNames(["pt-BR"], { type: "region" });

// país com ilhas (França com a Guiana, EUA com o Alasca...): o centroide do país inteiro cai no meio do nada,
// então a gente usa só o maior pedaço de terra.
function mainLandCentroid(f) {
  if (f.geometry.type === "Polygon") return [geoCentroid(f), geoArea(f)];
  let best = null;
  let bestArea = -1;
  for (const coords of f.geometry.coordinates) {
    const piece = { type: "Feature", geometry: { type: "Polygon", coordinates: coords } };
    const area = geoArea(piece);
    if (area > bestArea) {
      bestArea = area;
      best = piece;
    }
  }
  return [geoCentroid(best), geoArea(f)];
}

const out = [];
for (const f of feature(topo, topo.objects.countries).features) {
  const a2 = f.id ? isoCountries.numericToAlpha2(String(f.id).padStart(3, "0")) : undefined;
  const info = a2 && countries[a2];
  if (!a2 || !info || info.continent === "AN") continue; // sem código ISO (Kosovo...) ou Antártida
  const [[lon, lat], area] = mainLandCentroid(f);
  out.push({
    id: String(f.id).padStart(3, "0"),
    a2,
    name: names.of(a2),
    continent: info.continent,
    lon: +lon.toFixed(1),
    lat: +lat.toFixed(1),
    area: +(area * 1e4).toFixed(2), // estereorradianos x 10^4: só serve pra decidir o tamanho do rótulo
  });
}
out.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

const body = `// GERADO por scripts/gen-countries.mjs, não edite na mão.
export type Continent = "AF" | "AS" | "EU" | "NA" | "OC" | "SA";
export type Country = { id: string; a2: string; name: string; continent: Continent; lon: number; lat: number; area: number };

export const COUNTRIES: Country[] = ${JSON.stringify(out, null, 1).replace(/\n\s+/g, " ").replace(/\[ /, "[\n  ").replace(/ \}, \{/g, " },\n  {")};
`;
writeFileSync("lib/countries.generated.ts", body);
console.log(out.length, "países");
