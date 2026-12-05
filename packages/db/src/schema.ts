/**
 * Typed table definitions for queries. The SQL migrations in ../migrations are the source of
 * truth for the database; test/schema.test.ts checks that these definitions match it.
 */
import { sql } from 'drizzle-orm';
import {
  char,
  date,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  DELIVERY_APPROACHES,
  DEPUTY_AUTHORITY,
  DOCUMENT_KINDS,
  ORG_ROLES,
  PARTY_KINDS,
  PROJECT_ROLES,
  STAGES,
} from '@almodeer/domain';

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

