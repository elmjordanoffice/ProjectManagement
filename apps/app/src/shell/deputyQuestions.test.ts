import { describe, expect, it } from 'vitest';
import { frameWords } from '@almodeer/i18n';
import { questionsFor } from './deputyQuestions';

const words = frameWords('en').deputy.questions;
const reads = { documents: true, decisions: true };

describe('the questions Deputy offers', () => {
  it('fit the page that is open, and what is open inside it', () => {
    expect(questionsFor(words, 'risks', reads)).toEqual({ about: 'page', ask: words.risks });
    expect(questionsFor(words, 'documents', reads)).toEqual({ about: 'page', ask: words.contract });
    expect(questionsFor(words, 'runDecisions', reads)).toEqual({ about: 'page', ask: words.decisions });
  });

  it('are about the project where the page holds nothing Deputy answers from', () => {
    expect(questionsFor(words, 'tasks', reads)).toEqual({ about: 'project', ask: [words.contract[0], words.decisions[0]] });
    expect(questionsFor(words, undefined, reads)).toEqual({ about: 'project', ask: [words.contract[0], words.decisions[0]] });
  });

  it('are never about what the person can’t read', () => {
    expect(questionsFor(words, undefined, { documents: false, decisions: true }).ask).toEqual([words.decisions[0]]);
    expect(questionsFor(words, 'stages', { documents: false, decisions: false })).toEqual({ about: 'project', ask: [] });
  });
});
