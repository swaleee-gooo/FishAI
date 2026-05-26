import type { WaterKind } from "./types";

export type OsmTags = Record<string, string | undefined>;

const blockedValues = new Set([
  "swimming_pool",
  "wastewater",
  "decorative",
  "reflecting_pool",
  "fountain",
  "sewage",
  "salt_pool",
]);

const openWaterways = new Set([
  "river",
  "stream",
  "canal",
  "tidal_channel",
  "drain",
  "ditch",
]);

const waterAreas = new Set([
  "basin",
  "canal",
  "lagoon",
  "lake",
  "moat",
  "oxbow",
  "pond",
  "reservoir",
  "river",
  "salt",
  "tidal",
]);

export function isWorldwideWaterTags(tags: OsmTags): boolean {
  const values = [
    tags.water,
    tags.waterway,
    tags.leisure,
    tags.amenity,
    tags.landuse,
    tags.man_made,
    tags.natural,
  ].filter(Boolean);

  if (values.some((value) => blockedValues.has(String(value)))) return false;
  if (tags.covered === "yes" || tags.tunnel === "yes") return false;
  if (tags.natural === "coastline") return true;
  if (tags.natural === "water") return true;
  if (tags.landuse === "reservoir" || tags.landuse === "basin") return true;
  if (tags.water && waterAreas.has(tags.water)) return true;
  if (tags.waterway && openWaterways.has(tags.waterway)) return true;
  return false;
}

export function waterKindFromTags(tags: OsmTags): WaterKind {
  if (tags.natural === "coastline") return "coast";
  if (tags.landuse === "reservoir" || tags.water === "reservoir") return "reservoir";
  if (tags.water === "pond") return "pond";
  if (tags.water === "lake") return "lake";
  if (tags.waterway === "river") return "river";
  if (tags.waterway === "canal" || tags.waterway === "tidal_channel" || tags.water === "canal") return "canal";
  if (tags.waterway === "stream" || tags.waterway === "drain" || tags.waterway === "ditch") return "stream";
  return "water";
}
