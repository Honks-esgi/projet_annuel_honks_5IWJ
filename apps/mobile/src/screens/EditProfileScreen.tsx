import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { HAvatar } from '../components/atoms/HAvatar';
import { HButton } from '../components/atoms/HButton';
import { HText } from '../components/atoms/HText';
import { HTextInput } from '../components/atoms/HTextInput';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { colors, spacing } from '../design/tokens';
import { api, ApiError } from '../lib/api';
import { ProfileFormData, profileSchema } from '../lib/validation';
import { useAuthStore, type AuthUser } from '../store/auth';
import { showToast } from '../lib/toast';

const AVATAR_SIZE = 80;

export function EditProfileScreen() {
  const user    = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [avatarLoading, setAvatarLoading] = useState(false);

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Accès refusé',
        'Autorise l\'accès à ta galerie dans les réglages.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Réglages', onPress: () => Linking.openSettings() },
        ],
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    setAvatarLoading(true);
    try {
      // fetch(uri) reads the local file into a Blob — required on New Architecture
      // where FormData + file:// URI is unreliable with the JSI fetch implementation
      const blob = await fetch(asset.uri).then((r) => r.blob());
      const form = new FormData();
      form.append('avatar', new File([blob], 'avatar.jpg', { type: 'image/jpeg' }));
      setUser(await api.upload<AuthUser>('/users/me/avatar', form));
    } catch (e) {
      const tooBig = e instanceof ApiError && e.status === 413;
      showToast('error', tooBig ? 'La photo dépasse 5 Mo.' : 'Réessaie dans un instant.');
    } finally {
      setAvatarLoading(false);
    }
  };

  const { control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName:  user?.lastName ?? '',
      username:  user?.username ?? '',
      birthDate: user?.birthDate ?? '',
    },
  });

  const onSubmit = async (data: ProfileFormData) => {
    const payload = { ...data, birthDate: data.birthDate || null };
    try {
      setUser(await api.patch<AuthUser & { createdAt: string }>('/users/me', payload));
      router.back();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erreur inconnue';
      showToast('error', message);
      if (e instanceof ApiError && e.status === 409) setError('username', { message: 'Pseudo déjà utilisé' });
      else setError('root', { message });
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <HScreenHeader
        title="Modifier le profil"
        right={
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Fermer"
          >
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={pickAvatar} style={styles.avatarWrap} disabled={avatarLoading} accessibilityRole="button" accessibilityLabel="Changer la photo de profil">
            <HAvatar uri={user?.avatarUrl} size={AVATAR_SIZE} />
            <View style={styles.avatarBadge}>
              {avatarLoading
                ? <ActivityIndicator size={12} color={colors.textPrimary} />
                : <Ionicons name="camera" size={12} color={colors.textPrimary} />}
            </View>
          </TouchableOpacity>
          <HText variant="label" color={colors.textMuted}>Changer la photo</HText>
        </View>
        <Controller
          control={control}
          name="firstName"
          render={({ field: { onChange, value } }) => (
            <HTextInput label="Prénom" value={value} onChangeText={onChange} autoComplete="given-name" error={errors.firstName?.message} />
          )}
        />
        <Controller
          control={control}
          name="lastName"
          render={({ field: { onChange, value } }) => (
            <HTextInput label="Nom" value={value} onChangeText={onChange} autoComplete="family-name" error={errors.lastName?.message} />
          )}
        />
        <Controller
          control={control}
          name="username"
          render={({ field: { onChange, value } }) => (
            <HTextInput label="Nom d'utilisateur" value={value} onChangeText={onChange} autoCapitalize="none" error={errors.username?.message} />
          )}
        />
        <Controller
          control={control}
          name="birthDate"
          render={({ field: { onChange, value } }) => (
            <HTextInput
              label="Date de naissance"
              value={value ?? ''}
              onChangeText={onChange}
              placeholder="AAAA-MM-JJ"
              keyboardType="default"
              error={errors.birthDate?.message}
            />
          )}
        />
        {errors.root && (
          <HText variant="label" color={colors.danger} accessibilityRole="alert">
            {errors.root.message}
          </HText>
        )}
        <View style={styles.actions}>
          <HButton variant="primary" label="Enregistrer" onPress={handleSubmit(onSubmit)} loading={isSubmitting} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  flex:    { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.lg },
  actions: { marginTop: spacing.xl },

  avatarSection: { alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.sm },
  avatarWrap:    { position: 'relative' },
  avatarBadge:   {
    position:        'absolute',
    bottom:          0,
    right:           0,
    width:           24,
    height:          24,
    borderRadius:    12,
    backgroundColor: colors.surface,
    borderWidth:     1,
    borderColor:     colors.border,
    alignItems:      'center',
    justifyContent:  'center',
  },
});
