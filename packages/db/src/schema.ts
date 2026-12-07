/**
 * Typed table definitions for queries. The SQL migrations in ../migrations are the source of
 * truth for the database; test/schema.test.ts checks that these definitions match it.
 */
import { sql } from 'drizzle-orm';
import {
  bigint,
  char,
  date,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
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
} from '@almodeer/domain';
import type { BriefItemKey, ClientEmail, KickoffOutline, PlanContent, PlanRef, PlanSummary } from '@almodeer/domain';

export const orgKind = pgEnum('org_kind', ['company', 'personal']);
export const orgRole = pgEnum('org_role', ORG_ROLES);
export const projectRole = pgEnum('project_role', PROJECT_ROLES);
export const stage = pgEnum('stage', STAGES);
export const deliveryApproach = pgEnum('delivery_approach', DELIVERY_APPROACHES);
export const deputyAuthority = pgEnum('deputy_authority', DEPUTY_AUTHORITY);
export const partyKind = pgEnum('party_kind', PARTY_KINDS);
export const documentKind = pgEnum('document_kind', DOCUMENT_KINDS);
export const documentStatus = pgEnum('document_status', ['uploaded', 'parsing', 'parsed', 'refused', 'failed']);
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
  locale: locale('locale').notNull().default('en'),
  appearance: appearance('appearance').notNull().default('system'),
  ...timestamps,
});

export const organisation = pgTable('organisation', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  kind: orgKind('kind').notNull(),
  dataRegion: text('data_region').notNull().default('me-central-1'),
  ...versioned,
});

export const membership = pgTable('membership', {
  id: uuid('id').primaryKey(),
  orgId: uuid('org_id').notNull(),
  userId: uuid('user_id').notNull(),
  role: orgRole('role').notNull(),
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
  subjectType: text('subject_type').notNull().$type<'contract_item' | 'finding' | 'question'>(),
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

export type JobKind = 'parse_document' | 'read_documents' | 'draft_plan' | 'challenge_plan' | 'draft_kickoff' | 'draft_progress' | 'brief_topic';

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
  ...versioned,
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
