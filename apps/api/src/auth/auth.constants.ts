export const ACCESS_TOKEN_COOKIE = 'access_token';
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Used both to set the cookie (login) and to clear it (logout). A browser only deletes
// a cookie when the clearing instruction matches how it was set, so keep them in one place.
export function accessTokenCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production'
  };
}