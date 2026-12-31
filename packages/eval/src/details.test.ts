/**
 * A new project's name, client and two days as the contract's own words give them (docs/delivery-and-agile.md section 4.2),
 * found by code. One that is wrong may never be noticed, so whatever isn't certain is left empty.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDocument, segment, writtenDates } from '@almodeer/documents';
import { detailsInWords, type DetailDocument } from '@almodeer/domain';
import { fixtureName } from './render';
import { FIXTURES, loadContracts } from './run';

const passage = (text: string, clause: string | null = null, heading: string | null = null): DetailDocument['passages'][number] => ({
  clause,
  heading,
  text,
  days: writtenDates(text).flatMap((d) => (d.on ?? d.either ? [{ on: d.on ?? d.either![0], ...(d.either ? { or: d.either[1] } : {}), sentence: [d.start, d.end] as const, at: d.at }] : [])),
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
        return { title: d.title, kind: d.kind === 'contract' ? 'contract' : 'annex', text: read.text, passages: read.passages.map((p) => passage(p.text, p.clauseRef, p.heading)) };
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

const contract = (...texts: (string | [clause: string, text: string])[]): DetailDocument => ({ title: 'Contract', kind: 'contract', text: texts.map((t) => (typeof t === 'string' ? t : `${t[0]} ${t[1]}`)).join('\n\n'), passages: texts.map((t) => (typeof t === 'string' ? passage(t) : passage(t[1], t[0]))) });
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
    expect(days('This Contract takes effect on 1 March 2027.', 'The discount takes effect on 5 April 2027.')).toEqual(['2027-03-01', null]);
    expect(days('تبدأ مدة العقد من تاريخ 1 مارس 2027.', 'تنتهي مدة العقد في 30 سبتمبر 2027.')).toEqual(['2027-03-01', '2027-09-30']);
  });

  it('are none of a part of it: a phase, a warranty, a training', () => {
    expect(days('The testing phase starts on 1 March 2027.', 'The completion date of phase 1 is 3 May 2027.')).toEqual([null, null]);
    expect(days('The warranty period starts on 1 October 2027.', 'The Contract warranty expires on 30 September 2028.')).toEqual([null, null]);
    expect(days('The Supplier shall complete the training of all staff by 3 May 2027.')).toEqual([null, null]);
    expect(days('Phase 1 start date: 1 March 2027.')).toEqual([null, null]);
    expect(days('The Supplier shall complete the works of phase one by 3 May 2027.')).toEqual([null, null]);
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
    expect(days('This Contract takes effect on 1 March 2027 or on the day of its signature, whichever is later.')).toEqual([null, null]);
    expect(days('The planned start date is 1 March 2027.', 'The words "The Services shall be completed by 30 June 2027" are deleted.')).toEqual([null, null]);
    // The day it says without any condition stands beside those.
    expect(days(finish, 'If the site is handed over late, the works shall be completed by 31 August 2027.')).toEqual([null, '2027-09-30']);
  });
});

/** A contract as its lines stand, taken apart the way the app's reader does. */
const written = (...lines: string[]): DetailDocument => {
  const read = segment(lines.map((text) => ({ text, pageStart: 1, pageEnd: 1 })), 1);
  return { title: 'Contract', kind: 'contract', text: read.text, passages: read.passages.map((p) => passage(p.text, p.clauseRef, p.heading)) };
};
const saidBy = (...lines: string[]) => valuesOf([written(...lines)]);

describe('a side on a line of its own', () => {
  const whose = (...lines: string[]) => saidBy(...lines)[1];

  it('is the client where the line says so, and the other side stands beside it', () => {
    expect(whose('Client: Nahr Logistics Company', 'Contractor: Sarab Works')).toBe('Nahr Logistics Company');
    expect(whose('First Party (the Client): Rawdah Trading Co., Ltd.', 'Second Party (the Contractor): Sarab Works')).toBe('Rawdah Trading Co., Ltd.');
    expect(whose('الطرف الأول: مؤسسة ركن الأثاث (المورّد)', 'الطرف الثاني: جمعية النسيم (العميل)')).toBe('جمعية النسيم');
    expect(whose('BETWEEN', '(1) Sarab Works LLC (the "Contractor"); and', '(2) Nahr Trading Est. (the "Employer").')).toBe('Nahr Trading Est.');
    expect(whose('أُبرم هذا العقد بين كل من:', '١- أمانة الواحة، ويشار إليها بـ«صاحب العمل».', '٢- شركة سراب، ويشار إليها بـ«المقاول».')).toBe('أمانة الواحة');
  });

  it('is nobody where it is only counted, stands alone, is left blank or is somebody else’s', () => {
    expect(whose('First Party: Nahr Logistics Company', 'Second Party: Sarab Works')).toBeNull();
    expect(whose('الطرف الأول: مؤسسة ركن الأثاث', 'الطرف الثاني: جمعية النسيم')).toBeNull();
    expect(whose('Client: Dana Haddad', 'Version: 3')).toBeNull();
    expect(whose('Client: ____________', 'Contractor: ____________')).toBeNull();
    expect(whose('Client representative: Dana Haddad', 'Contractor: Sarab Works')).toBeNull();
    expect(whose('Client: The party that signs the order', 'Contractor: Sarab Works')).toBeNull();
    expect(whose('Client: Nahr Logistics', 'Client: Rimal Health', 'Contractor: Sarab Works')).toBeNull();
    // A list of three names, or a firm with a comma in it: the line doesn't say which.
    expect(whose('Client: Rawdah, Noor & Partners', 'Contractor: Sarab Works')).toBeNull();
    expect(whose('This Agreement is made between Nuha Agency on behalf of Nahr Logistics Company ("the Client") and Sarab Works ("the Supplier").')).toBeNull();
  });
});

describe('what it is called', () => {
  const titled = (...lines: string[]) => saidBy(...lines)[0];

  it('is what its title says it is for, and nothing where that is only a kind of contract', () => {
    expect(titled('Agreement for the Nahr warehouse system')).toBe('Nahr warehouse system');
    expect(titled('Office Fit-Out Works Contract')).toBe('Office Fit-Out Works');
    expect(titled('عقد تطوير بوابة المستفيدين')).toBe('تطوير بوابة المستفيدين');
    for (const kind of ['Professional Services Agreement', 'Master Services Agreement', 'Mutual Non-Disclosure Agreement', 'Service Level Agreement', 'Agreement for the Provision of Services', 'Contract', 'عقد تقديم خدمات استشارية', 'عقد مقاولة', 'اتفاقية مستوى الخدمة'])
      expect([kind, titled(kind)]).toEqual([kind, null]);
  });

  it('is found on the line under the title, where that goes on with it', () => {
    expect(titled('SERVICES AGREEMENT', 'for the Nahr Warehouse System')).toBe('Nahr Warehouse System');
    expect(titled('SERVICES AGREEMENT', 'for the year 2027')).toBeNull();
    expect(titled('SERVICES AGREEMENT', 'for and on behalf of Nahr Logistics')).toBeNull();
    // What the line under it is, isn't said.
    expect(titled('SERVICES AGREEMENT', 'Nahr Warehouse System')).toBeNull();
  });

  it('is written as a name where the title is in capitals, and left empty where a word may be only letters', () => {
    const body = '1.1 The HVAC units and the new terminal are listed in Annex A.';
    expect(titled('CONTRACT FOR THE MAINTENANCE OF WAREHOUSE WORKS')).toBe('Maintenance of Warehouse Works');
    expect(titled('CONTRACT FOR HVAC MAINTENANCE', body)).toBe('HVAC Maintenance');
    expect(titled('CONTRACT FOR THE NEW TERMINAL BUILDING', body)).toBe('New Terminal Building');
    for (const title of ['OFFICE FIT-OUT WORKS CONTRACT', 'CONTRACT FOR HVAC MAINTENANCE', 'CONTRACT FOR SCADA MODERNISATION']) expect([title, titled(title)]).toEqual([title, null]);
  });

  it('ends before the contract’s own day, and is nothing with a number or its parties in it', () => {
    expect(titled('Agreement for Nahr Fleet Tracking dated 6 January 2027')).toBe('Nahr Fleet Tracking');
    expect(titled('Agreement for Nahr Fleet Tracking, as amended')).toBe('Nahr Fleet Tracking');
    expect(titled('Agreement for the Shuttle Service between Riyadh and Jeddah')).toBeNull();
    expect(titled('Contract for Nahr Fleet Tracking No. 12/2027')).toBeNull();
  });
});

describe('a day in figures', () => {
  it('fills in nothing where it can be read two ways, and settles nothing else', () => {
    expect(days('The Services commence on 05/06/2027.', 'The Services end on 04/03/2028.')).toEqual([null, null]);
    expect(days('The Services commence on 1 March 2027.', 'The Services end on 04/03/2028.')).toEqual(['2027-03-01', null]);
    // Read the one way it comes before the start, so whether the start is the whole contract's isn't sure either.
    expect(days('The Services commence on 1 June 2027.', 'The first payment falls due on 05/06/2027.')).toEqual([null, null]);
    expect(days('The Services commence on 05/05/2027.', 'The Services end on 31/03/2028.')).toEqual(['2027-05-05', '2028-03-31']);
  });
});

/**
 * Openings written by somebody who hadn't seen the rules. What stands here is what the rules give; where a name or a day is said and
 * isn't found, it is null on purpose: the person types it, and nothing wrong is filled in.
 */
describe('openings the rules were not written with', () => {
  it.each<[string, Said, string]>([
    [
      'the supplier named first, and a day of effect that isn’t the day of signing',
      ['Supply and Installation of Warehouse Racking', 'Liwan Foods Trading Est.', '2027-05-03', '2027-10-15'],
      'CONTRACT FOR THE SUPPLY AND INSTALLATION OF WAREHOUSE RACKING\n\nThis Contract is signed on 12 April 2027.\n\nBETWEEN\n(1) Hazm Storage Works LLC (the "Contractor"); and\n(2) Liwan Foods Trading Est. (the "Employer").\n\n1. Term\n1.1 This Contract takes effect on 3 May 2027 (the "Effective Date").\n1.2 The Contractor shall complete the Works not later than 15 October 2027.\n1.3 The defects period runs for twelve months from the date of completion.',
    ],
    [
      'a day until which the offer stands, and none of the work',
      [null, 'Tilal Community Bank', null, null],
      "SERVICE ORDER No. 0417\nProject: Branch signage renewal\nPurchaser: Tilal Community Bank\nVendor: Naqsh Signs Co.\n\n1. The Vendor's offer remains valid until 30 June 2027.\n2. The Vendor starts within ten days of the Purchaser's written notice to proceed.\n3. The work lasts sixteen weeks from the start.",
    ],
    [
      'days in figures that can be read two ways',
      ['Records Digitisation Services', 'Marsad Archives Authority', null, null],
      'AGREEMENT\nfor Records Digitisation Services\n\nbetween Marsad Archives Authority ("the Authority") and Waraq Data Services ("the Provider")\n\n2.1 The Services commence on 05/06/2027.\n2.2 The Services end on 04/03/2028.',
    ],
    [
      'two phases, and the whole after them',
      [null, 'Sidra Utilities Company', '2027-09-01', null],
      'PROFESSIONAL SERVICES AGREEMENT\nCustomer Portal Accessibility Review\n\nClient: Sidra Utilities Company\nConsultant: Nuha Digital Consulting\n\n3. Timetable\n3.1 Phase One starts on 1 September 2027 and ends on 30 November 2027.\n3.2 Phase Two starts on 5 December 2027 and ends on 28 February 2028.\n3.3 The Agreement starts on 1 September 2027 and all Services are complete by 28 February 2028.',
    ],
    [
      'the client as the second party, and an end of the insurance alone',
      ['توريد وتركيب أثاث مكتبي', 'جمعية نسيم الخيرية', null, null],
      'عقد توريد وتركيب أثاث مكتبي\n\nأُبرم هذا العقد بين:\nالطرف الأول: مؤسسة ركن الأثاث للتجارة (المورّد)\nالطرف الثاني: جمعية نسيم الخيرية (العميل)\n\nالمادة الثانية: مدة العقد\nيبدأ العمل بهذا العقد في 10 مايو 2027، ومدته أربعة أشهر.\n\nالمادة السابعة: التأمين\nيسري التأمين حتى 31 ديسمبر 2027.',
    ],
    [
      'the client called صاحب العمل, and days in Arabic figures',
      [null, 'أمانة وادي الريحان', null, null],
      'عقد مقاولة\nمشروع ترميم المكتبة المركزية\n\nأُبرم هذا العقد يوم الأحد ٤ أبريل ٢٠٢٧ بين كل من:\n١- أمانة وادي الريحان، ويشار إليها بـ«صاحب العمل».\n٢- شركة بنيان الشرق للمقاولات، ويشار إليها بـ«المقاول».\n\nالمادة (٣): يباشر المقاول الأعمال في ١٨ أبريل ٢٠٢٧، ويسلّمها كاملة في موعد أقصاه ٣٠ ديسمبر ٢٠٢٧.',
    ],
    [
      'an amendment that quotes the old day beside the new one',
      ['Fleet Tracking Services', 'Rabia Transport Authority', null, null],
      'AMENDMENT No. 2\nto the Agreement for Fleet Tracking Services dated 6 January 2027\nbetween Rabia Transport Authority (the "Client") and Masar Telematics LLC (the "Supplier")\n\n1. In clause 3.2, "30 June 2027" is replaced by "30 September 2027" as the date by which the Services are complete.\n2. All other terms stay as they are.',
    ],
    [
      'three parties, one of whom only pays',
      ['Community Clinics Refurbishment Programme', 'Wahat Al Noor Health Directorate', null, null],
      "TRIPARTITE AGREEMENT\nfor the Community Clinics Refurbishment Programme\n\nParties\nFunder: Ghaith Endowment Fund\nClient: Wahat Al Noor Health Directorate\nContractor: Asas Interiors LLC\n\nThe Contractor begins on 1 July 2027. Practical completion is due on 31 March 2028. The Funder's last payment falls due on 30 April 2028.",
    ],
  ])('%s', (_, said, text) => {
    expect(saidBy(...text.split('\n').filter(Boolean))).toEqual(said);
  });
});
