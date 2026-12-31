/**
 * The words of delivering an approved report (docs/reports-and-sponsor.md sections 12.5 to 12.8): the live link sheet and
 * each link's history line; the live link page a reader outside opens; "Mark as sent" with who a
 * report went to; and Organisation settings with its report templates and logo. English first; the
 * Arabic has exactly the same shape.
 */
export const reportDeliveryEn = {
  /** A report's period: "1 to 10 March 2027", "25 February to 10 March 2027". */
  period: '{from} to {to}',
  organisation: {
    adminsOnly: 'Only the organisation’s owners and administrators change its settings.',
    templates: {
      body: 'Word (.docx) and PowerPoint (.pptx or .potx) files with named fields in double braces, such as {{project.name}}. Project managers pick one when they export a report.',
      none: 'No template yet. Reports use Almodeer’s own layout, with your logo once you upload one.',
      language: 'Language of the template',
      languageHelp: 'Used when its fields do not say which language they fill.',
      uploaded: '“{name}” is ready to use.',
      refusedTitle: '“{file}” was not added',
      kind: { docx: 'Word', pptx: 'PowerPoint', potx: 'PowerPoint template' },
      languages: { en: 'English', ar: 'Arabic', both: 'English and Arabic side by side' },
      uploadedBy: 'Uploaded by {name} on {date}',
      fields: 'Fields it fills',
      replaced: '“{name}” was replaced.',
      removeTitle: 'Remove “{name}”?',
      removeBody: 'It is no longer offered when a report is exported. Reports scheduled with it, and drafts that use it, go on in Almodeer’s own layout. Files already made with it do not change.',
      removed: '“{name}” was removed.',
      failed: 'The file wasn’t uploaded. Try again.',
    },
    logo: {
      none: 'No logo yet.',
      upload: 'Upload a logo',
      replace: 'Replace the logo',
      remove: 'Remove the logo',
      removeTitle: 'Remove the logo?',
      removeBody: 'Reports in Almodeer’s layout and the live link page show no logo from then on. Reports already approved keep the logo they were approved with.',
      uploaded: 'Logo saved.',
      removed: 'Logo removed. Reports already approved keep the logo they were approved with.',
      alt: 'The logo of {organisation}',
      failed: 'The logo wasn’t uploaded. Try again.',
    },
  },
  errors: {
    notApproved: 'Approve the report first. Only an approved report is exported, shared by link or marked as given.',
    approvalStale: 'The report changed after it was approved. Approve it again first.',
    templateRetired: 'That template was removed. Choose another.',
    shareRefused: 'A role ticked may not read everything this report holds.',
    recipientsRequired: 'Tick at least one person you gave it to.',
    dateInFuture: 'The day it was given can’t be after today.',
    beforeApproval: 'It can’t have been given before it was approved.',
  },
};

export const reportDeliveryAr: typeof reportDeliveryEn = {
  period: 'من {from} إلى {to}',
  organisation: {
    adminsOnly: 'تغيير إعدادات المؤسسة للمالكين وإدارة النظام فقط.',
    templates: {
      // Each file extension and field name is set apart left to right, so ".docx" never reads "docx." in an Arabic line.
      body: 'ملفات Word بامتداد \u2066.docx\u2069 و PowerPoint بامتداد \u2066.pptx\u2069 أو \u2066.potx\u2069، فيها حقول مسمّاة بين قوسين معقوفين مزدوجين، مثل \u2066{{project.name}}\u2069. ويُختار أحدها عند تصدير تقرير.',
      none: 'لا قالب بعد. تُطبع التقارير بتنسيق التطبيق، مع شعار مؤسستك بعد رفعه.',
      language: 'لغة القالب',
      languageHelp: 'تُعتمد حين لا تحدّد حقوله اللغة التي تملؤها.',
      uploaded: '«{name}» جاهز للاستخدام.',
      refusedTitle: 'لم يُضف «{file}»',
      kind: { docx: 'Word', pptx: 'PowerPoint', potx: 'قالب PowerPoint' },
      languages: { en: 'الإنجليزية', ar: 'العربية', both: 'الإنجليزية والعربية جنبًا إلى جنب' },
      uploadedBy: 'رُفع في {date} · {name}',
      fields: 'الحقول التي يملؤها',
      replaced: 'استُبدل «{name}».',
      removeTitle: 'حذف «{name}»؟',
      removeBody: 'لن يُعرض بعد الآن عند تصدير تقرير. وتُصدر التقارير المجدولة به والمسودات التي تستخدمه بالتنسيق المعتمد في التطبيق. ولا تتغير الملفات التي صُنعت به من قبل.',
      removed: 'حُذف «{name}».',
      failed: 'لم يُرفع الملف. يمكن إعادة المحاولة.',
    },
    logo: {
      none: 'لا شعار بعد.',
      upload: 'رفع شعار',
      replace: 'استبدال الشعار',
      remove: 'حذف الشعار',
      removeTitle: 'حذف الشعار؟',
      removeBody: 'لن يظهر شعار بعدها في التقارير المطبوعة بتنسيق التطبيق ولا في صفحة الرابط الحي. وتحتفظ التقارير المعتمدة من قبل بالشعار الذي اعتُمدت به.',
      uploaded: 'حُفظ الشعار.',
      removed: 'حُذف الشعار. وتحتفظ التقارير المعتمدة من قبل بالشعار الذي اعتُمدت به.',
      alt: 'شعار {organisation}',
      failed: 'لم يُرفع الشعار. يمكن إعادة المحاولة.',
    },
  },
  errors: {
    notApproved: 'يلزم اعتماد التقرير أولًا. فلا يُصدَّر ولا يُشارك برابط ولا يُسجَّل مسلَّمًا إلا التقرير المعتمد.',
    approvalStale: 'تغيّر التقرير بعد اعتماده. يلزم اعتماده مجددًا أولًا.',
    templateRetired: 'حُذف ذلك القالب، ويلزم اختيار غيره.',
    shareRefused: 'من بين الأدوار المحدّدة دورٌ لا يجوز له قراءة كل ما في هذا التقرير.',
    recipientsRequired: 'يلزم تحديد شخص واحد على الأقل سُلِّم إليه.',
    dateInFuture: 'لا يمكن أن يكون يوم التسليم بعد اليوم.',
    beforeApproval: 'لا يمكن أن يكون قد سُلِّم قبل اعتماده.',
  },
};
