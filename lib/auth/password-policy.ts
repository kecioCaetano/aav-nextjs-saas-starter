export const PASSWORD_MIN_LENGTH = 15;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_MAX_INPUT_LENGTH = 512;

export function passwordLength(password: string): number {
  return Array.from(password.normalize('NFC')).length;
}

export function hasValidPasswordLength(password: string): boolean {
  const length = passwordLength(password);
  return password.isWellFormed() &&
    length >= PASSWORD_MIN_LENGTH && length <= PASSWORD_MAX_LENGTH;
}
