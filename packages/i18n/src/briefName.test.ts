import { describe, expect, it } from 'vitest';
import { briefName } from './briefName';

/** Each as a contract of the samples names it, and as it stands beside its date. */
describe('what a contract calls a thing, short enough for its line of dates', () => {
  it.each([
    ['M1 Project kick-off', 'Project kick-off'],
    ['M3 Integration with the hospital information system complete', 'Integration complete'],
    ['(D2) Go-live', 'Go-live'],
    ['A.1: Possession of the Premises and mobilisation', 'Possession of the Premises'],
    ['This Services Agreement is made', 'Agreement made'],
    ['This Agreement is made and entered into', 'Agreement made'],
    ['The release for user acceptance testing', 'Release for user acceptance testing'],
    ['Delivery of the beta version of the application and the dashboard', 'Delivery of the beta version'],
    ['The application launched on the application stores', 'Application launched'],
    ['Achieve Practical Completion of the Works', 'Practical Completion'],
    ['The campaign shall launch', 'Campaign launch'],
    ['The floor', 'The floor'],
    ['أُبرم هذا العقد', 'إبرام العقد'],
    ['أُبرمت هذه الاتفاقية', 'إبرام الاتفاقية'],
    ['تسليم النسخة التجريبية من التطبيق ولوحة التحكم', 'تسليم النسخة التجريبية'],
    ['إطلاق التطبيق رسمياً على متاجر التطبيقات', 'إطلاق التطبيق رسمياً'],
    ['بدء مدة التنفيذ', 'بدء مدة التنفيذ'],
  ])('%s', (name, brief) => expect(briefName(name)).toBe(brief));

  it('keeps every thing of a list, and what belongs to one thing together', () => {
    expect(briefName('Flooring, joinery and decoration complete')).toBe('Flooring, joinery and decoration complete');
    expect(briefName('User acceptance testing complete')).toBe('User acceptance testing complete');
    expect(briefName('The Client shall not withhold a payment after')).toBe('Client shall not withhold a payment after');
  });

  it('is none where the words hold another day, whose end isn’t this one’s', () => {
    expect(briefName('Start by 1 August 2027 and shall be completed')).toBe('');
    expect(briefName('Testing and commissioning of all systems: 24 May 2027 to')).toBe('Testing and commissioning');
    expect(briefName('')).toBe('');
  });
});
