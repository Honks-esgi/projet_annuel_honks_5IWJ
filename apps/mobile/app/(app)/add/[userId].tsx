import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { HAvatar } from '../../../src/components/atoms/HAvatar';
import { HButton } from '../../../src/components/atoms/HButton';
import { HText } from '../../../src/components/atoms/HText';
import { HScreenHeader } from '../../../src/components/molecules/HScreenHeader';
import { colors, spacing } from '../../../src/design/tokens';
import { api } from '../../../src/lib/api';
import type { ApiPublicUserDto } from '../../../src/lib/api-types';

export default function AddByLinkScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const [user, setUser]       = useState<ApiPublicUserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [sent, setSent]       = useState(false);
  const [error, setError]     = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    api
      .get<ApiPublicUserDto>(`/users/${userId}`)
      .then(setUser)
      .catch(() => setError('Utilisateur introuvable'))
      .finally(() => setLoading(false));
  }, [userId]);

  const send = async () => {
    if (!user) return;
    try {
      await api.post('/friends/requests', { targetUserId: user.id });
      setSent(true);
    } catch {
      setError("Impossible d'envoyer la demande");
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader title="Ajouter un ami" />
      <View style={styles.content}>
        {loading && <ActivityIndicator color={colors.textMuted} />}
        {error && <HText variant="body" color={colors.danger}>{error}</HText>}
        {user && (
          <>
            <HAvatar uri={user.avatarUrl} size={80} />
            <HText variant="body" color={colors.textPrimary}>
              {user.firstName} {user.lastName}
            </HText>
            <HText variant="label" color={colors.textMuted}>@{user.username}</HText>
            {sent ? (
              <HText variant="label" color={colors.textMuted}>Demande envoyée</HText>
            ) : (
              <HButton variant="primary" label="Envoyer une demande" onPress={send} />
            )}
            <HButton variant="ghost" label="Retour" onPress={() => router.back()} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
});
