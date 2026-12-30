import axios from "axios";
import API_BASE from "./config";

const AUTH_TIMEOUT_MS = 12000;
const UNAVAILABLE = "The authentication service is temporarily unavailable. Please try again later.";

export async function authRequest(path: "/login" | "/register" | "/auth/google", data: Record<string, string>) {
  if (!API_BASE) throw new Error(UNAVAILABLE);
  const response = await axios.post(`${API_BASE}${path}`, data, { timeout: AUTH_TIMEOUT_MS });
  return response.data;
}

export function requireAccessToken(data: unknown): string {
  if (!data || typeof data !== "object" || !("access_token" in data) ||
      typeof data.access_token !== "string" || !data.access_token.trim()) {
    throw new Error(UNAVAILABLE);
  }
  return data.access_token;
}

export function requireRegistrationResult(data: unknown): void {
  if (!data || typeof data !== "object" || !("message" in data) || data.message !== "User created successfully") {
    throw new Error(UNAVAILABLE);
  }
}

export function authErrorMessage(error: unknown, action: "login" | "register" | "google"): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const detail = error.response?.data?.detail;
    if (status === 401) return action === "google" ? "Google sign-in could not be verified." : "Invalid username or password.";
    if ((status === 400 || status === 409) && typeof detail === "string") {
      return detail === "User already exists" ? "Username already taken. Try a different one." : detail;
    }
    if (!status || status === 404 || status >= 500) return UNAVAILABLE;
  }
  if (error instanceof Error && error.message === UNAVAILABLE) return UNAVAILABLE;
  return action === "register" ? "Registration failed. Please try again." : "Sign-in failed. Please try again.";
}
