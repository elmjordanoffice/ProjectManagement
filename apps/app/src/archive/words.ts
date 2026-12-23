/**
 * How an item of the archive is named (docs/knowledge-and-archive.md section 4.1): a plan version by its
 * plan, an outgoing document by its label and title, a file by its own title, a task's file by its name.
 */
import { interpolate, isolate } from '@almodeer/i18n';
import type { Messages } from '@almodeer/i18n';
import type { ArchiveItem } from './data';

type Words = { m: Messages };

export function itemTitle(t: Words, item: Pick<ArchiveItem, 'type' | 'title' | 'subKind' | 'label' | 'fileName'>): string {
  const a = t.m.archive;
  // By the plan's one name, as Charter and plans has it.
  if (item.type === 'plan') return t.m.planKinds[item.subKind as keyof Messages['planKinds']] ?? item.title;
  if (item.type === 'outgoing') {
    const template = a.outgoingLabels[item.subKind as keyof typeof a.outgoingLabels];
    const label = template ? interpolate(template, { n: item.label ?? '' }) : '';
    if (item.subKind === 'report') return item.title;
    return label && item.title && item.title !== label ? `${label}: ${item.title}` : label || item.title;
  }
  if (item.type === 'task_file') return item.fileName ?? item.title;
  return item.title;
}

export function itemKind(t: Words, item: Pick<ArchiveItem, 'type' | 'subKind' | 'taskName'>): string {
  const a = t.m.archive;
  if (item.type === 'file') return a.fileKinds[item.subKind as keyof typeof a.fileKinds] ?? a.kinds.files;
  if (item.type === 'source') return t.m.documentKinds[item.subKind as keyof Messages['documentKinds']] ?? a.kinds.sources;
  if (item.type === 'plan') return a.kinds.plans;
  if (item.type === 'outgoing') return a.kinds.outgoing;
  // The task's name keeps its own direction, so an English name in an Arabic line stays whole.
  return item.taskName ? `${a.kinds.task_files} · ${isolate(item.taskName)}` : a.kinds.task_files;
}

/** Where an item opens: a file's page, the source's reading, the outgoing document or the plan. A task's file opens its task's sheet. */
export function itemHref(item: Pick<ArchiveItem, 'type' | 'id' | 'subKind' | 'linkedId'>): string | null {
  if (item.type === 'file' || item.type === 'source') return `/plan/documents/${item.id}`;
  // A report opens in Report → Reports, its home; a change request on its request's page for the managers, who alone are given the request.
  if (item.type === 'outgoing' && item.subKind === 'report') return `/report/reports/${item.id}`;
  if (item.type === 'outgoing' && item.subKind === 'change_request' && item.linkedId) return `/plan/scope/changes/${item.linkedId}`;
  if (item.type === 'outgoing') return `/plan/documents/outgoing/${item.id}`;
  if (item.type === 'plan') return `/plan/plans/${item.subKind}`;
  return null;
}
