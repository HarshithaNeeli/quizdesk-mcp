import crypto from "crypto";

// Returns a 10-character URL-safe random string, e.g. "k3Jx9_aB2q"
export function generateSlug() {
  return crypto.randomBytes(8).toString("base64url").slice(0, 10);
}