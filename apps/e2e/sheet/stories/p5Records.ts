import { budgetForecast } from '@almodeer/domain';
import type { BudgetActs, BudgetCost, BudgetLine, BudgetSeen, FinanceFile } from '@/money/budget/contract';
import { TODAY } from './partsRecords';

/** The demo project's budget and costs, as the server gives them, and what else its Budget page can be handed. */

type LineOf = readonly [name: string, planned: number, spent: number, percent: number, more?: Partial<BudgetLine>];
type CostOf = readonly [description: string, line: number, on: string, amount: number, more?: Partial<BudgetCost>];

const minor = (units: number) => String(Math.round(units * 100));

const LINES: readonly LineOf[] = [
  ['Start-up', 120000, 118500, 100, { category: 'Phase', role: 'Project manager', taskName: 'Start-up' }],
  ['Design', 480000, 288000, 53, { category: 'Phase', role: 'Solution architect', taskName: 'Design' }],
  ['Build and integrate', 1350000, 0, 0, { category: 'Phase', role: 'Lead developer', taskName: 'Build and integrate' }],
  ['Hosting (Bayan Hosting)', 420000, 0, 0, { category: 'Supplier' }],
  ['Testing', 540000, 0, 0, { category: 'Phase', role: 'Test lead', taskName: 'Testing' }],
  ['Training and go-live', 330000, 0, 0, { category: 'Phase', taskName: 'Training and go-live' }],
  ['Warranty and handover', 360000, 0, 0, { category: 'Phase', taskName: 'Warranty and handover' }],
];
const COSTS: readonly CostOf[] = [
  ['Design costs for February', 1, '2027-02-28', 192000],
  ['Design costs for January', 1, '2027-01-31', 96000],
  ['Start-up costs for January', 0, '2027-01-31', 118500],
];
const TASKS = [
  ['Start-up', 1],
  ['Kick-off and project set-up', 2],
  ['Design', 1],
  ['Write the solution design document', 2],
  ['UX design and clickable prototype', 2],
  ['Build and integrate', 1],
  ['Testing', 1],
  ['Training and go-live', 1],
  ['Warranty and handover', 1],
] as const;

export function budget({ lines = LINES, costs = COSTS, currency = 'SAR', today = TODAY, ...more }: { lines?: readonly LineOf[]; costs?: readonly CostOf[]; currency?: string; today?: string } & Partial<Pick<BudgetSeen, 'readOnly' | 'finished'>> = {}): BudgetSeen {
  const all = lines.map(([name, planned, spent, percent, own], i): BudgetLine => ({
    id: `line-${i}`,
    name,
    category: null,
    role: null,
    plannedMinor: minor(planned),
    spentMinor: minor(spent),
    taskId: own?.taskName ? `task-${own.taskName}` : null,
    taskName: null,
    version: 1,
    earnedMinor: minor((planned * percent) / 100),
    percent,
    overMinor: minor(Math.max(0, spent - planned)),
    countsRest: !own?.taskName,
    ...own,
  }));
  const sum = (of: 'plannedMinor' | 'spentMinor' | 'earnedMinor') => all.reduce((total, line) => total + BigInt(line[of]), 0n);
  const [plannedMinor, spentMinor, earnedMinor] = [sum('plannedMinor'), sum('spentMinor'), sum('earnedMinor')];
  const costsTo = costs.reduce<string | null>((to, [, , on]) => (!to || on > to ? on : to), null);
  return {
    page: {
      currency,
      digits: 2,
      plannedMinor: String(plannedMinor),
      spentMinor: String(spentMinor),
      earnedMinor: String(earnedMinor),
      overLines: all.filter((line) => line.overMinor !== '0').length,
      lines: all,
      costs: costs.map(([description, line, on, amount, own], i): BudgetCost => ({ id: `cost-${i}`, lineId: `line-${line}`, amountMinor: minor(amount), incurredOn: on, description, reference: null, source: 'import', importId: 'import-0', importName: 'Finance export, February.xlsx', typedBy: null, version: 1, ...own })),
      imports: costs.length ? [{ id: 'import-0', fileName: 'Finance export, February.xlsx', rowsRead: 4, rowsKept: 3, importedBy: 'Layla Haddad', importedOn: '2027-03-02', totalMinor: minor(406500) }] : [],
      tasks: TASKS.map(([name, level]) => ({ id: `task-${name}`, name, level, summary: level === 1 })),
    },
    forecast: budgetForecast({ plannedMinor, spentMinor, earnedMinor, lines: all.length, costs: costs.length, costsTo, digits: 2 }),
    today,
    finished: false,
    readOnly: false,
    ...more,
  };
}

const LONG = 'Migration of the appointments, referrals and results of all seven clinics from the systems they use today';
const LONG_AR = 'نقل بيانات المواعيد والإحالات والنتائج لكل العيادات السبع من أنظمتها الحالية إلى البوابة الجديدة';

/** Twenty lines, two of them long and two over their budget, with halalas, and costs over eight months. */
export const many = budget({
  lines: Array.from({ length: 20 }, (_, i): LineOf => [i === 2 ? LONG : i === 5 ? LONG_AR : `Work package ${i + 1}`, 90000 + i * 7350.25, i < 7 ? 101500.5 - i * 9000 : 0, i < 7 ? 100 - i * 12 : 0]),
  costs: Array.from({ length: 40 }, (_, i): CostOf => [`Invoice ${40 - i}, ${i % 3 ? 'work of the month' : 'licences and the environments they run in'}`, i % 7, `${i < 24 ? '2027' : '2026'}-${String(i < 24 ? 2 - Math.floor(i / 12) : 12 - Math.floor((i - 24) / 3)).padStart(2, '0')}-15`, 10150.05 + i]),
});

export const early = budget({ lines: LINES.map(([name, planned, , , more], i): LineOf => [name, planned, i ? 0 : 38000, i ? 0 : 30, more]), costs: [['Start-up costs for January', 0, '2027-01-31', 38000]] });
export const within = budget({ lines: LINES.map(([name, planned, spent, percent, more], i): LineOf => [name, planned, i === 1 ? 240000 : spent, percent, more]) });
export const over = budget({ lines: LINES.map(([name, planned, spent, percent, more], i): LineOf => [name, planned, i === 1 ? 512000 : spent, i === 1 ? 90 : percent, more]) });

export const FILE: FinanceFile = { ok: true, file: { key: 'key', sha256: 'sha', name: 'Finance export, March.xlsx' }, headings: ['Date', 'Cost line', 'Description', 'Amount', 'Voucher'], mapping: { date: 0, line: 1, description: 2, amount: 3, reference: 4 } };

const nothing = async () => {};
export const ACTS: BudgetActs = {
  did: (_words, back) => () => void back(),
  addLine: nothing,
  saveLine: nothing,
  removeLine: nothing,
  addCost: async () => nothing,
  saveCost: nothing,
  removeCost: async () => nothing,
  readFile: async () => FILE,
  preview: async () => ({
    headings: [...FILE.headings],
    rows: [
      { index: 0, on: '2027-03-04', lineId: 'line-1', lineName: 'Design', description: 'Design costs for early March', amountMinor: minor(64000), reference: null, problem: null },
      { index: 1, on: '2027-03-06', lineId: null, lineName: 'Hosting', description: 'Environments for March', amountMinor: minor(35000), reference: null, problem: null },
      { index: 2, on: null, lineId: null, lineName: 'Design', description: 'Prototype tests', amountMinor: minor(4200), reference: null, problem: 'date' },
    ],
    alreadyImported: { on: '2027-03-02', by: 'Layla Haddad' },
  }),
  applyImport: async () => ({ kept: 2, undo: nothing }),
  undoImport: nothing,
  exportLink: async () => ({ url: '' }),
};
