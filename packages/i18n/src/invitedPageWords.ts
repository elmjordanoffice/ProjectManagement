/**
 * What somebody reads who opens an invitation (docs/ui/pages/sheets-states.md section 10): who asks, to what and as what,
 * and what stands there when the link can't be opened. It is said to the person who was invited, so in Arabic nothing
 * gives them a gender.
 */
import { formatDate, interpolate, type Locale } from './format';
import { isolateName, personName } from './names';

const words = {
  en: {
    invites: '{name} invites you',
    as: {
      manager: 'as the project manager',
      co_manager: 'as co-manager',
      team: 'as a team member',
      sponsor: 'as the sponsor',
      client_rep: 'as a client representative',
      vendor_rep: 'as a vendor representative',
      observer: 'as an observer',
    },
    asIn: {
      owner: 'as an owner',
      admin: 'as an administrator',
      portfolio_lead: 'as a portfolio lead',
      member: 'as a member',
      guest: 'as a guest',
    },
    of: 'A project of {organisation}',
    sees: {
      manager: 'You run the project, and approve what goes out.',
      co_manager: 'You run the project with the project manager.',
      team: 'You see the plan, and say how your own work is going.',
      sponsor: 'You read the reports, and decide what is asked of you.',
      client_rep: 'You see only what the project team shares with your organisation.',
      vendor_rep: 'You see only what the project team shares with your company.',
      observer: 'You read what is shared with you, and change nothing.',
    },
    /** The same in one line, over the page somebody opens the app on: who, to what and as what. */
    line: '{name} invites you to {what}, {as}.',
    answer: 'Read and answer',
    join: 'Join the project',
    joinOrganisation: 'Join the organisation',
    notNow: 'Not now',
    until: 'It waits for you until {date}.',
    staysGuest: 'You take part in this organisation for a client or vendor, so you can’t join it as a member. Ask {name} to invite you as a representative of your own organisation.',
    over: 'This invitation has just ended or been withdrawn.',
    shut: 'It is for another account, or it has expired or been withdrawn. Whoever invited you can send a new link.',
    withdrawn: 'It was withdrawn, so it can’t be accepted any more. Whoever invited you can send a new one.',
    unconfirmed: 'Your sign-in didn’t confirm that {email} is yours, so invitations sent to it can’t be opened. Ask whoever invited you to send it to another address, one that your Google or Microsoft sign-in confirms.',
    account: 'You are signed in as',
    another: 'Use another account',
    signOut: 'Sign out',
    toApp: 'Go to Almodeer',
    /** The other language, by its own name. */
    language: 'العربية',
  },
  ar: {
    invites: 'الدعوة من {name}',
    as: {
      manager: 'بدور إدارة المشروع',
      co_manager: 'بدور إدارة مشاركة',
      team: 'بدور عضو في الفريق',
      sponsor: 'بدور الراعي',
      client_rep: 'بدور ممثل العميل',
      vendor_rep: 'بدور ممثل المورّد',
      observer: 'بدور مراقب',
    },
    asIn: {
      owner: 'بدور المالك',
      admin: 'بدور إدارة النظام',
      portfolio_lead: 'بدور قيادة المحفظة',
      member: 'بدور عضو',
      guest: 'بدور ضيف',
    },
    of: 'من مشاريع {organisation}',
    sees: {
      manager: 'إدارة المشروع، واعتماد ما يخرج منه.',
      co_manager: 'المشاركة في إدارة المشروع.',
      team: 'الاطلاع على الخطة، وإبلاغ الفريق بسير عملك.',
      sponsor: 'الاطلاع على التقارير، والبتّ فيما يُطلب منك.',
      client_rep: 'الاطلاع على ما يشاركه فريق المشروع مع جهتك فقط.',
      vendor_rep: 'الاطلاع على ما يشاركه فريق المشروع مع شركتك فقط.',
      observer: 'الاطلاع على ما يُشارَك معك، دون تعديل.',
    },
    line: 'دعوة من {name} إلى {what}، {as}.',
    answer: 'القراءة والرد',
    join: 'الانضمام إلى المشروع',
    joinOrganisation: 'الانضمام إلى المؤسسة',
    notNow: 'ليس الآن',
    until: 'الدعوة سارية حتى {date}.',
    staysGuest: 'تشارك في هذه المؤسسة نيابةً عن عميل أو مورّد، لذا لا يمكن الانضمام إليها بصفة عضو. ويمكن طلب دعوة بصفة ممثل لجهتك من {name}.',
    over: 'انتهت هذه الدعوة أو سُحبت قبل لحظات.',
    shut: 'هي لحساب آخر، أو انتهت صلاحيتها، أو سُحبت. ويمكن طلب رابط جديد من صاحب الدعوة.',
    withdrawn: 'سُحبت الدعوة، ولم يعد قبولها ممكنًا. ويمكن طلب دعوة جديدة من صاحبها.',
    unconfirmed: 'لم يؤكّد تسجيل الدخول أن {email} بريدك، لذا لا يمكن فتح الدعوات المرسلة إليه. ويمكن طلب إرسالها إلى عنوان آخر يؤكّده الدخول بحساب Google أو Microsoft.',
    account: 'الحساب المستخدم الآن',
    another: 'استخدام حساب آخر',
    signOut: 'تسجيل الخروج',
    toApp: 'الانتقال إلى «المدير»',
    language: 'English',
  },
} as const satisfies Record<Locale, unknown>;

export function invitedPageWords(locale: Locale) {
  const w = words[locale];
  return {
    ...w,
    invitesYou: (name: string) => interpolate(w.invites, { name: personName(locale, name) }),
    waits: ({ invitedByName, projectName, projectRole, orgName, orgRole }: { invitedByName: string; projectName: string | null; projectRole: keyof (typeof words.en)['as'] | null; orgName: string; orgRole: keyof (typeof words.en)['asIn'] }) =>
      interpolate(w.line, { name: personName(locale, invitedByName), what: isolateName(locale, projectName ?? orgName), as: projectName && projectRole ? w.as[projectRole] : w.asIn[orgRole] }),
    ofOrganisation: (organisation: string) => interpolate(w.of, { organisation: isolateName(locale, organisation) }),
    /** One invitation of several: the words on its button, and what it is to. */
    joinTo: (words: string, name: string) => `${words}: ${isolateName(locale, name)}`,
    untilDay: (on: Date) => interpolate(w.until, { date: formatDate(locale, on, 'long') }),
    guestOf: (name: string) => interpolate(w.staysGuest, { name: personName(locale, name) }),
    unconfirmedAt: (email: string) => interpolate(w.unconfirmed, { email: isolateName(locale, email) }),
  };
}
