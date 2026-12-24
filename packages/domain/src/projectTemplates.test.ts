import { describe, expect, it } from 'vitest';
import { BUILT_IN_TEMPLATES, outlineRows, projectCodeFrom, TEMPLATE_SETTINGS, templateApproach, templateHolds, templateOutline, TemplateOutlineSchema, type TemplateSourceRow } from './projectTemplates';

describe('the built-in templates', () => {
  it('are Blank, Step by step, Sprints, Mixed and Continuous flow, and set the approach and its settings, never a task, date or person', () => {
    expect(BUILT_IN_TEMPLATES).toEqual(['blank', 'step_by_step', 'sprints', 'mixed', 'flow']);
    expect(TEMPLATE_SETTINGS.blank.approach).toBeNull();
    expect(TEMPLATE_SETTINGS.step_by_step).toEqual({ approach: 'predictive', cadence: null, sprintWeeks: null, estimates: null, columns: [], definitionOfDone: [] });
    expect(TEMPLATE_SETTINGS.mixed).toEqual({
      approach: 'hybrid',
      cadence: 'sprints',
      sprintWeeks: 2,
      estimates: 'points',
      columns: [
        { key: 'to_do', limit: null },
        { key: 'in_progress', limit: null },
        { key: 'in_review', limit: null },
        { key: 'done', limit: null },
      ],
      definitionOfDone: ['meets_criteria'],
    });
    expect(TEMPLATE_SETTINGS.sprints.approach).toBe('agile');
    // Continuous flow (section 4.3): the board's four columns with a limit of 3 on In progress, the definition of done's one line, and no sprint length.
    expect(TEMPLATE_SETTINGS.flow).toEqual({
      approach: 'agile',
      cadence: 'flow',
      sprintWeeks: null,
      estimates: 'points',
      columns: [
        { key: 'to_do', limit: null },
        { key: 'in_progress', limit: 3 },
        { key: 'in_review', limit: null },
        { key: 'done', limit: null },
      ],
      definitionOfDone: ['meets_criteria'],
    });
    expect(JSON.stringify(TEMPLATE_SETTINGS)).not.toMatch(/\d{4}-\d{2}-\d{2}|person|owner|deadline|percent/i);
  });
});

describe('how a project made from a built-in template will run', () => {
  it('is the template’s own way of working, by which it is named, and Blank leaves it to be chosen', () => {
    expect(BUILT_IN_TEMPLATES.map((key) => [key, templateApproach(key)])).toEqual([
      ['blank', null],
      ['step_by_step', 'step_by_step'],
      ['sprints', 'sprints'],
      ['mixed', 'mixed'],
      ['flow', 'flow'],
    ]);
  });
});

describe('an organisation’s template', () => {
  const rows: TemplateSourceRow[] = [
    { id: 'p1', parentId: null, position: 1, name: 'Discovery', kind: 'task', duration: 0 },
    { id: 't1', parentId: 'p1', position: 1, name: 'Agree the refill journeys with the pharmacists', kind: 'task', duration: 5 },
    { id: 't2', parentId: 'p1', position: 2, name: 'Write the first backlog', kind: 'task', duration: 5 },
    { id: 'p2', parentId: null, position: 2, name: 'Build', kind: 'task', duration: 0 },
    { id: 'e1', parentId: 'p2', position: 1, name: 'Refill ordering', kind: 'epic', duration: 0 },
    { id: 's1', parentId: 'e1', position: 1, name: 'Request a refill', kind: 'story', duration: 1 },
    { id: 'i1', parentId: 'p2', position: 2, name: 'Set up the build pipeline', kind: 'task', duration: 1 },
    { id: 'm1', parentId: null, position: 3, name: 'Rollout complete', kind: 'task', duration: 0 },
  ];
  const links = [
    { predecessorId: 't1', successorId: 't2', type: 'FS' as const, lag: 0, lagUnit: 'd' as const },
    { predecessorId: 't2', successorId: 'p2', type: 'FS' as const, lag: 2, lagUnit: 'd' as const },
    { predecessorId: 's1', successorId: 'm1', type: 'FS' as const, lag: 0, lagUnit: 'd' as const },
  ];

  it('copies the outline, durations, links and epics’ names, and no story, bug or backlog task', () => {
    const outline = templateOutline(rows, links, new Set(['i1']));
    expect(outline).toEqual({
      rows: [
        { name: 'Discovery', level: 1, kind: 'task', duration: 0 },
        { name: 'Agree the refill journeys with the pharmacists', level: 2, kind: 'task', duration: 5 },
        { name: 'Write the first backlog', level: 2, kind: 'task', duration: 5 },
        { name: 'Build', level: 1, kind: 'task', duration: 0 },
        { name: 'Refill ordering', level: 2, kind: 'epic', duration: 0 },
        { name: 'Rollout complete', level: 1, kind: 'task', duration: 0 },
      ],
      links: [
        { from: 1, to: 2, type: 'FS', lag: 0, lagUnit: 'd' },
        { from: 2, to: 3, type: 'FS', lag: 2, lagUnit: 'd' },
      ],
    });
    expect(TemplateOutlineSchema.safeParse(outline).success).toBe(true);
  });

  it('says what it holds: its phases with the tasks and milestones in each, and what stands on its own', () => {
    expect(templateHolds(templateOutline(rows, links, new Set(['i1'])).rows)).toEqual({
      tops: [
        { name: 'Discovery', kind: 'phase', tasks: 2, milestones: 0 },
        { name: 'Build', kind: 'phase', tasks: 0, milestones: 0 },
        { name: 'Rollout complete', kind: 'milestone', tasks: 0, milestones: 0 },
      ],
      tasks: 2,
      milestones: 1,
      epics: 1,
    });
    expect(templateHolds([])).toEqual({ tops: [], tasks: 0, milestones: 0, epics: 0 });
  });

  it('refuses any field beyond its shape: a person, a date, progress or a note', () => {
    const outline = templateOutline(rows, links);
    for (const extra of [{ assignee: 'p' }, { deadline: '2027-04-29' }, { percentComplete: 50 }, { notes: 'x' }]) {
      expect(TemplateOutlineSchema.safeParse({ ...outline, rows: [{ ...outline.rows[0]!, ...extra }] }).success).toBe(false);
    }
  });

  it('opens a new project with the outline, each row under its parent in order', () => {
    expect(outlineRows(templateOutline(rows, links, new Set(['i1']))).map((r) => [r.index, r.parentIndex, r.position])).toEqual([
      [0, null, 1],
      [1, 0, 1],
      [2, 0, 2],
      [3, null, 2],
      [4, 3, 1],
      [5, null, 3],
    ]);
  });
});

describe('the project’s short code', () => {
  it('is made from the name, two to five capitals, unique in the organisation', () => {
    expect(projectCodeFrom('Wadi Ghaim refill app')).toBe('WGR');
    expect(projectCodeFrom('Qamar patient portal')).toBe('QPP');
    expect(projectCodeFrom('Wadi Ghaim refill app', new Set(['WGR']))).toBe('WGRA');
    expect(projectCodeFrom('Wadi Ghaim refill app', new Set(['WGR', 'WGRA']))).toBe('WGRB');
    expect(projectCodeFrom('Jabal Sahr')).toBe('JS');
    expect(projectCodeFrom('تطبيق وادي غيم')).toBeNull();
  });
});
