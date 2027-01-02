import type { Matter } from '@almodeer/domain';
import type { LineKind } from '@almodeer/i18n';

/** A matter that is about one record, by that record's own name, and what kind it is, where the reader has more than one. */
export interface RecordOf {
  name: string;
  kind?: LineKind;
  /** As its register numbers it. */
  label?: string | null;
}

export function recordOf(matter: Matter): RecordOf | null {
  switch (matter.kind) {
    case 'decision':
    case 'sponsor':
      return { name: matter.decision.question, kind: matter.kind };
    case 'asked_back':
      return { name: matter.asked.words, kind: 'asked_back' };
    case 'exceptions':
      return { name: matter.pack.words, kind: 'exceptions' };
    case 'request':
      return { name: matter.request.title, kind: 'request' };
    case 'carry':
      return { name: matter.change.title, kind: 'carry' };
    case 'will_miss':
      return { name: matter.tasks[0]!.name, kind: 'will_miss' };
    case 'delivery':
      return { name: matter.delivery.taskName, kind: 'delivery' };
    case 'accepted':
      return { name: matter.milestone.name, kind: 'accepted' };
    case 'entry':
      return { name: matter.entry.title, kind: matter.entry.kind, label: matter.entry.label };
    case 'look_back':
      return { name: matter.decision.question };
    case 'decide':
      return { name: matter.ask.question };
    case 'own':
      return { name: matter.commitment.name };
    case 'asked':
      return { name: matter.taskName };
    default:
      return null;
  }
}
