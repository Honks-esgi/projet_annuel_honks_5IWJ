import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthHeader } from '../components/molecules/AuthHeader';
import { OAuthButtons } from '../components/molecules/OAuthButtons';
import { HButton } from '../components/atoms/HButton';
import { HText } from '../components/atoms/HText';
import { HTextInput } from '../components/atoms/HTextInput';
import { colors, spacing } from '../design/tokens';
import { RegisterFormData, registerSchema } from '../lib/validation';
import { api, ApiError } from '../lib/api';
import { useAuthStore } from '../store/auth';
import type { AuthUser } from '../store/auth';
import { showToast } from '../lib/toast';

export function RegisterScreen() {
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({ resolver: zodResolver(registerSchema) });

  const { login } = useAuthStore();

  const onSubmit = async (data: RegisterFormData) => {
    try {
      const res = await api.post<{
        access_token: string;
        refresh_token: string;
        user: AuthUser;
      }>('/auth/register', {
        firstName: data.firstName,
        lastName: data.lastName,
        username: data.username,
        email: data.email,
        password: data.password,
      });
      login(res.user, res.access_token, res.refresh_token);
      router.replace('/(app)' as any);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Inscription impossible';
      showToast('error', message);
      if (e instanceof ApiError && e.status === 409) {
        setError(/email/i.test(message) ? 'email' : 'username', { message });
      } else {
        setError('root', { message });
      }
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader subtitle="Créer un compte" />

        <View style={styles.form}>
          <Controller
            control={control}
            name="firstName"
            render={({ field: { onChange, value } }) => (
              <HTextInput
                label="PRÉNOM"
                placeholder="Ton prénom"
                autoCapitalize="words"
                autoComplete="given-name"
                value={value}
                onChangeText={onChange}
                error={errors.firstName?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="lastName"
            render={({ field: { onChange, value } }) => (
              <HTextInput
                label="NOM"
                placeholder="Ton nom"
                autoCapitalize="words"
                autoComplete="family-name"
                value={value}
                onChangeText={onChange}
                error={errors.lastName?.message}
              />
            )}
          />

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
            name="email"
            render={({ field: { onChange, value } }) => (
              <HTextInput
                label="EMAIL"
                placeholder="Ton adresse email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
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
                autoComplete="new-password"
                value={value}
                onChangeText={onChange}
                error={errors.password?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, value } }) => (
              <HTextInput
                label="CONFIRMER LE MOT DE PASSE"
                placeholder="Confirme ton mot de passe"
                secureTextEntry
                autoComplete="new-password"
                value={value}
                onChangeText={onChange}
                error={errors.confirmPassword?.message}
              />
            )}
          />

          <HText variant="caption" color={colors.textMuted} style={styles.legalNotice}>
            En créant un compte, tu acceptes nos{' '}
            <HText
              variant="caption"
              color={colors.accent}
              onPress={() => void Linking.openURL('https://honks.fr/cgu')}
            >
              CGU
            </HText>{' '}
            et notre{' '}
            <HText
              variant="caption"
              color={colors.accent}
              onPress={() => void Linking.openURL('https://honks.fr/confidentialite')}
            >
              Politique de confidentialité (RGPD)
            </HText>
            .
          </HText>

          <HButton
            variant="primary"
            label="CRÉER MON COMPTE"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
          />

          <OAuthButtons />
        </View>

        <View style={styles.footer}>
          <HText variant="body" color={colors.textMuted}>
            Déjà un compte ?{' '}
          </HText>
          <TouchableOpacity onPress={() => router.replace('/(auth)' as any)}>
            <HText variant="body" color={colors.accent}>
              Connexion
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
  form:      { gap: spacing.lg, paddingBottom: spacing.xxl },
  legalNotice: { textAlign: 'center', lineHeight: 18 },
  footer: {
    flexDirection:  'row',
    justifyContent: 'center',
    alignItems:     'center',
    paddingTop:     spacing.sm,
    flexWrap:       'wrap',
  },
});
