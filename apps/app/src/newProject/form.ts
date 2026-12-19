/**
 * The New project sheet's form (docs/delivery-and-agile.md section 4.2), kept free of components so
 * it can be checked on its own: what each step asks, what is chosen by default, what stops a step
 * from going on, and what is sent to create the project.
 */
import { BUILT_IN_TEMPLATES, projectCodeFrom, TEMPLATE_SETTINGS, type ApproachChoice, type BuiltInTemplate, type DeliveryApproach, type ProjectRole } from '@almodeer/domain';

/** The roles the third step offers: anyone but a second project manager, and no vendor, whose party is added on Team afterwards (section 4.5). */
export const PERSON_ROLES = ['co_manager', 'team', 'sponsor', 'client_rep', 'observer'] as const satisfies readonly ProjectRole[];
export type PersonRole = (typeof PERSON_ROLES)[number];

/** How the work will run, as step 2 offers it: an approach, or "Decide after the contract is read". */
export type ApproachPick = ApproachChoice | 'later';

/** One of the organisation's templates, as the sheet lists it. */
export interface OrgTemplate {
  id: string;
  name: string;
  line: string | null;
  approach: DeliveryApproach;
}

export interface PersonRow {
  key: string;
  name: string;
  email: string;
  roleTitle: string;
  role: PersonRole;
}

export interface FileRow<F> {
  key: string;
  file: F;
  name: string;
  kind: 'contract' | 'annex';
}

/** The details the reading of the contract can fill in step 2 (section 4.2). */
export const DETAIL_KEYS = ['name', 'client', 'startsOn', 'finishesOn'] as const;
export type DetailKey = (typeof DETAIL_KEYS)[number];

/** One detail as the reading holds it: its value, and the clause and words of the contract it is quoted from. */
export interface ContractDetail {
  value: string;
  clause: string | null;
  quote: string;
  document: string;
}

export type ContractDetails = Record<DetailKey, ContractDetail | null>;

export interface NewProjectForm<F = unknown> {
  /** A built-in template's key, or one of the organisation's templates by id. */
  template: string;
  files: FileRow<F>[];
  name: string;
  client: string;
  ourParty: string;
  startsOn: string | null;
  finishesOn: string | null;
  code: string;
  /** Once the person types a code, the name no longer makes it. */
  codeTyped: boolean;
  approach: ApproachPick | null;
  /** Once the person picks how the work will run, the template and the contract no longer pick it. */
  approachPicked: boolean;
  /** Null for the person creating it; otherwise the member an owner or admin names. */
  managerId: string | null;
  people: PersonRow[];
  clientPart: 'our_side' | 'with_client';
  /** The details the reading filled, with their clause and quote, until the person changes them: marked "From the contract". */
  fromContract: Partial<Record<DetailKey, ContractDetail>>;
}

export const isBuiltIn = (template: string): template is BuiltInTemplate => (BUILT_IN_TEMPLATES as readonly string[]).includes(template);

const CHOICE_OF: Record<DeliveryApproach, ApproachChoice> = { predictive: 'step_by_step', agile: 'sprints', hybrid: 'mixed' };

export function emptyForm<F>(ourParty: string): NewProjectForm<F> {
  return {
    template: 'blank',
    files: [],
    name: '',
    client: '',
    ourParty,
    startsOn: null,
    finishesOn: null,
    code: '',
    codeTyped: false,
    approach: null,
    approachPicked: false,
    managerId: null,
    people: [],
    clientPart: 'our_side',
    fromContract: {},
  };
}

/** The organisation's template the form starts from, if it is one. */
export const orgTemplateOf = (form: Pick<NewProjectForm, 'template'>, templates: readonly OrgTemplate[]) => templates.find((t) => t.id === form.template) ?? null;

/**
 * The approaches step 2 offers. "Decide after the contract is read" is offered when a contract was
 * added and Deputy is on, because the suggestion comes from the reading. A project made from one of
 * the organisation's templates runs as the template does, so nothing is offered: the template sets it.
 */
export function offeredApproaches(form: Pick<NewProjectForm, 'template' | 'files'>, deputy: boolean, templates: readonly OrgTemplate[]): ApproachPick[] {
  if (orgTemplateOf(form, templates)) return [];
  const later = deputy && form.files.length > 0;
  return ['step_by_step', 'sprints', 'mixed', 'flow', ...(later ? (['later'] as const) : [])];
}

/**
 * What step 2 chooses by default (section 4.2): "Decide after the contract is read" when a contract
 * was added and Deputy is on; otherwise the template's approach; Blank chooses nothing.
 */
export function defaultApproach(form: Pick<NewProjectForm, 'template' | 'files'>, deputy: boolean, templates: readonly OrgTemplate[]): ApproachPick | null {
  const own = orgTemplateOf(form, templates);
  if (own) return CHOICE_OF[own.approach];
  if (deputy && form.files.length > 0) return 'later';
  if (!isBuiltIn(form.template)) return null;
  const { approach, cadence } = TEMPLATE_SETTINGS[form.template];
  // Continuous flow is agile work with the cadence `flow` (section 5.1).
  return approach ? (cadence === 'flow' ? 'flow' : CHOICE_OF[approach]) : null;
}

/** Applies a change, keeping the defaults in step: the code follows the name until typed, and the approach follows the template and the contract until picked. */
export function update<F>(form: NewProjectForm<F>, patch: Partial<NewProjectForm<F>>, ctx: { deputy: boolean; templates: readonly OrgTemplate[]; codes: ReadonlySet<string> }): NewProjectForm<F> {
  const next = { ...form, ...patch };
  if (!next.codeTyped) next.code = projectCodeFrom(next.name, ctx.codes) ?? '';
  const offered = offeredApproaches(next, ctx.deputy, ctx.templates);
  if (!next.approachPicked || (next.approach !== null && offered.length > 0 && !offered.includes(next.approach))) {
    next.approach = defaultApproach(next, ctx.deputy, ctx.templates);
    next.approachPicked = false;
  }
  return next;
}

/**
 * The reading's details put into step 2 (section 4.2): a field the person has not typed in takes the
 * reading's value, marked "From the contract" with its clause; a field the person typed in keeps what
 * they typed, as the sheet promises. Nothing the reading does not hold is filled.
 */
export function fillFromContract<F>(form: NewProjectForm<F>, details: ContractDetails, ctx: Parameters<typeof update>[2]): NewProjectForm<F> {
  const patch: Partial<NewProjectForm<F>> = {};
  const marks: Partial<Record<DetailKey, ContractDetail>> = { ...form.fromContract };
  for (const key of DETAIL_KEYS) {
    const found = details[key];
    const empty = key === 'startsOn' || key === 'finishesOn' ? form[key] === null : form[key].trim() === '';
    if (!found || !empty) continue;
    patch[key] = found.value;
    marks[key] = found;
  }
  return Object.keys(patch).length === 0 ? form : update(form, { ...patch, fromContract: marks }, ctx);
}

/** A change the person makes to a detail: it becomes theirs, and no longer reads "From the contract". */
export function typedDetail<F>(form: NewProjectForm<F>, key: DetailKey): Pick<NewProjectForm<F>, 'fromContract'> {
  const { [key]: _gone, ...rest } = form.fromContract;
  return { fromContract: rest };
}

/** Whether the work will run in sprints, so step 3 asks whether the client takes part. */
export const runsInSprints = (form: Pick<NewProjectForm, 'approach'>) => form.approach === 'sprints' || form.approach === 'mixed';

export type AboutProblem = 'nameNeeded' | 'codeNeeded' | 'finishBeforeStart' | 'approachNeeded';

/** What stops step 2 from going on, field by field. */
export function aboutProblems(form: NewProjectForm): Partial<Record<'name' | 'code' | 'finishesOn' | 'approach', AboutProblem>> {
  const problems: Partial<Record<'name' | 'code' | 'finishesOn' | 'approach', AboutProblem>> = {};
  if (!form.name.trim()) problems.name = 'nameNeeded';
  if (!/^[A-Z]{2,5}$/.test(form.code)) problems.code = 'codeNeeded';
  if (form.startsOn && form.finishesOn && form.finishesOn < form.startsOn) problems.finishesOn = 'finishBeforeStart';
  if (form.approach === null) problems.approach = 'approachNeeded';
  return problems;
}

export type PersonProblem = 'personNeedsName' | 'emailInvalid' | 'duplicateEmail' | 'clientNeeded';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** What stops step 3, person by person: a name, a valid email when given, one person per email, and a client for its representatives. */
export function peopleProblems(form: NewProjectForm, me: { email: string }): Record<string, PersonProblem> {
  const problems: Record<string, PersonProblem> = {};
  const seen = new Set([me.email.toLowerCase()]);
  for (const p of form.people) {
    const email = p.email.trim().toLowerCase();
    if (!p.name.trim()) problems[p.key] = 'personNeedsName';
    else if (email && !EMAIL.test(email)) problems[p.key] = 'emailInvalid';
    else if (email && seen.has(email)) problems[p.key] = 'duplicateEmail';
    else if (p.role === 'client_rep' && !form.client.trim()) problems[p.key] = 'clientNeeded';
    if (email) seen.add(email);
  }
  return problems;
}

/** What is sent to create the project. People are sent only when the person creating it manages it: someone else named adds their own team. */
export function createInput(form: NewProjectForm, language: 'en' | 'ar') {
  const own = form.managerId === null;
  return {
    name: form.name.trim(),
    code: form.code,
    client: form.client.trim() || null,
    ourParty: form.ourParty.trim() || null,
    startsOn: form.startsOn,
    finishesOn: form.finishesOn,
    template: form.template,
    approach: form.approach ?? 'step_by_step',
    managerId: form.managerId,
    clientPart: runsInSprints(form) ? form.clientPart : ('our_side' as const),
    people: own
      ? form.people.map((p) => ({ name: p.name.trim(), email: p.email.trim().toLowerCase() || null, roleTitle: p.roleTitle.trim() || null, role: p.role }))
      : [],
    language,
  };
}
