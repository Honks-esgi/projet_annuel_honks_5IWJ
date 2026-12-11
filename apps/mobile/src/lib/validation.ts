import { z } from 'zod';

// mirrors api rules
const USERNAME = z
  .string()
  .regex(/^[a-zA-Z0-9_]{3,30}$/, '3 à 30 caractères : lettres, chiffres ou _');
const NAME = z.string().trim().min(1, 'Requis').max(50, '50 caractères maximum');

export const PASSWORD = z
  .string()
  .min(12, '12 caractères minimum')
  .max(72, '72 caractères maximum')
  .regex(/[a-z]/, 'Au moins une minuscule')
  .regex(/[A-Z]/, 'Au moins une majuscule')
  .regex(/\d/, 'Au moins un chiffre')
  .regex(/[^A-Za-z0-9]/, 'Au moins un symbole');

export const loginSchema = z.object({
  username: z.string().trim().min(3, '3 caractères minimum'),
  password: z.string().min(1, 'Requis'),
});

export const registerSchema = z
  .object({
    firstName: NAME,
    lastName: NAME,
    username: USERNAME,
    email: z.string().trim().email('Email invalide'),
    password: PASSWORD,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmPassword'],
  });

const ISO_DATE = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format attendu : AAAA-MM-JJ')
  .optional()
  .or(z.literal(''));

export const profileSchema = z.object({
  firstName: NAME,
  lastName: NAME,
  username: USERNAME,
  birthDate: ISO_DATE,
});

export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
export type ProfileFormData = z.infer<typeof profileSchema>;
