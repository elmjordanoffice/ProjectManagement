/* eslint-disable */ /* Built by docs/ui/kit/roles/build.mjs; change the modules, not this file. */
(() => {
  // docs/ui/kit/lib/env.mjs
  var env = { lang: "en", rtl: false, size: "desktop", width: 1440, content: 1064, wide: true, look: "light", scale: 1, rail: false };
  var nameLines = () => env.scale >= 1.6 ? 4 : env.scale > 1.15 ? 3 : 2;
  var TOGETHER = /(\d) (?=(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|ريال|(?:or|أو) \d))|(Clause|البند|SAR|(?<=\d[ \u00a0])(?:or|أو)|(?<=Annex )B,|(?<=Annex\u00a0)B,) (?=[\dBM])|(Annex|الملحق) (?=[AB]\b)|(اكتمل|done|Done) (?=\d+%|\u2066)/g;
  var keep = (s2) => typeof s2 === "string" ? s2.replace(TOGETHER, (_, a, b, c, d) => `${a ?? b ?? c ?? d} `).replace(/What if…/g, "What if…").replace(/ماذا لو…/g, "ماذا لو…").replace(/Go-live/g, "Go-⁠live").replace(/go-live/g, "go-⁠live") : s2;
  var L = (en, ar3) => keep(env.lang === "ar" ? ar3 : en);
  var percent = (n) => env.lang === "ar" ? `⁦${n}%⁩` : `${n}%`;
  var phone = () => env.size === "phone";
  var narrow = () => phone() && env.width < 360;
  var esc = (s2) => String(s2).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  var typed = (s2, lang = "en") => `<bdi lang="${lang}">${s2}</bdi>`;
  var DAY = 864e5;
  var day = (iso2) => Math.round(Date.parse(`${iso2}T00:00Z`) / DAY);
  var iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  var between = (a, b) => day(b) - day(a);
  var MONTHS = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    short: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
  };
  var WEEK = { en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], ar: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] };
  var month = (m, short = true) => (env.lang === "ar" ? MONTHS.ar : short ? MONTHS.short : MONTHS.en)[m];
  var date = (s2, short = false) => {
    const [y, m, d] = s2.split("-").map(Number);
    return `${d} ${month(m - 1, short)}${y === 2027 ? "" : ` ${y}`}`;
  };
  var shortDate = (s2) => date(s2, true);
  var weekday = (s2) => WEEK[env.lang][(/* @__PURE__ */ new Date(`${s2}T00:00Z`)).getUTCDay()];
  var count = (n, en, ar3) => {
    if (env.lang === "en") return `${n} ${n === 1 ? en[0] : en[1]}`;
    const r = n % 100;
    const [one, two2, few, many, other = many] = ar3;
    return n === 1 ? one : n === 2 ? two2 : `${n} ${r >= 3 && r <= 10 ? few : r >= 11 ? many : other}`;
  };
  var days = (n) => count(n, ["day", "days"], ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"]);
  var daysOf = (n) => count(n, ["day", "days"], ["يومًا واحدًا", "يومين", "أيام", "يومًا", "يوم"]);
  var byDays = (n) => n === 1 ? "بيوم واحد" : n === 2 ? "بيومين" : `بـ${daysOf(n)}`;
  var lateWords = (n, other) => {
    if (other !== void 0 && other !== n) return n <= 0 ? L("meets both dates", "ضمن الموعدين كليهما") : other <= 0 ? L(`up to ${days(n)} late`, `متأخر حتى ${daysOf(n)}`) : L(`${other} or ${days(n)} late`, `متأخر ${other <= 2 ? daysOf(other) : other} أو ${daysOf(n)}`);
    return n === 0 ? L("on its date", "في موعده") : n < 0 ? L(`${days(-n)} early`, `قبل موعده ${byDays(-n)}`) : L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
  };
  var group = (n) => Math.round(n).toLocaleString("en-US");
  var money = (n) => env.lang === "ar" ? `${group(n)} ريال` : `SAR ${group(n)}`;
  var clause = (n) => L(`Clause ${n}`, `البند ${n}`);
  var annex = (n) => L(`Annex B, ${n}`, `الملحق B، البند ${n}`);

  // docs/ui/kit/forms.mjs
  var EN = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var cap = (s2) => s2[0].toUpperCase() + s2.slice(1);
  var word = (n) => EN[n] ?? String(n);
  var ar = (n, one, two2, few, many) => n === 1 ? one : n === 2 ? two2 : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
  var DAYS = ["", "يوم", "يومين", "ثلاثة أيام", "أربعة أيام", "خمسة أيام", "ستة أيام", "سبعة أيام", "ثمانية أيام", "تسعة أيام", "عشرة أيام"];
  var byDays2 = (n) => n <= 10 ? `ب${DAYS[n]}` : `بـ${n} يومًا`;
  var inDays = (n) => n === 0 ? "اليوم" : `خلال ${ar(n, "يوم واحد", "يومين", "أيام", "يومًا")}`;
  var s = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  var mil = (n) => (n / 1e6).toFixed(2).replace(/\.?0+$/, "");
  var cost = (n) => [[`SAR ${mil(n)} million`], [`${mil(n)} مليون ريال`]];
  var STATUS = { on: ["On track", "في المسار الصحيح", "في المسار الصحيح"], risk: ["At risk", "معرّضًا للخطر", "معرّض للخطر"], off: ["Off track", "خارج المسار", "خارج المسار"] };
  var STAGE = { start: ["Starting up", "الانطلاق"], planning: ["Planning", "التخطيط"], delivering: ["Delivering", "التسليم"], closing: ["Closing", "الإغلاق"] };
  var FACTS = { kind: "new", when: "Facts read in the contract wait to be checked", ex: { n: 33 }, say: ({ n }) => [[s(n, "fact to check", "facts to check"), "in the contract"], [`${ar(n, "معلومة واحدة", "معلومتان", "معلومات", "معلومة")} من العقد`, "بانتظار المراجعة"]] };
  var NO_CONTRACT = { kind: "little", when: "No contract, no plan", ex: {}, say: () => [["No contract", "added yet"], ["لم يُضَف", "العقد بعد"]] };
  var FORMS = {
    today: { name: "Today, project manager", forms: {
      waits: { kind: "trouble", when: "Late work holds other commitments up", ex: { held: 19, late: 2 }, say: ({ held, late }) => [[held === 1 ? "One commitment waits" : `${held} commitments wait`, late === 1 ? "on a late task" : `on ${word(late)} late tasks`], [ar(held, "التزام واحد", "التزامان", "التزامات", "التزامًا"), `بانتظار ${ar(late, "مهمة متأخرة", "مهمتين متأخرتين", "مهام متأخرة", "مهمة متأخرة")}`]] },
      late: { kind: "trouble", when: "Late work that holds nothing up", ex: { n: 3 }, say: ({ n }) => [n === 1 ? ["One task is past", "its date"] : [`${n} tasks are past`, "their dates"], n === 1 ? ["مهمة واحدة", "تجاوزت موعدها"] : n === 2 ? ["مهمتان", "تجاوزتا موعديهما"] : [ar(n, "", "", "مهام", "مهمة"), "تجاوزت مواعيدها"]] },
      due: { kind: "trouble", when: "Nothing is late; an answer is needed within a week", ex: { n: 5 }, say: ({ n }) => [["A decision is due", n === 0 ? "today" : `in ${s(n, "day", "days")}`], ["قرار مطلوب", inDays(n)]] },
      facts: FACTS,
      met: { kind: "good", when: "A contract date was met in the last three days", ex: { early: 7 }, say: ({ early }) => [["A contract date met,", early ? `${s(early, "day", "days")} early` : "on its day"], ["مَعلَم في العقد تحقّق", early ? `قبل موعده ${byDays2(early)}` : "في يومه"]] },
      contract: NO_CONTRACT,
      open: { kind: "trouble", when: "Nothing is late or due within a week; matters are still open", ex: { n: 3 }, say: ({ n }) => [n === 1 ? ["One thing to settle,", "and it isn’t late"] : [`${n} things to settle,`, "none of them late"], [`${ar(n, "أمر واحد", "أمران", "أمور", "أمرًا")} للحسم`, n === 1 ? "وهو غير متأخر" : n === 2 ? "ولم يتأخر أي منهما" : "ولم يتأخر أي منها"]] },
      clear: { kind: "clear", when: "None of the above", ex: {}, say: () => [["Nothing needs", "you today"], ["لا شيء بحاجة", "إليك اليوم"]] },
      more: { kind: "clear", when: "On a phone, the last card has been answered", ex: {}, say: () => [["Nothing more needs", "you today"], ["لا شيء آخر بحاجة", "إليك اليوم"]] }
    } },
    matters: { name: "The other matters on Today: a heading on a desktop, a card’s large thing on a phone", forms: {
      questions: { kind: "trouble", when: "Questions to the client still open; the count falls as each is answered", ex: { n: 4, who: "Salma" }, say: ({ n, who }) => [[`${cap(word(n))} ${n === 1 ? "question" : "questions"}`, `for ${who}`], [n === 1 ? "سؤال واحد" : n === 2 ? "سؤالان" : n <= 10 ? `${["ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"][n - 3]} أسئلة` : ar(n, "", "", "أسئلة", "سؤالًا"), "للعميل"]] },
      answered: { kind: "good", when: "The last of them was answered on this visit", ex: {}, say: () => [["Every question", "is answered"], ["كل الأسئلة", "أُجيب عنها"]] },
      moves: { kind: "trouble", when: "Unfinished tasks whose planned start or finish is before today. It is never «past their dates»: some finish later", ex: { n: 8 }, say: ({ n }) => [n === 1 ? ["One task is still", "planned before today"] : [`${n} tasks are still`, "planned before today"], n === 1 ? ["مهمة واحدة ما زالت", "مخططة قبل اليوم"] : n === 2 ? ["مهمتان ما زالتا", "مخططتين قبل اليوم"] : [`${ar(n, "", "", "مهام", "مهمة")} ما زالت`, "مخططة قبل اليوم"]] },
      look: { kind: "clear", when: "A decision has reached the day it is looked back on", ex: {}, say: () => [["Look back", "on a decision"], ["مراجعة", "قرار سابق"]] }
    } },
    call: { name: "Brief for the call", forms: {
      open: { kind: "trouble", when: "Questions still open, before the call and as answers come; the count is of what is open now", ex: { n: 4 }, say: ({ n }) => [[`${cap(word(n))} ${n === 1 ? "answer" : "answers"}`, "the plan waits on"], [n === 1 ? "إجابة واحدة" : n === 2 ? "إجابتان" : n <= 10 ? `${["ثلاث", "أربع", "خمس", "ست", "سبع", "ثماني", "تسع", "عشر"][n - 3]} إجابات` : ar(n, "", "", "إجابات", "إجابة"), n === 2 ? "تنتظرهما الخطة" : "تنتظرها الخطة"]] },
      done: { kind: "good", when: "Every one was answered on this visit; the questions stay in place until the page is left", ex: {}, say: () => [["Every answer", "is recorded"], ["كل الإجابات", "مسجّلة"]] },
      none: { kind: "clear", when: "No question to this party is open; what each side owes is the page", ex: {}, say: () => [["Nothing to ask", "on this call"], ["لا أسئلة", "لهذه المكالمة"]] }
    } },
    plan: { name: "Plan", forms: {
      pace: { kind: "trouble", when: "The pace so far lands after the contract", ex: { on: "2027-12-08", late: 99 }, say: ({ on }) => [[date(on)], [date(on)]], under: ({ late, tried }) => [`Go-live at the pace so far${tried ? ", in the plan as it is" : ""}. ${s(late, "day", "days")} late`, `موعد التشغيل بالوتيرة الحالية${tried ? "، في الخطة كما هي" : ""}. متأخر ${ar(late, "يومًا واحدًا", "يومين", "أيام", "يومًا")}`] },
      early: { kind: "good", when: "The pace so far lands before the contract", ex: { on: "2027-08-24", early: 7 }, say: ({ on }) => [[date(on)], [date(on)]], under: ({ early }) => [`Go-live at the pace so far. ${s(early, "day", "days")} early`, `موعد التشغيل بالوتيرة الحالية. قبل موعده ${byDays2(early)}`] },
      holds: { kind: "clear", when: "The pace so far lands on the contract’s day", ex: { on: "2027-08-31" }, say: ({ on }) => [[date(on)], [date(on)]], under: () => ["Go-live at the pace so far, the day the contract asks", "موعد التشغيل بالوتيرة الحالية، وهو موعده في العقد"] },
      asked: { kind: "new", when: "Too little is finished to give a pace", ex: { on: "2027-08-31" }, say: ({ on }) => [[date(on)], [date(on)]], under: () => ["Go-live in the contract. Too early to forecast", "موعد التشغيل في العقد. من المبكر توقّع الموعد"] },
      none: { kind: "little", when: "No go-live date is confirmed", ex: {}, say: () => [["No go-live", "date yet"], ["لا موعد", "للتشغيل بعد"]] }
    } },
    run: { name: "Run", forms: {
      late: { kind: "trouble", when: "Commitments past their dates", ex: { n: 5 }, say: ({ n }) => [n === 1 ? ["One commitment is", "past its date"] : [`${n} commitments are`, "past their dates"], n === 1 ? ["التزام واحد", "تجاوز موعده"] : n === 2 ? ["التزامان", "تجاوزا موعديهما"] : [ar(n, "", "", "التزامات", "التزامًا"), "تجاوزت مواعيدها"]] },
      unheard: { kind: "trouble", when: "Due within a week, and nobody has said when", ex: { n: 3 }, say: ({ n }) => [["No word yet on", n === 1 ? "one commitment" : `${n} commitments`], ["لا خبر بعد", `عن ${ar(n, "التزام واحد", "التزامين", "التزامات", "التزامًا")}`]] },
      kept: { kind: "good", when: "Nothing is late; something was finished this week", ex: { n: 4 }, say: ({ n }) => [[n === 1 ? "One commitment kept" : `${n} commitments kept`, "this week"], [`${n < 3 ? "أُنجز" : "أُنجزت"} ${ar(n, "التزام واحد", "التزامان", "التزامات", "التزامًا")}`, "هذا الأسبوع"]] },
      first: { kind: "new", when: "Nothing has come due yet", ex: { on: "2027-01-17" }, say: ({ on }) => [["The first commitment", `is due ${date(on)}`], ["أول التزام", `موعده ${date(on)}`]] },
      none: { kind: "little", when: "No commitments", ex: {}, say: () => [["No commitments yet"], ["لا التزامات بعد"]] },
      clear: { kind: "clear", when: "None of the above", ex: {}, say: () => [["Nothing is late"], ["لا شيء متأخر"]] }
    } },
    report: { name: "Report", forms: {
      sees: { kind: "trouble", when: "The status is At risk or Off track; its stone stands beside the word", ex: { status: "risk" }, say: ({ status }) => [["The sponsor sees", STATUS[status][0]], ["يرى الراعي المشروع", STATUS[status][1]]] },
      track: { kind: "good", when: "The status is On track", ex: {}, say: () => [["The sponsor sees", "On track"], ["يرى الراعي المشروع", "في المسار الصحيح"]] },
      sent: { kind: "clear", when: "On track, and nothing has changed since the last report", ex: {}, say: () => [["The sponsor has", "the latest report"], ["وصل آخر تقرير", "إلى الراعي"]] },
      none: { kind: "new", when: "No report has gone out", ex: {}, say: () => [["Nothing", "reported yet"], ["لم يصدر", "أي تقرير بعد"]] },
      early: { kind: "little", when: "No status can be worked out", ex: {}, say: () => [["Too early to say", "how it is going"], ["من المبكر الحكم", "على سير المشروع"]] }
    } },
    rehearsal: { name: "Rehearsal room", forms: {
      ways: { kind: "trouble", when: "Ways to fail still to answer; the count is of all of them", ex: { n: 4 }, say: ({ n }) => [[n === 1 ? "One way this could" : `${n} ways this could`, "still fail"], [n === 1 ? "طريقة قد يتعثّر بها" : n === 2 ? "طريقتان قد يتعثّر بهما" : `${ar(n, "", "", "طرق", "طريقة")} قد يتعثّر بها`, "هذا المشروع"]] },
      answered: { kind: "good", when: "Every way has an answer; also nothing to do", ex: {}, say: () => [["Every way to fail", "has an answer"], ["لكل طريقة تعثّر", "إجابة"]] },
      none: { kind: "new", when: "No rehearsal yet; without a Schedule, a line says it would find fewer signs", ex: {}, say: () => [["Not rehearsed yet"], ["لم يُجرَ", "تمرين بعد"]] },
      plan: { kind: "little", when: "There is no contract and no Schedule to rehearse", ex: {}, say: () => [["A rehearsal needs", "a plan first"], ["التمرين يحتاج", "إلى خطة أولًا"]] }
    } },
    risks: { name: "Risks and issues, and one entry", forms: {
      over: { kind: "trouble", when: "The nearest date to act has passed", ex: { n: 3 }, say: ({ n }) => [["A response is", `${s(n, "day", "days")} overdue`], ["تأخّرت الاستجابة", ar(n, "يومًا واحدًا", "يومين", "أيام", "يومًا")]] },
      left: { kind: "trouble", when: "The nearest date something must be answered by, within six weeks", ex: { n: 5 }, say: ({ n }) => [[`${s(n, "day", "days")} left to act`], [n === 1 ? "بقي يوم للتصرف" : n === 2 ? "بقي يومان للتصرف" : `${n % 100 >= 3 && n % 100 <= 10 ? "بقيت" : "بقي"} ${ar(n, "", "", "أيام", "يومًا")} للتصرف`]] },
      many: { kind: "trouble", when: "Entries need attention and none has a date", ex: { n: 5 }, say: ({ n }) => [[n === 1 ? "One entry needs" : `${n} entries need`, "attention"], [`${ar(n, "بند واحد", "بندان", "بنود", "بندًا")} بحاجة`, "إلى انتباه"]] },
      owned: { kind: "good", when: "Every entry has an owner and a response", ex: {}, say: () => [["Every risk has an", "owner and a response"], ["لكل خطر", "مسؤول واستجابة"]] },
      clear: { kind: "clear", when: "None of the above", ex: {}, say: () => [["No risk needs", "you now"], ["لا خطر بحاجة", "إليك الآن"]] },
      none: { kind: "new", when: "Nothing recorded; also too little data", ex: {}, say: () => [["No risks", "recorded yet"], ["لم يُسجَّل", "أي خطر بعد"]] }
    } },
    contract: { name: "Contract", forms: {
      facts: FACTS,
      ask: { kind: "trouble", when: "Questions the documents can’t answer", ex: { n: 3 }, say: ({ n }) => [[n === 1 ? "One question only the" : `${n} questions only the`, "client can answer"], n === 1 ? ["سؤال لا يجيب", "عنه إلا العميل"] : n === 2 ? ["سؤالان لا يجيب", "عنهما إلا العميل"] : [`${ar(n, "", "", "أسئلة", "سؤالًا")} لا يجيب`, "عنها إلا العميل"]] },
      settle: { kind: "trouble", when: "The contract contradicts itself or leaves something out", ex: { n: 4 }, say: ({ n }) => [[s(n, "point to settle", "points to settle"), "in the contract"], [`${ar(n, "مسألة", "مسألتان", "مسائل", "مسألة")} في العقد`, "بانتظار الحسم"]] },
      clear: { kind: "good", when: "Nothing is open; also nothing to do", ex: {}, say: () => [["Nothing is open", "in the contract"], ["لا مسائل معلّقة", "في العقد"]] },
      contract: NO_CONTRACT
    } },
    scope: { name: "Scope and quality", forms: {
      lack: { kind: "trouble", when: "Deliverables without acceptance criteria", ex: { n: 5 }, say: ({ n }) => [[n === 1 ? "One deliverable lacks" : `${n} deliverables lack`, "acceptance criteria"], [ar(n, "مُخرَج واحد", "مُخرَجان", "مُخرَجات", "مُخرَجًا"), "بلا معايير قبول"]] },
      accepted: { kind: "good", when: "The client has accepted deliverables", ex: { n: 2 }, say: ({ n }) => [[n === 1 ? "One deliverable" : `${n} deliverables`, "accepted so far"], [ar(n, "مُخرَج واحد", "مُخرَجان", "مُخرَجات", "مُخرَجًا"), n === 1 ? "مقبول حتى الآن" : n === 2 ? "مقبولان حتى الآن" : "مقبولة حتى الآن"]] },
      clear: { kind: "clear", when: "Every deliverable can be accepted, none has been", ex: {}, say: () => [["Every deliverable has", "acceptance criteria"], ["لكل مُخرَج", "معايير قبول"]] },
      found: { kind: "new", when: "Read from the contract, not yet approved", ex: { n: 5 }, say: ({ n }) => [[s(n, "deliverable", "deliverables"), "in the contract"], [ar(n, "مُخرَج واحد", "مُخرَجان", "مُخرَجات", "مُخرَجًا"), "في العقد"]] },
      none: { kind: "little", when: "No deliverables", ex: {}, say: () => [["No deliverables yet"], ["لا مُخرَجات بعد"]] }
    } },
    budget: { name: "Budget", forms: {
      over: { kind: "trouble", when: "The final cost at the cost so far is over the budget", ex: { cost: 3908654, by: 308654 }, say: ({ cost: c }) => cost(c), under: ({ by }) => [`Final cost at the cost so far. SAR ${by.toLocaleString("en-US")} over the budget`, `التكلفة النهائية بمعدل الإنفاق الحالي. تتجاوز الميزانية بمبلغ ${by.toLocaleString("en-US")} ريال`] },
      inside: { kind: "good", when: "The final cost is inside the budget; also nothing to do", ex: { cost: 354e4, by: 6e4 }, say: ({ cost: c }) => cost(c), under: ({ by }) => [`Final cost at the cost so far. SAR ${by.toLocaleString("en-US")} inside the budget`, `التكلفة النهائية بمعدل الإنفاق الحالي. دون الميزانية بمبلغ ${by.toLocaleString("en-US")} ريال`] },
      unspent: { kind: "new", when: "A budget and no costs", ex: { cost: 36e5 }, say: ({ cost: c }) => cost(c), under: () => ["The budget. Nothing is spent yet", "الميزانية. لم يُصرف منها شيء بعد"] },
      none: { kind: "little", when: "No budget", ex: {}, say: () => [["No budget yet"], ["لا ميزانية بعد"]] }
    } },
    decisions: { name: "Decisions and lessons", forms: {
      past: { kind: "trouble", when: "A decision is past its date", ex: { n: 3 }, say: ({ n }) => [[`A decision is ${s(n, "day", "days")}`, "past its date"], ["قرار تجاوز موعده", byDays2(n)]] },
      due: { kind: "trouble", when: "Decisions due within two weeks; the date is the last of them", ex: { n: 2, by: "2027-03-24" }, say: ({ n, by }) => [[`${cap(word(n))} ${n === 1 ? "decision" : "decisions"} due`, `by ${date(by)}`], [n === 1 ? "قرار مطلوب" : n === 2 ? "قراران مطلوبان" : `${ar(n, "", "", "قرارات", "قرارًا")} مطلوبة`, `حتى ${date(by)}`]] },
      better: { kind: "good", when: "The last decision looked back on turned out as expected or better", ex: { better: true }, say: ({ better }) => [["The last decision", better ? "turned out better" : "went as expected"], ["كانت نتيجة آخر قرار", better ? "أفضل من المتوقع" : "كما كان متوقعًا"]] },
      clear: { kind: "clear", when: "None of the above", ex: {}, say: () => [["No decision", "is waiting"], ["لا قرار", "بالانتظار"]] },
      none: { kind: "new", when: "Nothing recorded; also too little data", ex: {}, say: () => [["No decisions yet"], ["لا قرارات بعد"]] }
    } },
    plans: { name: "Charter and plans", forms: {
      unapproved: { kind: "trouble", when: "Plans not approved", ex: { n: 7 }, say: ({ n }) => [[s(n, "plan is", "plans are"), "not approved yet"], [ar(n, "خطة واحدة", "خطتان", "خطط", "خطة"), n === 2 ? "لم تُعتمدا بعد" : "لم تُعتمد بعد"]] },
      approved: { kind: "good", when: "Every plan is approved; also nothing to do", ex: {}, say: () => [["Every plan", "is approved"], ["الخطط كلها", "معتمدة"]] },
      wait: { kind: "new", when: "The contract is still being checked; also too little data", ex: {}, say: () => [["The plans wait", "for the contract"], ["تنتظر الخطط", "قراءة العقد"]] }
    } },
    team: { name: "Team and roles", forms: {
      empty: { kind: "trouble", when: "Roles the plans need and nobody holds", ex: { n: 3 }, say: ({ n }) => [[n === 1 ? "One role has" : `${n} roles have`, "no one yet"], [ar(n, "دور واحد", "دوران", "أدوار", "دورًا"), "بلا شخص بعد"]] },
      full: { kind: "good", when: "Every role has someone; also nothing to do", ex: {}, say: () => [["Every role", "has someone"], ["لكل دور", "شخص"]] },
      who: { kind: "new", when: "People have joined, roles are not set", ex: { people: 11, parties: 3 }, say: ({ people, parties }) => [[s(people, "person", "people"), `in ${parties === 1 ? "one party" : `${word(parties)} parties`}`], [ar(people, "شخص واحد", "شخصان", "أشخاص", "شخصًا"), `في ${ar(parties, "طرف واحد", "طرفين", "أطراف", "طرفًا")}`]] },
      alone: { kind: "little", when: "Nobody else is on the project", ex: {}, say: () => [["Only you so far"], ["لا أحد غيرك بعد"]] }
    } },
    stakeholders: { name: "Stakeholders", forms: {
      unreached: { kind: "trouble", when: "Parties no planned message reaches", ex: { n: 2 }, say: ({ n }) => [["No message planned", `for ${n === 1 ? "one party" : `${word(n)} parties`}`], ["لا رسالة مخططة", `ل${n === 1 ? "طرف واحد" : n === 2 ? "طرفين" : `عدد ${n} من الأطراف`}`]] },
      reached: { kind: "good", when: "Every party has a planned message; also nothing to do", ex: {}, say: () => [["Every party has", "a planned message"], ["لكل طرف", "رسالة مخططة"]] },
      none: { kind: "new", when: "Nobody recorded; also too little data", ex: {}, say: () => [["No stakeholders yet"], ["لا أصحاب مصلحة", "حتى الآن"]] }
    } },
    documents: { name: "Documents", forms: {
      missing: { kind: "trouble", when: "The contract names a file the project doesn’t hold", ex: {}, say: () => [["A file the contract", "names is missing"], ["ملف يذكره العقد", "غير موجود هنا"]] },
      here: { kind: "good", when: "Every named file is here; also nothing to do", ex: {}, say: () => [["No file the contract", "names is missing"], ["كل ملف يذكره العقد", "موجود هنا"]] },
      read: { kind: "new", when: "Files wait to be read", ex: { n: 10 }, say: ({ n }) => [[s(n, "file to read", "files to read")], [ar(n, "ملف واحد", "ملفان", "ملفات", "ملفًا"), "بانتظار القراءة"]] },
      none: { kind: "little", when: "No files", ex: {}, say: () => [["No files yet"], ["لا ملفات بعد"]] }
    } },
    stages: { name: "Stages", forms: {
      open: { kind: "trouble", when: "The stage should be over and things are still open", ex: { stage: "start", n: 3 }, say: ({ stage, n }) => [[`${s(n, "thing", "things")} still open`, `in ${STAGE[stage][0]}`], [`${n % 100 >= 3 && n % 100 <= 10 ? "بقيت" : "بقي"} ${ar(n, "بند واحد", "بندان", "بنود", "بندًا")}`, `في ${STAGE[stage][1]}`]] },
      complete: { kind: "good", when: "The stage is complete", ex: { stage: "planning" }, say: ({ stage }) => [[STAGE[stage][0], "is complete"], [`اكتمل ${STAGE[stage][1]}`]] },
      clear: { kind: "clear", when: "The stage is under way and nothing in it is open today", ex: {}, say: () => [["Nothing is open", "in this stage"], ["لا شيء معلّق", "في هذه المرحلة"]] },
      first: { kind: "new", when: "The first stage has just begun; also too little data", ex: { n: 5 }, say: ({ n }) => [[`${s(n, "thing", "things")} to do`, "in Starting up"], [ar(n, "بند واحد", "بندان", "بنود", "بندًا"), "لتجهيز الانطلاق"]] }
    } },
    health: { name: "Project health", forms: {
      some: { kind: "trouble", when: "Areas that are At risk or Off track", ex: { n: 3, of: 7 }, say: ({ n, of: of2 }) => [[`${n} of ${of2} areas`, n === 1 ? "needs attention" : "need attention"], [`${n} من ${of2} مجالات`, "بحاجة إلى انتباه"]] },
      all: { kind: "good", when: "Every area is On track; also nothing to do", ex: {}, say: () => [["Every area", "is on track"], ["المجالات كلها", "في المسار الصحيح"]] },
      early: { kind: "little", when: "Most areas have too little recorded; also a day old", ex: {}, say: () => [["Too little recorded", "to judge yet"], ["المسجّل حتى الآن", "لا يكفي للحكم"]] }
    } },
    closure: { name: "Closure pack", forms: {
      held: { kind: "trouble", when: "Checks that are not met", ex: { n: 2 }, say: ({ n }) => [[`${cap(word(n))} ${n === 1 ? "thing holds" : "things hold"}`, "the closing up"], [n === 1 ? "أمر واحد يؤخر" : n === 2 ? "أمران يؤخران" : `${ar(n, "", "", "أمور", "أمرًا")} تؤخر`, "الإغلاق"]] },
      ready: { kind: "good", when: "Every check is met", ex: {}, say: () => [["Ready to close"], ["جاهز للإغلاق"]] },
      closed: { kind: "clear", when: "The client has signed", ex: {}, say: () => [["The project", "is closed"], ["أُغلق المشروع"]] },
      later: { kind: "new", when: "Before go-live; also too little data", ex: {}, say: () => [["Closing starts", "after go-live"], ["يبدأ الإغلاق", "بعد التشغيل"]] }
    } },
    sponsor: { name: "The sponsor’s home", forms: {
      decide: { kind: "trouble", when: "Decisions wait for the sponsor", ex: { n: 2 }, say: ({ n }) => [[`${cap(word(n))} ${n === 1 ? "decision" : "decisions"}`, n === 1 ? "waits for you" : "wait for you"], [ar(n, "قرار واحد", "قراران", "قرارات", "قرارًا"), "بانتظارك"]] },
      status: { kind: "trouble", when: "No decision waits; At risk or Off track, with its stone", ex: { status: "risk" }, say: ({ status }) => [["The project is", STATUS[status][0].toLowerCase()], ["المشروع", STATUS[status][2]]] },
      track: { kind: "good", when: "On track; also nothing to do", ex: {}, say: () => [["The project is", "on track"], ["المشروع", "في المسار الصحيح"]] },
      began: { kind: "new", when: "The project has just begun", ex: { on: "2027-01-10" }, say: ({ on }) => [["The project began", `on ${date(on)}`], ["بدأ المشروع", `في ${date(on)}`]] },
      none: { kind: "little", when: "No status and no report", ex: {}, say: () => [["No report yet"], ["لا تقرير بعد"]] }
    } },
    mine: { name: "Today for a team member, the client or a vendor", forms: {
      past: { kind: "trouble", when: "Their own work is past its date", ex: { n: 1 }, say: ({ n }) => [n === 1 ? ["One of your tasks", "is past its date"] : [`${n} of your tasks`, "are past their dates"], n === 1 ? ["إحدى مهامك", "تجاوزت موعدها"] : n === 2 ? ["اثنتان من مهامك", "تجاوزتا موعديهما"] : [`${n} من مهامك`, "تجاوزت مواعيدها"]] },
      done: { kind: "good", when: "Everything of theirs is done", ex: {}, say: () => [["All your tasks", "are done"], ["أُنجزت", "مهامك كلها"]] },
      first: { kind: "new", when: "Nothing of theirs has come due", ex: { on: "2027-03-21" }, say: ({ on }) => [["Your first task", `is due ${date(on)}`], ["أول مهمة لك", `موعدها ${date(on)}`]] },
      none: { kind: "little", when: "Nothing is given to them", ex: {}, say: () => [["No tasks for you yet"], ["لا مهام لك بعد"]] },
      clear: { kind: "clear", when: "None of the above", ex: {}, say: () => [["Nothing is due", "from you this week"], ["لا شيء مطلوب منك", "هذا الأسبوع"]] }
    } },
    knowledge: { name: "Knowledge", forms: {
      fit: { kind: "trouble", when: "Lessons that fit what is open now", ex: { n: 3 }, say: ({ n }) => [[n === 1 ? "One lesson fits" : `${n} lessons fit`, "this project"], [n === 1 ? "درس يناسب" : n === 2 ? "درسان يناسبان" : `${ar(n, "", "", "دروس", "درسًا")} تناسب`, "هذا المشروع"]] },
      used: { kind: "good", when: "Every lesson that fits has been used or answered", ex: { n: 2 }, say: ({ n }) => [[n === 1 ? "One lesson used" : `${n} lessons used`, "on this project"], [n === 1 ? "استُخدم درس" : n === 2 ? "استُخدم درسان" : `استُخدمت ${ar(n, "", "", "دروس", "درسًا")}`, "في هذا المشروع"]] },
      clear: { kind: "clear", when: "None fits; the count is of all of them", ex: { n: 42 }, say: ({ n }) => [[s(n, "lesson", "lessons"), "from past projects"], [ar(n, "درس واحد", "درسان", "دروس", "درسًا"), "من مشاريع سابقة"]] },
      none: { kind: "little", when: "No lessons; also a day old", ex: {}, say: () => [["No lessons yet"], ["لا دروس بعد"]] }
    } },
    portfolio: { name: "All projects", forms: {
      risk: { kind: "trouble", when: "Projects that are At risk or Off track", ex: { n: 1 }, say: ({ n }) => [n === 1 ? ["One project", "needs attention"] : [`${n} projects`, "need attention"], [ar(n, "مشروع واحد", "مشروعان", "مشاريع", "مشروعًا"), "بحاجة إلى انتباه"]] },
      all: { kind: "good", when: "Every project is On track; also nothing to do", ex: {}, say: () => [["Every project", "is on track"], ["المشاريع كلها", "في المسار الصحيح"]] },
      began: { kind: "new", when: "The first project began this week", ex: {}, say: () => [["The first project", "began this week"], ["بدأ أول مشروع", "هذا الأسبوع"]] },
      none: { kind: "little", when: "No projects", ex: {}, say: () => [["No projects yet"], ["لا مشاريع بعد"]] }
    } }
  };
  var lone = (lines) => env.size !== "phone" && lines.length === 2 && lines.join(" ").length <= 23 ? [lines.join(" ")] : lines;
  var say = (page2, key, values) => {
    const f2 = FORMS[page2].forms[key];
    return lone(f2.say(values ?? f2.ex)[env.lang === "ar" ? 1 : 0]);
  };

  // docs/ui/kit/roles/forms.mjs
  var EN2 = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var word2 = (n) => EN2[n] ?? String(n);
  var cap2 = (s2) => s2[0].toUpperCase() + s2.slice(1);
  var ar2 = (n, one, two2, few, many) => n === 1 ? one : n === 2 ? two2 : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
  var AR7 = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"];
  var g = (n) => n.toLocaleString("en-US");
  var MORE = {
    all: { name: "All my projects", forms: {
      needs: { kind: "trouble", when: "Things need the person, on one or more projects", ex: { n: 6, on: 2 }, say: ({ n, on }) => [[n === 1 ? "One thing needs you" : `${n} things need you`, on === 1 ? "on one project" : `on ${word2(on)} projects`], [ar2(n, "أمر واحد", "أمران", "أمور", "أمرًا") + " بحاجة إليك", on === 1 ? "في مشروع واحد" : on === 2 ? "في مشروعين" : `في ${ar2(on, "", "", "مشاريع", "مشروعًا")}`]] },
      clear: { kind: "clear", when: "Nothing needs the person on any project; also everything is on track", ex: {}, say: () => [["Nothing needs you", "on any project"], ["لا شيء بحاجة إليك", "في أي مشروع"]] },
      partial: { kind: "trouble", when: "One of the projects couldn’t be loaded, so the count holds only for the others", ex: { n: 4 }, say: ({ n }) => [[n === 1 ? "One thing needs you" : `${n} things need you`, "on what was loaded"], [ar2(n, "أمر واحد", "أمران", "أمور", "أمرًا") + " بحاجة إليك", "في ما تم تحميله"]] },
      first: { kind: "new", when: "Every project began this week; also too little data", ex: { n: 2 }, say: ({ n }) => [[`${cap2(word2(n))} projects`, "began this week"], [ar2(n, "بدأ مشروع", "بدأ مشروعان", "مشاريع بدأت", "مشروعًا بدأت"), "هذا الأسبوع"]] }
    } },
    client: { name: "Today for the client", forms: {
      answer: { kind: "trouble", when: "A delivery waits for the client to accept it or list its defects", ex: { n: 1 }, say: ({ n }) => [n === 1 ? ["One delivery waits", "for your answer"] : [`${n} deliveries wait`, "for your answer"], [ar2(n, "تسليم واحد", "تسليمان", "تسليمات", "تسليمًا"), "بانتظار ردك"]] },
      ours: { kind: "trouble", when: "Their own work is past its date because of late work on our side", ex: { n: 2 }, say: ({ n }) => [["Your review waits", n === 1 ? "on one late design" : `on ${word2(n)} late designs`], ["مراجعتك بانتظار", n === 1 ? "تصميم متأخر" : n === 2 ? "تصميمين متأخرين" : `${ar2(n, "", "", "تصاميم", "تصميمًا")} متأخرة`]] },
      clear: { kind: "good", when: "Nothing on their side waits for an answer or is late; also nothing to do", ex: {}, say: () => [["Nothing waits", "for your answer"], ["لا شيء", "بانتظار ردك"]] },
      first: { kind: "new", when: "The first thing they owe is still ahead; also too little data", ex: { on: "2027-02-28" }, say: ({ on }) => [["Your first date", `is ${date(on)}`], ["أول موعد عليك", `في ${date(on)}`]] }
    } },
    unheard: { name: "Not heard yet", forms: {
      silent: { kind: "trouble", when: "Everything not heard is due from one side, and nothing is recorded from it since a day", ex: { days: 21 }, say: ({ days: n }) => [[`No word for ${n === 1 ? "a day" : `${n} days`}`, "from the client"], ["لا خبر من العميل", `منذ ${ar2(n, "يوم واحد", "يومين", "أيام", "يومًا")}`]] },
      waits: { kind: "trouble", when: "Word was expected by now and none is recorded", ex: { n: 2 }, say: ({ n }) => [[n === 1 ? "One answer" : `${cap2(word2(n))} answers`, n === 1 ? "is due to you" : "are due to you"], [ar2(n, "رد واحد", "ردّان", "ردود", "ردًا"), "بانتظار وصوله".replace("وصوله", n === 1 ? "وصوله" : n === 2 ? "وصولهما" : "وصولها")]] },
      clear: { kind: "good", when: "Everything expected by now has been heard; also nothing to do", ex: {}, say: () => [["No word", "is overdue"], ["لا خبر متأخر", "اليوم"]] },
      none: { kind: "new", when: "Nothing is expected yet; also too little data", ex: { on: "2027-01-17" }, say: ({ on }) => [["The first word is", `expected ${date(on)}`], ["أول خبر متوقع", `في ${date(on)}`]] }
    } },
    party: { name: "A party", forms: {
      both: { kind: "trouble", when: "Each side owes the other something", ex: { theirs: 2, ours: 7 }, say: ({ theirs, ours }) => [[`They owe us ${word2(theirs)},`, `we owe them ${word2(ours)}`], [`${theirs === 1 ? "لنا التزام واحد" : theirs === 2 ? "لنا التزامان" : `لنا ${AR7[theirs] ?? theirs} التزامات`}،`, `وعلينا ${AR7[ours] ?? ours}`]] },
      ours: { kind: "trouble", when: "Only we owe something", ex: { ours: 7 }, say: ({ ours }) => [[`We owe them ${word2(ours)}`, "and they owe nothing"], [ours === 1 ? "علينا التزام واحد" : ours === 2 ? "علينا التزامان" : `علينا ${ours} التزامات`, "ولا شيء لنا"]] },
      kept: { kind: "good", when: "Everything owed on both sides is done", ex: {}, say: () => [["Everything owed", "is done"], ["أُنجز كل", "ما على الطرفين"]] },
      none: { kind: "little", when: "Nothing is recorded between us", ex: {}, say: () => [["Nothing owed", "on either side yet"], ["لا التزامات", "بين الطرفين بعد"]] }
    } },
    benefits: { name: "Benefits", forms: {
      short: { kind: "trouble", when: "A benefit is short of its target", ex: { n: 1 }, say: ({ n }) => [n === 1 ? ["One benefit is short", "of its target"] : [`${n} benefits are short`, "of their targets"], [ar2(n, "منفعة واحدة", "منفعتان", "منافع", "منفعة"), n === 2 ? "دون المستهدف" : "دون المستهدف"]] },
      met: { kind: "good", when: "Every benefit that can be judged has met its target", ex: { n: 2 }, say: ({ n }) => [[n === 1 ? "One benefit" : `${n} benefits`, "met, none short"], [n === 1 ? "تحققت منفعة" : n === 2 ? "تحققت منفعتان" : `تحققت ${ar2(n, "", "", "منافع", "منفعة")}`, "ولا منفعة دون المستهدف"]] },
      early: { kind: "new", when: "Go-live hasn’t happened, or too few values to judge", ex: {}, say: () => [["Benefits are measured", "after go-live"], ["تُقاس المنافع", "بعد التشغيل"]] },
      none: { kind: "little", when: "No benefit recorded", ex: {}, say: () => [["No benefits yet"], ["لا منافع بعد"]] }
    } },
    benefit: { name: "One benefit", forms: {
      short: { kind: "trouble", when: "Measured, and not at its target; the line under it says the unit", ex: { left: 850, by: "2027-04-30" }, say: ({ left: left2, by }) => [[`${g(left2)} calls to go`, `by ${date(by)}`], [`يبقى خفض ${g(left2)} مكالمة`, `قبل ${date(by)}`]] },
      no: { kind: "trouble", when: "Someone marked it as not realised", ex: { left: 850 }, say: ({ left: left2 }) => [["Not realised,", `${g(left2)} calls short`], ["غير محققة،", `ينقصها ${g(left2)} مكالمة`]] },
      met: { kind: "good", when: "At its target or past it", ex: { on: "2026-12-31" }, say: ({ on }) => [["Target met", `on ${date(on, true)}`], ["تحقق المستهدف", `في ${date(on)}`]] },
      early: { kind: "new", when: "Fewer than three values", ex: { n: 2 }, say: ({ n }) => [["Too early to say:", n === 1 ? "one more value" : `${word2(n)} more values`], ["من المبكر الحكم", n === 1 ? "بقيت قيمة واحدة" : n === 2 ? "بقيت قيمتان" : `بقيت ${n} قيم`]] }
    } },
    crew: { name: "Team and roles, the team", forms: {
      who: { kind: "new", when: "People have joined; the parties are few enough to say as a word in both languages", ex: { people: 11 }, say: ({ people }) => [[people === 1 ? "One person" : `${people} people`, "in three parties"], [ar2(people, "شخص واحد", "شخصان", "أشخاص", "شخصًا"), "في ثلاثة أطراف"]] }
    } },
    duties: { name: "Team and roles, responsibilities", forms: {
      lack: { kind: "trouble", when: "A deliverable has nobody to answer for it", ex: { n: 5 }, say: ({ n }) => [[n === 1 ? "One deliverable has" : `${n} deliverables have`, "no one to answer"], [n === 1 ? "مُخرَج واحد" : n === 2 ? "مُخرَجان" : `${ar2(n, "", "", "مُخرَجات", "مُخرَجًا")}`, "بلا مسؤول عنها".replace("عنها", n === 1 ? "عنه" : n === 2 ? "عنهما" : "عنها")]] },
      clear: { kind: "good", when: "Every deliverable has someone to answer for it; also nothing to do", ex: {}, say: () => [["Every deliverable", "has its person"], ["لكل مُخرَج", "مسؤول عنه"]] },
      none: { kind: "little", when: "No deliverable is recorded yet; also a new project", ex: {}, say: () => [["No deliverables", "to answer for yet"], ["لا مُخرَجات", "بعد"]] }
    } },
    archived: { name: "Projects, archived", forms: {
      none: { kind: "little", when: "Nothing is archived; also a new organisation", ex: {}, say: () => [["Nothing is", "archived yet"], ["لا مشروع", "في الأرشيف بعد"]] },
      some: { kind: "clear", when: "Projects are kept here", ex: { n: 2 }, say: ({ n }) => [[n === 1 ? "One project" : `${n} projects`, "in the archive"], [ar2(n, "مشروع واحد", "مشروعان", "مشاريع", "مشروعًا"), "في الأرشيف"]] }
    } },
    signed: { name: "Contract, its questions answered", forms: {
      clear: { kind: "good", when: "Every question the contract leaves has its answer; also nothing to do", ex: {}, say: () => [["No question", "is open"], ["لا سؤال", "مفتوح في العقد"]] }
    } },
    changes: { name: "Scope and quality, changes", forms: {
      answer: { kind: "trouble", when: "The client asked for something and has no answer yet", ex: { n: 1 }, say: ({ n }) => [[n === 1 ? "One request waits" : `${n} requests wait`, "for your answer"], [ar2(n, "طلب واحد", "طلبان", "طلبات", "طلبًا"), "بانتظار ردك"]] },
      clear: { kind: "clear", when: "Every request has its answer; also good news", ex: {}, say: () => [["Every request", "has its answer"], ["لكل طلب", "رد مسجّل"]] },
      none: { kind: "little", when: "Nothing asked for yet", ex: {}, say: () => [["No change", "asked for yet"], ["لم يُطلب", "أي تغيير بعد"]] }
    } },
    project: { name: "One project in the portfolio", forms: {
      status: { kind: "trouble", when: "At risk or Off track, with its stone", ex: { status: "risk", on: "2027-03-08" }, say: ({ status, on }) => [[status === "risk" ? "At risk" : "Off track", `since ${date(on)}`], [status === "risk" ? "معرّض للخطر" : "خارج المسار", `منذ ${date(on)}`]] },
      track: { kind: "good", when: "On track; also nothing to do", ex: { on: "2027-01-10" }, say: ({ on }) => [["On track", `since ${date(on, true)}`], ["في المسار الصحيح", `منذ ${date(on)}`]] },
      live: { kind: "clear", when: "It has gone live", ex: { on: "2026-11-03" }, say: ({ on }) => [["Live since", date(on, true)], ["بدأ التشغيل", `في ${date(on)}`]] },
      none: { kind: "little", when: "No status yet", ex: {}, say: () => [["No status yet"], ["لا حالة بعد"]] }
    } }
  };
  var lone2 = (lines) => env.size !== "phone" && lines.length === 2 && lines.join(" ").length <= 23 ? [lines.join(" ")] : lines;
  var say2 = (page2, key, values) => {
    const f2 = MORE[page2].forms[key];
    return lone2(f2.say(values ?? f2.ex)[env.lang === "ar" ? 1 : 0]);
  };

  // docs/ui/kit/lib/project.mjs
  var TODAY = "2027-03-10";
  var START = "2027-01-10";
  var NAME = "Qamar patient portal";
  var PEOPLE = {
    layla: ["LH", "Layla Haddad", "you"],
    yousef: ["YK", "Yousef Karim", "us"],
    dana: ["DY", "Dana Yassin", "us"],
    sami: ["SO", "Sami Odeh", "us"],
    tariq: ["TH", "Tariq Habib", "us"],
    omar: ["OS", "Omar Saleh", "us"],
    salma: ["SR", "Salma Rahman", "client"],
    rami: ["RA", "Rami Aoun", "vendor"]
  };
  var MILESTONES = [
    { key: "kick", name: "Project kick-off", due: "2027-01-17", done: true },
    { key: "design", name: "Solution design accepted", due: "2027-03-07", plan: "2027-04-04", pace: "2027-04-13", fee: 20, from: "Annex B, M2" },
    { key: "integration", name: "Integration complete", due: "2027-04-30", plan: "2027-05-30", pace: "2027-06-29", from: "Annex B, M3" },
    { key: "release", name: "Release for user acceptance testing", due: "2027-06-15", plan: "2027-07-11", pace: "2027-08-25", fee: 30, open: "2027-06-22", from: "Clause 4.3" },
    { key: "tested", name: "User acceptance testing complete", due: "2027-08-03", plan: "2027-08-29", pace: "2027-11-01", from: "Annex B, M5" },
    { key: "live", name: "Go-live", due: "2027-08-31", plan: "2027-09-26", pace: "2027-12-08", fee: 30, from: "Clause 4.4" }
  ];
  var GOLIVE = MILESTONES[5];
  var BESIDE = { key: "production", name: "Production environment ready", due: "2027-05-13", plan: "2027-05-30", from: "Annex B, B.5" };
  var SCENARIOS = [
    { id: "asis", late: 24, beside: "2027-05-30", dates: MILESTONES.slice(1).map((m) => [m.plan, m.pace]) },
    { id: "early", late: 21, name: "Start the build while the design is reviewed", beside: "2027-05-30", dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-15", "2027-07-21"], ["2027-08-03", "2027-09-27"], ["2027-08-31", "2027-11-03"]] },
    { id: "holidays", late: 24, name: "Holidays from 16 to 20 May 2027", beside: "2027-06-06", dates: [["2027-04-04", "2027-04-13"], ["2027-06-06", "2027-07-06"], ["2027-07-18", "2027-09-01"], ["2027-09-05", "2027-11-08"], ["2027-10-03", "2027-12-15"]] },
    { id: "hosting", late: 24, name: "Hosting approved seven weeks late", same: true, beside: "2027-06-13", dates: MILESTONES.slice(1).map((m) => [m.plan, m.pace]) },
    { id: "after", late: 23, name: "Move Build secure messaging to after go-live", same: true, change: true, beside: "2027-05-30", dates: MILESTONES.slice(1).map((m) => [m.plan, m.pace]) }
  ];
  var WORK = [
    ["Write the solution design document", "2027-01-25", "2027-02-14", "2027-03-10", "2027-03-17", "Yousef Karim"],
    ["UX design and clickable prototype", "2027-01-21", "2027-02-10", "2027-03-10", "2027-03-21", "Dana Yassin"],
    ["Client review of the design", "2027-02-15", "2027-02-28", "2027-03-22", "2027-04-04", "Salma Rahman"],
    ["Solution design accepted", "2027-02-28", "2027-02-28", "2027-04-04", "2027-04-04", "Layla Haddad"],
    ["Set up development and test environments", "2027-02-08", "2027-02-21", "2027-03-11", "2027-03-24", "Tariq Habib"],
    ["Build appointment booking", "2027-03-01", "2027-04-11", "2027-04-05", "2027-05-16", "Tariq Habib"],
    ["Build test results and prescription renewals", "2027-03-15", "2027-04-25", "2027-04-19", "2027-05-30", "Tariq Habib"],
    ["Build secure messaging", "2027-02-22", "2027-03-21", "2027-03-25", "2027-04-21", "Sami Odeh"],
    ["Integrate with the hospital information system", "2027-03-01", "2027-04-25", "2027-04-05", "2027-05-30", "Sami Odeh, Yousef Karim"],
    ["Integration complete", "2027-04-25", "2027-04-25", "2027-05-30", "2027-05-30", "Yousef Karim"],
    ["Production environment ready", "2027-03-15", "2027-04-25", "2027-04-19", "2027-05-30", "Rami Aoun"],
    ["System testing", "2027-04-26", "2027-06-06", "2027-05-31", "2027-07-11", "Lina Farouk"],
    ["Anonymised test data from the client", "2027-05-17", "2027-05-23", "2027-05-26", "2027-06-01", "Salma Rahman"],
    ["Release for user acceptance testing", "2027-06-06", "2027-06-06", "2027-07-11", "2027-07-11", "Yousef Karim"],
    ["User acceptance testing", "2027-06-07", "2027-07-25", "2027-07-12", "2027-08-29", "Lina Farouk"],
    ["User acceptance testing complete", "2027-07-25", "2027-07-25", "2027-08-29", "2027-08-29", "Lina Farouk"],
    ["Prepare the training materials", "2027-06-07", "2027-07-04", "2027-07-12", "2027-08-08", "Dana Yassin"],
    ["Train forty client staff as trainers", "2027-07-05", "2027-07-18", "2027-08-09", "2027-08-22", "Hana Aziz"],
    ["Write the operations handbook", "2027-07-12", "2027-07-25", "2027-08-16", "2027-08-29", "Yousef Karim"],
    ["Migrate data and rehearse go-live", "2027-07-26", "2027-08-22", "2027-08-30", "2027-09-26", "Tariq Habib, Yousef Karim"],
    ["Keep the phone booking line running", "2027-08-09", "2027-08-22", "2027-09-13", "2027-09-26", "Hana Aziz"],
    ["Go-live", "2027-08-22", "2027-08-22", "2027-09-26", "2027-09-26", "Layla Haddad"],
    ["Hypercare support", "2027-08-23", "2027-09-19", "2027-09-27", "2027-10-24", "Yousef Karim, Sami Odeh"],
    ["Hand over and close the project", "2027-09-20", "2027-09-26", "2027-10-25", "2027-10-31", "Layla Haddad"]
  ];
  var at = (name) => WORK.find((r) => r[0] === name);
  var PAST = ["UX design and clickable prototype", "Write the solution design document", "Set up development and test environments", "Client review of the design", "Build secure messaging", "Solution design accepted", "Build appointment booking", "Integrate with the hospital information system"].map(at);
  var HELD = {
    main: [["Client review of the design", "2027-02-28", "Salma Rahman"], ["Solution design accepted", "2027-03-07", "Layla Haddad"]],
    after: [["Build appointment booking", "2027-04-11", "Tariq Habib"], ["Integrate with the hospital information system", "2027-04-18", "Sami Odeh, Yousef Karim"], ["Build test results and prescription renewals", "2027-04-25", "Tariq Habib"], ["Integration complete", "2027-04-30", "Yousef Karim"], ["Production environment ready", "2027-05-13", "Rami Aoun"], ["System testing", "2027-06-06", "Lina Farouk"], ["Release for user acceptance testing", "2027-06-15", "Yousef Karim"], ["Prepare the training materials", "2027-07-04", "Dana Yassin"], ["Train forty client staff as trainers", "2027-07-18", "Hana Aziz"], ["User acceptance testing", "2027-07-25", "Lina Farouk"], ["User acceptance testing complete", "2027-08-03", "Lina Farouk"], ["Migrate data and rehearse go-live", "2027-08-22", "Tariq Habib, Yousef Karim"], ["Go-live", "2027-08-31", "Layla Haddad"], ["Hypercare support", "2027-09-19", "Yousef Karim, Sami Odeh"], ["Hand over and close the project", "2027-09-26", "Layla Haddad"]],
    document: [["Set up development and test environments", "2027-02-21", "Tariq Habib"], ["Build secure messaging", "2027-03-21", "Sami Odeh"]]
  };
  var DECISIONS = [
    { due: "2027-03-15", name: "Add a second developer to the integration with the hospital information system for eight weeks.", short: "second developer", asks: "approve" },
    { due: "2027-03-24", name: "Ask Qamar for the interface specification of the hospital information system.", short: "interface specification", asks: "decide" }
  ];
  var DATED = [
    { on: "2027-03-15", name: "The client’s written approval of the hosting company.", asked: "Is Bayan Hosting approved in writing?" },
    ...DECISIONS.map((d) => ({ on: d.due, name: d.name })),
    ...[...HELD.main, ...HELD.after, ...HELD.document].filter(([, on]) => on > TODAY && on <= "2027-03-24").map(([name, on]) => ({ on, name }))
  ];

  // docs/ui/kit/roles/data.mjs
  var WHO = {
    ...PEOPLE,
    layla: ["LH", "Layla Haddad", "us"],
    hana: ["HA", "Hana Aziz", "us"],
    lina: ["LF", "Lina Farouk", "us"],
    noura: ["NA", "Noura Al-Faisal", "us"],
    khalid: ["KM", "Khalid Mansour", "client"]
  };
  var PROJECTS = {
    qpp: { code: "QPP", name: "Qamar patient portal", client: "Qamar Health Cluster", start: "2027-01-10", contract: "2027-08-31", likely: "2027-12-08", state: "risk", since: "2027-03-08" },
    qlr: { code: "QLR", name: "Qamar lab results app", client: "Qamar Health Cluster", start: "2026-03-01", contract: "2026-09-30", done: "2026-11-03", state: "done", since: "2026-11-10" },
    wgr: { code: "WGR", name: "Wadi Ghaim refill app", client: "Wadi Ghaim Pharmacies", start: "2027-01-03", contract: "2027-07-29", likely: "2027-07-15", state: "done", since: "2026-12-31" }
  };
  var MONEY = { budget: 36e5, spent: 406500, worth: 374400, forecast: 3908654, asPlanned: 3632100, to: "2027-02-28" };
  var SLIPS = () => [...MILESTONES.filter((m) => !m.done), BESIDE].sort((a, b) => a.due.localeCompare(b.due)).map((m) => ({ name: m.name, due: m.due, open: m.open, lands: m.plan, ...m.name === BESIDE.name ? { note: L("The contract says 15 May, a Saturday", "في العقد 15 مايو، ويوافق يوم سبت") } : {} }));
  var RISKS = () => [["The production environment is late because hosting is not approved.", L("No review date. The approval is needed by 15 March.", "بلا موعد مراجعة. الموافقة مطلوبة بحلول 15 مارس.")], ["Integration slips while test environments are unavailable.", L("No review date", "بلا موعد مراجعة")]];

  // docs/ui/kit/lib/icons.mjs
  var icons = {
    "SunHorizon": "M240 152h-40.45a74 74 0 0 0 .45-8 72 72 0 0 0-144 0 74 74 0 0 0 .45 8H16a8 8 0 0 0 0 16h224a8 8 0 0 0 0-16m-168-8a56 56 0 1 1 111.41 8H72.59a56 56 0 0 1-.59-8m144 56a8 8 0 0 1-8 8H48a8 8 0 0 1 0-16h160a8 8 0 0 1 8 8M72.84 43.58a8 8 0 0 1 14.32-7.16l8 16a8 8 0 0 1-14.32 7.16Zm-56 48.84a8 8 0 0 1 10.74-3.57l16 8a8 8 0 0 1-7.16 14.31l-16-8a8 8 0 0 1-3.58-10.74m192 15.16a8 8 0 0 1 3.58-10.73l16-8a8 8 0 1 1 7.16 14.31l-16 8a8 8 0 0 1-10.74-3.58m-48-55.16 8-16a8 8 0 0 1 14.32 7.16l-8 16a8 8 0 1 1-14.32-7.16",
    "SunHorizonFill": "M248 160a8 8 0 0 1-8 8H16a8 8 0 0 1 0-16h40.45a74 74 0 0 1-.45-8 72 72 0 0 1 144 0 74 74 0 0 1-.45 8H240a8 8 0 0 1 8 8m-40 32H48a8 8 0 0 0 0 16h160a8 8 0 0 0 0-16M80.84 59.58a8 8 0 0 0 14.32-7.16l-8-16a8 8 0 0 0-14.32 7.16Zm-60.42 43.58 16 8a8 8 0 1 0 7.16-14.31l-16-8a8 8 0 1 0-7.16 14.31M216 112a8 8 0 0 0 3.57-.84l16-8a8 8 0 1 0-7.16-14.31l-16 8A8 8 0 0 0 216 112m-51.58-48.84a8 8 0 0 0 10.74-3.58l8-16a8 8 0 0 0-14.32-7.16l-8 16a8 8 0 0 0 3.58 10.74",
    "MapTrifold": "M228.92 49.69a8 8 0 0 0-6.86-1.45l-61.13 15.28-61.35-30.68a8 8 0 0 0-5.52-.6l-64 16A8 8 0 0 0 24 56v144a8 8 0 0 0 9.94 7.76l61.13-15.28 61.35 30.68a8.15 8.15 0 0 0 3.58.84 8 8 0 0 0 1.94-.24l64-16A8 8 0 0 0 232 200V56a8 8 0 0 0-3.08-6.31M104 52.94l48 24v126.12l-48-24Zm-64 9.31 48-12v127.5l-48 12Zm176 131.5-48 12V78.25l48-12Z",
    "MapTrifoldFill": "M228.92 49.69a8 8 0 0 0-6.86-1.45l-61.13 15.28-61.35-30.68a8 8 0 0 0-5.52-.6l-64 16A8 8 0 0 0 24 56v144a8 8 0 0 0 9.94 7.76l61.13-15.28 61.35 30.68a8.15 8.15 0 0 0 3.58.84 8 8 0 0 0 1.94-.24l64-16A8 8 0 0 0 232 200V56a8 8 0 0 0-3.08-6.31M96 176a8 8 0 0 0-1.94.24L40 189.75V62.25l55.07-13.77.93.46Zm120 17.75-55.07 13.77-.93-.46V80a8 8 0 0 0 1.94-.23L216 66.25Z",
    "Kanban": "M216 48H40a8 8 0 0 0-8 8v152a16 16 0 0 0 16 16h40a16 16 0 0 0 16-16v-48h48v16a16 16 0 0 0 16 16h40a16 16 0 0 0 16-16V56a8 8 0 0 0-8-8M88 208H48v-80h40Zm0-96H48V64h40Zm64 32h-48V64h48Zm56 32h-40v-48h40Zm0-64h-40V64h40Z",
    "KanbanFill": "M160 56v96a8 8 0 0 1-8 8h-40a8 8 0 0 1-8-8V56a8 8 0 0 1 8-8h40a8 8 0 0 1 8 8m64-8h-40a8 8 0 0 0-8 8v52a4 4 0 0 0 4 4h48a4 4 0 0 0 4-4V56a8 8 0 0 0-8-8m4 80h-48a4 4 0 0 0-4 4v44a16 16 0 0 0 16 16h24a16 16 0 0 0 16-16v-44a4 4 0 0 0-4-4M80 48H40a8 8 0 0 0-8 8v52a4 4 0 0 0 4 4h48a4 4 0 0 0 4-4V56a8 8 0 0 0-8-8m4 80H36a4 4 0 0 0-4 4v76a16 16 0 0 0 16 16h24a16 16 0 0 0 16-16v-76a4 4 0 0 0-4-4",
    "PresentationChart": "M216 40h-80V24a8 8 0 0 0-16 0v16H40a16 16 0 0 0-16 16v120a16 16 0 0 0 16 16h39.36l-21.61 27a8 8 0 0 0 12.5 10l29.59-37h56.32l29.59 37a8 8 0 1 0 12.5-10l-21.61-27H216a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 136H40V56h176zm-112-56v24a8 8 0 0 1-16 0v-24a8 8 0 0 1 16 0m32-16v40a8 8 0 0 1-16 0v-40a8 8 0 0 1 16 0m32-16v56a8 8 0 0 1-16 0V88a8 8 0 0 1 16 0",
    "PresentationChartFill": "M216 40h-80V24a8 8 0 0 0-16 0v16H40a16 16 0 0 0-16 16v120a16 16 0 0 0 16 16h39.36l-21.61 27a8 8 0 0 0 12.5 10l29.59-37h56.32l29.59 37a8 8 0 1 0 12.5-10l-21.61-27H216a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M104 144a8 8 0 0 1-16 0v-24a8 8 0 0 1 16 0Zm32 0a8 8 0 0 1-16 0v-40a8 8 0 0 1 16 0Zm32 0a8 8 0 0 1-16 0V88a8 8 0 0 1 16 0Z",
    "BookOpenText": "M232 48h-72a40 40 0 0 0-32 16 40 40 0 0 0-32-16H24a8 8 0 0 0-8 8v144a8 8 0 0 0 8 8h72a24 24 0 0 1 24 24 8 8 0 0 0 16 0 24 24 0 0 1 24-24h72a8 8 0 0 0 8-8V56a8 8 0 0 0-8-8M96 192H32V64h64a24 24 0 0 1 24 24v112a39.8 39.8 0 0 0-24-8m128 0h-64a39.8 39.8 0 0 0-24 8V88a24 24 0 0 1 24-24h64ZM160 88h40a8 8 0 0 1 0 16h-40a8 8 0 0 1 0-16m48 40a8 8 0 0 1-8 8h-40a8 8 0 0 1 0-16h40a8 8 0 0 1 8 8m0 32a8 8 0 0 1-8 8h-40a8 8 0 0 1 0-16h40a8 8 0 0 1 8 8",
    "BookOpenTextFill": "M232 48h-64a32 32 0 0 0-32 32v87.73a8.17 8.17 0 0 1-7.47 8.25 8 8 0 0 1-8.53-8V80a32 32 0 0 0-32-32H24a8 8 0 0 0-8 8v144a8 8 0 0 0 8 8h72a24 24 0 0 1 24 23.94 7.9 7.9 0 0 0 5.12 7.55A8 8 0 0 0 136 232a24 24 0 0 1 24-24h72a8 8 0 0 0 8-8V56a8 8 0 0 0-8-8m-24 120h-39.73a8.17 8.17 0 0 1-8.25-7.47 8 8 0 0 1 8-8.53h39.73a8.17 8.17 0 0 1 8.25 7.47 8 8 0 0 1-8 8.53m0-32h-39.73a8.17 8.17 0 0 1-8.25-7.47 8 8 0 0 1 8-8.53h39.73a8.17 8.17 0 0 1 8.25 7.47 8 8 0 0 1-8 8.53m0-32h-39.73a8.17 8.17 0 0 1-8.27-7.47 8 8 0 0 1 8-8.53h39.73a8.17 8.17 0 0 1 8.27 7.47 8 8 0 0 1-8 8.53",
    "MagnifyingGlass": "m229.66 218.34-50.07-50.06a88.11 88.11 0 1 0-11.31 11.31l50.06 50.07a8 8 0 0 0 11.32-11.32M40 112a72 72 0 1 1 72 72 72.08 72.08 0 0 1-72-72",
    "MagnifyingGlassBold": "M232.49 215.51 185 168a92.12 92.12 0 1 0-17 17l47.53 47.54a12 12 0 0 0 17-17ZM44 112a68 68 0 1 1 68 68 68.07 68.07 0 0 1-68-68",
    "CaretUpDownBold": "M184.49 167.51a12 12 0 0 1 0 17l-48 48a12 12 0 0 1-17 0l-48-48a12 12 0 0 1 17-17L128 207l39.51-39.52a12 12 0 0 1 16.98.03m-96-79L128 49l39.51 39.52a12 12 0 0 0 17-17l-48-48a12 12 0 0 0-17 0l-48 48a12 12 0 0 0 17 17Z",
    "CaretDownBold": "m216.49 104.49-80 80a12 12 0 0 1-17 0l-80-80a12 12 0 0 1 17-17L128 159l71.51-71.52a12 12 0 0 1 17 17Z",
    "CaretRightBold": "m184.49 136.49-80 80a12 12 0 0 1-17-17L159 128 87.51 56.49a12 12 0 1 1 17-17l80 80a12 12 0 0 1-.02 17",
    "CaretLeftBold": "M168.49 199.51a12 12 0 0 1-17 17l-80-80a12 12 0 0 1 0-17l80-80a12 12 0 0 1 17 17L97 128Z",
    "CheckBold": "m232.49 80.49-128 128a12 12 0 0 1-17 0l-56-56a12 12 0 1 1 17-17L96 183 215.51 63.51a12 12 0 0 1 17 17Z",
    "PlusBold": "M228 128a12 12 0 0 1-12 12h-76v76a12 12 0 0 1-24 0v-76H40a12 12 0 0 1 0-24h76V40a12 12 0 0 1 24 0v76h76a12 12 0 0 1 12 12",
    "MinusBold": "M228 128a12 12 0 0 1-12 12H40a12 12 0 0 1 0-24h176a12 12 0 0 1 12 12",
    "XBold": "M208.49 191.51a12 12 0 0 1-17 17L128 145l-63.51 63.49a12 12 0 0 1-17-17L111 128 47.51 64.49a12 12 0 0 1 17-17L128 111l63.51-63.52a12 12 0 0 1 17 17L145 128Z",
    "ArrowRightBold": "m224.49 136.49-72 72a12 12 0 0 1-17-17L187 140H40a12 12 0 0 1 0-24h147l-51.49-51.52a12 12 0 0 1 17-17l72 72a12 12 0 0 1-.02 17.01",
    "LockSimple": "M208 80h-32V56a48 48 0 0 0-96 0v24H48a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V96a16 16 0 0 0-16-16M96 56a32 32 0 0 1 64 0v24H96Zm112 152H48V96h160z",
    "DotsThreeBold": "M144 128a16 16 0 1 1-16-16 16 16 0 0 1 16 16m-84-16a16 16 0 1 0 16 16 16 16 0 0 0-16-16m136 0a16 16 0 1 0 16 16 16 16 0 0 0-16-16",
    "GearSix": "M128 80a48 48 0 1 0 48 48 48.05 48.05 0 0 0-48-48m0 80a32 32 0 1 1 32-32 32 32 0 0 1-32 32m109.94-52.79a8 8 0 0 0-3.89-5.4l-29.83-17-.12-33.62a8 8 0 0 0-2.83-6.08 111.9 111.9 0 0 0-36.72-20.67 8 8 0 0 0-6.46.59L128 41.85 97.88 25a8 8 0 0 0-6.47-.6 112.1 112.1 0 0 0-36.68 20.75 8 8 0 0 0-2.83 6.07l-.15 33.65-29.83 17a8 8 0 0 0-3.89 5.4 106.5 106.5 0 0 0 0 41.56 8 8 0 0 0 3.89 5.4l29.83 17 .12 33.62a8 8 0 0 0 2.83 6.08 111.9 111.9 0 0 0 36.72 20.67 8 8 0 0 0 6.46-.59L128 214.15 158.12 231a7.9 7.9 0 0 0 3.9 1 8.1 8.1 0 0 0 2.57-.42 112.1 112.1 0 0 0 36.68-20.73 8 8 0 0 0 2.83-6.07l.15-33.65 29.83-17a8 8 0 0 0 3.89-5.4 106.5 106.5 0 0 0-.03-41.52m-15 34.91-28.57 16.25a8 8 0 0 0-3 3c-.58 1-1.19 2.06-1.81 3.06a7.94 7.94 0 0 0-1.22 4.21l-.15 32.25a95.9 95.9 0 0 1-25.37 14.3L134 199.13a8 8 0 0 0-3.91-1h-3.83a8.1 8.1 0 0 0-4.1 1l-28.84 16.1A96 96 0 0 1 67.88 201l-.11-32.2a8 8 0 0 0-1.22-4.22c-.62-1-1.23-2-1.8-3.06a8.1 8.1 0 0 0-3-3.06l-28.6-16.29a90.5 90.5 0 0 1 0-28.26l28.52-16.28a8 8 0 0 0 3-3c.58-1 1.19-2.06 1.81-3.06a7.94 7.94 0 0 0 1.22-4.21l.15-32.25a95.9 95.9 0 0 1 25.37-14.3L122 56.87a8 8 0 0 0 4.1 1h3.64a8.1 8.1 0 0 0 4.1-1l28.84-16.1A96 96 0 0 1 188.12 55l.11 32.2a8 8 0 0 0 1.22 4.22c.62 1 1.23 2 1.8 3.06a8.1 8.1 0 0 0 3 3.06l28.6 16.29a90.5 90.5 0 0 1 .05 28.29Z",
    "Moon": "M233.54 142.23a8 8 0 0 0-8-2 88.08 88.08 0 0 1-109.8-109.8 8 8 0 0 0-10-10 104.84 104.84 0 0 0-52.91 37A104 104 0 0 0 136 224a103.1 103.1 0 0 0 62.52-20.88 104.84 104.84 0 0 0 37-52.91 8 8 0 0 0-1.98-7.98m-44.64 48.11A88 88 0 0 1 65.66 67.11a89 89 0 0 1 31.4-26A106 106 0 0 0 96 56a104.11 104.11 0 0 0 104 104 106 106 0 0 0 14.92-1.06 89 89 0 0 1-26.02 31.4",
    "Translate": "m247.15 212.42-56-112a8 8 0 0 0-14.31 0l-21.71 43.43A88 88 0 0 1 108 126.93 103.65 103.65 0 0 0 135.69 64H160a8 8 0 0 0 0-16h-56V32a8 8 0 0 0-16 0v16H32a8 8 0 0 0 0 16h87.63A87.76 87.76 0 0 1 96 116.35a87.7 87.7 0 0 1-19-31 8 8 0 1 0-15.08 5.34A103.6 103.6 0 0 0 84 127a87.55 87.55 0 0 1-52 17 8 8 0 0 0 0 16 103.46 103.46 0 0 0 64-22.08 104.2 104.2 0 0 0 51.44 21.31l-26.6 53.19a8 8 0 0 0 14.31 7.16L148.94 192h70.11l13.79 27.58A8 8 0 0 0 240 224a8 8 0 0 0 7.15-11.58M156.94 176 184 121.89 211.05 176Z",
    "SignOut": "M120 216a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8h64a8 8 0 0 1 0 16H56v160h56a8 8 0 0 1 8 8m109.66-93.66-40-40a8 8 0 0 0-11.32 11.32L204.69 120H112a8 8 0 0 0 0 16h92.69l-26.35 26.34a8 8 0 0 0 11.32 11.32l40-40a8 8 0 0 0 0-11.32",
    "Buildings": "M240 208h-16V96a16 16 0 0 0-16-16h-64V32a16 16 0 0 0-24.88-13.32L39.12 72A16 16 0 0 0 32 85.34V208H16a8 8 0 0 0 0 16h224a8 8 0 0 0 0-16M208 96v112h-64V96ZM48 85.34 128 32v176H48ZM112 112v16a8 8 0 0 1-16 0v-16a8 8 0 1 1 16 0m-32 0v16a8 8 0 0 1-16 0v-16a8 8 0 1 1 16 0m0 56v16a8 8 0 0 1-16 0v-16a8 8 0 0 1 16 0m32 0v16a8 8 0 0 1-16 0v-16a8 8 0 0 1 16 0",
    "CalendarBlank": "M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160z",
    "PaperPlaneTilt": "M227.32 28.68a16 16 0 0 0-15.66-4.08h-.15L19.57 82.84a16 16 0 0 0-2.49 29.8L102 154l41.3 84.87a15.86 15.86 0 0 0 14.44 9.13q.69 0 1.38-.06a15.88 15.88 0 0 0 14-11.51l58.2-191.94v-.15a16 16 0 0 0-4-15.66m-69.49 203.17-.05.14v-.07l-40.06-82.3 48-48a8 8 0 0 0-11.31-11.31l-48 48-82.33-40.06h-.07.14L216 40Z",
    "ArrowUUpLeftBold": "M236 144a68.07 68.07 0 0 1-68 68H80a12 12 0 0 1 0-24h88a44 44 0 0 0 0-88H61l27.52 27.51a12 12 0 0 1-17 17l-48-48a12 12 0 0 1 0-17l48-48a12 12 0 1 1 17 17L61 76h107a68.08 68.08 0 0 1 68 68",
    "ArrowUpBold": "M208.49 120.49a12 12 0 0 1-17 0L140 69v147a12 12 0 0 1-24 0V69l-51.51 51.49a12 12 0 0 1-17-17l72-72a12 12 0 0 1 17 0l72 72a12 12 0 0 1 0 17",
    "Table": "M224 48H32a8 8 0 0 0-8 8v136a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a8 8 0 0 0-8-8M40 112h40v32H40Zm56 0h120v32H96Zm120-48v32H40V64ZM40 160h40v32H40Zm176 32H96v-32h120z",
    "DownloadSimple": "M224 144v64a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8v-64a8 8 0 0 1 16 0v56h160v-56a8 8 0 0 1 16 0m-101.66 5.66a8 8 0 0 0 11.32 0l40-40a8 8 0 0 0-11.32-11.32L136 124.69V32a8 8 0 0 0-16 0v92.69L93.66 98.34a8 8 0 0 0-11.32 11.32Z",
    "PencilSimple": "m227.31 73.37-44.68-44.69a16 16 0 0 0-22.63 0L36.69 152A15.86 15.86 0 0 0 32 163.31V208a16 16 0 0 0 16 16h44.69a15.86 15.86 0 0 0 11.31-4.69L227.31 96a16 16 0 0 0 0-22.63M92.69 208H48v-44.69l88-88L180.69 120ZM192 108.68 147.31 64l24-24L216 84.68Z",
    "SunDim": "M120 40v-8a8 8 0 0 1 16 0v8a8 8 0 0 1-16 0m72 88a64 64 0 1 1-64-64 64.07 64.07 0 0 1 64 64m-16 0a48 48 0 1 0-48 48 48.05 48.05 0 0 0 48-48M58.34 69.66a8 8 0 0 0 11.32-11.32l-8-8a8 8 0 0 0-11.32 11.32Zm0 116.68-8 8a8 8 0 0 0 11.32 11.32l8-8a8 8 0 0 0-11.32-11.32M192 72a8 8 0 0 0 5.66-2.34l8-8a8 8 0 0 0-11.32-11.32l-8 8A8 8 0 0 0 192 72m5.66 114.34a8 8 0 0 0-11.32 11.32l8 8a8 8 0 0 0 11.32-11.32ZM40 120h-8a8 8 0 0 0 0 16h8a8 8 0 0 0 0-16m88 88a8 8 0 0 0-8 8v8a8 8 0 0 0 16 0v-8a8 8 0 0 0-8-8m96-88h-8a8 8 0 0 0 0 16h8a8 8 0 0 0 0-16",
    "ChatCircle": "M128 24a104 104 0 0 0-91.82 152.88l-11.35 34.05a16 16 0 0 0 20.24 20.24l34.05-11.35A104 104 0 1 0 128 24m0 192a87.87 87.87 0 0 1-44.06-11.81 8 8 0 0 0-6.54-.67L40 216l12.47-37.4a8 8 0 0 0-.66-6.54A88 88 0 1 1 128 216",
    "CloudSlash": "M53.92 34.62a8 8 0 1 0-11.84 10.76l39.24 43.17-.06.12A65 65 0 0 0 72 88a64 64 0 0 0 0 128h88a87.3 87.3 0 0 0 31.8-5.93l10.28 11.31a8 8 0 1 0 11.84-10.76ZM160 200H72a48 48 0 0 1 0-96c1.1 0 2.2 0 3.3.12A88.4 88.4 0 0 0 72 128a8 8 0 0 0 16 0 72.3 72.3 0 0 1 5.06-26.54l87 95.7A71.7 71.7 0 0 1 160 200m88-72a87.9 87.9 0 0 1-22.35 58.61A8 8 0 0 1 213.71 176a72 72 0 0 0-96.34-106 8 8 0 0 1-9.48-12.89A88 88 0 0 1 248 128",
    "WarningCircleFill": "M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m-8 56a8 8 0 0 1 16 0v56a8 8 0 0 1-16 0Zm8 104a12 12 0 1 1 12-12 12 12 0 0 1-12 12",
    "SidebarSimple": "M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M40 56h40v144H40Zm176 144H96V56h120z",
    "Copy": "M216 32H88a8 8 0 0 0-8 8v40H40a8 8 0 0 0-8 8v128a8 8 0 0 0 8 8h128a8 8 0 0 0 8-8v-40h40a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8m-56 176H48V96h112Zm48-48h-32V88a8 8 0 0 0-8-8H96V48h112Z",
    "ListBullets": "M80 64a8 8 0 0 1 8-8h128a8 8 0 0 1 0 16H88a8 8 0 0 1-8-8m136 56H88a8 8 0 0 0 0 16h128a8 8 0 0 0 0-16m0 64H88a8 8 0 0 0 0 16h128a8 8 0 0 0 0-16M44 52a12 12 0 1 0 12 12 12 12 0 0 0-12-12m0 64a12 12 0 1 0 12 12 12 12 0 0 0-12-12m0 64a12 12 0 1 0 12 12 12 12 0 0 0-12-12"
  };

  // docs/ui/kit/lib/html.mjs
  var icon = (name, { size = 20, flip = false, cls = "" } = {}) => `<svg class="ic ${flip ? "flip" : ""} ${cls}" width="${size}" height="${size}" viewBox="0 0 256 256" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  var deputyStone = (w = 18) => `<svg width="${w}" height="${(w * 0.61).toFixed(1)}" viewBox="36.5 11.3 35 21.3" aria-hidden="true"><path fill="#FF5F1A" d="M70.94 20.52C70.39 14.34 64.98 11 54.82 11.89C44.66 12.78 36.52 17.31 37.06 23.48C37.67 30.46 42.34 33.06 54.87 31.96C67.4 30.87 71.55 27.49 70.94 20.52Z"/></svg>`;
  var attrs = (o) => Object.entries(o).filter(([, v]) => v !== void 0 && v !== null && v !== false).map(([k, v]) => ` ${k}="${v === true ? "" : v}"`).join("");

  // docs/ui/kit/parts/controls.mjs
  var go = (words2, act2, o = {}) => `<button class="btn go${o.wide ? " wide" : ""}"${attrs({ "data-do": act2, "data-key": act2, "aria-describedby": o.by })}>${words2}</button>`;
  var act = (words2, to, o = {}) => to && !to.startsWith("#") && !to.endsWith(".html") ? `<button class="act${o.sm ? " sm" : ""}"${attrs({ "data-do": to, "data-key": to, "aria-expanded": o.open === void 0 ? null : String(o.open), "aria-controls": o.open ? o.opens : null })}>${words2}${o.icon ?? ""}</button>` : `<a class="act${o.sm ? " sm" : ""}" href="${to ? to === "#" ? "#" : `${to}${location.hash}` : "#"}">${words2}${o.icon ?? ""}</a>`;
  var done = (words2, undo, took = "") => `<span class="said" tabindex="-1" data-took="${took}">${icon("CheckBold", { size: 16 })}${words2}</span>${undo ? act(L("Undo", "تراجع"), undo, { sm: true }) : ""}`;
  var CLAUSES = {
    4.3: ["Services agreement, page 2", "The release for user acceptance testing is due on <mark>15 June 2027</mark>."],
    4.4: ["Services agreement, page 2", "Go-live shall take place <mark>no later than 31 August 2027</mark>."],
    "B.2": ["Annex B, page 1", "<mark>M4 Release for user acceptance testing: 22 June 2027.</mark> M5 User acceptance testing complete: 3 August 2027. M6 Go-live: 31 August 2027."],
    "B.3": ["Annex B, page 1", "The Supplier reports progress to the steering committee <mark>monthly</mark>."],
    "B.4": ["Annex B, page 1", "The production environment will be hosted by Bayan Hosting in its Riyadh data centre, <mark>subject to the Client’s written approval</mark> under clause 11.2."],
    1.1: ["Services agreement, page 1", "“Portal” means the web and mobile patient portal <mark>described in Annex A</mark>."],
    1.3: ["Services agreement, page 1", "“Working day” means Sunday to Thursday, <mark>excluding public holidays</mark> in the Kingdom of Saudi Arabia."],
    6.2: ["Services agreement, page 3", "The Supplier shall send the Client a written progress report <mark>every two weeks</mark>."],
    7.1: ["Services agreement, page 3", "The Client shall review each deliverable and either accept it or list its defects in writing <mark>within ten (10) working days</mark> of receipt."],
    8.2: ["Services agreement, page 3", "The fee is payable in instalments: 10% on signature; <mark>20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live</mark>; and 10% at the end of the warranty period."],
    M1: ["Annex B, page 1", "<mark>M1 Project kick-off: 17 January 2027.</mark> M2 Solution design document accepted: 7 March 2027."],
    M2: ["Annex B, page 1", "M1 Project kick-off: 17 January 2027. <mark>M2 Solution design document accepted: 7 March 2027.</mark> M3 Integration with the hospital information system complete: 30 April 2027."],
    M3: ["Annex B, page 1", "M2 Solution design document accepted: 7 March 2027. <mark>M3 Integration with the hospital information system complete: 30 April 2027.</mark>"],
    M5: ["Annex B, page 1", "M4 Release for user acceptance testing: 22 June 2027. <mark>M5 User acceptance testing complete: 3 August 2027.</mark> M6 Go-live: 31 August 2027."],
    "B.5": ["Annex B, page 1", "The hosting subcontractor shall have the production environment ready <mark>by 15 May 2027</mark>.", () => L("15 May is a Saturday, so the Schedule holds 13 May, the last working day before it.", "15 مايو يوم سبت، ولذلك يحمل الجدول الزمني 13 مايو، آخر يوم عمل قبله.")],
    D1: [() => L("Risks and issues", "المخاطر والمشكلات"), "The client’s written approval of the hosting company.", () => L("Needed by 15 March. No owner.", "مطلوبة بحلول 15 مارس. بلا مسؤول.")],
    lesson: ["Qamar lab results app, 23 November 2026", "Hosting approval took <mark>seven weeks, not ten working days</mark>. Send the hosting form to Qamar’s IT security office in the first week, and log the approval as a dependency with its date."]
  };
  var words = (key) => key === "lesson" ? L("Qamar lab results app", typed("Qamar lab results app")) : key === "D1" ? L("Dependency D1", "الاعتمادية <bdi>D1</bdi>") : /^M/.test(key) ? L(`Annex B, ${key}`, `الملحق B، <bdi>${key}</bdi>`) : /^B/.test(key) ? annex(key) : clause(key);
  var src = (key, text) => `<button class="src" data-src="${key}" aria-haspopup="dialog">${text ?? words(key)}</button>`;
  var clauseCard = (key) => {
    const [where, text, note2] = CLAUSES[key];
    const own = typeof where === "function";
    const place = own ? where() : typed(where);
    const end = key === "lesson" ? `<div class="acts" style="margin-top:6px">${[["Useful", "مفيد"], ["Make it a risk", "تحويله إلى خطر"], ["Not for this project", "لا يناسب هذا المشروع"]].map(([e, a]) => act(L(e, a), "none", { sm: true })).join("")}</div>` : own ? act(L("Open the dependency", "فتح الاعتمادية"), "#", { sm: true }) : act(L("Open the document", "فتح المستند"), "#", { sm: true });
    return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key).replace(/<[^>]+>/g, "")}"><p class="t-small mute">${words(key)} · ${place}</p><p class="quote${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:8px">${text}</p>${note2 ? `<p class="t-note mute" style="margin-top:8px">${note2()}</p>` : ""}${end}</div>`;
  };
  var answers = (name, items, chosen, o = {}) => `<div class="answers${o.stack ? " stack" : ""}${o.four ? " four" : ""}" role="group" aria-label="${o.label}">${items.map(([id, w, what]) => `<button aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}</span>${what ? `<small>${what}</small>` : ""}</button>`).join("")}</div>`;
  var lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(" ")}</h1>`;
  var head = (words2, way = "", o = {}) => `<header class="hd${o.tall ? " tall" : ""}${o.sub ? " sub" : ""}"><h2 class="${o.sub ? "t-name" : "t-title"}">${words2}</h2>${way ? `<span class="acts">${way}</span>` : ""}</header>`;
  var field = (labelText, input, o = {}) => `<label style="display:block"><span class="t-note b" style="display:block;margin-bottom:6px">${labelText}</span><span class="field${o.error ? " bad" : ""}">${input}${o.end ?? ""}</span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;

  // docs/ui/kit/roles/clauses.mjs
  var page = (n) => `Services agreement, page ${n}`;
  Object.assign(CLAUSES, {
    2.4: [page(1), "Anything not described in this clause or in Annex A <mark>is outside the scope of this Agreement</mark> and may be added only through clause 10."],
    3.1: [page(2), "This Agreement starts on <mark>10 January 2027 (“the Start Date”)</mark> and ends twelve (12) months after Go-live, at the end of the warranty period."],
    4.1: [page(2), "The Supplier shall deliver: (a) the solution design document; (b) the Portal release for user acceptance testing; <mark>(c) the production release; (d) the training materials; and (e) the operations handbook</mark>."],
    4.2: [page(2), "The solution design document is <mark>due forty-five (45) days after the Start Date</mark>."],
    5.1: [page(2), "The Client shall name a project sponsor and a single point of contact <mark>within five (5) working days</mark> of the Start Date."],
    5.2: [page(2), "The Client shall provide access to test environments of the hospital information system <mark>within twenty (20) working days</mark> of the Start Date."],
    7.2: [page(3), "<mark>The Portal release is accepted when</mark> it passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects."],
    7.3: [page(3), "If the Client does not respond within the period in clause 7.1, <mark>the deliverable is deemed accepted</mark>."],
    8.1: [page(3), "The total fee is <mark>SAR 4,800,000</mark> (four million eight hundred thousand Saudi riyals), <mark>excluding VAT</mark>."],
    8.3: [page(3), "The Client shall pay each valid invoice <mark>within forty-five (45) days</mark> of receipt."],
    9.1: [page(3), "If Go-live is delayed beyond the date in clause 4.4 for reasons attributable to the Supplier, the Supplier shall pay a penalty of <mark>0.5% of the total fee for each week of delay</mark>."],
    9.2: [page(3), "Penalties under this clause <mark>shall not exceed 10% of the total fee</mark>."],
    10.1: [page(4), "Either party may request a change in writing. The Supplier shall assess its effect on scope, schedule and fees <mark>within ten (10) working days</mark>."],
    10.2: [page(4), "No change is binding <mark>until both parties have signed a change order</mark>."]
  });

  // docs/ui/kit/tokens.mjs
  var layout = { phoneMax: 699, tabletMax: 1099 };
  var sizeClass = (width) => width <= layout.phoneMax ? "phone" : width <= layout.tabletMax ? "tablet" : "desktop";
  var wide = 900;
  var forms = { chain: [600, 960], slip: [600, 960], post: [600, 960], cascade: [480], wait: [480], moves: [440], countdown: [600], compare: [600, 1e3] };
  var columns = {
    desktop: { start: 312, end: 64, gutter: 24, max: 1560 },
    railed: { start: 136, end: 64, gutter: 24, max: 1560 },
    tablet: { start: 124, end: 40, gutter: 24, max: 1560 },
    phone: { start: 20, end: 20, gutter: 16, max: 1560 }
  };
  var contentWidth = (width, rail3 = false) => {
    const size = sizeClass(width);
    const c = columns[size === "desktop" && rail3 ? "railed" : size];
    return Math.min(width - c.start - c.end, c.max);
  };
  var bandPad = { desktop: 56, tablet: 48, phone: 36 };
  var type = {
    lead: { weight: 600, grow: 1.3, en: { desktop: [60, 64, -0.042], tablet: [48, 52, -0.04], phone: [34, 38, -0.036] }, ar: { desktop: [68, 96, 0], tablet: [52, 74, 0], phone: [36, 52, 0] } },
    title: { weight: 600, grow: 1.6, en: { desktop: [28, 34, -0.022], tablet: [26, 32, -0.022], phone: [24, 30, -0.02] }, ar: { desktop: [28, 42, 0], tablet: [26, 40, 0], phone: [24, 36, 0] } },
    name: { weight: 600, en: { desktop: [20, 27, -0.013], tablet: [19, 26, -0.012], phone: [18, 24, -0.011] }, ar: { desktop: [20, 32, 0], tablet: [19, 31, 0], phone: [18, 29, 0] } },
    body: { weight: 400, en: { desktop: [16, 24, -5e-3], tablet: [16, 24, -5e-3], phone: [16, 23, -5e-3] }, ar: { desktop: [16, 28, 0], tablet: [16, 28, 0], phone: [16, 27, 0] } },
    note: { weight: 400, en: { desktop: [14, 20, 0], tablet: [14, 20, 0], phone: [14, 20, 0] }, ar: { desktop: [14, 23, 0], tablet: [14, 23, 0], phone: [14, 23, 0] } },
    small: { weight: 500, en: { desktop: [13, 18, 0], tablet: [13, 18, 0], phone: [13, 18, 0] }, ar: { desktop: [13, 21, 0], tablet: [13, 21, 0], phone: [13, 21, 0] } }
  };
  var color = {
    light: {
      paper: "#ffffff",
      quiet: "#f5f5f7",
      raised: "#ffffff",
      fill: "#e8e8ed",
      ink: "#1d1d1f",
      mute: "#636366",
      planned: "#86868b",
      hair: "#d9d9de",
      control: "#86868b",
      late: "#d92d3a",
      lateInk: "#b8232f",
      risk: "#e8a100",
      riskEdge: "#9a6700",
      riskInk: "#7d5300",
      today: "#0066cc",
      focus: "#0071e3",
      accent: "#ff5f1a",
      accentHover: "#f25415",
      onAccent: "#1d1d1f",
      accentInk: "#b33c0d",
      faceUs: "#e4e4e9",
      onFaceUs: "#1d1d1f",
      faceClient: "#6e4bd8",
      faceVendor: "#0f766e",
      onFace: "#ffffff",
      glass: "rgba(248,248,250,0.84)",
      glassPlain: "rgba(248,248,250,0.98)",
      glassEdge: "rgba(29,29,31,0.09)",
      hover: "rgba(29,29,31,0.055)",
      scrim: "rgba(29,29,31,0.32)"
    },
    dark: {
      paper: "#0b0b0d",
      quiet: "#17171a",
      raised: "#232327",
      fill: "#2e2e32",
      ink: "#f5f5f7",
      mute: "#a1a1a6",
      planned: "#85858b",
      hair: "#36363b",
      control: "#8e8e93",
      late: "#ff5a55",
      lateInk: "#ff7a74",
      risk: "#e8a100",
      riskEdge: "#e8a100",
      riskInk: "#f0b429",
      today: "#409cff",
      focus: "#409cff",
      accent: "#ff7a3d",
      accentHover: "#ff8f5c",
      onAccent: "#1d1d1f",
      accentInk: "#ff7a3d",
      faceUs: "#3c3c41",
      onFaceUs: "#f5f5f7",
      faceClient: "#7a5cdc",
      faceVendor: "#0f7d74",
      onFace: "#ffffff",
      glass: "rgba(29,29,32,0.86)",
      glassPlain: "rgba(29,29,32,0.98)",
      glassEdge: "rgba(255,255,255,0.11)",
      hover: "rgba(255,255,255,0.075)",
      scrim: "rgba(0,0,0,0.55)"
    }
  };
  var elevation = {
    light: { lift: [[0, 1, 2, "rgba(29,29,31,0.10)"], [0, 6, 18, "rgba(29,29,31,0.08)"]], float: [[0, 1, 2, "rgba(29,29,31,0.06)"], [0, 18, 48, "rgba(29,29,31,0.14)"]] },
    dark: { lift: [[0, 0, 0, "rgba(255,255,255,0.11)", 1]], float: [[0, 0, 0, "rgba(255,255,255,0.08)", 1], [0, 20, 50, "rgba(0,0,0,0.62)"]] }
  };
  var radius = { field: 12, choice: 16, card: 22, sheet: 28, pill: 999 };
  var motion = { press: 100, quick: 150, standard: 250, deck: 350, bend: 480, pressScale: 0.97, reducedFade: 150, curve: "cubic-bezier(0.2,0.8,0.2,1)" };
  var marks = {
    tick: { pitch: 6, width: 2, tall: 22, short: 14, off: 7, most: 45 },
    stone: { flat: [16, 10], risen: [13, 14], upright: [10, 16], gap: 5 },
    face: { large: 64, medium: 48, phone: 40, small: 32 },
    bar: { height: 6, thick: 10 },
    line: { past: 5, pace: 4, plan: 2.25, contract: 1.5, hair: 1 }
  };
  var most = { late: 2, stones: 20, rows: 8, phoneRows: 7, flags: 7 };
  var px = (n) => `${n}px`;
  var rem = (n, most2) => most2 ? `min(${n / 16}rem,${Number((n * most2).toFixed(2))}px)` : `${n / 16}rem`;
  var shadow = (list) => list.map(([x, y, b, c, s2 = 0]) => `${x}px ${y}px ${b}px ${s2}px ${c}`).join(",");
  var kebab = (s2) => s2.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  var roles = (look) => `${Object.entries(color[look]).map(([k, v]) => `--${kebab(k)}:${v}`).join(";")};--lift:${shadow(elevation[look].lift)};--float:${shadow(elevation[look].float)}`;
  function css() {
    let out = `:root{${roles("light")};--r-field:${px(radius.field)};--r-choice:${px(radius.choice)};--r-card:${px(radius.card)};--r-sheet:${px(radius.sheet)};--curve:${motion.curve}}
html.dark{${roles("dark")}}
@media print{html.dark{${roles("light")}}}
`;
    for (const size of ["desktop", "tablet", "phone", "railed"]) {
      const c = columns[size];
      if (size === "railed") {
        out += `html[data-size=desktop].railed{--start:${px(c.start)}}
`;
        break;
      }
      out += `html[data-size=${size}]{--start:${px(c.start)};--end:${px(c.end)};--gut:${px(c.gutter)};--max:${px(c.max)};--band:${px(bandPad[size])}}
`;
      for (const [name, t] of Object.entries(type)) for (const lang of ["en", "ar"]) {
        const [fs, lh, track] = t[lang][size];
        out += `:where(html[data-size=${size}][lang=${lang}]) .t-${name}{font-size:${rem(fs, t.grow)};line-height:${rem(lh, t.grow)};letter-spacing:${track}em;font-weight:${t.weight}}
`;
      }
    }
    return out;
  }

  // docs/ui/kit/draw/frame.mjs
  var f = (n) => Number(n.toFixed(2));
  var path = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.cap ? ` stroke-linecap="${o.cap}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.join ? ` stroke-linejoin="${o.join}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}${o.id ? ` data-id="${o.id}"` : ""}${o.tag ? ` ${o.tag}` : ""}/>`;
  var hline = (a, b, y, o) => path(`M${f(a)} ${f(y)}H${f(b)}`, o);
  var vline = (x, a, b, o) => path(`M${f(x)} ${f(a)}V${f(b)}`, o);
  var label = (s2, y, html, { w = 160, a = "start", cls = "", id, lane, mid, silent, lands, tag } = {}) => {
    const left2 = a === "mid" ? s2 - w / 2 : a === "end" ? s2 - w : s2;
    const kind = [a !== "start" && `at-${a}`, mid && "midway", lands && "lands", cls].filter(Boolean).join(" ");
    return `<div class="lb${kind ? ` ${kind}` : ""}"${id ? ` data-id="${id}"` : ""}${lane ? ` data-lane="${lane}"` : ""}${silent ? ' aria-hidden="true"' : ""}${tag ? ` ${tag}` : ""} style="inset-inline-start:${f(left2)}px;top:${f(y)}px;width:${f(w)}px;text-align:${a === "mid" ? "center" : a}"><div class="gr">${html}</div></div>`;
  };
  var layer = (w, h, inner, cls, said) => `<svg width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}"${[env.rtl && "turned", cls].some(Boolean) ? ` class="${[env.rtl && "turned", cls].filter(Boolean).join(" ")}"` : ""}${said ? ` role="img" aria-label="${said.replace(/"/g, "&quot;")}"` : ' aria-hidden="true"'}>${inner}</svg>`;
  var frame = ({ w, h, svg, over = "", labels = [], alt, step, down, show = 1 }) => `<div class="draw"${step ? ` data-step="${step.toFixed(4)}"` : ""}${down ? " data-down" : ""} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ""}">${layer(w, h, svg, "", alt)}${labels.join("")}${over ? layer(w, h, over, "over", "") : ""}</div>`;
  var scale = (from, to, a, b) => {
    const per = (b - a) / (to - from);
    return { per, at: (d) => a + (d - from) * per };
  };

  // docs/ui/kit/draw/marks.mjs
  var { tick, stone: S } = marks;
  var pebble = (w, h) => {
    const p = (x, y) => `${(x * w).toFixed(2)} ${(y * h).toFixed(2)}`;
    return `M${p(0, 0.55)}C${p(0, 0.2)} ${p(0.22, 0)} ${p(0.54, 0)}S${p(1, 0.17)} ${p(1, 0.52)}S${p(0.8, 1)} ${p(0.48, 1)}S${p(0, 0.86)} ${p(0, 0.55)}Z`;
  };
  var standing = (w, h) => {
    const p = (x, y) => `${(x * w).toFixed(2)} ${(y * h).toFixed(2)}`;
    return `M${p(0.47, 0)}C${p(0.82, 0)} ${p(1, 0.24)} ${p(1, 0.55)}S${p(0.84, 1)} ${p(0.52, 1)}S${p(0, 0.86)} ${p(0, 0.55)}S${p(0.14, 0)} ${p(0.47, 0)}Z`;
  };
  var STATES = {
    done: { box: S.flat, fill: "var(--ink)" },
    risk: { box: S.risen, fill: "var(--risk)", line: "var(--risk-edge)", w: 1.25 },
    late: { box: S.upright, fill: "var(--late)" },
    open: { box: S.flat, line: "var(--ink)", w: 1.6 },
    forecast: { box: S.flat, line: "var(--ink)", w: 1.6, dash: "2.6 2.4" },
    none: { box: S.flat, none: true }
  };
  var stoneWidth = (state) => STATES[state].box[0];
  var stoneAt = (state, x, y, k = 1) => {
    const t = STATES[state];
    const [w, h] = t.box.map((n) => n * k);
    if (t.none) return path(`M${x - w * 0.3} ${y - h * 0.5}H${x + w * 0.3}`, { line: "var(--planned)", w: 2, cap: "round" });
    const inset = t.line ? t.w * k / 2 : 0;
    const d = (state === "late" ? standing : pebble)(w - inset * 2, h - inset * 2);
    return `<g transform="translate(${(x - w / 2 + inset).toFixed(2)} ${(y - h + inset).toFixed(2)})">${path(d, { fill: t.fill ?? "none", line: t.line, w: t.w, dash: t.dash })}</g>`;
  };
  var stones = (states, { k: size = 1, gap = S.gap, alt, still } = {}) => {
    const k = size * (still ? 1 : env.scale);
    let x = 0;
    const foot = Math.ceil(16 * k);
    const parts = states.map((s2) => {
      const w2 = stoneWidth(s2) * k;
      const out = stoneAt(s2, x + w2 / 2, foot, k);
      x += w2 + gap * k;
      return out;
    });
    const w = Math.ceil(Math.max(0, x - gap * k));
    return `<svg class="stones${env.rtl ? " turned" : ""}" width="${w}" height="${foot}" viewBox="0 0 ${w} ${foot}"${alt ? ` role="img" aria-label="${alt}"` : ' aria-hidden="true"'}>${parts.join("")}</svg>`;
  };
  var stone = (state, k = 1) => stones([state], { k });
  var diamond = (x, y, r) => {
    const q = r * 0.26;
    const n = (v) => v.toFixed(2);
    return `M${n(x - q)} ${n(y - r + q)}Q${n(x)} ${n(y - r - q * 0.2)} ${n(x + q)} ${n(y - r + q)}L${n(x + r - q)} ${n(y - q)}Q${n(x + r + q * 0.2)} ${n(y)} ${n(x + r - q)} ${n(y + q)}L${n(x + q)} ${n(y + r - q)}Q${n(x)} ${n(y + r + q * 0.2)} ${n(x - q)} ${n(y + r - q)}L${n(x - r + q)} ${n(y + q)}Q${n(x - r - q * 0.2)} ${n(y)} ${n(x - r + q)} ${n(y - q)}Z`;
  };
  var corners = (x, y, r) => {
    const q = r * 0.13;
    const g2 = r * 0.27;
    const n = (v) => v.toFixed(2);
    const at2 = (a, b) => `${n(x + a)} ${n(y + b)}`;
    const far = (r - g2) / 2;
    const near = r - far;
    return `M${at2(-far, -near)}L${at2(-q, -r + q)}Q${at2(0, -r - q * 0.1)} ${at2(q, -r + q)}L${at2(far, -near)}M${at2(near, -far)}L${at2(r - q, -q)}Q${at2(r + q * 0.1, 0)} ${at2(r - q, q)}L${at2(near, far)}M${at2(far, near)}L${at2(q, r - q)}Q${at2(0, r + q * 0.1)} ${at2(-q, r - q)}L${at2(-far, near)}M${at2(-near, far)}L${at2(-r + q, q)}Q${at2(-r - q * 0.1, 0)} ${at2(-r + q, -q)}L${at2(-near, -far)}`;
  };
  var dots = (x, y, r) => [[0, -1], [0.5, -0.5], [1, 0], [0.5, 0.5], [0, 1], [-0.5, 0.5], [-1, 0], [-0.5, -0.5]].map(([a, b]) => `M${(x + a * r).toFixed(2)} ${(y + b * r).toFixed(2)}h.01`).join("");
  var GROUND = "var(--paper-here,var(--paper))";
  var landing = (x, y, { tone = "var(--ink)", r = 7, w = 1.9, tag = "" } = {}) => path(diamond(x, y, r), { fill: GROUND, tag: `data-mark ${tag}` }) + path(corners(x, y, r), { line: tone, w, cap: "butt", join: "round" });
  var milestone = (state, x, y, r = 6, tag = "") => state === "forecast" ? landing(x, y, { r, tag }) : state === "late" ? landing(x, y, { r, tone: "var(--late)", tag }) : state === "was" ? path(dots(x, y, r), { line: "var(--planned)", w: 1.9, cap: "round", tag: `data-mark ${tag}` }) : path(diamond(x, y, r), state === "done" ? { fill: "var(--ink)", tag: `data-mark ${tag}` } : { fill: GROUND, line: "var(--ink)", w: 1.75, tag: `data-mark ${tag}` });
  var bar = (a, b, y, { kind = "past", tone = "var(--ink)", h = marks.bar.height } = {}) => {
    const w = Math.max(b - a, 1.5);
    if (kind === "past") return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone}" data-mark/>`;
    return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone}" stroke-width="1.5"${kind === "forecast" ? ' stroke-dasharray="4 3"' : ""} data-mark/>`;
  };
  var face = (initials, side3 = "us", size = "medium") => `<span class="face f-${side3}" style="--s:${marks.face[size]}px" aria-hidden="true">${initials}</span>`;

  // docs/ui/kit/parts/panel.mjs
  var panel = ({ title, mark = "", body, foot = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>`;
  var FOLD = 10;
  var item = ({ name, note: note2, end, state, plain: plain2 }, i) => `<li${i >= FOLD ? " hidden" : ""} data-name="${plain2 ?? name.replace(/<[^>]+>/g, "")}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ""}<span class="grow"><span class="m5" style="display:block">${name}</span>${note2 ? `<span class="t-note mute" style="display:block">${note2}</span>` : ""}</span>${end ? `<span class="t-note end">${end}</span>` : ""}</a></li>`;
  var listPanel = ({ title, note: note2 = "", groups }) => {
    const all = groups.reduce((a, [, items]) => a + items.length, 0);
    return panel({ title, body: `${note2 ? `<p class="t-note mute" style="margin-bottom:12px">${note2}</p>` : ""}${all > 20 ? `<label class="field" style="margin-bottom:8px">${icon("MagnifyingGlass")}<input data-find placeholder="${L("Find a name", "البحث عن اسم")}" aria-label="${L("Find a name", "البحث عن اسم")}"></label>` : ""}${groups.map(([h, items, bare3]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare3 ? ` <span class="mute num">${items.length}</span>` : ""}</h3>` : ""}<ul class="rows">${items.map(item).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("")}` });
  };

  // docs/ui/kit/shell.mjs
  var SPACES = [["today", "SunHorizon", "Today", "اليوم"], ["plan", "MapTrifold", "Plan", "الخطة"], ["run", "Kanban", "Run", "التنفيذ"], ["report", "PresentationChart", "Report", "التقارير"]];
  var PAGES = {
    /* In Plan's own three groups and their order: what we promised, how we get there, what could change it. */
    plan: [["contract", "Contract", "العقد"], ["scope", "Scope and quality", "النطاق والجودة"], ["plans", "Charter and plans", "الميثاق والخطط"], ["documents", "Documents", "المستندات"], ["schedule", "Schedule", "الجدول الزمني", 1], ["budget", "Budget", "الميزانية"], ["stakeholders", "Stakeholders", "أصحاب المصلحة"], ["team", "Team and roles", "الفريق والأدوار"], ["risks", "Risks and issues", "المخاطر والمشكلات", 1], ["rehearsal", "Rehearsal room", "غرفة التمرين"], ["decisions", "Decisions and lessons", "القرارات والدروس"], ["whatif", "What if…", "ماذا لو…"]],
    report: [["stages", "Stages", "المراحل"], ["reports", "Reports", "التقارير المُعدّة"], ["health", "Project health", "صحة المشروع"], ["sponsor", "What the sponsor sees", "ما يراه الراعي"]]
  };
  var LIVE = { today: "today.html", plan: "plan.html", rehearsal: "rehearsal.html", risks: "risks.html", report: "report.html" };
  var href = (k) => LIVE[k] ? `${LIVE[k]}${location.hash}` : "#";
  function goLine(w, { early = false, met = false, today = TODAY } = {}) {
    const X = scale(day(START), day("2027-12-08"), 1, w - 1);
    const c = X.at(day(GOLIVE.due));
    return `<svg width="${w}" height="16" viewBox="0 0 ${w} 16" class="${env.rtl ? "turned" : ""}" aria-hidden="true">${path(`M${(X.at(day(today)) + (met ? 5 : 0)).toFixed(1)} 8H${(c - (met ? 8 : 6)).toFixed(1)}`, met ? { line: "var(--ink)", w: 2, dash: "5 4" } : { line: "var(--planned)", w: 1.5 })}${early || met ? "" : path(`M${(c + 8).toFixed(1)} 8H${w - 2}`, { line: "var(--late)", w: 2.5, dash: "5 4" })}${bar(1, X.at(day(today)), 8, { h: 4 })}<g style="--paper-here:transparent">${milestone("open", c, 8, 5)}</g></svg>`;
  }
  var twoDates = (early) => `<span>${L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`)}</span>${early ? `<span>${L("Too early to forecast", "من المبكر توقّع الموعد")}</span>` : `<span class="latew m5">${L(`${shortDate(GOLIVE.pace)} at the pace so far`, `${shortDate(GOLIVE.pace)} بالوتيرة الحالية`)}</span>`}`;
  var todaySaid = (n) => n ? L(`Today, ${count(n, ["thing needs", "things need"], [])} you`, `اليوم، ${count(n, [], ["أمر واحد بحاجة إليك", "أمران بحاجة إليك", "أمور بحاجة إليك", "أمرًا بحاجة إليك"])}`) : null;
  var counting = (said, word4, n) => `<span class="sr">${said}</span><span aria-hidden="true">${word4}</span><span class="n num" data-count aria-hidden="true">${n}</span>`;
  var deputySaid = (n) => n ? L(`Deputy, ${count(n, ["thing", "things"], [])} waiting for you`, `النائب، ${count(n, [], ["أمر واحد ينتظرك", "أمران ينتظرانك", "أمور تنتظرك", "أمرًا ينتظرك"])}`) : L("Deputy", "النائب");
  var FOLD2 = () => L("Collapse sidebar", "طيّ الشريط الجانبي");
  function side({ space, sub, count: count2, early, met, golive, today, drafts }) {
    const nav2 = SPACES.map(([k, ic, en, ar3]) => {
      const here = k === space;
      const on = here && !sub;
      const subs = here && PAGES[k] ? PAGES[k].map(([id, e, a, gap]) => `<a href="${href(id)}" class="sub${gap ? " gap" : ""}${id === sub ? " on" : ""}"${attrs({ "aria-current": id === sub ? "page" : null })}>${L(e, a)}</a>`).join("") : "";
      return `<a href="${href(k)}" class="${on ? "on" : ""}"${attrs({ "aria-current": on ? "page" : null })}>${icon(here ? `${ic}Fill` : ic)}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar3), count2) : `<span>${L(en, ar3)}</span>`}</a>${subs}`;
    }).join("");
    return `<aside class="side" aria-label="${L("Main navigation", "التنقل الرئيسي")}">
    <button class="proj" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><span class="p">${typed(NAME)}${icon("CaretUpDownBold", { size: 14 })}</span>${goLine(196, { early, met, today })}<span class="g">${golive ?? twoDates(early)}</span></button>
    <div class="tools"><button class="find">${icon("MagnifyingGlass")}<span>${L("Search", "بحث")}</span><kbd dir="ltr">Ctrl K</kbd></button><button class="sq fold" data-fold aria-label="${FOLD2()}" title="${FOLD2()} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon("SidebarSimple", { flip: true })}</button></div>
    <nav class="nav">${nav2}<a href="#" class="gap" style="margin-top:12px">${icon("BookOpenText")}<span>${L("Knowledge", "المعرفة")}</span></a></nav>
    <div class="foot"><button class="dep" data-deputy>${deputyStone(18)}<span class="sr">${deputySaid(drafts)}</span><span aria-hidden="true">${L("Deputy", "النائب")}${drafts ? '<i class="waits"></i>' : ""}</span><kbd dir="ltr" aria-hidden="true">Ctrl J</kbd></button>
    <button class="acct" data-menu="account" aria-haspopup="menu" aria-expanded="false">${face("LH", "you", "small")}${typed("Layla Haddad")}${icon("CaretUpDownBold", { size: 14 })}</button></div></aside>`;
  }
  var menus = () => `<div class="menu" id="projects" role="menu" hidden>
  <a href="#" role="menuitem">${typed(NAME)}${icon("CheckBold", { size: 14, cls: "end" })}</a><a href="#" role="menuitem">${typed("Wadi Ghaim refill app")}</a><a href="#" role="menuitem" class="mute">${icon("PlusBold", { size: 14 })}${L("New project", "مشروع جديد")}</a><hr>
  <a href="#" role="menuitem">${icon("GearSix")}${L("Project settings", "إعدادات المشروع")}</a><a href="#" role="menuitem">${icon("Buildings")}${typed("Sarab Systems")}</a></div>
  <div class="menu" id="account" role="menu" hidden><button role="menuitem" data-look>${icon("Moon")}${L("Dark appearance", "المظهر الداكن")}</button><button role="menuitem" data-lang>${icon("Translate")}<span lang="${L("ar", "en")}">${L("العربية", "English")}</span></button><a href="#" role="menuitem">${icon("GearSix")}${L("Settings", "الإعدادات")}</a><hr><a href="#" role="menuitem">${icon("SignOut", { flip: true })}${L("Sign out", "تسجيل الخروج")}</a></div>`;
  var tab = ([k, ic, en, ar3], space, count2) => `<a href="${href(k)}" class="${k === space ? "on" : ""}"${attrs({ "aria-current": k === space ? "page" : null })}>${icon(k === space ? `${ic}Fill` : ic, { size: 24 })}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar3), count2) : `<span>${L(en, ar3)}</span>`}</a>`;
  function rail({ space, count: count2, drafts }) {
    const big = env.size === "desktop";
    return `<aside class="rail" aria-label="${L("Main navigation", "التنقل الرئيسي")}"><button class="sq" data-menu="projects" aria-haspopup="menu" aria-expanded="false" aria-label="QP, ${NAME}"><span class="face f-us" style="--s:40px;border-radius:12px" aria-hidden="true">QP</span></button>${big ? `<button class="sq" data-fold aria-label="${L("Expand sidebar", "توسيع الشريط الجانبي")}" title="${L("Expand sidebar", "توسيع الشريط الجانبي")} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon("SidebarSimple", { size: 22, flip: true })}</button>` : ""}<button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button>
    ${SPACES.map((x) => tab(x, space, count2)).join("")}<a href="#">${icon("BookOpenText", { size: 24 })}<span>${L("Knowledge", "المعرفة")}</span></a>
    <div class="foot"><button class="depb" data-deputy aria-label="${deputySaid(drafts)}">${deputyStone(24)}${drafts ? '<i class="waits" aria-hidden="true"></i>' : ""}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face("LH", "you", "small")}</button></div></aside>`;
  }
  function phoneBars({ space, count: count2, early, golive, band: band2, back, drafts }) {
    const live = golive ?? (early ? L(`Go-live ${shortDate(GOLIVE.due)} in the contract`, `التشغيل ${shortDate(GOLIVE.due)} في العقد`) : L(`Go-live <span class="latew">${shortDate(GOLIVE.pace)} at the pace so far</span>`, `التشغيل <span class="latew">${shortDate(GOLIVE.pace)} بالوتيرة الحالية</span>`));
    const large = env.scale >= 1.6 || narrow();
    return `<header class="top"${band2 ? ' style="--bar-bg:var(--quiet)"' : ""}>${back ? `<${back[2] ? `button data-do="${back[2]}" data-key="${back[2]}"` : `a href="${href(back[0])}"`} class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon("CaretLeftBold", { flip: true })}</${back[2] ? "button" : "a"}>` : ""}<button class="p" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><b>${typed(NAME)}${icon("CaretDownBold", { size: 12 })}</b>${large || !live ? "" : `<small>${live}</small>`}</button><button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face("LH", "you", "small")}</button></header>${large && live ? `<p class="live t-small mute"${band2 ? ' style="background:var(--quiet)"' : ""}>${live}</p>` : ""}
  <div class="dock"><nav class="tabs" aria-label="${L("Main navigation", "التنقل الرئيسي")}">${SPACES.map((x) => tab(x, space, count2)).join("")}</nav><button class="depb" data-deputy aria-label="${deputySaid(drafts)}">${deputyStone(28)}${drafts ? '<i class="waits" aria-hidden="true"></i>' : ""}</button></div>`;
  }
  var WAITING = () => [[L("Second opinion on the charter", "الرأي الثاني في الميثاق"), L("3 points to answer", "3 ملاحظات بانتظار الرد")], [L("Issues", "المشكلات"), L("1 draft to confirm", "مسودة واحدة للتأكيد")], [L("Dependencies", "الاعتماديات"), L("1 draft to confirm", "مسودة واحدة للتأكيد")], [L("Lessons", "الدروس"), L("1 draft to confirm", "مسودة واحدة للتأكيد")]];
  var DRAFTS = WAITING().length;
  var deputyPanel = (mine2, clear) => panel({
    title: L("Deputy", "النائب"),
    mark: deputyStone(22),
    body: `${clear ? "" : `<h3 class="t-note mute">${L("Waiting for you", "ما ينتظرك")} <span class="num">${WAITING().length + (mine2 ? 1 : 0)}</span></h3><ul class="rows">${mine2 ? `<li><button class="row" data-do="${mine2[2]}"><span class="grow"><span class="nm">${mine2[0]}</span><span class="t-note mute">${mine2[1]}</span></span>${icon("CaretRightBold", { size: 14, flip: true, cls: "car" })}</button></li>` : ""}${WAITING().map(([a, b]) => `<li><a class="row" href="#"><span class="grow"><span class="nm">${a}</span><span class="t-note mute">${b}</span></span>${icon("CaretRightBold", { size: 14, flip: true, cls: "car" })}</a></li>`).join("")}</ul>`}
  <h3 class="t-note mute" style="margin-top:${clear ? 0 : 20}px">${L("Ask about this page", "أسئلة عن هذه الصفحة")}</h3><ul class="rows">${[["What does Clause 7.1 give the client?", "ماذا يمنح البند 7.1 للعميل؟"], ["What waits on the design?", "ما الذي ينتظر التصميم؟"]].map(([e, a]) => `<li><button class="row"><span class="grow m5">${L(e, a)}</span></button></li>`).join("")}</ul>`,
    foot: `<label class="field"><span class="sr">${L("Ask Deputy", "سؤال النائب")}</span><input data-ask placeholder="${L("Ask about the project", "سؤال عن المشروع")}"><button class="sq" style="width:32px;height:32px;margin-inline-end:-6px" aria-label="${L("Ask", "سؤال")}">${icon("ArrowUpBold", { size: 18 })}</button></label><p class="t-small mute">${L("Nothing is sent or changed until you approve it.", "لا يُرسل شيء ولا يتغيّر قبل موافقتك.")}</p>`
  });
  function shell(page2, body) {
    const p = { ...page2, drafts: page2.drafts ?? DRAFTS };
    const nav2 = env.size === "phone" ? phoneBars(p) : env.size === "tablet" || env.rail ? rail(p) : side(p);
    const [bars, dock] = env.size === "phone" ? nav2.split('<div class="dock">') : [nav2, ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock ? `<div class="dock">${dock}` : ""}${menus()}</div>`;
  }

  // docs/ui/kit/lib/measure.mjs
  var pen = () => pen.c ??= document.createElement("canvas").getContext("2d");
  var plain = (html) => html.replace(/<button class="src"[^>]*>(.*?)<\/button>/g, (_, w) => w.replace(/ /g, " ")).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
  var font = (size, weight, words2) => {
    const c = pen();
    c.font = `${weight} ${size * env.scale}px ${env.rtl && /[\u0600-\u06ff]/.test(words2) ? '"IBM Plex Sans Arabic",' : ""}Inter,sans-serif`;
    return c;
  };
  function linesOf(words2, width, { size = 14, weight = 500 } = {}) {
    const c = font(size, weight, words2);
    let n = 1;
    let at2 = 0;
    const gap = c.measureText(" ").width;
    for (const w of plain(words2).split(" ")) {
      const l = c.measureText(w).width;
      if (at2 && at2 + gap + l > width) {
        n += 1;
        at2 = l;
      } else at2 += (at2 ? gap : 0) + l;
    }
    return n;
  }
  function heightOf(html, width) {
    const box = document.createElement("div");
    box.style.cssText = `position:absolute;visibility:hidden;width:${width}px`;
    box.innerHTML = html;
    document.body.append(box);
    const h = box.offsetHeight;
    box.remove();
    return h;
  }
  var widthOf = (words2, { size = 14, weight = 500 } = {}) => font(size, weight, words2).measureText(plain(words2)).width;
  function apartLines(words2, room, { whole: whole2 = false, ...o } = {}) {
    const m = /^(<b .*?<\/b>) (.+)$/s.exec(words2 ?? "");
    if (!m || widthOf(words2, o) <= room || whole2 && widthOf(m[2], o) > room) return [words2];
    return [widthOf(m[1], { ...o, weight: 600 }) > room ? m[1].replace(/ nb(?=[ "])/, "") : m[1], m[2]];
  }
  function kaf(root) {
    if (env.rtl) for (const el of root.querySelectorAll(".t-lead>span,h2:not(.t-lead),h3")) el.style.textIndent = /^ك/.test(el.textContent.trim()) ? ".14em" : "";
  }
  function dots2(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walk.nextNode()) if (walk.currentNode.data.includes(" · ") && !walk.currentNode.parentElement.closest(".sep,.sr")) found.push(walk.currentNode);
    for (const n of found) {
      const f2 = document.createDocumentFragment();
      n.data.split(" · ").forEach((part, i) => {
        if (i) {
          const s2 = document.createElement("span");
          s2.className = "sep";
          s2.textContent = " · ";
          f2.append(s2);
        }
        if (part) f2.append(part);
      });
      n.replaceWith(f2);
    }
    const near = (s2, way) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      w.currentNode = s2;
      if (way > 0) {
        w.nextNode();
        while (w.currentNode && !w.currentNode.data?.trim()) if (!w.nextNode()) return null;
      } else if (!w.previousNode()) return null;
      const n = w.currentNode;
      if (s2.contains(n) && way > 0) {
        do {
          if (!w.nextNode()) return null;
        } while (!w.currentNode.data.trim());
      }
      const t = w.currentNode;
      const r = document.createRange();
      const at2 = way > 0 ? t.data.search(/\S/) : t.data.trimEnd().length - 1;
      r.setStart(t, at2);
      r.setEnd(t, at2 + 1);
      return r.getBoundingClientRect();
    };
    for (const s2 of root.querySelectorAll(".sep")) {
      const a = near(s2, -1);
      const b = near(s2, 1);
      if (a && b && b.top > a.bottom - 4) s2.replaceWith(document.createElement("br"));
    }
  }
  function fitLead(root) {
    const all = [...root.querySelectorAll(".t-lead")];
    for (const el of all) {
      el.style.fontSize = el.style.lineHeight = el.style.minHeight = "";
      el.classList.remove("flow");
    }
    if (env.size !== "phone" || env.scale <= 1 && !narrow()) return;
    const cards = all.filter((el) => el.closest(".leaf"));
    const alone = all.filter((el) => !cards.includes(el));
    for (const group2 of [cards, ...alone.map((el) => [el])]) {
      if (!group2.length) continue;
      if (env.scale <= 1.3) {
        const share = Math.min(...group2.map((el) => {
          el.style.whiteSpace = "nowrap";
          const wide2 = Math.max(...[...el.children].map((x) => {
            const r = document.createRange();
            r.selectNodeContents(x);
            return r.getBoundingClientRect().width;
          }));
          el.style.whiteSpace = "";
          return (el.clientWidth - 1) / wide2;
        }));
        if (share < 1) for (const el of group2) {
          const c = getComputedStyle(el);
          const by = Math.max(share, (narrow() ? 0.8 : 1) / env.scale);
          const size = parseFloat(c.fontSize) * by;
          const line2 = parseFloat(c.lineHeight) * by;
          el.style.fontSize = `${size}px`;
          el.style.lineHeight = `${line2}px`;
        }
      } else for (const el of group2) if (!el.querySelector("svg") && [...el.children].some((x) => x.offsetHeight > parseFloat(getComputedStyle(el).lineHeight) * 1.5)) el.classList.add("flow");
      if (group2.length > 1) {
        const tall = Math.max(...group2.map((el) => el.offsetHeight));
        for (const el of group2) el.style.minHeight = `${tall}px`;
      }
    }
  }
  function cut(root) {
    for (const box of root.querySelectorAll(".two")) {
      const el = box.querySelector("bdi") ?? box;
      const whole2 = el.dataset.whole ?? el.textContent;
      const room = Number(box.dataset.lines) || nameLines();
      const lh = parseFloat(getComputedStyle(box).lineHeight);
      el.textContent = whole2;
      const over = () => box.scrollHeight > (room + 0.5) * lh;
      if (!box.clientWidth || !over()) continue;
      const words2 = whole2.split(" ");
      let lo = 1;
      let hi = words2.length - 1;
      const put = (n) => {
        el.textContent = `${words2.slice(0, n).join(" ").replace(/[,.;:]$/, "")}…`;
      };
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        put(mid);
        if (over()) hi = mid - 1;
        else lo = mid;
      }
      put(lo);
      el.dataset.whole = whole2;
      el.innerHTML = `<span aria-hidden="true">${el.innerHTML}</span><span class="sr">${esc(whole2)}</span>`;
    }
  }

  // docs/ui/kit/draw/bars.mjs
  var small = () => (env.rtl ? 21 : 18) * env.scale;
  var note = () => (env.rtl ? 23 : 20) * env.scale;
  var months = (from, to) => {
    const out = [];
    const d = /* @__PURE__ */ new Date(`${iso(from).slice(0, 8)}01T00:00Z`);
    if (iso(from).endsWith("-01")) d.setUTCMonth(d.getUTCMonth() - 1);
    for (; ; ) {
      d.setUTCMonth(d.getUTCMonth() + 1);
      const n = day(d.toISOString().slice(0, 10));
      if (n >= to) return out;
      out.push([n, month(d.getUTCMonth())]);
    }
  };
  var axis = (X, from, to, y, labels, { edge = Infinity, lines } = {}) => {
    const all = months(from, to).map(([n, name]) => [X.at(n), name, widthOf(name, { size: 13 })]);
    let svg = "";
    const fits = (each2) => all.every(([x, , w], i) => i % each2 || i + each2 >= all.length || x + 5 + w + 8 <= all[i + each2][0]);
    const each = [1, 2, 3, 4].find(fits) ?? 6;
    all.forEach(([x, name, w], i) => {
      if (i % each || x + 5 + w > edge) return;
      svg += vline(x, y + 3, y + 15 * env.scale, { line: "var(--planned)", w: 1 });
      if (lines !== void 0) svg += vline(x, lines, y + 3, { line: "var(--hair)", w: 1 });
      labels.push(label(x + 5, y, `<span class="t-small mute nb" style="display:block">${name}</span>`, { w: w + 6, silent: true }));
    });
    return svg;
  };
  var todayLine = (x, top, bottom, labels, { a = "mid", at: at2 = top - small() - 2, by = 0 } = {}) => {
    labels.push(label(x - by, at2, `<span class="t-small todayw b">${L("Today", "اليوم")}</span>`, { w: 60 * env.scale, a }));
    return vline(x, top, bottom, { line: "var(--today)", w: 2, cap: "round" });
  };
  var moreRows = (n, list) => `<button class="act sm" data-do="list:${list}" data-key="list:${list}:more" aria-label="${moreSaid(n)}${L(", show as a list", "، عرضها كقائمة")}">${moreSaid(n)}</button>`;
  var moreSaid = (n) => count(n, [L("more task", ""), L("more tasks", "")], ["مهمة أخرى", "مهمتان أخريان", "مهام أخرى", "مهمة أخرى", "مهمة أخرى"]);

  // docs/ui/kit/roles/draw/shared.mjs
  var dashes = (a, b, y, { line: line2 = "var(--late)", w = 3, on = 7, off = 4 } = {}) => {
    const room = b - a;
    if (room < 9) return "";
    const n = Math.floor((room + off) / (on + off));
    if (n < 2) return hline(a, b, y, { line: line2, w });
    const x = a + (room - (n * (on + off) - off)) / 2;
    return Array.from({ length: n }, (_, i) => hline(x + i * (on + off), x + i * (on + off) + on, y, { line: line2, w })).join("");
  };
  var either = (a, b, short = false) => !b ? date(a, short) : a.slice(0, 7) === b.slice(0, 7) ? L(`${Number(a.slice(8))} or ${date(b, short)}`, `${Number(a.slice(8))} أو ${date(b)}`) : L(`${date(a, short)} or ${date(b, short)}`, `${date(a)} أو ${date(b)}`);
  var fromTo = (a, b, lands) => `<span class="nb">${either(a, b, true)}</span> <span aria-hidden="true">${env.rtl ? "←" : "→"}</span><span class="sr">${L("to", "إلى")}</span> <span class="nb">${date(lands, true)}</span>`;
  var promised = (X, { due, open }, y, r = 6.5) => {
    const x = X.at(day(due));
    if (!open) return milestone("open", x, y, r);
    const z = X.at(day(open));
    const s2 = Math.abs(z - x) < 2 * r + 2 ? Math.min(r, 5) : r;
    return milestone("open", x, y, s2) + milestone("open", z, y, s2);
  };
  var capped = (rows, phone2, n = phone2 ? most.phoneRows : most.rows) => rows.length <= n + 1 ? [rows, 0] : [rows.slice(0, n), rows.length - n];
  var rest = (n, list, y, w) => label(0, y, list ? moreRows(n, list) : `<span class="t-note mute">${L(`${n} more`, `${n} أخرى`)}</span>`, { w });
  var MOST = marks.tick.most ?? 45;

  // docs/ui/kit/roles/draw/finish.mjs
  function miniLine(w, p, { today = TODAY } = {}) {
    const end = p.done ?? (p.likely > p.contract ? p.likely : p.contract);
    const X = scale(day(p.start), day(end), 1, w - 7);
    const c = X.at(day(p.contract));
    const t = X.at(day(p.done ?? today));
    const l = p.likely && X.at(day(p.likely));
    const inner = p.done ? bar(1, t, 8, { h: 4 }) + milestone("open", c, 8, 5) + milestone("done", t, 8, 5) : `${hline(t, c - 6, 8, { line: "var(--planned)", w: 1.5 })}${l > c ? dashes(c + 8, l + 5, 8, { w: 2.5, on: 5, off: 4 }) : ""}${bar(1, t, 8, { h: 4 })}${milestone("open", c, 8, 5)}${l && l < c ? milestone("forecast", l, 8, 4.5) : ""}`;
    return `<svg width="${w}" height="16" viewBox="0 0 ${w} 16" class="${env.rtl ? "turned" : ""}" aria-hidden="true"><g style="--paper-here:var(--paper)">${inner}</g></svg>`;
  }
  var quarters = (X, from, to, y, labels, { lines, edge = Infinity } = {}) => {
    let svg = "";
    const d = /* @__PURE__ */ new Date(`${iso(from).slice(0, 7)}-01T00:00Z`);
    const all = [];
    for (; ; ) {
      const n = day(d.toISOString().slice(0, 10));
      if (n > to) break;
      const m = d.getUTCMonth();
      if (n >= from && m % 3 === 0) all.push([n, m, d.getUTCFullYear()]);
      d.setUTCMonth(m + 1);
    }
    const words2 = ([, m, yr], i) => m === 0 || i === 0 ? `${month(m)} ${yr}` : month(m);
    const wide2 = (q, i) => widthOf(words2(q, i), { size: 13 }) + 12;
    const fits = (each2) => all.every(([n], i) => i % each2 || i + each2 >= all.length || X.at(n) + 5 + wide2(all[i], i) <= X.at(all[i + each2][0]));
    const each = [1, 2, 4].find(fits) ?? 8;
    all.forEach((q, i) => {
      const x = X.at(q[0]);
      if (i % each) return;
      const own = words2(q, i);
      if (x + 5 + wide2(q, i) - 10 > edge) return;
      svg += vline(x, y + 3, y + 15 * env.scale, { line: "var(--planned)", w: 1 });
      if (lines !== void 0) svg += vline(x, lines, y + 3, { line: "var(--hair)", w: 1 });
      labels.push(label(x + 5, y, `<span class="t-small mute nb">${own}</span>`, { w: wide2(q, i), silent: true }));
    });
    return svg;
  };
  var landing2 = (p, guest) => {
    if (p.lost) return ["", ""];
    if (p.done) {
      const n2 = between(p.contract, p.done);
      return [L(`Live ${date(p.done, true)}`, `بدأ التشغيل ${date(p.done)}`), n2 > 0 ? `<b class="b latew nb">${L(`${days(n2)} late`, `متأخرًا ${daysOf(n2)}`)}</b>` : L("in time", "في موعده")];
    }
    if (guest || !p.likely) return [L(`${date(p.contract)} in the contract`, `${date(p.contract)} في العقد`), ""];
    const n = between(p.contract, p.likely);
    return [`${n > 0 ? `<span class="latew">${date(p.likely)}</span>` : date(p.likely)}`, `${n > 0 ? `<b class="b latew nb">${L(`${days(n)} late`, `متأخر ${daysOf(n)}`)}</b>` : n < 0 ? `<span class="nb">${L(`${days(-n)} before its contract date`, `قبل موعد العقد ${byDays(-n)}`)}</span>` : L("on its contract date", "في موعد العقد")} <span class="mute nb">${L("at the pace so far", "بالوتيرة الحالية")}</span>`];
  };
  var STATUS2 = { risk: () => L("At risk", "معرّض للخطر"), late: () => L("Off track", "خارج المسار"), done: () => L("On track", "في المسار الصحيح") };
  var TONE = { risk: "riskw m5", late: "latew m5" };
  function finishes(w, all, { today = TODAY, open = () => "#", note: under = () => "", guest = false, list } = {}) {
    if (!all.length) return "";
    const k = env.scale;
    const small0 = w / k < 700;
    const [rows, more] = capped(all, small0);
    const wide2 = w / k >= 940;
    const labels = [];
    let svg = "";
    let over = "";
    const known = rows.filter((p) => !p.lost);
    const ends = (p) => [p.contract, p.done ?? p.likely ?? p.contract].sort().at(-1);
    const from = known.length ? Math.min(...known.map((p) => day(p.start))) : day(today) - 1;
    const to = known.length ? Math.max(...known.map((p) => day(ends(p)))) + 12 : day(today) + 1;
    const nameW = small0 ? 0 : (wide2 ? 250 : 200) * k;
    const endW = small0 ? 0 : (wide2 ? 250 : 200) * k;
    const X = scale(from, to, nameW + (small0 ? 2 : 8), w - endW - (small0 ? 8 : 20));
    const top = small() + 14;
    const T = X.at(day(today));
    const words2 = rows.map((p) => landing2(p, guest));
    let y = top;
    const mids = [];
    const s2 = small();
    rows.forEach((p, i) => {
      const state = guest || p.lost ? "" : `<span class="t-note st2">${stones([p.done ? "done" : p.state])}<span${TONE[p.state] && !p.done ? ` class="${TONE[p.state]}"` : ""}>${p.done ? L("Went live", "بدأ التشغيل") : STATUS2[p.state]()}</span></span>`;
      const name = `<a class="nm two hit" data-lines="4" href="${open(p)}" style="font-size:1rem;line-height:1.375rem">${typed(p.name)}</a>`;
      const extra = under(p);
      if (p.lost) {
        const gone = `${name}<span style="display:flex;flex-wrap:wrap;align-items:center;gap:0 18px" role="alert"><span class="t-note m5">${L("Couldn’t be loaded", "تعذّر تحميله")}</span>${act(L("Try again", "إعادة المحاولة"), "reload", { sm: true })}</span>`;
        const at2 = small0 ? y : y + 8 * k;
        labels.push(label(0, at2, gone, { w: small0 ? w : w * 0.6 }));
        y = at2 + heightOf(gone, small0 ? w : w * 0.6) + (small0 ? 26 : 14);
        return;
      }
      const a = X.at(day(p.start));
      const c = X.at(day(p.contract));
      const t = X.at(day(p.done ?? today));
      const l = p.likely && X.at(day(p.likely));
      let mid;
      const due = date(p.contract, true);
      const dueW = widthOf(due, { size: 13 }) + 10;
      const dueAt = Math.min(w - (small0 ? 0 : endW) - dueW / 2, Math.max(dueW / 2, c));
      if (small0) {
        const head2 = `${name}${state}`;
        const said2 = `<span class="t-note" style="display:block"><b class="b">${words2[i][0]}</b>${words2[i][1] ? ` · ${words2[i][1]}` : ""}</span>`;
        const headH = heightOf(head2, w);
        mid = y + headH + 16;
        labels.push(label(0, y, head2, { w }), label(dueAt, mid + 9, `<span class="t-small mute nb"><span class="sr">${L("Contract", "العقد")} </span>${due}</span>`, { w: dueW, a: "mid" }), label(0, mid + 11 + s2, said2, { w }));
        y = mid + 11 + s2 + heightOf(said2, w) + 24;
      } else {
        mid = y + 34 * k;
        const left2 = `${name}<span style="display:block;margin-top:2px">${state}</span>${extra ? `<span class="t-note mute" style="display:block">${extra}</span>` : ""}`;
        const right = `<span class="t-name" style="display:block">${words2[i][0]}</span><span class="t-note" style="display:block">${words2[i][1]}</span>`;
        labels.push(label(0, mid - 26 * k, left2, { w: nameW - 16 }), label(dueAt, mid + 10, `<span class="t-small mute nb"><span class="sr">${L("Contract", "العقد")} </span>${due}</span>`, { w: dueW, a: "mid" }), label(w - endW + 4, mid - 26 * k, right, { w: endW - 4 }));
        y = mid - 26 * k + Math.max(heightOf(left2, nameW - 16), heightOf(right, endW - 4), 26 * k + 10 + s2) + 14 * k;
      }
      mids.push(mid);
      if (p.done) {
        const n = t > c;
        over += bar(a, n ? c : t, mid, { h: 8 }) + (n ? bar(c, t, mid, { h: 8, tone: "var(--late)" }) : "") + milestone("open", c, mid, 6.5) + milestone("done", t, mid, 6.5);
        return;
      }
      const near = l && Math.abs(l - c) < 15 ? 5 : 6.5;
      svg += hline(t, (l && l < c && !guest ? l : c) - 9, mid, { line: "var(--planned)", w: 1.5 });
      if (l && l > c && !guest) svg += dashes(c + 11, l - 11, mid, { w: 4, on: 7, off: 5 });
      over += bar(a, t, mid, { h: 8 }) + milestone("open", c, mid, near) + (l && !guest ? milestone(l > c ? "late" : "forecast", l, mid, near) : "");
    });
    if (more) {
      labels.push(rest(more, list, y - 6, w));
      y += 44 * k;
    }
    const base = y - (small0 ? 8 : 4);
    if (!known.length) return frame({ w, h: base, svg, over, labels, alt: rows.map((p) => p.name).join(". ") });
    svg += quarters(X, from, to, base, labels, { lines: small0 ? void 0 : top - 6, edge: small0 ? w : w - endW });
    if (small0) {
      svg += mids.map((m) => vline(T, m - 11, m + 11, { line: "var(--today)", w: 2, cap: "round" })).join("");
      labels.push(label(Math.max(30 * k, T), 0, `<span class="t-small todayw b">${L("Today", "اليوم")}</span>`, { w: 60 * k, a: "mid" }));
    } else svg += todayLine(T, top - 6, base - 4, labels);
    const said = rows.map((p, i) => p.lost ? "" : `${p.name}: ${words2[i].join(" ").replace(/<[^>]+>/g, "")}`).filter(Boolean).join(". ");
    return frame({ w, h: base + small(), svg, over, labels, step: X.per, alt: said });
  }

  // docs/ui/kit/roles/shell.mjs
  icons.Stack ??= "M230.91 172a8 8 0 0 1-2.91 10.91l-96 56a8 8 0 0 1-8.06 0l-96-56A8 8 0 0 1 36 169.09l92 53.65 92-53.65a8 8 0 0 1 10.91 2.91M220 121.09l-92 53.65-92-53.65a8 8 0 0 0-8 13.82l96 56a8 8 0 0 0 8.06 0l96-56a8 8 0 1 0-8.06-13.82M24 80a8 8 0 0 1 4-6.91l96-56a8 8 0 0 1 8.06 0l96 56a8 8 0 0 1 0 13.82l-96 56a8 8 0 0 1-8.06 0l-96-56A8 8 0 0 1 24 80m23.88 0L128 126.74 208.12 80 128 33.26Z";
  icons.FolderSimple ??= "M216,72H130.67L102.93,51.2a16.12,16.12,0,0,0-9.6-3.2H40A16,16,0,0,0,24,64V200a16,16,0,0,0,16,16H216.89A15.13,15.13,0,0,0,232,200.89V88A16,16,0,0,0,216,72Zm0,128H40V64H93.33L123.2,86.4A8,8,0,0,0,128,88h88Z";
  icons.FolderSimpleFill ??= "M232,88V200.89A15.13,15.13,0,0,1,216.89,216H40a16,16,0,0,1-16-16V64A16,16,0,0,1,40,48H93.33a16.12,16.12,0,0,1,9.6,3.2L130.67,72H216A16,16,0,0,1,232,88Z";
  var NAMES = {
    contract: ["Contract", "العقد"],
    scope: ["Scope and quality", "النطاق والجودة"],
    plans: ["Charter and plans", "الميثاق والخطط"],
    documents: ["Documents", "المستندات"],
    schedule: ["Schedule", "الجدول الزمني"],
    budget: ["Budget", "الميزانية"],
    stakeholders: ["Stakeholders", "أصحاب المصلحة"],
    team: ["Team and roles", "الفريق والأدوار"],
    risks: ["Risks and issues", "المخاطر والمشكلات"],
    rehearsal: ["Rehearsal room", "غرفة التمرين"],
    decisions: ["Decisions and lessons", "القرارات والدروس"],
    whatif: ["What if…", "ماذا لو…"],
    tasks: ["Tasks", "المهام"],
    commitments: ["Commitments", "الالتزامات"],
    choices: ["Decisions", "القرارات"],
    unheard: ["Not heard yet", "لا خبر بعد"],
    stages: ["Stages", "المراحل"],
    reports: ["Reports", "التقارير المُعدّة"],
    health: ["Project health", "صحة المشروع"],
    sees: ["What the sponsor sees", "ما يراه الراعي"]
  };
  var GAP = ["schedule", "risks"];
  var MANAGER = { plan: ["contract", "scope", "plans", "documents", "schedule", "budget", "stakeholders", "team", "risks", "rehearsal", "decisions", "whatif"], run: ["tasks", "commitments", "choices", "unheard"], report: ["stages", "reports", "health", "sees"] };
  var TEAM = { plan: ["scope", "plans", "documents", "schedule", "stakeholders", "team", "risks", "decisions"], run: ["tasks", "commitments", "choices"], report: ["stages", "reports"] };
  var ROLE = { layla: MANAGER, hana: MANAGER, yousef: TEAM, omar: { ...TEAM, run: ["commitments", "choices"] }, salma: { plan: ["documents", "team"], run: ["commitments"], report: ["stages", "reports"] } };
  var HOME = { layla: "../today.html", hana: null, yousef: "mine.html", omar: "sponsor.html", salma: "client.html", noura: "portfolio.html" };
  var LIVE2 = { plan: "../plan.html", risks: "../risks.html", rehearsal: "../rehearsal.html", report: "../report.html", run: "run.html", contract: "contract.html", scope: "scope.html", budget: "budget.html", stakeholders: "stakeholders.html", team: "team.html", unheard: "unheard.html", stages: "stages.html", health: "health.html", all: "all.html", portfolio: "portfolio.html", project: "project.html" };
  var href2 = (k, who = "layla") => {
    const to = k === "today" ? HOME[who] : who === "layla" || ["all", "portfolio", "project"].includes(k) ? LIVE2[k] : null;
    return to ? `${to}${location.hash.replace(/,?state=[^,]*/, "")}` : "#";
  };
  var SPACES2 = [["today", "SunHorizon", "Today", "اليوم"], ["plan", "MapTrifold", "Plan", "الخطة"], ["run", "Kanban", "Run", "التنفيذ"], ["report", "PresentationChart", "Report", "التقارير"]];
  var ORG = [["projects", "FolderSimple", "Projects", "المشاريع"], ["organisation", "Buildings", "Organisation", "المؤسسة"]];
  var todaySaid2 = (n) => L(`Today, ${count(n, ["thing needs", "things need"], [])} you`, `اليوم، ${count(n, [], ["أمر واحد بحاجة إليك", "أمران بحاجة إليك", "أمور بحاجة إليك", "أمرًا بحاجة إليك"])}`);
  var counting2 = (said, word4, n) => `<span class="sr">${said}</span><span aria-hidden="true">${word4}</span><span class="n num" data-count aria-hidden="true">${n}</span>`;
  var word3 = (k, en, ar3, count2) => k === "today" && count2 ? counting2(todaySaid2(count2), L(en, ar3), count2) : `<span>${L(en, ar3)}</span>`;
  var FOLD3 = () => L("Collapse sidebar", "طيّ الشريط الجانبي");
  var scopes = {
    all: () => ({ name: L("All my projects", "كل مشاريعي"), sign: "Stack", line: "", say: [`<span>${count(2, ["project", "projects"], ["مشروع واحد", "مشروعان", "مشاريع", "مشروعًا"])}</span>`] }),
    org: () => ({ name: typed("Sarab Systems"), sign: "Buildings", line: "", say: [`<span>${count(3, ["project", "projects"], ["مشروع واحد", "مشروعان", "مشاريع", "مشروعًا"])}</span>`] })
  };
  var guestly = (p) => p.who === "salma" || !!p.beside;
  var projectTop = (id, guest) => {
    const p = PROJECTS[id];
    const due = L(`${shortDate(p.contract)} in the contract`, `${shortDate(p.contract)} في العقد`);
    if (p.done) return { name: typed(p.name), short: p.code, line: miniLine(196, p), say: [`<span>${due}</span>`, `<span class="m5" style="color:var(--ink)">${L(`Live since ${shortDate(p.done)}`, `التشغيل منذ ${shortDate(p.done)}`)}</span>`] };
    return { name: typed(p.name), short: "QP", line: goLine(196, { early: guest }), say: [`<span>${due}</span>`, guest ? "" : `<span class="latew m5">${L(`${shortDate(p.likely)} at the pace so far`, `${shortDate(p.likely)} بالوتيرة الحالية`)}</span>`] };
  };
  var OPEN = "qpp";
  var whose = (p) => p.scope === "all";
  var topOf = (p) => p.scope ? scopes[p.scope]() : projectTop(p.project ?? "qpp", guestly(p));
  var nav = (p) => p.scope === "org" ? ORG : SPACES2;
  var mine = (p) => p.scope === "org" ? ["qpp", "wgr", "qlr"] : ["qpp", "wgr"];
  var link = (to, on, cls, html) => `<a href="${to}" class="${[cls, on && "on"].filter(Boolean).join(" ")}"${attrs({ "aria-current": on ? "page" : null })}>${html}</a>`;
  function side2(p) {
    const t = topOf(p);
    const pages = ROLE[p.who] ?? {};
    const you = WHO[p.who];
    const rows = nav(p).map(([k, ic, en, ar3]) => {
      const here = k === p.space;
      const on = here && !p.sub;
      const several = p.scope && here && mine(p).map((id) => link(p.scope === "org" ? id === "qpp" ? href2("project") : "#" : id === "qpp" ? href2("today") : "#", p.sub === id, "sub", `<span style="flex:1">${typed(PROJECTS[id].name)}</span>`)).join("");
      const subs = p.scope ? several || "" : here ? (pages[k] ?? []).map((id, i, all) => link(href2(id, p.who), id === p.sub, `sub${GAP.includes(id) && i && all.length > 8 ? " gap" : ""}`, L(...NAMES[id]))).join("") : "";
      const over = whose(p) && k === "plan" ? `<span class="whose t-small mute" id="whose"><span class="sr">${L("The open project: ", "المشروع المفتوح: ")}</span>${typed(PROJECTS[OPEN].name)}</span>` : "";
      return over + link(k === "projects" ? href2("portfolio") : k === "today" && p.scope === "all" ? href2("all") : href2(k, p.who), on, "", `${icon(here ? `${ic}Fill` : ic)}${word3(k, en, ar3, p.count)}`) + subs;
    }).join("");
    return `<aside class="side" aria-label="${L("Main navigation", "التنقل الرئيسي")}">
    <button class="proj" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><span class="p"${t.line ? "" : ' style="margin-bottom:0"'}>${t.name}${icon("CaretUpDownBold", { size: 14 })}</span>${t.line}<span class="g"${t.line ? "" : ' style="margin-top:2px"'}>${t.say.join("")}</span></button>
    <div class="tools"><button class="find">${icon("MagnifyingGlass")}<span>${L("Search", "بحث")}</span><kbd dir="ltr">Ctrl K</kbd></button><button class="sq fold" data-fold aria-label="${FOLD3()}" title="${FOLD3()} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon("SidebarSimple", { flip: true })}</button></div>
    <nav class="nav">${rows}${p.who === "salma" ? "" : `<a href="#" class="gap" style="margin-top:12px">${icon("BookOpenText")}<span>${L("Knowledge", "المعرفة")}</span></a>`}</nav>
    <div class="foot">${p.who === "noura" ? "" : `<button class="dep" data-deputy>${deputyStone(18)}<span>${L("Deputy", "النائب")}${p.drafts ? '<i class="waits"></i>' : ""}</span><kbd dir="ltr" aria-hidden="true">Ctrl J</kbd></button>`}
    <button class="acct" data-menu="account" aria-haspopup="menu" aria-expanded="false">${face(you[0], "you", "small")}${typed(you[1])}${icon("CaretUpDownBold", { size: 14 })}</button></div></aside>`;
  }
  var tab2 = ([k, ic, en, ar3], p) => `<a href="${k === "projects" ? href2("portfolio") : k === "today" && p.scope === "all" ? href2("all") : href2(k, p.who)}" class="${k === p.space ? "on" : ""}"${attrs({ "aria-current": k === p.space ? "page" : null })}>${icon(k === p.space ? `${ic}Fill` : ic, { size: 24 })}${word3(k, en, ar3, p.count)}${whose(p) && k !== "today" ? `<span class="sr">${L(", ", "، ")}${typed(PROJECTS[OPEN].name)}</span>` : ""}</a>`;
  function rail2(p) {
    const t = topOf(p);
    const you = WHO[p.who];
    const big = env.size === "desktop";
    const plain2 = t.name.replace(/<[^>]+>/g, "");
    return `<aside class="rail" aria-label="${L("Main navigation", "التنقل الرئيسي")}"><button class="sq" data-menu="projects" aria-haspopup="menu" aria-expanded="false" aria-label="${t.sign ? "" : `${t.short.slice(0, 2)}, `}${plain2}"><span class="face f-us" style="--s:40px;border-radius:12px" aria-hidden="true">${t.sign ? icon(t.sign, { size: 22 }) : t.short.slice(0, 2)}</span></button>${big ? `<button class="sq" data-fold aria-label="${L("Expand sidebar", "توسيع الشريط الجانبي")}">${icon("SidebarSimple", { size: 22, flip: true })}</button>` : ""}<button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button>
    ${nav(p).map((x) => (whose(p) && x[0] === "plan" ? `<span class="whose rl t-small mute"><span class="sr">${L("The open project: ", "المشروع المفتوح: ")}</span>${typed(PROJECTS[OPEN].name)}</span>` : "") + tab2(x, p)).join("")}${p.who === "salma" ? "" : `<a href="#">${icon("BookOpenText", { size: 24 })}<span>${L("Knowledge", "المعرفة")}</span></a>`}
    <div class="foot">${p.who === "noura" ? "" : `<button class="depb" data-deputy aria-label="${L("Deputy", "النائب")}">${deputyStone(24)}${p.drafts ? '<i class="waits" aria-hidden="true"></i>' : ""}</button>`}<button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="${you[0]}, ${you[1]}">${face(you[0], "you", "small")}</button></div></aside>`;
  }
  var lineOf = (p) => {
    if (whose(p)) return L(`2 projects · <span class="nb" style="color:var(--ink)">${typed(PROJECTS[OPEN].name)}</span> is open`, `مشروعان، والمفتوح <span class="nb" style="color:var(--ink)">${typed(PROJECTS[OPEN].name)}</span>`);
    if (p.scope) return scopes[p.scope]().say.join("").replace(/<\/?span>/g, "");
    const x = PROJECTS[p.project ?? "qpp"];
    return x.done ? L(`Live since ${shortDate(x.done)}`, `التشغيل منذ ${shortDate(x.done)}`) : guestly(p) ? L(`Go-live ${shortDate(x.contract)} in the contract`, `التشغيل ${shortDate(x.contract)} في العقد`) : L(`Go-live <span class="latew">${shortDate(x.likely)} at the pace so far</span>`, `التشغيل <span class="latew">${shortDate(x.likely)} بالوتيرة الحالية</span>`);
  };
  function phoneBars2(p) {
    const t = topOf(p);
    const you = WHO[p.who];
    const live = lineOf(p);
    const large = env.scale >= 1.6 || narrow();
    const back = p.back;
    const top = `<header class="top"${p.band ? ' style="--bar-bg:var(--quiet)"' : ""}>${back ? `<a href="${href2(back[0], p.who)}" class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon("CaretLeftBold", { flip: true })}</a>` : ""}<button class="p" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><b>${t.name}${icon("CaretDownBold", { size: 12 })}</b>${large ? "" : `<small>${live}</small>`}</button><button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="${you[0]}, ${you[1]}">${face(you[0], "you", "small")}</button></header>${large ? `<p class="live t-small mute"${p.band ? ' style="background:var(--quiet)"' : ""}>${live}</p>` : ""}`;
    const dock = `<div class="dock"><nav class="tabs" aria-label="${L("Main navigation", "التنقل الرئيسي")}">${nav(p).map((x) => tab2(x, p)).join("")}</nav>${p.who === "noura" ? "" : `<button class="depb" data-deputy aria-label="${L("Deputy", "النائب")}">${deputyStone(28)}${p.drafts ? '<i class="waits" aria-hidden="true"></i>' : ""}</button>`}</div>`;
    return [top, dock];
  }
  var HOLDS = { layla: ["qpp", "wgr"], yousef: ["qpp", "wgr", "qlr"], omar: ["qpp", "wgr", "qlr"], salma: ["qpp", "qlr"], hana: ["qpp", "wgr", "qlr"], noura: ["qpp", "wgr", "qlr"] };
  var menus2 = (p) => `<div class="menu" id="projects" role="menu" hidden>
  <a href="${p.who === "noura" ? href2("portfolio") : p.who === "layla" ? href2("all") : "#"}" role="menuitem">${p.who === "noura" ? L("All projects", "كل المشاريع") : L("All my projects", "كل مشاريعي")}${p.scope ? icon("CheckBold", { size: 14, cls: "end" }) : ""}</a>${HOLDS[p.who].map((id) => `<a href="${id === "qpp" ? href2("today", p.who) : "#"}" role="menuitem">${typed(PROJECTS[id].name)}${!p.scope && (p.project ?? "qpp") === id ? icon("CheckBold", { size: 14, cls: "end" }) : ""}</a>`).join("")}${["salma", "yousef", "omar"].includes(p.who) ? "" : `<a href="#" role="menuitem" class="mute">${icon("PlusBold", { size: 14 })}${L("New project", "مشروع جديد")}</a>`}${p.who === "salma" ? "" : `<hr>${p.who === "layla" ? `<a href="#" role="menuitem">${icon("GearSix")}${L("Project settings", "إعدادات المشروع")}</a>` : ""}<a href="#" role="menuitem">${icon("Buildings")}${typed("Sarab Systems")}</a>`}</div>
  <div class="menu" id="account" role="menu" hidden><button role="menuitem" data-look>${icon("Moon")}${L("Dark appearance", "المظهر الداكن")}</button><button role="menuitem" data-lang>${icon("Translate")}<span lang="${L("ar", "en")}">${L("العربية", "English")}</span></button><a href="#" role="menuitem">${icon("GearSix")}${L("Settings", "الإعدادات")}</a><hr><a href="#" role="menuitem">${icon("SignOut", { flip: true })}${L("Sign out", "تسجيل الخروج")}</a></div>`;
  function shell2(p, body) {
    const [bars, dock] = env.size === "phone" ? phoneBars2(p) : [env.size === "tablet" || env.rail ? rail2(p) : side2(p), ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock}${menus2(p)}</div>`;
  }
  var whole = () => {
    for (const el of document.querySelectorAll("#main .answers")) {
      el.classList.remove("whole");
      const parts = [...el.querySelectorAll(":scope>button>span,:scope>button>small")];
      if (parts.some((x) => x.getBoundingClientRect().height > parseFloat(getComputedStyle(x.parentElement).lineHeight) * (x.matches("small") ? 1.4 : 1.5)) || el.scrollWidth > el.clientWidth + 1) el.classList.add("whole");
    }
  };
  var rolePage = (page2) => {
    const framed = (s2) => {
      const p = page2.frame(s2);
      return { drafts: p.who === "layla" ? DRAFTS : 0, ...p };
    };
    return { ...page2, bare: true, frame: framed, render: (s2) => shell2(framed(s2), page2.render(s2)), after: (s2, api) => {
      const p = framed(s2);
      const t = topOf(p).name.replace(/<[^>]+>/g, "");
      document.title = `${L(...page2.title)} · ${t} · Almodeer`;
      whole();
      page2.after?.(s2, api);
    } };
  };

  // docs/ui/kit/roles/parts.mjs
  var bare2 = (html) => String(html).replace(/<span class="sr">.*?<\/span>/g, "").replace(/<[^>]+>/g, "");
  var opening = ({ name, end = "", phoneEnd = end, lines, under = "", body = "", pageNamed = true, warm }) => {
    const small2 = phone();
    const both = small2 && phoneEnd && widthOf(bare2(name), { size: 14, weight: 500 }) + widthOf(bare2(phoneEnd), { size: 14 }) + [...phoneEnd.matchAll(/<svg[^>]*? width="([\d.]+)"/g)].reduce((s2, m) => s2 + Number(m[1]) + 10, 18) > innerWidth - 40;
    const below = both ? phoneEnd : "";
    const first = both ? "" : phoneEnd;
    const top = small2 ? pageNamed ? `<p class="named t-note"><span class="m5">${name}</span>${first ? `<span class="mute">${first}</span>` : ""}</p>` : `<p class="named t-note"><span class="m5">${name}</span>${first ? `<span>${first}</span>` : ""}</p>` : `<header class="mast"><span class="t-body b">${name}</span>${warm ? `<span class="t-body mute">${warm}</span>` : ""}${end ? `<span class="end t-note${pageNamed ? " mute" : ""}">${end}</span>` : ""}</header>`;
    return `<section class="wrap"${small2 ? ' style="padding-top:12px"' : ""}><div class="in">${top}${lead(lines)}${below ? `<p class="t-note mute" style="margin-top:8px">${below}</p>` : ""}${under ? `<p class="t-body mute bal under" style="margin-top:8px;max-width:760px">${under}</p>` : ""}${body}</div></section>`;
  };
  var seenLine = (state, words2) => `<span style="display:flex;align-items:center;gap:.28em">${stone(state, phone() ? 1.7 : 2.7)}${words2}</span>`;
  var draw = (name, top = 28, cls = "") => `<div data-draw="${name}"${cls ? ` class="${cls}"` : ""} style="margin-top:${phone() ? Math.min(top, 20) : top}px"></div>`;
  var band = (body) => `<section class="wrap band" style="margin-top:${phone() ? 36 : 48}px"><div class="in">${body}</div></section>`;
  var sec = (body, tight) => `<section class="wrap sec${tight ? " tight" : ""}"><div class="in">${body}</div></section>`;
  var two = (a, b, left2 = 7, pad = 40, { halves } = {}) => halves && !env.wide && !phone() ? `<div class="halves"><div>${a}</div><div>${b}</div></div>` : env.wide ? `<div class="cols"><div class="c${left2}">${a}</div><div class="c${12 - left2}" style="padding-inline-start:${pad}px">${b}</div></div>` : `<div class="pile">${a}${b}</div>`;
  var dated = ({ at: at2, name, note: note2 = "", end = "", to = "#", late, face: who }) => `<li><div class="row by"><b class="when${/^\d{4}-/.test(at2) ? " nb" : ""}">${/^\d{4}-/.test(at2) ? shortDate(at2) : at2}</b>${who ? face(who[0], who[2], "small") : ""}<span class="grow">${to === null ? `<span class="nm two" data-lines="${env.scale > 1.3 ? 9 : 4}">${name}</span>` : `<a class="${/<bdi/.test(name) ? "two" : "whole"} stretch" data-lines="${env.scale > 1.3 ? 9 : 4}" href="${to}" style="font-weight:600"><span class="bal">${name}</span></a>`}${note2 || late ? `<span class="t-note mute" style="display:block">${late ? `<b class="b latew nb">${late}</b>${note2 ? " · " : ""}` : ""}${note2}</span>` : ""}${end && phone() ? `<span class="acts" style="margin-top:4px">${end}</span>` : ""}</span>${end && !phone() ? `<span class="endat">${end}</span>` : ""}</div></li>`;
  var about = (words2) => `<span class="sr">${L(" ", " ")}${words2}</span>`;

  // docs/ui/kit/parts/matters.mjs
  var strip = (states) => {
    const n = states.length;
    return n ? `<span class="mcount"><span class="${env.size === "phone" ? "t-note" : "t-body"} m5">${needs(n)}</span>${stones(states)}</span>` : "";
  };
  var needs = (n) => count(n, ["thing needs you", "things need you"], ["أمر واحد بحاجة إليك", "أمران بحاجة إليك", "أمور بحاجة إليك", "أمرًا بحاجة إليك", "أمر بحاجة إليك"]);

  // docs/ui/kit/draw/post.mjs
  var dashes2 = (a, b, y, o) => {
    const n = Math.floor((b - a + 4) / 12);
    if (n < 1) return "";
    const x = a + (b - a - (n * 12 - 4)) / 2;
    return Array.from({ length: n }, (_, i) => hline(x + i * 12, x + i * 12 + 8, y, o)).join("");
  };
  var ON_POST = 8;
  var basis = (words2, room, o) => {
    const all = apartLines(words2, room, o);
    return all.length > 1 ? all.map((v) => `<span style="display:block">${v}</span>`).join("") : words2;
  };
  function post(w, { lanes: lanes2, grow = 1 }) {
    const k = env.scale;
    const at2 = w / k;
    const wide2 = at2 >= forms.post[1];
    const small2 = at2 < forms.post[0];
    const labels = [];
    let svg = "";
    let over = "";
    const s2 = small();
    const n = note();
    const x0 = small2 ? 0 : (wide2 ? 104 : 72) * k;
    const X1 = small2 ? w : wide2 ? Math.min(w * 0.66, w - 348 * k) : w * 0.56;
    const max = 1.46;
    const X = (v) => x0 + v / max * (X1 - x0);
    const px2 = X(1);
    const top = n + (small2 ? 8 : 18);
    const title = (small2 ? env.rtl ? 36 : 30 : env.rtl ? 42 : 34) * Math.min(k, 1.6);
    const big0 = (small2 ? 24 : env.rtl ? 28 : 28) * Math.min(k, 1.6) / k;
    const room = small2 ? px2 - 12 : w - X1 - 24;
    const bars = [];
    let y = top;
    const up = lanes2.some((l) => [l.plan, l.pace].some((v) => v && v < 1 && px2 - X(v) < 76 * k)) ? 6 : 0;
    lanes2.forEach((l) => {
      const big = `<span class="t-title${l.pace > 1 ? " latew" : ""}" style="display:block">${l.big}</span>`;
      const words2 = basis(small2 ? l.sayShort ?? l.say : l.say, room, { size: 14, weight: 600 });
      const say3 = words2 && `<span class="t-note" style="display:block">${words2}</span>`;
      const also = basis(small2 ? l.alsoShort ?? l.also : l.also, room, { size: small2 ? 13 : 14 });
      const used = small2 ? l.usedShort ?? l.usedWords : l.usedWords;
      const more = also ? `<span class="${small2 ? "t-small" : "t-note"}" style="display:block">${also}</span>` : "";
      const tall = title * linesOf(l.big, room, { size: big0, weight: 600 }) + (words2 ? heightOf(say3, room) : 0) + (also ? heightOf(more, room) : 0);
      let b;
      if (small2) {
        const own = widthOf(l.name) + 14;
        const promised2 = widthOf(l.promise, { size: 13, weight: 600 }) + 10;
        const promise = label(px2 - 8, y, `<b class="t-small b nb">${l.promise}</b>`, { w: promised2, a: "end" });
        if (own + promised2 > px2 - 8) y += s2;
        labels.push(label(0, y, `<span class="t-note mute">${l.name}</span>`, { w: own }), label(0, y + n - 1, big + say3 + more, { w: room }), promise);
        b = y + n + tall + 10;
        labels.push(label(0, b + 9, `<span class="t-small mute">${used}</span>`, { w: room }));
        bars.push(b);
        y = b + 9 + linesOf(used, room, { size: 13 }) * s2 + 11;
      } else {
        b = y + Math.max(s2 + 14, title * 0.6);
        const usedW = px2 - x0 - 12;
        labels.push(label(0, b - 13 * k, `<span class="t-body b">${l.name}</span>`, { w: x0 - 8 }), label(X1 + 24, b - title * 0.56, big + say3 + more, { w: room }), label(px2 - 10, b - s2 - 7 - up, `<b class="t-note b nb">${l.promise}</b>`, { w: 120 * k, a: "end" }), label(x0, b + 12, `<span class="t-note mute bal" style="display:block">${used}</span>`, { w: usedW }));
        bars.push(b);
        y = b + Math.max(tall - title * 0.56, 12 + linesOf(used, usedW) * n) + (wide2 ? 22 : 24);
      }
    });
    const headW = widthOf(L("What we promised", "ما التزمنا به"), { weight: 600 }) + 10;
    labels.unshift(label(Math.min(px2, w - headW / 2), 0, `<span class="t-note b nb">${L("What we promised", "ما التزمنا به")}</span>`, { w: headW, a: "mid" }));
    let from = n + 5;
    const post2 = (to) => {
      svg += vline(px2, from, to, { line: "var(--ink)", w: 2, cap: "round" });
    };
    lanes2.forEach((l, i) => {
      const b = bars[i];
      const spot = (v, r) => v ? { x: Math.abs(X(v) - px2) < ON_POST ? px2 : X(v), r, past: v > 1 } : null;
      const used = X(0) + (X(l.used) - X(0)) * grow;
      const plan = spot(l.plan, 6.5);
      const pace = spot(l.pace, 7.5);
      if (plan?.x === px2) plan.r = 5;
      const gap = plan && pace ? Math.abs(plan.x - pace.x) : 99;
      const same = gap < (pace?.past ? ON_POST : 16);
      if (!same && gap < 16) plan.r = pace.r = 5;
      const marks2 = [!same && plan, pace].filter(Boolean).sort((p, q) => p.x - q.x);
      const red = pace?.past;
      if (marks2.some((m) => m.x === px2)) {
        post2(b - 9.5);
        from = b + 9.5;
      }
      const last = marks2.filter((m) => m.x < px2 || !m.past).at(-1);
      let at3 = used + 4;
      for (const m of marks2.filter((m2) => m2.x < px2 || !m2.past)) {
        svg += dashes2(at3, m.x - m.r - 4, b, { line: "var(--ink)", w: 2.25 });
        at3 = m.x + m.r + 4;
      }
      if (!last) svg += hline(X(l.used), px2 - (marks2.some((m) => m.x === px2) ? 9 : 0), b, { line: "var(--planned)", w: 1.5 });
      else if (px2 - at3 > 8) svg += hline(at3, px2, b, { line: "var(--planned)", w: 1.5 });
      over += bar(X(0), used, b, { h: 10 });
      if (red) {
        let a = px2 + (marks2.some((m) => m.x === px2) ? 9 : 4);
        for (const m of marks2.filter((q) => q.x > px2)) {
          over += dashes2(a, m.x - m.r - 4, b, { line: "var(--late)", w: 6 });
          a = m.x + m.r + 4;
        }
      }
      over += marks2.map((m) => milestone(m === pace && red ? "late" : "forecast", m.x, b, m.r)).join("");
    });
    post2(bars.at(-1) + 22);
    return frame({ w, h: small2 ? y - 11 : Math.max(y - (wide2 ? 22 : 24), bars.at(-1) + 24), svg, over, labels });
  }

  // docs/ui/kit/roles/draw/slips.mjs
  function slips(w, all, { today = TODAY, from = "2027-01-08", basis: basis2 = true, list } = {}) {
    if (!all.length) return "";
    const k = env.scale;
    const phone2 = w / k < 760;
    const [rows, more] = capped(all, phone2);
    const wide2 = w / k >= 900;
    const labels = [];
    let svg = "";
    let over = "";
    const nameW = phone2 ? 0 : (wide2 ? 268 : Math.min(230, w * 0.36)) * k;
    const endW = phone2 ? 0 : (wide2 ? 218 : 194) * k;
    const last = Math.max(...rows.map((r) => day([r.lands && basis2 ? r.lands : r.due, r.open ?? r.due].sort().at(-1))));
    const start = Math.min(day(from), ...rows.map((r) => day(r.due) - 8));
    const X = scale(start, last + 6, nameW + 4, w - endW - (phone2 ? 10 : 16));
    const top = small() + 12;
    const T = X.at(day(today));
    let y0 = top;
    const parts = rows.map((r) => {
      const land = basis2 && r.lands ? r.lands : null;
      const n = land && between(r.due, land);
      const m = r.open && land ? between(r.open, land) : void 0;
      const past = r.due < today && !r.done;
      const say3 = r.done ? `<span class="mute">${L("Done", "أُنجز")}</span>` : !land ? `<span class="nb">${either(r.due, r.open, phone2)}</span>` : n > 0 ? `<b class="b latew">${past && m === void 0 ? L(`<span class="nb">${days(n)} late when it lands</span>`, `<span class="nb">متأخر ${daysOf(n)} عند إنجازه</span>`) : lateWords(n, m)}</b>` : `<span class="nb">${lateWords(n, m)}</span>`;
      return { r, land, n, say: say3, when: r.done ? date(r.due, true) : land ? fromTo(r.due, r.open, land) : "", name: `<span class="m5 two t-note" data-lines="4" style="line-height:1.25rem"><bdi lang="en">${r.name}</bdi></span>`, note: r.note ? `<span class="t-small mute" style="display:block">${r.note}</span>` : "" };
    });
    const mids = [];
    parts.forEach(({ r, land, n, say: say3, when, name, note: note2 }) => {
      let y;
      if (phone2) {
        const words2 = `${name}<span class="t-note" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 14px">${when ? `<span class="mute">${when}</span>` : ""}${say3}</span>${note2}`;
        const tall = heightOf(words2, w);
        labels.push(label(0, y0, `<div style="width:${w}px">${words2}</div>`, { w }));
        y = y0 + tall + 14;
        svg += hline(4, w - 4, y, { line: "var(--hair)", w: 1 });
        y0 = y + 26;
      } else {
        const end = `<span class="t-note" style="display:block">${say3}<span class="mute t-small" style="display:block">${when}</span></span>`;
        const tall = Math.max(44 * k, linesOf(r.name, nameW - 14, { size: 14, weight: 500 }) * 20 * k + (note2 ? heightOf(note2, nameW - 14) : 0) + 8, heightOf(end, endW - 6) + 8);
        y = y0 + tall / 2;
        labels.push(label(0, y, name + note2, { w: nameW - 14, mid: true }), label(w - endW + 6, y, end, { w: endW - 6, mid: true }));
        y0 += tall;
      }
      mids.push(y);
      const x = X.at(day(r.due));
      const x2 = r.open ? X.at(day(r.open)) : x;
      if (r.done) {
        over += milestone("done", x, y, 6.5);
        return;
      }
      const at2 = land && X.at(day(land));
      if (land && n > 0) {
        const past = day(r.due) < day(today);
        if (past) over += bar(x + 4, Math.min(T, at2 - 10), y, { h: 6, tone: "var(--late)" });
        over += dashes(past ? T + 4 : x2 + 10, at2 - 10, y, { on: 6, off: 4 });
      }
      over += promised(X, r, y) + (land ? milestone(n > 0 ? "late" : "forecast", at2, y, 7) : "");
    });
    if (more) {
      labels.push(rest(more, list, y0, w));
      y0 += 44 * k;
    }
    const base = y0 + (phone2 ? -4 : 4);
    svg += axis(X, start, last + 6, base, labels, { edge: w - endW, lines: phone2 ? void 0 : top });
    if (phone2) {
      over = mids.map((m) => vline(T, m - 9, m + 9, { line: "var(--today)", w: 2, cap: "round" })).join("") + over;
      labels.push(label(Math.max(30 * k, T), 0, `<span class="t-small todayw b">${L("Today", "اليوم")}</span>`, { w: 60 * k, a: "mid" }));
    } else svg += todayLine(T, top, base - 4, labels);
    return frame({ w, h: base + small(), svg, over, labels, step: X.per, alt: parts.map(({ r, land }) => `${r.name}: ${either(r.due, r.open)}${land ? `، ${lateWords(between(r.due, land), r.open ? between(r.open, land) : void 0)}` : ""}`).join(". ").replaceAll("،", L(",", "،")) });
  }

  // docs/ui/pages/roles/src/sponsor.mjs
  var ASKS = () => [
    { id: "dev", due: DECISIONS[0].due, name: typed(DECISIONS[0].name), plain: DECISIONS[0].name, why: L("The integration now needs 40 working days. The plan has 35.", "يحتاج التكامل الآن إلى 40 يوم عمل، وفي الخطة 35."), ways: [["yes", L("Approve", "اعتماد"), L("Approved", "اعتُمد")], ["no", L("Decline", "رفض"), L("Declined", "رُفض")]] },
    { id: "spec", due: DECISIONS[1].due, name: typed(DECISIONS[1].name), plain: DECISIONS[1].name, why: L("Section 5 of the solution design waits for it.", "القسم 5 من وثيقة التصميم ينتظرها."), ways: [["yes", L("I’ll take this on", "أتولّى الأمر"), L("You take this on", "الأمر لديك")], ["no", L("Back to the project", "إعادته إلى المشروع"), L("Back to the project", "أُعيد إلى المشروع")]] }
  ];
  var left = (s2) => ASKS().filter((q) => !s2.sent?.[q.id]);
  var of = (q) => about(`: ${typed(q.plain)}`);
  var ask = (q, s2) => {
    const chosen = s2.pick?.[q.id];
    const way = q.ways.find(([k]) => k === chosen);
    if (s2.sent?.[q.id]) return `<section class="sentq" aria-labelledby="ask-${q.id}"><h2 class="t-body b" id="ask-${q.id}">${q.name}</h2><div class="acts">${done(L(`${way[2]}. Sent to Layla`, `${way[2]}، وأُرسل إلى إدارة المشروع`), `unsend:${q.id}`, `send:${q.id}`)}</div></section>`;
    return `<section class="q" aria-labelledby="ask-${q.id}"><div><p class="t-note"><b class="b">${L(`By ${date(q.due)}`, `بحلول ${date(q.due)}`)}</b> <span class="mute">${L(`in ${days(between(TODAY, q.due))}`, `بعد ${daysOf(between(TODAY, q.due))}`)}</span></p><h2 class="t-name" id="ask-${q.id}" style="margin-top:10px">${q.name}</h2><p class="t-note mute bal" style="margin-top:6px">${q.why}</p></div>
    <div style="margin-top:16px">${answers(`pick.${q.id}`, q.ways.map(([k, w]) => [k, w]), chosen, { label: L("Your answer", "قرارك") })}</div>
    ${chosen ? `<div style="margin-top:14px">${field(L("Reason (optional)", "السبب (اختياري)"), `<input aria-label="${L("Reason", "السبب")}">`)}<div class="acts" style="margin-top:14px">${go(L("Send to Layla", "إرساله إلى إدارة المشروع") + of(q), `send:${q.id}`)}</div></div>` : ""}
    <div class="acts" style="margin-top:4px">${act(L("Ask a question first", "طرح سؤال أولًا") + of(q), `talk:${q.id}`, { sm: true })}${act(L("Open the decision", "فتح القرار") + of(q), "#", { sm: true })}</div></section>`;
  };
  var lanes = () => {
    const total = between("2027-01-10", GOLIVE.due);
    const at2 = (d) => between("2027-01-10", d) / total;
    return [
      { name: L("Time", "الوقت"), promise: date(GOLIVE.due), used: at2(TODAY), usedWords: L(`${percent(25)} used`, `مضى ${percent(25)}`), plan: at2(GOLIVE.plan), pace: at2(GOLIVE.pace), big: date(GOLIVE.pace), say: `<b class="b latew nb">${L("99 days late", "متأخر 99 يومًا")}</b> ${L("at the pace so far", "بالوتيرة الحالية")}`, also: `<b class="b latew nb">${L(`${date(GOLIVE.plan)}, 26 days late`, `${date(GOLIVE.plan)}، متأخر 26 يومًا`)}</b> <span class="mute">${L("if the rest goes to plan", "إذا سار باقي العمل وفق الخطة")}</span>` },
      { name: L("Money", "المال"), promise: L("SAR 3.6M", "3.6 مليون ريال"), used: MONEY.spent / MONEY.budget, usedWords: L(`${percent(11)} · SAR 406,500 spent to 28 February`, `${percent(11)} · أُنفق ${money(MONEY.spent)} حتى 28 فبراير`), usedShort: L("SAR 406,500 spent", `أُنفق ${money(MONEY.spent)}`), plan: MONEY.asPlanned / MONEY.budget, pace: MONEY.forecast / MONEY.budget, big: L("SAR 3.91M", "3.91 مليون ريال"), say: `<b class="b latew nb">${L("SAR 308,654 over", `زيادة ${money(308654)}`)}</b> ${L("at the cost so far", "بمعدل الإنفاق الحالي")}`, also: `<b class="b latew nb">${L("SAR 3.63M, 32,100 over", "3.63 مليون ريال، زيادة 32,100")}</b> <span class="mute">${L("if the rest is on budget", "إذا التزم باقي العمل بالميزانية")}</span>` }
    ];
  };
  var risks = () => `<div class="${env.wide || phone() ? `pile" style="gap:${phone() ? 36 : 40}px` : "halves lean"}"><section>${head(L("What could make it worse", "ما قد يزيد الأمر سوءًا"))}<ul class="rows" style="margin-top:4px">${RISKS().map(([a, c], i) => `<li><a class="row" href="#"><span class="grow"><span class="nm two" data-lines="4">${typed(a)}</span><span class="t-note mute" style="display:block">${c}${i ? "" : ` ${L("It took seven weeks last time.", "واستغرقت سبعة أسابيع في المرة السابقة.")}`}</span></span></a></li>`).join("")}</ul></section>
  <section>${head(L("Since you last looked", "منذ آخر زيارة"))}<ul class="rows" style="margin-top:4px">${dated({ at: "2027-03-07", name: L("Solution design not accepted by its date", "لم يُقبل تصميم الحل في موعده"), note: L(`Due 7 March in the contract ${src("M2")}`, `الموعد في العقد 7 مارس ${src("M2")}`) })}</ul></section></div>`;
  var why = () => panel({ title: L("How we know", "كيف عرفنا ذلك"), body: `<div class="pile" style="gap:22px">
  ${[
    [L("Why At risk", "لماذا معرّض للخطر"), L("The contract’s date for accepting the solution design, 7 March, was missed. From 24 March the status becomes Off track, unless go-live at the pace so far comes back to 31 August.", "فات موعد العقد لقبول تصميم الحل، وهو 7 مارس. ومن 24 مارس تصبح الحالة خارج المسار، ما لم يرجع موعد التشغيل بالوتيرة الحالية إلى 31 أغسطس.")],
    [L("8 December", "8 ديسمبر"), L("The work done so far took 50 working days for 36.5 days of plan. The 142 that remain would take 195 at that pace.", "استغرق العمل المنجز 50 يوم عمل لما خُطط له 36.5 يومًا. وتستغرق الأيام الـ142 المتبقية 195 يومًا بهذه الوتيرة.")],
    [L("26 September", "26 سبتمبر"), L("Unfinished work moved to start today or later, and everything after it as long as planned.", "نُقل العمل غير المنجز ليبدأ من اليوم، وبقي كل ما بعده بمدته في الخطة.")],
    [L("SAR 3.91M", "3.91 مليون ريال"), L("SAR 374,400 of work has cost SAR 406,500. The whole budget at that cost comes to SAR 3,908,654.", "كلّف عمل قيمته 374,400 ريال مبلغ 406,500 ريال. وتبلغ الميزانية كلها بهذا المعدل 3,908,654 ريالًا.")]
  ].map(([h, p]) => `<div><h3 class="t-body b">${h}</h3><p class="t-body mute" style="margin-top:4px">${p}</p></div>`).join("")}
  <p class="t-note mute">${L("From dates, costs and records. Never from what anyone said about their own work.", "من التواريخ والتكاليف والسجلات، لا مما قاله أي شخص عن عمله.")}</p></div>` });
  var sponsor_default = rolePage({
    title: ["Today", "اليوم"],
    state: (o) => ({ pick: o.state === "picked" ? { dev: "yes" } : {}, sent: o.state === "clear" ? { dev: true, spec: true } : {}, ...o.state === "clear" ? { pick: { dev: "yes", spec: "yes" } } : {} }),
    frame: (s2) => ({ who: "omar", space: "today", count: left(s2).length }),
    render: (s2) => {
      const n = left(s2).length;
      const mast = n ? strip(left(s2).map(() => "open")) : "";
      const ways = `<div class="acts">${act(L("How we know", "كيف عرفنا ذلك"), "why")}${act(L("Latest report", "آخر تقرير"), "#")}</div>`;
      const because = L(`The solution design wasn’t accepted by 7 March ${src("M2")}`, `لم يُقبل تصميم الحل بحلول 7 مارس ${src("M2")}`);
      const [one, two0] = say2("project", "status", { status: "risk", on: "2027-03-08" });
      const status = n ? `<div><h2 class="t-title" style="display:flex;align-items:center;gap:12px">${stones(["risk"], { k: phone() ? 1.25 : 1.6 })}${L("At risk since 8 March", "معرّض للخطر منذ 8 مارس")}</h2><p class="t-note mute" style="margin-top:4px">${because}</p></div>` : `<p class="t-body m5">${because}</p>`;
      const asks = `<div class="${n === 2 ? `duo${phone() ? "" : " asks2"}` : "pile"}" style="margin-top:${phone() ? 20 : 36}px${n === 2 ? "" : ";gap:24px"}">${[...ASKS()].sort((a, b) => Number(!!s2.sent?.[a.id]) - Number(!!s2.sent?.[b.id])).map((q) => ask(q, s2)).join("")}</div>`;
      return `${opening({ name: L("Good morning, Omar", "صباح الخير"), warm: `${weekday(TODAY)} ${date(TODAY)}`, end: mast, pageNamed: false, lines: n ? say("sponsor", "decide", { n }) : two0 ? [seenLine("risk", one), two0] : [seenLine("risk", one)], body: asks })}
    ${band(`<header class="asks">${status}${ways}</header>${draw("post", 32)}`)}
    ${sec(two(`<section>${head(L("The contract’s other dates", "مواعيد العقد الأخرى"))}<p class="t-note mute">${L("If the rest goes to plan", "إذا سار باقي العمل وفق الخطة")}</p>${draw("slips", 14)}</section>`, risks(), 7))}
    ${band(`<section>${head(L("Your other two projects", "مشروعاك الآخران"))}${draw("finishes", 16)}</section>`)}`;
    },
    draw: {
      post: (w) => post(w, { lanes: lanes() }),
      slips: (w) => slips(w, SLIPS().filter((r) => r.name !== "Go-live")),
      finishes: (w) => finishes(w, [PROJECTS.wgr, PROJECTS.qlr])
    },
    on: {
      "pick.dev": (k, a) => {
        a.state.pick = { ...a.state.pick, dev: k };
        a.render();
      },
      "pick.spec": (k, a) => {
        a.state.pick = { ...a.state.pick, spec: k };
        a.render();
      },
      send: (id, a) => {
        a.state.sent = { ...a.state.sent, [id]: true };
        a.render();
        a.tell(L("Sent to Layla", "أُرسل القرار"));
      },
      unsend: (id, a) => {
        a.state.sent = { ...a.state.sent, [id]: false };
        a.render();
      },
      why: (_, a, el) => a.open(why, el),
      talk: () => {
      }
    }
  });

  // docs/ui/kit/app.mjs
  var options = () => {
    const o = {};
    for (const part of decodeURIComponent(location.hash.slice(1)).split(",").filter(Boolean)) {
      const [k, v = true] = part.split("=");
      o[k] = v;
    }
    return o;
  };
  var KEY = "almodeer.rail";
  var kept = { get: () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  }, set: (v) => {
    try {
      localStorage.setItem(KEY, v);
    } catch {
    }
  } };
  function run(page2) {
    const o = options();
    const root = document.documentElement;
    const state = { ...page2.state?.(o) ?? {} };
    document.body.innerHTML = '<div id="root"></div><p class="sr" id="tell" role="status"></p>';
    const place0 = document.getElementById("root");
    const ear = document.getElementById("tell");
    let telling = 0;
    const tell = (words2) => {
      clearTimeout(telling);
      ear.textContent = "";
      const plain2 = String(words2).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (plain2) telling = setTimeout(() => {
        ear.textContent = plain2;
      }, 80);
    };
    const setHash = (over) => {
      const n = { ...options(), ...over };
      history.replaceState(null, "", `#${Object.entries(n).filter(([, v]) => v).map(([k, v]) => v === true ? k : `${k}=${v}`).join(",")}`);
    };
    const style = document.createElement("style");
    style.textContent = css();
    document.head.prepend(style);
    const reduced = matchMedia("(prefers-reduced-motion:reduce)");
    const finger = matchMedia("(pointer:coarse)");
    let away = false;
    let byHand = null;
    const drawAll = (names) => {
      for (const host of document.querySelectorAll("[data-draw]")) if (!names || names.includes(host.dataset.draw)) {
        host.innerHTML = page2.draw[host.dataset.draw](host.clientWidth, state, host.dataset);
        cut(host);
        dots2(host);
      }
    };
    function render() {
      const at2 = options();
      if (at2.text) root.style.fontSize = `${Number(at2.text) * 100}%`;
      env.lang = at2.ar ? "ar" : "en";
      env.rtl = env.lang === "ar";
      env.width = innerWidth;
      env.size = sizeClass(innerWidth);
      env.scale = parseFloat(getComputedStyle(root).fontSize) / 16;
      env.look = at2.dark ? "dark" : "light";
      const choice = at2.rail ? "1" : kept.get();
      const apart = !!page2.folds?.(state);
      if (apart !== away) {
        away = apart;
        byHand = null;
      }
      env.rail = env.size === "desktop" && (away ? byHand ?? true : choice ? choice === "1" : finger.matches);
      env.content = contentWidth(innerWidth, env.rail);
      env.wide = env.content / env.scale >= wide;
      root.lang = env.lang;
      root.dir = env.rtl ? "rtl" : "ltr";
      root.dataset.size = env.size;
      for (const [name, on] of Object.entries({ mid: env.size !== "phone" && !env.wide, dark: env.look === "dark", still: !!at2.still, railed: env.rail, big: env.scale >= 1.6, slim: env.scale >= 1.6 || narrow(), more: env.size === "phone" && env.scale >= 1.25 })) root.classList.toggle(name, on);
      document.title = `${L(...page2.title)} · Qamar patient portal · Almodeer`;
      const p = { ...typeof page2.frame === "function" ? page2.frame(state) : page2.frame };
      p.drafts ??= DRAFTS + (page2.mine?.(state) ? 1 : 0);
      state.clear = !p.drafts;
      const held = document.activeElement;
      const focus = held?.dataset?.key;
      const inPanel = !!held?.closest?.(".panel");
      const y = scrollY;
      const stood = focus && !held.closest(".panel,.dock,.top,.side,.rail,.menu,.leaf") ? held.getBoundingClientRect().top : null;
      for (const el of document.querySelectorAll(".clip")) el.remove();
      place0.innerHTML = page2.bare ? page2.render(state) : shell(p, page2.render(state));
      fitLead(place0);
      kaf(place0);
      cut(place0);
      dots2(place0);
      drawAll();
      page2.after?.(state, api);
      if (state.panel) mount(state.panel());
      else unmount();
      scrollTo(0, y);
      const again = focus && document.querySelector(`[data-key="${focus}"]`);
      if (again) {
        again.focus({ preventScroll: true });
        if (stood !== null && stood > 0 && stood < innerHeight) scrollBy(0, again.getBoundingClientRect().top - stood);
      }
      if (inPanel && state.panel && !document.activeElement?.closest?.(".panel")) document.querySelector(".panel h2").focus({ preventScroll: true });
    }
    function land(...keys) {
      const el = keys.filter(Boolean).flatMap((k) => [document.querySelector(`[data-key="${k}"]`), document.querySelector(`[data-took~="${k}"]`), /^q-/.test(k) && document.getElementById(k)]).find((x) => x && !x.closest("[inert]")) ?? [...document.querySelectorAll(".panel h2,.t-lead,#main h1,#main h2")].find((x) => !x.closest("[inert]"));
      if (!el) return;
      if (!el.matches("button,a,input,[tabindex]")) el.tabIndex = -1;
      el.focus({ preventScroll: true });
      follow();
    }
    const follow = () => {
      const el = document.activeElement;
      if (!keys0 || !el || el === document.body || el.closest(".panel")) return;
      const r = el.getBoundingClientRect();
      if (r.top < 60 || r.bottom > innerHeight - 90) el.scrollIntoView({ block: "center" });
    };
    let keys0 = false;
    document.addEventListener("keydown", () => {
      keys0 = true;
    }, true);
    document.addEventListener("pointerdown", () => {
      keys0 = false;
    }, true);
    const lost = () => !document.activeElement || document.activeElement === document.body;
    function move(ms, step, done2) {
      if (reduced.matches || o.still) {
        step(1, 1);
        done2?.();
        return;
      }
      const t0 = performance.now();
      const tick2 = (t) => {
        const p = Math.min(1, (t - t0) / ms);
        step(1 - (1 - p) ** 3, p);
        if (p < 1) requestAnimationFrame(tick2);
        else done2?.();
      };
      requestAnimationFrame(tick2);
    }
    let opener = null;
    const unmount = () => {
      for (const el of document.querySelectorAll("body>.panel,body>.scrim")) el.remove();
    };
    const mount = (html) => {
      unmount();
      document.body.insertAdjacentHTML("beforeend", html);
      kaf(document.querySelector(".panel"));
      cut(document.querySelector(".panel"));
      dots2(document.querySelector(".panel"));
    };
    const open = (make, from) => {
      closeMenus();
      opener = from?.dataset?.key ?? (from?.hasAttribute?.("data-deputy") ? "deputy" : opener);
      state.panel = make;
      mount(make());
      ((finger.matches ? null : document.querySelector(".panel [data-find],.panel [data-ask]")) ?? document.querySelector(".panel h2")).focus({ preventScroll: true });
    };
    const close = () => {
      state.panel = null;
      unmount();
      (opener === "deputy" ? document.querySelector("[data-deputy]") : document.querySelector(`[data-key="${opener}"]`))?.focus({ preventScroll: true });
      if (lost()) land();
    };
    const api = { state, render, drawAll, move, open, close, land, tell };
    let pressed = null;
    const closeMenus = (back) => {
      for (const m of document.querySelectorAll(".menu:not([hidden])")) m.hidden = true;
      for (const b of document.querySelectorAll("[data-menu][aria-expanded=true]")) {
        b.setAttribute("aria-expanded", "false");
        if (back) b.focus();
      }
      const c = document.querySelector(".clip");
      if (c) {
        c.remove();
        if (back) pressed?.focus({ preventScroll: true });
      }
    };
    function openMenu(button) {
      const m = document.getElementById(button.dataset.menu);
      const was = !m.hidden;
      closeMenus();
      if (was) return;
      m.hidden = false;
      button.setAttribute("aria-expanded", "true");
      place(m, button);
      m.querySelector("a,button").focus();
    }
    function place(m, button) {
      const r = button.getBoundingClientRect();
      const w2 = m.offsetWidth;
      const h = m.offsetHeight;
      const below = r.bottom + 6 + h < innerHeight;
      m.style.position = "fixed";
      m.style.top = `${below ? r.bottom + 6 : Math.max(12, r.top - h - 6)}px`;
      m.style.left = `${Math.min(Math.max(12, env.rtl ? r.right - w2 : r.left), innerWidth - w2 - 12)}px`;
      m.style.transformOrigin = `${env.rtl ? "100%" : "0"} ${below ? "0" : "100%"}`;
    }
    const fold = () => {
      if (env.size !== "desktop") return;
      if (away) byHand = !env.rail;
      else {
        kept.set(env.rail ? "0" : "1");
        setHash({ rail: false });
      }
      render();
      document.querySelector("[data-fold]")?.focus();
    };
    document.addEventListener("click", (e) => {
      const t = e.target;
      const menu = t.closest("[data-menu]");
      if (menu) {
        openMenu(menu);
        return;
      }
      if (t.closest("[data-look]")) {
        setHash({ dark: env.look !== "dark" });
        render();
        document.querySelector("[data-menu=account]")?.focus();
        return;
      }
      if (t.closest("[data-lang]")) {
        setHash({ ar: env.lang !== "ar" });
        render();
        document.querySelector("[data-menu=account]")?.focus();
        return;
      }
      if (t.closest("[data-fold]")) {
        fold();
        return;
      }
      const dep = t.closest("[data-deputy]");
      if (dep) {
        open(() => deputyPanel(page2.mine?.(state), state.clear), dep);
        return;
      }
      if (t.closest("[data-close]")) {
        close();
        return;
      }
      const more = t.closest("[data-more]");
      if (more) {
        for (const li of more.previousElementSibling.children) li.hidden = false;
        more.previousElementSibling.children[FOLD].querySelector("a").focus();
        more.remove();
        return;
      }
      const src2 = t.closest("[data-src]");
      if (src2) {
        closeMenus();
        pressed = src2;
        document.body.insertAdjacentHTML("beforeend", clauseCard(src2.dataset.src));
        const c = document.querySelector(".clip");
        place(c, src2);
        c.focus({ preventScroll: true });
        return;
      }
      if (!t.closest(".menu") && !t.closest(".clip")) closeMenus();
      const act2 = t.closest("[data-do]");
      if (act2) {
        const [name, arg] = act2.dataset.do.split(":");
        if (name === "list") {
          open(() => listPanel(page2.lists[arg](state)), act2);
          return;
        }
        page2.on?.[name]?.(arg, api, act2);
        if (lost()) land(act2.dataset.do, name, name.replace(/^un/, ""));
        else follow();
        return;
      }
      if (t.closest(".skip")) {
        e.preventDefault();
        document.getElementById("main").focus();
      }
      if (t.closest('a[href="#"]')) e.preventDefault();
    });
    document.addEventListener("submit", (e) => {
      const f2 = e.target.closest("[data-form]");
      if (!f2) return;
      e.preventDefault();
      const [name, arg] = f2.dataset.form.split(":");
      page2.on?.[name]?.(arg, api, f2);
      if (lost()) land(f2.dataset.form);
    });
    document.addEventListener("focusout", (e) => {
      const c = e.target.closest?.(".clip");
      if (c && e.relatedTarget && !c.contains(e.relatedTarget)) {
        c.remove();
        pressed?.focus({ preventScroll: true });
      }
    });
    document.addEventListener("input", (e) => {
      if (!e.target.matches("[data-find]")) return;
      const q = e.target.value.trim().toLowerCase();
      for (const g2 of document.querySelectorAll(".panel .grp")) {
        g2.querySelector("[data-more]")?.remove();
        let any = false;
        for (const li of g2.querySelectorAll("li")) {
          li.hidden = !li.dataset.name.toLowerCase().includes(q);
          any ||= !li.hidden;
        }
        g2.hidden = !any;
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (document.querySelector(".clip,.menu:not([hidden])")) closeMenus(true);
        else if (state.panel) close();
      }
      if (e.ctrlKey && e.key === "j") {
        e.preventDefault();
        document.querySelector("[data-deputy]")?.click();
      }
      if (e.ctrlKey && e.key === "\\") {
        e.preventDefault();
        fold();
      }
      const g2 = e.target.closest?.("[role=radiogroup]");
      if (g2 && /^Arrow/.test(e.key)) {
        const all = [...g2.querySelectorAll("[role=radio]")];
        const fwd = e.key === "ArrowDown" || e.key === (env.rtl ? "ArrowLeft" : "ArrowRight");
        const n = all[(all.indexOf(e.target) + (fwd ? 1 : -1) + all.length) % all.length];
        e.preventDefault();
        n.focus();
        n.click();
      }
    });
    let w = innerWidth;
    addEventListener("resize", () => {
      if (innerWidth < 280) return;
      if (innerWidth !== w) {
        w = innerWidth;
        render();
      } else page2.hold?.(state);
    });
    for (const [type2, fn] of Object.entries(page2.listen ?? {})) document.addEventListener(type2, (e) => fn(e, api));
    render();
    Promise.all(["Inter", '"IBM Plex Sans Arabic"'].flatMap((f2) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f2}`, "aع")))).then(render);
    if (page2.opens) {
      const m = page2.opens(state);
      if (m) {
        state.panel = m;
        render();
      }
    }
  }

  // <stdin>
  run(sponsor_default);
})();
