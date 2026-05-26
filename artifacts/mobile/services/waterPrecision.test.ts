import {
  chooseWaterAccessPoint,
  combineVerifiedWaterFeatures,
  isPointOnGeometry,
  isVerifiedOsmWaterTags,
  type VerifiedWaterFeature,
} from './waterPrecision';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function near(a: number, b: number, epsilon = 0.000001) {
  return Math.abs(a - b) <= epsilon;
}

const canalLine = [
  { lat: 43.402, lng: 5.03 },
  { lat: 43.402, lng: 5.08 },
];

const projectedLinePoint = chooseWaterAccessPoint({
  center: { lat: 43.407, lng: 5.055 },
  geometry: canalLine,
  isLinear: true,
});

assert(projectedLinePoint !== null, 'linear water should produce a precise access point');
assert(near(projectedLinePoint.lat, 43.402), 'linear access point should stay on the water line');
assert(near(projectedLinePoint.lng, 5.055), 'linear access point should be the nearest water coordinate');
assert(isPointOnGeometry(projectedLinePoint, canalLine, 0.000001), 'linear access point must be on known water geometry');

const pondRing = [
  { lat: 43.41, lng: 5.01 },
  { lat: 43.41, lng: 5.03 },
  { lat: 43.42, lng: 5.03 },
  { lat: 43.42, lng: 5.01 },
  { lat: 43.41, lng: 5.01 },
];

const shorelinePoint = chooseWaterAccessPoint({
  center: { lat: 43.407, lng: 5.023 },
  geometry: pondRing,
  isLinear: false,
});

assert(shorelinePoint !== null, 'area water should produce a precise shoreline point');
assert(near(shorelinePoint.lat, 43.41), 'area access point should use the nearest shoreline, not an abstract centroid');
assert(isPointOnGeometry(shorelinePoint, pondRing, 0.000001), 'area access point must be on known water geometry');

const verifiedWaters: VerifiedWaterFeature[] = [
  { id: 'osm-canal', lat: projectedLinePoint.lat, lng: projectedLinePoint.lng, source: 'osm' },
];

assert(
  combineVerifiedWaterFeatures([], verifiedWaters).length === 1,
  'verified OSM water features should remain eligible as spots'
);
assert(
  combineVerifiedWaterFeatures([
    { id: 'inat-average', lat: 43.41, lng: 5.045, source: 'inat' },
  ], []).length === 0,
  'observation-only coordinates must not become navigable spots without a water geometry'
);

assert(isVerifiedOsmWaterTags({ natural: 'water', water: 'lake' }), 'OSM lakes should be accepted globally');
assert(isVerifiedOsmWaterTags({ waterway: 'river' }), 'OSM rivers should be accepted globally');
assert(isVerifiedOsmWaterTags({ waterway: 'tidal_channel' }), 'tidal channels should be accepted for coastal regions');
assert(isVerifiedOsmWaterTags({ natural: 'coastline' }), 'coastline should be accepted for sea fishing regions');
assert(isVerifiedOsmWaterTags({ landuse: 'reservoir' }), 'reservoirs should be accepted globally');
assert(!isVerifiedOsmWaterTags({ water: 'swimming_pool' }), 'swimming pools must never become fishing spots');
assert(!isVerifiedOsmWaterTags({ amenity: 'fountain' }), 'fountains must never become fishing spots');
