// Usernames: lowercase letters, digits and underscore, 3 to 20 characters.
const RESERVED = new Set(["admin", "administrator", "support", "sportsy", "root", "system", "help", "api", "www", "dashboard", "owner", "staff"]);

export function normalizeUsername(raw: unknown): string {
  return String(raw ?? "").trim().replace(/^@/, "").toLowerCase();
}

// Returns an error message, or null when the username is acceptable.
export function usernameError(u: string): string | null {
  if (u.length < 3 || u.length > 20) return "Username must be 3 to 20 characters.";
  if (!/^[a-z0-9_]+$/.test(u)) return "Use only letters, numbers and underscore.";
  if (RESERVED.has(u)) return "That username is not available.";
  return null;
}
