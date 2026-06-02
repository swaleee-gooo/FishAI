import { filterSpeciesCatalog, SPECIES_CATALOG_ITEMS } from './speciesCatalogViewModel';

SPECIES_CATALOG_ITEMS satisfies Array<{
  id: string;
  name: string;
  scientificName: string;
  maxLengthCm: number;
  maxWeightKg: number;
  family: string;
  waterType: 'fresh' | 'salt' | 'both';
  color: string;
}>;

const brochet = filterSpeciesCatalog('bro', 'Tous');
const freshwater = filterSpeciesCatalog('', 'Eau douce');

brochet satisfies typeof SPECIES_CATALOG_ITEMS;
freshwater satisfies typeof SPECIES_CATALOG_ITEMS;
