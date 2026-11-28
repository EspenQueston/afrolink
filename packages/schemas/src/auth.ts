import { z } from 'zod';
import { phoneInputSchema } from './phone';

/** Same rule as supabase/config.toml: 10+ chars, lower + upper case letters and a digit. */
export const passwordSchema = z
  .string()
  .min(10, 'PASSWORD_TOO_SHORT')
  .max(128)
  .regex(/[a-z]/, 'PASSWORD_WEAK')
  .regex(/[A-Z]/, 'PASSWORD_WEAK')
  .regex(/\d/, 'PASSWORD_WEAK');

const authLocaleSchema = z.enum(['fr', 'en']).default('fr');

export const signUpSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: passwordSchema,
  displayName: z.string().trim().min(2).max(80),
  phone: phoneInputSchema,
  acceptTerms: z.literal(true),
  locale: authLocaleSchema
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const passwordSignInSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128)
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  locale: authLocaleSchema
});

export const resendConfirmationSchema = forgotPasswordSchema;

export const confirmEmailTokenSchema = z.object({
  tokenHash: z.string().trim().min(10).max(512),
  type: z.enum(['email', 'signup', 'recovery', 'email_change', 'invite', 'magiclink'])
});

export const newPasswordSchema = z.object({
  password: passwordSchema,
  /** Authenticator code, required when the account has two-step verification. */
  code: z.string().trim().regex(/^\d{6}$/, 'MFA_CODE_FORMAT').optional()
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema
});

export const mfaCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'MFA_CODE_FORMAT')
});

export const mfaEnrollVerifySchema = mfaCodeSchema.extend({
  factorId: z.string().trim().min(1).max(64)
});

export const mfaUnenrollSchema = z.object({
  factorId: z.string().trim().min(1).max(64)
});

export const refreshSessionSchema = z.object({
  refreshToken: z.string().trim().min(8).max(512)
});

export const updatePhoneSchema = z.object({ phone: phoneInputSchema });
