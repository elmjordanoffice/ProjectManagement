import { describe, expect, it } from 'vitest';
import { layoutBenefitLinks } from './benefitLinks';
import { dateWindow, layoutDateDots, layoutLanes } from './dateDots';
import { layoutPartsBars } from './partsBars';
import { layoutStakeholderMap, quarterOf } from './stakeholderMap';
import { layoutStepTracks } from './stepTracks';
import { benefitLinksSvg, dateDotsSvg, lanesSvg, partsBarsSvg, riskMapSvg, stakeholderMapSvg, stepTracksSvg } from './svg';

describe('bars in parts', () => {
  const bars = [
    { key: 'risk', parts: [{ key: 'late', count: 1, role: 'red' as const }, { key: 'attention', count: 2, role: 'amber' as const }, { key: 'rest', count: 2, role: 'ink' as const }] },
    { key: 'issue', parts: [{ key: 'rest', count: 1, role: 'ink' as const }] },
    { key: 'dependency', parts: [] },
  ];

  it('puts every bar on one scale, the fullest across the width, with 2 px between parts', () => {
    const layout = layoutPartsBars({ bars, width: 300, thickness: 12, label: 16 });
    const [risk, issue, dependency] = layout.bars;
    expect(risk!.outline.width).toBe(300);
    expect(issue!.outline.width).toBe(60);
    expect(dependency!.total).toBe(0);
    expect(dependency!.parts).toEqual([]);
    const [a, b] = risk!.parts;
    expect(b!.x - (a!.x + a!.width)).toBeCloseTo(2);
    expect(risk!.parts.reduce((n, p) => n + p.width, 0) + 4).toBeCloseTo(300);
  });

  it('runs from the reading start: right to left, the first part is on the right', () => {
    const ltr = layoutPartsBars({ bars, width: 300, thickness: 12, label: 16 });
    const rtl = layoutPartsBars({ bars, width: 300, thickness: 12, label: 16, dir: 'rtl' });
    expect(ltr.bars[0]!.parts[0]!.x).toBe(0);
    expect(rtl.bars[0]!.parts[0]!.x + rtl.bars[0]!.parts[0]!.width).toBeCloseTo(300);
    expect(rtl.bars[1]!.outline.x).toBe(240);
  });

  it('keeps a part of one visible beside a long one', () => {
    const layout = layoutPartsBars({ bars: [{ key: 'x', parts: [{ key: 'a', count: 1, role: 'red' }, { key: 'b', count: 999, role: 'ink' }] }], width: 300, thickness: 12, label: 16, min: 6 });
    expect(layout.bars[0]!.parts[0]!.width).toBe(6);
  });
});

describe('dates as dots', () => {
  it('places dots by date in the reading direction, stacks those that touch, and marks today', () => {
    const marks = [
      { id: 'a', on: '2027-01-10', filled: true, late: false },
      { id: 'b', on: '2027-03-01', filled: false, late: true },
      { id: 'c', on: '2027-03-01', filled: false, late: true },
    ];
    const ltr = layoutDateDots({ marks, from: '2027-01-01', to: '2027-04-01', today: '2027-03-10', width: 300, label: 16 });
    const [a, b, c] = ltr.dots;
    expect(a!.cx).toBeLessThan(b!.cx);
    expect(b!.cx).toBe(c!.cx);
    expect(c!.cy).toBeLessThan(b!.cy);
    expect(ltr.today).toBeGreaterThan(b!.cx);
    expect(ltr.ticks).toHaveLength(4);
    const rtl = layoutDateDots({ marks, from: '2027-01-01', to: '2027-04-01', today: '2027-03-10', width: 300, label: 16, dir: 'rtl' });
    expect(rtl.dots[0]!.cx).toBeGreaterThan(rtl.dots[1]!.cx);
    expect(rtl.dots[0]!.cx).toBeCloseTo(300 - a!.cx);
  });

  it('leaves today out when it falls outside the window, and widens a window to whole months', () => {
    expect(layoutDateDots({ marks: [], from: '2027-05-01', to: '2027-06-01', today: '2027-03-10', width: 300, label: 16 }).today).toBeNull();
    expect(dateWindow(['2027-01-10', '2027-06-07'], '2027-03-10')).toEqual({ from: '2027-01-01', to: '2027-07-01' });
    expect(dateWindow([], '2027-03-10')).toEqual({ from: '2027-03-01', to: '2027-04-01' });
  });

  it('draws lanes for the next eight weeks, leaving out dates beyond them', () => {
    const lanes = layoutLanes({
      lanes: [
        { key: 'client', marks: [{ id: 'r1', on: '2027-03-11' }, { id: 'r2', on: '2027-06-01' }] },
        { key: 'steering', marks: [{ id: 's1', on: '2027-03-31' }] },
      ],
      today: '2027-03-10',
      width: 600,
      row: 36,
      nameWidth: 120,
    });
    expect(lanes.lanes[0]!.marks.map((m) => m.id)).toEqual(['r1']);
    expect(lanes.lanes[1]!.y).toBe(36);
    expect(lanes.weeks).toHaveLength(8);
    expect(lanes.today).toBeLessThan(lanes.lanes[0]!.marks[0]!.cx);
    expect(lanes.lanes[0]!.marks[0]!.cx).toBeGreaterThanOrEqual(120);
  });
});

describe('the stakeholder map', () => {
  it('names each quarter from influence and interest', () => {
    expect(quarterOf('high', 'high')).toBe('manage_closely');
    expect(quarterOf('high', 'medium')).toBe('keep_satisfied');
    expect(quarterOf('medium', 'high')).toBe('keep_informed');
    expect(quarterOf('low', 'medium')).toBe('watch');
  });

  it('puts Manage closely at the top on the end side, and medium nearer the line than low', () => {
    const people = [
      { id: 'salma', influence: 'high' as const, interest: 'high' as const },
      { id: 'khalid', influence: 'medium' as const, interest: 'low' as const },
      { id: 'low', influence: 'low' as const, interest: 'low' as const },
    ];
    const ltr = layoutStakeholderMap({ people, size: 400, dot: 28 });
    const at = (id: string) => ltr.people.find((p) => p.id === id)!;
    expect(at('salma').cx).toBeGreaterThan(200);
    expect(at('salma').cy).toBeLessThan(200);
    expect(at('khalid').cy).toBeGreaterThan(200);
    expect(400 - at('khalid').cy).toBeGreaterThan(400 - at('low').cy);
    const rtl = layoutStakeholderMap({ people, size: 400, dot: 28, dir: 'rtl' });
    expect(rtl.people.find((p) => p.id === 'salma')!.cx).toBeLessThan(200);
    expect(rtl.quarters.find((q) => q.key === 'manage_closely')!.x).toBe(0);
  });

  it('stacks those who do not fit side by side as one "+n" dot inside the quarter', () => {
    const people = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, influence: 'low' as const, interest: 'low' as const }));
    const layout = layoutStakeholderMap({ people, size: 200, dot: 28 });
    expect(layout.more).toHaveLength(1);
    expect(layout.people.length + layout.more[0]!.ids.length).toBe(12);
    for (const p of layout.people) expect(p.cx).toBeLessThanOrEqual(100);
  });
});

describe('step tracks', () => {
  it('inks the run of done steps from the first, and mirrors right to left', () => {
    const tracks = [
      { key: 'design', done: [true, true, false, false] },
      { key: 'release', done: [false, false, false, false] },
    ];
    const ltr = layoutStepTracks({ tracks, width: 400, steps: 4, stacked: false, nameWidth: 120, label: 16, row: 36 });
    expect(ltr.columns[0]).toBeLessThan(ltr.columns[3]!);
    expect(ltr.tracks[0]!.inked!.width).toBeCloseTo(ltr.columns[1]! - ltr.columns[0]!);
    expect(ltr.tracks[1]!.inked).toBeNull();
    expect(ltr.columns[0]).toBeGreaterThan(120);
    const rtl = layoutStepTracks({ tracks, width: 400, steps: 4, stacked: true, nameWidth: 120, label: 16, row: 36, dir: 'rtl' });
    expect(rtl.columns[0]).toBeGreaterThan(rtl.columns[3]!);
    expect(rtl.tracks[1]!.y).toBe(16 + 4 + 36);
  });
});

describe('benefit links', () => {
  it('joins each benefit to the deliverables it rests on, benefits on the start side', () => {
    const layout = layoutBenefitLinks({ benefits: [{ id: 'b1', restsOn: ['production'] }, { id: 'b2', restsOn: ['production', 'missing'] }], deliverables: ['production'], width: 500, row: 44 });
    expect(layout.links.map((l) => `${l.from}>${l.to}`)).toEqual(['b1>production', 'b2>production']);
    expect(layout.benefits[0]!.x).toBe(0);
    expect(layout.deliverables[0]!.x).toBeGreaterThan(250);
    const rtl = layoutBenefitLinks({ benefits: [{ id: 'b1', restsOn: ['production'] }], deliverables: ['production'], width: 500, row: 44, dir: 'rtl' });
    expect(rtl.benefits[0]!.x).toBeGreaterThan(250);
    expect(rtl.deliverables[0]!.x).toBe(0);
  });

  it('grows a box to the height its name needs, never below a row, and centres the shorter column against it', () => {
    const heightOf = (key: string, column: number) => (key === 'b2' ? 3 * 20 + 24 : column > 0 ? 20 : 0);
    const layout = layoutBenefitLinks({ benefits: [{ id: 'b1', restsOn: ['p'] }, { id: 'b2', restsOn: ['p'] }], deliverables: ['p'], width: 500, row: 44, heightOf });
    expect(layout.benefits.map((b) => b.height)).toEqual([44, 84]);
    expect(layout.benefits[1]!.y).toBe(44 + 8);
    expect(layout.height).toBe(44 + 8 + 84);
    expect(layout.deliverables[0]).toMatchObject({ height: 44, y: (136 - 44) / 2 });
    // Each connector meets its box at its middle.
    expect(layout.links[1]!.path).toContain(`${44 + 8 + 42}`);
  });
});

describe('the register visuals as SVG for the exports', () => {
  it('draws each as a document with its title, in the light appearance', () => {
    const svgs = [
      riskMapSvg({ risks: [{ id: 'r', likelihood: 4, impact: 4, overdue: true }], scale: 5, width: 665, likelihoodSteps: ['1', '2', '3', '4', '5'], impactSteps: ['1', '2', '3', '4', '5'], words: { likelihood: 'Likelihood', impact: 'Impact', incomplete: 'Incomplete', overdue: 'Overdue' }, title: '1 risk needs attention.', dir: 'ltr' }),
      partsBarsSvg({ bars: [{ key: 'risk', label: 'Risks 3', parts: [{ key: 'late', count: 1, role: 'red' }] }], width: 665, title: 'Entries', dir: 'rtl' }),
      dateDotsSvg({ marks: [{ id: 'a', on: '2027-03-01', filled: false, late: true }], from: '2027-01-01', to: '2027-07-01', today: '2027-03-10', width: 665, month: (d) => String(d), words: { today: 'Today' }, title: 'Assumptions', dir: 'ltr' }),
      lanesSvg({ lanes: [{ key: 'c', label: 'Qamar & co', marks: [{ id: 'm', on: '2027-03-11' }] }], today: '2027-03-10', width: 665, week: (d) => String(d), words: { today: 'Today' }, title: 'Messages', dir: 'ltr' }),
      stakeholderMapSvg({ people: [{ id: 's', initials: 'SR', influence: 'high', interest: 'high' }], width: 665, quarters: { manage_closely: 'Manage closely', keep_satisfied: 'Keep satisfied', keep_informed: 'Keep informed', watch: 'Watch' }, words: { influence: 'Influence', interest: 'Interest' }, title: 'Map', dir: 'ltr' }),
      stepTracksSvg({ tracks: [{ key: 'd', label: 'Production release', done: [true, false, false, false] }], steps: ['Criteria', 'Checks', 'Delivered', 'Accepted'], width: 665, title: 'Deliverables', dir: 'ltr' }),
      benefitLinksSvg({ benefits: [{ id: 'b', label: 'Patients book online', restsOn: ['p'] }], deliverables: [{ key: 'p', label: 'Production release' }], width: 665, title: 'Benefits', dir: 'ltr' }),
    ];
    for (const v of svgs) {
      expect(v.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(v.width).toBeGreaterThan(0);
      expect(v.height).toBeGreaterThan(0);
      expect(v.svg).toContain('<title>');
    }
    expect(svgs[0]!.svg).toContain('Overdue');
    expect(svgs[3]!.svg).toContain('Qamar &amp; co');
    expect(svgs[4]!.svg).toContain('Manage closely');
  });
});
