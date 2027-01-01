import { describe, expect, it } from 'vitest';
import { dayWords } from './dayWords';
import { firstName, nameWords, personName, shortName } from './names';
import { dependencyLetter } from './riskPageWords';

describe('what a person is called', () => {
  it.each([
    ['Salma Rahman', 'Salma'],
    ['Layla', 'Layla'],
    ['  Omar   Saleh ', 'Omar'],
    ['ليلى حداد', 'ليلى'],
    ['شيخة المري', 'شيخة'],
    ['Sheikha Al Marri', 'Sheikha'],
    ['Abdullah Al-Harbi', 'Abdullah'],
    ['عبدالله الحربي', 'عبدالله'],
    // The first half of a name brings the other.
    ['عبد الله الحربي', 'عبد الله'],
    ['عبد العزيز', 'عبد العزيز'],
    ['عبد رب النبي حسن', 'عبد رب النبي'],
    ['أبو بكر السعيد', 'أبو بكر'],
    ['ابو بكر السعيد', 'ابو بكر'],
    ['أبو عبد الله محمد', 'أبو عبد الله'],
    ['أم كلثوم إبراهيم', 'أم كلثوم'],
    ['ابن سينا', 'ابن سينا'],
    ['آل سعود', 'آل سعود'],
    ['السيد محمد علي', 'السيد محمد'],
    ['Abdul Rahman Ali', 'Abdul Rahman'],
    ['abd al-Rahman Ali', 'abd al-Rahman'],
    ['Abd Al Rahman Ali', 'Abd Al Rahman'],
    ['Abd-Al Rahman Ali', 'Abd-Al Rahman'],
    ['Abdul-Rahman Ali', 'Abdul-Rahman'],
    ['Abu Bakr Said', 'Abu Bakr'],
    ['Umm Kulthum', 'Umm Kulthum'],
    ['Al Hassan Omar', 'Al Hassan'],
    // So does what ends one.
    ['صلاح الدين يوسف', 'صلاح الدين'],
    ['نصر الله منصور', 'نصر الله'],
    ['Nour El-Din Hassan', 'Nour El-Din'],
    ['Salah al Din Yousef', 'Salah al Din'],
    // A family's name that only begins like it does not.
    ['Sami Al Harbi', 'Sami'],
    ['محمد بن سلمان', 'محمد'],
    // A title is passed over, with its stop or without.
    ['د. سارة النعيمي', 'سارة'],
    ['د.سارة النعيمي', 'سارة'],
    ['أ. د. سارة النعيمي', 'سارة'],
    ['أ.د. سارة النعيمي', 'سارة'],
    ['م سامي عودة', 'سامي'],
    ['الدكتورة منى علي', 'منى'],
    ['مهندس سامي عودة', 'سامي'],
    ['الأستاذ أحمد', 'أحمد'],
    ['الشيخ عبد الرحمن العلي', 'عبد الرحمن'],
    ['Dr. Sara Naimi', 'Sara'],
    ['Dr Sara Naimi', 'Sara'],
    ['Dr.Sara Naimi', 'Sara'],
    ['Prof. Dr. Sara Naimi', 'Sara'],
    ['Eng. Abdul Rahman Ali', 'Abdul Rahman'],
    ['Mrs Huda Aziz', 'Huda'],
    ['Sheikh Khalid Mansour', 'Khalid'],
    ['Drew Barry', 'Drew'],
    ['مها سالم', 'مها'],
    // Nothing else is left to say.
    ['Dr.', 'Dr.'],
    ['د.', 'د.'],
    ['عبد', 'عبد'],
    ['Abdul', 'Abdul'],
    ['Eng. Abdul', 'Abdul'],
    ['', ''],
  ])('%s: %s', (name, called) => {
    expect(firstName(name)).toBe(called);
  });

  it('is short with the family’s letter, not its article', () => {
    expect(['Layla Haddad', 'عبد الله الحربي', 'Dr. Sara Naimi', 'Hana', 'عبد الله'].map(shortName)).toEqual(['Layla H.', 'عبد الله ح.', 'Sara N.', 'Hana', 'عبد الله']);
  });

  it('is greeted and written to by the whole of it', () => {
    expect(dayWords('ar', '2027-03-10').greet(9, 'عبد الله الحربي')).toBe('صباح الخير، عبد الله');
    const to = (name: string) => dependencyLetter('ar', '2027-03-10', name, { title: 'البيئة جاهزة', neededBy: null, task: null }).body.split('\n')[0]!.replaceAll('\u00A0', ' ');
    expect(['أبو بكر السعيد', 'د. سارة النعيمي'].map(to)).toEqual(['مرحبًا أبو بكر،', 'مرحبًا سارة،']);
  });

  it('stays on one line in an Arabic sentence, unless it is too long for a card of the board', () => {
    const bare = (name: string) => personName('ar', name).replace(/[\u2068\u2069]/g, '');
    expect(bare('Rami Aoun')).toBe('Rami\u00a0Aoun');
    expect(bare('Mohammed Abdulrahman Al-Ghamdi')).toBe('Mohammed Abdulrahman Al-Ghamdi');
    expect(personName('en', 'Rami Aoun')).toBe('Rami Aoun');
  });

  it('leaves the title out of a name’s words', () => {
    expect(nameWords('د. سارة النعيمي')).toEqual(['سارة', 'النعيمي']);
  });
});
