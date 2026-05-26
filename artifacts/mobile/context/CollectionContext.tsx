import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { type CollectionCaptureInput, type CollectionEntry, upsertCollectionCapture } from "@/services/fishCollection";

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

  const recordCapture = useCallback(async (input: CollectionCaptureInput) => {
    setEntries((prev) => {
      const next = upsertCollectionCapture(prev, input);
      persist(next);
      return next;
    });
  }, [persist]);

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
