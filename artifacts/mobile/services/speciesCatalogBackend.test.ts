import assert from 'node:assert/strict';

import { conditionSpeciesToCatalogItem, speciesSlug } from './speciesCatalogBackend';
import type { FishAiConditionSpecies } from './fishAiConditions';

assert.equal(speciesSlug('Achigan à grande bouche'), 'achigan-a-grande-bouche');

const species: FishAiConditionSpecies = {
  speciesKey: 'gbif:2394563',
  taxonKey: '2394563',
  scientificName: 'Micropterus salmoides',
  displayNameFr: 'Achigan à grande bouche',
  displayNameEn: 'Largemouth bass',
  commonNames: ['Largemouth bass'],
  family: 'Centrarchidae',
  habitats: ['freshwater'],
  waterTypes: ['fresh'],
  maxLengthCm: 75,
  maxWeightKg: 10,
  rarityBase: 'common',
  techniques: ['spinnerbait'],
  habitatTextFr: 'Lacs, etangs et rivieres lentes.',
  techniqueTextFr: 'Spinnerbait, shad et jerkbait.',
  descriptionFr: 'Carnassier nord-americain tres recherche.',
  imageUrl: 'https://example.com/fish.jpg',
  score: 82,
  evidence: {
    observedCount: 0,
    gbifCount: 24,
    confidence: 'high',
    source: 'gbif',
  },
};

const item = conditionSpeciesToCatalogItem(species);
assert.equal(item.id, 'gbif:2394563');
assert.equal(item.name, 'Achigan à grande bouche');
assert.equal(item.waterType, 'fresh');
assert.equal(item.maxLengthCm, 75);
assert.equal(item.imageUrl, 'https://example.com/fish.jpg');

console.log('speciesCatalogBackend tests passed');
