import type { Session } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../supabase/supabase";
import {
  DEMO_PROVIDER_USER,
  endProviderDemoSession,
  isProviderDemoSession,
  startProviderDemoSession,
  useVerifyProviderAccessMutation,
} from "../../../queries/provider";
import {
  PROVIDER_ACCESS_DENIED_MESSAGE,
  type ProviderAppUser,
} from "./providerMe";

export type ProviderGateOutcome =
  | "provider"
  | "forbidden"
  | "unauthorized"
  | "error"
  | "no_session";

type ProviderAuthContextValue = {
  initialized: boolean;
  providerUser: ProviderAppUser | null;
  /** Signed in to the sample-data demo (no real account, no API). */
  isDemo: boolean;
  /** "Explore with sample data": signs in to the demo. */
  startDemo: () => void;
  accessDeniedMessage: string | null;
  clearAccessDeniedMessage: () => void;
  signOut: () => Promise<void>;
  verifyProviderGateFromSession: () => Promise<ProviderGateOutcome>;
};

const ProviderAuthContext = createContext<ProviderAuthContextValue | null>(
  null,
);

type ProviderAuthState = {
  initialized: boolean;
  providerUser: ProviderAppUser | null;
  accessDeniedMessage: string | null;
};

let providerGateChain: Promise<void> = Promise.resolve();

function queueProviderGate(fn: () => Promise<void>): Promise<void> {
  const run = providerGateChain.then(fn);
  providerGateChain = run.catch(() => {});
  return run;
}

async function applyProviderSession(
  session: Session | null,
  setState: Dispatch<SetStateAction<ProviderAuthState>>,
  verifyProviderAccess: (accessToken: string) => Promise<{
    status: "ok" | "forbidden" | "unauthorized" | "error";
    user?: ProviderAppUser;
  }>,
): Promise<ProviderGateOutcome> {
  // A demo session never asks the API who is signed in.
  if (isProviderDemoSession()) {
    setState(demoState());
    return "provider";
  }

  let effective = session;

  if (!effective?.access_token) {
    const { data } = await supabase.auth.getSession();
    effective = data.session ?? null;
  }

  if (!effective?.access_token) {
    setState((prev) => ({
      initialized: true,
      providerUser: null,
      accessDeniedMessage: prev.accessDeniedMessage,
    }));
    return "no_session";
  }

  const result = await verifyProviderAccess(effective.access_token);

  if (result.status === "ok") {
    setState({
      initialized: true,
      providerUser: result.user ?? null,
      accessDeniedMessage: null,
    });
    return "provider";
  }

  if (result.status === "forbidden") {
    await supabase.auth.signOut();
    setState({
      initialized: true,
      providerUser: null,
      accessDeniedMessage: PROVIDER_ACCESS_DENIED_MESSAGE,
    });
    return "forbidden";
  }

  if (result.status === "unauthorized") {
    await supabase.auth.signOut();
    setState({
      initialized: true,
      providerUser: null,
      accessDeniedMessage: null,
    });
    return "unauthorized";
  }

  await supabase.auth.signOut();
  setState({
    initialized: true,
    providerUser: null,
    accessDeniedMessage:
      "Could not verify provider access. Please try signing in again.",
  });
  return "error";
}

const initialState: ProviderAuthState = {
  initialized: false,
  providerUser: null,
  accessDeniedMessage: null,
};

function demoState(): ProviderAuthState {
  return {
    initialized: true,
    providerUser: DEMO_PROVIDER_USER,
    accessDeniedMessage: null,
  };
}

export function ProviderAuthProvider({ children }: { children: ReactNode }) {
  // A demo survives reloads: no need to wait for (or ask) the auth client.
  const [state, setState] = useState<ProviderAuthState>(() =>
    isProviderDemoSession() ? demoState() : initialState,
  );
  const [isDemo, setIsDemo] = useState(isProviderDemoSession);
  const queryClient = useQueryClient();
  const { mutateAsync: verifyProviderAccess } =
    useVerifyProviderAccessMutation();

  const startDemo = useCallback(() => {
    startProviderDemoSession();
    // Nothing from a previous session may show up in the demo.
    queryClient.clear();
    setIsDemo(true);
    setState(demoState());
  }, [queryClient]);

  const clearAccessDeniedMessage = useCallback(() => {
    setState((prev) => ({ ...prev, accessDeniedMessage: null }));
  }, []);

  const verifyProviderGateFromSession = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    let outcome: ProviderGateOutcome = "no_session";

    await queueProviderGate(async () => {
      outcome = await applyProviderSession(
        data.session ?? null,
        setState,
        verifyProviderAccess,
      );
    });

    return outcome;
  }, [verifyProviderAccess]);

  const signOut = useCallback(async () => {
    if (isProviderDemoSession()) {
      endProviderDemoSession();
      // Sample data must not linger for the next (real) session.
      queryClient.clear();
      setIsDemo(false);
      setState({
        initialized: true,
        providerUser: null,
        accessDeniedMessage: null,
      });
      return;
    }
    setState((prev) => ({ ...prev, accessDeniedMessage: null }));
    await supabase.auth.signOut();
    // The next account on this browser must not see this one's data
    // (applications, profile, overview) from the cache.
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    let cancelled = false;

    const run = (session: Session | null) => {
      void queueProviderGate(async () => {
        const guardedSetState: Dispatch<SetStateAction<ProviderAuthState>> = (
          next,
        ) => {
          if (!cancelled) setState(next);
        };

        await applyProviderSession(
          session,
          guardedSetState,
          verifyProviderAccess,
        );
      });
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      run(session);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [verifyProviderAccess]);

  const value = useMemo<ProviderAuthContextValue>(
    () => ({
      initialized: state.initialized,
      providerUser: state.providerUser,
      isDemo,
      startDemo,
      accessDeniedMessage: state.accessDeniedMessage,
      clearAccessDeniedMessage,
      signOut,
      verifyProviderGateFromSession,
    }),
    [
      state.initialized,
      state.providerUser,
      state.accessDeniedMessage,
      isDemo,
      startDemo,
      clearAccessDeniedMessage,
      signOut,
      verifyProviderGateFromSession,
    ],
  );

  return (
    <ProviderAuthContext.Provider value={value}>
      {children}
    </ProviderAuthContext.Provider>
  );
}

export function useProviderAuth(): ProviderAuthContextValue {
  const ctx = useContext(ProviderAuthContext);

  if (!ctx) {
    throw new Error("useProviderAuth must be used within ProviderAuthProvider");
  }

  return ctx;
}
