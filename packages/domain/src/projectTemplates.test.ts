import { describe, expect, it } from 'vitest';
import { BUILT_IN_TEMPLATES, projectCodeFrom, TEMPLATE_SETTINGS, templateHolds } from './projectTemplates';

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

describe('an organisation’s template', () => {
  it('says what it holds: its phases with the tasks and milestones in each, and what stands on its own', () => {
    expect(
      templateHolds([
        { name: 'Discovery', level: 1, kind: 'task', duration: 0 },
        { name: 'Agree the refill journeys with the pharmacists', level: 2, kind: 'task', duration: 5 },
        { name: 'Write the first backlog', level: 2, kind: 'task', duration: 5 },
        { name: 'Build', level: 1, kind: 'task', duration: 0 },
        { name: 'Refill ordering', level: 2, kind: 'epic', duration: 0 },
        { name: 'Rollout complete', level: 1, kind: 'task', duration: 0 },
      ]),
    ).toEqual({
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
});

describe('the project’s short code', () => {
  it('is made from the name, two to five capitals, unique in the organisation', () => {
    expect(projectCodeFrom('Wadi Ghaim refill app')).toBe('WGR');
    expect(projectCodeFrom('Qamar patient portal')).toBe('QPP');
    expect(projectCodeFrom('Wadi Ghaim refill app', new Set(['WGR']))).toBe('WGRA');
    expect(projectCodeFrom('Wadi Ghaim refill app', new Set(['WGR', 'WGRA']))).toBe('WGRB');
    expect(projectCodeFrom('Jabal Sahr')).toBe('JS');
    expect(projectCodeFrom('Refill')).toBeNull();
  });
  it('makes one from an Arabic name too, without its articles and the words that only join others', () => {
    expect(projectCodeFrom('تطبيق وادي غيم')).toBe('TWG');
    expect(projectCodeFrom('تطبيق وادي غيم', new Set(['TWG']))).toBe('TWGA');
    expect(projectCodeFrom('عقد تقديم برنامج تدريبي في إدارة المشاريع')).toBe('ATB');
    expect(projectCodeFrom('البوّابة الإلكترونية للمرضى')).toBe('BAM');
    expect(projectCodeFrom('التدريب في المدارس')).toBe('TM');
    expect(projectCodeFrom('بوابة Qamar للمرضى')).toBe('BQM');
    // Two words in Latin letters are the project's own name already.
    expect(projectCodeFrom('تطبيق Wadi Ghaim')).toBe('WG');
    expect(projectCodeFrom('تدريب')).toBeNull();
    expect(projectCodeFrom('١٢ ٣٤')).toBeNull();
  });
});
