import type { projectsEn } from './projectsEn';

/**
 * المشاريع الجديدة وطريقة العمل (docs/delivery-and-agile.md sections 3, 4 and 5), in Arabic, with
 * exactly the shape of `projectsEn.ts`. «طريقة العمل» replaces «نهج التنفيذ», since «التنفيذ» is the Run
 * space; the approaches are «خطوة بخطوة» و«دورات قصيرة» و«مختلط».
 */
export const projectsAr: typeof projectsEn = {
  howTheWorkRuns: 'طريقة العمل',
  howTheWorkWillRun: 'طريقة العمل',
  approaches: {
    step_by_step: 'خطوة بخطوة',
    sprints: 'دورات قصيرة',
    mixed: 'مختلط',
    later: 'القرار بعد قراءة العقد',
  },
  approachLines: {
    step_by_step: 'مراحل ومعالم متتابعة، مخطَّط لها مسبقًا.',
    sprints: 'يبني الفريق في دورات قصيرة من قائمة عمل مرتّبة، وتُحدَّث الخطة مع كل دورة.',
    mixed: 'مراحل ومعالم العقد في الإطار، ودورات قصيرة داخل المراحل التي تختارها.',
    later: 'يُعامل المشروع بطريقة «خطوة بخطوة» إلى أن تُختار طريقة العمل.',
  },
  templates: {
    blank: { name: 'فارغ', line: 'ابدأ بجدول زمني فارغ.' },
    step_by_step: { name: 'خطوة بخطوة', line: 'مراحل ومعالم متتابعة، كجدول العقد الزمني.' },
    sprints: { name: 'دورات قصيرة', line: 'العمل في دورات قصيرة من قائمة عمل مرتّبة.' },
    mixed: { name: 'مختلط', line: 'مراحل ومعالم في الإطار، ودورات قصيرة داخل المراحل التي تختارها.' },
  },
  doneLines: { meets_criteria: 'يستوفي معايير قبوله.' },
  fromTemplate: 'من القالب',
  fromTemplateNamed: 'من القالب {name}',
  suggestion: {
    title: 'اختر طريقة العمل.',
    suggests: 'يقترح النائب: {approach}.',
    suggested: 'مقترَح',
    choose: 'اختيار',
    keptDropped: 'أبقى {kept}، وأسقط {dropped}',
    nothingKept: 'لم يجتز اقتراح النائب فحوصه، فلا اقتراح.',
    passages: 'مقاطع ذات صلة',
    noPassages: 'لا يرد في أي مقطع من العقد شيء من الكلمات المتصلة بطريقة العمل.',
  },
  code: { label: 'الرمز المختصر', hint: 'من حرفين إلى خمسة أحرف إنجليزية كبيرة، لا يتكرر في المؤسسة.' },
};
