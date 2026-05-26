import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = '@bitepilot_profile';

export interface FisherProfile {
  onboardingCompleted: boolean;
  name: string;
  fishingStyles: string[];
  targetSpecies: string[];
  level: 'debutant' | 'intermediaire' | 'avance' | '';
  fishingModes: string[];
  gear: string[];
  locationName: string;
  lat: number | null;
  lng: number | null;
  privacyDefault: 'private' | 'public';
  maxTravelKm: number;
  isPro: boolean;
  catchCount: number;
  sessionCount: number;
}

const DEFAULT_PROFILE: FisherProfile = {
  onboardingCompleted: false,
  name: '',
  fishingStyles: [],
  targetSpecies: [],
  level: '',
  fishingModes: [],
  gear: [],
  locationName: 'Paris',
  lat: 48.8566,
  lng: 2.3522,
  privacyDefault: 'private',
  maxTravelKm: 30,
  isPro: false,
  catchCount: 0,
  sessionCount: 0,
};

interface ProfileContextType {
  profile: FisherProfile;
  isLoaded: boolean;
  updateProfile: (partial: Partial<FisherProfile>) => Promise<void>;
  resetProfile: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType>({
  profile: DEFAULT_PROFILE,
  isLoaded: false,
  updateProfile: async () => {},
  resetProfile: async () => {},
});

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<FisherProfile>(DEFAULT_PROFILE);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<FisherProfile>;
          setProfile({ ...DEFAULT_PROFILE, ...parsed });
        }
      })
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, []);

  const updateProfile = useCallback(async (partial: Partial<FisherProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...partial };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const resetProfile = useCallback(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setProfile(DEFAULT_PROFILE);
  }, []);

  return (
    <ProfileContext.Provider value={{ profile, isLoaded, updateProfile, resetProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  return useContext(ProfileContext);
}
