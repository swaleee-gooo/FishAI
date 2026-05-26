import { isWorldwideWaterTags, waterKindFromTags } from "./waterTags";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(isWorldwideWaterTags({ natural: "water", water: "lake" }), "lakes should be accepted");
assert(isWorldwideWaterTags({ waterway: "river" }), "rivers should be accepted");
assert(isWorldwideWaterTags({ waterway: "tidal_channel" }), "tidal channels should be accepted");
assert(isWorldwideWaterTags({ natural: "coastline" }), "coastlines should be accepted");
assert(isWorldwideWaterTags({ landuse: "reservoir" }), "reservoirs should be accepted");
assert(!isWorldwideWaterTags({ water: "swimming_pool" }), "swimming pools should be rejected");
assert(!isWorldwideWaterTags({ amenity: "fountain" }), "fountains should be rejected");

assert(waterKindFromTags({ natural: "coastline" }) === "coast", "coastline kind");
assert(waterKindFromTags({ waterway: "canal" }) === "canal", "canal kind");
assert(waterKindFromTags({ landuse: "reservoir" }) === "reservoir", "reservoir kind");
