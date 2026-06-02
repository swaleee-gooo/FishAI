import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import { logoutSupabaseSession, syncFishAiProfile } from '@/services/authApi';

const STORAGE_KEY = '@bitepilot_profile';

export interface FisherProfile {
  onboardingCompleted: boolean;
  activationCompleted: boolean;
  authUserId: string;
  authProvider: 'email' | 'apple' | 'google' | 'offline' | '';
  authSessionToken: string;
  authRefreshToken: string;
  authSessionExpiresAt: string;
  name: string;
  email: string;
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
  language: 'fr' | 'en';
  distanceUnit: 'km' | 'mi';
  temperatureUnit: 'c' | 'f';
  weightUnit: 'kg' | 'lb';
  lengthUnit: 'cm' | 'in';
  notificationBestWindows: boolean;
  notificationWeather: boolean;
  notificationReminders: boolean;
  notificationCoach: boolean;
  notificationCommunity: boolean;
  shareLocation: boolean;
  publicProfile: boolean;
  windUnit: 'kts' | 'kmh';
  quietHours: string;
  catchCount: number;
  sessionCount: number;
}

const DEFAULT_PROFILE: FisherProfile = {
  onboardingCompleted: false,
  activationCompleted: false,
  authUserId: '',
  authProvider: '',
  authSessionToken: '',
  authRefreshToken: '',
  authSessionExpiresAt: '',
  name: '',
  email: '',
  fishingStyles: [],
  targetSpecies: [],
  level: '',
  fishingModes: [],
  gear: [],
  locationName: '',
  lat: null,
  lng: null,
  privacyDefault: 'private',
  maxTravelKm: 30,
  isPro: false,
  language: 'fr',
  distanceUnit: 'km',
  temperatureUnit: 'c',
  weightUnit: 'kg',
  lengthUnit: 'cm',
  notificationBestWindows: true,
  notificationWeather: true,
  notificationReminders: true,
  notificationCoach: true,
  notificationCommunity: false,
  shareLocation: true,
  publicProfile: false,
  windUnit: 'kts',
  quietHours: '22:00 - 07:00',
  catchCount: 0,
  sessionCount: 0,
};

function isNearParis(lat: number | null, lng: number | null): boolean {
  return lat !== null &&
    lng !== null &&
    Math.abs(lat - 48.8566) < 0.15 &&
    Math.abs(lng - 2.3522) < 0.15;
}

function normalizeProfile(profile: FisherProfile): FisherProfile {
  const staleParisName = profile.locationName.trim().toLowerCase() === 'paris' && !isNearParis(profile.lat, profile.lng);
  return staleParisName ? { ...profile, locationName: 'Position actuelle' } : profile;
}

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
          setProfile(normalizeProfile({ ...DEFAULT_PROFILE, ...parsed }));
        }
      })
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, []);

  const updateProfile = useCallback(async (partial: Partial<FisherProfile>) => {
    setProfile((prev) => {
      const next = normalizeProfile({ ...prev, ...partial });
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      syncFishAiProfile(next).catch(() => {});
      return next;
    });
  }, []);

  const resetProfile = useCallback(async () => {
    await logoutSupabaseSession(profile.authSessionToken);
    await AsyncStorage.removeItem(STORAGE_KEY);
    setProfile(DEFAULT_PROFILE);
  }, [profile.authSessionToken]);

  return (
    <ProfileContext.Provider value={{ profile, isLoaded, updateProfile, resetProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  return useContext(ProfileContext);
}
