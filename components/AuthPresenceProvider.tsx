'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { loadClient, maySignIn } from '@/lib/supabase/lazy-client';
import { fetchOwnBureauxNav } from '@/lib/bureaux-client';

type AuthPresence = {
  /** null while first session check is in flight */
  signedIn: boolean | null;
  /**
   * Joined, free or paid — null while unknown.
   * Cached across navigations so Account/Join don’t flash out of the nav.
   */
  bureauxMember: boolean | null;
  /** Paying member. */
  supporter: boolean;
  founding: boolean;
  /** Prefetched for the account sheet — avoids a jump on open. */
  displayName: string | null;
  bureauxNumber: number | null;
};

type CachedIdentity = {
  bureauxMember: boolean;
  supporter: boolean;
  founding: boolean;
  displayName: string | null;
  bureauxNumber: number | null;
};

/** Survives Navbar remounts (house ↔ main chrome). */
let cachedIdentity: CachedIdentity | null = null;

const AuthPresenceContext = createContext<AuthPresence>({
  signedIn: null,
  bureauxMember: null,
  supporter: false,
  founding: false,
  displayName: null,
  bureauxNumber: null,
});

/** One Supabase session + membership check for nav chrome. */
export function AuthPresenceProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [bureauxMember, setBureauxMember] = useState<boolean | null>(
    () => cachedIdentity?.bureauxMember ?? null
  );
  const [supporter, setSupporter] = useState(
    () => cachedIdentity?.supporter ?? false
  );
  const [founding, setFounding] = useState(
    () => cachedIdentity?.founding ?? false
  );
  const [displayName, setDisplayName] = useState<string | null>(
    () => cachedIdentity?.displayName ?? null
  );
  const [bureauxNumber, setBureauxNumber] = useState<number | null>(
    () => cachedIdentity?.bureauxNumber ?? null
  );

  useEffect(() => {
    let mounted = true;
    let started = false;
    let unsubscribe = () => {};

    const start = async () => {
      if (started) return;
      if (!maySignIn(document.cookie, window.location.href)) {
        setSignedIn(false);
        return;
      }
      started = true;
      try {
        const supabase = await loadClient();
        if (!mounted) return;
        const { data } = supabase.auth.onAuthStateChange((_event: string, session: Session | null) => {
          if (mounted) setSignedIn(!!session);
        });
        unsubscribe = () => data.subscription.unsubscribe();
        const { data: current } = await supabase.auth.getSession();
        if (mounted) setSignedIn(!!current.session);
      } catch {
        // The library didn't load (offline, say). Try again when they come back to the tab.
        started = false;
      }
    };

    // They may have signed in from a link in another tab.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void start();
    };
    void start();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      mounted = false;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    if (signedIn === false) {
      cachedIdentity = null;
      setBureauxMember(false);
      setSupporter(false);
      setFounding(false);
      setDisplayName(null);
      setBureauxNumber(null);
      return;
    }
    if (signedIn !== true) return;

    let cancelled = false;
    fetchOwnBureauxNav().then((nav) => {
      if (cancelled) return;
      const next: CachedIdentity = {
        bureauxMember: nav.member,
        supporter: nav.supporter,
        founding: nav.founding,
        displayName: nav.displayName,
        bureauxNumber: nav.bureauxNumber,
      };
      cachedIdentity = next;
      setBureauxMember(next.bureauxMember);
      setSupporter(next.supporter);
      setFounding(next.founding);
      setDisplayName(next.displayName);
      setBureauxNumber(next.bureauxNumber);
    });
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  return (
    <AuthPresenceContext.Provider
      value={{ signedIn, bureauxMember, supporter, founding, displayName, bureauxNumber }}
    >
      {children}
    </AuthPresenceContext.Provider>
  );
}

export function useAuthPresence() {
  return useContext(AuthPresenceContext);
}
