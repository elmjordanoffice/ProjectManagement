/**
 * New projects and how the work runs (docs/delivery-and-agile.md sections 3, 4 and 5), in English: the
 * approaches with the line under each, the built-in templates, the card that asks for the approach
 * with Deputy's suggestion or the passages code finds, and the navigation words each approach adds.
 * `projectsAr.ts` has exactly the same shape. "How the work runs" replaces "Delivery approach"
 * (decision E46). Code fills every name, clause and count.
 */
export const projectsEn = {
  howTheWorkRuns: 'How the work runs',
  /** The New project sheet's choice, and the card's question. */
  howTheWorkWillRun: 'How the work will run',
  approaches: {
    step_by_step: 'Step by step',
    sprints: 'Sprints',
    mixed: 'Mixed',
    /** Offered when a contract was added with Deputy on: the suggestion comes from the reading. */
    later: 'Decide after the contract is read',
  },
  approachLines: {
    step_by_step: 'Phases and milestones in order, planned ahead.',
    sprints: 'The team builds in short sprints from an ordered backlog, and the plan is refined each sprint.',
    mixed: 'Phases and contract milestones outside; sprints inside the phases you choose.',
    later: 'The project reads as Step by step until you choose.',
  },
  templates: {
    blank: { name: 'Blank', line: 'Start with an empty Schedule.' },
    step_by_step: { name: 'Step by step', line: 'Phases and milestones in order, like a contract schedule.' },
    sprints: { name: 'Sprints', line: 'Work in short sprints from an ordered backlog.' },
    mixed: { name: 'Mixed', line: 'Phases and milestones outside, sprints inside the phases you choose.' },
  },
  /** The definition of done's lines a template sets. */
  doneLines: { meets_criteria: 'Meets its acceptance criteria.' },
  fromTemplate: 'From the template',
  fromTemplateNamed: 'From the template {name}',
  suggestion: {
    title: 'Choose how the work will run.',
    suggests: 'Deputy suggests: {approach}.',
    suggested: 'Suggested',
    choose: 'Choose',
    keptDropped: 'Kept {kept}, dropped {dropped}',
    nothingKept: 'Deputy’s suggestion did not pass its checks, so nothing is suggested.',
    /** With Deputy off: the passages code found by its list of words. */
    passages: 'Passages that bear on it',
    noPassages: 'No passage of the contract uses the words that bear on how the work runs.',
  },
  /** The project's short code, made from its name. */
  code: { label: 'Short code', hint: 'Two to five capital letters, unique in the organisation.' },
};
