import type { TripPlan } from "@/components/TripPlanCard";
import type { CollectionEntry } from "@/services/fishCollection";
import type { CatchEntry, JournalEntry, NoCatchEntry } from "@/context/JournalContext";
import { supabaseConfig } from "@/services/authApi";
import { supabaseHeaders } from "@/services/supabaseAuthRest";

export interface SyncProfile {
  authUserId?: string;
  authSessionToken?: string;
  authProvider?: string;
  locationName?: string;
  lat?: number | null;
  lng?: number | null;
}

export type SavedTripPlan = TripPlan & {
  id: string;
  savedAt: string;
  planDate?: string | null;
  durationHours?: number | null;
  mode?: string | null;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export function createUuid(): string {
  const maybeCrypto = globalThis.crypto as Crypto | undefined;
  if (maybeCrypto?.randomUUID) return maybeCrypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (char) => {
    const value = Number(char);
    const random = Math.floor(Math.random() * 256);
    return (value ^ (random & (15 >> (value / 4)))).toString(16);
  });
}

export function canSyncRemote(profile: SyncProfile): profile is Required<Pick<SyncProfile, "authUserId" | "authSessionToken">> & SyncProfile {
  return Boolean(
    profile.authUserId &&
      profile.authSessionToken &&
      profile.authProvider !== "offline" &&
      !profile.authSessionToken.startsWith("offline-"),
  );
}

export async function fetchRemoteJournal(profile: SyncProfile): Promise<JournalEntry[]> {
  if (!canSyncRemote(profile)) return [];
  const [catches, noCatches] = await Promise.all([
    restGet<RemoteCatchRow[]>(profile, "fish_ai_catches", "select=*&order=caught_at.desc&limit=250"),
    restGet<RemoteNoCatchRow[]>(profile, "fish_ai_no_catches", "select=*&order=fished_at.desc&limit=250"),
  ]);
  return [...catches.map(remoteCatchToEntry), ...noCatches.map(remoteNoCatchToEntry)]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function syncRemoteJournalEntry(profile: SyncProfile, entry: JournalEntry): Promise<void> {
  if (!canSyncRemote(profile)) return;
  if (entry.type === "catch") {
    await restUpsert(profile, "fish_ai_catches", catchEntryToRemote(profile, entry), "id");
    return;
  }
  await restUpsert(profile, "fish_ai_no_catches", noCatchEntryToRemote(profile, entry), "id");
}

export async function deleteRemoteJournalEntry(profile: SyncProfile, entry: JournalEntry): Promise<void> {
  if (!canSyncRemote(profile)) return;
  const table = entry.type === "catch" ? "fish_ai_catches" : "fish_ai_no_catches";
  await restDelete(profile, table, `id=eq.${encodeURIComponent(entry.id)}`);
}

export async function fetchRemoteCollection(profile: SyncProfile): Promise<CollectionEntry[]> {
  if (!canSyncRemote(profile)) return [];
  const rows = await restGet<RemoteCollectionRow[]>(profile, "fish_ai_collection", "select=*&order=updated_at.desc&limit=500");
  return rows.map(remoteCollectionToEntry);
}

export async function syncRemoteCollectionEntry(profile: SyncProfile, entry: CollectionEntry): Promise<void> {
  if (!canSyncRemote(profile)) return;
  await restUpsert(profile, "fish_ai_collection", collectionEntryToRemote(profile, entry), "user_id,species_key");
}

export async function fetchRemoteTripPlans(profile: SyncProfile): Promise<SavedTripPlan[]> {
  if (!canSyncRemote(profile)) return [];
  const rows = await restGet<RemoteTripPlanRow[]>(profile, "fish_ai_trip_plans", "select=*&order=created_at.desc&limit=100");
  return rows.map(remoteTripPlanToSaved);
}

export async function saveRemoteTripPlan(
  profile: SyncProfile,
  plan: TripPlan,
  meta: {
    id?: string;
    planDate?: string | null;
    durationHours?: number | null;
    mode?: string | null;
    savedAt?: string;
  } = {},
): Promise<SavedTripPlan> {
  const saved: SavedTripPlan = {
    ...plan,
    id: meta.id ?? createUuid(),
    savedAt: meta.savedAt ?? new Date().toISOString(),
    planDate: meta.planDate ?? null,
    durationHours: meta.durationHours ?? null,
    mode: meta.mode ?? null,
    locationName: profile.locationName ?? null,
    latitude: profile.lat ?? null,
    longitude: profile.lng ?? null,
  };
  if (canSyncRemote(profile)) {
    await restUpsert(profile, "fish_ai_trip_plans", savedTripPlanToRemote(profile, saved), "id");
  }
  return saved;
}

export async function deleteRemoteTripPlan(profile: SyncProfile, id: string): Promise<void> {
  if (!canSyncRemote(profile)) return;
  await restDelete(profile, "fish_ai_trip_plans", `id=eq.${encodeURIComponent(id)}`);
}

export async function fetchRemoteProStatus(profile: SyncProfile): Promise<{ isPro: boolean; source: string }> {
  if (!canSyncRemote(profile)) return { isPro: false, source: "local" };
  const rows = await restGet<RemoteSubscriptionRow[]>(
    profile,
    "fish_ai_subscriptions",
    "select=provider,status,expires_at,current_period_end&entitlement=eq.pro&order=updated_at.desc&limit=1",
  );
  const subscription = rows[0];
  if (!subscription) return { isPro: false, source: "none" };
  const active = subscription.status === "active" || subscription.status === "trialing" || subscription.status === "grace_period";
  const expiry = subscription.expires_at ?? subscription.current_period_end;
  const notExpired = !expiry || new Date(expiry).getTime() > Date.now();
  return { isPro: active && notExpired, source: subscription.provider };
}

async function restGet<T>(profile: SyncProfile, table: string, query: string): Promise<T> {
  const config = supabaseConfig();
  if (!config || !canSyncRemote(profile)) return [] as T;
  const response = await fetch(`${config.url}/rest/v1/${table}?${query}`, {
    headers: {
      ...supabaseHeaders(config.key, profile.authSessionToken),
      accept: "application/json",
    },
  });
  if (!response.ok) throw new Error(`Supabase ${table} fetch failed`);
  return await response.json() as T;
}

async function restUpsert(profile: SyncProfile, table: string, row: Record<string, unknown>, conflictTarget: string): Promise<void> {
  const config = supabaseConfig();
  if (!config || !canSyncRemote(profile)) return;
  const response = await fetch(`${config.url}/rest/v1/${table}?on_conflict=${conflictTarget}`, {
    method: "POST",
    headers: {
      ...supabaseHeaders(config.key, profile.authSessionToken),
      prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(row),
  });
  if (!response.ok) throw new Error(`Supabase ${table} upsert failed`);
}

async function restDelete(profile: SyncProfile, table: string, filter: string): Promise<void> {
  const config = supabaseConfig();
  if (!config || !canSyncRemote(profile)) return;
  const response = await fetch(`${config.url}/rest/v1/${table}?${filter}`, {
    method: "DELETE",
    headers: {
      ...supabaseHeaders(config.key, profile.authSessionToken),
      prefer: "return=minimal",
    },
  });
  if (!response.ok) throw new Error(`Supabase ${table} delete failed`);
}

function catchEntryToRemote(profile: Required<Pick<SyncProfile, "authUserId">> & SyncProfile, entry: CatchEntry) {
  const remotePhotoPath = entry.photoStoragePath || remoteSafePhotoPath(entry.photoUri);
  return {
    id: entry.id,
    user_id: profile.authUserId,
    species_key: entry.speciesKey || slugify(entry.displayName || entry.species),
    species_common_name: entry.displayName || entry.species,
    species_scientific_name: entry.scientificName || null,
    spot_name: entry.locationName || null,
    latitude: profile.lat ?? null,
    longitude: profile.lng ?? null,
    length_cm: entry.lengthCm,
    weight_kg: entry.weightKg,
    technique: entry.technique || entry.lure || null,
    notes: entry.notes || null,
    photo_path: remotePhotoPath,
    is_favorite: Boolean(entry.rarityTier && entry.rarityTier !== "common"),
    caught_at: entry.date,
    metadata: {
      lure: entry.lure,
      lureColor: entry.lureColor,
      scoreAtTime: entry.scoreAtTime,
      rarityTier: entry.rarityTier,
      scanConfidence: entry.scanConfidence,
      scanProvider: entry.scanProvider,
      sourceLineage: entry.identificationSourceLineage ?? [],
      localPhotoPending: Boolean(entry.photoUri && !remotePhotoPath),
    },
    updated_at: new Date().toISOString(),
  };
}

function noCatchEntryToRemote(profile: Required<Pick<SyncProfile, "authUserId">> & SyncProfile, entry: NoCatchEntry) {
  return {
    id: entry.id,
    user_id: profile.authUserId,
    location_name: entry.locationName || null,
    latitude: profile.lat ?? null,
    longitude: profile.lng ?? null,
    duration_minutes: entry.durationMinutes,
    tried_lures: entry.triedLures,
    tried_zones: entry.triedZones,
    observed_activity: entry.observedActivity || null,
    notes: entry.notes || null,
    score_at_time: entry.scoreAtTime,
    fished_at: entry.date,
    metadata: {},
    updated_at: new Date().toISOString(),
  };
}

function collectionEntryToRemote(profile: Required<Pick<SyncProfile, "authUserId">> & SyncProfile, entry: CollectionEntry) {
  return {
    user_id: profile.authUserId,
    species_key: entry.speciesKey,
    common_name: entry.displayName,
    scientific_name: entry.scientificName,
    rarity: entry.rarityTier,
    first_caught_at: entry.firstCapturedAt,
    catch_count: entry.captureCount,
    best_length_cm: entry.bestLengthCm,
    best_weight_kg: entry.bestWeightKg,
    metadata: {
      lastCapturedAt: entry.lastCapturedAt,
      scanConfidenceBest: entry.scanConfidenceBest,
      photoUri: entry.photoUri,
      sourceLineage: entry.sourceLineage,
    },
    updated_at: new Date().toISOString(),
  };
}

function savedTripPlanToRemote(profile: Required<Pick<SyncProfile, "authUserId">> & SyncProfile, plan: SavedTripPlan) {
  return {
    id: plan.id,
    user_id: profile.authUserId,
    title: plan.title,
    rank: plan.rank,
    score: plan.score,
    confidence: plan.confidence,
    best_window: plan.bestWindow,
    target_species: plan.targetSpecies,
    zone_type: plan.zoneType,
    tactic: plan.tactic,
    fallback: plan.fallback,
    checklist: plan.checklist,
    warnings: plan.warnings,
    why: plan.why,
    plan_date: plan.planDate ?? null,
    duration_hours: plan.durationHours ?? null,
    mode: plan.mode ?? null,
    location_name: plan.locationName ?? null,
    latitude: plan.latitude ?? null,
    longitude: plan.longitude ?? null,
    metadata: { savedAt: plan.savedAt },
    updated_at: new Date().toISOString(),
  };
}

function remoteCatchToEntry(row: RemoteCatchRow): CatchEntry {
  return {
    id: row.id,
    type: "catch",
    date: row.caught_at,
    species: row.species_key,
    lengthCm: toNumberOrNull(row.length_cm),
    weightKg: toNumberOrNull(row.weight_kg),
    lure: stringValue(row.metadata?.lure),
    lureColor: stringValue(row.metadata?.lureColor),
    technique: row.technique ?? "",
    locationName: row.spot_name ?? "",
    notes: row.notes ?? "",
    scoreAtTime: toNumberOrNull(row.metadata?.scoreAtTime),
    photoUri: row.photo_path ?? null,
    speciesKey: row.species_key,
    scientificName: row.species_scientific_name ?? null,
    displayName: row.species_common_name,
    rarityTier: stringValue(row.metadata?.rarityTier) || null,
    scanConfidence: confidenceValue(row.metadata?.scanConfidence),
    scanProvider: stringValue(row.metadata?.scanProvider) || null,
    identificationSourceLineage: arrayValue(row.metadata?.sourceLineage),
    photoStoragePath: row.photo_path ?? null,
  };
}

function remoteNoCatchToEntry(row: RemoteNoCatchRow): NoCatchEntry {
  return {
    id: row.id,
    type: "no_catch",
    date: row.fished_at,
    durationMinutes: row.duration_minutes,
    triedLures: row.tried_lures ?? [],
    triedZones: row.tried_zones ?? [],
    observedActivity: row.observed_activity ?? "",
    locationName: row.location_name ?? "",
    notes: row.notes ?? "",
    scoreAtTime: row.score_at_time ?? null,
  };
}

function remoteCollectionToEntry(row: RemoteCollectionRow): CollectionEntry {
  return {
    speciesKey: row.species_key,
    scientificName: row.scientific_name ?? "",
    displayName: row.common_name,
    rarityTier: rarityValue(row.rarity),
    firstCapturedAt: row.first_caught_at ?? row.created_at,
    lastCapturedAt: stringValue(row.metadata?.lastCapturedAt) || row.updated_at,
    captureCount: row.catch_count,
    bestLengthCm: toNumberOrNull(row.best_length_cm),
    bestWeightKg: toNumberOrNull(row.best_weight_kg),
    scanConfidenceBest: confidenceValue(row.metadata?.scanConfidenceBest) ?? "low",
    photoUri: stringValue(row.metadata?.photoUri) || null,
    sourceLineage: arrayValue(row.metadata?.sourceLineage),
  };
}

function remoteTripPlanToSaved(row: RemoteTripPlanRow): SavedTripPlan {
  return {
    id: row.id,
    savedAt: stringValue(row.metadata?.savedAt) || row.created_at,
    rank: row.rank,
    title: row.title,
    score: row.score,
    confidence: row.confidence ?? "Bonne",
    bestWindow: row.best_window ?? "",
    targetSpecies: row.target_species ?? [],
    zoneType: row.zone_type ?? "",
    tactic: row.tactic ?? "",
    fallback: row.fallback ?? "",
    checklist: row.checklist ?? [],
    warnings: row.warnings ?? [],
    why: row.why ?? [],
    planDate: row.plan_date ?? null,
    durationHours: row.duration_hours ?? null,
    mode: row.mode ?? null,
    locationName: row.location_name ?? null,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
  };
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "unknown";
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function remoteSafePhotoPath(value: string | null): string | null {
  if (!value) return null;
  if (/^(file|content|blob):/i.test(value)) return null;
  return value;
}

function arrayValue(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function confidenceValue(value: unknown): "high" | "medium" | "low" | null {
  return value === "high" || value === "medium" || value === "low" ? value : null;
}

function rarityValue(value: unknown): CollectionEntry["rarityTier"] {
  return value === "uncommon" || value === "rare" || value === "epic" || value === "legendary" || value === "mythic"
    ? value
    : "common";
}

type JsonRecord = Record<string, unknown>;

interface RemoteCatchRow {
  id: string;
  species_key: string;
  species_common_name: string;
  species_scientific_name: string | null;
  spot_name: string | null;
  length_cm: string | number | null;
  weight_kg: string | number | null;
  technique: string | null;
  notes: string | null;
  photo_path: string | null;
  caught_at: string;
  metadata: JsonRecord;
}

interface RemoteNoCatchRow {
  id: string;
  location_name: string | null;
  duration_minutes: number;
  tried_lures: string[];
  tried_zones: string[];
  observed_activity: string | null;
  notes: string | null;
  score_at_time: number | null;
  fished_at: string;
}

interface RemoteCollectionRow {
  species_key: string;
  common_name: string;
  scientific_name: string | null;
  rarity: string;
  first_caught_at: string | null;
  catch_count: number;
  best_length_cm: string | number | null;
  best_weight_kg: string | number | null;
  metadata: JsonRecord;
  created_at: string;
  updated_at: string;
}

interface RemoteTripPlanRow {
  id: string;
  title: string;
  rank: number;
  score: number;
  confidence: string | null;
  best_window: string | null;
  target_species: string[];
  zone_type: string | null;
  tactic: string | null;
  fallback: string | null;
  checklist: string[];
  warnings: string[];
  why: string[];
  plan_date: string | null;
  duration_hours: number | null;
  mode: string | null;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  metadata: JsonRecord;
  created_at: string;
}

interface RemoteSubscriptionRow {
  provider: string;
  status: string;
  expires_at: string | null;
  current_period_end: string | null;
}
