declare const process: { env?: Record<string, string | undefined> } | undefined;

import type { FishAiConditionSpecies } from './fishAiConditions';
import type { SpeciesCatalogItem } from './speciesCatalogViewModel';

type CatalogWaterType = 'fresh' | 'salt' | 'both';

interface SupabaseCatalogRow {
  species_key: string;
  taxon_key: string | null;
  scientific_name: string;
  canonical_name: string;
  display_name_fr: string;
  display_name_en: string;
  common_names: unknown;
  family: string | null;
  habitats: string[];
  water_types: string[];
  max_length_cm: number | string | null;
  max_weight_kg: number | string | null;
  rarity_base: string;
  active_seasons: string[];
  techniques: unknown;
  habitat_text_fr: string | null;
  technique_text_fr: string | null;
  description_fr: string | null;
  image_url: string | null;
  source_lineage: unknown;
}

const SELECT_COLUMNS = [
  'species_key',
  'taxon_key',
  'scientific_name',
  'canonical_name',
  'display_name_fr',
  'display_name_en',
  'common_names',
  'family',
  'habitats',
  'water_types',
  'max_length_cm',
  'max_weight_kg',
  'rarity_base',
  'active_seasons',
  'techniques',
  'habitat_text_fr',
  'technique_text_fr',
  'description_fr',
  'image_url',
  'source_lineage',
].join(',');

let catalogCache: SpeciesCatalogItem[] | null = null;

function envValue(name: string): string | undefined {
  if (typeof process === 'undefined') return undefined;
  return process.env?.[name];
}

function supabaseRestConfig(): { url: string; key: string } | null {
  const url = envValue('EXPO_PUBLIC_SUPABASE_URL')?.replace(/\/+$/, '');
  const key = envValue('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ?? envValue('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  if (!url || !key) return null;
  return { url, key };
}

function toNumber(value: number | string | null, fallback: number): number {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function speciesSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function waterTypeFromArray(waterTypes: string[]): CatalogWaterType {
  const hasFresh = waterTypes.includes('fresh');
  const hasSalt = waterTypes.includes('salt') || waterTypes.includes('marine');
  if (hasFresh && hasSalt) return 'both';
  if (hasSalt) return 'salt';
  return 'fresh';
}

function colorForSpecies(name: string, waterType: CatalogWaterType): string {
  const palettes: Record<CatalogWaterType, string[]> = {
    fresh: ['#88AE9A', '#97A784', '#75A996', '#A9B889', '#8CB7AA'],
    salt: ['#75AFC5', '#7CA7BC', '#83B8C9', '#6CA4B1', '#92B9C3'],
    both: ['#A8B985', '#8EB79E', '#B5AA82', '#83B6B0', '#9FAF8D'],
  };
  const colors = palettes[waterType];
  const hash = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

function arrayFromUnknown(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(String).filter(Boolean);
}

export function catalogRowToItem(row: SupabaseCatalogRow): SpeciesCatalogItem {
  const waterType = waterTypeFromArray(row.water_types ?? []);
  const name = row.display_name_fr || row.display_name_en || row.canonical_name;
  return {
    id: row.species_key,
    speciesKey: row.species_key,
    taxonKey: row.taxon_key,
    name,
    scientificName: row.canonical_name || row.scientific_name,
    maxLengthCm: Math.round(toNumber(row.max_length_cm, 0)),
    maxWeightKg: toNumber(row.max_weight_kg, 0),
    family: row.family ?? 'Poisson',
    waterType,
    color: colorForSpecies(name, waterType),
    imageUrl: row.image_url,
    habitat: row.habitat_text_fr,
    technique: row.technique_text_fr,
    description: row.description_fr,
    rarity: row.rarity_base,
    activeSeasons: row.active_seasons ?? [],
    commonNames: arrayFromUnknown(row.common_names),
    sourceLineage: arrayFromUnknown(row.source_lineage),
  };
}

export function conditionSpeciesToCatalogItem(species: FishAiConditionSpecies): SpeciesCatalogItem {
  const waterType = waterTypeFromArray(species.waterTypes ?? []);
  const name = species.displayNameFr || species.displayNameEn || species.scientificName;
  return {
    id: species.speciesKey,
    speciesKey: species.speciesKey,
    taxonKey: species.taxonKey,
    name,
    scientificName: species.scientificName,
    maxLengthCm: species.maxLengthCm ?? 0,
    maxWeightKg: species.maxWeightKg ?? 0,
    family: species.family ?? 'Poisson',
    waterType,
    color: colorForSpecies(name, waterType),
    imageUrl: species.imageUrl,
    habitat: species.habitatTextFr,
    technique: species.techniqueTextFr,
    description: species.descriptionFr,
    rarity: species.rarityBase,
    commonNames: species.commonNames,
    sourceLineage: [`score:${species.score}`, `confidence:${species.evidence.confidence}`],
  };
}

export async function fetchSpeciesCatalogItems(fetchImpl: typeof fetch = fetch): Promise<SpeciesCatalogItem[]> {
  if (catalogCache) return catalogCache;
  const config = supabaseRestConfig();
  if (!config) return [];

  const url = `${config.url}/rest/v1/fish_ai_species_catalog?select=${SELECT_COLUMNS}&order=display_name_fr.asc&limit=500`;
  try {
    const response = await fetchImpl(url, {
      headers: {
        apikey: config.key,
        authorization: `Bearer ${config.key}`,
        accept: 'application/json',
      },
    });
    if (!response.ok) return [];
    const rows = (await response.json()) as SupabaseCatalogRow[];
    catalogCache = rows.map(catalogRowToItem);
    return catalogCache;
  } catch {
    return [];
  }
}

export async function fetchSpeciesCatalogItem(id: string, fetchImpl: typeof fetch = fetch): Promise<SpeciesCatalogItem | null> {
  const normalized = speciesSlug(id);
  const items = await fetchSpeciesCatalogItems(fetchImpl);
  return (
    items.find((item) => item.id === id) ??
    items.find((item) => item.speciesKey === id || item.taxonKey === id) ??
    items.find((item) => speciesSlug(item.name) === normalized || speciesSlug(item.scientificName) === normalized) ??
    items.find((item) => item.commonNames?.some((name) => speciesSlug(name) === normalized)) ??
    null
  );
}
