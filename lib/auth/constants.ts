export const ACCOUNT_ROLE_ID = 1;
export const LEADER_ROLE_ID = 4;

export const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;
/** After this the user signs in again, however often the session was renewed. */
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const SIGNUP_TOKEN_TTL_MS = 60 * 60 * 1000;
export const SIGNUP_COOLDOWN_MS = 60 * 1000;
export const MAX_INT4 = 2147483647;
/** Column lengths, enforced by the schemas and the inputs. */
export const EMAIL_MAX_LENGTH = 255;
export const NAME_MAX_LENGTH = 100;
