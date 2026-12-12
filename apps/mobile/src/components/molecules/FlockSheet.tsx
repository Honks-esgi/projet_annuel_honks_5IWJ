import { useEffect, useRef, useState } from 'react';
import {
  Alert, Animated, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet,
  TextInput, TouchableOpacity, TouchableWithoutFeedback, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../../design/tokens';
import { HText } from '../atoms/HText';
import { HAvatar } from '../atoms/HAvatar';
import { api } from '../../lib/api';
import type { ApiFlockDto } from '../../lib/api-types';
import type { FriendListItem } from './FriendRow';

type Mode = 'create' | 'edit';

type Props = {
  visible:   boolean;
  flock?:    ApiFlockDto | null;
  friends:   FriendListItem[];
  onClose:   () => void;
  onSaved:   (flock: ApiFlockDto) => void;
  onDeleted?: () => void;
};

export function FlockSheet({ visible, flock, friends, onClose, onSaved, onDeleted }: Props) {
  const mode: Mode = flock ? 'edit' : 'create';
  const insets     = useSafeAreaInsets();
   
  const slideAnim  = useRef(new Animated.Value(600));

  const [name, setName]           = useState('');
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set());
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(flock?.name ?? '');
       
      setMemberIds(new Set(flock?.members.map((m) => m.userId) ?? []));
      Animated.spring(slideAnim.current, { toValue: 0, useNativeDriver: true, damping: 20, stiffness: 180 }).start();
    } else {
      slideAnim.current.setValue(600);
    }
  }, [visible, flock]);

  const close = () => {
    Animated.timing(slideAnim.current, { toValue: 600, duration: 220, useNativeDriver: true }).start(onClose);
  };

  const toggleMember = (id: string) => {
    setMemberIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      if (mode === 'create') {
        const created = await api.post<ApiFlockDto>('/flocks', { name: name.trim() });
        const results = await Promise.allSettled(
          [...memberIds].map((userId) => api.post(`/flocks/${created.id}/members`, { userId })),
        );
        const failed = results.filter((r) => r.status === 'rejected').length;
        if (failed > 0) setError(`${failed} membre(s) non ajouté(s)`);
        const full = await api.get<ApiFlockDto>(`/flocks/${created.id}`);
        onSaved(full);
      } else if (flock) {
        if (name.trim() !== flock.name) {
          await api.patch(`/flocks/${flock.id}`, { name: name.trim() });
        }
        const existing = new Set(flock.members.map((m) => m.userId));
        const toAdd    = [...memberIds].filter((id) => !existing.has(id));
        const toRemove = [...existing].filter((id) => !memberIds.has(id));
        const results = await Promise.allSettled([
          ...toAdd.map((userId) => api.post(`/flocks/${flock.id}/members`, { userId })),
          ...toRemove.map((userId) => api.delete(`/flocks/${flock.id}/members/${userId}`)),
        ]);
        const failed = results.filter((r) => r.status === 'rejected').length;
        if (failed > 0) setError(`${failed} modification(s) non appliquée(s)`);
        const updated = await api.get<ApiFlockDto>(`/flocks/${flock.id}`);
        onSaved(updated);
      }
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement échoué');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (!flock) return;
    Alert.alert('Supprimer ce flock', `Supprimer "${flock.name}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await api.delete(`/flocks/${flock.id}`).catch(() => {});
          close();
          onDeleted?.();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <TouchableWithoutFeedback onPress={close}>
        <View style={styles.overlay} />
      </TouchableWithoutFeedback>

      {/* eslint-disable-next-line react-hooks/refs */}
      <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg, transform: [{ translateY: slideAnim.current }] }]}>
        {/* Handle */}
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.header}>
          <HText variant="body" color={colors.textPrimary} style={styles.title}>
            {mode === 'create' ? 'Nouveau flock' : 'Modifier le flock'}
          </HText>
          {mode === 'edit' && (
            <TouchableOpacity onPress={confirmDelete} hitSlop={8}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </TouchableOpacity>
          )}
        </View>

        {/* Name input */}
        <TextInput
          style={styles.nameInput}
          value={name}
          onChangeText={setName}
          placeholder="Nom du flock"
          placeholderTextColor={colors.textMuted}
          maxLength={50}
          autoFocus={mode === 'create'}
        />

        {/* Friends list */}
        <HText variant="label" color={colors.textLabel} style={styles.sectionLabel}>MEMBRES</HText>
        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {friends.map((f) => {
            const selected = memberIds.has(f.id);
            return (
              <TouchableOpacity key={f.id} style={styles.memberRow} onPress={() => toggleMember(f.id)}>
                <HAvatar uri={f.avatarUrl} size={36} />
                <HText variant="bodySmall" color={colors.textPrimary} style={styles.memberName}>{f.name}</HText>
                <View style={[styles.radio, selected && styles.radioSelected]}>
                  {selected && <Ionicons name="checkmark" size={12} color={colors.textOnAccent} />}
                </View>
              </TouchableOpacity>
            );
          })}
          {friends.length === 0 && (
            <HText variant="label" color={colors.textMuted} style={styles.empty}>Aucun ami</HText>
          )}
        </ScrollView>

        {error && (
          <HText variant="label" color={colors.danger} accessibilityRole="alert">{error}</HText>
        )}

        {/* Save */}
        <TouchableOpacity
          style={[styles.saveBtn, (!name.trim() || saving) && styles.saveBtnDisabled]}
          onPress={save}
          disabled={!name.trim() || saving}
        >
          <HText variant="body" color={colors.textOnAccent}>
            {saving ? 'Enregistrement...' : mode === 'create' ? 'CREER' : 'ENREGISTRER'}
          </HText>
        </TouchableOpacity>
      </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex:       { flex: 1 },
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    position:        'absolute',
    bottom:          0,
    left:            0,
    right:           0,
    maxHeight:       '80%',
    backgroundColor: colors.surface,
    borderTopLeftRadius:  20,
    borderTopRightRadius: 20,
    paddingHorizontal:    spacing.xl,
    paddingTop:           spacing.sm,
    gap:                  spacing.md,
  },
  handle: {
    alignSelf:       'center',
    width:           40,
    height:          4,
    borderRadius:    2,
    backgroundColor: colors.border,
    marginBottom:    spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title:  { fontFamily: 'Syne_700Bold', fontSize: 16 },
  nameInput: {
    backgroundColor:   colors.bg,
    borderWidth:       1,
    borderColor:       colors.border,
    borderRadius:      10,
    paddingHorizontal: spacing.md,
    paddingVertical:   spacing.sm,
    color:             colors.textPrimary,
    fontFamily:        'Syne_400Regular',
    fontSize:          16,
  },
  sectionLabel: { letterSpacing: 0.6 },
  list:         { maxHeight: 260 },
  memberRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing.md,
    paddingVertical: spacing.sm,
  },
  memberName: { flex: 1 },
  radio: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 1.5, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  radioSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  empty:   { textAlign: 'center', paddingVertical: spacing.xl },
  saveBtn: {
    backgroundColor: colors.accent,
    borderRadius:    12,
    paddingVertical: spacing.md,
    alignItems:      'center',
  },
  saveBtnDisabled: { opacity: 0.4 },
});
