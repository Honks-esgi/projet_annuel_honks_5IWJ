import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Ionicons } from '@expo/vector-icons';
import { HButton } from '../components/atoms/HButton';
import { HText } from '../components/atoms/HText';
import { HTextInput } from '../components/atoms/HTextInput';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { colors, spacing } from '../design/tokens';
import { api } from '../lib/api';
import { useAuthStore, AuthUser } from '../store/auth';

const schema = z.object({
  firstName: z.string().min(1),
  lastName:  z.string().min(1),
  username:  z.string().min(3),
});
type FormData = z.infer<typeof schema>;

export function EditProfileScreen() {
  const user    = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const { control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName:  user?.lastName ?? '',
      username:  user?.username ?? '',
    },
  });

  const onSubmit = async (data: FormData) => {
    try {
      const updated = await api.patch<AuthUser>('/users/me', data);
      setUser(updated);
      router.back();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erreur';
      setError('root', { message: msg });
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <HScreenHeader
        title="Modifier le profil"
        right={
          <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Controller
          control={control}
          name="firstName"
          render={({ field: { onChange, value } }) => (
            <HTextInput label="Prénom" value={value} onChangeText={onChange} error={errors.firstName?.message} />
          )}
        />
        <Controller
          control={control}
          name="lastName"
          render={({ field: { onChange, value } }) => (
            <HTextInput label="Nom" value={value} onChangeText={onChange} error={errors.lastName?.message} />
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
          <HText variant="label" color={colors.danger}>{errors.root.message}</HText>
        )}
        <View style={styles.actions}>
          <HButton label="Enregistrer" onPress={handleSubmit(onSubmit)} loading={isSubmitting} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, gap: spacing.lg },
  actions: { marginTop: spacing.xl },
});
