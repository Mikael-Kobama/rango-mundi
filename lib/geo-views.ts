import type { Continent } from "./countries.generated";

// [oeste, sul, leste, norte], em graus. Cada "zoom" do mapa é só uma janela dessas.
export type BBox = [number, number, number, number];
// "EQ": o país é cortado pela linha do Equador (Equador, Quênia, Uganda...), então não existe "o" hemisfério dele.
export type Hemisphere = "N" | "S" | "EQ";

export const WORLD: BBox = [-180, -58, 180, 84];

export const CONTINENTS: Record<Continent, { label: string; bbox: BBox }> = {
  AF: { label: "África", bbox: [-28, -36, 62, 38] },
  AS: { label: "Ásia", bbox: [25, -11, 180, 78] },
  EU: { label: "Europa", bbox: [-25, 34, 45, 72] },
  NA: { label: "América do Norte", bbox: [-170, 6, -50, 75] },
  OC: { label: "Oceania", bbox: [112, -50, 212, 16] }, // passa de 180: o mapa repete o mundo à direita (ver WRAP)
  SA: { label: "América do Sul", bbox: [-83, -57, -33, 14] },
};

export const HEMISPHERES: Record<Hemisphere, string> = {
  N: "Hemisfério Norte",
  S: "Hemisfério Sul",
  EQ: "Sobre o Equador",
};

// O zoom do hemisfério é a janela do continente cortada na linha do Equador.
export function hemisphereView(continent: Continent, h: Hemisphere): BBox {
  const [w, s, e, n] = CONTINENTS[continent].bbox;
  if (h === "EQ") return [w, Math.max(s, -20), e, Math.min(n, 20)];
  return h === "N" ? [w, Math.max(s, 0), e, n] : [w, s, e, Math.min(n, 0)];
}

export type Region = { key: string; label: string; continent: Continent; bbox: BBox };

// Região = janela + continente. Um país "pertence" à região se for do mesmo continente
// e o centro da sua maior porção de terra cair dentro da janela (ver countriesInRegion).
export const REGIONS: Region[] = [
  { key: "europa-ocidental", label: "Europa Central e Ocidental", continent: "EU", bbox: [-11, 42, 25, 61] },
  { key: "europa-sul", label: "Sul da Europa", continent: "EU", bbox: [-10, 35, 30, 46] },
  { key: "europa-leste", label: "Leste Europeu", continent: "EU", bbox: [14, 44, 42, 58] },
  { key: "europa-norte", label: "Norte da Europa", continent: "EU", bbox: [4, 55, 32, 71] },
  { key: "asia-leste", label: "Leste Asiático", continent: "AS", bbox: [95, 20, 148, 50] },
  { key: "asia-sudeste", label: "Sudeste Asiático", continent: "AS", bbox: [92, -10, 142, 28] },
  { key: "asia-sul", label: "Sul da Ásia", continent: "AS", bbox: [60, 3, 93, 38] },
  { key: "asia-medio", label: "Oriente Médio", continent: "AS", bbox: [25, 12, 62, 43] },
  { key: "asia-central", label: "Ásia Central", continent: "AS", bbox: [46, 35, 90, 56] },
  { key: "africa-norte", label: "Norte da África", continent: "AF", bbox: [-18, 15, 37, 38] },
  { key: "africa-oeste", label: "África Ocidental", continent: "AF", bbox: [-18, 3, 16, 20] },
  { key: "africa-leste", label: "África Oriental", continent: "AF", bbox: [28, -12, 52, 18] },
  { key: "africa-sul", label: "África Central e Austral", continent: "AF", bbox: [8, -36, 42, 5] },
  { key: "na-norte", label: "Estados Unidos e Canadá", continent: "NA", bbox: [-170, 25, -52, 72] },
  { key: "na-central", label: "México e América Central", continent: "NA", bbox: [-118, 7, -80, 33] },
  { key: "na-caribe", label: "Caribe", continent: "NA", bbox: [-86, 10, -59, 28] },
  { key: "sa-andes", label: "Região Andina", continent: "SA", bbox: [-82, -45, -62, 13] },
  { key: "sa-sul", label: "Cone Sul", continent: "SA", bbox: [-75, -56, -45, -18] },
  { key: "sa-brasil", label: "Brasil e Guianas", continent: "SA", bbox: [-74, -18, -35, 12] },
  { key: "oc-australia", label: "Austrália", continent: "OC", bbox: [112, -45, 155, -9] },
  { key: "oc-pacifico", label: "Nova Zelândia e Pacífico", continent: "OC", bbox: [160, -48, 180, -5] },
  // ilhas e países que ficavam sem janela
  { key: "europa-atlantico", label: "Atlântico Norte", continent: "EU", bbox: [-27, 55, -5, 70] },
  { key: "europa-mediterraneo", label: "Mediterrâneo Oriental", continent: "EU", bbox: [28, 32, 38, 38] },
  { key: "asia-russia", label: "Rússia e Sibéria", continent: "AS", bbox: [30, 48, 180, 78] },
  { key: "africa-central", label: "África Central", continent: "AF", bbox: [4, -14, 32, 12] },
  { key: "africa-indico", label: "Ilhas do Oceano Índico", continent: "AF", bbox: [42, -27, 62, -3] },
  { key: "africa-atlantico", label: "Ilhas do Atlântico (África)", continent: "AF", bbox: [-30, 5, -10, 20] },
  { key: "oc-melanesia", label: "Melanésia e Timor", continent: "OC", bbox: [122, -22, 172, 2] },
  { key: "oc-micronesia", label: "Micronésia", continent: "OC", bbox: [128, -6, 212, 14] },
  { key: "oc-polinesia", label: "Polinésia", continent: "OC", bbox: [176, -30, 215, -5] },
];

export const regionByKey = (key: string): Region | undefined => REGIONS.find((r) => r.key === key);

/** Janelas que passam de 180° (Pacífico): o mundo se repete à direita, então -172° vale 188°. */
export const WRAP = 360;

export function inBBox(lon: number, lat: number, [w, s, e, n]: BBox): boolean {
  if (e > 180 && lon < w) lon += WRAP;
  return lon >= w && lon <= e && lat >= s && lat <= n;
}
