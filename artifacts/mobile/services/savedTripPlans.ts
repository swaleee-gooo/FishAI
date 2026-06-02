import AsyncStorage from "@react-native-async-storage/async-storage";

import type { TripPlan } from "@/components/TripPlanCard";
import type { SyncProfile, SavedTripPlan } from "@/services/userDataSync";
import {
  canSyncRemote,
  deleteRemoteTripPlan,
  fetchRemoteTripPlans,
  saveRemoteTripPlan,
} from "@/services/userDataSync";

const STORAGE_KEY = "@bitepilot_saved_trip_plans_v1";

export type { SavedTripPlan };

export async function loadSavedTripPlans(profile?: SyncProfile): Promise<SavedTripPlan[]> {
  const local = await loadLocalPlans();
  if (!profile || !canSyncRemote(profile)) return local;

  try {
    const remote = await fetchRemoteTripPlans(profile);
    const merged = mergePlans(remote, local);
    await saveLocalPlans(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function saveTripPlan(
  profile: SyncProfile,
  plan: TripPlan,
  meta: {
    planDate?: string | null;
    durationHours?: number | null;
    mode?: string | null;
  } = {},
): Promise<SavedTripPlan> {
  const saved = await saveRemoteTripPlan(profile, plan, meta).catch(() =>
    saveRemoteTripPlan({ ...profile, authProvider: "offline", authSessionToken: "" }, plan, meta)
  );
  const local = await loadLocalPlans();
  const next = mergePlans([saved], local);
  await saveLocalPlans(next);
  return saved;
}

export async function deleteSavedTripPlan(profile: SyncProfile, id: string): Promise<void> {
  const local = await loadLocalPlans();
  await saveLocalPlans(local.filter((plan) => plan.id !== id));
  await deleteRemoteTripPlan(profile, id).catch(() => {});
}

async function loadLocalPlans(): Promise<SavedTripPlan[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) as SavedTripPlan[] : [];
  } catch {
    return [];
  }
}

async function saveLocalPlans(plans: SavedTripPlan[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
}

function mergePlans(primary: SavedTripPlan[], secondary: SavedTripPlan[]): SavedTripPlan[] {
  const byId = new Map<string, SavedTripPlan>();
  for (const plan of secondary) byId.set(plan.id, plan);
  for (const plan of primary) byId.set(plan.id, plan);
  return [...byId.values()].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
}
