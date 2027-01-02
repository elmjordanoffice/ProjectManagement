import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { CONVERSATION_RECORD_REFUSALS, CONVERSATION_REFUSALS, type OrgRole } from '@almodeer/domain';
import type { AiSetup } from '@almodeer/ai';
import type { Env } from './env';
import type { FileStore } from './files';
import { Busy } from './line';
import { fault, log } from './logger';
import type { OtherDevices } from './otherDevices';
import { afterChange, projectsTouched } from './status/afterChange';
import { runAs, sharedLoad } from './today/shared';

export interface Context {
  db: Db;
  config: Env;
  userId: string | null;
  /** The organisation chosen in the app, sent in the x-almodeer-org header. */
  orgId: string | null;
  /** The AI provider as configured now (docs/architecture.md section 5.1). */
  ai: () => AiSetup;
  files: FileStore;
  /** Where else the person is signed in. Null for what the server asks by itself. */
  devices: OtherDevices | null;
}

/**
 * The refusals of the contract's money and acceptance functions (migration 0013) and of the
 * registers' (migrations 0021 and 0025) that the app explains one by one. Each is a fixed code the database raises, never text from a row; any other
 * refusal of that kind reads as "no longer valid".
 */
const NAMED_REFUSALS = new Set<string>([
  'alreadyAsked',
  'beforeItBegan',
  'dateInFuture',
  'noteRequired',
  'notOurSide',
  'notAParty',
  'notDraft',
  'notApproved',
  'approvalStale',
  'amountMismatch',
  'evidenceChanged',
  'reviewNotEnded',
  'deemedNeedsClause',
  'notShared',
  'alreadyAnswered',
  'changeIncomplete',
  'alreadyDecided',
  'sponsorOnSlip',
  'shareRefused',
  'recipientsRequired',
  'templateRetired',
  'oneLineReason',
  'askOptions',
  'askedChanged',
  'notSponsor',
  // Approving a report (migration 0027).
  'flaggedNotIncluded',
  'notForAudience',
  'audienceParty',
  'figuresChanged',
  'unknownBlock',
  'unknownEntry',
  // New projects, how the work runs and the organisation's members (migrations 0041 to 0043).
  'codeTaken',
  'managerNotMember',
  'filesChanged',
  'templateApproach',
  'conversionNeeded',
  'badLines',
  'productOwner',
  'teamLead',
  'lastOwner',
  'lastManager',
  'notYourself',
  'guestRole',
  'notListable',
  // Work in sprints (migrations 0042 and 0044).
  'notAnItem',
  'badEstimate',
  'badCriteria',
  'sprintNotOpen',
  'sprintsOverlap',
  'sprintDatesFixed',
  'notASprintPhase',
  'phaseNotEmpty',
  'noSprintPhase',
  'notPlanned',
  'sprintEnded',
  'anotherActive',
  'notActive',
  'notEnded',
  'notOpen',
  'choicesDontMatch',
  'noNextSprint',
  'columnHoldsItems',
  'clientNotInSprints',
  'alreadyStopped',
  'notInScope',
  'alreadyAdded',
  'notAMilestone',
  'releaseMilestone',
  'alreadyDelivered',
  'milestoneDelivered',
  'beforeDefects',
  'notDone',
  'alreadyAccepted',
  'notClientProductOwner',
  // The ceremonies (migration 0044): an answer the person gave themselves stays theirs.
  'answeredByThem',
  'notInSprint',
  'notASprintDay',
  'sprintNotActive',
  'stuckNotTheirs',
  'sprintNotHeld',
  'alreadyBecame',
  'notATry',
  'notALesson',
  'notStuck',
  'unknownOutcome',
  'unknownEvidence',
  // Sharing, a client's request and the report items of step 3f (migrations 0042, 0045 and 0047).
  'unknownSubject',
  'unknownItem',
  'decisionOpen',
  'noSprints',
  // The Jira import (migration 0055): an issue already in the project, an import already undone.
  'alreadyHere',
  'alreadyUndone',
  'notInSprints',
  // Continuous flow and converting (migration 0060).
  'conversionNotOffered',
  'notAPhase',
  'badPlan',
  'badPlacement',
  'badCadence',
  'recordsReadOnly',
  'notInFlow',
  'nothingInProgress',
  // The archive (migrations 0081 to 0083).
  'projectArchived',
  'alreadyArchived',
  'notArchived',
  'notClosing',
  'reasonNeeded',
  'descriptionNeeded',
  'alreadyReplaced',
  'replacedByVersion',
  'notAFile',
  'notAScan',
  'badKind',
  'badTags',
  'badRoles',
  'unknownParty',
  'signedCopy',
  'notSent',
  'managerNeeded',
  'managerNotOnProject',
  // The Library (migration 0190): whoever kept an item has left, so nobody can be asked about it.
  'keeperLeft',
  'alreadyRequested',
  'noRequest',
  'notDue',
  // Who is on a running project (migration 0193): a name or an address that is somebody's own, and what keeps somebody just added from being taken back.
  'companyHere', 'theirOwn', 'alreadyJoined', 'linkHandedOn', 'givenSomething', 'companyGiven', 'othersFromThere',
  // What if (migration 0102): an eleventh scenario not applied, counted under the project's lock.
  'tooMany',
  // The closure pack (migration 0108).
  'packLive', 'notOwed', 'notReturned', 'itemChanged', 'itemsChanged', 'alreadyAnswered', 'reasonNeeded', 'badRecipients', 'deputyOff', 'dateInPast',
  // The project conversation (migration 0112).
  ...CONVERSATION_REFUSALS,
  // What is said there becoming a record (migration 0113).
  ...CONVERSATION_RECORD_REFUSALS,
]);

/** Maps database refusals to API errors, so a row-level security refusal reads as "not allowed", not "server error". */
export function fromDatabase(error: unknown): TRPCError | null {
  const found = error as { code?: string; message?: string; cause?: { code?: string; message?: string } } | undefined;
  const pg = found?.code ? found : found?.cause;
  switch (pg?.code) {
    case '42501':
      return new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
    case 'P0002':
      return new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
    case '22023':
      return new TRPCError({ code: 'BAD_REQUEST', message: pg.message && NAMED_REFUSALS.has(pg.message) ? pg.message : 'noLongerValid' });
    case '23514':
    case '23503':
    case '23502':
    // A day or a number that the database has no room for.
    case '22003':
    case '22007':
    case '22008':
      return new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
    case '23505':
      return new TRPCError({ code: 'CONFLICT', message: 'duplicate' });
    // A version checked against the row (40001), or two changes that met and one was stopped so the
    // other could finish (40P01, a deadlock): either way, changed elsewhere, so read again and try again.
    case '40001':
    case '40P01':
      return new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
    default:
      return null;
  }
}

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  // Stack traces go into error responses only in development and tests. tRPC's own default adds
  // them whenever NODE_ENV is not 'production', so a server started without it would send them.
  isDev: process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test',
  // A fault of ours goes to the browser as one word, which the app says in the person's language. What the
  // database or a library said of it can hold the values it was given.
  errorFormatter: ({ shape, error }) => (error.code === 'INTERNAL_SERVER_ERROR' ? { ...shape, message: 'internal' } : shape),
});

const errors = t.middleware(async ({ next, path }) => {
  const result = await next();
  if (!result.ok) {
    const mapped = fromDatabase(result.error.cause);
    if (mapped) return { ...result, error: mapped };
    if (result.error.cause instanceof Busy) return { ...result, error: new TRPCError({ code: 'SERVICE_UNAVAILABLE', message: 'busy' }) };
    if (result.error.code === 'INTERNAL_SERVER_ERROR') log('error', 'api.error', { path, ...fault(result.error.cause) });
  }
  return result;
});

export const router = t.router;
export const publicProcedure = t.procedure.use(errors);

export const authedProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!ctx.userId) throw new TRPCError({ code: 'UNAUTHORIZED', message: 'signInRequired' });
  const userId = ctx.userId;
  return next({
    ctx: {
      ...ctx,
      userId,
      /** Runs fn with row-level security for this person, outside any organisation. */
      asUser: <T>(fn: (tx: Tx) => Promise<T>) => withContext(ctx.db, { userId, orgId: null }, fn),
    },
  });
});

export const orgProcedure = authedProcedure.use(async ({ ctx, next }) => {
  if (!ctx.orgId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'organisationRequired' });
  const orgId = ctx.orgId;
  const run = <T>(fn: (tx: Tx) => Promise<T>) => runAs({ db: ctx.db, userId: ctx.userId, orgId, pinned: ctx.config.ALMODEER_TODAY }, fn);
  // Within one digest of All my projects, whose routes are called in process as the same person, the
  // organisation's check is made once, by the digest's own request, and shared (apps/server/src/today/shared.ts).
  const orgRole = await sharedLoad({ userId: ctx.userId, orgId }, 'orgRole', () =>
    run(async (tx) => {
      const rows = await tx.execute<{ role: OrgRole | null }>(sql`select app.org_role() as role`);
      return rows.rows[0]?.role ?? null;
    }),
  );
  if (!orgRole) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAMember' });
  return next({ ctx: { ...ctx, orgId, orgRole, run } });
}).use(async ({ ctx, type, path, getRawInput, next }) => {
  // After a change to a project's records, the status rule runs again and records any change
  // (docs/reports-and-sponsor.md section 9.5): the projects are found before the change, while what
  // it deletes still exists.
  if (type !== 'mutation') return next();
  const who = { userId: ctx.userId, orgId: ctx.orgId };
  const projects = await projectsTouched(ctx.db, who, path, await getRawInput()).catch(() => []);
  const result = await next();
  if (result.ok && projects.length > 0) await afterChange(ctx.db, who, projects, ctx.config.ALMODEER_TODAY);
  return result;
});
