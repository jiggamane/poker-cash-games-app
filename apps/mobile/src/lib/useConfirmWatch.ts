import { useEffect } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { becamePerson, checkConfirmedElsewhere } from './confirmElsewhere';
import { finishSeatMove } from './identity';
import { isSupabaseConfigured, supabase } from './supabase';

/**
 * Where a confirmation found without its link goes: the same landing a link
 * that worked goes to. `/auth-callback` sees a person and does the rest — home,
 * then the name sheet or the other-account question — so there is one
 * after-sign-in path, not two. Sheets are dismissed first, so the landing is
 * not stacked over a *Check your email* that no longer applies.
 */
let lastGo = 0;

export function goSignedIn(): void {
  /* Two routes can arrive at once (a refresh and a typed code); one landing. */
  const now = Date.now();
  if (now - lastGo < 3000) return;
  lastGo = now;
  if (router.canDismiss()) router.dismissAll();
  router.replace('/auth-callback');
}

/**
 * B118: every time the app comes back to the front, ask whether the account it
 * is waiting on was confirmed somewhere else.
 *
 * Coming back to the front is exactly the moment that matters — the person has
 * just tapped the link in a browser and switched back by hand, which is what the
 * friend did on 7 December. The pause lets a link that DID arrive install its
 * own session first (`_layout.tsx`); after that the check finds nothing waiting
 * and costs one local read. Nothing goes to the server unless the phone is
 * anonymous with a pending address.
 */
const AFTER_FOREGROUND_MS = 1500;

export function useConfirmWatch(): void {
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        void checkConfirmedElsewhere();
      }, AFTER_FOREGROUND_MS);
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });

    /*
     * B120 — THE ONE PLACE A WAITING PHONE IS MOVED ON. Whatever turned the
     * anonymous user into the account — this hook's check, the sheet's poll,
     * supabase-js refreshing on its own, a resend that found it confirmed —
     * shows up here as a refresh or a user update. A link or a code arrives
     * as SIGNED_IN, and those land on /auth-callback by their own route.
     */
    let prev: Session | null = null;
    const { data: auth } = supabase.auth.onAuthStateChange((event, next) => {
      /* B127: an account signed in on a phone that held seats as its anonymous
         key — take them over. A no-op with no ticket waiting. Also on start. */
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && next !== null && next.user.is_anonymous !== true) {
        setTimeout(() => void finishSeatMove(), 0);
      }
      if ((event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && becamePerson(prev, next)) {
        /* Out of the auth callback: supabase-js holds a lock while it runs. */
        setTimeout(goSignedIn, 0);
      }
      prev = next;
    });

    return () => {
      if (timer !== null) clearTimeout(timer);
      sub.remove();
      auth.subscription.unsubscribe();
    };
  }, []);
}
