// NEXT_PUBLIC variables are embedded by Next.js at build time.
// Never send production credentials to a browser's localhost fallback.
const configured = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
export const API_BASE = configured || (process.env.NODE_ENV !== "production" ? "http://127.0.0.1:8001" : "");
export const GOOGLE_SIGN_IN_ENABLED = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim());
export default API_BASE;
