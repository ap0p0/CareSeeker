import type { AdminAppUser } from "./adminMe";

/**
 * Mock login for the admin app ("Continue with mock login" on `/login`): a
 * signed-in admin session that lives only in the browser, for testing the
 * admin screens without an account, Supabase or a running API. It never
 * talks to the API (`AdminAuthContext` skips `GET /admin/me` for it) and the
 * screens show the sample data (`queries/admin/mock/`).
 *
 * Available in development (`vite` dev server) and in builds made with
 * `VITE_ADMIN_MOCK_LOGIN=true` (e.g. a staging deployment for testers).
 * Anywhere else it does not exist: the button is hidden and a stored flag
 * is ignored, so it can never open a production admin app.
 *
 * The flag is kept in `localStorage` so the session survives reloads and
 * links opened in new tabs; logging out ends it.
 */

const MOCK_SESSION_KEY = "careseeker.admin.mockSession";

export const isAdminMockLoginEnabled: boolean =
  import.meta.env.DEV ||
  (import.meta.env.VITE_ADMIN_MOCK_LOGIN as string | undefined)
    ?.trim()
    .toLowerCase() === "true";

export const isAdminMockSession = (): boolean => {
  if (!isAdminMockLoginEnabled) return false;
  try {
    return localStorage.getItem(MOCK_SESSION_KEY) === "1";
  } catch {
    return false;
  }
};

export const startAdminMockSession = (): void => {
  if (!isAdminMockLoginEnabled) return;
  try {
    localStorage.setItem(MOCK_SESSION_KEY, "1");
  } catch {
    // Storage unavailable: the session lasts until the page is reloaded.
  }
};

export const endAdminMockSession = (): void => {
  try {
    localStorage.removeItem(MOCK_SESSION_KEY);
  } catch {
    // Nothing stored.
  }
};

/** The admin of a mock-login session (shaped like `GET /admin/me`). */
export const MOCK_ADMIN_USER: AdminAppUser = {
  id: "mock-admin-user",
  role: "admin",
  providerVerificationStatus: null,
};
