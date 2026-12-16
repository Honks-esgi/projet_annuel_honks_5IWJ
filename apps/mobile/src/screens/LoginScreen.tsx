import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthHeader } from '../components/molecules/AuthHeader';
import { OAuthButtons } from '../components/molecules/OAuthButtons';
import { HButton } from '../components/atoms/HButton';
import { HText } from '../components/atoms/HText';
import { HTextInput } from '../components/atoms/HTextInput';
import { colors, spacing } from '../design/tokens';
import { LoginFormData, loginSchema } from '../lib/validation';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth';
import type { AuthUser } from '../store/auth';
import { showToast } from '../lib/toast';

export function LoginScreen() {
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

  const { login } = useAuthStore();

  const onSubmit = async (data: LoginFormData) => {
    try {
      const res = await api.post<{
        access_token: string;
        refresh_token: string;
        user: AuthUser;
      }>('/auth/login', { email: data.email, password: data.password });
      login(res.user, res.access_token, res.refresh_token);
      router.replace('/(app)' as any);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Connexion impossible';
      showToast('error', message);
      setError('root', { message });
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader subtitle="Qui est dispo ce soir ?" />

        <View style={styles.form}>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value } }) => (
              <HTextInput
                label="EMAIL"
                placeholder="Ton email"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                value={value}
                onChangeText={onChange}
                error={errors.email?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, value } }) => (
              <HTextInput
                label="MOT DE PASSE"
                placeholder="Ton mot de passe"
                secureTextEntry
                autoComplete="password"
                value={value}
                onChangeText={onChange}
                error={errors.password?.message}
              />
            )}
          />

          <TouchableOpacity
            style={styles.forgotLink}
            onPress={() => router.push('/(auth)/forgot-password' as any)}
          >
            <HText variant="label" color={colors.accent}>
              Mot de passe oublié ?
            </HText>
          </TouchableOpacity>

          {errors.root && (
            <HText variant="label" color={colors.error} accessibilityRole="alert">
              {errors.root.message}
            </HText>
          )}

          <HButton
            variant="primary"
            label="SE CONNECTER"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
          />

          <OAuthButtons />
        </View>

        <View style={styles.footer}>
          <HText variant="body" color={colors.textMuted}>
            Pas encore de compte ?{' '}
          </HText>
          <TouchableOpacity onPress={() => router.push('/(auth)/register' as any)}>
            <HText variant="body" color={colors.accent}>
              Inscription
            </HText>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex:      { flex: 1, backgroundColor: colors.bg },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
  form:      { gap: spacing.lg, paddingBottom: spacing.lg },
  forgotLink: { alignSelf: 'flex-end' },
  divider:   { paddingVertical: spacing.xl },
  oauthRow:  { flexDirection: 'row', gap: spacing.md },
  footer: {
    flexDirection:  'row',
    justifyContent: 'center',
    alignItems:     'center',
    paddingTop:     spacing.xxl,
    flexWrap:       'wrap',
  },
});
