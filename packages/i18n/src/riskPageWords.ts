/**
 * What Risks says (docs/ui/house-style.md 6.4 and 6.7; docs/ui/pages/workbench.md section 6; sheets-states.md
 * section 5): the list, the open entry, the full table of every register, and the panel that adds or corrects an entry.
 * Which words fit a record is worked out by code; the entries' own words are never changed. In Arabic a risk and an
 * assumption are masculine, an issue and a dependency feminine, and each line about them agrees.
 */
import { bothDays } from './bothDays';
import { secondCount } from './counts';
import { dayOffText, type OffDay } from './dayOff';
import { formatDate, formatNumber, interpolate, pluralise, type Locale, type Plural } from './format';
import { firstName, isolateName, joinList, names, personName } from './names';
import type { SlipBit } from './slipWords';

const plural = (p: Plural): Plural => p;

/** The kinds of entry this page holds. */
export type LogKind = 'risk' | 'issue' | 'assumption' | 'dependency';
/** What an entry's date is for: to act on what it waits for, to review it, to check it, to get it, or to give it. */
export type DateIsFor = 'act' | 'review' | 'check' | 'need' | 'give';
/** Work of the plan with the day it is due, and the contract's own day where that is a day off. */
export interface DatedTask {
  due: string | null;
  off?: OffDay | null;
}

const words = {
  en: {
    title: 'Risks',
    entries: plural({ one: '1 entry', other: '{count} entries' }),
    attention: plural({ zero: 'none needs attention', one: '{count} needs attention', other: '{count} need attention' }),
    /** One entry alone, where the language says of it what it says of several. Null: the two parts above. */
    alone: null as { needs: string; not: string } | null,
    toConfirm: '{count} to confirm',
    show: { label: 'What to show', all: 'All', risks: 'Risks', issues: 'Issues', relied: 'Relied on' },
    groups: { confirm: 'To confirm', answer: 'To answer', past: 'Past their date', month: 'In the next month', later: 'Later', none: 'No date', closed: 'Closed' },
    due: { act: 'to act on by {date}', review: 'review on {date}', check: 'to check by {date}', need: 'needed by {date}', give: 'they need it by {date}' },
    undated: { act: 'no review date', review: 'no review date', check: 'no date to check it by', need: 'no date it is needed by', give: 'no date they need it by' },
    lacks: { owner: 'No owner', verifier: 'No one to check it' },
    asks: 'The work on it is done: did it hold?',
    /** The same in the list, whose heading asks. */
    workDone: 'The work on it is done',
    key: { late: 'past its date', risk: 'needs attention', open: 'open', forecast: 'to confirm' },
    table: 'Full table',
    export: 'Export',
    add: 'Add',
    more: 'More',
    back: 'Risks',
    raised: { risk: 'Risk, raised {when}', issue: 'Issue, raised {when}', assumption: 'Assumption, made {when}', dependency: 'Dependency, raised {when}' },
    raisedOf: { risk: 'Risk {label}, raised {when}', issue: 'Issue {label}, raised {when}', assumption: 'Assumption {label}, made {when}', dependency: 'Dependency {label}, raised {when}' },
    unconfirmed: { risk: 'A risk to confirm', issue: 'An issue to confirm', assumption: 'An assumption to confirm', dependency: 'A dependency to confirm' },
    when: { today: 'today', on: 'on {date}' },
    nothing: 'Nothing here needs anyone now.',
    choose: 'Choose an entry to read it.',
    noneOf: { all: 'No entry yet.', risks: 'No risk yet.', issues: 'No issue yet.', assumptions: 'No assumption yet.', dependencies: 'No dependency yet.', relied: 'Nothing yet that we rely on.', confirm: 'Nothing waits to be confirmed.' },
    /** The same of a project that is archived: nothing is to come. */
    noneEver: { all: 'No entries were recorded.', risks: 'No risks were recorded.', issues: 'No issues were recorded.', assumptions: 'No assumptions were recorded.', dependencies: 'No dependencies were recorded.', relied: 'Nothing that we rely on was recorded.', confirm: 'Nothing waits to be confirmed.' },
    ahead: {
      by: 'Needed by {date}:',
      wasBy: 'It was needed by {date}:',
      again: 'If it takes {long} again, “{task}” lands on {then}, not {now}.',
      same: 'If it takes {long} again, “{task}” still lands on {now}.',
      /** The same of a week, where nothing records how long it took before. */
      week: 'If it comes a week later, “{task}” lands on {then}, not {now}.',
      weekSame: 'If it comes a week later, “{task}” still lands on {now}.',
      goLive: { stays: 'Go-live doesn’t move.', moves: 'Go-live moves from {from} to {to}.' },
      review: 'Its next review is on {date}.',
      wasReview: 'Its review was due on {date}.',
      check: 'It is to be checked by {date}.',
      wasCheck: 'It was to be checked by {date}.',
      need: 'We need it by {date}.',
      wasNeed: 'We needed it by {date}.',
      give: 'They need it from us by {date}.',
      wasGive: 'They needed it from us by {date}.',
      rests: 'This work rests on it:',
      waits: 'This work waits for it:',
      held: 'The work that rests on it is done.',
      heldIn: 'The work that rests on it is done:',
    },
    wait: { onTime: 'If it comes by {date}', again: 'If it takes {long} again', week: 'If it comes a week later', starts: 'starts on {date}', long: '{Long}' },
    needed: 'needed',
    report: 'next report',
    message: { to: 'Message to {name}', client: 'Message to the client', who: 'The client', how: 'It’s written from the record. You read it and send it.' },
    letter: {
      subject: 'Needed by {date}: {title}',
      subjectUndated: 'Still needed: {title}',
      line: 'We need this from your side by {date}:',
      late: 'We needed this from your side by {date}, and still do:',
      undated: 'We need this from your side:',
      task: 'Our work on “{task}” waits for it.',
      end: 'When can we expect it?',
    },
    does: { risk: 'What we do about it', issue: 'What we do about it', assumption: 'Who can check it', dependency: 'Who it comes from', watched: 'Who watches it' },
    noResponse: 'No response yet',
    noAction: 'Nothing decided yet',
    owner: '{name}, owner',
    sign: 'Early sign',
    waiting: { we_wait: 'We wait on {name}', they_wait: '{name} waits on us', we_wait_none: 'We wait on someone who isn’t named yet', they_wait_none: 'Someone who isn’t named yet waits on us' },
    giveOwner: 'Give it an owner',
    giveChecker: 'Say who can check it',
    whoOwns: 'Who watches it?',
    whoChecks: 'Who can check it?',
    ownerGiven: '{name} watches it now',
    checkerGiven: '{name} checks it now',
    /** Said over the page, before why it failed, once the panel it was pressed in is gone. */
    ownerFailed: '“{entry}”: {name} was to watch it.',
    checkerFailed: '“{entry}”: {name} was to check it.',
    changedFirst: 'Someone else changed it first, so this wasn’t saved.',
    stands: 'Where it stands today',
    said: {
      still: 'Still likely, said today',
      happened: 'It happened. An issue will be drafted for it',
      closed: 'Closed today',
      resolved: 'Resolved today',
      confirmed: 'Checked, and it held',
      proved_wrong: 'Proved wrong today',
      met: 'We have it',
      given: 'They have it',
      dropped: 'Dropped today',
      open: 'Open again',
    },
    closedNow: { closed: 'Closed on {date}.', happened: 'It happened on {date}.', resolved: 'Resolved on {date}.', confirmed: 'Checked on {date}, and it held.', proved_wrong: 'Proved wrong on {date}.', met: 'We had it on {date}.', dropped: 'Dropped on {date}.' },
    becameIssue: 'The issue it became, to confirm',
    stillMoves: '“Still likely” moves its review to {date}, the next progress report.',
    stillAsks: 'When will you look at it again?',
    note: { label: 'Say more (optional)', help: 'It stays on the entry.' },
    rating: { title: 'How likely, and how much', none: 'Not rated yet', three: 'Rated on three levels: {likelihood} likelihood, {impact} impact', saved: 'Rating saved' },
    date: { review: 'Review it on', check: 'Check it by', need: 'We need it by', give: 'They need it by', saved: 'Date saved', passed: 'has passed' },
    tied: {
      title: 'Tied to it',
      /** A task, said from its own side: how this entry touches it. */
      task: { risk: 'This risk threatens it', issue: 'This issue holds it up', assumption: 'Rests on this assumption', dependency: 'Waits for this' },
      became: 'What this became',
      came: 'What this came from',
      due: 'Due {date}',
      dueOr: 'Due {date}, not settled',
      question: 'A question for {name}, in the contract',
      questionAny: 'A question for the client, in the contract',
      way: 'A way to fail, in the Rehearsal room',
      entry: '{kind}, {state}',
    },
    record: { title: 'Where it comes from', checkin: '{name}’s check-in of {date}', lesson: 'What {project} learned', reviewed: 'Last reviewed on {date}', closed: 'Closed on {date}', why: 'Why it was drafted', about: 'More about it', external: 'Safe to share outside the team' },
    correct: 'Correct',
    aside: 'Set aside',
    comments: 'Comments',
    commented: 'Comment added',
    decide: 'Decide this issue',
    confirm: 'Confirm',
    notThis: 'Not this',
    confirmed: 'Confirmed as {label}',
    asideDone: 'Set aside',
    confirmAll: plural({ one: 'Confirm it', other: 'Confirm all {count}' }),
    changedNow: 'Someone changed this entry a moment ago. It stands here as it is now: try again.',
    changedSome: 'Someone changed one of them a moment ago. They stand here as they are now: try again.',
    allConfirmed: plural({ one: '1 entry confirmed', other: '{count} entries confirmed' }),
    asidePanel: { title: 'Set it aside', body: 'It leaves every list, count and export. Your reason stays in the project’s history. A risk that no longer matters can be closed instead, and then it stays in the register.', reason: 'Why', save: 'Set it aside' },
    change: { title: 'A change is proposed', titleMany: '{count} changes are proposed', now: 'Now', to: 'Proposed', apply: 'Make the change', not: 'Leave it as it is', stale: 'The entry changed after this was proposed.', aside: 'Set this entry aside', applied: 'Changed', left: 'Left as it is' },
    first: {
      body: 'Almodeer composes the first entries from the contract and the team list, and Deputy drafts the rest. Nothing counts until you confirm it.',
      plain: 'Almodeer composes the first entries from the contract and the team list. Nothing counts until you confirm it.',
      start: 'Start the registers',
      one: 'Add one yourself',
      title: 'What they will hold',
      risk: ['Risks', 'what may happen, with its response and early sign'],
      issue: ['Issues', 'what has happened and needs settling'],
      assumption: ['Assumptions', 'what we take as true until it is checked'],
      dependency: ['Dependencies', 'what others must give us, and by when'],
      reader: 'What the project manager confirms appears here.',
      drafting: 'Deputy is drafting the first entries. They appear here as they are ready.',
    },
    panel: {
      title: { risk: 'A new risk', issue: 'A new issue', assumption: 'A new assumption', dependency: 'A new dependency' },
      correct: { risk: 'Correct the risk', issue: 'Correct the issue', assumption: 'Correct the assumption', dependency: 'Correct the dependency' },
      kind: 'What is it?',
      first: { risk: 'What could go wrong?', issue: 'What happened?', assumption: 'What do we take as true?', dependency: 'What do we need from someone else?' },
      firstMissing: 'Say it in a few words first',
      bad: 'How bad would it be?',
      badHelp: 'Press a place, or choose the words.',
      likelihood: 'How likely',
      impact: 'How much it would hurt',
      choose: 'Not said yet',
      who: { risk: 'Who watches it?', issue: 'Who settles it?', assumption: 'Who can check it?', dependency: 'Who follows it up?' },
      nobody: 'Nobody yet',
      others: 'Someone else',
      threatens: { risk: 'What does it threaten?', issue: 'What does it hold up?', assumption: 'What rests on it?', dependency: 'What waits for it?' },
      nothing: 'Nothing in the Schedule',
      by: { risk: 'Look at it again on', issue: 'Look at it again on', assumption: 'Check it by', dependency: 'Needed by' },
      party: 'Which side gives it, or needs it',
      waits: { label: 'Who waits', we_wait: 'We wait on them', they_wait: 'They wait on us' },
      more: 'More about it',
      less: 'Less',
      response: 'What we’ll do about it',
      sign: 'The first sign of it',
      cause: 'What would cause it',
      effect: 'What it would lead to',
      issueImpact: 'What it does to the project',
      action: 'What we do about it',
      restsOn: 'Where it comes from',
      needed: 'What exactly is needed',
      description: 'Anything else',
      share: { label: 'Who can see it', internal: 'Only the team', external_safe: 'Safe to share outside' },
      status: 'Where it stands',
      closedOn: 'Closed on',
      add: { risk: 'Add the risk', issue: 'Add the issue', assumption: 'Add the assumption', dependency: 'Add the dependency' },
      save: 'Save',
      added: { risk: '{label} added', issue: '{label} added', assumption: '{label} added', dependency: '{label} added' },
      /** Under that, where the entry was added and the tie to its work wasn't kept. */
      untied: 'It couldn’t be tied to “{task}”.',
      goOn: 'Go on without that',
      saved: 'Saved',
      lesson: { cost: 'Last time this cost {sum}', saving: 'Last time this saved {sum}', plain: 'An earlier project learned from this', from: 'in {project}' },
    },
    gaps: { title: 'What it lacks', all: 'Gaps', allTitle: 'What the registers lack', none: 'Nothing is missing.', not: 'Not needed here', why: 'Why not', keep: 'Save the reason', done: 'Not needed here', dismissed: 'Said to be not needed', again: 'Check it again', by: '{name}, {date}', count: plural({ one: '1 gap', other: '{count} gaps' }), some: 'None of these is needed', open: 'Open the entry' },
    log: {
      title: 'Full table',
      count: '{count} in the log',
      closed: plural({ one: '{all}, 1 of them closed', other: '{all}, {count} of them closed' }),
      /** Beside what is looked for or filtered: how much of it is on the page. */
      shown: plural({ one: '1 of {all} shown', other: '{count} of {all} shown' }),
      ways: { label: 'How to see it', table: 'Table', map: 'Map' },
      confirm: 'To confirm',
      kinds: 'Which entries',
      find: 'Find in the table',
      nothing: 'No entry says “{words}”.',
      nothingLeft: 'No entry is left with these filters.',
      clear: 'Clear',
      filter: 'Filter',
      by: { past: 'Past their date', owner: 'No one answers for them', closed: 'Closed ones too' },
      drop: 'Stop showing only: {what}',
      cell: '{label}: {column} updated',
      columns: 'Columns',
      columnsHelp: 'Columns the table shows',
      emptyColumns: 'Nothing yet in {columns}, so {these}',
      these: plural({ one: 'that column isn’t shown.', other: 'those columns aren’t shown.' }),
      chosen: plural({ one: '1 chosen', other: '{count} chosen' }),
      choose: 'Choose {name}',
      who: 'Who can see them',
      these_: 'Export these',
      letGo: 'Let them go',
      shared: { internal: 'Only the team sees them now', external_safe: 'They are safe to share outside now' },
      col: { entry: 'Entry', state: 'State', owner: 'Owner', date: 'Date', response: 'What we do', sign: 'Early sign', cause: 'Cause', effect: 'Effect', on: 'On whom', reviewed: 'Last reviewed', raised: 'Raised', tasks: 'Work it touches', sources: 'Sources', sharing: 'Who can see it' },
      late: plural({ one: '{count} day late', other: '{count} days late' }),
      /** The same of a review and of what somebody waits for, which Arabic says in the feminine. */
      lateOf: plural({ one: '{count} day late', other: '{count} days late' }),
      left: { open: 'The contract leaves open', openNote: 'Found when the contract was read. Each is settled on the Contract page.', owed: 'Owed to us in the contract', owedNote: 'What the client and others owe by the contract, with the next date.' },
      duty: { done: 'Done', not_needed: 'Not needed', late: 'Past its date', none: 'No date' },
    },
    map: { said: '{count} on the map, {attention} over the line', over: 'Over the line, a risk needs attention.', aside: 'Not on the map yet', three: 'Rated on three levels', unrated: 'Not rated', none: 'No open risk is rated yet.', at: '{likelihood}, {impact}', heard: '{name} {state}' },
  },
  ar: {
    title: 'المخاطر',
    entries: plural({ one: 'بند واحد', two: 'بندان', few: '{count} بنود', many: '{count} بندًا', other: '{count} بند' }),
    attention: plural({ zero: 'لا شيء منها بحاجة إلى انتباه', one: 'واحد منها بحاجة إلى انتباه', two: 'اثنان منها بحاجة إلى انتباه', other: 'منها {count} بحاجة إلى انتباه' }),
    alone: { needs: 'بند واحد، وهو بحاجة إلى انتباه', not: 'بند واحد، وليس بحاجة إلى انتباه' },
    toConfirm: '{count} للتأكيد',
    show: { label: 'ما يُعرض', all: 'الكل', risks: 'المخاطر', issues: 'المشكلات', relied: 'ما نعتمد عليه' },
    groups: { confirm: 'بانتظار التأكيد', answer: 'بانتظار الإجابة', past: 'تجاوزت مواعيدها', month: 'خلال شهر', later: 'لاحقًا', none: 'بلا موعد', closed: 'مغلقة' },
    due: { act: 'للتصرف بحلول {date}', review: 'المراجعة {date}', check: 'للتحقق بحلول {date}', need: 'مطلوبة بحلول {date}', give: 'يحتاجون إليها بحلول {date}' },
    undated: { act: 'بلا موعد مراجعة', review: 'بلا موعد مراجعة', check: 'بلا موعد للتحقق', need: 'بلا موعد للحاجة إليها', give: 'بلا موعد للتسليم' },
    lacks: { owner: 'بلا مسؤول', verifier: 'لم يُسمَّ من يتحقق منه' },
    asks: 'أُنجز العمل المبني عليه: هل صحّ؟',
    workDone: 'أُنجز العمل المبني عليه',
    key: { late: 'تجاوز موعده', risk: 'بحاجة إلى انتباه', open: 'مفتوح', forecast: 'بانتظار التأكيد' },
    table: 'الجدول الكامل',
    export: 'تصدير',
    add: 'إضافة',
    more: 'المزيد',
    back: 'المخاطر',
    raised: { risk: 'خطر مُسجّل {when}', issue: 'مشكلة مُسجّلة {when}', assumption: 'افتراض مُسجّل {when}', dependency: 'اعتمادية مُسجّلة {when}' },
    raisedOf: { risk: 'الخطر {label}، مُسجّل {when}', issue: 'المشكلة {label}، مُسجّلة {when}', assumption: 'الافتراض {label}، مُسجّل {when}', dependency: 'الاعتمادية {label}، مُسجّلة {when}' },
    unconfirmed: { risk: 'خطر بانتظار التأكيد', issue: 'مشكلة بانتظار التأكيد', assumption: 'افتراض بانتظار التأكيد', dependency: 'اعتمادية بانتظار التأكيد' },
    when: { today: 'اليوم', on: 'في {date}' },
    nothing: 'لا شيء هنا بحاجة إلى أحد الآن.',
    choose: 'اختيار بند لقراءته.',
    noneOf: { all: 'لا بنود بعد.', risks: 'لا مخاطر بعد.', issues: 'لا مشكلات بعد.', assumptions: 'لا افتراضات بعد.', dependencies: 'لا اعتماديات بعد.', relied: 'لا شيء نعتمد عليه بعد.', confirm: 'لا شيء بانتظار التأكيد.' },
    noneEver: { all: 'لم يُسجَّل أي بند.', risks: 'لم يُسجَّل أي خطر.', issues: 'لم تُسجَّل أي مشكلة.', assumptions: 'لم يُسجَّل أي افتراض.', dependencies: 'لم تُسجَّل أي اعتمادية.', relied: 'لم يُسجَّل شيء نعتمد عليه.', confirm: 'لا شيء بانتظار التأكيد.' },
    ahead: {
      by: 'مطلوبة بحلول {date}:',
      wasBy: 'كانت مطلوبة بحلول {date}:',
      again: 'وإذا استغرق ذلك {long} مجددًا، تكتمل «{task}» في {then} بدلًا من {now}.',
      same: 'وإذا استغرق ذلك {long} مجددًا، يبقى موعد اكتمال «{task}» في {now}.',
      week: 'وإذا تأخر ذلك أسبوعًا، تكتمل «{task}» في {then} بدلًا من {now}.',
      weekSame: 'وإذا تأخر ذلك أسبوعًا، يبقى موعد اكتمال «{task}» في {now}.',
      goLive: { stays: 'ولا يتغيّر موعد التشغيل.', moves: 'وينتقل التشغيل من {from} إلى {to}.' },
      review: 'المراجعة التالية في {date}.',
      wasReview: 'كان موعد المراجعة في {date}.',
      check: 'موعد التحقق منه {date}.',
      wasCheck: 'كان موعد التحقق منه {date}.',
      need: 'نحتاج إليها بحلول {date}.',
      wasNeed: 'كنا نحتاج إليها بحلول {date}.',
      give: 'يحتاجون إليها منا بحلول {date}.',
      wasGive: 'كانوا يحتاجون إليها منا بحلول {date}.',
      rests: 'العمل المبني عليه:',
      waits: 'العمل الذي ينتظرها:',
      held: 'أُنجز العمل المبني عليه.',
      heldIn: 'أُنجز العمل المبني عليه:',
    },
    wait: { onTime: 'إذا وصلت بحلول {date}', again: 'إذا استغرقت {long} مجددًا', week: 'إذا تأخرت أسبوعًا', starts: 'يبدأ في {date}', long: '{Long}' },
    needed: 'الموعد المطلوب',
    report: 'التقرير التالي',
    message: { to: 'رسالة إلى {name}', client: 'رسالة إلى العميل', who: 'العميل', how: 'تُكتب من السجل، وعليك قراءتها وإرسالها.' },
    letter: {
      subject: 'مطلوب بحلول {date}: {title}',
      subjectUndated: 'ما زال مطلوبًا: {title}',
      line: 'نحتاج من جانبكم إلى ما يلي بحلول {date}:',
      late: 'كنا نحتاج من جانبكم إلى ما يلي بحلول {date}، وما زلنا نحتاج إليه:',
      undated: 'نحتاج من جانبكم إلى ما يلي:',
      task: 'وعملنا على «{task}» متوقف عليه.',
      end: 'متى نتوقع وصوله؟',
    },
    does: { risk: 'ما الذي نفعله', issue: 'ما الذي نفعله', assumption: 'من يتحقق منه', dependency: 'ممن ننتظرها', watched: 'من يتابعه' },
    noResponse: 'بلا استجابة بعد',
    noAction: 'لم يتقرر شيء بعد',
    owner: '{name}، المسؤول',
    sign: 'العلامة المبكرة',
    waiting: { we_wait: 'ننتظرها من {name}', they_wait: 'ينتظرها منا {name}', we_wait_none: 'لم يُسمَّ بعد من ننتظرها منه', they_wait_none: 'لم يُسمَّ بعد من ينتظرها منا' },
    giveOwner: 'تعيين مسؤول',
    giveChecker: 'تحديد من يتحقق منه',
    whoOwns: 'من يتابعه؟',
    whoChecks: 'من يتحقق منه؟',
    ownerGiven: 'المتابعة الآن لدى {name}',
    checkerGiven: 'التحقق الآن لدى {name}',
    ownerFailed: '«{entry}»: كان المطلوب إسناد متابعته إلى {name}.',
    checkerFailed: '«{entry}»: كان المطلوب إسناد التحقق منه إلى {name}.',
    changedFirst: 'غيّر شخص آخر هذا البند قبل ذلك، فلم يُحفظ هذا.',
    stands: 'الوضع اليوم',
    said: {
      still: 'ما زال مرجّحًا، سُجّل اليوم',
      happened: 'وقع. ستُصاغ له مشكلة',
      closed: 'أُغلق اليوم',
      resolved: 'حُلّت اليوم',
      confirmed: 'جرى التحقق منه، وقد صحّ',
      proved_wrong: 'ثبت خطؤه اليوم',
      met: 'وصلت إلينا',
      given: 'وصلت إليهم',
      dropped: 'أُسقطت اليوم',
      open: 'أُعيد فتحه',
    },
    closedNow: { closed: 'أُغلق في {date}.', happened: 'وقع في {date}.', resolved: 'حُلّت في {date}.', confirmed: 'تم التحقق منه في {date}، وقد صحّ.', proved_wrong: 'ثبت خطؤه في {date}.', met: 'وصلت في {date}.', dropped: 'أُسقطت في {date}.' },
    becameIssue: 'المشكلة التي نشأت عنه، بانتظار التأكيد',
    stillMoves: 'إجابة «ما زال مرجّحًا» تنقل المراجعة إلى {date}، موعد تقرير التقدم التالي.',
    stillAsks: 'متى المراجعة التالية؟',
    note: { label: 'تفاصيل أخرى (اختيارية)', help: 'تبقى على البند.' },
    rating: { title: 'الاحتمال والأثر', none: 'لم يُقدَّر بعد', three: 'مُقدَّر على ثلاثة مستويات: الاحتمال {likelihood}، والأثر {impact}', saved: 'حُفظ التقدير' },
    date: { review: 'موعد المراجعة', check: 'موعد التحقق منه', need: 'الموعد الذي نحتاج إليها فيه', give: 'الموعد الذي يحتاجون إليها فيه', saved: 'حُفظ الموعد', passed: 'مضى' },
    tied: {
      title: 'ما يرتبط به',
      task: { risk: 'يهدّدها هذا الخطر', issue: 'تعطّلها هذه المشكلة', assumption: 'مبنية على هذا الافتراض', dependency: 'تنتظر هذه الاعتمادية' },
      became: 'ما صار إليه',
      came: 'ما نشأ عنه',
      due: 'الموعد {date}',
      dueOr: 'الموعد {date}، ولم يُحسم',
      question: 'سؤال إلى {name}، في العقد',
      questionAny: 'سؤال إلى العميل، في العقد',
      way: 'طريقة للتعثّر، في «غرفة التمرين»',
      entry: '{kind}، {state}',
    },
    record: { title: 'مصدره', checkin: 'تقدير {name} في {date}', lesson: 'ما تعلّمه مشروع {project}', reviewed: 'آخر مراجعة في {date}', closed: 'الإغلاق في {date}', why: 'سبب صياغته', about: 'تفاصيل أخرى', external: 'آمن للمشاركة خارج الفريق' },
    correct: 'تصحيح',
    aside: 'استبعاد',
    comments: 'التعليقات',
    commented: 'أُضيف التعليق',
    decide: 'اتخاذ قرار في هذه المشكلة',
    confirm: 'تأكيد',
    notThis: 'ليس هذا',
    confirmed: 'أُكّد برقم {label}',
    asideDone: 'استُبعد',
    confirmAll: plural({ one: 'تأكيده', two: 'تأكيد البندين', few: 'تأكيد البنود الـ{count}', many: 'تأكيد البنود الـ{count}', other: 'تأكيد البنود الـ{count}' }),
    changedNow: 'غيّر شخص آخر هذا البند قبل لحظات. يظهر هنا كما هو الآن، ويمكن إعادة المحاولة.',
    changedSome: 'غيّر شخص آخر أحد هذه البنود قبل لحظات. تظهر هنا كما هي الآن، ويمكن إعادة المحاولة.',
    allConfirmed: plural({ one: 'أُكّد بند واحد', two: 'أُكّد بندان', few: 'أُكّدت {count} بنود', many: 'أُكّد {count} بندًا', other: 'أُكّد {count} بند' }),
    asidePanel: { title: 'استبعاد البند', body: 'يخرج البند من كل القوائم والأعداد والملفات المصدّرة، ويبقى السبب في سجل المشروع. ويمكن إغلاق الخطر الذي لم يعد مهمًا بدلًا من استبعاده، فيبقى في السجل.', reason: 'السبب', save: 'استبعاد البند' },
    change: { title: 'تعديل مقترح', titleMany: 'تعديلات مقترحة، وعددها {count}', now: 'الآن', to: 'المقترح', apply: 'إجراء التعديل', not: 'إبقاؤه كما هو', stale: 'تغيّر البند بعد اقتراح هذا التعديل.', aside: 'استبعاد هذا البند', applied: 'جرى التعديل', left: 'بقي كما هو' },
    first: {
      body: 'تُؤلَّف البنود الأولى من العقد وقائمة الفريق، ويصوغ النائب الباقي. ولا يُحتسب شيء قبل تأكيدك له.',
      plain: 'تُؤلَّف البنود الأولى من العقد وقائمة الفريق. ولا يُحتسب شيء قبل تأكيدك له.',
      start: 'بدء السجلات',
      one: 'إضافة بند يدويًا',
      title: 'ما ستضمه السجلات',
      risk: ['المخاطر', 'ما قد يقع، مع الاستجابة والعلامة المبكرة'],
      issue: ['المشكلات', 'ما وقع ويحتاج إلى حل'],
      assumption: ['الافتراضات', 'ما نفترض صحته إلى أن يُتحقق منه'],
      dependency: ['الاعتماديات', 'ما ننتظره من الآخرين، وموعده'],
      reader: 'يظهر هنا ما تؤكده إدارة المشروع.',
      drafting: 'يصوغ النائب البنود الأولى الآن، وتظهر هنا حال جاهزيتها.',
    },
    panel: {
      title: { risk: 'خطر جديد', issue: 'مشكلة جديدة', assumption: 'افتراض جديد', dependency: 'اعتمادية جديدة' },
      correct: { risk: 'تصحيح الخطر', issue: 'تصحيح المشكلة', assumption: 'تصحيح الافتراض', dependency: 'تصحيح الاعتمادية' },
      kind: 'ما نوع البند؟',
      first: { risk: 'ما الذي قد يتعثّر؟', issue: 'ما الذي وقع؟', assumption: 'ما الذي نفترض صحته؟', dependency: 'ما الذي نحتاج إليه من غيرنا؟' },
      firstMissing: 'المطلوب أولًا وصفه في كلمات قليلة',
      bad: 'ما مدى خطورته؟',
      badHelp: 'الاختيار بالضغط على موضع في المربع أو من القائمتين.',
      likelihood: 'الاحتمال',
      impact: 'الأثر',
      choose: 'لم يُحدَّد بعد',
      who: { risk: 'من يتابعه؟', issue: 'من يحلّها؟', assumption: 'من يتحقق منه؟', dependency: 'من يتابعها؟' },
      nobody: 'لا أحد بعد',
      others: 'شخص آخر',
      threatens: { risk: 'ما الذي يهدده؟', issue: 'ما الذي تعطّله؟', assumption: 'ما العمل المبني عليه؟', dependency: 'ما العمل الذي ينتظرها؟' },
      nothing: 'لا شيء في الجدول الزمني',
      by: { risk: 'موعد المراجعة', issue: 'موعد المراجعة', assumption: 'موعد التحقق منه', dependency: 'مطلوبة بحلول' },
      party: 'الطرف الذي يقدّمها أو يحتاج إليها',
      waits: { label: 'من ينتظر', we_wait: 'ننتظرهم', they_wait: 'ينتظروننا' },
      more: 'تفاصيل أخرى',
      less: 'إخفاء التفاصيل',
      response: 'ما سنفعله حياله',
      sign: 'أول علامة عليه',
      cause: 'ما قد يسبّبه',
      effect: 'ما قد يؤدي إليه',
      issueImpact: 'أثرها في المشروع',
      action: 'ما نفعله حيالها',
      restsOn: 'ما يستند إليه',
      needed: 'المطلوب تحديدًا',
      description: 'ملاحظات أخرى',
      share: { label: 'من يراه', internal: 'الفريق فقط', external_safe: 'آمن للمشاركة خارجيًا' },
      status: 'وضعه',
      closedOn: 'تاريخ الإغلاق',
      add: { risk: 'إضافة الخطر', issue: 'إضافة المشكلة', assumption: 'إضافة الافتراض', dependency: 'إضافة الاعتمادية' },
      save: 'حفظ',
      added: { risk: 'أُضيف الخطر {label}', issue: 'أُضيفت المشكلة {label}', assumption: 'أُضيف الافتراض {label}', dependency: 'أُضيفت الاعتمادية {label}' },
      untied: 'لكن تعذّر ربط هذا البند بالمهمة «{task}».',
      goOn: 'المتابعة دون الربط',
      saved: 'حُفظ',
      lesson: { cost: 'كلّف هذا في المرة السابقة {sum}', saving: 'وفّر هذا في المرة السابقة {sum}', plain: 'لمشروع سابق درس في هذا', from: 'في {project}' },
    },
    gaps: { title: 'ما ينقصه', all: 'النواقص', allTitle: 'ما ينقص السجلات', none: 'لا شيء ناقص.', not: 'غير مطلوب هنا', why: 'السبب', keep: 'حفظ السبب', done: 'غير مطلوب هنا', dismissed: 'ما اعتُبر غير مطلوب', again: 'إعادة التحقق منه', by: '{name}، {date}', count: plural({ one: 'نقص واحد', two: 'نقصان', few: '{count} نواقص', many: '{count} نقصًا', other: '{count} نقص' }), some: 'لا شيء من هذا مطلوب', open: 'فتح البند' },
    log: {
      title: 'الجدول الكامل',
      count: '{count} في السجل',
      closed: plural({ one: '{all}، واحد منها مغلق', two: '{all}، اثنان منها مغلقان', few: '{all}، {count} منها مغلقة', many: '{all}، {count} منها مغلقة', other: '{all}، {count} منها مغلقة' }),
      shown: plural({ zero: 'لا يظهر أي بند من {all}', one: 'يظهر بند واحد من {all}', two: 'يظهر بندان من {all}', few: 'تظهر {count} بنود من {all}', many: 'يظهر {count} بندًا من {all}', other: 'يظهر {count} بند من {all}' }),
      ways: { label: 'طريقة العرض', table: 'جدول', map: 'خريطة' },
      confirm: 'بانتظار التأكيد',
      kinds: 'أي البنود',
      find: 'بحث في الجدول',
      nothing: 'لا بند يرد فيه «{words}».',
      nothingLeft: 'لا بند يطابق عوامل التصفية هذه.',
      clear: 'مسح',
      filter: 'تصفية',
      by: { past: 'ما تجاوز موعده', owner: 'ما ليس له مسؤول', closed: 'المغلقة أيضًا' },
      drop: 'إلغاء التصفية: {what}',
      cell: '{label}: حُدّثت خانة {column}',
      columns: 'الأعمدة',
      columnsHelp: 'الأعمدة الظاهرة في الجدول',
      emptyColumns: 'لا شيء بعد في {columns}، {these}',
      these: plural({ one: 'فلا يظهر عموده.', two: 'فلا يظهر عموداهما.', other: 'فلا تظهر أعمدتها.' }),
      chosen: plural({ one: 'بند واحد محدد', two: 'بندان محددان', few: '{count} بنود محددة', many: '{count} بندًا محددًا', other: '{count} بند محدد' }),
      choose: 'تحديد {name}',
      who: 'من يراها',
      these_: 'تصدير هذه',
      letGo: 'إلغاء التحديد',
      shared: { internal: 'يراها الفريق فقط الآن', external_safe: 'أصبحت آمنة للمشاركة خارجيًا' },
      col: { entry: 'البند', state: 'الحالة', owner: 'المسؤول', date: 'الموعد', response: 'ما نفعله', sign: 'العلامة المبكرة', cause: 'السبب', effect: 'النتيجة', on: 'على مَن', reviewed: 'آخر مراجعة', raised: 'التسجيل', tasks: 'العمل المتأثر', sources: 'المصادر', sharing: 'من يراه' },
      late: plural({ one: 'متأخر يومًا واحدًا', two: 'متأخر يومين', few: 'متأخر {count} أيام', many: 'متأخر {count} يومًا', other: 'متأخر {count} يوم' }),
      lateOf: plural({ one: 'متأخرة يومًا واحدًا', two: 'متأخرة يومين', few: 'متأخرة {count} أيام', many: 'متأخرة {count} يومًا', other: 'متأخرة {count} يوم' }),
      left: { open: 'ما تركه العقد مفتوحًا', openNote: 'مما ظهر عند قراءة العقد. ويُحسم كل منها في صفحة العقد.', owed: 'ما لنا في العقد', owedNote: 'ما على العميل وغيره بموجب العقد، مع موعده التالي.' },
      duty: { done: 'أُنجز', not_needed: 'غير مطلوب', late: 'تجاوز موعده', none: 'بلا موعد' },
    },
    map: { said: 'على الخريطة {count}، منها {attention} فوق الخط', over: 'ما فوق الخط بحاجة إلى انتباه.', aside: 'ليست على الخريطة بعد', three: 'مُقدَّر على ثلاثة مستويات', unrated: 'لم يُقدَّر', none: 'لم يُقدَّر أي خطر مفتوح بعد.', at: '{likelihood}، {impact}', heard: '{name} {state}' },
  },
} as const satisfies Record<Locale, unknown>;

const opening = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const within = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const ALONE = { en: ['one', 'two'], ar: [] } as const;

/** Words for a reader on a day: a date says its year only when it isn't this one's. */
/** The kinds of the table, by the names the list calls them. */
const PLURAL = { risk: 'risks', issue: 'issues', assumption: 'assumptions', dependency: 'dependencies' } as const;

export function riskPageWords(locale: Locale, today: string) {
  const w = words[locale];
  const near = (on: string) => !today || on.slice(0, 4) === today.slice(0, 4);
  const day = (on: string) => formatDate(locale, on, near(on) ? 'dayMonth' : 'long');
  const shortDay = (on: string) => formatDate(locale, on, near(on) ? 'short' : 'medium');
  const count = (n: number) => formatNumber(locale, n);
  const when = (on: string) => (on === today ? w.when.today : interpolate(w.when.on, { date: day(on) }));
  /** A stretch of days as a person says it: "seven weeks", "9 days". */
  const long = (days: number) => {
    const weeks = days % 7 === 0;
    const n = weeks ? days / 7 : days;
    if (locale === 'ar') {
      const noun = weeks ? { one: 'أسبوعًا واحدًا', two: 'أسبوعين', few: 'أسابيع', many: 'أسبوعًا', other: 'أسبوع' } : { one: 'يومًا واحدًا', two: 'يومين', few: 'أيام', many: 'يومًا', other: 'يوم' };
      return n <= 2 ? (n === 1 ? noun.one : noun.two) : `${secondCount('ar', n, 'masculine')}\u00a0${pluralise('ar', noun, n)}`;
    }
    return `${n <= 2 ? ALONE.en[n - 1]! : secondCount('en', n)}\u00a0${weeks ? 'week' : 'day'}${n === 1 ? '' : 's'}`;
  };
  // A check is masculine in Arabic; a review and a dependency are feminine.
  const pastBy = (what: DateIsFor, days: number) => pluralise(locale, what === 'check' ? w.log.late : w.log.lateOf, days);
  return {
    ...w,
    day,
    shortDay,
    when,
    long,
    inHand: (all: number, attention: number) => all === 1 && w.alone ? (attention ? w.alone.needs : w.alone.not) : `${pluralise(locale, w.entries, all)}${locale === 'ar' ? '، ' : ', '}${attention === 0 ? w.attention.zero : pluralise(locale, w.attention, attention, { count: count(attention) })}`,
    /** An entry's date with how long ago that was, and what it lacks: "To check by 1 March, 9 days late", "No owner". */
    entryNote: (e: { lacks: 'owner' | 'verifier' | null; on: string | null; for: DateIsFor; /** How many days ago the date was. */ past: number; asks: boolean }): SlipBit[][] => {
      const said = opening(e.asks ? w.workDone : e.on ? interpolate(w.due[e.for], { date: day(e.on) }) : w.undated[e.for]);
      const late = !e.asks && e.past > 0 ? pastBy(e.for, e.past) : null;
      return [late ? [{ words: said + (locale === 'ar' ? '، ' : ', ') }, { words: late, strong: true, late: true }] : [{ words: said }], ...(e.lacks ? [[{ words: w.lacks[e.lacks] }]] : [])];
    },
    /** How long ago the day was that something was to be checked, looked at, or here by: "9 days late". */
    pastBy,
    about: (kind: LogKind, label: string | null, raisedOn: string) => interpolate(label ? w.raisedOf[kind] : w.raised[kind], { label: label ?? '', when: when(raisedOn) }),
    ownerOf: (name: string) => interpolate(w.owner, { name: isolateName(locale, name) }),
    waitsOn: (direction: 'we_wait' | 'they_wait', name: string | null) => (name ? interpolate(w.waiting[direction], { name: isolateName(locale, name) }) : w.waiting[`${direction}_none`]),
    /** What waiting as long as last time does to the work, and to go-live; without `days`, what a week does. */
    again: (at: { days: number | null; task: string; now: string; then: string; goLive: { from: string; to: string } | null }) =>
      `${interpolate(at.days === null ? (at.then === at.now ? w.ahead.weekSame : w.ahead.week) : at.then === at.now ? w.ahead.same : w.ahead.again, { long: long(at.days ?? 7), task: isolateName(locale, at.task), then: day(at.then), now: day(at.now) })}${at.goLive ? ` ${at.goLive.from === at.goLive.to ? w.ahead.goLive.stays : interpolate(w.ahead.goLive.moves, { from: day(at.goLive.from), to: day(at.goLive.to) })}` : ''}`,
    onTime: (on: string) => interpolate(w.wait.onTime, { date: day(on) }),
    takesAgain: (days: number) => interpolate(w.wait.again, { long: long(days) }),
    longAlone: (days: number) => opening(long(days)),
    startsOn: (on: string) => interpolate(w.wait.starts, { date: day(on) }),
    messageTo: (person: string | null) => (person ? interpolate(w.message.to, { name: isolateName(locale, firstName(person)) }) : w.message.client),
    questionFor: (person: string | null) => (person ? interpolate(w.tied.question, { name: isolateName(locale, firstName(person)) }) : w.tied.questionAny),
    /** When a tied task is due: both days while the contract gives two, and the contract's own with the working day before it where that is a day off. */
    taskDue: ({ due, off }: DatedTask, or: string | null) =>
      due ? interpolate(or && or !== due ? w.tied.dueOr : w.tied.due, { date: off && !or ? dayOffText(locale, off, { day }) : bothDays(locale, due, or, { day }) }) : null,
    /** An entry this one is tied to: "Dependency, no owner", "Risk, Yousef Karim". */
    tiedAs: (kind: string, at: { lacks: 'owner' | 'verifier' | null; owner: string | null; status: string }) => interpolate(w.tied.entry, { kind, state: at.lacks ? within(w.lacks[at.lacks]) : at.owner ? isolateName(locale, at.owner) : within(at.status) }),
    /** How an entry ended, and when: "Resolved on 2 March." */
    closedAs: (status: string, on: string) => interpolate((w.closedNow as Record<string, string>)[status] ?? w.closedNow.closed, { date: day(on) }),
    confirmAllOf: (n: number) => pluralise(locale, w.confirmAll, n),
    allConfirmedOf: (n: number) => pluralise(locale, w.allConfirmed, n),
    changesOf: (n: number) => (n === 1 ? w.change.title : interpolate(w.change.titleMany, { count: count(n) })),
    gapsOf: (n: number) => pluralise(locale, w.gaps.count, n),
    chosenOf: (n: number) => pluralise(locale, w.log.chosen, n),
    /** How much the log holds, and how much of it is closed, which the table leaves out until it is asked for. */
    inLog: (n: number, closed: number) => {
      const all = interpolate(w.log.count, { count: count(n) });
      return closed ? pluralise(locale, w.log.closed, closed, { all }) : all;
    },
    shownOf: (n: number, all: number) => pluralise(locale, w.log.shown, n, { all: count(all) }),
    confirmOf: (n: number) => interpolate(w.toConfirm, { count: count(n) }),
    /** What a list or a table says of a kind that it holds none of. */
    noneIn: (kind: keyof typeof w.noneOf | keyof typeof PLURAL, archived: boolean) => (archived ? w.noneEver : w.noneOf)[kind in PLURAL ? PLURAL[kind as keyof typeof PLURAL] : (kind as keyof typeof w.noneOf)],
    hiddenColumns: (columns: readonly string[]) => interpolate(w.log.emptyColumns, { columns: joinList(locale, columns.map((c) => (locale === 'en' ? c.toLowerCase() : c))), these: pluralise(locale, w.log.these, columns.length) }),
    mapSaid: (all: number, attention: number) => interpolate(w.map.said, { count: count(all), attention: count(attention) }),
    lessonSaid: (cost: { kind: 'cost' | 'saving'; sum: string } | null) => (cost ? interpolate(w.panel.lesson[cost.kind], { sum: cost.sum }) : w.panel.lesson.plain),
    people: (list: readonly string[]) => names(locale, list),
    person: (name: string) => personName(locale, name),
  };
}
export type RiskPageWords = ReturnType<typeof riskPageWords>;

/**
 * The letter that asks for what a dependency is waiting for, in the contract's language: from the entry's own words, its
 * date and the work that waits. A person reads it, changes it and sends it.
 */
export function dependencyLetter(language: Locale, today: string, to: string | null, about: { title: string; neededBy: string | null; task: string | null }): { subject: string; body: string } {
  const w = words[language].letter;
  const greeting = to ? (language === 'ar' ? `مرحبًا ${personName('ar', firstName(to))}،` : `Hello ${firstName(to)},`) : language === 'ar' ? 'مرحبًا،' : 'Hello,';
  const title = about.title.trim().replace(/\.$/, '');
  const date = about.neededBy ? formatDate(language, about.neededBy, 'long') : '';
  return {
    subject: interpolate(about.neededBy ? w.subject : w.subjectUndated, { date, title }),
    body: [greeting, interpolate(about.neededBy ? (about.neededBy < today ? w.late : w.line) : w.undated, { date }), title, ...(about.task ? [interpolate(w.task, { task: about.task })] : []), w.end, language === 'ar' ? 'شكرًا،' : 'Thank you,'].join('\n\n'),
  };
}
