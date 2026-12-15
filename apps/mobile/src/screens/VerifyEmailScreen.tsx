import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HButton } from '../components/atoms/HButton';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { api } from '../lib/api';
import { useAuthStore, type AuthUser } from '../store/auth';

const RESEND_COOLDOWN = 60;

export function VerifyEmailScreen() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCooldown = () => {
    setCooldown(RESEND_COOLDOWN);
    intervalRef.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  };

  const sendCode = async () => {
    setError(null);
    try {
      await api.post('/auth/send-verification', {});
      startCooldown();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d'envoyer le code");
    }
  };

  useEffect(() => {
    void sendCode();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const submit = async () => {
    if (code.length !== 6 || loading) return;
    setLoading(true);
    setError(null);
    try {
      await api.post('/auth/verify-email', { code });
      const updated = await api.get<AuthUser>('/users/me');
      setUser(updated);
      router.replace('/(app)');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Code incorrect ou expiré');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader title="Vérification email" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <HText variant="body" color={colors.textLabel}>
          Un code à 6 chiffres a été envoyé à{' '}
          <HText variant="body" color={colors.textPrimary}>
            {user?.email ?? ''}
          </HText>
          .
        </HText>

        <View style={styles.inputWrap}>
          <TextInput
            style={styles.codeInput}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="numeric"
            maxLength={6}
            placeholder="000000"
            placeholderTextColor={colors.textPlaceholder}
            autoFocus
            textAlign="center"
          />
        </View>

        {error && (
          <HText variant="label" color={colors.danger} accessibilityRole="alert">
            {error}
          </HText>
        )}

        <HButton
          variant="primary"
          label={loading ? 'VÉRIFICATION...' : 'VÉRIFIER'}
          size="full"
          disabled={code.length !== 6 || loading}
          onPress={submit}
        />

        <HButton
          variant="ghost"
          label={cooldown > 0 ? `RENVOYER (${cooldown}s)` : 'RENVOYER LE CODE'}
          size="full"
          disabled={cooldown > 0}
          onPress={sendCode}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  scroll:  { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.lg },
  inputWrap: { alignItems: 'center' },
  codeInput: {
    backgroundColor:  colors.surface,
    borderWidth:      1,
    borderColor:      colors.border,
    borderRadius:     12,
    color:            colors.textPrimary,
    fontSize:         28,
    letterSpacing:    8,
    paddingVertical:  spacing.lg,
    paddingHorizontal: spacing.xl,
    width:            200,
    fontFamily:       'IBMPlexMono_400Regular',
  },
});
