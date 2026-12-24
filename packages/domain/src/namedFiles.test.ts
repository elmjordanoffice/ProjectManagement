import { describe, expect, it } from 'vitest';
import { missingFiles } from './namedFiles';

const passage = (text: string, clause: string, language: 'en' | 'ar' = 'en') => ({ id: `p${clause}`, documentId: 'd', clause, text, language });

describe('the files a contract names that nobody holds', () => {
  const contract = [
    passage('"Portal" means the web and mobile patient portal described in Annex A.', '1.1'),
    passage('The Supplier shall integrate through the interfaces listed in Annex A, on the dates of Annex B.', '2.2'),
  ];

  it('says each once, where it is first named, and leaves out what is here', () => {
    expect(missingFiles(contract, ['Services agreement: Qamar patient portal', 'Annex B: delivery schedule'])).toEqual([
      { name: 'Annex A', language: 'en', passageId: 'p1.1', documentId: 'd', clause: '1.1' },
    ]);
    expect(missingFiles(contract, ['annex-a.pdf Annex A', 'Annex B'])).toEqual([]);
  });

  it('takes no word for a paper without its letter or number, and no clause of a paper for another paper', () => {
    expect(missingFiles([passage('The Schedule is kept by the Supplier. Schedule changes need notice.', '3')], [])).toEqual([]);
    expect(missingFiles([passage('See Annex 2.', '4')], []).map((f) => f.name)).toEqual(['Annex 2']);
  });

  it('reads Arabic papers', () => {
    expect(missingFiles([passage('كما هو موضح في الملحق (أ) والملحق الثاني.', '1', 'ar')], ['الملحق أ: وصف النظام']).map((f) => f.name)).toEqual(['الملحق الثاني']);
  });
});
