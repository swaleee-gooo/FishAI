import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useProfile } from '@/context/ProfileContext';
import { apiBaseUrl } from '@/services/apiBaseUrl';
import { buildCoachModel } from '@/services/hubPagesViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6B7771',
  subtle: '#A3ADA8',
  line: '#E2EAE6',
  white: '#FFFFFF',
  green: '#19C486',
  greenSoft: '#DDF7EC',
  shadow: '#C8D6D0',
};

type Message = {
  id: string;
  role: 'assistant' | 'user';
  content: string;
};

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function coachLocationName(profile: { locationName: string; lat: number | null; lng: number | null }) {
  const name = profile.locationName.trim();
  const hasPreciseLocation = profile.lat !== null && profile.lng !== null;
  const isStoredParis = name.toLowerCase() === 'paris';
  const isNearParis =
    hasPreciseLocation &&
    Math.abs((profile.lat ?? 0) - 48.8566) < 0.15 &&
    Math.abs((profile.lng ?? 0) - 2.3522) < 0.15;
  if (hasPreciseLocation && isStoredParis && !isNearParis) return 'ta position actuelle';
  return name || 'ta zone';
}

export default function CoachScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, isLoaded } = useProfile();
  const locationName = coachLocationName(profile);
  const model = useMemo(
    () => buildCoachModel(profile.name, locationName),
    [locationName, profile.name]
  );
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', role: 'assistant', content: model.greeting },
  ]);
  const [loading, setLoading] = useState(false);
  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 24 : insets.bottom;

  useEffect(() => {
    if (!isLoaded) return;
    setMessages((current) => {
      if (current.length !== 1 || current[0]?.id !== 'welcome') return current;
      return [{ id: 'welcome', role: 'assistant', content: model.greeting }];
    });
  }, [isLoaded, model.greeting]);

  const sendMessage = async (value: string) => {
    const text = value.trim();
    if (!text || loading) return;

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInput('');
    setLoading(true);
    setMessages((current) => [...current, { id: createId(), role: 'user', content: text }]);

    try {
      const baseUrl = apiBaseUrl();
      if (!baseUrl) throw new Error('missing_api_base_url');

      const response = await fetch(`${baseUrl}/coach`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          profile: {
            level: profile.level,
            targetSpecies: profile.targetSpecies,
            gear: profile.gear,
            locationName: profile.locationName,
            fishingModes: profile.fishingModes,
          },
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { answer?: string; error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'coach_unavailable');
      setMessages((current) => [
        ...current,
        {
          id: createId(),
          role: 'assistant',
          content:
            payload.answer ||
            "Je te conseille de rester sur les bordures actives, pêcher lentement et viser le créneau autour de 18h10.",
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: createId(),
          role: 'assistant',
          content:
            "Je n'arrive pas à joindre le coach pour l'instant. Sur ces conditions, privilégie un leurre souple naturel près des herbiers.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboard}
      >
        <View style={[styles.header, { paddingTop: topPad + 10 }]}>
          <TouchableOpacity activeOpacity={0.84} onPress={() => router.back()} style={styles.backButton}>
            <Feather name="chevron-left" size={22} color={UI.ink} />
          </TouchableOpacity>
          <View style={styles.coachAvatar}>
            <Feather name="star" size={18} color={UI.ink} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>{model.title}</Text>
            <View style={styles.statusRow}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>{model.status}</Text>
            </View>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.messages}
        >
          {messages.map((message) => (
            <View
              key={message.id}
              style={[
                styles.bubble,
                message.role === 'user' ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <Text style={[styles.bubbleText, message.role === 'user' ? styles.userBubbleText : null]}>
                {message.content}
              </Text>
            </View>
          ))}
          {loading ? (
            <View style={[styles.bubble, styles.assistantBubble]}>
              <Text style={styles.bubbleText}>Le coach analyse ta question...</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: bottomPad + 12 }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestions}>
            {model.suggestions.map((suggestion) => (
              <TouchableOpacity
                key={suggestion.label}
                activeOpacity={0.84}
                onPress={() => void sendMessage(suggestion.label)}
                style={styles.suggestionChip}
              >
                <Text numberOfLines={1} style={styles.suggestionText}>{suggestion.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.inputRow}>
            <View style={styles.inputWrap}>
              <TextInput
                value={input}
                onChangeText={setInput}
                onSubmitEditing={() => void sendMessage(input)}
                placeholder="Pose ta question..."
                placeholderTextColor={UI.muted}
                returnKeyType="send"
                style={styles.input}
              />
            </View>
            <TouchableOpacity
              activeOpacity={0.84}
              disabled={!input.trim() || loading}
              onPress={() => void sendMessage(input)}
              style={[styles.sendButton, (!input.trim() || loading) ? styles.sendButtonDisabled : null]}
            >
              <Feather name="arrow-up" size={23} color={UI.ink} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: UI.bg,
  },
  keyboard: {
    flex: 1,
  },
  header: {
    minHeight: 118,
    paddingHorizontal: 27,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: UI.line,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.06)',
  },
  coachAvatar: {
    width: 36,
    height: 36,
    marginLeft: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.green,
  },
  headerCopy: {
    marginLeft: 12,
  },
  headerTitle: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 15,
    lineHeight: 18,
  },
  statusRow: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UI.green,
  },
  statusText: {
    color: UI.green,
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 12,
  },
  messages: {
    flexGrow: 1,
    paddingHorizontal: 27,
    paddingTop: 18,
    paddingBottom: 18,
  },
  bubble: {
    maxWidth: '83%',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: UI.line,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: UI.green,
  },
  bubbleText: {
    color: UI.ink,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    lineHeight: 21,
  },
  userBubbleText: {
    fontFamily: 'Inter_700Bold',
  },
  footer: {
    paddingTop: 8,
    paddingHorizontal: 27,
  },
  suggestions: {
    gap: 8,
    paddingBottom: 14,
  },
  suggestionChip: {
    height: 30,
    paddingHorizontal: 13,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  suggestionText: {
    maxWidth: 232,
    color: UI.green,
    fontFamily: 'Inter_900Black',
    fontSize: 12,
  },
  inputRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inputWrap: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: UI.line,
    paddingHorizontal: 13,
  },
  input: {
    height: 39,
    padding: 0,
    color: UI.ink,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.green,
  },
  sendButtonDisabled: {
    opacity: 0.55,
  },
});
