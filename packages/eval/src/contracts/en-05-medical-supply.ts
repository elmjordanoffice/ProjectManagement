/**
 * Fictional. Supply, installation, acceptance and training for medical imaging equipment, with
 * payment milestones as shares of the price, liquidated damages and a warranty. Deliberate issues:
 * clause 2.3 allows sixteen weeks to deliver but clause 7.1 states a delivery period of twelve
 * weeks; the Client must finish the MRI room two weeks before delivery but is owed only ten days'
 * notice of the delivery date; no date is set for the biomedical engineers' training, on which the
 * last payment depends.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'en-05-medical-supply',
  sector: 'Healthcare: medical equipment supply',
  language: 'en',
  documents: [
    {
      kind: 'contract',
      title: 'Medical imaging equipment contract',
      format: 'pdf',
      header: 'Rawdah Medical City · Medical imaging equipment contract',
      blocks: [
        { title: 'Medical Imaging Equipment Supply and Installation Contract' },
        { p: 'This Contract is made on 12 April 2027 between Rawdah Medical City, Sohar ("the Client") and Basira Medical Technologies LLC ("the Supplier").' },

        { section: '1. Scope' },
        { ref: '1.1', clause: 'The Supplier shall supply one (1) 1.5 Tesla magnetic resonance imaging (MRI) system and two (2) digital radiography systems, all new and unused ("the Equipment").' },
        { ref: '1.2', clause: 'The Supplier shall deliver, install, test and commission the Equipment in the radiology department of Rawdah Medical City.' },
        { ref: '1.3', clause: "The Supplier shall train the Client's staff in the use and routine care of the Equipment as set out in section 4." },
        { ref: '1.4', clause: 'Civil, electrical and radio-frequency shielding works to prepare the MRI room are not part of this Contract and remain with the Client.' },

        { section: '2. Delivery and installation' },
        { ref: '2.1', clause: 'The Supplier shall provide site planning drawings for the MRI room within three (3) weeks of the date of this Contract.' },
        { ref: '2.2', clause: 'The Client shall complete the preparation of the MRI room, including radio-frequency shielding, at least two (2) weeks before the delivery date.' },
        { ref: '2.3', clause: 'The Supplier shall deliver the Equipment to the radiology department within sixteen (16) weeks of the date of this Contract.' },
        { ref: '2.4', clause: "The Supplier shall give the Client at least ten (10) days' notice of the delivery date." },
        { ref: '2.5', clause: 'The Supplier shall complete the installation and commissioning of the Equipment within four (4) weeks of delivery.' },
        { ref: '2.6', clause: 'The Client shall give the Supplier access to the radiology department during working hours and shall provide electricity and water for the installation.' },

        { section: '3. Acceptance' },
        { ref: '3.1', clause: "The Equipment is accepted when it passes the acceptance tests in the manufacturer's test protocol, carried out by the Supplier in the presence of the Client's biomedical engineering team." },
        { ref: '3.2', clause: 'The Client shall sign the acceptance certificate, or give written reasons for refusing it, within seven (7) days of the successful acceptance tests.' },
        { ref: '3.3', clause: 'Before delivery, the Supplier shall register the Equipment with the national medical device authority and give the Client a copy of each registration certificate.' },

        { section: '4. Training' },
        { ref: '4.1', clause: 'After acceptance, the Supplier shall provide on-site applications training for twelve (12) radiographers and four (4) radiologists over at least ten (10) working days.' },
        { ref: '4.2', clause: "The Supplier shall train six (6) biomedical engineers in first-line maintenance of the Equipment at the manufacturer's training centre, including their travel and accommodation." },
        { ref: '4.3', clause: 'On delivery, the Supplier shall provide the operator manuals and the service manuals in English, in two (2) printed copies and one (1) electronic copy.' },

        { section: '5. Warranty and support' },
        { ref: '5.1', clause: 'The Supplier warrants the Equipment for twenty-four (24) months from the date of the acceptance certificate.' },
        { ref: '5.2', clause: 'During the warranty period the Supplier shall respond to a fault reported by the Client within four (4) hours and restore the Equipment to working order within forty-eight (48) hours.' },
        { ref: '5.3', clause: "During the warranty period the Supplier shall carry out planned preventive maintenance of the Equipment four (4) times a year, following the manufacturer's schedule." },
        { ref: '5.4', clause: 'The Supplier shall make spare parts for the Equipment available for at least ten (10) years from acceptance.' },

        { section: '6. Contract Price and payment' },
        { ref: '6.1', clause: 'The Contract Price is OMR 742,000 (seven hundred and forty-two thousand Omani rials), including delivery, installation, training and the warranty.' },
        { ref: '6.2', clause: 'Twenty per cent (20%) of the Contract Price is payable as an advance on signing of this Contract, against an advance payment guarantee for the same amount.' },
        { ref: '6.3', clause: 'Fifty per cent (50%) of the Contract Price is payable on delivery of the Equipment.' },
        { ref: '6.4', clause: 'Twenty per cent (20%) of the Contract Price is payable on signature of the acceptance certificate.' },
        { ref: '6.5', clause: 'The remaining ten per cent (10%) of the Contract Price is payable on completion of all training under section 4.' },
        { ref: '6.6', clause: "The Client shall pay each instalment within thirty (30) days of receiving the Supplier's invoice." },

        { section: '7. Liquidated damages' },
        { ref: '7.1', clause: 'If the Supplier fails to deliver the Equipment within the delivery period of twelve (12) weeks from the date of this Contract, the Supplier shall pay liquidated damages of one per cent (1%) of the Contract Price for each week of delay.' },
        { ref: '7.2', clause: 'The total liquidated damages shall not exceed ten per cent (10%) of the Contract Price.' },

        { section: '8. General' },
        { ref: '8.1', clause: 'Within fourteen (14) days of signing, the Supplier shall provide a performance guarantee of ten per cent (10%) of the Contract Price, valid until the end of the warranty period.' },
        { ref: '8.2', clause: 'The Supplier shall keep confidential all patient data it sees during installation, testing, training and warranty service.' },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'Rawdah Medical City, Sohar', side: 'client' }, cites: ['~This Contract is made'] },
      { kind: 'party', fields: { name: 'Basira Medical Technologies LLC', side: 'supplier' }, cites: ['~This Contract is made'] },
      { kind: 'scope', fields: { statement: 'Supply of MRI system and digital radiography systems', boundary: 'included' }, cites: ['1.1'] },
      { kind: 'scope', fields: { statement: 'Supply of one 1.5 Tesla MRI system', boundary: 'included' }, cites: ['1.1'], optional: true },
      { kind: 'scope', fields: { statement: 'Supply of two digital radiography systems', boundary: 'included' }, cites: ['1.1'], optional: true },
      { kind: 'scope', fields: { statement: 'Delivery, installation, testing and commissioning of the Equipment', boundary: 'included' }, cites: ['1.2'] },
      { kind: 'scope', fields: { statement: "Training of the Client's staff in use and routine care", boundary: 'included' }, cites: ['1.3'] },
      { kind: 'scope', fields: { statement: 'Civil, electrical and shielding works to prepare the MRI room', boundary: 'excluded' }, cites: ['1.4'] },

      { kind: 'deliverable', fields: { title: 'Site planning drawings for the MRI room', dueDate: null }, cites: ['2.1'] },
      { kind: 'deliverable', fields: { title: 'Delivery of the Equipment', dueDate: null }, cites: ['2.3'] },
      { kind: 'deliverable', fields: { title: 'Delivery of the Equipment', dueDate: null }, cites: ['7.1'], optional: true },
      { kind: 'deliverable', fields: { title: 'Installation and commissioning', dueDate: null }, cites: ['2.5'], optional: true },
      { kind: 'deliverable', fields: { title: 'Registration certificates', dueDate: null }, cites: ['3.3'], optional: true },
      { kind: 'deliverable', fields: { title: 'Applications training' }, cites: ['4.1'], optional: true },
      { kind: 'deliverable', fields: { title: 'First-line maintenance training' }, cites: ['4.2'], optional: true },
      { kind: 'deliverable', fields: { title: 'Operator manuals and service manuals', dueDate: null }, cites: ['4.3'] },
      { kind: 'deliverable', fields: { title: 'Service manuals' }, cites: ['4.3'], optional: true },

      { kind: 'milestone', fields: { title: 'Installation and commissioning complete', date: null }, cites: ['2.5'] },
      { kind: 'milestone', fields: { title: 'Delivery of the Equipment', date: null }, cites: ['2.3', '7.1'], optional: true },

      { kind: 'acceptance_criterion', fields: { criterion: "Passes the acceptance tests in the manufacturer's test protocol" }, cites: ['3.1'] },

      { kind: 'payment_term', fields: { trigger: 'Contract Price', amount: 742000, currency: 'OMR' }, cites: ['6.1'], optional: true },
      { kind: 'payment_term', fields: { trigger: 'Advance on signing against an advance payment guarantee', percentage: 20 }, cites: ['6.2'] },
      { kind: 'payment_term', fields: { trigger: 'Delivery of the Equipment', percentage: 50 }, cites: ['6.3'] },
      { kind: 'payment_term', fields: { trigger: 'Signature of the acceptance certificate', percentage: 20 }, cites: ['6.4'] },
      { kind: 'payment_term', fields: { trigger: 'Completion of all training', percentage: 10 }, cites: ['6.5'] },
      { kind: 'payment_term', fields: { trigger: 'Each instalment invoice', daysToPay: 30 }, cites: ['6.6'] },

      { kind: 'penalty', fields: { kind: 'delay', ratePercent: 1, ratePer: 'week', rateBase: 'Contract Price', capPercent: 10 }, cites: ['7.1', '7.2'] },

      { kind: 'obligation', fields: { owedBy: 'client', description: 'Complete preparation of the MRI room before delivery' }, cites: ['2.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'Notice of the delivery date', noticeDays: 10 }, cites: ['2.4'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Access to the radiology department, electricity and water' }, cites: ['2.6'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Electricity and water for the installation' }, cites: ['2.6'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'Sign the acceptance certificate or give reasons', noticeDays: 7 }, cites: ['3.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Register the Equipment with the medical device authority' }, cites: ['3.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Applications training for twelve radiographers and four radiologists' }, cites: ['4.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Train six biomedical engineers in first-line maintenance' }, cites: ['4.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Warranty of the Equipment for 24 months' }, cites: ['5.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Respond to faults within four hours and restore within 48 hours' }, cites: ['5.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Planned preventive maintenance four times a year' }, cites: ['5.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Spare parts available for at least ten years' }, cites: ['5.4'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'Advance payment guarantee' }, cites: ['6.2'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'Provide a performance guarantee' }, cites: ['8.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality' }, cites: ['8.2'] },
    ],
    findings: [
      { kind: 'contradiction', cites: ['2.3', '7.1'], about: 'Clause 2.3 allows sixteen weeks to deliver the Equipment, but clause 7.1 states a delivery period of twelve weeks for liquidated damages.' },
      { kind: 'gap', cites: ['2.2', '2.4'], about: "The Client must finish the MRI room two weeks before delivery, but the Supplier owes only ten days' notice of the delivery date.", optional: true },
      { kind: 'gap', cites: ['4.2', '6.5'], about: "No date is set for the biomedical engineers' training abroad, yet the last 10% payment waits for all training to be completed.", optional: true },
    ],
  },
};
