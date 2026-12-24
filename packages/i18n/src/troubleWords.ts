/**
 * The words of what is late, at risk, waiting, held up and stuck, worded once for every page, file and
 * panel (docs/architecture.md section 3.19). The facts are worked out by packages/domain/src/trouble.ts
 * and `heldUpBy` of packages/domain/src/commitments.ts; this only says them.
 */
import { secondCount } from './counts';
import { interpolate, pluralise, type Locale } from './format';
import { troubleAr } from './messages/troubleAr';
import { troubleEn } from './messages/troubleEn';
import { joinList, names, personName } from './names';

const words = (locale: Locale) => (locale === 'ar' ? troubleAr : troubleEn);

export type PlaceKey = keyof typeof troubleEn.places;
export type ReasonKey = keyof typeof troubleEn.reasons;

/** Where a commitment sits, as `placeOf` gives it: "Late", "At risk". */
export const placeLabel = (locale: Locale, place: PlaceKey): string => words(locale).places[place];

/** A state the places do not name: open, waiting, stuck (a person said so), past its planned day, should have started, behind. */
export const troubleLabel = (locale: Locale, key: 'open' | 'waiting' | 'stuck' | 'pastPlannedDay' | 'shouldHaveStarted' | 'behind'): string => words(locale)[key];

/** How late something is: "24 days late", in calendar days. */
export const lateByText = (locale: Locale, days: number): string => pluralise(locale, words(locale).daysLate, days);

/** A piece that holds another up, as a sentence names it. */
export interface CauseForWords {
  name: string;
  /** Its owners' names; none when nobody is assigned to it. */
  owners: readonly string[];
  /** Calendar days late, or 0 when it is at risk and not late. */
  daysLate: number;
  /** Everyone who owns it also owns the work that waits, and the reader is one of them. */
  yours?: boolean;
  /** Everyone who owns it also owns the work that waits, whoever reads it: nobody holds themselves up. */
  sameOwners?: boolean;
}

function piece(locale: Locale, c: CauseForWords, daysAlone: boolean): string {
  const w = words(locale);
  const late = c.daysLate > 0 ? pluralise(locale, daysAlone ? w.days : w.daysLate, c.daysLate) : '';
  const owners = c.yours ? '' : names(locale, c.owners);
  const detail = owners && late ? interpolate(w.detail, { owners, days: late }) : owners || late;
  const template = c.yours ? (detail ? w.yourPiece : w.yourPieceAlone) : detail ? w.piece : w.pieceAlone;
  return interpolate(template, { name: c.name, detail });
}

/**
 * Who holds a commitment up, naming every piece: "Held up by Write the solution design document (Yousef
 * Karim, 24 days late)", or "Held up by two late pieces: UX design and clickable prototype (Dana Yassin,
 * 28 days) and Write the solution design document (Yousef Karim, 24 days)". Someone's own earlier work is
 * not said to hold them up: "Waits for your own Write the test plan (3 days late)" to them, and to anyone
 * else "Waits for Write the test plan, 3 days late". Null with none to name.
 */
export function heldUpText(locale: Locale, causes: readonly CauseForWords[]): string | null {
  const w = words(locale);
  if (causes.length === 0) return null;
  if (causes.every((c) => c.yours)) return interpolate(w.waitsFor, { pieces: joinList(locale, causes.map((c) => piece(locale, c, false))) });
  if (causes.every((c) => c.yours || c.sameOwners)) {
    const own = causes.map((c) => ({ ...c, owners: [] }));
    const [only] = own;
    const pieces = own.length === 1 && only!.daysLate > 0 ? interpolate(w.pieceLate, { name: only!.name, days: lateByText(locale, only!.daysLate) }) : causesText(locale, own, false);
    return interpolate(w.waitsFor, { pieces });
  }
  if (causes.length === 1) return interpolate(w.heldUpBy, { piece: piece(locale, causes[0]!, false) });
  const allLate = causes.every((c) => c.daysLate > 0);
  const pieces = joinList(locale, causes.map((c) => piece(locale, c, allLate)));
  if (causes.length === 2) return interpolate(allLate ? w.heldUpByTwoLate : w.heldUpByTwo, { pieces });
  return pluralise(locale, allLate ? w.heldUpByManyLate : w.heldUpByMany, causes.length, { pieces });
}

/**
 * The pieces themselves in one list, each with its owners and how late it is, for a sentence that says
 * itself what they do: "Write the solution design document (Yousef Karim, 24 days)". `days` alone, for a
 * sentence that has said they are late; "24 days late" otherwise.
 */
export function causesText(locale: Locale, causes: readonly CauseForWords[], daysAlone: boolean): string {
  return joinList(locale, causes.map((c) => piece(locale, c, daysAlone)));
}

/** A commitment as its one reason reads it, with the names of what holds it up already found. */
export interface ReasonedForWords {
  kept: boolean;
  heldUp: boolean;
  reasons: readonly ReasonKey[];
  heldUpBy: readonly CauseForWords[];
}

/**
 * The one reason a row shows. When something earlier holds it up, that is the reason, and it is never
 * told that it is late: the pieces are named, or with none late or at risk before it, that it cannot
 * start yet. Otherwise its most serious reason; null for one that is kept or on track.
 */
export function troubleReason(locale: Locale, c: ReasonedForWords): string | null {
  if (c.kept) return null;
  if (c.heldUp) return heldUpText(locale, c.heldUpBy) ?? words(locale).reasons.held_up;
  return c.reasons[0] ? words(locale).reasons[c.reasons[0]] : null;
}

/**
 * What a piece of work waits for before it can start, by name: "Waits for UX design and clickable
 * prototype". For a client or vendor the names are those their own page already lists, and `projectTeam`
 * adds "the project team" for anything else before it. Null when it waits for nothing.
 */
export function waitsForText(locale: Locale, pieces: readonly string[], projectTeam = false): string | null {
  const list = piecesText(locale, pieces, projectTeam);
  return list ? interpolate(words(locale).waitsFor, { pieces: list }) : null;
}

/** Pieces of work named in one list, for a sentence that says itself what they do: "UX design and Write the test plan". Empty with none. */
export function piecesText(locale: Locale, pieces: readonly string[], projectTeam = false): string {
  const w = words(locale);
  const list = pieces.map((name) => interpolate(w.pieceAlone, { name }));
  return joinList(locale, projectTeam ? [...list, w.projectTeam] : list);
}

/**
 * What comes before a client's or vendor's own work: their side's earlier pieces by name, and ours by how many, since
 * none of ours is named to them (`betweenSides`): "Name the approver and two deliveries from the project team".
 */
export function comesFirstText(locale: Locale, own: readonly string[], needs: number): string {
  const w = words(locale);
  const theirs = own.map((name) => interpolate(w.pieceAlone, { name }));
  return joinList(locale, needs > 0 ? [...theirs, pluralise(locale, w.fromTeam, needs, locale === 'en' ? { count: secondCount(locale, needs) } : undefined)] : theirs);
}

/**
 * Who waits on a client's or vendor's own work, as a cell of their spreadsheet lists them: the people of
 * their own side by name, and everyone else as "the project team", so none of our people is named to
 * them (E165; `app.my_party_commitments` sends no other name). Empty when nobody waits.
 */
export function whoWaitsText(locale: Locale, own: readonly string[], projectTeam: boolean): string {
  const w = words(locale);
  if (own.length === 0) return projectTeam ? w.projectTeamAlone : '';
  const people = own.map((name) => personName(locale, name));
  return joinList(locale, projectTeam ? [...people, w.projectTeam] : people);
}

/** The same as the page says it: "The project team waits on it", or "Khalid Mansour and the project team wait on it". Null when nobody waits. */
export function waitsOnItText(locale: Locale, own: readonly string[], projectTeam: boolean): string | null {
  const w = words(locale);
  if (own.length === 0) return projectTeam ? w.teamWaitsOnIt : null;
  return pluralise(locale, w.waitOnIt, own.length + (projectTeam ? 1 : 0), { who: whoWaitsText(locale, own, projectTeam) });
}
