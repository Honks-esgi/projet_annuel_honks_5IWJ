import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '../design/tokens';
import {
  type EnabledProvider,
  type LinkedAccount,
  type OAuthProviderId,
  PROVIDER_META,
  fetchEnabledProviders,
  fetchLinkedAccounts,
  linkProvider,
  unlinkProvider,
} from '../lib/oauth';
import { showToast } from '../lib/toast';
import { HText } from '../components/atoms/HText';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { HSettingsCard } from '../components/molecules/HSettingsCard';

export function LinkedAccountsScreen() {
  const [providers, setProviders] = useState<EnabledProvider[]>([]);
  const [accounts, setAccounts] = useState<LinkedAccount[]>([]);
  const [hasPassword, setHasPassword] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busyProvider, setBusyProvider] = useState<OAuthProviderId | null>(null);

  const load = useCallback(async () => {
    try {
      const [enabled, linked] = await Promise.all([
        fetchEnabledProviders(),
        fetchLinkedAccounts(),
      ]);
      setProviders(enabled);
      setAccounts(linked.accounts);
      setHasPassword(linked.hasPassword);
    } catch (e) {
      showToast(
        'error',
        e instanceof Error ? e.message : 'Impossible de charger les comptes',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLink = async (provider: OAuthProviderId) => {
    setBusyProvider(provider);
    try {
      const ok = await linkProvider(provider);
      if (ok) {
        showToast('success', `${PROVIDER_META[provider].label} lié !`);
        await load();
      }
    } catch (e) {
      showToast(
        'error',
        e instanceof Error ? e.message : 'Impossible de lier ce compte',
      );
    } finally {
      setBusyProvider(null);
    }
  };

  const handleUnlink = (provider: OAuthProviderId) => {
    const remaining = accounts.filter((a) => a.provider !== provider).length;
    if (!hasPassword && remaining === 0) {
      showToast(
        'error',
        'Ajoute un mot de passe ou un autre compte avant de délier le dernier accès.',
      );
      return;
    }

    Alert.alert(
      'Délier ce compte ?',
      `Tu ne pourras plus te connecter avec ${PROVIDER_META[provider].label} tant qu'il ne sera pas relié.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Délier',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusyProvider(provider);
              try {
                await unlinkProvider(provider);
                showToast('success', `${PROVIDER_META[provider].label} délié`);
                await load();
              } catch (e) {
                showToast(
                  'error',
                  e instanceof Error ? e.message : 'Erreur lors du déliage',
                );
              } finally {
                setBusyProvider(null);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader
        title="Comptes liés"
        right={
          <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content}>
        <HText variant="body" color={colors.textMuted}>
          Lie tes comptes externes pour te connecter à Honks avec n&apos;importe
          lequel d&apos;entre eux.
        </HText>

        {loading ? (
          <ActivityIndicator color={colors.accent} style={styles.loader} />
        ) : providers.length === 0 ? (
          <HSettingsCard>
            <View style={styles.emptyBox}>
              <HText variant="body" color={colors.textMuted}>
                Aucun provider externe configuré sur le serveur pour le moment.
              </HText>
            </View>
          </HSettingsCard>
        ) : (
          <HSettingsCard>
            {providers.map((p) => {
              const meta = PROVIDER_META[p.id];
              const linked = accounts.find((a) => a.provider === p.id);
              const busy = busyProvider === p.id;
              return (
                <View key={p.id} style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Ionicons
                      name={meta.icon}
                      size={20}
                      color={meta.color}
                    />
                    <View style={styles.rowText}>
                      <HText variant="body" color={colors.textPrimary}>
                        {meta.label}
                      </HText>
                      <HText variant="label" color={colors.textMuted}>
                        {linked ? linked.displayName || 'Lié' : 'Non lié'}
                      </HText>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      linked ? styles.unlinkBtn : styles.linkBtn,
                    ]}
                    disabled={busyProvider !== null}
                    onPress={() =>
                      linked ? handleUnlink(p.id) : void handleLink(p.id)
                    }
                  >
                    {busy ? (
                      <ActivityIndicator
                        size="small"
                        color={linked ? colors.danger : colors.textOnAccent}
                      />
                    ) : (
                      <HText
                        variant="label"
                        color={linked ? colors.danger : colors.textOnAccent}
                      >
                        {linked ? 'DÉLIER' : 'LIER'}
                      </HText>
                    )}
                  </TouchableOpacity>
                </View>
              );
            })}
          </HSettingsCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg },
  loader: { marginTop: spacing.xl },
  emptyBox: { padding: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  rowText: { gap: 2, flex: 1 },
  actionBtn: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.button,
  },
  linkBtn: { backgroundColor: colors.accent },
  unlinkBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.danger,
  },
});
