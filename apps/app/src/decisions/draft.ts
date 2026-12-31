/** An open question as its panel holds it, and as the server takes it. */
import type { AppRouterInputs } from '@almodeer/server/router';
import type { DecisionPage } from '../money/data';

export interface QuestionDraft {
  question: string;
  context: string;
  decideBy: string | null;
  task: string | null;
  involved: readonly string[];
}

type Of = Pick<DecisionPage['decision'], 'question' | 'context' | 'decideBy' | 'taskId'> & { involved: readonly { id: string }[] };

export const questionDraftOf = (of: Of): QuestionDraft => ({ question: of.question, context: of.context ?? '', decideBy: of.decideBy, task: of.taskId, involved: of.involved.map((p) => p.id) });

export const questionFrom = ({ question, context, decideBy, task, involved }: QuestionDraft): Omit<AppRouterInputs['decisions']['update'], 'id' | 'version'> => ({
  question: question.trim(),
  context: context.trim() || null,
  decideBy,
  taskId: task,
  involved: [...involved],
});

/** A decision as far as it is made, the same on its page and in Today's panel: `never` where it isn't to be looked back on, which is an answer too. */
export interface Deciding {
  chosen: string | null;
  why: string;
  agreed: string[];
  newDue: string | null;
  look: string | null;
  never: boolean;
}
export const UNDECIDED: Deciding = { chosen: null, why: '', agreed: [], newDue: null, look: null, never: false };
/** The most a reason holds. */
export const WHY_MOST = 2000;

/** The sponsor's answer as far as it is given, the same on their Today and on the decision's page. */
export interface AnswerDraft {
  chosen: string | null;
  why: string;
}
export const NO_ANSWER: AnswerDraft = { chosen: null, why: '' };
