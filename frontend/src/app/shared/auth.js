// ============================================================
// auth.js
// Single source of truth for reading/clearing the session client-side.
//
// FIX (H-1): logout used to only remove localStorage keys and dispatch a
// no-op `logout` action, leaving the persisted Redux store (and its cached
// customers, products, quotations, revenue) intact for the next user on the
// same browser. Clearing the session now goes through one helper so every
// caller - the logout button AND the 401 interceptor - resets both.
// ============================================================

export const TOKEN_KEY = "authToken";
export const REFRESH_KEY = "refreshToken";
export const EMAIL_KEY = "userEmail";

export const getToken = () =>
  typeof window !== "undefined" ? window.localStorage.getItem(TOKEN_KEY) : null;

export const getRefreshToken = () =>
  typeof window !== "undefined" ? window.localStorage.getItem(REFRESH_KEY) : null;

export const setSession = ({ token, refreshToken, email } = {}) => {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  if (refreshToken) window.localStorage.setItem(REFRESH_KEY, refreshToken);
  if (email) window.localStorage.setItem(EMAIL_KEY, email);
};

export const clearSession = () => {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  window.localStorage.removeItem(EMAIL_KEY);
  // redux-persist's mirror of the store. Removing it here means a hard
  // reload after logout can't rehydrate the previous user's data either.
  window.localStorage.removeItem("persist:root");
};
