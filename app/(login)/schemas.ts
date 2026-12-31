import { z } from 'zod';
import { EMAIL_MAX_LENGTH, MAX_INT4, NAME_MAX_LENGTH } from '@/lib/auth/constants';
import { PASSWORD_MAX_INPUT_LENGTH } from '@/lib/auth/password-policy';

/** Addresses are stored and compared in lower case. */
const emailSchema = z.string().trim().toLowerCase().email().max(EMAIL_MAX_LENGTH);
const parameterSchema = z.string().max(255).optional();

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(8).max(PASSWORD_MAX_INPUT_LENGTH),
  redirect: parameterSchema,
  priceId: parameterSchema
});

export const signUpSchema = z.object({
  email: emailSchema,
  inviteId: parameterSchema,
  redirect: parameterSchema,
  priceId: parameterSchema
});

export const completeSignUpSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().max(PASSWORD_MAX_INPUT_LENGTH),
  confirmPassword: z.string().max(PASSWORD_MAX_INPUT_LENGTH)
});

export const updatePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(PASSWORD_MAX_INPUT_LENGTH),
  newPassword: z.string().max(PASSWORD_MAX_INPUT_LENGTH),
  confirmPassword: z.string().max(PASSWORD_MAX_INPUT_LENGTH)
});

export const deleteAccountSchema = z.object({
  password: z.string().min(8).max(PASSWORD_MAX_INPUT_LENGTH)
});

export const updateAccountSchema = z.object({
  name: z.string().min(1, 'Name is required').max(NAME_MAX_LENGTH),
  email: emailSchema,
  /** Needed only when the address changes. */
  currentPassword: z.string().max(PASSWORD_MAX_INPUT_LENGTH).optional()
});

export const removeTeamMemberSchema = z.object({
  memberId: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .refine((id) => Number.isSafeInteger(id) && id <= MAX_INT4)
});

export const inviteTeamMemberSchema = z.object({
  email: emailSchema
});

export type SignInInput = Pick<z.infer<typeof signInSchema>, 'email' | 'password'>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type CompleteSignUpInput = z.infer<typeof completeSignUpSchema>;
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
