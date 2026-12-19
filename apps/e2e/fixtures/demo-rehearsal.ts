/**
 * HAND-WRITTEN stand-in for Deputy's `rehearse_failures` on the Qamar patient portal (docs/foresight.md
 * sections 7.3 and 14.2): the four ways of section 7.3, each citing its signs and their fixed options by
 * the numbers the request gives them, found by the records' own names, which read the same in English
 * and Arabic; and a fifth way holding "six weeks", which no sign holds, for code to drop. Written by us,
 * never model output, and labelled hand-written wherever it shows.
 */
import type { AiRequest } from '@almodeer/ai';

type Words = { en: string; ar: string };
type Way = { title: Words; how: Words; signs: string[]; changes: { text: Words; moves: Words; refs: string[]; tries: string; trySign: string | null }[] };

/** The signs and options of a request, as its documents number them. */
function numbered(documents: string) {
  const signs = [...documents.matchAll(/^(S\d+): (.*)$/gm)].map((m) => ({ ref: m[1]!, words: m[2]! }));
  const options = [...documents.matchAll(/^(O\d+) \(for (S\d+)\): (.*)$/gm)].map((m) => ({ ref: m[1]!, sign: m[2]!, words: m[3]!, tries: /\[time machine: (\w+)\]/.exec(m[3]!)?.[1] ?? null }));
  return { signs, options };
}

export function demoRehearsal(request: AiRequest<unknown>): unknown {
  const { signs, options } = numbered(request.documents);
  const language = /Write in Arabic/.test(request.instruction) ? 'ar' : 'en';
  const sign = (...phrases: (string | RegExp)[]) => signs.find((s) => phrases.every((p) => (typeof p === 'string' ? s.words.includes(p) : p.test(s.words))))?.ref ?? null;
  const option = (signRef: string | null, n: number) => (signRef ? options.filter((o) => o.sign === signRef)[n] : undefined);
  const tries = (signRef: string | null, n: number) => {
    const o = option(signRef, n);
    return o?.tries ? { tries: o.tries, trySign: signRef } : { tries: 'none', trySign: null };
  };
  const change = (signRef: string | null, n: number, text: Words, moves: Words) => {
    const o = option(signRef, n);
    return o ? [{ text, moves, refs: [o.ref], ...tries(signRef, n) }] : [];
  };

  const review = sign('Client review of the design');
  const accepted = sign('Solution design accepted');
  const approval = sign('hosting company');
  const lesson = sign('Hosting approval took seven weeks');
  const holidays = sign(/public holidays|العطل الرسمية/);
  const testing = sign('Release for user acceptance testing', /22 June|٢٢ يونيو|22 يونيو/);

  const ways: Way[] = [];
  const design = [review, accepted].filter((x): x is string => x !== null);
  if (design.length > 0) {
    ways.push({
      title: { en: 'Design acceptance slips and takes the build with it.', ar: 'يتأخر قبول التصميم فيتأخر معه البناء.' },
      how: {
        en: 'The client’s review of the design sits on the critical path, and the milestone it leads to has no room before its date. Every week it waits, the build waits too.',
        ar: 'مراجعة العميل للتصميم على المسار الحرج، ولا هامش قبل موعد المعلم الذي تقود إليه. وكل أسبوع تنتظره ينتظره البناء أيضًا.',
      },
      signs: design,
      changes: [
        ...change(review, 0, { en: 'Agree the review dates in writing now', ar: 'الاتفاق على مواعيد المراجعة كتابيًا الآن' }, { en: 'Moves the review onto agreed dates', ar: 'يثبّت المراجعة على مواعيد متفق عليها' }),
        ...change(review, 2, { en: 'Start the build work that does not wait on the review', ar: 'البدء بأعمال البناء التي لا تنتظر المراجعة' }, { en: 'Moves the build earlier', ar: 'يقدّم البناء' }),
        ...change(accepted, 2, { en: 'Raise the milestone with the sponsor now', ar: 'عرض المعلم على الراعي الآن' }, { en: 'Costs a conversation with the sponsor', ar: 'يتطلب حديثًا مع الراعي' }),
      ].slice(0, 3),
    });
  }
  const hosting = [approval, lesson].filter((x): x is string => x !== null);
  if (hosting.length > 0) {
    ways.push({
      title: { en: 'Hosting approval takes weeks, not days.', ar: 'تستغرق الموافقة على الاستضافة أسابيع لا أيامًا.' },
      how: lesson
        ? {
            en: 'The written approval of the hosting company is needed soon with nothing recorded since it was raised, and an earlier project with the same client waited seven weeks for it.',
            ar: 'الموافقة الكتابية على شركة الاستضافة مطلوبة قريبًا ولم يُسجَّل شيء منذ رُصدت، وقد انتظرها مشروع سابق مع العميل نفسه سبعة أسابيع.',
          }
        : {
            en: 'The written approval of the hosting company is needed soon, with nothing recorded since it was raised.',
            ar: 'الموافقة الكتابية على شركة الاستضافة مطلوبة قريبًا، ولم يُسجَّل شيء منذ رُصدت.',
          },
      signs: hosting,
      changes: [
        ...change(approval, 0, { en: 'Ask the client for word on the approval now', ar: 'طلب إفادة من العميل عن الموافقة الآن' }, { en: 'Moves the approval onto a date', ar: 'يضع الموافقة على موعد' }),
        ...change(approval, 1, { en: 'Hold the production environment in the time machine', ar: 'إيقاف بيئة الإنتاج في آلة الزمن' }, { en: 'Shows what moves if the approval is late', ar: 'يبيّن ما يتحرك إن تأخرت الموافقة' }),
        ...change(lesson, 0, { en: 'Make the earlier project’s lesson a risk', ar: 'تحويل درس المشروع السابق إلى خطر' }, { en: 'Costs an owner and a response', ar: 'يتطلب مالكًا واستجابة' }),
      ].slice(0, 3),
    });
  }
  if (holidays) {
    ways.push({
      title: { en: 'Public holidays shorten the build without anyone noticing.', ar: 'تقصّر العطل الرسمية مدة البناء دون أن ينتبه أحد.' },
      how: {
        en: 'The contract leaves public holidays out of working days, and the project calendar has none entered. Every date after them is earlier than it can be.',
        ar: 'يستثني العقد العطل الرسمية من أيام العمل، ولا عطلة مُدخلة في تقويم المشروع. فكل موعد بعدها أبكر مما يمكن.',
      },
      signs: [holidays],
      changes: [
        ...change(holidays, 0, { en: 'Enter the holidays in the project calendar', ar: 'إدخال العطل في تقويم المشروع' }, { en: 'Moves every later date to where it can be', ar: 'ينقل كل موعد لاحق إلى حيث يمكن أن يكون' }),
        ...change(holidays, 1, { en: 'Try the holidays in the time machine', ar: 'تجربة العطل في آلة الزمن' }, { en: 'Shows which dates move', ar: 'يبيّن المواعيد التي تتحرك' }),
      ],
    });
  }
  if (testing) {
    ways.push({
      title: { en: 'Testing starts on the wrong one of its two dates.', ar: 'يبدأ الاختبار في الموعد الخطأ من موعديه.' },
      how: {
        en: 'The contract gives the testing release two dates, and which governs is still open with the client.',
        ar: 'يحدد العقد لإصدار الاختبار موعدين، وما زال أيّهما يسري مفتوحًا مع العميل.',
      },
      signs: [testing],
      changes: [
        ...change(testing, 0, { en: 'Ask the client which date governs, in writing', ar: 'سؤال العميل كتابيًا عن الموعد الذي يسري' }, { en: 'Settles the date the testing release is planned for', ar: 'يحسم الموعد الذي يُخطَّط له إصدار الاختبار' }),
        { text: { en: 'Plan for the earlier date until it is settled', ar: 'التخطيط للموعد الأبكر إلى أن يُحسم' }, moves: { en: 'Keeps the earlier date safe', ar: 'يحمي الموعد الأبكر' }, refs: [testing], tries: 'none', trySign: null },
      ],
    });
  }
  // The fixture's fifth way: "six weeks" is in none of its signs, so code drops it.
  if (approval) {
    ways.push({
      title: { en: 'The hosting company is approved six weeks late.', ar: 'تتأخر الموافقة على شركة الاستضافة ستة أسابيع.' },
      how: { en: 'The approval arrives six weeks after it is needed.', ar: 'تصل الموافقة بعد ستة أسابيع من موعد الحاجة إليها.' },
      signs: [approval],
      changes: [
        ...change(approval, 0, { en: 'Ask for word now', ar: 'طلب إفادة الآن' }, { en: 'Moves the approval onto a date', ar: 'يضع الموافقة على موعد' }),
        ...change(approval, 1, { en: 'Hold the task in the time machine', ar: 'إيقاف المهمة في آلة الزمن' }, { en: 'Shows what moves', ar: 'يبيّن ما يتحرك' }),
      ],
    });
  }
  const pick = (w: Words) => w[language];
  return {
    ways: ways.map((w) => ({
      title: pick(w.title),
      how: pick(w.how),
      signs: w.signs,
      changes: w.changes.map((c) => ({ text: pick(c.text), moves: pick(c.moves), refs: c.refs, tries: c.tries, trySign: c.trySign })),
    })),
  };
}

export const DEMO_REHEARSAL = { rehearse_failures: demoRehearsal };
