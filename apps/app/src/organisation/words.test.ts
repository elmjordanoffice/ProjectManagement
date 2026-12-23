import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { membersSentence, templatesSentence } from './words';

describe('the Organisation area’s sentences (docs/delivery-and-agile.md section 4.7)', () => {
  it('say how many members and guests there are, with the plural forms of each language', () => {
    expect(membersSentence('en', en, 8, 3)).toBe('8 members, 3 guests.');
    expect(membersSentence('en', en, 1, 0)).toBe('1 member, 0 guests.');
    expect(membersSentence('ar', ar, 8, 3)).toBe('الأعضاء: 8 أعضاء، والضيوف: 3 ضيوف.');
    expect(membersSentence('ar', ar, 2, 1)).toBe('الأعضاء: عضوان، والضيوف: ضيف واحد.');
  });

  it('count the project templates and the report templates, or say there are none yet', () => {
    expect(templatesSentence('en', en, 1, 2)).toBe('1 project template and 2 report templates.');
    expect(templatesSentence('ar', ar, 1, 2)).toBe('قوالب المشاريع: قالب واحد، وقوالب التقارير: قالبان.');
    expect(templatesSentence('en', en, 0, 0)).toBe('No project templates or report templates yet.');
    expect(templatesSentence('ar', ar, 0, 0)).toBe('لا قوالب مشاريع ولا قوالب تقارير بعد.');
    expect(templatesSentence('ar', ar, 0, 2)).toBe('لا قوالب مشاريع بعد، وقوالب التقارير: قالبان.');
    expect(templatesSentence('en', en, 0, 2)).toBe('No project templates yet, and 2 report templates.');
    expect(templatesSentence('ar', ar, 1, 0)).toBe('قوالب المشاريع: قالب واحد، ولا قوالب تقارير بعد.');
  });
});
