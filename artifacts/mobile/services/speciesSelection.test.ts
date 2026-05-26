import {
  buildSpeciesForSpot,
  type SpeciesObservation,
  type SpeciesSelectionWaterFeature,
} from './speciesSelection';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const lakeRing = [
  { lat: 43, lng: 5 },
  { lat: 43, lng: 5.05 },
  { lat: 43.05, lng: 5.05 },
  { lat: 43.05, lng: 5 },
  { lat: 43, lng: 5 },
];

const lake: SpeciesSelectionWaterFeature = {
  id: 'osm-way-lake',
  lat: 43,
  lng: 5,
  kind: 'lake',
  waterGeometry: lakeRing,
};

const localObservations: SpeciesObservation[] = [
  { id: 1, taxonId: 101, lat: 43.01, lng: 5.01, commonName: 'Achigan a grande bouche', scientificName: 'Micropterus salmoides' },
  { id: 2, taxonId: 102, lat: 43.02, lng: 5.02, commonName: 'Carpe commune', scientificName: 'Cyprinus carpio' },
  { id: 3, taxonId: 103, lat: 43.03, lng: 5.03, commonName: 'Gardon', scientificName: 'Rutilus rutilus' },
  { id: 4, taxonId: 104, lat: 43.04, lng: 5.04, commonName: 'Rotengle', scientificName: 'Scardinius erythrophthalmus' },
  { id: 5, taxonId: 105, lat: 43.015, lng: 5.015, commonName: 'Tanche', scientificName: 'Tinca tinca' },
  { id: 6, taxonId: 106, lat: 43.025, lng: 5.025, commonName: 'Poisson-chat', scientificName: 'Ameiurus nebulosus' },
  { id: 7, taxonId: 107, lat: 44.2, lng: 6.2, commonName: 'Saumon eloigne', scientificName: 'Salmo salar' },
];

const species = buildSpeciesForSpot({
  spot: lake,
  observations: localObservations,
  targetSpecies: ['brochet', 'sandre'],
  speciesPhotos: {},
  scoreForSpecies: () => null,
});

assert(species.length === 6, 'all locally observed species should be kept instead of truncating to five');
assert(species.some((candidate) => candidate.scientificName === 'Micropterus salmoides'), 'local bass observation should be present');
assert(!species.some((candidate) => candidate.id === 'brochet'), 'profile species must not be invented without a local observation');
assert(!species.some((candidate) => candidate.scientificName === 'Salmo salar'), 'far away observations must not be attached to the spot');

const emptySpecies = buildSpeciesForSpot({
  spot: lake,
  observations: [],
  targetSpecies: ['brochet', 'perche', 'sandre'],
  speciesPhotos: {},
  scoreForSpecies: () => ({ score: 88 }),
});

assert(emptySpecies.length === 0, 'a spot without local fish evidence should not receive generic seasonal/profile fish');

const expectedSpecies = buildSpeciesForSpot({
  spot: lake,
  observations: [],
  targetSpecies: [],
  speciesPhotos: {},
  scoreForSpecies: () => null,
  expectedSpecies: [{
    speciesKey: 'local:cyprinus-carpio',
    scientificName: 'Cyprinus carpio',
    displayName: 'Common carp',
    commonNames: ['Common carp'],
    rarityTier: 'common',
    rarityScore: 12,
    evidenceBreakdown: {
      observedCount: 0,
      gbifCount: 0,
      obisCount: 0,
      userCatchCount: 0,
      habitatScore: 72,
      confidence: 'medium',
      evidence: ['habitat'],
    },
    sourceLineage: ['habitat:lake'],
  }],
});

assert(expectedSpecies.length === 1, 'expected species should fill spot when local observations are absent');
assert(expectedSpecies[0]?.scientificName === 'Cyprinus carpio', 'expected species scientific name should be preserved');
assert(expectedSpecies[0]?.evidence === 'regional', 'expected species should not be marked observed');
assert(expectedSpecies[0]?.observationCount === 0, 'expected species should not fake observation counts');
