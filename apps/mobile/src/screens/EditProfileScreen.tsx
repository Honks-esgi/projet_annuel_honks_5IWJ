import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { HButton } from '../components/atoms/HButton';
import { HText } from '../components/atoms/HText';
import { HTextInput } from '../components/atoms/HTextInput';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { colors, spacing } from '../design/tokens';
import { api, ApiError } from '../lib/api';
import { ProfileFormData, profileSchema } from '../lib/validation';
import { useAuthStore, type AuthUser } from '../store/auth';

export function EditProfileScreen() {
  const user    = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const { control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName:  user?.lastName ?? '',
      username:  user?.username ?? '',
    },
  });

  const onSubmit = async (data: ProfileFormData) => {
    try {
      setUser(await api.patch<AuthUser & { createdAt: string }>('/users/me', data));
      router.back();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erreur inconnue';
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
});
