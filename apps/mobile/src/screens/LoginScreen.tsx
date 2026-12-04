import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthHeader } from '../components/molecules/AuthHeader';
import { HButton } from '../components/atoms/HButton';
import { HDivider } from '../components/atoms/HDivider';
import { HOAuthButton } from '../components/atoms/HOAuthButton';
import { HText } from '../components/atoms/HText';
import { HTextInput } from '../components/atoms/HTextInput';
import { colors, spacing } from '../design/tokens';
import { LoginFormData, loginSchema } from '../lib/validation';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth';
import type { AuthUser } from '../store/auth';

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
      }>('/auth/login', { username: data.username, password: data.password });
      login(res.user, res.access_token, res.refresh_token);
      router.replace('/(app)' as any);
    } catch (e) {
      setError('username', { message: (e as Error).message ?? 'Identifiants incorrects' });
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

        {/* DEV — mock credentials: test@honks.app / honks123 */}
        <View style={styles.form}>
          <Controller
            control={control}
            name="username"
            render={({ field: { onChange, value } }) => (
              <HTextInput
                label="USERNAME"
                placeholder="Ton pseudo"
                autoCapitalize="none"
                autoComplete="username"
                value={value}
                onChangeText={onChange}
                error={errors.username?.message}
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

          <TouchableOpacity onPress={() => {}} style={styles.forgotLink}>
            <HText variant="body" color={colors.accent}>
              Mot de passe oublié ?
            </HText>
          </TouchableOpacity>

          <HButton
            variant="primary"
            label="SE CONNECTER"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
          />
        </View>

        <View style={styles.divider}>
          <HDivider label="OU CONTINUER AVEC" />
        </View>

        <View style={styles.oauthRow}>
          <HOAuthButton provider="google"  onPress={() => {}} />
          <HOAuthButton provider="discord" onPress={() => {}} />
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
