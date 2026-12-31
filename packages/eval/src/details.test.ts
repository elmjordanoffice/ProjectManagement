/**
 * A new project's name, client and two days as the contract's own words give them (docs/delivery-and-agile.md section 4.2),
 * found by code. One that is wrong may never be noticed, so whatever isn't certain is left empty.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDocument, writtenDates } from '@almodeer/documents';
import { detailsInWords, type DetailDocument } from '@almodeer/domain';
import { fixtureName } from './render';
import { FIXTURES, loadContracts } from './run';

const passage = (text: string, clause: string | null = null, heading: string | null = null): DetailDocument['passages'][number] => ({
  clause,
  heading,
  text,
  days: writtenDates(text).flatMap((d) => (d.on ? [{ on: d.on, sentence: [d.start, d.end] as const, at: d.at }] : [])),
});

type Said = [name: string | null, client: string | null, startsOn: string | null, finishesOn: string | null];
const valuesOf = (documents: DetailDocument[], ours = 'Sarab Systems'): Said => {
  const { name, client, startsOn, finishesOn } = detailsInWords(documents, ours);
  return [name?.value ?? null, client?.value ?? null, startsOn?.value ?? null, finishesOn?.value ?? null];
};

/** What the set's contracts say of themselves. A day that is only a rule, of a part of the work, or given twice is none. */
const SAYS: Record<string, Said> = {
  'ar-01-maintenance': ['صيانة وتشغيل أنظمة التكييف والتبريد', 'هيئة تطوير الواحة', '2027-03-01', null],
  'ar-02-training': ['برنامج تدريبي في إدارة المشاريع', 'هيئة الواحة للنقل العام', null, null],
  'ar-03-events': ['تنظيم مؤتمر الواحة السنوي للاستثمار 2027', 'مجلس الواحة للتنمية الاقتصادية', null, null],
  'ar-04-digital': ['تطوير تطبيق جوال لخدمات المستفيدين', 'هيئة الواحة للإسكان', '2027-02-01', '2027-08-31'],
  'ar-05-cleaning': ['خدمات النظافة والإعاشة', 'مستشفى الواحة التخصصي', '2027-03-01', null],
  demo: ['Qamar patient portal', 'Qamar Health Cluster', '2027-01-10', '2027-08-31'],
  'en-01-hosting': ['Managed Hosting', 'Nahr Logistics Company', '2027-04-01', null],
  'en-02-fitout': ['Office Fit-Out Works', 'Sahil Crescent Investments LLC', '2027-02-01', null],
  'en-03-facilities': ['Integrated Facilities Management', 'Rimal Health Cluster', null, null],
  'en-04-marketing': ['Campaign Services', 'Thamra Orchards Trading Company W.L.L.', null, null],
  'en-05-medical-supply': ['Medical Imaging Equipment Supply and Installation', 'Rawdah Medical City, Sohar', null, null],
  'en-06-research': ['Household Survey', 'Diyar Social Development Foundation', null, null],
};

describe.each(await loadContracts())('$id', (contract) => {
  it('gives its details where it says them plainly, and its client is the one a careful reader names', async () => {
    const documents = await Promise.all(
      contract.documents.map(async (d, i): Promise<DetailDocument> => {
        const read = await parseDocument(new Uint8Array(readFileSync(path.join(FIXTURES, fixtureName(contract, i)))));
        if (!read.ok) throw new Error(read.refused);
        return { title: d.title, kind: d.kind === 'contract' ? 'contract' : 'annex', passages: read.passages.map((p) => passage(p.text, p.clauseRef, p.heading)) };
      }),
    );
    const said = valuesOf(documents);
    expect(said).toEqual(SAYS[contract.id]);
    const client = contract.expected.items.flatMap((i) => (i.kind === 'party' && i.fields.side === 'client' ? [i.fields.name] : []));
    expect(client).toContain(said[1]);
    // Each stands in the clause it is quoted from.
    for (const detail of Object.values(detailsInWords(documents))) if (detail) expect(detail.text).toContain(detail.quote);
  });
});

const contract = (...texts: (string | [clause: string, text: string])[]): DetailDocument => ({ title: 'Contract', kind: 'contract', passages: texts.map((t) => (typeof t === 'string' ? passage(t) : passage(t[1], t[0]))) });
const annex = (...texts: string[]): DetailDocument => ({ ...contract(...texts), title: 'Annex', kind: 'annex' });
const client = (...texts: string[]) => valuesOf([contract(...texts)])[1];
const days = (...documents: (string | DetailDocument)[]) => {
  const of = documents.filter((d): d is string => typeof d === 'string');
  return valuesOf([...(of.length ? [contract(...of)] : []), ...documents.filter((d): d is DetailDocument => typeof d !== 'string')]).slice(2);
};

describe('who the work is for', () => {
  const between = (first: string, second: string) => `This Agreement is made on 4 January 2027 between ${first} and ${second}.`;

  it('is the side that the contract calls the client, by whichever name', () => {
    expect(client(between('Nahr Logistics Company ("the Customer")', 'Sarab Systems ("the Supplier")'))).toBe('Nahr Logistics Company');
    expect(client(between('Sarab Systems (hereinafter referred to as "the Contractor")', 'Nahr Logistics Company, a company registered in Riyadh with number 1010 ("the Employer")'))).toBe('Nahr Logistics Company');
    expect(client('أُبرم هذا العقد بين كل من: أمانة الواحة، ويشار إليها بـ "صاحب العمل"، وشركة سراب للأنظمة، ويشار إليها بـ "المقاول".')).toBe('أمانة الواحة');
  });

  it('is whoever pays where the two are only counted, and nobody where that isn’t said, or is said of both', () => {
    const counted = between('Sarab Systems ("First Party")', 'Nahr Logistics Company ("Second Party")');
    expect(client(counted, 'The Second Party shall pay each invoice within 30 days.')).toBe('Nahr Logistics Company');
    expect(client(counted)).toBeNull();
    expect(client(counted, 'The Second Party shall pay each invoice within 30 days.', 'The First Party shall pay the fee of the notary.')).toBeNull();
  });

  it('is the main contractor in a subcontract', () => {
    expect(client(between('Rimal Contracting Company ("the Contractor")', 'Sarab Systems ("the Subcontractor")'))).toBe('Rimal Contracting Company');
  });

  it('is never whoever starts the project, and nobody where both sides are called the same or neither is known', () => {
    expect(client(between('Sarab Systems ("the Client")', 'Nahr Logistics Company ("the Supplier")'))).toBeNull();
    expect(client(between('Nahr Logistics Company ("Nahr")', 'Sarab Systems ("Sarab")'))).toBeNull();
    expect(client('The Client is Nahr Logistics Company.')).toBeNull();
  });
});

describe('its two days', () => {
  const start = 'The Services start on 1 March 2027.';
  const finish = 'The Supplier shall complete the works by 30 September 2027.';

  it('are those on which the whole of the work begins and is done', () => {
    expect(days(start, finish)).toEqual(['2027-03-01', '2027-09-30']);
    expect(days('The Agreement takes effect on 1 March 2027 ("the Start Date").', 'The Completion Date is 30 September 2027.')).toEqual(['2027-03-01', '2027-09-30']);
    expect(days('تبدأ مدة العقد من تاريخ 1 مارس 2027.', 'تنتهي مدة العقد في 30 سبتمبر 2027.')).toEqual(['2027-03-01', '2027-09-30']);
  });

  it('are none of a part of it: a phase, a warranty, a training', () => {
    expect(days('The testing phase starts on 1 March 2027.', 'The completion date of phase 1 is 3 May 2027.')).toEqual([null, null]);
    expect(days('The warranty period starts on 1 October 2027.', 'The Contract warranty expires on 30 September 2028.')).toEqual([null, null]);
    expect(days('The Supplier shall complete the training of all staff by 3 May 2027.')).toEqual([null, null]);
    expect(days('تبدأ فترة الضمان في 1 أكتوبر 2027.')).toEqual([null, null]);
  });

  it('are left empty where the contract gives two, or an annex gives another', () => {
    expect(days(start, 'The Agreement commences on 15 March 2027.', finish)).toEqual([null, '2027-09-30']);
    expect(days(start, finish, annex('The Completion Date is 31 October 2027.'))).toEqual(['2027-03-01', null]);
  });

  it('are left empty where work falls before the one or after the other: the words were of a part', () => {
    expect(days(start, finish, 'The kick-off meeting takes place on 10 February 2027.')).toEqual([null, '2027-09-30']);
    expect(days(start, finish, 'The final training is delivered on 20 October 2027.')).toEqual(['2027-03-01', null]);
    // The day it was signed, and how long its warranty and its bond run, are no part of the work.
    expect(days('This Agreement is made on 4 January 2027 between Nahr Logistics Company ("the Customer") and Sarab Systems ("the Supplier").', start, finish, 'The warranty ends on 30 September 2028.', 'The performance bond stays in force until 31 December 2027.')).toEqual(['2027-03-01', '2027-09-30']);
  });

  it('are none that a condition, a limit or an extension only names', () => {
    expect(days('Should the Customer take up the option, the Contract expires on 31 December 2028.')).toEqual([null, null]);
    expect(days('The Services shall start no earlier than 1 March 2027.')).toEqual([null, null]);
    expect(days('If the site is handed over late, the works shall be completed by 31 December 2027.')).toEqual([null, null]);
    expect(days('The Completion Date may be extended. In that case the extended Completion Date is 31 December 2027.')).toEqual([null, null]);
    expect(days('في حال تأخر تسليم الموقع تنتهي مدة العقد في 31 ديسمبر 2027.')).toEqual([null, null]);
    // The day it says without any condition stands beside those.
    expect(days(finish, 'If the site is handed over late, the works shall be completed by 31 August 2027.')).toEqual([null, '2027-09-30']);
  });
});

describe('what it is called', () => {
  const titled = (heading: string) => valuesOf([{ title: 'Contract', kind: 'contract', passages: [passage(heading, null, heading)] }])[0];

  it('is what its title says it is for, and nothing where that is only a kind of contract', () => {
    expect(titled('Agreement for the Nahr warehouse system')).toBe('Nahr warehouse system');
    expect(titled('Office Fit-Out Works Contract')).toBe('Office Fit-Out Works');
    expect(titled('عقد تطوير بوابة المستفيدين')).toBe('تطوير بوابة المستفيدين');
    for (const kind of ['Professional Services Agreement', 'Master Services Agreement', 'Contract', 'عقد تقديم خدمات استشارية', 'OFFICE FIT-OUT WORKS CONTRACT']) expect([kind, titled(kind)]).toEqual([kind, null]);
  });
});
