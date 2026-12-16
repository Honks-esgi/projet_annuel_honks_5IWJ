import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '../../design/tokens';
import {
  type EnabledProvider,
  type OAuthProviderId,
  PROVIDER_META,
  fetchEnabledProviders,
  loginWithProvider,
} from '../../lib/oauth';
import { showToast } from '../../lib/toast';
import { useAuthStore } from '../../store/auth';
import { HText } from '../atoms/HText';

export function OAuthButtons() {
  const [providers, setProviders] = useState<EnabledProvider[]>([]);
  const [busyProvider, setBusyProvider] = useState<OAuthProviderId | null>(null);
  const login = useAuthStore((s) => s.login);

  useEffect(() => {
    let active = true;
    void fetchEnabledProviders()
      .then((list) => {
        if (active) setProviders(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (providers.length === 0) return null;

  const handlePress = async (provider: OAuthProviderId) => {
    setBusyProvider(provider);
    try {
      const res = await loginWithProvider(provider);
      if (!res) return;
      login(res.user, res.access_token, res.refresh_token);
      router.replace('/(app)');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Connexion OAuth impossible';
      showToast('error', msg);
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <HText variant="label" color={colors.textMuted}>
          OU CONTINUER AVEC
        </HText>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.grid}>
        {providers.map((p) => {
          const meta = PROVIDER_META[p.id];
          const busy = busyProvider === p.id;
          return (
            <TouchableOpacity
              key={p.id}
              style={styles.btn}
              disabled={busyProvider !== null}
              onPress={() => void handlePress(p.id)}
              accessibilityRole="button"
              accessibilityLabel={`Se connecter avec ${meta.label}`}
            >
              {busy ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <Ionicons
                  name={meta.icon}
                  size={20}
                  color={meta.color}
                />
              )}
              <HText variant="bodySmall" color={colors.textPrimary}>
                {meta.label}
              </HText>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, marginTop: spacing.lg },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  btn: {
    flexGrow: 1,
    minWidth: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radii.button,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
