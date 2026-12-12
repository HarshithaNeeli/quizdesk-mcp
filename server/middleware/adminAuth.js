import crypto from "crypto";

const COOKIE = "qd_admin";
const MAX_AGE_MS = 8 * 60 * 60 * 1000; // 8 hours

const key = () =>
  crypto.createHash("sha256").update(`${process.env.ADMIN_PASS}|${process.env.MCP_SECRET}|quizdesk`).digest();

const hmac = (text) => crypto.createHmac("sha256", key()).update(text).digest("hex");

// Compare two strings safely by hashing both first
export function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function parseCookies(header = "") {
  const out = {};
  header.split(";").forEach((part) => {
    const i = part.indexOf("=");
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function isValidToken(token) {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const expected = hmac(exp);
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export function setLoginCookie(req, res) {
  const exp = String(Date.now() + MAX_AGE_MS);
  res.cookie(COOKIE, `${exp}.${hmac(exp)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure, // true on Render (HTTPS via proxy), false on localhost
    maxAge: MAX_AGE_MS,
    path: "/",
  });
}

export function clearLoginCookie(res) {
  res.clearCookie(COOKIE, { path: "/" });
}

export function isLoggedIn(req) {
  return isValidToken(parseCookies(req.headers.cookie)[COOKIE]);
}

export function requireAdmin(req, res, next) {
  if (!process.env.ADMIN_USER || !process.env.ADMIN_PASS) {
    return res.status(500).json({ error: "Admin login is not configured on the server." });
  }
  if (!isLoggedIn(req)) return res.status(401).json({ error: "Please log in." });
  next();
}   