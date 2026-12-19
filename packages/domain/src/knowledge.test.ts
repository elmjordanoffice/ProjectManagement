import { describe, expect, it } from 'vitest';
import { addYear, checkKnowledge, defaultReviewOn, dueForCheck, editsKnowledge, firstParagraph, KnowledgeInputSchema } from './knowledge';

describe('the Library’s kinds (section 15)', () => {
  it('checks each kind’s body and fields', () => {
    expect(checkKnowledge('guide', 'How we do it.', {})).toEqual({ body: 'How we do it.', fields: {} });
    expect(checkKnowledge('guide', '', {})).toBeNull();
    expect(checkKnowledge('guide', 'x'.repeat(8001), {})).toBeNull();
    expect(checkKnowledge('term', 'The day the app reaches patients.', { english: 'Go-live', arabic: 'الإطلاق' })).not.toBeNull();
    expect(checkKnowledge('term', 'x'.repeat(501), { english: 'Go-live', arabic: 'الإطلاق' })).toBeNull();
    expect(checkKnowledge('term', 'Meaning', { english: 'Go-live' })).toBeNull();
    const contact = { organisation: 'Qamar Health Cluster', roleTitle: 'IT lead', email: 'khalid@qamar-health.example', phone: null, askAbout: 'Hosting and network access requests.' };
    expect(checkKnowledge('contact', '', contact)).not.toBeNull();
    expect(checkKnowledge('contact', 'An opinion', contact)).toBeNull();
    expect(checkKnowledge('contact', '', { ...contact, askAbout: 'x'.repeat(201) })).toBeNull();
    expect(checkKnowledge('contact', '', { ...contact, email: 'not an address' })).toBeNull();
    expect(checkKnowledge('client_question', 'No.', { client: 'Qamar Health Cluster' })).not.toBeNull();
    expect(checkKnowledge('client_question', 'x'.repeat(2001), { client: 'Qamar Health Cluster' })).toBeNull();
    const file = { fileKey: 'org/abc', fileName: 'Handover certificate.docx', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', sizeBytes: 1200, sha256: 'a'.repeat(64) };
    expect(checkKnowledge('template_file', 'A form to fill by hand.', file)).not.toBeNull();
    expect(checkKnowledge('template_file', '', { ...file, sha256: 'xyz' })).toBeNull();
  });

  it('folds and limits tags on the way in', () => {
    const parsed = KnowledgeInputSchema.parse({ kind: 'guide', title: 'T', body: 'B', fields: {}, tags: ['Hosting', 'hosting'], reviewOn: null, links: [] });
    expect(parsed.tags).toEqual(['hosting']);
  });
});

describe('review dates (section 15)', () => {
  it('gives guides, contacts and client questions a year, and terms and template files none', () => {
    expect(defaultReviewOn('guide', '2026-03-01')).toBe('2027-03-01');
    expect(defaultReviewOn('contact', '2028-02-29')).toBe('2029-02-28');
    expect(defaultReviewOn('term', '2026-03-01')).toBeNull();
    expect(defaultReviewOn('template_file', '2026-03-01')).toBeNull();
    expect(addYear('2026-12-31')).toBe('2027-12-31');
  });

  it('reads "Due for a check" once the date has passed, and not for a retired item', () => {
    expect(dueForCheck({ kind: 'guide', reviewOn: '2027-03-01', status: 'published' }, '2027-03-10')).toBe(true);
    expect(dueForCheck({ kind: 'guide', reviewOn: '2027-03-10', status: 'published' }, '2027-03-10')).toBe(false);
    expect(dueForCheck({ kind: 'guide', reviewOn: '2027-03-01', status: 'retired' }, '2027-03-10')).toBe(false);
    expect(dueForCheck({ kind: 'term', reviewOn: null, status: 'published' }, '2027-03-10')).toBe(false);
  });
});

describe('keepers (section 15)', () => {
  it('lets the keeper, owners and admins change an item, and no one else', () => {
    expect(editsKnowledge({ keeperId: 'hana' }, { userId: 'hana', orgRole: 'member' })).toBe(true);
    expect(editsKnowledge({ keeperId: 'hana' }, { userId: 'lina', orgRole: 'member' })).toBe(false);
    expect(editsKnowledge({ keeperId: 'hana' }, { userId: 'maha', orgRole: 'admin' })).toBe(true);
    expect(editsKnowledge({ keeperId: 'hana' }, { userId: 'noura', orgRole: 'portfolio_lead' })).toBe(false);
  });

  it('answers a guide first with its first paragraph', () => {
    expect(firstParagraph('# Start early\n\nSend the form.')).toBe('Start early');
    expect(firstParagraph('Send the form to IT security in week one.\n\nThen wait.')).toBe('Send the form to IT security in week one.');
  });
});
