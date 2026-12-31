/**
 * A new project as it is filled in (docs/delivery-and-agile.md section 4.2), kept free of components so that it can be
 * checked on its own: what is known, what the contract gave, what stops a step from going on, and what is sent to create it.
 */
import { projectCodeFrom, type ApproachChoice, type ProjectRole } from '@almodeer/domain';
import { parseDay } from '../lib/dates';

/** The roles a person can be added with: anyone but a second project manager, and no vendor, whose party is added on Team afterwards (section 4.5). */
export const PERSON_ROLES = ['co_manager', 'team', 'sponsor', 'client_rep', 'observer'] as const satisfies readonly ProjectRole[];
export type PersonRole = (typeof PERSON_ROLES)[number];

/** One of the organisation's templates, as the page lists it. */
export interface OrgTemplate {
  id: string;
  name: string;
  line: string | null;
  approach: ApproachChoice;
}

export interface PersonRow {
  key: string;
  name: string;
  email: string;
  roleTitle: string;
  role: PersonRole;
}

/** The details the reading of the contract can fill in (section 4.2). */
export const DETAIL_KEYS = ['name', 'client', 'startsOn', 'finishesOn'] as const;
export type DetailKey = (typeof DETAIL_KEYS)[number];
export type DayKey = 'startsOn' | 'finishesOn';

/** Words of the contract: the clause they stand in, whole, and the part of it that is quoted. */
export interface ContractClause {
  clause: string | null;
  quote: string;
  text: string;
  document: string;
}

/** One detail as the reading holds it: its value, and the words it is quoted from. */
export interface ContractDetail extends ContractClause {
  value: string;
  /** The person picked it from what the contract offers, so it is theirs, and stays when the contract is read again. */
  picked?: boolean;
}

export type ContractDetails = Record<DetailKey, ContractDetail | null>;

export interface NewProjectForm {
  /** One of the organisation's templates, by id. */
  template: string | null;
  name: string;
  client: string;
  ourParty: string;
  startsOn: string | null;
  finishesOn: string | null;
  /** What was typed for a day, until the page is done with it: it may be no day yet. */
  typedDays: Partial<Record<DayKey, string>>;
  code: string;
  /** Once the person types a code, the name no longer makes it. */
  codeTyped: boolean;
  /** Null until the person chooses, which can wait: the contract is read first, and Deputy suggests. */
  way: ApproachChoice | null;
  /** Null for the person creating it; otherwise the member an owner or administrator names. */
  managerId: string | null;
  people: PersonRow[];
  clientPart: 'our_side' | 'with_client';
  /** The details the reading filled, with the words they stand on, until the person changes them. */
  fromContract: Partial<Record<DetailKey, ContractDetail>>;
}

export function emptyForm(ourParty: string): NewProjectForm {
  return {
    template: null,
    name: '',
    client: '',
    ourParty,
    startsOn: null,
    finishesOn: null,
    typedDays: {},
    code: '',
    codeTyped: false,
    way: null,
    managerId: null,
    people: [],
    clientPart: 'our_side',
    fromContract: {},
  };
}

/** Whether anything is here that would be missed. */
export function isBegun(form: NewProjectForm, ourParty: string): boolean {
  return JSON.stringify(form) !== JSON.stringify(emptyForm(ourParty));
}

/** The organisation's template the project starts from, if it is one that is still offered. */
export const templateOf = (form: Pick<NewProjectForm, 'template'>, templates: readonly OrgTemplate[]) => templates.find((t) => t.id === form.template) ?? null;

/** How the work will run: as the template does, where there is one, or as the person chose. Null while it waits. */
export const wayOf = (form: Pick<NewProjectForm, 'template' | 'way'>, templates: readonly OrgTemplate[]): ApproachChoice | null => templateOf(form, templates)?.approach ?? form.way;

/** Applies a change. The short code follows the name until one is typed. */
export function update(form: NewProjectForm, patch: Partial<NewProjectForm>, codes: ReadonlySet<string>): NewProjectForm {
  const next = { ...form, ...patch };
  if (!next.codeTyped) next.code = projectCodeFrom(next.name, codes) ?? '';
  return next;
}

const isDay = (key: DetailKey): key is DayKey => key === 'startsOn' || key === 'finishesOn';
const isEmpty = (form: NewProjectForm, key: DetailKey) => (isDay(key) ? form[key] === null && !form.typedDays[key]?.trim() : form[key].trim() === '');

/**
 * The contract's details put in: one the person has typed nothing for takes the contract's value, with the words it stands on;
 * what the person typed stays theirs. Nothing the contract does not say is filled, and what it filled goes again once it no
 * longer says so, as when an annex gives another day.
 */
export function fillFromContract(form: NewProjectForm, details: ContractDetails, codes: ReadonlySet<string>): NewProjectForm {
  const patch: Partial<NewProjectForm> = {};
  const marks: Partial<Record<DetailKey, ContractDetail>> = { ...form.fromContract };
  for (const key of DETAIL_KEYS) {
    const found = details[key];
    const was = marks[key];
    if (was?.picked) continue;
    if (was && was.value !== found?.value) {
      Object.assign(patch, { [key]: isDay(key) ? null : '' });
      delete marks[key];
    } else if (!isEmpty(form, key)) continue;
    if (!found) continue;
    patch[key] = found.value;
    marks[key] = found;
  }
  return Object.keys(patch).length === 0 ? form : update(form, { ...patch, fromContract: marks }, codes);
}

/** What the person writes in a detail: it is theirs from then on, and no longer the contract's. */
export function typed(form: NewProjectForm, key: DetailKey, text: string): Partial<NewProjectForm> {
  const { [key]: _gone, ...fromContract } = form.fromContract;
  return isDay(key) ? { [key]: parseDay(text), typedDays: { ...form.typedDays, [key]: text }, fromContract } : { [key]: text, fromContract };
}

/** What the person picks for a detail from the contract's own words: it stands with its clause, and is theirs. */
export function picked(form: NewProjectForm, key: DetailKey, of: ContractDetail): Partial<NewProjectForm> {
  const fromContract = { ...form.fromContract, [key]: { ...of, picked: true } };
  return isDay(key) ? { [key]: of.value, typedDays: { ...form.typedDays, [key]: undefined }, fromContract } : { [key]: of.value, fromContract };
}

/** Whether the work will run in sprints, so the client can take part in them. */
export const runsInSprints = (way: ApproachChoice | null) => way === 'sprints' || way === 'mixed';

export type AboutProblem = 'nameNeeded' | 'codeNeeded' | 'codeShort' | 'codeTaken' | 'dayUnread' | 'finishBeforeStart';

/** What the details still lack, field by field. */
export function aboutProblems(form: NewProjectForm, codes: ReadonlySet<string>): Partial<Record<'name' | 'code' | DayKey, AboutProblem>> {
  const problems: ReturnType<typeof aboutProblems> = {};
  if (!form.name.trim()) problems.name = 'nameNeeded';
  if (!form.code) problems.code = 'codeNeeded';
  else if (!/^[A-Z]{2,5}$/.test(form.code)) problems.code = 'codeShort';
  else if (codes.has(form.code)) problems.code = 'codeTaken';
  for (const key of ['startsOn', 'finishesOn'] as const) if (form[key] === null && form.typedDays[key]?.trim()) problems[key] = 'dayUnread';
  if (form.startsOn && form.finishesOn && form.finishesOn < form.startsOn) problems.finishesOn = 'finishBeforeStart';
  return problems;
}

/** A person's side: the client's representatives are the client's, and everyone else is ours. */
export const sideOfRole = (role: PersonRole): 'ours' | 'theirs' => (role === 'client_rep' ? 'theirs' : 'ours');

export type PersonProblem = 'personNeedsName' | 'emailInvalid' | 'duplicateEmail' | 'clientNeeded';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** What is wrong with a person of the list: a name, an address that is one and is theirs alone, and a client for its representatives. */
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

/**
 * What is sent to create the project. A way of working is one of the built-in templates too, which brings its sprints, its
 * board and its first line of what done means. People are sent only when the person creating it manages it: someone else named
 * adds their own team. `files`: those that wait for it on the server, by their ids.
 */
export function createInput(form: NewProjectForm, templates: readonly OrgTemplate[], language: 'en' | 'ar', files: readonly string[]) {
  const way = wayOf(form, templates);
  return {
    name: form.name.trim(),
    code: form.code,
    client: form.client.trim() || null,
    ourParty: form.ourParty.trim() || null,
    startsOn: form.startsOn,
    finishesOn: form.finishesOn,
    template: templateOf(form, templates)?.id ?? form.way ?? 'blank',
    approach: way ?? ('later' as const),
    managerId: form.managerId,
    clientPart: runsInSprints(way) ? form.clientPart : ('our_side' as const),
    people: form.managerId === null ? form.people.map((p) => ({ name: p.name.trim(), email: p.email.trim().toLowerCase() || null, roleTitle: p.roleTitle.trim() || null, role: p.role })) : [],
    language,
    files: [...files],
    invite: true,
  };
}
