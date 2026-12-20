import { describe, expect, it } from 'vitest';
import {
  hostLine,
  mayStartHere,
  offersStart,
  readsAsAdmin,
  readsAsHost,
  standingIsEditable,
  type HostFacts,
} from './hostedBy';

/**
 * B134 — a claimed member's phone offered *Start a session* in the host's
 * group. These are the 12 December phone's facts, as its roster held them.
 */
const vahickasKaklebi: HostFacts = {
  hostedElsewhere: true,
  hostName: 'Andro',
  // The pull brings the host's roster in as name_only: nobody is admin.
  members: [
    { id: 'p-andro', name: 'Andro', standing: 'name_only' },
    { id: 'p-vahicka', name: 'Vahicka', standing: 'name_only' },
  ],
};

const ownGroup: HostFacts = {
  hostedElsewhere: false,
  hostName: null,
  members: [
    { id: 'seed-marek', name: 'Andro', standing: 'admin' },
    { id: 'p-2', name: 'Lena', standing: 'name_only' },
  ],
};

describe('who hosts the group on this phone — B134', () => {
  it('a member of a group hosted by another account is not its host, whatever the roster says', () => {
    expect(readsAsHost(vahickasKaklebi, 'p-vahicka')).toBe(false);
    expect(readsAsHost(vahickasKaklebi, undefined)).toBe(false);
    // Even when the phone's own seeded seat is marked admin (B132).
    const seeded = {
      ...vahickasKaklebi,
      members: [...vahickasKaklebi.members, { id: 'seed-marek', name: 'Andro', standing: 'admin' }],
    };
    expect(readsAsHost(seeded, 'seed-marek')).toBe(false);
  });

  it('cannot open a night in that group', () => {
    expect(mayStartHere(vahickasKaklebi)).toBe(false);
  });

  it('names the host from the server, not from its own roster (home-member)', () => {
    expect(hostLine(vahickasKaklebi, 'seed-marek')).toBe('Hosted by Andro');
    expect(hostLine({ ...vahickasKaklebi, hostName: null }, undefined)).toBe('Hosted by —');
  });

  it('leaves the host of their own group exactly as before', () => {
    expect(readsAsHost(ownGroup, 'seed-marek')).toBe(true);
    expect(readsAsHost(ownGroup, undefined)).toBe(true);
    expect(mayStartHere(ownGroup)).toBe(true);
    expect(hostLine(ownGroup, 'seed-marek')).toBe('Your group');
    expect(mayStartHere(null)).toBe(true);
  });

  it('keeps the roster rule where the server has said nothing', () => {
    expect(readsAsHost(ownGroup, 'p-2')).toBe(false);
    expect(hostLine(ownGroup, 'p-2')).toBe('Hosted by Andro');
  });
});

describe('Home offers a start only where O1 will open — B152', () => {
  it('a member holding a passed night that has settled is offered no start', () => {
    // `host` is true on Home there: the night on screen was held `here`.
    expect(offersStart(vahickasKaklebi, true)).toBe(false);
  });
  it('the host of their own group is offered one', () => {
    expect(offersStart(ownGroup, readsAsHost(ownGroup, 'seed-marek'))).toBe(true);
  });
  it('a reader who is not the host is offered none', () => {
    expect(offersStart(ownGroup, false)).toBe(false);
  });
});

describe('the server saying this account hosts outranks the roster — B153', () => {
  // 20 Dec, the owner's phone: his own Kaklebi, matched to the book he hosts,
  // and the night on screen carrying another id for his seat than the admin's.
  const ownersKaklebi: HostFacts = {
    hostedElsewhere: false,
    hostName: null,
    bookId: 'book-kaklebi',
    members: [
      { id: 'p-andro', name: 'Andro', standing: 'admin' },
      { id: 'p-vahicka', name: 'Vahicka', standing: 'name_only' },
    ],
  };
  it('reads as the host whatever id the night gives him', () => {
    expect(readsAsHost(ownersKaklebi, 'seed-marek')).toBe(true);
    expect(hostLine(ownersKaklebi, 'seed-marek')).toBe('Your group');
    expect(offersStart(ownersKaklebi, readsAsHost(ownersKaklebi, 'seed-marek'))).toBe(true);
  });
  it('a club that has never met the server keeps the old rule', () => {
    const local = { ...ownersKaklebi, bookId: null };
    expect(readsAsHost(local, 'seed-marek')).toBe(false);
    expect(readsAsHost(local, 'p-andro')).toBe(true);
  });
  it('a group another account hosts is still not his', () => {
    expect(readsAsHost({ ...vahickasKaklebi, bookId: 'book-kaklebi' }, 'p-vahicka')).toBe(false);
  });
});

describe('a member the host lets open games — B154', () => {
  const marked: HostFacts = { ...vahickasKaklebi, bookId: 'book-kaklebi', opensGames: true };
  it('is not the host, and is offered a start that O1 will open', () => {
    expect(readsAsHost(marked, 'p-vahicka')).toBe(false);
    expect(hostLine(marked, 'p-vahicka')).toBe('Hosted by Andro');
    expect(mayStartHere(marked)).toBe(true);
    expect(offersStart(marked, false)).toBe(true);
  });
  it('unmarked, is offered none and O1 will not open', () => {
    expect(mayStartHere(vahickasKaklebi)).toBe(false);
    expect(offersStart(vahickasKaklebi, false)).toBe(false);
  });
});

describe('a settled night\'s hand-off does not answer for the group — B157', () => {
  const ownersKaklebi: HostFacts = {
    hostedElsewhere: false,
    hostName: null,
    bookId: 'book-kaklebi',
    members: [{ id: 'p-andro', name: 'Andro', standing: 'admin' }],
  };
  it('the host runs his group with a passed night settled on screen', () => {
    expect(readsAsAdmin(ownersKaklebi, { hold: 'away', status: 'settled', meId: 'p-andro' })).toBe(true);
  });
  it('a night passed away and still being played is read-only here', () => {
    expect(readsAsAdmin(ownersKaklebi, { hold: 'away', status: 'open', meId: 'p-andro' })).toBe(false);
  });
  it('a night passed here and being played is recorded here, whoever hosts', () => {
    expect(readsAsAdmin(vahickasKaklebi, { hold: 'here', status: 'counting', meId: 'p-vahicka' })).toBe(true);
  });
  it('and once settled, a member is a member again', () => {
    expect(readsAsAdmin(vahickasKaklebi, { hold: 'here', status: 'settled', meId: 'p-vahicka' })).toBe(false);
  });
});

describe('Standing on GR5 — B158', () => {
  it('is read-only on a group the server holds, whoever the row is', () => {
    const kaklebi = { bookId: 'book-kaklebi' };
    expect(standingIsEditable(kaklebi, { standing: 'member' })).toBe(false);
    expect(standingIsEditable(kaklebi, { standing: 'name_only' })).toBe(false);
    expect(standingIsEditable(kaklebi, { standing: 'admin' })).toBe(false);
  });
  it('can be said on a group that has never met the server, but not of the row that already is', () => {
    const local = { bookId: null };
    expect(standingIsEditable(local, { standing: 'member' })).toBe(true);
    expect(standingIsEditable(local, { standing: 'admin' })).toBe(false);
  });
});
