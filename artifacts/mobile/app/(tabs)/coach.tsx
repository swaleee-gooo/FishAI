import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { getCurrentSeason } from '@/services/weather';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_QUESTIONS = [
  'Quel leurre utiliser par vent fort ?',
  'Pourquoi mon score est moyen aujourd\'hui ?',
  'Je n\'ai rien pris depuis 1h, que faire ?',
  'Meilleure heure pour le brochet ce soir ?',
];

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN ?? 'localhost'}/api`;

const generateId = () => Date.now().toString() + Math.random().toString(36).substr(2, 9);

export default function CoachScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Bonjour ! Je suis le Coach BitePilot. Posez-moi vos questions sur la peche carnassier, les conditions du jour, ou les techniques adaptees a votre situation.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const listRef = useRef<FlatList>(null);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInput('');

    const userMsg: Message = { id: generateId(), role: 'user', content: trimmed };
    setMessages((prev) => [userMsg, ...prev]);
    setLoading(true);

    try {
      const history = messages.slice(0, 10).map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch(`${API_BASE}/coach`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          profile: {
            level: profile.level || 'intermediaire',
            targetSpecies: profile.targetSpecies,
            gear: profile.gear,
            locationName: profile.locationName,
            fishingModes: profile.fishingModes,
          },
          weatherContext: {
            season: getCurrentSeason(),
            locationName: profile.locationName,
          },
          conversationHistory: history,
        }),
      });

      let answer = '';
      if (res.ok) {
        const data = await res.json() as { answer: string };
        answer = data.answer;
      } else {
        answer = 'Desole, le coach est temporairement indisponible. Verifiez votre connexion.';
      }

      const assistantMsg: Message = { id: generateId(), role: 'assistant', content: answer };
      setMessages((prev) => [assistantMsg, ...prev]);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      const errMsg: Message = {
        id: generateId(),
        role: 'assistant',
        content: 'Impossible de contacter le coach. Verifiez votre connexion internet.',
      };
      setMessages((prev) => [errMsg, ...prev]);
    } finally {
      setLoading(false);
    }
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const botPad = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <View style={[styles.headerBar, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <View style={[styles.avatarWrap, { backgroundColor: colors.primary + '22' }]}>
          <Feather name="anchor" size={18} color={colors.primary} />
        </View>
        <View>
          <Text style={[styles.coachName, { color: colors.foreground }]}>Coach BitePilot</Text>
          <Text style={[styles.coachSubtitle, { color: colors.mutedForeground }]}>Expert peche carnassier</Text>
        </View>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        inverted
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={loading ? (
          <View style={[styles.bubble, styles.assistantBubble, { backgroundColor: colors.card }]}>
            <ActivityIndicator color={colors.primary} size="small" />
          </View>
        ) : null}
        renderItem={({ item }) => (
          <View
            style={[
              styles.bubble,
              item.role === 'user'
                ? [styles.userBubble, { backgroundColor: colors.primary }]
                : [styles.assistantBubble, { backgroundColor: colors.card }],
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                { color: item.role === 'user' ? colors.primaryForeground : colors.foreground },
              ]}
            >
              {item.content}
            </Text>
          </View>
        )}
      />

      {messages.length === 1 && (
        <View style={styles.suggestions}>
          <ScrollHint colors={colors} questions={QUICK_QUESTIONS} onSelect={sendMessage} />
        </View>
      )}

      <View style={[styles.inputBar, { borderTopColor: colors.border, paddingBottom: botPad + 8, backgroundColor: colors.background }]}>
        <TextInput
          style={[styles.textInput, { backgroundColor: colors.card, color: colors.foreground }]}
          placeholder="Posez votre question..."
          placeholderTextColor={colors.mutedForeground}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => sendMessage(input)}
          returnKeyType="send"
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: colors.primary, opacity: !input.trim() || loading ? 0.5 : 1 }]}
          onPress={() => sendMessage(input)}
          disabled={!input.trim() || loading}
          activeOpacity={0.8}
        >
          <Feather name="send" size={18} color={colors.primaryForeground} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function ScrollHint({ colors, questions, onSelect }: {
  colors: ReturnType<typeof useColors>;
  questions: string[];
  onSelect: (q: string) => void;
}) {
  return (
    <View style={styles.quickList}>
      {questions.map((q, i) => (
        <TouchableOpacity
          key={i}
          onPress={() => onSelect(q)}
          activeOpacity={0.8}
          style={[styles.quickChip, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.quickText, { color: colors.foreground }]}>{q}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  avatarWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  coachName: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  coachSubtitle: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  listContent: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  bubble: { borderRadius: 16, padding: 14, maxWidth: '85%' },
  userBubble: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  assistantBubble: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 14, fontFamily: 'Inter_400Regular', lineHeight: 21 },
  suggestions: { paddingHorizontal: 16, paddingBottom: 8 },
  quickList: { gap: 6 },
  quickChip: { borderRadius: 10, padding: 12, borderWidth: 1 },
  quickText: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  textInput: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    maxHeight: 100,
  },
  sendBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
