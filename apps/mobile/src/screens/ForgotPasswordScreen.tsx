import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { HButton } from '../components/atoms/HButton';
import { HText } from '../components/atoms/HText';
import { HTextInput } from '../components/atoms/HTextInput';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { colors, spacing } from '../design/tokens';
import { api } from '../lib/api';
import { showToast } from '../lib/toast';
import { PASSWORD } from '../lib/validation';

const emailStepSchema = z.object({
  email: z.string().trim().email('Email invalide'),
});

const resetStepSchema = z
  .object({
    code: z.string().length(6, '6 chiffres'),
    newPassword: PASSWORD,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmPassword'],
  });

type EmailFormData = z.infer<typeof emailStepSchema>;
type ResetFormData = z.infer<typeof resetStepSchema>;

export function ForgotPasswordScreen() {
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [pendingEmail, setPendingEmail] = useState('');

  const emailForm = useForm<EmailFormData>({
    resolver: zodResolver(emailStepSchema),
  });

  const resetForm = useForm<ResetFormData>({
    resolver: zodResolver(resetStepSchema),
  });

  const onEmailSubmit = async (data: EmailFormData) => {
    try {
      await api.post('/auth/forgot-password', { email: data.email });
    } catch {
      // silent — no account enumeration on mobile either
    }
    setPendingEmail(data.email);
    setStep('reset');
  };

  const onResetSubmit = async (data: ResetFormData) => {
    try {
      await api.post('/auth/reset-password', {
        email: pendingEmail,
        code: data.code,
        newPassword: data.newPassword,
      });
      showToast('success', 'Mot de passe réinitialisé');
      router.replace('/(auth)' as any);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erreur, réessaie';
      showToast('error', message);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader
        title="Mot de passe oublié"
        right={
          <TouchableOpacity onPress={() => router.back()}>
            <HText variant="label" color={colors.accent}>
              Retour
            </HText>
          </TouchableOpacity>
        }
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {step === 'email' ? (
          <View style={styles.form}>
            <HText variant="body" color={colors.textLabel}>
              Entre ton email pour recevoir un code de réinitialisation.
            </HText>
            <Controller
              control={emailForm.control}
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
                  error={emailForm.formState.errors.email?.message}
                />
              )}
            />
            <HButton
              variant="primary"
              label="ENVOYER LE CODE"
              onPress={emailForm.handleSubmit(onEmailSubmit)}
              loading={emailForm.formState.isSubmitting}
            />
          </View>
        ) : (
          <View style={styles.form}>
            <HText variant="body" color={colors.textLabel}>
              Entre le code reçu par email et ton nouveau mot de passe.
            </HText>
            <Controller
              control={resetForm.control}
              name="code"
              render={({ field: { onChange, value } }) => (
                <HTextInput
                  label="CODE (6 CHIFFRES)"
                  placeholder="000000"
                  keyboardType="numeric"
                  maxLength={6}
                  value={value}
                  onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, 6))}
                  error={resetForm.formState.errors.code?.message}
                />
              )}
            />
            <Controller
              control={resetForm.control}
              name="newPassword"
              render={({ field: { onChange, value } }) => (
                <HTextInput
                  label="NOUVEAU MOT DE PASSE"
                  placeholder="12+ caractères"
                  secureTextEntry
                  autoComplete="new-password"
                  value={value}
                  onChangeText={onChange}
                  error={resetForm.formState.errors.newPassword?.message}
                />
              )}
            />
            <Controller
              control={resetForm.control}
              name="confirmPassword"
              render={({ field: { onChange, value } }) => (
                <HTextInput
                  label="CONFIRMER LE MOT DE PASSE"
                  placeholder="Répète le mot de passe"
                  secureTextEntry
                  autoComplete="new-password"
                  value={value}
                  onChangeText={onChange}
                  error={resetForm.formState.errors.confirmPassword?.message}
                />
              )}
            />
            <HButton
              variant="primary"
              label="RÉINITIALISER"
              onPress={resetForm.handleSubmit(onResetSubmit)}
              loading={resetForm.formState.isSubmitting}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  scroll:  { flex: 1 },
  content: { padding: spacing.xl },
  form:    { gap: spacing.lg },
});
