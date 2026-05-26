import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = '@bitepilot_journal';

const generateId = () => Date.now().toString() + Math.random().toString(36).substr(2, 9);

export interface CatchEntry {
  id: string;
  type: 'catch';
  date: string;
  species: string;
  lengthCm: number | null;
  weightKg: number | null;
  lure: string;
  lureColor: string;
  technique: string;
  locationName: string;
  notes: string;
  scoreAtTime: number | null;
  photoUri: string | null;
  speciesKey?: string | null;
  scientificName?: string | null;
  displayName?: string | null;
  rarityTier?: string | null;
  scanConfidence?: 'high' | 'medium' | 'low' | null;
  scanProvider?: string | null;
  identificationSourceLineage?: string[];
}

export interface NoCatchEntry {
  id: string;
  type: 'no_catch';
  date: string;
  durationMinutes: number;
  triedLures: string[];
  triedZones: string[];
  observedActivity: string;
  locationName: string;
  notes: string;
  scoreAtTime: number | null;
}

export type JournalEntry = CatchEntry | NoCatchEntry;

interface JournalContextType {
  entries: JournalEntry[];
  isLoaded: boolean;
  addCatch: (data: Omit<CatchEntry, 'id' | 'type' | 'date'>) => Promise<void>;
  addNoCatch: (data: Omit<NoCatchEntry, 'id' | 'type' | 'date'>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  catches: CatchEntry[];
  noCatches: NoCatchEntry[];
}

const JournalContext = createContext<JournalContextType>({
  entries: [],
  isLoaded: false,
  addCatch: async () => {},
  addNoCatch: async () => {},
  deleteEntry: async () => {},
  catches: [],
  noCatches: [],
});

export function JournalProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setEntries(JSON.parse(raw) as JournalEntry[]);
      })
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, []);

  const persist = useCallback((next: JournalEntry[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const addCatch = useCallback(
    async (data: Omit<CatchEntry, 'id' | 'type' | 'date'>) => {
      const entry: CatchEntry = {
        ...data,
        id: generateId(),
        type: 'catch',
        date: new Date().toISOString(),
      };
      setEntries((prev) => {
        const next = [entry, ...prev];
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const addNoCatch = useCallback(
    async (data: Omit<NoCatchEntry, 'id' | 'type' | 'date'>) => {
      const entry: NoCatchEntry = {
        ...data,
        id: generateId(),
        type: 'no_catch',
        date: new Date().toISOString(),
      };
      setEntries((prev) => {
        const next = [entry, ...prev];
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const deleteEntry = useCallback(
    async (id: string) => {
      setEntries((prev) => {
        const next = prev.filter((e) => e.id !== id);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const catches = entries.filter((e): e is CatchEntry => e.type === 'catch');
  const noCatches = entries.filter((e): e is NoCatchEntry => e.type === 'no_catch');

  return (
    <JournalContext.Provider value={{ entries, isLoaded, addCatch, addNoCatch, deleteEntry, catches, noCatches }}>
      {children}
    </JournalContext.Provider>
  );
}

export function useJournal() {
  return useContext(JournalContext);
}
