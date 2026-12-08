import { useEffect } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { checkConfirmedElsewhere } from './confirmElsewhere';
import { isSupabaseConfigured } from './supabase';

/**
 * Where a confirmation found without its link goes: the same landing a link
 * that worked goes to. `/auth-callback` sees a person and does the rest — home,
 * then the name sheet or the other-account question — so there is one
 * after-sign-in path, not two. Sheets are dismissed first, so the landing is
 * not stacked over a *Check your email* that no longer applies.
 */
export function goSignedIn(): void {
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
        void checkConfirmedElsewhere().then((moved) => {
          if (moved) goSignedIn();
        });
      }, AFTER_FOREGROUND_MS);
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => {
      if (timer !== null) clearTimeout(timer);
      sub.remove();
    };
  }, []);
}
