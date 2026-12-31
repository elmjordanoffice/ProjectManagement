import { describe, expect, it } from 'vitest';
import { withoutOurName } from './ourName';

type Content = Parameters<typeof withoutOurName>[2];
const pack = (...names: string[]) => ({ project: { name: 'Ward rota app', code: 'WRA' }, milestones: names.map((name) => ({ name })) }) as Content;

describe('a sentence of Deputy’s on a closure pack', () => {
  it('says that something was accepted and when, and not in which app we keep it', () => {
    const en = (text: string) => withoutOurName('en', text, pack('Go-live'));
    expect(en('Go-live was accepted in Almodeer on 3 November 2026.')).toBe('Go-live was accepted on 3 November 2026.');
    expect(en('Both milestones were accepted in Almodeer.')).toBe('Both milestones were accepted.');
    expect(en('All milestones were accepted, the last in Almodeer on 17 February 2027.')).toBe('All milestones were accepted, the last on 17 February 2027.');
    expect(en('Kiosks installed was accepted on 3 June 2027, as recorded in Almodeer.')).toBe('Kiosks installed was accepted on 3 June 2027.');
  });

  it('says it so in Arabic, where the words read as the app that was delivered', () => {
    const ar = (text: string) => withoutOurName('ar', text, pack('التشغيل'));
    expect(ar('قُبل التشغيل في التطبيق في 3 نوفمبر 2026.')).toBe('قُبل التشغيل في 3 نوفمبر 2026.');
    expect(ar('قُبلت كل المعالم في التطبيق.')).toBe('قُبلت كل المعالم.');
    expect(ar('قُبلت جميع المعالم الثلاثة في التطبيق، وآخرها في 29 نوفمبر 2027.')).toBe('قُبلت جميع المعالم الثلاثة، وآخرها في 29 نوفمبر 2027.');
    expect(ar('قُبل معلَم تشغيل تطبيق المناوبات في التطبيق في 4 يناير 2028.')).toBe('قُبل معلَم تشغيل تطبيق المناوبات في 4 يناير 2028.');
    expect(ar('قُبل تركيب الأكشاك في 3 يونيو 2027 وفق ما سُجِّل في التطبيق.')).toBe('قُبل تركيب الأكشاك في 3 يونيو 2027.');
  });

  it('leaves the words where they are the project’s own, or say nothing of what was accepted', () => {
    expect(withoutOurName('ar', 'تظهر النتائج في التطبيق.', pack('التشغيل'))).toBe('تظهر النتائج في التطبيق.');
    expect(withoutOurName('ar', 'قُبل معلَم النتائج في التطبيق في 3 نوفمبر 2026.', pack('النتائج في التطبيق'))).toBe('قُبل معلَم النتائج في التطبيق في 3 نوفمبر 2026.');
    expect(withoutOurName('en', 'Training in Almodeer was accepted on 3 November 2026.', pack('Training in Almodeer'))).toBe('Training in Almodeer was accepted on 3 November 2026.');
  });
});
