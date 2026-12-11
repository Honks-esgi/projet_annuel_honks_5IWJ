import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, spacing } from '../design/tokens';
import { HButton } from '../components/atoms/HButton';
import { HText } from '../components/atoms/HText';
import { HTextInput } from '../components/atoms/HTextInput';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { api, ApiError } from '../lib/api';
import { useAuthStore } from '../store/auth';
import { useNotifStore } from '../store/notifs';
import { disconnectSocket } from '../store/socket';

export function DeleteAccountScreen() {
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await api.delete('/users/me', { password });
      disconnectSocket();
      useNotifStore.getState().reset();
      useAuthStore.getState().logout();
    } catch (e) {
      const wrong = e instanceof ApiError && e.status === 400;
      setError(wrong ? 'Mot de passe incorrect' : 'Suppression impossible, réessaie');
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader title="Supprimer le compte" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <HText variant="body" color={colors.textPrimary}>
          Cette action est définitive. Ton profil, tes amis et tes Honks seront supprimés, et les
          sessions que tu héberges seront terminées.
        </HText>
        <HTextInput
          label="MOT DE PASSE"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          error={error ?? undefined}
        />
        <HButton
          variant="primary"
          label="Supprimer définitivement"
          onPress={submit}
          loading={loading}
          disabled={password.length === 0}
          style={styles.danger}
        />
        <HButton variant="ghost" label="Annuler" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, gap: spacing.lg },
  danger:  { backgroundColor: colors.danger, shadowColor: colors.danger },
});
