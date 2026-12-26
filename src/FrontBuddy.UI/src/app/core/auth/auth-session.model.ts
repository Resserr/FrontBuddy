/** The current sign-in, held by the AuthProvider. */
export interface AuthSession {
  /** Bearer token. In development: the pasted `dotnet user-jwts` token. */
  readonly accessToken: string;
  /** Epoch ms from the JWT `exp` claim (read without verification), or null if absent. */
  readonly expiresAt: number | null;
}
