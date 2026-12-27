import { useState } from 'react';
import { hasValidPasswordLength } from '@/lib/auth/password-policy';

type PasswordConfirmation = {
  password: string;
  confirmation: string;
  setPassword: (value: string) => void;
  setConfirmation: (value: string) => void;
  /** The password has an accepted length and matches its confirmation. */
  isValid: boolean;
};

export function usePasswordConfirmation(): PasswordConfirmation {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const isValid = hasValidPasswordLength(password) && password === confirmation;

  return { password, confirmation, setPassword, setConfirmation, isValid };
}
