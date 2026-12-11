import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HButton } from '../components/atoms/HButton';
import { HTextInput } from '../components/atoms/HTextInput';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { api, type TokensResponse } from '../lib/api';
import { PASSWORD } from '../lib/validation';
import { useAuthStore } from '../store/auth';

export function ChangePasswordScreen() {
  const [current, setCurrent]   = useState('');
  const [next, setNext]         = useState('');
  const [confirm, setConfirm]   = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const check = PASSWORD.safeParse(next);
  const nextError = next.length > 0 ? check.error?.issues[0].message : undefined;
  const valid = current.length > 0 && check.success && next === confirm;

  const submit = async () => {
    if (!valid || loading) return;
    setLoading(true);
    setError(null);
    try {
      const tokens = await api.post<TokensResponse>('/users/me/password', {
        currentPassword: current,
        newPassword: next,
      });
      // the previous refresh token is revoked
      useAuthStore.getState().setTokens(tokens.access_token, tokens.refresh_token);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur lors du changement de mot de passe');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader title="Mot de passe" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <HTextInput
          label="MOT DE PASSE ACTUEL"
          value={current}
          onChangeText={setCurrent}
          secureTextEntry
          autoCapitalize="none"
        />
        <HTextInput
          label="NOUVEAU MOT DE PASSE"
          value={next}
          onChangeText={setNext}
          secureTextEntry
          autoCapitalize="none"
          error={nextError}
        />
        <HTextInput
          label="CONFIRMER LE NOUVEAU MOT DE PASSE"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoCapitalize="none"
          error={confirm.length > 0 && next !== confirm ? 'Les mots de passe ne correspondent pas' : undefined}
        />
        {error && (
          <HText variant="label" color={colors.danger} accessibilityRole="alert">
            {error}
          </HText>
        )}
        <View style={styles.actions}>
          <HButton
            variant="primary"
            label={loading ? 'ENREGISTREMENT...' : 'ENREGISTRER'}
            size="full"
            disabled={!valid || loading}
            onPress={submit}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  scroll:  { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.lg },
  actions: { paddingTop: spacing.md },
});
