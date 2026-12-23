/**
 * Fictional. Integrated facilities management (cleaning, maintenance, security) for a hospital
 * campus, with KPIs, service credits and a mobilisation period. Deliberate issues: the mobilisation
 * fee is payable on completion of mobilisation, but nothing says who confirms or signs off that
 * mobilisation is complete; "urgent" maintenance requests (KPI 2) are not defined.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'en-03-facilities',
  sector: 'Facilities management: hospital campus',
  language: 'en',
  documents: [
    {
      kind: 'contract',
      title: 'Integrated facilities management agreement',
      format: 'pdf',
      header: 'Rimal Health Cluster · Integrated facilities management agreement',
      blocks: [
        { title: 'Integrated Facilities Management Agreement' },
        { p: 'This Agreement is made on 15 February 2027 between Rimal Health Cluster ("the Client") and Mursa Integrated Facility Services Company ("the Service Provider") for services at the Rimal Medical City campus in Buraidah ("the Campus").' },

        { section: '1. Scope of services' },
        { ref: '1.1', clause: 'The Service Provider shall provide cleaning services for all clinical and non-clinical areas of the Campus, including operating theatres, wards, outpatient clinics and public areas.' },
        { ref: '1.2', clause: 'The Service Provider shall provide planned preventive maintenance and reactive maintenance of the building fabric and of the mechanical, electrical and plumbing systems of the Campus.' },
        { ref: '1.3', clause: 'The Service Provider shall provide security guarding twenty-four (24) hours a day, seven (7) days a week, including access control at all entrances and a staffed security control room.' },
        { ref: '1.4', clause: 'Maintenance of medical equipment, including imaging and laboratory equipment, is excluded from the Services and remains with the equipment suppliers.' },
        { ref: '1.5', clause: "The collection of clinical waste within the Campus is included in the Services. The transport and disposal of clinical waste off the Campus are excluded and remain with the Client's licensed waste contractor." },

        { section: '2. Mobilisation and term' },
        { ref: '2.1', clause: 'The mobilisation period starts on 1 March 2027.' },
        { ref: '2.2', clause: 'The Service Provider shall complete mobilisation by 30 April 2027.' },
        { ref: '2.3', clause: 'The Services start in full on 1 May 2027 ("the Service Commencement Date") and continue for three (3) years.' },
        { ref: '2.4', clause: 'Within ten (10) days of the date of this Agreement, the Service Provider shall deliver a mobilisation plan covering recruitment, training, equipment, the help desk and the transfer of services from the outgoing contractors.' },
        { ref: '2.5', clause: 'From the start of mobilisation, the Client shall give the Service Provider access to the Campus and copies of the asset register and maintenance records held by the outgoing contractors.' },

        { section: '3. Staff and resources' },
        { ref: '3.1', clause: 'The Service Provider shall employ on the Campus not fewer than one hundred and eighty (180) cleaning staff, forty (40) maintenance technicians and sixty (60) security guards.' },
        { ref: '3.2', clause: "The Service Provider shall appoint a full-time Contract Manager based on the Campus. The appointment and any replacement require the Client's approval." },
        { ref: '3.3', clause: "All staff working in clinical areas shall complete the Client's infection control training before starting work." },
        { ref: '3.4', clause: 'The Service Provider shall supply all cleaning materials, equipment and consumables needed for the Services, including hand soap, paper towels and waste bags.' },

        { section: '4. Performance and reporting' },
        { ref: '4.1', clause: 'Performance shall be measured each month against the four key performance indicators (KPIs) in clauses 4.2 to 4.5.' },
        { ref: '4.2', clause: 'KPI 1 (Cleaning): an average score of at least ninety per cent (90%) in the monthly joint cleaning audits.' },
        { ref: '4.3', clause: 'KPI 2 (Reactive maintenance): urgent maintenance requests attended within one (1) hour and resolved within four (4) hours in at least ninety-five per cent (95%) of cases.' },
        { ref: '4.4', clause: 'KPI 3 (Planned maintenance): at least ninety-five per cent (95%) of planned preventive maintenance tasks completed in the month in which they are scheduled.' },
        { ref: '4.5', clause: 'KPI 4 (Security): at least ninety-eight per cent (98%) of scheduled security patrols completed and recorded.' },
        { ref: '4.6', clause: "For each KPI not met in a month, a service credit of two per cent (2%) of that month's Monthly Service Fee shall be deducted from the Service Provider's invoice." },
        { ref: '4.7', clause: 'Service credits in any month shall not exceed fifteen per cent (15%) of the Monthly Service Fee for that month.' },
        { ref: '4.8', clause: 'Within five (5) working days after the end of each month, the Service Provider shall submit a monthly performance report showing the results against each KPI, the service credits due, staffing levels and any incidents.' },
        { ref: '4.9', clause: 'The Client and the Service Provider shall hold a performance review meeting each month to discuss the monthly performance report.' },
        { ref: '4.10', clause: "The Service Provider shall report any security incident, fire or injury on the Campus to the Client's duty manager within one (1) hour, and confirm it in writing within twenty-four (24) hours." },

        { section: '5. Fees and payment' },
        { ref: '5.1', clause: 'The Monthly Service Fee is SAR 2,350,000 (two million three hundred and fifty thousand Saudi riyals), exclusive of value added tax, invoiced monthly in arrears from the Service Commencement Date.' },
        { ref: '5.2', clause: 'A one-time mobilisation fee of SAR 1,200,000 (one million two hundred thousand Saudi riyals) is payable on completion of mobilisation.' },
        { ref: '5.3', clause: 'The Client shall pay each correct invoice within forty-five (45) days of receiving it.' },

        { section: '6. Client responsibilities' },
        { ref: '6.1', clause: 'The Client shall provide the Service Provider, free of charge, with office space, staff changing rooms and storage on the Campus.' },
        { ref: '6.2', clause: 'The Client shall notify the Service Provider of any change to clinical areas or opening hours at least thirty (30) days in advance.' },

        { section: '7. Confidentiality and termination' },
        { ref: '7.1', clause: "The Service Provider and its staff shall keep confidential all patient information and any other information they see on the Campus, and shall comply with the Client's data protection policy." },
        { ref: '7.2', clause: "The Client may terminate this Agreement for convenience by giving one hundred and twenty (120) days' written notice to the Service Provider." },
        { ref: '7.3', clause: 'When this Agreement ends, the Service Provider shall cooperate with any incoming contractor during a handover period of thirty (30) days.' },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'Rimal Health Cluster', side: 'client' }, cites: ['~This Agreement is made'] },
      { kind: 'party', fields: { name: 'Mursa Integrated Facility Services Company', side: 'supplier' }, cites: ['~This Agreement is made'] },
      { kind: 'scope', fields: { statement: 'Cleaning of all clinical and non-clinical areas of the Campus', boundary: 'included' }, cites: ['1.1'] },
      { kind: 'scope', fields: { statement: 'Planned preventive and reactive maintenance of the building fabric and systems', boundary: 'included' }, cites: ['1.2'] },
      { kind: 'scope', fields: { statement: 'Security guarding, access control and a staffed security control room', boundary: 'included' }, cites: ['1.3'] },
      { kind: 'scope', fields: { statement: 'Maintenance of medical equipment', boundary: 'excluded' }, cites: ['1.4'] },
      { kind: 'scope', fields: { statement: 'Collection of clinical waste within the Campus', boundary: 'included' }, cites: ['1.5'] },
      { kind: 'scope', fields: { statement: 'Transport and disposal of clinical waste off the Campus', boundary: 'excluded' }, cites: ['1.5'] },
      { kind: 'scope', fields: { statement: 'Supply of cleaning materials, equipment and consumables', boundary: 'included' }, cites: ['3.4'], optional: true },

      { kind: 'milestone', fields: { title: 'Mobilisation period starts', date: '2027-03-01' }, cites: ['2.1'] },
      { kind: 'milestone', fields: { title: 'Mobilisation complete', date: '2027-04-30' }, cites: ['2.2'] },
      { kind: 'milestone', fields: { title: 'Service Commencement Date', date: '2027-05-01' }, cites: ['2.3'] },

      { kind: 'deliverable', fields: { title: 'Mobilisation plan', dueDate: null }, cites: ['2.4'] },
      { kind: 'deliverable', fields: { title: 'Monthly performance report' }, cites: ['4.8'], optional: true },

      { kind: 'acceptance_criterion', fields: { criterion: 'Average cleaning audit score of at least 90%' }, cites: ['4.2'], optional: true },
      { kind: 'acceptance_criterion', fields: { criterion: 'Urgent maintenance requests attended within one hour' }, cites: ['4.3'], optional: true },
      { kind: 'acceptance_criterion', fields: { criterion: 'Planned preventive maintenance tasks completed in the month scheduled' }, cites: ['4.4'], optional: true },
      { kind: 'acceptance_criterion', fields: { criterion: 'Scheduled security patrols completed and recorded' }, cites: ['4.5'], optional: true },

      { kind: 'payment_term', fields: { trigger: 'Monthly Service Fee, invoiced monthly in arrears', amount: 2350000, currency: 'SAR' }, cites: ['5.1'] },
      { kind: 'payment_term', fields: { trigger: 'Completion of mobilisation', amount: 1200000, currency: 'SAR' }, cites: ['5.2'] },
      { kind: 'payment_term', fields: { trigger: 'Each correct invoice', daysToPay: 45 }, cites: ['5.3'] },

      { kind: 'penalty', fields: { kind: 'performance', ratePercent: 2, rateBase: "that month's Monthly Service Fee", capPercent: 15 }, cites: ['4.6', '4.7'] },

      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Give access to the Campus' }, cites: ['2.5'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Copies of the asset register and maintenance records' }, cites: ['2.5'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Employ cleaning staff, maintenance technicians and security guards' }, cites: ['3.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Appoint a full-time Contract Manager based on the Campus' }, cites: ['3.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Staff in clinical areas complete infection control training' }, cites: ['3.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'Supply cleaning materials, equipment and consumables' }, cites: ['3.4'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Urgent maintenance requests attended within one hour' }, cites: ['4.3'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Planned preventive maintenance tasks completed in the month scheduled' }, cites: ['4.4'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Scheduled security patrols completed and recorded' }, cites: ['4.5'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', recurrence: 'monthly' }, cites: ['4.8'] },
      { kind: 'obligation', fields: { owedBy: 'both', description: 'Hold a performance review meeting each month' }, cites: ['4.9'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'Report any security incident, fire or injury', noticeDays: null }, cites: ['4.10'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Office space, staff changing rooms and storage' }, cites: ['6.1'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'notice', description: 'Notify changes to clinical areas or opening hours', noticeDays: 30 }, cites: ['6.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality', description: 'Keep patient information confidential' }, cites: ['7.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: "Comply with the Client's data protection policy" }, cites: ['7.1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'notice', noticeDays: 120 }, cites: ['7.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Cooperate with any incoming contractor during handover' }, cites: ['7.3'] },
    ],
    findings: [
      { kind: 'gap', cites: ['2.2', '5.2'], about: 'The mobilisation fee is payable on completion of mobilisation, but nothing says how completion is checked or who signs it off.' },
      { kind: 'ambiguity', cites: ['4.3'], about: '"Urgent" maintenance requests are not defined, so which requests count towards KPI 2 and its service credits is open.', optional: true },
    ],
  },
};
