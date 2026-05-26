import { buildFishSpotFeatureCollection, buildWaterZoneFeatureCollection } from './fishMapEngine';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const spot = {
  id: 'osm-way-7',
  name: 'Canal QA',
  lat: 43.4,
  lng: 5.05,
  distanceKm: 1.2,
  score: 84,
  confidence: 76,
  kind: 'canal',
  waterLabel: 'Canal',
  species: [],
  factors: [],
  sourceLineage: ['osm:way:7', 'inat:observation:12'],
  source: 'osm',
};

const collection = buildFishSpotFeatureCollection([spot]);
const props = collection.features[0]?.properties;

assert(props?.confidence === 76, 'feature should include confidence for map styling');
assert(props?.waterKind === 'canal', 'feature should include water kind');
assert(props?.sourceCount === 2, 'feature should include source count');
assert(props?.sortKey === 84.76, 'sort key should include confidence as a stable tie-breaker');

const zoneCollection = buildWaterZoneFeatureCollection([
  {
    ...spot,
    id: 'osm-way-pond',
    kind: 'pond',
    waterGeometry: [
      { lat: 43.4, lng: 5.05 },
      { lat: 43.4, lng: 5.06 },
      { lat: 43.41, lng: 5.06 },
      { lat: 43.41, lng: 5.05 },
      { lat: 43.4, lng: 5.05 },
    ],
  },
  {
    ...spot,
    id: 'osm-way-river',
    kind: 'river',
    waterGeometry: [
      { lat: 43.42, lng: 5.01 },
      { lat: 43.43, lng: 5.04 },
    ],
  },
]);

assert(zoneCollection.features.length === 2, 'water zones should be generated from spot geometry');
assert(zoneCollection.features[0]?.geometry.type === 'Polygon', 'closed water geometry should render as a filled polygon');
assert(zoneCollection.features[1]?.geometry.type === 'LineString', 'linear water geometry should render as a line zone');
assert(zoneCollection.features[0]?.properties.id === 'osm-way-pond', 'zone feature should keep the spot id for selection');
