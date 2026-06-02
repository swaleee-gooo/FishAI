export type SpeciesFilter = 'À proximité' | 'Tous' | 'Eau douce' | 'Eau salé';

export interface SpeciesCatalogItem {
  id: string;
  speciesKey?: string | null;
  taxonKey?: string | null;
  name: string;
  scientificName: string;
  maxLengthCm: number;
  maxWeightKg: number;
  family: string;
  waterType: 'fresh' | 'salt' | 'both';
  color: string;
  imageUrl?: string | null;
  habitat?: string | null;
  technique?: string | null;
  description?: string | null;
  rarity?: string | null;
  activeSeasons?: string[];
  commonNames?: string[];
  sourceLineage?: string[];
}

export const SPECIES_CATALOG_ITEMS: SpeciesCatalogItem[] = [
  {
    id: 'brochet',
    name: 'Brochet',
    scientificName: 'Esox lucius',
    maxLengthCm: 120,
    maxWeightKg: 15,
    family: 'Carnassier',
    waterType: 'fresh',
    color: '#88AE9A',
  },
  {
    id: 'sandre',
    name: 'Sandre',
    scientificName: 'Sander lucioperca',
    maxLengthCm: 100,
    maxWeightKg: 10,
    family: 'Carnassier',
    waterType: 'fresh',
    color: '#97A784',
  },
  {
    id: 'perche',
    name: 'Perche',
    scientificName: 'Perca fluviatilis',
    maxLengthCm: 50,
    maxWeightKg: 2.5,
    family: 'Carnassier',
    waterType: 'fresh',
    color: '#75A996',
  },
  {
    id: 'carpe',
    name: 'Carpe',
    scientificName: 'Cyprinus carpio',
    maxLengthCm: 120,
    maxWeightKg: 30,
    family: 'Paisible',
    waterType: 'fresh',
    color: '#BBA37D',
  },
  {
    id: 'truite',
    name: 'Truite',
    scientificName: 'Salmo trutta',
    maxLengthCm: 70,
    maxWeightKg: 5,
    family: 'Salmonidé',
    waterType: 'fresh',
    color: '#C59B79',
  },
];

export function formatSpeciesMeta(item: SpeciesCatalogItem): string {
  const length = item.maxLengthCm > 0 ? `${item.maxLengthCm}cm` : 'Taille variable';
  const weight = item.maxWeightKg > 0 ? `${item.maxWeightKg}kg` : 'Poids variable';
  return `${length}  ·  ${weight}  ·  ${item.family}`;
}

export function filterSpeciesCatalog(query: string, filter: SpeciesFilter): SpeciesCatalogItem[] {
  return filterSpeciesCatalogItems(SPECIES_CATALOG_ITEMS, query, filter);
}

export function filterSpeciesCatalogItems(
  source: SpeciesCatalogItem[],
  query: string,
  filter: SpeciesFilter,
): SpeciesCatalogItem[] {
  const normalized = query.trim().toLowerCase();
  return source.filter((item) => {
    const matchesQuery =
      normalized.length === 0 ||
      item.name.toLowerCase().includes(normalized) ||
      item.scientificName.toLowerCase().includes(normalized) ||
      item.family.toLowerCase().includes(normalized) ||
      Boolean(item.commonNames?.some((name) => name.toLowerCase().includes(normalized)));
    const matchesFilter =
      filter === 'À proximité' ||
      filter === 'Tous' ||
      (filter === 'Eau douce' && (item.waterType === 'fresh' || item.waterType === 'both')) ||
      (filter === 'Eau salé' && (item.waterType === 'salt' || item.waterType === 'both'));
    return matchesQuery && matchesFilter;
  });
}
