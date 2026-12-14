import { ProviderAuthApiError } from "./errors";

/**
 * Provider demo mode ("Explore with sample data" on the login page): a
 * signed-in session that lives only in the browser, with a sample provider
 * account (`demoProfile.ts`) and sample open jobs (`openJobsSample.ts`), so
 * the app can be checked without an account or a reachable backend.
 *
 * Nothing in it talks to the API: reads return the sample data and changes
 * are refused (`rejectInDemo`). The flag is kept in `localStorage` so a demo
 * survives reloads and links opened in new tabs; logging out ends it.
 */
const DEMO_SESSION_KEY = "careseeker.provider.demoSession";

export const isProviderDemoSession = (): boolean => {
  try {
    return localStorage.getItem(DEMO_SESSION_KEY) === "1";
  } catch {
    return false;
  }
};

export const startProviderDemoSession = (): void => {
  try {
    localStorage.setItem(DEMO_SESSION_KEY, "1");
  } catch {
    // Storage unavailable: the demo lasts until the page is reloaded.
  }
};

export const endProviderDemoSession = (): void => {
  try {
    localStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    // Nothing stored.
  }
};

/** The signed-in user of a demo session (what `GET /provider/me` would return). */
export const DEMO_PROVIDER_USER = {
  id: "demo-provider",
  role: "provider" as const,
  providerVerificationStatus: "approved" as const,
};

export const DEMO_READ_ONLY_MESSAGE =
  "This is not available in the demo — nothing is saved to a real account.";

/**
 * Called wherever a request would be authenticated: in a demo there is no
 * account to send it to, so the caller gets a clear message instead of a
 * misleading "session expired".
 */
export const rejectInDemo = (): void => {
  if (isProviderDemoSession()) {
    throw new ProviderAuthApiError(DEMO_READ_ONLY_MESSAGE);
  }
};

/** Sample data arrives after a short delay, like a request would. */
export const later = <T>(value: T, ms = 250): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));
