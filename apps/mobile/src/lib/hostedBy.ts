/**
 * Whether the phone reading a group is the group's host — B134.
 *
 * THE ROSTER CANNOT SAY, AND IT WAS THE ONLY THING ASKED. Home, O1 and
 * `useIsAdmin` all read `standing === 'admin'` against the night's `meId`, and
 * on a phone that claimed a seat in somebody else's group neither of those is
 * the server's answer: the pull brings the roster in as `name_only` (nobody is
 * admin, so the reader "is the host"), and the phone's own seeded club makes
 * `seed-marek` both admin and `meId` (B132). On 12 December that put *Start a
 * session* on Vahicka's home under Kaklebi, and the night he opened there
 * could reach no group anybody else can see: the server lets only the book's
 * host open a session in it (`session_host_insert`), and B140 stops his phone
 * making a second Kaklebi of its own.
 *
 * So the club carries the server's fact — `book.host_user_id` against the
 * signed-in account, stamped by every pull (`pull.ts`) — and it outranks the
 * roster. False on a club that has never met the server, which is every club
 * the reader made themselves: that phone is the host.
 *
 * What a member's home shows instead is the approved board `home-member`:
 * the header names who hosts, and there is no start card. The game reaches a
 * member by being passed (`design/handoff-game-admin/` § Who can take a game).
 */

export interface HostFacts {
  /** The server said another account hosts this group's book. */
  hostedElsewhere: boolean;
  /** That host's name as the group knows them, when the server said. */
  hostName: string | null;
  /** The server's book this club is, once a pull has matched it — B153. */
  bookId?: string | null;
  /** In a group another account hosts, that host lets this account open games — B154. */
  opensGames?: boolean;
  members: ReadonlyArray<{ id: string; name: string; standing: string }>;
}

/**
 * Whether the reader runs this group.
 *
 * Past the server's fact, the old rule stands unchanged: a reader is the host
 * unless the club positively says somebody else is (`whoIsReading.ts`).
 */
export function readsAsHost(club: HostFacts | null, meId: string | undefined): boolean {
  if (club?.hostedElsewhere === true) return false;
  /* B153: and the server's word counts the other way too. A club matched to a
     book whose host is this account is this account's group, whatever the
     roster's admin id and the night's `meId` say: on 20 December the owner's
     phone read "Hosted by Andro" over his own Kaklebi, and offered no start,
     because the night on screen carried another id for his seat (B132's
     shape). The pull writes `hostedElsewhere` in the same pass that matches
     the book, so a club with a book has had the server's answer. */
  if (club?.hostedElsewhere === false && club.bookId != null) return true;
  const admin = club?.members.find((m) => m.standing === 'admin');
  return admin === undefined || meId === undefined || admin.id === meId;
}

/**
 * Whether the reader runs the group's screens — `useIsAdmin`, as a pure rule.
 *
 * B157. A night passed to another phone (`away`) makes this phone read-only on
 * that night, and a night passed HERE makes it the recorder — but only while
 * the night is being played. On 20 December the owner could not open a single
 * row of his own Players list: the night his phone last showed was 15
 * December's, passed to Vahicka and long settled, and `away` was answering for
 * the whole group. A settled night writes nothing, so its hand-off says
 * nothing about who runs the group; the server's answer does (`readsAsHost`).
 */
export function readsAsAdmin(
  club: HostFacts | null,
  night: { hold?: 'away' | 'here'; status: string; meId?: string } | null,
): boolean {
  if (night !== null && night.status !== 'settled') {
    if (night.hold === 'away') return false;
    if (night.hold === 'here') return true;
  }
  return readsAsHost(club, night?.meId);
}

/**
 * Home's eyebrow: `Your group`, or `Hosted by …` (the boards `home` and
 * `home-member`). The server's name for the host first — on a member's phone
 * the roster's admin is the member's own seeded seat, not the host.
 *
 * ⚠ With no name from either, it reads `Hosted by —`, as it always has: no
 * string is drawn for a host whose name is not known (`docs/screens.md`).
 */
export function hostLine(club: HostFacts | null, meId: string | undefined): string {
  if (readsAsHost(club, meId)) return 'Your group';
  const named =
    club?.hostName ??
    (club?.hostedElsewhere === true
      ? null
      : club?.members.find((m) => m.standing === 'admin')?.name);
  return `Hosted by ${named ?? '—'}`;
}

/**
 * Whether O1 may open a night in this group on this phone: the reader's own
 * group, or one whose host marked them *Can open games* — B154, 0038. The
 * server holds the same line (`may_open_in_book`); this only keeps a phone
 * from offering what it would refuse.
 */
export const mayStartHere = (club: HostFacts | null): boolean =>
  club?.hostedElsewhere !== true || club.opensGames === true;

/**
 * Whether Home offers *Start a session* — B152.
 *
 * Home called the reader the host when the night on screen was held `here`,
 * and that stays true after a passed night settles: on 19 December Vahicka's
 * phone, holding the 15 December night it was passed, drew the start card
 * under Kaklebi, and O1 — asking `mayStartHere`, the server's answer —
 * closed the moment it opened. Home must never offer what O1 refuses, so the
 * card asks O1's own question as well as the host one. And since B154 a member
 * the host marked *Can open games* is offered it too: O1 opens for them.
 */
export const offersStart = (club: HostFacts | null, host: boolean): boolean =>
  mayStartHere(club) && (host || club?.opensGames === true);

/**
 * Whether GR5's Standing row may be tapped to say *this is me* — B158.
 *
 * Only on a group that has never met the server, and never on the row that
 * already is. Where the server holds the group, who holds the phone is the
 * account's claimed seat, and the row is read-only.
 */
export const standingIsEditable = (
  club: { bookId?: string | null } | null,
  member: { standing: string },
): boolean => club?.bookId == null && member.standing !== 'admin';
