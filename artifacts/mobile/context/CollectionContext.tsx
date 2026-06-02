import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { type CollectionCaptureInput, type CollectionEntry, upsertCollectionCapture } from "@/services/fishCollection";
import { useProfile } from "@/context/ProfileContext";
import { canSyncRemote, fetchRemoteCollection, syncRemoteCollectionEntry } from "@/services/userDataSync";

const STORAGE_KEY = "@bitepilot_collection_v1";

interface CollectionContextType {
  entries: CollectionEntry[];
  isLoaded: boolean;
  recordCapture: (input: CollectionCaptureInput) => Promise<void>;
  hasSpecies: (speciesKey: string) => boolean;
  capturedCount: number;
  rarestEntry: CollectionEntry | null;
}

const CollectionContext = createContext<CollectionContextType>({
  entries: [],
  isLoaded: false,
  recordCapture: async () => {},
  hasSpecies: () => false,
  capturedCount: 0,
  rarestEntry: null,
});

const rarityRank = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
  mythic: 6,
};

export function CollectionProvider({ children }: { children: React.ReactNode }) {
  const { profile, isLoaded: isProfileLoaded } = useProfile();
  const [entries, setEntries] = useState<CollectionEntry[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setEntries(JSON.parse(raw) as CollectionEntry[]);
      })
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, []);

  const persist = useCallback((next: CollectionEntry[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isLoaded || !isProfileLoaded || !canSyncRemote(profile)) return;
    let cancelled = false;
    fetchRemoteCollection(profile)
      .then((remoteEntries) => {
        if (cancelled) return;
        setEntries((prev) => {
          const bySpecies = new Map<string, CollectionEntry>();
          for (const entry of prev) bySpecies.set(entry.speciesKey, entry);
          for (const entry of remoteEntries) bySpecies.set(entry.speciesKey, entry);
          const next = [...bySpecies.values()].sort((a, b) =>
            new Date(b.lastCapturedAt).getTime() - new Date(a.lastCapturedAt).getTime()
          );
          persist(next);
          return next;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isProfileLoaded, persist, profile.authProvider, profile.authSessionToken, profile.authUserId]);

  const recordCapture = useCallback(async (input: CollectionCaptureInput) => {
    const next = upsertCollectionCapture(entries, input);
    const saved = next.find((entry) => entry.speciesKey === input.speciesKey) ?? null;
    setEntries(next);
    persist(next);
    if (saved) syncRemoteCollectionEntry(profile, saved).catch(() => {});
  }, [entries, persist, profile]);

  const value = useMemo<CollectionContextType>(() => {
    const rarestEntry = entries.reduce<CollectionEntry | null>((best, entry) => {
      if (!best) return entry;
      return rarityRank[entry.rarityTier] > rarityRank[best.rarityTier] ? entry : best;
    }, null);
    return {
      entries,
      isLoaded,
      recordCapture,
      hasSpecies: (speciesKey) => entries.some((entry) => entry.speciesKey === speciesKey),
      capturedCount: entries.length,
      rarestEntry,
    };
  }, [entries, isLoaded, recordCapture]);

  return <CollectionContext.Provider value={value}>{children}</CollectionContext.Provider>;
}

export function useCollection() {
  return useContext(CollectionContext);
}
