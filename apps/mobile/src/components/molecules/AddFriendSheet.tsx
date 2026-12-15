import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { HAvatar } from '../atoms/HAvatar';
import { HText } from '../atoms/HText';
import { HButton } from '../atoms/HButton';
import { HSearchInput } from '../atoms/HSearchInput';
import { colors, spacing } from '../../design/tokens';
import { api, ApiError } from '../../lib/api';
import type { ApiPublicUserDto } from '../../lib/api-types';
import { useAuthStore } from '../../store/auth';

type Tab = 'myqr' | 'scan' | 'search';

type Props = {
  visible: boolean;
  onClose: () => void;
  onAdded: () => void;
};

const DEEP_LINK_BASE = 'honks://add/';

function UserRow({ user, pending, onAdd }: { user: ApiPublicUserDto; pending: boolean; onAdd: (id: string) => Promise<void> }) {
  return (
    <View style={styles.resultRow}>
      <HAvatar uri={user.avatarUrl} size={36} />
      <View style={styles.resultInfo}>
        <HText variant="body" color={colors.textPrimary}>@{user.username}</HText>
      </View>
      {pending ? (
        <ActivityIndicator size="small" color={colors.textMuted} />
      ) : (
        <TouchableOpacity onPress={() => void onAdd(user.id)} hitSlop={8}>
          <Ionicons name="person-add-outline" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

export function AddFriendSheet({ visible, onClose, onAdded }: Props) {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<Tab>('myqr');
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [scanResult, setScanResult] = useState<ApiPublicUserDto | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [addQuery, setAddQuery] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<ApiPublicUserDto[]>([]);
  const [suggestions, setSuggestions] = useState<ApiPublicUserDto[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
   
  const [slideAnim] = useState(() => new Animated.Value(600));

  useEffect(() => {
    if (tab === 'search') {
      setSuggestions([]);
      void (async () => {
        try {
          setSuggestions(await api.get<ApiPublicUserDto[]>('/users/suggestions'));
        } catch {
          // non-blocking
        }
      })();
    }
  }, [tab]);

  useEffect(() => {
    if (visible) {
      setTab('myqr');

      setScanned(false);

      setScanResult(null);

      setScanError(null);

      setSendError(null);

      setAddQuery('');

      setSearchResults([]);
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    } else {
      Animated.timing(slideAnim, { toValue: 600, duration: 200, useNativeDriver: true }).start();
    }
  }, [visible, slideAnim]);

  useEffect(() => {
    if (tab !== 'search' || addQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const q = addQuery.trim();
    setSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        setSearchResults(await api.get<ApiPublicUserDto[]>(`/users/search?q=${encodeURIComponent(q)}`));
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [addQuery, tab]);

  const sendRequest = async (targetUserId: string) => {
    setPendingIds((s) => new Set(s).add(targetUserId));
    setSendError(null);
    try {
      await api.post('/friends/requests', { targetUserId });
      setSearchResults((prev) => prev.filter((u) => u.id !== targetUserId));
      setScanResult(null);
      onAdded();
    } catch (e) {
      const already = e instanceof ApiError && e.status === 409;
      setSendError(already ? 'Demande déjà envoyée, ou vous êtes déjà amis' : 'Demande non envoyée, réessaie');
    } finally {
      setPendingIds((s) => { const n = new Set(s); n.delete(targetUserId); return n; });
    }
  };

  const handleBarcode = async ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    setScanError(null);
    if (!data.startsWith(DEEP_LINK_BASE)) {
      setScanError('QR code non reconnu');
      return;
    }
    const targetId = data.slice(DEEP_LINK_BASE.length);
    try {
      const u = await api.get<ApiPublicUserDto>(`/users/${targetId}`);
      setScanResult(u);
    } catch {
      setScanError('Utilisateur introuvable');
    }
  };

  const shareLink = async () => {
    if (!user) return;
    await Share.share({
      message: `Rejoins-moi sur Honks ! ${DEEP_LINK_BASE}${user.id}`,
    });
  };

  const myQrValue = user ? `${DEEP_LINK_BASE}${user.id}` : '';

  return (
    <Modal transparent animationType="none" visible={visible} onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      <Animated.View style={[styles.sheet, { transform: [{ translateY: slideAnim }] }]}>
        {/* Handle */}
        <View style={styles.handle} />

        {/* Tabs */}
        <View style={styles.tabs}>
          {(['myqr', 'scan', 'search'] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.tab, tab === t && styles.tabActive]}
              onPress={() => { setTab(t); setScanned(false); setScanResult(null); setScanError(null); }}
            >
              <Ionicons
                name={t === 'myqr' ? 'qr-code' : t === 'scan' ? 'scan' : 'search'}
                size={16}
                color={tab === t ? colors.textPrimary : colors.textMuted}
              />
              <HText variant="label" color={tab === t ? colors.textPrimary : colors.textMuted}>
                {t === 'myqr' ? 'Mon QR' : t === 'scan' ? 'Scanner' : 'Rechercher'}
              </HText>
            </TouchableOpacity>
          ))}
        </View>

        {sendError && (
          <HText variant="label" color={colors.danger} accessibilityRole="alert" style={styles.center}>
            {sendError}
          </HText>
        )}

        {/* My QR tab */}
        {tab === 'myqr' && (
          <View style={styles.qrPanel}>
            <View style={styles.qrWrap}>
              {myQrValue ? (
                <QRCode
                  value={myQrValue}
                  size={200}
                  color={colors.textPrimary}
                  backgroundColor={colors.surface}
                />
              ) : null}
            </View>
            <HText variant="body" color={colors.textMuted} style={styles.qrHint}>
              {"Montre ce QR à un ami pour qu'il t'ajoute"}
            </HText>
            <HButton variant="ghost" label="Partager le lien" icon="share-outline" onPress={shareLink} />
          </View>
        )}

        {/* Scan tab */}
        {tab === 'scan' && (
          <View style={styles.scanPanel}>
            {!cameraPermission?.granted ? (
              <View style={styles.permPanel}>
                <HText variant="body" color={colors.textMuted} style={styles.center}>
                  Accès caméra requis pour scanner
                </HText>
                <HButton variant="primary" label="Autoriser" onPress={requestCameraPermission} />
              </View>
            ) : scanResult ? (
              <View style={styles.scanResult}>
                <HAvatar uri={scanResult.avatarUrl} size={64} />
                <HText variant="body" color={colors.textPrimary}>@{scanResult.username}</HText>
                <HButton
                  variant="primary"
                  label="Envoyer une demande"
                  loading={pendingIds.has(scanResult.id)}
                  onPress={() => void sendRequest(scanResult.id)}
                />
                <TouchableOpacity onPress={() => { setScanned(false); setScanResult(null); }}>
                  <HText variant="label" color={colors.textMuted}>Scanner à nouveau</HText>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.cameraWrap}>
                <CameraView
                  style={styles.camera}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={scanned ? undefined : handleBarcode}
                />
                {scanError && (
                  <View style={styles.scanErrorWrap}>
                    <HText variant="label" color={colors.danger}>{scanError}</HText>
                    <TouchableOpacity onPress={() => { setScanned(false); setScanError(null); }}>
                      <HText variant="label" color={colors.textMuted}>Réessayer</HText>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        )}

        {/* Search tab */}
        {tab === 'search' && (
          <View style={styles.searchPanel}>
            <HSearchInput
              placeholder="Rechercher par nom ou pseudo..."
              value={addQuery}
              onChangeText={setAddQuery}
            />
            {searchLoading && <ActivityIndicator size="small" color={colors.textMuted} style={styles.loader} />}
            {!searchLoading && addQuery.trim().length >= 2 && searchResults.map((u) => (
              <UserRow key={u.id} user={u} pending={pendingIds.has(u.id)} onAdd={sendRequest} />
            ))}
            {addQuery.trim().length < 2 && suggestions.length > 0 && (
              <>
                <HText variant="label" color={colors.textMuted} style={styles.sectionLabel}>
                  Suggestions — jeux en commun
                </HText>
                {suggestions.map((u) => (
                  <UserRow key={u.id} user={u} pending={pendingIds.has(u.id)} onAdd={sendRequest} />
                ))}
              </>
            )}
          </View>
        )}
      </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex:     { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    position:        'absolute',
    bottom:          0,
    left:            0,
    right:           0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom:   40,
    minHeight:       480,
  },
  handle: {
    width:           40,
    height:          4,
    borderRadius:    2,
    backgroundColor: colors.border,
    alignSelf:       'center',
    marginTop:       spacing.md,
    marginBottom:    spacing.md,
  },
  tabs: {
    flexDirection:  'row',
    marginHorizontal: spacing.xl,
    backgroundColor: colors.surfaceAlt,
    borderRadius:   10,
    padding:        4,
    gap:            4,
  },
  tab: {
    flex:           1,
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'center',
    gap:            spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius:   8,
  },
  tabActive: { backgroundColor: colors.surface },

  qrPanel: { alignItems: 'center', padding: spacing.xl, gap: spacing.lg },
  qrWrap: {
    padding:         spacing.lg,
    backgroundColor: colors.surface,
    borderRadius:    16,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  qrHint: { textAlign: 'center' },

  scanPanel:  { flex: 1, minHeight: 320 },
  permPanel:  { alignItems: 'center', padding: spacing.xl, gap: spacing.lg },
  center:     { textAlign: 'center' },
  cameraWrap: { flex: 1, minHeight: 320, borderRadius: 12, overflow: 'hidden', margin: spacing.xl },
  camera:     { flex: 1 },
  scanErrorWrap: { position: 'absolute', bottom: spacing.lg, alignSelf: 'center', alignItems: 'center', gap: spacing.sm },
  scanResult: { alignItems: 'center', padding: spacing.xl, gap: spacing.md },

  searchPanel: { padding: spacing.xl, gap: spacing.md },
  loader: { alignSelf: 'center', marginVertical: spacing.sm },
  sectionLabel: { marginTop: spacing.sm },
  resultRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            spacing.md,
    paddingVertical: spacing.sm,
  },
  resultInfo: { flex: 1 },
});
