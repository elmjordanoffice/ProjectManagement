import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { membersSentence, projectsSentence, templatesSentence } from './words';

describe('the Organisation area’s sentences (docs/delivery-and-agile.md section 4.7)', () => {
  it('say how many members and guests there are, with the plural forms of each language', () => {
    expect(membersSentence('en', en, 8, 3)).toBe('8 members, 3 guests.');
    expect(membersSentence('en', en, 1, 0)).toBe('1 member, 0 guests.');
    expect(membersSentence('ar', ar, 8, 3)).toBe('الأعضاء: 8 أعضاء، والضيوف: 3 ضيوف.');
    expect(membersSentence('ar', ar, 2, 1)).toBe('الأعضاء: عضوان، والضيوف: ضيف واحد.');
  });

  it('count the projects off track and at risk, those there are first, or say that all are on track', () => {
    expect(projectsSentence('en', en, ['at_risk', 'on_track', 'on_track'])).toBe('3 projects: 1 at risk, none off track.');
    expect(projectsSentence('en', en, ['off_track', 'at_risk', 'at_risk'])).toBe('3 projects: 1 off track, 2 at risk.');
    expect(projectsSentence('en', en, ['on_track', 'on_track'])).toBe('2 projects, all on track.');
    // A project with no status yet is not counted as on track.
    expect(projectsSentence('en', en, ['on_track', null])).toBe('2 projects: none off track or at risk.');
    expect(projectsSentence('ar', ar, ['at_risk', 'on_track', 'on_track'])).toBe('المشاريع: 3 مشاريع، منها مشروع واحد معرّض للخطر، ولا مشروع خارج المسار.');
    expect(projectsSentence('ar', ar, ['off_track', 'off_track', 'at_risk', 'at_risk', 'at_risk'])).toBe('المشاريع: 5 مشاريع، منها مشروعان خارج المسار، و 3 مشاريع معرّضة للخطر.');
    expect(projectsSentence('ar', ar, ['on_track', 'on_track', 'on_track'])).toBe('المشاريع: 3 مشاريع، كلها في المسار الصحيح.');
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
