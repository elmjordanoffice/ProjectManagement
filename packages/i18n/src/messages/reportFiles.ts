/**
 * The words of exported reports and of organisation templates (docs/reports-and-sponsor.md sections
 * 12.4, 12.6 and 12.7): the details under a report's title, the note beside a figure edited by hand
 * ("Edited by hand by …"), the end notes, a slide continued, and why an uploaded template or logo is
 * refused. English first;
 * the Arabic has exactly the same shape.
 */
export const reportFilesEn = {
  preparedOn: 'Prepared on {date}',
  preparedBy: 'Prepared by {name}',
  approvedBy: 'Approved by {name} on {date}',
  period: 'Period: {period}',
  /** Beside a figure a manager changed, in exports to our own side (section 12.4). */
  editedNote: 'Edited by hand by {name}. Almodeer computed {value}.',
  /** The heading of the end notes that give each figure's source. */
  sources: 'Sources',
  /** The title of a slide that carries on a list or table too long for the one before it. */
  continued: '{title} (continued)',
  templates: {
    pdf: 'PDF templates cannot be filled reliably. Upload the Word or PowerPoint file the PDF was made from. PDFs are then printed in Almodeer’s own layout, with your logo, your template’s colours and its header and footer.',
    macros: 'This file holds macros, which Almodeer does not accept. Save it without macros and upload it again.',
    encrypted: 'This file is protected with a password. Remove the password, then upload it again.',
    tooLarge: 'This file is over 10 MB. Upload a smaller file.',
    unsupported: 'Upload a Word file (.docx) or a PowerPoint file (.pptx or .potx).',
    unreadable: 'This file could not be read. Save it again in Word or PowerPoint, then upload it.',
    noFields: 'This file has no named fields. Type each field Almodeer should fill in double braces, such as {{project.name}}.',
    unknownField: '{field} is not a field Almodeer fills.',
    notAlone: '{field} must stand alone in its paragraph or text box, on {place}.',
    place: {
      page: 'page {n}',
      slide: 'slide {n}',
      header: 'the header',
      footer: 'the footer',
      master: 'the slide master',
      notes: 'the footnotes',
    },
  },
  logo: {
    notImage: 'The logo must be a PNG or JPEG image.',
    tooLarge: 'The logo is over 1 MB. Upload a smaller image.',
    size: 'The logo must be between 64 and 2,000 pixels on its longer side. This one is {size} pixels.',
  },
};

export const reportFilesAr: typeof reportFilesEn = {
  preparedOn: 'أُعدّ في {date}',
  preparedBy: 'من إعداد {name}',
  approvedBy: 'الاعتماد: {name}، في {date}',
  period: 'المدة: {period}',
  editedNote: 'تعديل يدوي بيد {name}. والقيمة المحسوبة {value}.',
  sources: 'المصادر',
  continued: '{title} (تتمة)',
  templates: {
    pdf: 'لا يمكن تعبئة قوالب PDF بصورة موثوقة. ارفع ملف Word أو PowerPoint الذي صُنع منه. وتُطبع ملفات PDF عندئذٍ بالتنسيق المعتمد في التطبيق، مع شعار مؤسستك وألوان قالبك وترويسته وتذييله.',
    macros: 'يتضمن هذا الملف وحدات ماكرو، ولا يقبلها التطبيق. احفظه دونها ثم ارفعه مجددًا.',
    encrypted: 'هذا الملف محميّ بكلمة مرور. أزِل كلمة المرور ثم ارفعه مجددًا.',
    tooLarge: 'يزيد حجم هذا الملف على 10 ميغابايت. ارفع ملفًا أصغر.',
    unsupported: 'ارفع ملف Word بامتداد \u2066.docx\u2069، أو ملف PowerPoint بامتداد \u2066.pptx\u2069 أو \u2066.potx\u2069.',
    unreadable: 'تعذّرت قراءة هذا الملف. احفظه مجددًا في Word أو PowerPoint ثم ارفعه.',
    noFields: 'لا يتضمن هذا الملف حقولًا مسمّاة. يُكتب كل حقل يملؤه التطبيق بين قوسين معقوفين مزدوجين، مثل {{project.name}}.',
    unknownField: '{field} ليس حقلًا يملؤه التطبيق.',
    notAlone: 'يجب أن يكون {field} وحده في فقرته أو مربع النص الذي يضمه، في {place}.',
    place: {
      page: 'الصفحة {n}',
      slide: 'الشريحة {n}',
      header: 'الترويسة',
      footer: 'التذييل',
      master: 'الشريحة الرئيسية',
      notes: 'الحواشي',
    },
  },
  logo: {
    notImage: 'يجب أن يكون الشعار صورة بصيغة PNG أو JPEG.',
    tooLarge: 'يزيد حجم الشعار على 1 ميغابايت. ارفع صورة أصغر.',
    size: 'يجب أن يتراوح الضلع الأطول للشعار بين 64 و2,000 بكسل، وطوله في هذه الصورة {size} بكسل.',
  },
};
