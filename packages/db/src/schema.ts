/**
 * Typed table definitions for queries. The SQL migrations in ../migrations are the source of
 * truth for the database; test/schema.test.ts checks that these definitions match it.
 */
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  date,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  CHALLENGE_RESPONSES,
  CONFIDENCE_LEVELS,
  CONTRACT_ITEM_KINDS,
  DELIVERY_APPROACHES,
  DEPUTY_AUTHORITY,
  DOCUMENT_KINDS,
  FINDING_KINDS,
  FINDING_STATUSES,
  ITEM_ORIGINS,
  KICKOFF_DRAFTS,
  MEETING_WITH,
  ORG_ROLES,
  PARTY_KINDS,
  PEOPLE_PROMPT_KINDS,
  PEOPLE_PROMPT_STATUSES,
  PLAN_KINDS,
  PROJECT_ROLES,
  QUESTION_STATUSES,
  READINESS_MARKS,
  REVIEW_STATUSES,
  SEVERITIES,
  STAGES,
  REGISTER_KINDS,
  REGISTER_ORIGINS,
  REGISTER_STATES,
} from '@almodeer/domain';
import type {
  ArchiveFileKind,
  Attitude,
  BriefItemKey,
  BudgetLineOrigin,
  CardOrigin,
  CardState,
  ChangeOrigin,
  ChannelKind,
  ClientEmail,
  CommunicationKind,
  CostSource,
  DecisionEvidence,
  DecisionKind,
  DecisionOption,
  DecisionOutcome,
  DecisionStatus,
  EntryFields,
  GapCheck,
  KickoffOutline,
  KnowledgeKind,
  KnowledgeStatus,
  KnowledgeTarget,
  LessonScope,
  Level,
  LinkEnd,
  LinkRelation,
  MeetingWhere,
  MessageFileKind,
  MessageOrigin,
  MessageRecord,
  OfferAnswer,
  OfferReason,
  PlanContent,
  PlanRef,
  PlanSummary,
  ProposalAction,
  ProposalOrigin,
  ProposalState,
  ProposalStatus,
  QualityStatus,
  QualitySubjectKind,
  RaciLetter,
  RaciSubjectKind,
  RecordFields,
  RecordKind,
  RecordQuote,
  RecordTable,
  RegisterRef,
  RegisterTable,
  RemovedHow,
  SaidWhere,
  Sharing,
  Stuck,
} from '@almodeer/domain';

export const orgKind = pgEnum('org_kind', ['company', 'personal']);
export const orgRole = pgEnum('org_role', ORG_ROLES);
export const projectRole = pgEnum('project_role', PROJECT_ROLES);
export const stage = pgEnum('stage', STAGES);
export const deliveryApproach = pgEnum('delivery_approach', DELIVERY_APPROACHES);
export const deputyAuthority = pgEnum('deputy_authority', DEPUTY_AUTHORITY);
export const partyKind = pgEnum('party_kind', PARTY_KINDS);
export const documentKind = pgEnum('document_kind', DOCUMENT_KINDS);
export const documentStatus = pgEnum('document_status', ['uploaded', 'parsing', 'parsed', 'refused', 'failed', 'stored']);
export const locale = pgEnum('locale', ['en', 'ar']);
export const appearance = pgEnum('appearance', ['system', 'light', 'dark']);
export const contractItemKind = pgEnum('contract_item_kind', CONTRACT_ITEM_KINDS);
export const reviewStatus = pgEnum('review_status', REVIEW_STATUSES);
export const itemOrigin = pgEnum('item_origin', ITEM_ORIGINS);
export const findingKind = pgEnum('finding_kind', FINDING_KINDS);
export const severity = pgEnum('severity', SEVERITIES);
export const findingStatus = pgEnum('finding_status', FINDING_STATUSES);
export const questionStatus = pgEnum('question_status', QUESTION_STATUSES);
export const runStatus = pgEnum('run_status', ['queued', 'running', 'succeeded', 'failed']);
export const jobStatus = pgEnum('job_status', ['queued', 'running', 'done', 'failed']);
export const scheduleMode = pgEnum('schedule_mode', ['auto', 'manual']);
export const constraintType = pgEnum('constraint_type', ['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO']);
export const linkType = pgEnum('link_type', ['FS', 'SS', 'FF', 'SF']);
export const lagUnit = pgEnum('lag_unit', ['d', '%']);
export const taskStatus = pgEnum('task_status', ['not_started', 'in_progress', 'done']);
export const planKind = pgEnum('plan_kind', PLAN_KINDS);
export const planVersionStatus = pgEnum('plan_version_status', ['draft', 'approved', 'superseded']);
export const planRunKind = pgEnum('plan_run_kind', ['draft', 'challenge', 'kickoff']);
export const challengeOrigin = pgEnum('challenge_origin', ['check', 'deputy']);
export const challengeResponse = pgEnum('challenge_response', CHALLENGE_RESPONSES);
export const kickoffKind = pgEnum('kickoff_kind', KICKOFF_DRAFTS);
export const readinessMarkStatus = pgEnum('readiness_mark_status', READINESS_MARKS);
export const confidence = pgEnum('confidence', CONFIDENCE_LEVELS);
export const meetingWith = pgEnum('meeting_with', MEETING_WITH);
export const peoplePromptKind = pgEnum('people_prompt_kind', PEOPLE_PROMPT_KINDS);
export const peoplePromptStatus = pgEnum('people_prompt_status', PEOPLE_PROMPT_STATUSES);
export const dueKind = pgEnum('due_kind', ['duty', 'report', 'meeting']);
export const dueMode = pgEnum('due_mode', ['once', 'repeats', 'on_event', 'ongoing']);
export const dueUnit = pgEnum('due_unit', ['calendar_days', 'working_days', 'weeks', 'months', 'hours']);
export const dueDirection = pgEnum('due_direction', ['before', 'after']);
export const dueAnchor = pgEnum('due_anchor', ['fact', 'task_start', 'task_finish', 'date']);
export const dueEvent = pgEnum('due_event', ['delivery', 'request', 'other']);
export const dueMarkStatus = pgEnum('due_mark_status', ['done', 'not_needed']);
export const acceptanceStatus = pgEnum('acceptance_status', ['delivered', 'defects', 'accepted', 'deemed']);
export const acceptanceEvidence = pgEnum('acceptance_evidence', ['in_app', 'letter', 'email', 'signed_form', 'minutes', 'other']);
export const outgoingKind = pgEnum('outgoing_kind', ['payment_request', 'change_request', 'report', 'minutes']);
export const outgoingStatus = pgEnum('outgoing_status', ['draft', 'approved', 'sent', 'cancelled']);
export const outgoingOutcome = pgEnum('outgoing_outcome', ['paid', 'signed', 'declined', 'withdrawn']);
/** What became of an answer; an answer to a question gains "Helpful" and "Something is wrong" (0091). */
export const assistantEvent = pgEnum('assistant_event', ['approved', 'rejected', 'superseded', 'helpful', 'wrong']);
export const projectStatus = pgEnum('project_status', ['on_track', 'at_risk', 'off_track']);
export const reportKind = pgEnum('report_kind', ['weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'client_progress', 'milestone_closure']);
export const reportAudience = pgEnum('report_audience', ['client', 'sponsor', 'team']);
/** A document's language: English, Arabic, or both side by side (0027). */
export const documentLanguage = pgEnum('document_language', ['en', 'ar', 'both']);
/** A row of the plan: a task (every row before step 3f), or an epic, story or bug of the backlog (0042). */
export const taskKind = pgEnum('task_kind', ['task', 'epic', 'story', 'bug']);
export const sprintState = pgEnum('sprint_state', ['planned', 'active', 'closed', 'cancelled']);

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const timestamps = {
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
};
const versioned = { ...timestamps, version: integer('version').notNull().default(1) };

export const appUser = pgTable('app_user', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  /** Null until the app has given it the language of the browser the account was first opened in (0198). */
  locale: locale('locale'),
  appearance: appearance('appearance').notNull().default('system'),
  /** Whether their phone vibrates at the few moments the app has for it. */
  vibration: boolean('vibration').notNull().default(true),
  /** Whether a key pressed by itself does something anywhere in the app (0189). */
  oneKeyShortcuts: boolean('one_key_shortcuts').notNull().default(true),
  /** Whether the sign-in provider confirmed the email address; invitations need it (migration 0007). */
  emailVerified: boolean('email_verified').notNull().default(false),
  ...timestamps,
});

export const organisation = pgTable('organisation', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  kind: orgKind('kind').notNull(),
  dataRegion: text('data_region').notNull().default('me-central-1'),
  /** The organisation's logo (0027): its stored file, fingerprint and type. Owners and admins set it through app.set_organisation_logo. */
  logoKey: text('logo_key'),
  logoSha256: char('logo_sha256', { length: 64 }),
  logoType: text('logo_type').$type<'image/png' | 'image/jpeg'>(),
  /** Who may create projects (0041): every member, or only the members listed. Owners and admins always may; guests never. */
  projectCreation: text('project_creation').notNull().default('members').$type<'members' | 'listed'>(),
  /** How many years an archived project is kept before owners and admins are told (0081); null keeps it until deleted. */
  keepArchivedYears: smallint('keep_archived_years'),
  ...versioned,
});

export const membership = pgTable('membership', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  userId: uuid('user_id').notNull(),
  role: orgRole('role').notNull(),
  /** Whether a member may create projects while the organisation lists them (0041). */
  mayCreateProjects: boolean('may_create_projects').notNull().default(false),
  ...versioned,
});

export const project = pgTable('project', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  name: text('name').notNull(),
  code: text('code').notNull(),
  phase: stage('phase').notNull().default('initiating'),
  approach: deliveryApproach('approach').notNull().default('predictive'),
  startsOn: date('starts_on', { mode: 'string' }),
  finishesOn: date('finishes_on', { mode: 'string' }),
  currency: char('currency', { length: 3 }).notNull().default('SAR'),
  deputyAuthority: deputyAuthority('deputy_authority').notNull().default('suggest'),
  workingWeekdays: smallint('working_weekdays').array().notNull().default(sql`'{0,1,2,3,4}'`),
  holidays: date('holidays', { mode: 'string' }).array().notNull().default(sql`'{}'`),
  timeZone: text('time_zone').notNull().default('Asia/Riyadh'),
  /** Who created the project and from which template: a built-in template's key or a project_template id (0041). */
  createdBy: uuid('created_by'),
  createdFrom: text('created_from'),
  /** When the project manager chose how the work runs; until then the project reads as Step by step (0041). */
  approachChosenAt: ts('approach_chosen_at'),
  approachChosenBy: uuid('approach_chosen_by'),
  /** Archived (0081): read-only at the database, written only by app.archive_project and app.restore_project; search marks an archived project's results (0091). */
  archivedAt: ts('archived_at'),
  archivedOn: date('archived_on', { mode: 'string' }),
  archivedBy: uuid('archived_by'),
  /** The first day the progress history covers (0100): the day the project was made, or the day the history began. */
  progressKeptFrom: date('progress_kept_from', { mode: 'string' }).notNull(),
  /** Its identity colour's place in the six (0111): the colour fewest of the organisation's projects held when it was made. */
  identity: smallint('identity').notNull().default(0),
  ...versioned,
});

export const party = pgTable('party', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  name: text('name').notNull(),
  kind: partyKind('kind').notNull(),
  ...versioned,
});

export const person = pgTable('person', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  partyId: uuid('party_id').notNull(),
  name: text('name').notNull(),
  roleTitle: text('role_title'),
  email: text('email'),
  userId: uuid('user_id'),
  ...versioned,
});

export const projectMember = pgTable('project_member', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  userId: uuid('user_id').notNull(),
  role: projectRole('role').notNull(),
  partyId: uuid('party_id').notNull(),
  personId: uuid('person_id'),
  /** A guest's access ended at archiving (0081); app.project_role ignores the membership from then. */
  accessEndedAt: ts('access_ended_at'),
  ...versioned,
});

export const invitation = pgTable('invitation', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  email: text('email').notNull(),
  orgRole: orgRole('org_role').notNull(),
  projectId: uuid('project_id'),
  projectRole: projectRole('project_role'),
  partyId: uuid('party_id'),
  invitedBy: uuid('invited_by').notNull(),
  expiresAt: ts('expires_at').notNull(),
  acceptedAt: ts('accepted_at'),
  acceptedBy: uuid('accepted_by'),
  revokedAt: ts('revoked_at'),
  /** When its link was first copied or put in an email (0150). Until then nobody has been told. */
  handedOn: ts('handed_on'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const sourceDocument = pgTable('source_document', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: documentKind('kind').notNull(),
  title: text('title').notNull(),
  language: locale('language').notNull(),
  fileKey: text('file_key'),
  sha256: char('sha256', { length: 64 }),
  pageCount: integer('page_count'),
  status: documentStatus('status').notNull().default('uploaded'),
  refusalReason: text('refusal_reason'),
  supersedesId: uuid('supersedes_id'),
  sharedWithRoles: projectRole('shared_with_roles').array().notNull().default(sql`'{}'`),
  sharedWithParties: uuid('shared_with_parties').array().notNull().default(sql`'{}'`),
  uploadedBy: uuid('uploaded_by'),
  fileName: text('file_name'),
  fileSize: bigint('file_size', { mode: 'number' }),
  parsedAt: ts('parsed_at'),
  refusalPages: integer('refusal_pages').array().notNull().default(sql`'{}'`),
  /** The archive (0081): a source read for facts, or a file kept, previewed and read for search only. */
  purpose: text('purpose').notNull().default('source').$type<'source' | 'archive'>(),
  fileKind: text('file_kind').$type<ArchiveFileKind>(),
  lifecycle: text('lifecycle').$type<'received' | 'draft' | 'approved' | 'sent' | 'signed' | 'replaced'>(),
  lifecycleSetBy: uuid('lifecycle_set_by'),
  lifecycleSetAt: ts('lifecycle_set_at'),
  lifecycleOn: date('lifecycle_on', { mode: 'string' }),
  stage: stage('stage'),
  datedOn: date('dated_on', { mode: 'string' }),
  addedOn: date('added_on', { mode: 'string' }),
  tags: text('tags').array().notNull().default(sql`'{}'`),
  description: text('description'),
  contentType: text('content_type'),
  textState: text('text_state').$type<'text' | 'scan' | 'image' | 'none'>(),
  thumbnailKey: text('thumbnail_key'),
  pageKeys: text('page_keys').array().notNull().default(sql`'{}'`),
  fromAttachmentId: uuid('from_attachment_id'),
  signedCopyOf: uuid('signed_copy_of'),
  /** How it writes a day in figures, as somebody said where it doesn't show that itself (0211): "05/06/2027" is 5 June or 6 May. */
  dayOrder: text('day_order').$type<'day_first' | 'month_first'>(),
  daysSaid: jsonb('days_said').$type<Record<string, string>>().notNull().default({}),
  ...versioned,
});

export const documentText = pgTable('document_text', {
  documentId: uuid('document_id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  text: text('text').notNull(),
  pageStarts: integer('page_starts').array().notNull(),
});

export const passage = pgTable('passage', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  documentId: uuid('document_id').notNull(),
  ordinal: integer('ordinal').notNull(),
  pageStart: integer('page_start').notNull(),
  pageEnd: integer('page_end').notNull(),
  clauseRef: text('clause_ref'),
  heading: text('heading'),
  text: text('text').notNull(),
  startOffset: integer('start_offset').notNull(),
  endOffset: integer('end_offset').notNull(),
});

export const auditEvent = pgTable('audit_event', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id'),
  projectId: uuid('project_id'),
  actorUserId: uuid('actor_user_id'),
  action: text('action').notNull(),
  subjectType: text('subject_type'),
  subjectId: uuid('subject_id'),
  details: jsonb('details').notNull().default(sql`'{}'`),
  at: ts('at').notNull().defaultNow(),
});


export const extractionRun = pgTable('extraction_run', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  documentIds: uuid('document_ids').array().notNull(),
  language: locale('language').notNull(),
  status: runStatus('status').notNull().default('queued'),
  step: text('step').notNull().default('extract'),
  model: text('model'),
  effort: text('effort'),
  promptVersions: jsonb('prompt_versions').notNull().default(sql`'{}'`),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  cacheReadTokens: integer('cache_read_tokens').notNull().default(0),
  cacheWriteTokens: integer('cache_write_tokens').notNull().default(0),
  errorCode: text('error_code'),
  /** The reading of the same files that stopped partway, which this one goes on from. */
  continues: uuid('continues'),
  requestedBy: uuid('requested_by').notNull(),
  startedAt: ts('started_at'),
  finishedAt: ts('finished_at'),
  ...versioned,
});

export const contractItem = pgTable('contract_item', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  runId: uuid('run_id'),
  kind: contractItemKind('kind').notNull(),
  ordinal: integer('ordinal').notNull().default(0),
  fields: jsonb('fields').notNull(),
  extractedFields: jsonb('extracted_fields'),
  origin: itemOrigin('origin').notNull(),
  reviewStatus: reviewStatus('review_status').notNull().default('proposed'),
  needsConfirmation: text('needs_confirmation'),
  rejectionReason: text('rejection_reason'),
  reviewNote: text('review_note'),
  reviewedBy: uuid('reviewed_by'),
  reviewedAt: ts('reviewed_at'),
  addedBy: uuid('added_by'),
  sameAs: uuid('same_as'),
  stood: jsonb('stood'),
  ...versioned,
});

export const finding = pgTable('finding', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  runId: uuid('run_id').notNull(),
  ordinal: integer('ordinal').notNull().default(0),
  kind: findingKind('kind').notNull(),
  severity: severity('severity').notNull(),
  title: text('title').notNull(),
  explanation: text('explanation').notNull(),
  status: findingStatus('status').notNull().default('open'),
  resolutionNote: text('resolution_note'),
  resolvedBy: uuid('resolved_by'),
  resolvedAt: ts('resolved_at'),
  ...versioned,
});

export const question = pgTable('question', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  runId: uuid('run_id').notNull(),
  ordinal: integer('ordinal').notNull().default(0),
  text: text('text').notNull(),
  why: text('why').notNull(),
  status: questionStatus('status').notNull().default('open'),
  answer: text('answer'),
  answerDocumentId: uuid('answer_document_id'),
  answeredBy: uuid('answered_by'),
  answeredAt: ts('answered_at'),
  ...versioned,
});

export const citation = pgTable('citation', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  subjectType: text('subject_type').notNull().$type<'contract_item' | 'finding' | 'question' | 'contract_setup' | 'due_rule'>(),
  subjectId: uuid('subject_id').notNull(),
  passageId: uuid('passage_id').notNull(),
  quote: text('quote').notNull(),
  startOffset: integer('start_offset').notNull(),
  endOffset: integer('end_offset').notNull(),
  verifiedAt: ts('verified_at').notNull().defaultNow(),
});

export const extractionRejection = pgTable('extraction_rejection', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  runId: uuid('run_id').notNull(),
  subject: text('subject').notNull(),
  reason: text('reason').notNull(),
  raw: jsonb('raw').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

/**
 * The jobs the queue admits (migrations 0027, 0045, 0081, 0091 and 0095), each with its runner: step 3c's prepare_report
 * (the worker's sweep queues it for a report rule's date), draft_report (Deputy words a report),
 * custom_report_query (Deputy turns a question into a custom report), step 3f's suggest_approach
 * (Deputy suggests how the work runs, once the contract is read) and step 3h's answer_question (Ask).
 */
export type JobKind =
  | 'parse_document'
  | 'read_documents'
  | 'draft_plan'
  | 'challenge_plan'
  | 'draft_kickoff'
  | 'draft_progress'
  | 'brief_topic'
  | 'draft_registers'
  | 'check_request'
  | 'decision_options'
  | 'prepare_report'
  | 'draft_report'
  | 'custom_report_query'
  | 'suggest_approach'
  | 'answer_question'
  // The archive (migration 0081): a file's text read for search, its pictures drawn, and the export.
  | 'read_archive_text'
  | 'make_thumbnail'
  | 'export_archive'
  // The rehearsal room (migration 0103): Deputy joins a rehearsal's signs into ways to fail.
  | 'rehearse_failures'
  // The private review (migration 0106): Deputy suggests one habit from a review's facts, for its holder alone.
  | 'suggest_habit'
  // The closure pack (migration 0108): Deputy drafts its covering letter, and the worker builds its package.
  | 'draft_handover_letter'
  | 'export_closure_pack'
  // The project conversation: a photo's thumbnail (migration 0112), and the commitments and decisions Deputy reads in it (0113).
  | 'message_thumbnail'
  | 'propose_from_conversation';

export const job = pgTable('job', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  kind: text('kind').notNull().$type<JobKind>(),
  subjectId: uuid('subject_id').notNull(),
  requestedBy: uuid('requested_by').notNull(),
  status: jobStatus('status').notNull().default('queued'),
  attempts: integer('attempts').notNull().default(0),
  runAfter: ts('run_after').notNull().defaultNow(),
  lockedUntil: ts('locked_until'),
  lastError: text('last_error'),
  /** Ids, times and versions only, never project text (0021): draft_registers keeps the time of the newest evidence it was given. */
  payload: jsonb('payload').$type<Record<string, string | number | null>>(),
  ...timestamps,
});

export const planTask = pgTable('plan_task', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  parentId: uuid('parent_id'),
  position: integer('position').notNull(),
  name: text('name').notNull(),
  duration: integer('duration').notNull().default(1),
  mode: scheduleMode('mode').notNull().default('auto'),
  manualStart: date('manual_start', { mode: 'string' }),
  constraintType: constraintType('constraint_type').notNull().default('ASAP'),
  constraintDate: date('constraint_date', { mode: 'string' }),
  deadline: date('deadline', { mode: 'string' }),
  /** Where the contract sets the deadline, such as "Clause 4.4" (0015). */
  deadlineSource: text('deadline_source'),
  /** A second date the contract gives for the same deadline, open with the client until settled. */
  altDeadline: date('alt_deadline', { mode: 'string' }),
  altDeadlineSource: text('alt_deadline_source'),
  percentComplete: smallint('percent_complete').notNull().default(0),
  status: taskStatus('status').notNull().default('not_started'),
  notes: text('notes'),
  owedToPartyId: uuid('owed_to_party_id'),
  createdBy: uuid('created_by').notNull(),
  /** Step 3f (0042): the row's kind; a phase of a Mixed project that runs in sprints, with its planned sprints. */
  kind: taskKind('kind').notNull().default('task'),
  inSprints: boolean('in_sprints').notNull().default(false),
  plannedSprints: smallint('planned_sprints'),
  /** A backlog item's sprint, release, the team's estimate in points, its place in the backlog and its column. */
  sprintId: uuid('sprint_id'),
  releaseId: uuid('release_id'),
  estimate: numeric('estimate', { precision: 4, scale: 1 }),
  backlogRank: text('backlog_rank'),
  boardColumnId: uuid('board_column_id'),
  /** Acceptance criteria: up to 12 lines. */
  criteria: jsonb('criteria').notNull().default(sql`'[]'`).$type<string[]>(),
  /** The Jira issue key an item was imported from (step 3f-b), unique in the project. */
  externalKey: text('external_key'),
  /** Phase 4a (0100): the day the percent first rose above 0 and the day it reached 100, set by app.record_progress() only. */
  actualStartOn: date('actual_start_on', { mode: 'string' }),
  actualFinishOn: date('actual_finish_on', { mode: 'string' }),
  /** Its duration before a conversion made it a backlog item or a phase that runs in sprints (0060). */
  originalDuration: integer('original_duration'),
  ...versioned,
});

/** Phase 4a (0100): each change to a task's percent, dated with the project's day; written only by app.record_progress(), never changed. */
export const taskProgressEvent = pgTable('task_progress_event', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  taskId: uuid('task_id').notNull(),
  percent: smallint('percent').notNull(),
  onDay: date('on_day', { mode: 'string' }).notNull(),
  at: ts('at').notNull(),
  byUser: uuid('by_user'),
  source: text('source').notNull(),
});

export const taskLink = pgTable('task_link', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  predecessorId: uuid('predecessor_id').notNull(),
  successorId: uuid('successor_id').notNull(),
  type: linkType('type').notNull().default('FS'),
  lag: integer('lag').notNull().default(0),
  lagUnit: lagUnit('lag_unit').notNull().default('d'),
  ...versioned,
});

export const taskAssignment = pgTable('task_assignment', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  taskId: uuid('task_id').notNull(),
  personId: uuid('person_id').notNull(),
  allocation: smallint('allocation').notNull().default(100),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const taskComment = pgTable('task_comment', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  taskId: uuid('task_id').notNull(),
  authorId: uuid('author_id').notNull(),
  body: text('body').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
  editedAt: ts('edited_at'),
});

export const planBaseline = pgTable('plan_baseline', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  savedBy: uuid('saved_by').notNull(),
  savedAt: ts('saved_at').notNull().defaultNow(),
  tasks: jsonb('tasks').notNull().$type<Record<string, { start: string; finish: string; duration: number }>>(),
  /** Each release's planned date when the baseline was saved, by release id (0045). */
  releases: jsonb('releases').notNull().default(sql`'{}'`).$type<Record<string, string>>(),
});

export const planDocument = pgTable('plan_document', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: planKind('kind').notNull(),
  currentVersionId: uuid('current_version_id'),
  approvedVersionId: uuid('approved_version_id'),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

export const planRun = pgTable('plan_run', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: planRunKind('kind').notNull(),
  documentId: uuid('document_id'),
  planVersionId: uuid('plan_version_id'),
  seenVersion: integer('seen_version'),
  kickoffKind: kickoffKind('kickoff_kind'),
  language: locale('language').notNull(),
  status: runStatus('status').notNull().default('queued'),
  model: text('model'),
  effort: text('effort'),
  promptVersion: text('prompt_version'),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  cacheReadTokens: integer('cache_read_tokens').notNull().default(0),
  cacheWriteTokens: integer('cache_write_tokens').notNull().default(0),
  errorCode: text('error_code'),
  requestedBy: uuid('requested_by').notNull(),
  startedAt: ts('started_at'),
  finishedAt: ts('finished_at'),
  ...versioned,
});

export const planVersion = pgTable('plan_version', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  documentId: uuid('document_id').notNull(),
  number: integer('number').notNull(),
  content: jsonb('content').notNull().$type<PlanContent>(),
  summary: jsonb('summary').notNull().$type<PlanSummary>(),
  status: planVersionStatus('status').notNull().default('draft'),
  runId: uuid('run_id'),
  createdBy: uuid('created_by').notNull(),
  approvedBy: uuid('approved_by'),
  approvedAt: ts('approved_at'),
  /** Composed from the live registers (0021, docs/architecture.md section 3.8.1). */
  composed: boolean('composed').notNull().default(false),
  /** The project's days it was approved and replaced (0082), which the archive dates it by. */
  approvedOn: date('approved_on', { mode: 'string' }),
  replacedOn: date('replaced_on', { mode: 'string' }),
  ...versioned,
});

export const planChallenge = pgTable('plan_challenge', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  runId: uuid('run_id').notNull(),
  planVersionId: uuid('plan_version_id').notNull(),
  ordinal: integer('ordinal').notNull().default(0),
  origin: challengeOrigin('origin').notNull(),
  section: text('section').notNull(),
  entryId: text('entry_id'),
  code: text('code'),
  subject: text('subject'),
  weakness: text('weakness'),
  why: text('why'),
  usually: text('usually'),
  fix: text('fix'),
  words: text('words'),
  refs: jsonb('refs').notNull().default([]).$type<PlanRef[]>(),
  unverified: jsonb('unverified').notNull().default([]).$type<string[]>(),
  response: challengeResponse('response').notNull().default('open'),
  reason: text('reason'),
  respondedBy: uuid('responded_by'),
  respondedAt: ts('responded_at'),
  ...versioned,
});

export const kickoffDraft = pgTable('kickoff_draft', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: kickoffKind('kind').notNull(),
  content: jsonb('content').notNull().$type<KickoffOutline | ClientEmail>(),
  runId: uuid('run_id'),
  createdBy: uuid('created_by').notNull(),
  sentBy: uuid('sent_by'),
  sentAt: ts('sent_at'),
  ...versioned,
});

export const readinessMark = pgTable('readiness_mark', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  key: text('key').notNull(),
  status: readinessMarkStatus('status').notNull(),
  note: text('note').notNull(),
  markedBy: uuid('marked_by').notNull(),
  markedAt: ts('marked_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

const usage = {
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  cacheReadTokens: integer('cache_read_tokens').notNull().default(0),
  cacheWriteTokens: integer('cache_write_tokens').notNull().default(0),
};

export const progressDraft = pgTable('progress_draft', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  taskId: uuid('task_id').notNull(),
  personId: uuid('person_id').notNull(),
  evidenceKey: text('evidence_key').notNull(),
  status: runStatus('status').notNull().default('queued'),
  percent: smallint('percent'),
  note: text('note'),
  cited: uuid('cited').array().notNull().default(sql`'{}'`),
  outcome: text('outcome').$type<'confirmed' | 'set_aside'>(),
  model: text('model'),
  promptVersion: text('prompt_version'),
  ...usage,
  errorCode: text('error_code'),
  requestedBy: uuid('requested_by').notNull(),
  ...versioned,
});

export const commitmentCheckin = pgTable('commitment_checkin', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  taskId: uuid('task_id').notNull(),
  personId: uuid('person_id').notNull(),
  confidence: confidence('confidence').notNull(),
  percentComplete: smallint('percent_complete'),
  note: text('note'),
  noteSource: text('note_source').$type<'owner' | 'draft'>(),
  draftId: uuid('draft_id'),
  checkedOn: date('checked_on', { mode: 'string' }).notNull(),
  /** When the owner says overdue work will land (0015, app.expect_landing). */
  expectedOn: date('expected_on', { mode: 'string' }),
  /** Whom that day was given to, of our side, where it was given to them (0208, app.tell_landing); they read it through app.told_days alone. */
  told: uuid('told').array(),
  /** The share of the work the task had before this answer reported another one, for taking the answer back (0145). */
  percentBefore: smallint('percent_before'),
  /** When it was given, where that was before it was recorded: without a connection (0182). */
  givenAt: ts('given_at'),
  createdBy: uuid('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const meetingBrief = pgTable('meeting_brief', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  meetsOn: date('meets_on', { mode: 'string' }).notNull(),
  withKind: meetingWith('with_kind').notNull(),
  partyId: uuid('party_id'),
  title: text('title'),
  topicStatus: runStatus('topic_status'),
  topic: jsonb('topic').$type<{ ref: string; why: string; opening: string; item?: BriefItemKey }>(),
  topicFingerprint: text('topic_fingerprint'),
  topicLanguage: locale('topic_language'),
  topicModel: text('topic_model'),
  topicPromptVersion: text('topic_prompt_version'),
  ...usage,
  topicError: text('topic_error'),
  topicRequestedBy: uuid('topic_requested_by'),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

export const peoplePrompt = pgTable('people_prompt', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  ownerUserId: uuid('owner_user_id').notNull(),
  personId: uuid('person_id').notNull(),
  kind: peoplePromptKind('kind').notNull(),
  signalKey: text('signal_key').notNull(),
  facts: jsonb('facts').notNull().$type<Record<string, unknown>>(),
  status: peoplePromptStatus('status').notNull().default('open'),
  answeredAt: ts('answered_at'),
  ...timestamps,
});

/**
 * A link to a confirmed fact (docs/living-plans.md 4.4): its id, the key that finds it again in a new
 * reading, a fingerprint of its fields, and its label. All four columns are set, or none.
 */
const factLink = <P extends string>(prefix: P) =>
  ({
    [`${prefix}FactId`]: uuid(`${prefix}_fact_id`),
    [`${prefix}FactKey`]: text(`${prefix}_fact_key`),
    [`${prefix}FactHash`]: char(`${prefix}_fact_hash`, { length: 64 }),
    [`${prefix}FactLabel`]: text(`${prefix}_fact_label`),
  }) as {
    [K in `${P}FactId`]: ReturnType<typeof uuid>;
  } & { [K in `${P}FactKey` | `${P}FactLabel`]: ReturnType<typeof text> } & { [K in `${P}FactHash`]: ReturnType<typeof char> };

export const contractSetup = pgTable('contract_setup', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  clientPartyId: uuid('client_party_id').notNull(),
  feeMinor: bigint('fee_minor', { mode: 'bigint' }),
  currency: char('currency', { length: 3 }),
  minorDigits: smallint('minor_digits'),
  vatBasis: text('vat_basis').$type<'excluded' | 'included' | 'not_stated'>(),
  feeCitationId: uuid('fee_citation_id'),
  vatCitationId: uuid('vat_citation_id'),
  ...factLink('pay'),
  payUnit: text('pay_unit').$type<'calendar_days' | 'working_days'>(),
  feeByHand: boolean('fee_by_hand').notNull().default(false),
  vatByHand: boolean('vat_by_hand').notNull().default(false),
  confirmedBy: uuid('confirmed_by').notNull(),
  confirmedAt: ts('confirmed_at').notNull().defaultNow(),
  ...versioned,
});

export const dueRule = pgTable('due_rule', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: dueKind('kind').notNull().default('duty'),
  mode: dueMode('mode'),
  label: text('label').notNull(),
  owedBy: text('owed_by').notNull().$type<'client' | 'supplier' | 'both' | 'other'>(),
  source: text('source').notNull().$type<'fact' | 'clause' | 'manager'>(),
  ...factLink('fact'),
  citationId: uuid('citation_id'),
  anchor: dueAnchor('anchor'),
  ...factLink('anchor'),
  anchorTaskId: uuid('anchor_task_id'),
  anchorOn: date('anchor_on', { mode: 'string' }),
  offsetN: integer('offset_n'),
  offsetUnit: dueUnit('offset_unit'),
  offsetDirection: dueDirection('offset_direction'),
  everyN: smallint('every_n'),
  everyUnit: dueUnit('every_unit'),
  firstOn: date('first_on', { mode: 'string' }),
  untilOn: date('until_on', { mode: 'string' }),
  eventKind: dueEvent('event_kind'),
  onSilence: text('on_silence').notNull().default('nothing').$type<'nothing' | 'deemed_accepted'>(),
  ...factLink('silence'),
  remindDays: smallint('remind_days').notNull().default(5),
  status: text('status').notNull().default('active').$type<'active' | 'stopped' | 'off_calendar'>(),
  note: text('note'),
  confirmedBy: uuid('confirmed_by').notNull(),
  confirmedOn: date('confirmed_on', { mode: 'string' }).notNull(),
  confirmedAt: ts('confirmed_at').notNull().defaultNow(),
  /** A report rule's preparer, the party it is for, its language and the communication item it schedules (0027). */
  ownerPersonId: uuid('owner_person_id'),
  audiencePartyId: uuid('audience_party_id'),
  meetingWith: meetingWith('meeting_with'),
  language: documentLanguage('language'),
  communicationItemId: uuid('communication_item_id'),
  ...versioned,
});

export const dueMark = pgTable('due_mark', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  ruleId: uuid('rule_id').notNull(),
  occursOn: date('occurs_on', { mode: 'string' }).notNull(),
  status: dueMarkStatus('status').notNull(),
  note: text('note'),
  markedBy: uuid('marked_by').notNull(),
  markedAt: ts('marked_at').notNull().defaultNow(),
});

export const acceptance = pgTable('acceptance', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  taskId: uuid('task_id').notNull(),
  partyId: uuid('party_id').notNull(),
  round: smallint('round').notNull().default(1),
  deliveredOn: date('delivered_on', { mode: 'string' }).notNull(),
  reviewRuleId: uuid('review_rule_id'),
  reviewDue: date('review_due', { mode: 'string' }),
  status: acceptanceStatus('status').notNull().default('delivered'),
  sharedAt: ts('shared_at'),
  sharedBy: uuid('shared_by'),
  acceptedOn: date('accepted_on', { mode: 'string' }),
  evidence: acceptanceEvidence('evidence'),
  evidenceNote: text('evidence_note'),
  defectsOn: date('defects_on', { mode: 'string' }),
  defectsNote: text('defects_note'),
  answeredBy: uuid('answered_by'),
  answeredAt: ts('answered_at'),
  deemedOn: date('deemed_on', { mode: 'string' }),
  /** The round the last new delivery replaced, as it stood, for its Undo (migration 0183). */
  replaced: jsonb('replaced'),
  ...factLink('deemed'),
  ...factLink('pay'),
  recordedBy: uuid('recorded_by').notNull(),
  ...versioned,
});

export const outgoing = pgTable('outgoing', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: outgoingKind('kind').notNull(),
  sequence: integer('sequence').notNull(),
  title: text('title').notNull(),
  language: documentLanguage('language').notNull(),
  toPartyId: uuid('to_party_id'),
  sharedWithRoles: projectRole('shared_with_roles').array().notNull().default(sql`'{}'`),
  acceptanceId: uuid('acceptance_id'),
  ...factLink('trigger'),
  triggerOn: date('trigger_on', { mode: 'string' }),
  triggerNote: text('trigger_note'),
  methodChoice: text('method_choice'),
  /** A change request document's request and the decision that treated it as a change (0021). */
  changeRequestId: uuid('change_request_id'),
  decisionId: uuid('decision_id'),
  content: jsonb('content').notNull().$type<Record<string, unknown>>(),
  /** Generated by the database from the content: the stored file of the logo a report was approved with (0195). */
  logoKey: text('logo_key'),
  contentHash: char('content_hash', { length: 64 }).notNull(),
  status: outgoingStatus('status').notNull().default('draft'),
  approvedBy: uuid('approved_by'),
  approvedAt: ts('approved_at'),
  sentBy: uuid('sent_by'),
  sentAt: ts('sent_at'),
  sentOn: date('sent_on', { mode: 'string' }),
  invoiceReceivedOn: date('invoice_received_on', { mode: 'string' }),
  dueOn: date('due_on', { mode: 'string' }),
  outcome: outgoingOutcome('outcome'),
  outcomeOn: date('outcome_on', { mode: 'string' }),
  outcomeBy: uuid('outcome_by'),
  /** A report's rule and the date of it the report is for, its period, and who it went to, frozen when marked sent (0027). */
  ruleId: uuid('rule_id'),
  occursOn: date('occurs_on', { mode: 'string' }),
  periodFrom: date('period_from', { mode: 'string' }),
  periodTo: date('period_to', { mode: 'string' }),
  recipients: jsonb('recipients').$type<{ name: string; party: string; personId?: string; partyId?: string }[]>(),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

export const outgoingApproval = pgTable('outgoing_approval', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  outgoingId: uuid('outgoing_id').notNull(),
  contentHash: char('content_hash', { length: 64 }).notNull(),
  approvedBy: uuid('approved_by').notNull(),
  approvedAt: ts('approved_at').notNull().defaultNow(),
});

/**
 * The Deputy jobs this code logs, and what each is about (assistant_action_3h, migration 0091):
 * draft_registers, custom_report_query and suggest_approach are about the project, check_request and
 * decision_options about a decision, draft_report about the report's document, and answer_question
 * about the project or, for "All my projects", the organisation, with no project. Each has its words
 * in the Deputy log.
 */
export type AssistantTask =
  | 'read_documents'
  | 'draft_plan'
  | 'challenge_plan'
  | 'draft_kickoff'
  | 'draft_progress'
  | 'brief_topic'
  | 'check_request'
  | 'decision_options'
  | 'draft_registers'
  | 'draft_report'
  | 'custom_report_query'
  | 'suggest_approach'
  | 'answer_question'
  // Phase 4b (assistant_action_4b, migration 0103): the rehearsal's ways, about the project; and a habit
  // suggested for the project manager's private review, about the project and read by its asker alone.
  | 'rehearse_failures'
  | 'suggest_habit'
  // Phase 5a (assistant_action_5a, migration 0108): a closure pack's covering letter, about the pack's document.
  | 'draft_handover_letter'
  // Step 3g-a (assistant_action_3ga, migration 0113): commitments and decisions read in a project's channel, about
  // the channel and read by its readers alone.
  | 'propose_from_conversation';
export type AssistantSubject =
  | 'extraction_run' | 'plan_run' | 'kickoff_draft' | 'progress_draft' | 'meeting_brief' | 'decision' | 'project' | 'outgoing' | 'organisation' | 'conversation_channel';

export const assistantAction = pgTable('assistant_action', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  /** Null only for a question asked over "All my projects". */
  projectId: uuid('project_id'),
  jobId: uuid('job_id'),
  task: text('task').notNull().$type<AssistantTask>(),
  subjectType: text('subject_type').notNull().$type<AssistantSubject>(),
  subjectId: uuid('subject_id').notNull(),
  /** Null for Deputy's reading of the conversation alone, which nobody asks for (docs/conversation.md section 10). */
  requestedBy: uuid('requested_by'),
  model: text('model'),
  promptVersion: text('prompt_version'),
  /** Null when the job stopped before Deputy was asked. */
  inputKey: char('input_key', { length: 64 }),
  status: text('status').notNull().$type<'succeeded' | 'failed'>(),
  error: text('error'),
  proposal: jsonb('proposal').$type<Record<string, unknown>>(),
  kept: integer('kept').notNull().default(0),
  dropped: integer('dropped').notNull().default(0),
  ...usage,
  authority: deputyAuthority('authority').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const assistantActionEvent = pgTable('assistant_action_event', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id'),
  actionId: uuid('action_id').notNull(),
  event: assistantEvent('event').notNull(),
  actorUserId: uuid('actor_user_id').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

/** Step 3h-b: the asker's question and its checked answer, kept seven days for the asker alone (0091). */
export const askQuestion = pgTable('ask_question', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  /** Null for "All my projects". */
  projectId: uuid('project_id'),
  askedBy: uuid('asked_by').notNull(),
  scope: text('scope').notNull().$type<'project' | 'all'>(),
  question: text('question').notNull(),
  language: locale('language').notNull(),
  state: text('state').notNull().$type<'waiting' | 'answered' | 'not_found' | 'refused' | 'failed'>(),
  answer: jsonb('answer').$type<Record<string, unknown>>(),
  actionId: uuid('action_id'),
  createdAt: ts('created_at').notNull().defaultNow(),
  expiresAt: ts('expires_at').notNull(),
});

// Step 3b: the registers (migration 0021, docs/architecture.md section 3.8).

export const registerKind = pgEnum('register_kind', REGISTER_KINDS);
export const registerState = pgEnum('register_state', REGISTER_STATES);
export const registerOrigin = pgEnum('register_origin', REGISTER_ORIGINS);

/** What every register row shares: its state with who and when, where it came from, its sharing mark and Deputy's reason. */
const registerRow = {
  why: text('why'),
  state: registerState('state').notNull().default('draft'),
  origin: registerOrigin('origin').notNull(),
  sharing: text('sharing').notNull().default('internal').$type<Sharing>(),
  confirmedBy: uuid('confirmed_by'),
  confirmedAt: ts('confirmed_at'),
  setAsideBy: uuid('set_aside_by'),
  setAsideAt: ts('set_aside_at'),
  setAsideReason: text('set_aside_reason'),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
};
/** The Phase 1b plan version and row a carried-over row came from. */
const fromPlan = { originPlanVersionId: uuid('origin_plan_version_id'), originPlanRow: text('origin_plan_row') };

/**
 * Every kind of entry. `source_checkin_id` has no select grant for the app role, so queries name
 * their columns instead of selecting this whole table (app.entry_checkin_source reads it).
 */
export const registerEntry = pgTable('register_entry', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: registerKind('kind').notNull(),
  number: integer('number'),
  title: text('title').notNull(),
  description: text('description'),
  ownerPersonId: uuid('owner_person_id'),
  namedPersonIds: uuid('named_person_ids').array().notNull().default(sql`'{}'`),
  status: text('status').notNull(),
  raisedOn: date('raised_on', { mode: 'string' }).notNull(),
  reviewOn: date('review_on', { mode: 'string' }),
  lastReviewedOn: date('last_reviewed_on', { mode: 'string' }),
  closedOn: date('closed_on', { mode: 'string' }),
  note: text('note'),
  sourceCheckinId: uuid('source_checkin_id'),
  fields: jsonb('fields').notNull().$type<EntryFields>(),
  refs: jsonb('refs').notNull().$type<RegisterRef[]>(),
  /** Step 3h-b, for lessons: tags, who may learn from it, the stage it was confirmed in, and the moment that drafted it. */
  tags: text('tags').array().notNull().default(sql`'{}'`),
  scope: text('scope').notNull().default('project').$type<LessonScope>(),
  scopeSetBy: uuid('scope_set_by'),
  scopeSetAt: ts('scope_set_at'),
  confirmedStage: stage('confirmed_stage'),
  momentKey: text('moment_key'),
  ...fromPlan,
  ...registerRow,
});

export const stakeholder = pgTable('stakeholder', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  personId: uuid('person_id'),
  partyId: uuid('party_id').notNull(),
  groupName: text('group_name'),
  role: text('role'),
  influence: text('influence').$type<Level>(),
  interest: text('interest').$type<Level>(),
  relationshipOwnerId: uuid('relationship_owner_id'),
  ...fromPlan,
  ...registerRow,
});

export const stakeholderAssessment = pgTable('stakeholder_assessment', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  stakeholderId: uuid('stakeholder_id').notNull(),
  attitude: text('attitude').notNull().$type<Attitude>(),
  engagementNow: text('engagement_now').$type<Level>(),
  engagementWanted: text('engagement_wanted').$type<Level>(),
  needs: text('needs'),
  approach: text('approach'),
  originPlanVersionId: uuid('origin_plan_version_id'),
  assessedBy: uuid('assessed_by').notNull(),
  assessedAt: ts('assessed_at').notNull().defaultNow(),
});

export const raciAssignment = pgTable('raci_assignment', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  subjectKind: text('subject_kind').notNull().$type<RaciSubjectKind>(),
  ...factLink('deliverable'),
  taskId: uuid('task_id'),
  activity: text('activity'),
  /** Generated by the database from the subject (packages/domain subjectKey). */
  subjectKey: text('subject_key').notNull(),
  personId: uuid('person_id').notNull(),
  letter: text('letter').notNull().$type<RaciLetter>(),
  ...fromPlan,
  ...registerRow,
});

export const communicationItem = pgTable('communication_item', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  what: text('what').notNull(),
  audiencePartyId: uuid('audience_party_id'),
  audienceGroup: text('audience_group'),
  purpose: text('purpose'),
  frequency: text('frequency'),
  channel: text('channel'),
  ownerPersonId: uuid('owner_person_id'),
  namedPersonIds: uuid('named_person_ids').array().notNull().default(sql`'{}'`),
  kind: text('kind').$type<CommunicationKind>(),
  language: locale('language'),
  ...factLink('obligation'),
  /** The report a row scheduled as a report is prepared as, and its template (0027). */
  reportKind: reportKind('report_kind'),
  templateId: uuid('template_id'),
  ...fromPlan,
  ...registerRow,
});

export const qualityCheck = pgTable('quality_check', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  subjectKind: text('subject_kind').notNull().$type<QualitySubjectKind>(),
  ...factLink('deliverable'),
  taskId: uuid('task_id'),
  subjectKey: text('subject_key').notNull(),
  checkText: text('check_text').notNull(),
  ...factLink('criterion'),
  status: text('status').notNull().default('not_checked').$type<QualityStatus>(),
  evidenceAcceptanceId: uuid('evidence_acceptance_id'),
  evidenceDocumentId: uuid('evidence_document_id'),
  evidenceNote: text('evidence_note'),
  checkedBy: uuid('checked_by'),
  checkedOn: date('checked_on', { mode: 'string' }),
  ...registerRow,
});

export const registerProposal = pgTable('register_proposal', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  subjectTable: text('subject_table').notNull().$type<RegisterTable>(),
  subjectId: uuid('subject_id').notNull(),
  readVersion: integer('read_version').notNull(),
  action: text('action').notNull().$type<ProposalAction>(),
  changes: jsonb('changes').$type<Record<string, unknown>>(),
  reason: text('reason'),
  refs: jsonb('refs').notNull().$type<RegisterRef[]>(),
  origin: text('origin').notNull().$type<ProposalOrigin>(),
  ...fromPlan,
  state: text('state').notNull().default('open').$type<ProposalState>(),
  decidedBy: uuid('decided_by'),
  decidedAt: ts('decided_at'),
  createdBy: uuid('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const budgetLine = pgTable('budget_line', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  name: text('name').notNull(),
  category: text('category'),
  role: text('role'),
  plannedMinor: bigint('planned_minor', { mode: 'bigint' }).notNull(),
  taskId: uuid('task_id'),
  origin: text('origin').notNull().default('typed').$type<BudgetLineOrigin>(),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

export const costImport = pgTable('cost_import', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  fileKey: text('file_key').notNull(),
  sha256: char('sha256', { length: 64 }).notNull(),
  fileName: text('file_name').notNull(),
  mapping: jsonb('mapping').notNull().$type<Record<string, string>>(),
  rowsRead: integer('rows_read').notNull(),
  rowsKept: integer('rows_kept').notNull(),
  importedBy: uuid('imported_by').notNull(),
  importedAt: ts('imported_at').notNull().defaultNow(),
});

/** A cost on a line. There is no person column (decision E8). */
export const costEntry = pgTable('cost_entry', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  lineId: uuid('line_id').notNull(),
  amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
  incurredOn: date('incurred_on', { mode: 'string' }).notNull(),
  description: text('description').notNull(),
  reference: text('reference'),
  source: text('source').notNull().default('typed').$type<CostSource>(),
  importId: uuid('import_id'),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

export const changeRequest = pgTable('change_request', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  number: integer('number').notNull(),
  origin: text('origin').notNull().$type<ChangeOrigin>(),
  request: text('request').notNull(),
  receivedOn: date('received_on', { mode: 'string' }).notNull(),
  fromPersonId: uuid('from_person_id'),
  assessBy: date('assess_by', { mode: 'string' }),
  assessRuleId: uuid('assess_rule_id'),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

/** The decision log. `checkin_id` has no select grant for the app role (app.decision_checkin_source reads it). */
export const decision = pgTable('decision', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: text('kind').notNull().$type<DecisionKind>(),
  question: text('question').notNull(),
  context: text('context'),
  changeRequestId: uuid('change_request_id'),
  taskId: uuid('task_id'),
  checkinId: uuid('checkin_id'),
  issueId: uuid('issue_id'),
  findingId: uuid('finding_id'),
  replacesId: uuid('replaces_id'),
  involvedPersonIds: uuid('involved_person_ids').array().notNull().default(sql`'{}'`),
  agreedWithPersonIds: uuid('agreed_with_person_ids').array().notNull().default(sql`'{}'`),
  decideBy: date('decide_by', { mode: 'string' }),
  options: jsonb('options').notNull().$type<DecisionOption[]>(),
  deputyReading: jsonb('deputy_reading').$type<Record<string, unknown>>(),
  raisedOn: date('raised_on', { mode: 'string' }).notNull(),
  status: text('status').notNull().default('open').$type<DecisionStatus>(),
  chosenOption: text('chosen_option'),
  reason: text('reason'),
  evidence: jsonb('evidence').$type<DecisionEvidence>(),
  decidedBy: uuid('decided_by'),
  decidedOn: date('decided_on', { mode: 'string' }),
  decidedAt: ts('decided_at'),
  newDueOn: date('new_due_on', { mode: 'string' }),
  lookBackOn: date('look_back_on', { mode: 'string' }),
  outcome: text('outcome').$type<DecisionOutcome>(),
  outcomeNote: text('outcome_note'),
  outcomeBy: uuid('outcome_by'),
  outcomeOn: date('outcome_on', { mode: 'string' }),
  /** A question addressed to the sponsor (0026): to whom, what is asked, and when the project manager asked it. */
  addressedToPersonId: uuid('addressed_to_person_id'),
  asks: text('asks').$type<'decide' | 'approve' | 'escalate'>(),
  askedBy: uuid('asked_by'),
  askedAt: ts('asked_at'),
  /** When the project manager reminded the sponsor of it, the last one last (0124). */
  remindedAt: ts('reminded_at').array().notNull().default(sql`'{}'`),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

/** A link between two records; an end is a row by type and id, or a deliverable by a link to its fact. */
export const recordLink = pgTable('record_link', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  /** A message only ever became a record (migration 0113): that link is app.settle_proposal's alone to write. */
  fromType: text('from_type').notNull().$type<LinkEnd | 'message'>(),
  fromId: uuid('from_id'),
  ...factLink('from'),
  toType: text('to_type').notNull().$type<LinkEnd>(),
  toId: uuid('to_id'),
  ...factLink('to'),
  relation: text('relation').notNull().$type<LinkRelation>(),
  createdBy: uuid('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const gapCheckAnswer = pgTable('gap_check_answer', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  checkCode: text('check_code').notNull().$type<GapCheck>(),
  subjectKey: text('subject_key').notNull(),
  fingerprint: char('fingerprint', { length: 64 }).notNull(),
  reason: text('reason').notNull(),
  answeredBy: uuid('answered_by').notNull(),
  answeredAt: ts('answered_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

// ---------------------------------------------------------------------------------------------
// Step 3c: the status, the sponsor and reports (0026, 0027)
// ---------------------------------------------------------------------------------------------

/** One snapshot of the status, as the rule computed it. Append-only; written only by app.record_status, read in full by the managers. */
export const statusSnapshot = pgTable('status_snapshot', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  status: projectStatus('status').notNull(),
  sinceOn: date('since_on', { mode: 'string' }).notNull(),
  computedOn: date('computed_on', { mode: 'string' }).notNull(),
  likelyOn: date('likely_on', { mode: 'string' }),
  earliestOn: date('earliest_on', { mode: 'string' }),
  latestOn: date('latest_on', { mode: 'string' }),
  reasons: jsonb('reasons').notNull().$type<{ key: string; count: number; counting: boolean; from: string; ids?: string[] }[]>(),
  ruleVersion: smallint('rule_version').notNull(),
  evidenceKey: char('evidence_key', { length: 64 }).notNull(),
  computedAt: ts('computed_at').notNull().defaultNow(),
  /** Phase 4a (0101): the finish forecast's chances for the day it was computed for, and the outside view kept apart for the managers. */
  replay: jsonb('replay'),
  replayManagers: jsonb('replay_managers'),
});

/** The project manager's note beside the status. Append-only. */
export const statusNote = pgTable('status_note', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  snapshotId: uuid('snapshot_id').notNull(),
  body: text('body').notNull(),
  writtenBy: uuid('written_by').notNull(),
  writtenAt: ts('written_at').notNull().defaultNow(),
});

/** What a person has cleared of "Since you last looked", per project and space. Its owner's alone. */
export const lastSeen = pgTable('last_seen', {
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  userId: uuid('user_id').notNull(),
  space: text('space').notNull().$type<'today' | 'plan' | 'run' | 'report' | 'sponsor_home' | 'matters'>(),
  seenAt: ts('seen_at').notNull(),
  opened: uuid('opened').array().notNull().default(sql`'{}'`),
  /** On the row of 'matters': each matter put off, by its key, with the day it comes back. */
  putOff: jsonb('put_off').notNull().default(sql`'{}'::jsonb`).$type<Record<string, string>>(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

/** An organisation's report template, a Word or PowerPoint file with named fields. */
export const reportTemplate = pgTable('report_template', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  name: text('name').notNull(),
  fileKey: text('file_key').notNull(),
  sha256: char('sha256', { length: 64 }).notNull(),
  fileType: text('file_type').notNull().$type<'docx' | 'pptx' | 'potx'>(),
  fields: text('fields').array().notNull(),
  usedFor: text('used_for').notNull().default('report').$type<'report' | 'minutes'>(),
  language: documentLanguage('language').notNull(),
  status: text('status').notNull().default('active').$type<'active' | 'retired'>(),
  /** On one retired, the template that took its place; null when it was removed. */
  replacedBy: uuid('replaced_by'),
  uploadedBy: uuid('uploaded_by').notNull(),
  uploadedAt: ts('uploaded_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

/** A report: its outgoing document (one to one), kind, audience, template and the communication item that scheduled it. */
export const report = pgTable('report', {
  outgoingId: uuid('outgoing_id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: reportKind('kind').notNull(),
  audience: reportAudience('audience').notNull(),
  templateId: uuid('template_id'),
  communicationItemId: uuid('communication_item_id'),
  ...versioned,
});

/** One figure of a report, with where it came from, the value as computed and as edited by hand. */
export const reportFigure = pgTable('report_figure', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  reportId: uuid('report_id').notNull(),
  key: text('key').notNull(),
  label: text('label').notNull(),
  unit: text('unit').notNull(),
  source: jsonb('source').notNull().$type<{ measure: string } & Record<string, unknown>>(),
  computed: jsonb('computed').$type<unknown>(),
  edited: jsonb('edited').$type<unknown>(),
  editedBy: uuid('edited_by'),
  editedAt: ts('edited_at'),
  ...versioned,
});

/**
 * A live link to a report, for the company and the audience it was made for: it shows whatever was approved last. `token_hash` has
 * no select grant for the app role, and neither has the approval its last opening showed, which is for the log.
 */
export const reportLink = pgTable('report_link', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  reportId: uuid('report_id').notNull(),
  tokenHash: char('token_hash', { length: 64 }).notNull(),
  approvalHash: char('approval_hash', { length: 64 }).notNull(),
  expiresAt: ts('expires_at').notNull(),
  revokedAt: ts('revoked_at'),
  revokedBy: uuid('revoked_by'),
  createdBy: uuid('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
  openCount: integer('open_count').notNull().default(0),
  firstOpenedAt: ts('first_opened_at'),
  lastOpenedAt: ts('last_opened_at'),
  audience: reportAudience('audience'),
  toPartyId: uuid('to_party_id'),
  shownApprovalId: uuid('shown_approval_id'),
});

/** The first file made of an approved report in one format and language, given again from then on (decision E184). */
export const reportFile = pgTable('report_file', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  reportId: uuid('report_id').notNull(),
  approvalId: uuid('approval_id').notNull(),
  format: text('format').notNull(),
  language: documentLanguage('language').notNull(),
  templateId: uuid('template_id'),
  forLink: boolean('for_link').notNull().default(false),
  fileKey: text('file_key').notNull(),
  sha256: char('sha256', { length: 64 }).notNull(),
  madeAt: ts('made_at').notNull().defaultNow(),
});

/** What a report said when it was approved, while it is open again: what its live links show meanwhile. */
export const reportReopened = pgTable('report_reopened', {
  reportId: uuid('report_id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  approvalId: uuid('approval_id').notNull(),
  title: text('title').notNull(),
  language: documentLanguage('language').notNull(),
  periodFrom: date('period_from'),
  periodTo: date('period_to'),
  content: jsonb('content').notNull(),
  logoKey: text('logo_key'),
});

/** An approval that somebody may have read, by a file or by a live link: the version after it says that it replaces it. */
export const reportGiven = pgTable('report_given', {
  approvalId: uuid('approval_id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  reportId: uuid('report_id').notNull(),
  firstAt: ts('first_at').notNull().defaultNow(),
});

/** A custom report saved by a manager, run under the access of whoever opens it. */
export const savedReport = pgTable('saved_report', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  ownerId: uuid('owner_id').notNull(),
  name: text('name').notNull(),
  request: text('request'),
  query: jsonb('query').notNull().$type<Record<string, unknown>>(),
  catalogueVersion: smallint('catalogue_version').notNull(),
  actionId: uuid('action_id'),
  ...versioned,
});

/** A comment on the status, a register entry, a decision or a report. Internal, and only added. */
export const comment = pgTable('comment', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  subjectType: text('subject_type').notNull().$type<'status_snapshot' | 'register_entry' | 'decision' | 'report'>(),
  subjectId: uuid('subject_id').notNull(),
  replyToId: uuid('reply_to_id'),
  authorId: uuid('author_id').notNull(),
  body: text('body').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

// ---------------------------------------------------------------------------------------------
// Step 3f-a: new projects and work in sprints (0041 to 0045)
// ---------------------------------------------------------------------------------------------

/** An organisation's project template: a frozen copy of a project's structure, never a fact (0041). */
export const projectTemplate = pgTable('project_template', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  name: text('name').notNull(),
  line: text('line'),
  approach: deliveryApproach('approach').notNull(),
  setup: jsonb('setup').$type<{
    cadence: 'sprints';
    sprintWeeks: 1 | 2 | 3 | 4;
    estimates: 'points' | 'items';
    columns: { name?: string; preset?: BoardPreset; category: 'not_started' | 'in_progress' | 'done'; limit?: number }[];
    definitionOfDone: string[];
  }>(),
  outline: jsonb('outline').notNull().$type<{ name: string; level: number; kind: 'task' | 'epic'; duration: number; sprints?: number }[]>(),
  links: jsonb('links').notNull().$type<{ from: number; to: number; type: 'FS' | 'SS' | 'FF' | 'SF'; lag: number; unit: 'd' | '%' }[]>(),
  madeFrom: uuid('made_from'),
  madeBy: uuid('made_by').notNull(),
  madeAt: ts('made_at').notNull().defaultNow(),
  status: text('status').notNull().default('active').$type<'active' | 'retired'>(),
  retiredBy: uuid('retired_by'),
  retiredAt: ts('retired_at'),
});

/** The board's preset column names, shown in the reader's language until the team renames a column. */
export type BoardPreset = 'to_do' | 'in_progress' | 'in_review' | 'done';

/** How a project's work runs, for a project in Sprints or Mixed (0042). */
export const agileSetup = pgTable('agile_setup', {
  projectId: uuid('project_id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  cadence: text('cadence').notNull().default('sprints').$type<'sprints' | 'flow'>(),
  sprintWeeks: smallint('sprint_weeks').notNull().default(2),
  estimates: text('estimates').notNull().default('points').$type<'points' | 'items'>(),
  clientPart: text('client_part').notNull().default('our_side').$type<'our_side' | 'with_client'>(),
  productOwnerId: uuid('product_owner_id'),
  teamLeadId: uuid('team_lead_id'),
  definitionOfDone: jsonb('definition_of_done').notNull().default(sql`'[]'`).$type<string[]>(),
  ...versioned,
});

/** A column of the board, with its category and soft limit (0042). */
export const boardColumn = pgTable('board_column', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  position: smallint('position').notNull(),
  name: text('name'),
  preset: text('preset').$type<BoardPreset>(),
  category: taskStatus('category').notNull(),
  itemLimit: smallint('item_limit'),
  ...versioned,
});

/** A sprint: its days, goal, state, and what it planned and finished as items and points (0042). */
export const sprint = pgTable('sprint', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  number: smallint('number').notNull(),
  name: text('name'),
  goal: text('goal'),
  startsOn: date('starts_on', { mode: 'string' }).notNull(),
  endsOn: date('ends_on', { mode: 'string' }).notNull(),
  phaseId: uuid('phase_id'),
  state: sprintState('state').notNull().default('planned'),
  startedBy: uuid('started_by'),
  startedAt: ts('started_at'),
  startedOn: date('started_on', { mode: 'string' }),
  plannedItems: integer('planned_items'),
  plannedPoints: numeric('planned_points', { precision: 7, scale: 1 }),
  plannedUnestimated: integer('planned_unestimated'),
  closedBy: uuid('closed_by'),
  closedAt: ts('closed_at'),
  closedOn: date('closed_on', { mode: 'string' }),
  doneItems: integer('done_items'),
  donePoints: numeric('done_points', { precision: 7, scale: 1 }),
  doneUnestimated: integer('done_unestimated'),
  cancelledBy: uuid('cancelled_by'),
  cancelledAt: ts('cancelled_at'),
  cancelReason: text('cancel_reason'),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

/** A release: the milestone it delivers, its planned date and its delivery (0042). */
export const release = pgTable('release', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  number: smallint('number').notNull(),
  name: text('name'),
  milestoneId: uuid('milestone_id'),
  plannedOn: date('planned_on', { mode: 'string' }),
  deliveredOn: date('delivered_on', { mode: 'string' }),
  deliveredBy: uuid('delivered_by'),
  deliveredAt: ts('delivered_at'),
  createdBy: uuid('created_by').notNull(),
  ...versioned,
});

/** A backlog item's state after each change, with the project's day. Append-only; written by a trigger (0042). */
export const itemState = pgTable('item_state', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  taskId: uuid('task_id').notNull(),
  onDay: date('on_day', { mode: 'string' }).notNull(),
  at: ts('at').notNull().defaultNow(),
  cause: text('cause').notNull().default('change').$type<'change' | 'close' | 'cancel' | 'restore' | 'return'>(),
  inBacklog: boolean('in_backlog').notNull(),
  kind: taskKind('kind').notNull(),
  sprintId: uuid('sprint_id'),
  releaseId: uuid('release_id'),
  boardColumnId: uuid('board_column_id'),
  status: taskStatus('status').notNull(),
  estimate: numeric('estimate', { precision: 4, scale: 1 }),
});

/** What the project manager shared with a party: an item, an epic or a release (0042). */
export const backlogShare = pgTable('backlog_share', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  partyId: uuid('party_id').notNull(),
  subject: text('subject').notNull().$type<'item' | 'epic' | 'release'>(),
  taskId: uuid('task_id'),
  releaseId: uuid('release_id'),
  sharedBy: uuid('shared_by').notNull(),
  sharedAt: ts('shared_at').notNull().defaultNow(),
  stoppedBy: uuid('stopped_by'),
  stoppedAt: ts('stopped_at'),
});

/**
 * A conversion of the project from one way of working to another (0060): who, when, how many rows and
 * sprints it changed, each changed row as it stood before, and how the work ran when it stopped running
 * in sprints or in continuous flow. Append-only; read by the managers.
 */
export const approachChange = pgTable('approach_change', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  fromApproach: deliveryApproach('from_approach').notNull(),
  fromCadence: text('from_cadence').$type<'sprints' | 'flow'>(),
  toApproach: deliveryApproach('to_approach').notNull(),
  toCadence: text('to_cadence').$type<'sprints' | 'flow'>(),
  rowsChanged: integer('rows_changed').notNull(),
  sprintsAdded: integer('sprints_added').notNull().default(0),
  sprintsEnded: integer('sprints_ended').notNull().default(0),
  changes: jsonb('changes').notNull().default(sql`'[]'`),
  kept: jsonb('kept'),
  convertedBy: uuid('converted_by').notNull(),
  convertedAt: ts('converted_at').notNull().defaultNow(),
  onDay: date('on_day', { mode: 'string' }).notNull(),
});

/** The product owner's answer on a done item, with its evidence. Append-only (0042). */
export const itemAcceptance = pgTable('item_acceptance', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  taskId: uuid('task_id').notNull(),
  outcome: text('outcome').notNull().$type<'accepted' | 'returned'>(),
  reason: text('reason'),
  productOwnerId: uuid('product_owner_id').notNull(),
  recordedBy: uuid('recorded_by').notNull(),
  evidence: text('evidence').notNull().$type<'in_app' | 'said_in_review' | 'email' | 'letter'>(),
  note: text('note'),
  reviewId: uuid('review_id'),
  onDay: date('on_day', { mode: 'string' }).notNull(),
  at: ts('at').notNull().defaultNow(),
});

/** One stand-up answer per person, sprint and day, or per person and day in continuous flow (no sprint); read by the team only (0044, 0060). */
export const standupAnswer = pgTable('standup_answer', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  sprintId: uuid('sprint_id'),
  personId: uuid('person_id').notNull(),
  onDay: date('on_day', { mode: 'string' }).notNull(),
  todayLine: text('today_line'),
  stuck: jsonb('stuck').notNull().default(sql`'[]'`).$type<{ taskId: string; line: string }[]>(),
  recordedBy: uuid('recorded_by').notNull(),
  asTold: boolean('as_told').notNull(),
  at: ts('at').notNull().defaultNow(),
  ...versioned,
});

/** Which stuck item of a stand-up answer became which issue, once; written by `app.stuck_to_issue` alone (0178). */
export const standupIssue = pgTable(
  'standup_issue',
  {
    answerId: uuid('answer_id').notNull(),
    taskId: uuid('task_id').notNull(),
    orgId: uuid('org_id').notNull(),
    projectId: uuid('project_id').notNull(),
    entryId: uuid('entry_id').notNull(),
    createdBy: uuid('created_by').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.answerId, t.taskId] })],
);

/** A sprint's review: when it was held, who took part, what comes next (0044). */
export const sprintReview = pgTable('sprint_review', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  sprintId: uuid('sprint_id').notNull(),
  heldOn: date('held_on', { mode: 'string' }).notNull(),
  people: uuid('people').array().notNull().default(sql`'{}'`),
  nextLine: text('next_line'),
  recordedBy: uuid('recorded_by').notNull(),
  recordedAt: ts('recorded_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

/** A line of a review's feedback and what it became (0044). */
export const reviewFeedback = pgTable('review_feedback', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  reviewId: uuid('review_id').notNull(),
  line: text('line').notNull(),
  fromPersonId: uuid('from_person_id'),
  became: text('became').notNull().default('noted').$type<'noted' | 'item' | 'request'>(),
  becameTaskId: uuid('became_task_id'),
  becameChangeId: uuid('became_change_id'),
  createdBy: uuid('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

/** A sprint's retrospective (0044), or one of continuous flow, with no sprint and numbered in the project (0060). */
export const retrospective = pgTable('retrospective', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  sprintId: uuid('sprint_id'),
  number: smallint('number'),
  heldOn: date('held_on', { mode: 'string' }).notNull(),
  recordedBy: uuid('recorded_by').notNull(),
  recordedAt: ts('recorded_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

/**
 * A retrospective note (0044). `author_id` has no select grant for the app role: select the other
 * columns by name, and the caller's own notes through app.my_retro_notes.
 */
export const retroNote = pgTable('retro_note', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  retrospectiveId: uuid('retrospective_id').notNull(),
  list: text('list').notNull().$type<'helped' | 'held_back' | 'try'>(),
  body: text('body').notNull(),
  authorId: uuid('author_id').notNull(),
  becameTaskId: uuid('became_task_id'),
  becameEntryId: uuid('became_entry_id'),
  ...versioned,
});

/**
 * A Jira import (0055, step 3f-b): the file, the choices made in the preview, the counts, the rows it
 * made with their keys, versions, Jira sprints and done days, the releases it made, and its undo. The
 * project's managers only.
 */
export const jiraImport = pgTable('jira_import', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  fileKey: text('file_key').notNull(),
  sha256: char('sha256', { length: 64 }).notNull(),
  fileName: text('file_name').notNull(),
  format: text('format').notNull().$type<'csv' | 'xml'>(),
  choices: jsonb('choices').notNull().$type<Record<string, unknown>>(),
  issuesRead: integer('issues_read').notNull(),
  issuesImported: integer('issues_imported').notNull(),
  issuesHere: integer('issues_here').notNull(),
  leftOut: jsonb('left_out').notNull().$type<Record<string, number>>(),
  tasks: jsonb('tasks').notNull().$type<Record<string, { key: string; version: number; people?: string[]; sprints: string[]; doneOn?: string }>>(),
  releases: uuid('releases').array().notNull().default(sql`'{}'`),
  links: uuid('links').array().notNull().default(sql`'{}'`),
  importedBy: uuid('imported_by').notNull(),
  importedAt: ts('imported_at').notNull().defaultNow(),
  undoneBy: uuid('undone_by'),
  undoneAt: ts('undone_at'),
});

// Step 3h-b: the Library and lessons offered (docs/knowledge-and-archive.md sections 14 and 15; migration 0088).

/** The Library: guides, terms, contacts, client questions and template files. Members read and add; guests never. */
export const knowledgeItem = pgTable('knowledge_item', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  kind: text('kind').notNull().$type<KnowledgeKind>(),
  title: text('title').notNull(),
  body: text('body').notNull().default(''),
  fields: jsonb('fields').notNull().$type<Record<string, unknown>>(),
  tags: text('tags').array().notNull().default(sql`'{}'`),
  keeperId: uuid('keeper_id').notNull(),
  reviewOn: date('review_on', { mode: 'string' }),
  lastCheckedOn: date('last_checked_on', { mode: 'string' }),
  /** Who asked its keeper to check it, and when, until they answer (0125). */
  checkAskedBy: uuid('check_asked_by'),
  checkAskedAt: ts('check_asked_at'),
  status: text('status').notNull().default('published').$type<KnowledgeStatus>(),
  createdBy: uuid('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedBy: uuid('updated_by').notNull(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

/** A Library item's link to a project's record, passage or file, shown only to those who read the target. */
export const knowledgeLink = pgTable('knowledge_link', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  itemId: uuid('item_id').notNull(),
  targetType: text('target_type').notNull().$type<KnowledgeTarget>(),
  targetId: uuid('target_id').notNull(),
  targetProjectId: uuid('target_project_id').notNull(),
  createdBy: uuid('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

/** A lesson of another project offered to this one, and the managers' answer. */
export const lessonOffer = pgTable('lesson_offer', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  lessonId: uuid('lesson_id').notNull(),
  score: smallint('score').notNull(),
  why: jsonb('why').notNull().$type<unknown[]>(),
  offeredOn: date('offered_on', { mode: 'string' }).notNull(),
  answer: text('answer').notNull().$type<OfferAnswer>(),
  answeredBy: uuid('answered_by').notNull(),
  answeredAt: ts('answered_at').notNull().defaultNow(),
  riskId: uuid('risk_id'),
});

/**
 * A scenario of What if (Phase 4a, docs/foresight.md section 6): a named set of changes worked
 * out on a copy of the plan, the plan's fingerprint and each task's version then, and, once a manager
 * applied it, what applying wrote so undo can put it back.
 */
export const scenario = pgTable('scenario', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  name: text('name').notNull(),
  changes: jsonb('changes').notNull().$type<unknown[]>(),
  base: text('base').notNull().$type<'plan' | 'pace'>(),
  fingerprint: text('fingerprint').notNull(),
  basis: jsonb('basis').notNull().$type<Record<string, unknown>>(),
  workedOutAt: ts('worked_out_at').notNull().defaultNow(),
  workedOutOn: date('worked_out_on', { mode: 'string' }).notNull(),
  state: text('state').notNull().$type<'draft' | 'applied' | 'undone'>(),
  appliedBy: uuid('applied_by'),
  appliedAt: ts('applied_at'),
  appliedOn: date('applied_on', { mode: 'string' }),
  applied: jsonb('applied').$type<Record<string, unknown>>(),
  undoneBy: uuid('undone_by'),
  undoneAt: ts('undone_at'),
  undoneOn: date('undone_on', { mode: 'string' }),
  madeBy: uuid('made_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

/** The milestone a confirmed delay penalty counts from, named once by a manager (E97). */
export const penaltyAnchor = pgTable('penalty_anchor', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  penaltyId: uuid('penalty_id').notNull(),
  taskId: uuid('task_id').notNull(),
  setBy: uuid('set_by').notNull(),
  setAt: ts('set_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

/**
 * The project conversation (step 3g-a, migration 0112; docs/architecture.md section 3.20). Read through
 * app.reads_channel; every write is a definer function, so the app role holds no insert, update or delete
 * on any of these. A project's channel: the team's, made with its first message.
 */
export const conversationChannel = pgTable('conversation_channel', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  kind: text('kind').notNull().$type<ChannelKind>(),
  partyId: uuid('party_id'),
  whoWrites: text('who_writes').$type<'managers' | 'everyone'>(),
  deputyReads: boolean('deputy_reads').notNull(),
  teamsUrl: text('teams_url'),
  state: text('state').notNull().default('open').$type<'open' | 'closed'>(),
  openedBy: uuid('opened_by'),
  openedAt: ts('opened_at'),
  lastNumber: integer('last_number').notNull().default(0),
  /** Deputy reads messages after this number: moved to the last one when its switch is turned on again (migration 0113). */
  deputyReadsAfter: integer('deputy_reads_after').notNull().default(0),
});

/** A message, a reply to one, or what was said elsewhere and added by hand. Removed, it keeps its place and no words. */
export const message = pgTable('message', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  channelId: uuid('channel_id').notNull(),
  number: integer('number').notNull(),
  replyTo: uuid('reply_to'),
  authorId: uuid('author_id').notNull(),
  authorPersonId: uuid('author_person_id'),
  words: text('words'),
  origin: text('origin').notNull().$type<MessageOrigin>(),
  saidByPersonId: uuid('said_by_person_id'),
  saidWhere: text('said_where').$type<SaidWhere>(),
  saidOn: date('said_on', { mode: 'string' }),
  onDay: date('on_day', { mode: 'string' }).notNull(),
  savedAt: ts('saved_at').notNull().defaultNow(),
  editedAt: ts('edited_at'),
  editedOn: date('edited_on', { mode: 'string' }),
  removedAt: ts('removed_at'),
  removedHow: text('removed_how').$type<RemovedHow>(),
  pinned: boolean('pinned').notNull().default(false),
  announcedUntil: date('announced_until', { mode: 'string' }),
  announcementEnded: boolean('announcement_ended').notNull().default(false),
  /** The messages Deputy is to read this one again beside. The app's role reads no value of it: app.messages_to_read_again tells the managers' own runs. */
  deputyReadsAgain: uuid('deputy_reads_again').array(),
});

/** A person a message names with "@". */
export const messageMention = pgTable('message_mention', {
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  channelId: uuid('channel_id').notNull(),
  messageId: uuid('message_id').notNull(),
  personId: uuid('person_id').notNull(),
});

/** A record a message names with "#", by type and id and never by title, in the order of the marks in its words. */
export const messageRef = pgTable('message_ref', {
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  channelId: uuid('channel_id').notNull(),
  messageId: uuid('message_id').notNull(),
  place: integer('place').notNull(),
  recordType: text('record_type').notNull().$type<MessageRecord>(),
  recordId: uuid('record_id').notNull(),
});

/** A file of a message; until it is sent, its uploader's alone. */
export const messageFile = pgTable('message_file', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  channelId: uuid('channel_id').notNull(),
  messageId: uuid('message_id'),
  place: smallint('place'),
  kind: text('kind').notNull().$type<MessageFileKind>(),
  fileKey: text('file_key').notNull(),
  sha256: text('sha256').notNull(),
  fileName: text('file_name').notNull(),
  fileSize: integer('file_size').notNull(),
  contentType: text('content_type').notNull(),
  thumbnailKey: text('thumbnail_key'),
  uploadedBy: uuid('uploaded_by').notNull(),
  uploadedAt: ts('uploaded_at').notNull().defaultNow(),
  /** The file of the archive this one was kept as (0114): written here alone, since the archive's copy may be read by people who do not read the conversation. */
  keptAs: uuid('kept_as'),
});

/** "Got it", read by the person who pressed it alone. It holds no time, and nothing counts it. */
export const announcementRead = pgTable('announcement_read', {
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  channelId: uuid('channel_id').notNull(),
  messageId: uuid('message_id').notNull(),
  userId: uuid('user_id').notNull(),
});

/** Where a person left off in a channel, read by that person alone. It holds no time. */
export const channelPlace = pgTable('channel_place', {
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  channelId: uuid('channel_id').notNull(),
  userId: uuid('user_id').notNull(),
  lastNumber: integer('last_number').notNull(),
});

/**
 * A record a message was turned into, or one waiting for a manager's decision (step 3g-a, migration 0113;
 * docs/architecture.md section 3.20): proposed by a person, or read by Deputy. Read by the managers, by the
 * person who proposed it, and while it waits by the person whose own commitment Deputy read. Set aside, it
 * holds a digest of each sentence and nothing else, and nobody reads it. Every write is a definer function.
 */
export const messageProposal = pgTable('message_proposal', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  channelId: uuid('channel_id').notNull(),
  kind: text('kind').notNull().$type<RecordKind>(),
  state: text('state').notNull().$type<CardState>(),
  /** Digests, for the database alone to compare: never given in an answer. */
  keys: text('keys').array().notNull(),
  origin: text('origin').$type<CardOrigin>(),
  proposedBy: uuid('proposed_by'),
  proposedOn: date('proposed_on', { mode: 'string' }),
  messages: uuid('messages').array().notNull().default(sql`'{}'`),
  quotes: jsonb('quotes').notNull().default([]).$type<RecordQuote[]>(),
  fields: jsonb('fields').$type<RecordFields>(),
  /** Whether its title is the sentence itself, for a person to shorten. */
  needsTitle: boolean('needs_title').notNull().default(false),
  speakerPersonId: uuid('speaker_person_id'),
  speakerAgreed: boolean('speaker_agreed').notNull().default(false),
  recordType: text('record_type').$type<RecordTable>(),
  recordId: uuid('record_id'),
  recordMade: boolean('record_made').notNull().default(false),
  waitedAs: text('waited_as').$type<RecordKind>(),
  changed: boolean('changed').notNull().default(false),
  pressId: uuid('press_id'),
});

/**
 * The hours somebody works (docs/meetings-and-minutes.md section 5.2): an organisation's, a party's on one project, or a person's own. Read by
 * whom they belong to, and by nobody else. Every write of the tables of meetings is a definer function (migrations 0214 to 0216).
 */
export const workingPattern = pgTable('working_pattern', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id'),
  partyId: uuid('party_id'),
  userId: uuid('user_id'),
  timeZone: text('time_zone').notNull(),
  days: smallint('days').array().notNull(),
  startsAt: time('starts_at').notNull(),
  endsAt: time('ends_at').notNull(),
  /** `usual`, on a person's own: as their party or organisation does, without being told what that is. */
  prayer: text('prayer').notNull().default('off').$type<'off' | 'avoid' | 'usual'>(),
  prayerCity: text('prayer_city'),
  prayerMethod: text('prayer_method'),
  prayerBufferMinutes: smallint('prayer_buffer_minutes'),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

/** A meeting being arranged. Who stood in the way (`stuck`) is read through app.proposal_stuck alone. */
export const meetingProposal = pgTable('meeting_proposal', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  proposedBy: uuid('proposed_by').notNull(),
  purpose: text('purpose').notNull(),
  lengthMinutes: smallint('length_minutes').notNull(),
  earliest: date('earliest', { mode: 'string' }).notNull(),
  latest: date('latest', { mode: 'string' }).notNull(),
  placeKind: text('place_kind').notNull().$type<MeetingWhere>(),
  place: text('place'),
  round: smallint('round').notNull().default(0),
  status: text('status').notNull().default('collecting').$type<ProposalStatus>(),
  agreedOffer: uuid('agreed_offer'),
  finding: boolean('finding').notNull().default(true),
  findFailed: boolean('find_failed').notNull().default(false),
  noMore: boolean('no_more').notNull().default(false),
  stuck: jsonb('stuck').$type<Stuck>(),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  cancelledAt: ts('cancelled_at'),
  cancelledBy: uuid('cancelled_by'),
});

/** Who is asked to it. The address of somebody who isn't on the project, and whether a calendar was read, through app.invitee_addresses alone. */
export const invitee = pgTable('invitee', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  proposalId: uuid('proposal_id').notNull(),
  position: smallint('position').notNull(),
  personId: uuid('person_id'),
  name: text('name'),
  email: text('email'),
  needed: boolean('needed').notNull(),
  proposes: boolean('proposes').notNull().default(false),
  calendarRead: boolean('calendar_read').notNull().default(false),
});

/** A time offered. Why it was is read through app.offer_reasons alone. */
export const slotOffer = pgTable('slot_offer', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  proposalId: uuid('proposal_id').notNull(),
  round: smallint('round').notNull(),
  position: smallint('position').notNull(),
  startsAt: ts('starts_at').notNull(),
  endsAt: ts('ends_at').notNull(),
  reason: jsonb('reason').notNull().$type<OfferReason>(),
});

export const slotAnswer = pgTable('slot_answer', {
  offerId: uuid('offer_id').notNull(),
  inviteeId: uuid('invitee_id').notNull(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  proposalId: uuid('proposal_id').notNull(),
  suits: boolean('suits').notNull(),
  via: text('via').notNull().$type<'app' | 'link' | 'proposing'>(),
  answeredAt: ts('answered_at').notNull().defaultNow(),
});

/** The link of somebody without an account. Its token is kept nowhere. */
export const externalSlotLink = pgTable('external_slot_link', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  proposalId: uuid('proposal_id').notNull(),
  inviteeId: uuid('invitee_id').notNull(),
  tokenHash: char('token_hash', { length: 64 }).notNull(),
  createdBy: uuid('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
  expiresAt: ts('expires_at').notNull(),
  sentAt: ts('sent_at'),
  revokedAt: ts('revoked_at'),
  revokedBy: uuid('revoked_by'),
  answersOn: date('answers_on', { mode: 'string' }),
  answers: smallint('answers').notNull().default(0),
});

/** The press that books, kept before a calendar is asked for anything. Its key is read through app.booking_to_make alone. */
export const booking = pgTable('booking', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  proposalId: uuid('proposal_id').notNull(),
  offerId: uuid('offer_id').notNull(),
  confirmedBy: uuid('confirmed_by').notNull(),
  confirmedAt: ts('confirmed_at').notNull().defaultNow(),
  idempotencyKey: uuid('idempotency_key').notNull(),
  status: text('status').notNull().default('confirmed').$type<'confirmed' | 'created' | 'failed'>(),
  error: text('error'),
});

/** A meeting: booked from a proposal, or written in by hand. The event's name in the organiser's calendar is read through app.events_to_read alone. */
export const meeting = pgTable('meeting', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  purpose: text('purpose').notNull(),
  startsAt: ts('starts_at').notNull(),
  endsAt: ts('ends_at').notNull(),
  placeKind: text('place_kind').notNull().$type<MeetingWhere>(),
  place: text('place'),
  joinUrl: text('join_url'),
  organiserId: uuid('organiser_id').notNull(),
  provider: text('provider').$type<'microsoft' | 'google' | 'stand_in'>(),
  eventId: text('event_id'),
  proposalId: uuid('proposal_id'),
  status: text('status').notNull().default('scheduled').$type<'scheduled' | 'cancelled'>(),
  calendarChange: text('calendar_change').$type<'moved' | 'cancelled'>(),
  askedAt: ts('asked_at'),
  readAt: ts('read_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
});

export const meetingAttendee = pgTable('meeting_attendee', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  projectId: uuid('project_id').notNull(),
  meetingId: uuid('meeting_id').notNull(),
  position: smallint('position').notNull(),
  personId: uuid('person_id'),
  name: text('name'),
  email: text('email'),
  needed: boolean('needed').notNull(),
  organises: boolean('organises').notNull().default(false),
  response: text('response').notNull().default('none').$type<'none' | 'accepted' | 'tentative' | 'declined'>(),
});
