import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';

export default function Index() {
  const router = useRouter();
  const { profile, isLoaded } = useProfile();
  const colors = useColors();

  useEffect(() => {
    if (!isLoaded) return;
    if (profile.onboardingCompleted) {
      router.replace('/(tabs)');
    } else {
      router.replace('/onboarding');
    }
  }, [isLoaded, profile.onboardingCompleted]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}
