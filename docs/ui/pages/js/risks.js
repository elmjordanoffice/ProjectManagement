/* eslint-disable */ /* Built by docs/ui/kit/build.mjs; change the modules, not this file. */
(() => {
  // kit/lib/env.mjs
  var env = { lang: "en", rtl: false, size: "desktop", width: 1440, content: 1064, wide: true, look: "light", scale: 1, rail: false };
  var nameLines = () => env.scale >= 1.6 ? 4 : env.scale > 1.15 ? 3 : 2;
  var TOGETHER = /(\d) (?=(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|ريال|(?:or|أو) \d))|(Clause|البند|SAR|(?<=\d[ \u00a0])(?:or|أو)|(?<=Annex )B,|(?<=Annex\u00a0)B,) (?=[\dBM])|(Annex|الملحق) (?=[AB]\b)|(اكتمل|done|Done) (?=\d+%|\u2066)/g;
  var keep = (s2) => typeof s2 === "string" ? s2.replace(TOGETHER, (_, a, b, c, d) => `${a ?? b ?? c ?? d} `).replace(/What if…/g, "What if…").replace(/ماذا لو…/g, "ماذا لو…").replace(/Go-live/g, "Go-⁠live").replace(/go-live/g, "go-⁠live") : s2;
  var bare = (s2) => s2.replace(/[\u2060\u2066\u2069]/g, "").replace(/\u00a0/g, " ");
  var L = (en, ar2) => keep(env.lang === "ar" ? ar2 : en);
  var percent = (n) => env.lang === "ar" ? `⁦${n}%⁩` : `${n}%`;
  var phone = () => env.size === "phone";
  var narrow = () => phone() && env.width < 360;
  var esc = (s2) => String(s2).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  var typed = (s2, lang = "en") => `<bdi lang="${lang}">${s2}</bdi>`;
  var people = (s2) => s2.split(", ").map((n) => typed(n)).join(env.lang === "ar" ? "، " : ", ");
  var line = (s2, cls = "") => `<bdi lang="en" class="line ${cls}">${s2}</bdi>`;
  var DAY = 864e5;
  var day = (iso2) => Math.round(Date.parse(`${iso2}T00:00Z`) / DAY);
  var iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  var between = (a, b) => day(b) - day(a);
  var MONTHS = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    short: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
  };
  var month = (m, short = true) => (env.lang === "ar" ? MONTHS.ar : short ? MONTHS.short : MONTHS.en)[m];
  var date = (s2, short = false) => {
    const [y, m, d] = s2.split("-").map(Number);
    return `${d} ${month(m - 1, short)}${y === 2027 ? "" : ` ${y}`}`;
  };
  var shortDate = (s2) => date(s2, true);
  var isOff = (n) => {
    const w = new Date(n * DAY).getUTCDay();
    return w === 5 || w === 6;
  };
  var count = (n, en, ar2) => {
    if (env.lang === "en") return `${n} ${n === 1 ? en[0] : en[1]}`;
    const r = n % 100;
    const [one, two, few2, many, other = many] = ar2;
    return n === 1 ? one : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few2 : r >= 11 ? many : other}`;
  };
  var days = (n) => count(n, ["day", "days"], ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"]);
  var daysOf = (n) => count(n, ["day", "days"], ["يومًا واحدًا", "يومين", "أيام", "يومًا", "يوم"]);
  var byDays = (n) => n === 1 ? "بيوم واحد" : n === 2 ? "بيومين" : `بـ${daysOf(n)}`;
  var lateWords = (n, other) => {
    if (other !== void 0 && other !== n) return n <= 0 ? L("meets both dates", "ضمن الموعدين كليهما") : other <= 0 ? L(`up to ${days(n)} late`, `متأخر حتى ${daysOf(n)}`) : L(`${other} or ${days(n)} late`, `متأخر ${other <= 2 ? daysOf(other) : other} أو ${daysOf(n)}`);
    return n === 0 ? L("on its date", "في موعده") : n < 0 ? L(`${days(-n)} early`, `قبل موعده ${byDays(-n)}`) : L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
  };
  var lateOn = (words2) => `<b class="b latew nb">${words2}</b>`;
  var clause = (n) => L(`Clause ${n}`, `البند ${n}`);
  var annex = (n) => L(`Annex B, ${n}`, `الملحق B، البند ${n}`);

  // kit/forms.mjs
  var EN = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var cap = (s2) => s2[0].toUpperCase() + s2.slice(1);
  var word = (n) => EN[n] ?? String(n);
  var ar = (n, one, two, few2, many) => n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few2 : many}`;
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
      who: { kind: "new", when: "People have joined, roles are not set", ex: { people: 11, parties: 3 }, say: ({ people: people2, parties }) => [[s(people2, "person", "people"), `in ${parties === 1 ? "one party" : `${word(parties)} parties`}`], [ar(people2, "شخص واحد", "شخصان", "أشخاص", "شخصًا"), `في ${ar(parties, "طرف واحد", "طرفين", "أطراف", "طرفًا")}`]] },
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
      some: { kind: "trouble", when: "Areas that are At risk or Off track", ex: { n: 3, of: 7 }, say: ({ n, of }) => [[`${n} of ${of} areas`, n === 1 ? "needs attention" : "need attention"], [`${n} من ${of} مجالات`, "بحاجة إلى انتباه"]] },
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
  var say = (page3, key2, values) => {
    const f2 = FORMS[page3].forms[key2];
    return lone(f2.say(values ?? f2.ex)[env.lang === "ar" ? 1 : 0]);
  };

  // kit/lib/icons.mjs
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

  // kit/lib/html.mjs
  var icon = (name, { size = 20, flip = false, cls = "" } = {}) => `<svg class="ic ${flip ? "flip" : ""} ${cls}" width="${size}" height="${size}" viewBox="0 0 256 256" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  var deputyStone = (w = 18) => `<svg width="${w}" height="${(w * 0.61).toFixed(1)}" viewBox="36.5 11.3 35 21.3" aria-hidden="true"><path fill="#FF5F1A" d="M70.94 20.52C70.39 14.34 64.98 11 54.82 11.89C44.66 12.78 36.52 17.31 37.06 23.48C37.67 30.46 42.34 33.06 54.87 31.96C67.4 30.87 71.55 27.49 70.94 20.52Z"/></svg>`;
  var attrs = (o) => Object.entries(o).filter(([, v]) => v !== void 0 && v !== null && v !== false).map(([k, v]) => ` ${k}="${v === true ? "" : v}"`).join("");

  // kit/lib/project.mjs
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
  var EARLY = {
    "Build appointment booking": "2027-04-20",
    "Build test results and prescription renewals": "2027-05-04",
    "System testing": "2027-06-15",
    "User acceptance testing": "2027-08-03",
    "Prepare the training materials": "2027-07-13",
    "Train forty client staff as trainers": "2027-07-27",
    "Write the operations handbook": "2027-08-03",
    "Migrate data and rehearse go-live": "2027-08-31",
    "Keep the phone booking line running": "2027-08-31",
    "Hypercare support": "2027-09-28",
    "Hand over and close the project": "2027-10-05"
  };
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
  var FIRST = { today: "2027-01-11", facts: 33 };

  // kit/lib/letters.mjs
  var whole = (x) => Array.isArray(x) ? x.map(whole) : keep(x);
  var LINES = {
    /* Four points, as far as each is still open. "Not yet" leaves the plan waiting, so the approval stays in the message, as the one thing that is still missing: its day. */
    questions: (s2 = {}) => {
      const open2 = [s2.hosting !== "yes" && (s2.hosting ? "You told us today the approval of Bayan Hosting isn’t given yet. Annex B, B.4 asks for it in writing, and we need it by 15 March. What day can we expect it?" : "Has Qamar approved Bayan Hosting in writing? Annex B, B.4 asks for it, and we need it by 15 March."), !s2.testing && "Is the release for testing due on 15 June, as Clause 4.3 says, or on 22 June, as Annex B, B.2 says?", !s2.annex && "Could you send us Annex A? Clause 1.1 describes the portal by it, and we don’t have it.", !s2.reports && "Is a progress report due every two weeks, as Clause 6.2 says, or every month, as Annex B, B.3 says?"].filter(Boolean);
      const n = ["No", "One", "Two", "Three", "Four"][open2.length];
      const one = open2.length === 1;
      return { to: PEOPLE.salma, subject: `${n} question${one ? "" : "s"} about the patient portal`, lines: ["Salma,", `${n} point${one ? "" : "s"} in the contract need${one ? "s" : ""} an answer from Qamar.`, open2, "Layla Haddad"] };
    },
    /* What was said on the call, written back to the person who said it, with the clause each answer settles. */
    answers: (s2 = {}) => ({ to: PEOPLE.salma, subject: "What we recorded on 10 March about the patient portal", lines: ["Salma,", "These are the four answers we recorded today. Please tell me if any of them is not what you meant.", [
      "Qamar has approved Bayan Hosting in writing, as Annex B, B.4 asks.",
      s2.testing === "15" ? "The release for testing is due on 15 June, as Clause 4.3 says. The 22 June in Annex B, B.2 no longer holds." : "The release for testing is due on 22 June, as Annex B, B.2 says. The 15 June in Clause 4.3 no longer holds.",
      "We have received Annex A, by which Clause 1.1 describes the portal.",
      s2.reports === "weeks" ? "A progress report goes to the client every two weeks, as Clause 6.2 says." : s2.reports === "month" ? "A progress report goes to the steering committee every month, as Annex B, B.3 says." : "A progress report goes to the client every two weeks, as Clause 6.2 says, and one to the steering committee every month, as Annex B, B.3 says."
    ], "Layla Haddad"] }),
    hosting: () => ({ to: PEOPLE.salma, subject: "Written approval of Bayan Hosting, needed by 15 March", lines: ["Salma,", "Annex B, B.4 makes hosting by Bayan Hosting subject to Qamar’s written approval. We need it by 15 March.", "On the lab results app the same approval took seven weeks. If it takes that long again, the production environment would be ready on 13 June, not 30 May.", "Is the request with the right person at Qamar, and what day can we expect the answer?", "Layla Haddad"] }),
    review: () => ({ to: PEOPLE.salma, subject: "The dates of the design review", lines: ["Salma,", "Clause 7.1 gives Qamar ten working days to review each deliverable. The solution design document and the prototype are not finished yet, and I will tell you the day both are.", "Can we agree two things in writing now: that the review starts the day you receive them and ends ten working days later, and who accepts the design for Qamar?", "Layla Haddad"] }),
    sponsor: () => ({ to: PEOPLE.omar, subject: "Solution design accepted is past its date", lines: ["Omar,", "The solution design was due to be accepted on 7 March. It isn’t yet: the design document and the prototype are not finished, and the client’s review follows them.", "If the rest goes to plan it is accepted on 4 April and go-live is on 26 September, 26 days after the contract. At the pace so far go-live is on 8 December.", "Starting the build work that does not wait on the review brings go-live back to 31 August if the rest goes to plan. I would like to go through it with you this week.", "Layla Haddad"] })
  };
  var LETTERS = Object.fromEntries(Object.entries(LINES).map(([id, make]) => [id, (state) => {
    const { to, subject, lines } = make(state);
    return { to, subject: keep(subject), lines: whole(lines) };
  }]));

  // kit/parts/controls.mjs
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
  var words = (key2) => key2 === "lesson" ? L("Qamar lab results app", typed("Qamar lab results app")) : key2 === "D1" ? L("Dependency D1", "الاعتمادية <bdi>D1</bdi>") : /^M/.test(key2) ? L(`Annex B, ${key2}`, `الملحق B، <bdi>${key2}</bdi>`) : /^B/.test(key2) ? annex(key2) : clause(key2);
  var src = (key2, text) => `<button class="src" data-src="${key2}" aria-haspopup="dialog">${text ?? words(key2)}</button>`;
  var srcThen = (key2, mark) => `<span class="nb">${src(key2)}${mark}</span>`;
  var clauseCard = (key2) => {
    const [where, text, note2] = CLAUSES[key2];
    const own = typeof where === "function";
    const place = own ? where() : typed(where);
    const end = key2 === "lesson" ? `<div class="acts" style="margin-top:6px">${[["Useful", "مفيد"], ["Make it a risk", "تحويله إلى خطر"], ["Not for this project", "لا يناسب هذا المشروع"]].map(([e, a]) => act(L(e, a), "none", { sm: true })).join("")}</div>` : own ? act(L("Open the dependency", "فتح الاعتمادية"), "#", { sm: true }) : act(L("Open the document", "فتح المستند"), "#", { sm: true });
    return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key2).replace(/<[^>]+>/g, "")}"><p class="t-small mute">${words(key2)} · ${place}</p><p class="quote${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:8px">${text}</p>${note2 ? `<p class="t-note mute" style="margin-top:8px">${note2()}</p>` : ""}${end}</div>`;
  };
  var answers = (name, items, chosen, o = {}) => `<div class="answers${o.stack ? " stack" : ""}${o.four ? " four" : ""}" role="group" aria-label="${o.label}">${items.map(([id, w, what]) => `<button aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}</span>${what ? `<small>${what}</small>` : ""}</button>`).join("")}</div>`;
  var caret = () => icon("CaretRightBold", { size: 14, flip: true, cls: "car" });
  var lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(" ")}</h1>`;
  var pageName = (name, end = "") => phone() ? `<p class="named t-note"><span class="m5">${name}</span>${end ? `<span class="mute">${end}</span>` : ""}</p>` : "";
  var head = (words2, way = "", o = {}) => `<header class="hd${o.tall ? " tall" : ""}${o.sub ? " sub" : ""}"><h2 class="${o.sub ? "t-name" : "t-title"}">${words2}</h2>${way ? `<span class="acts">${way}</span>` : ""}</header>`;
  var field = (labelText, input, o = {}) => `<label style="display:block"><span class="t-note b" style="display:block;margin-bottom:6px">${labelText}</span><span class="field${o.error ? " bad" : ""}">${input}${o.end ?? ""}</span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;

  // kit/tokens.mjs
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
  var contentWidth = (width, rail2 = false) => {
    const size = sizeClass(width);
    const c = columns[size === "desktop" && rail2 ? "railed" : size];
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

  // kit/draw/frame.mjs
  var f = (n) => Number(n.toFixed(2));
  var path = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.cap ? ` stroke-linecap="${o.cap}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.join ? ` stroke-linejoin="${o.join}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}${o.id ? ` data-id="${o.id}"` : ""}${o.tag ? ` ${o.tag}` : ""}/>`;
  var vline = (x, a, b, o) => path(`M${f(x)} ${f(a)}V${f(b)}`, o);
  var dot = (x, y, r, o = {}) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}/>`;
  var label = (s2, y, html, { w = 160, a = "start", cls = "", id, lane, mid, silent, lands, tag } = {}) => {
    const left = a === "mid" ? s2 - w / 2 : a === "end" ? s2 - w : s2;
    const kind2 = [a !== "start" && `at-${a}`, mid && "midway", lands && "lands", cls].filter(Boolean).join(" ");
    return `<div class="lb${kind2 ? ` ${kind2}` : ""}"${id ? ` data-id="${id}"` : ""}${lane ? ` data-lane="${lane}"` : ""}${silent ? ' aria-hidden="true"' : ""}${tag ? ` ${tag}` : ""} style="inset-inline-start:${f(left)}px;top:${f(y)}px;width:${f(w)}px;text-align:${a === "mid" ? "center" : a}"><div class="gr">${html}</div></div>`;
  };
  var heard = (words2) => `<span class="sr">${words2}</span>`;
  var layer = (w, h, inner, cls, said2) => `<svg width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}"${[env.rtl && "turned", cls].some(Boolean) ? ` class="${[env.rtl && "turned", cls].filter(Boolean).join(" ")}"` : ""}${said2 ? ` role="img" aria-label="${said2.replace(/"/g, "&quot;")}"` : ' aria-hidden="true"'}>${inner}</svg>`;
  var wordsAt = (t = 1) => t >= 1 ? { arrived: true, show: 1 } : t < 0.21 ? { arrived: false, show: 1 - t / 0.21 } : { arrived: true, show: Math.max(0, (t - 0.69) / 0.31) };
  var frame = ({ w, h, svg, over = "", labels = [], alt, step: step2, down, show = 1 }) => `<div class="draw"${step2 ? ` data-step="${step2.toFixed(4)}"` : ""}${down ? " data-down" : ""} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ""}">${layer(w, h, svg, "", alt)}${labels.join("")}${over ? layer(w, h, over, "over", "") : ""}</div>`;
  var scale = (from, to, a, b) => {
    const per = (b - a) / (to - from);
    return { per, at: (d) => a + (d - from) * per };
  };

  // kit/draw/marks.mjs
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
    const g = r * 0.27;
    const n = (v) => v.toFixed(2);
    const at2 = (a, b) => `${n(x + a)} ${n(y + b)}`;
    const far = (r - g) / 2;
    const near = r - far;
    return `M${at2(-far, -near)}L${at2(-q, -r + q)}Q${at2(0, -r - q * 0.1)} ${at2(q, -r + q)}L${at2(far, -near)}M${at2(near, -far)}L${at2(r - q, -q)}Q${at2(r + q * 0.1, 0)} ${at2(r - q, q)}L${at2(near, far)}M${at2(far, near)}L${at2(q, r - q)}Q${at2(0, r + q * 0.1)} ${at2(-q, r - q)}L${at2(-far, near)}M${at2(-near, far)}L${at2(-r + q, q)}Q${at2(-r - q * 0.1, 0)} ${at2(-r + q, -q)}L${at2(-near, -far)}`;
  };
  var dots = (x, y, r) => [[0, -1], [0.5, -0.5], [1, 0], [0.5, 0.5], [0, 1], [-0.5, 0.5], [-1, 0], [-0.5, -0.5]].map(([a, b]) => `M${(x + a * r).toFixed(2)} ${(y + b * r).toFixed(2)}h.01`).join("");
  var GROUND = "var(--paper-here,var(--paper))";
  var landing = (x, y, { tone = "var(--ink)", r = 7, w = 1.9, tag = "" } = {}) => path(diamond(x, y, r), { fill: GROUND, tag: `data-mark ${tag}` }) + path(corners(x, y, r), { line: tone, w, cap: "butt", join: "round" });
  var milestone = (state, x, y, r = 6, tag = "") => state === "forecast" ? landing(x, y, { r, tag }) : state === "late" ? landing(x, y, { r, tone: "var(--late)", tag }) : state === "was" ? path(dots(x, y, r), { line: "var(--planned)", w: 1.9, cap: "round", tag: `data-mark ${tag}` }) : path(diamond(x, y, r), state === "done" ? { fill: "var(--ink)", tag: `data-mark ${tag}` } : { fill: GROUND, line: "var(--ink)", w: 1.75, tag: `data-mark ${tag}` });
  var ticks = (from, n, x, y, { pitch = tick.pitch, kind: kind2 = "past", tone = "var(--ink)", off = false } = {}) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const h = off && isOff(from + i) ? tick.off : kind2 === "past" ? tick.tall : tick.short;
      const at2 = (x + i * pitch + tick.width / 2).toFixed(2);
      d += `M${at2} ${y}V${y - h}`;
    }
    return path(d, { line: kind2 === "plan" ? "var(--planned)" : tone, w: tick.width, tag: `data-ticks="${n}"${kind2 === "past" && tone === "var(--late)" ? " data-lost" : ""}` });
  };
  var bar = (a, b, y, { kind: kind2 = "past", tone = "var(--ink)", h = marks.bar.height } = {}) => {
    const w = Math.max(b - a, 1.5);
    if (kind2 === "past") return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone}" data-mark/>`;
    return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone}" stroke-width="1.5"${kind2 === "forecast" ? ' stroke-dasharray="4 3"' : ""} data-mark/>`;
  };
  var face = (initials, side2 = "us", size = "medium") => `<span class="face f-${side2}" style="--s:${marks.face[size]}px" aria-hidden="true">${initials}</span>`;

  // kit/parts/panel.mjs
  var panel = ({ title, mark = "", body, foot = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>`;
  var FOLD = 10;
  var item = ({ name, note: note2, end, state, plain: plain2 }, i) => `<li${i >= FOLD ? " hidden" : ""} data-name="${plain2 ?? name.replace(/<[^>]+>/g, "")}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ""}<span class="grow"><span class="m5" style="display:block">${name}</span>${note2 ? `<span class="t-note mute" style="display:block">${note2}</span>` : ""}</span>${end ? `<span class="t-note end">${end}</span>` : ""}</a></li>`;
  var listPanel = ({ title, note: note2 = "", groups }) => {
    const all = groups.reduce((a, [, items]) => a + items.length, 0);
    return panel({ title, body: `${note2 ? `<p class="t-note mute" style="margin-bottom:12px">${note2}</p>` : ""}${all > 20 ? `<label class="field" style="margin-bottom:8px">${icon("MagnifyingGlass")}<input data-find placeholder="${L("Find a name", "البحث عن اسم")}" aria-label="${L("Find a name", "البحث عن اسم")}"></label>` : ""}${groups.map(([h, items, bare2]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare2 ? ` <span class="mute num">${items.length}</span>` : ""}</h3>` : ""}<ul class="rows">${items.map(item).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("")}` });
  };
  var asList = (key2, o) => act(L("Show as a list", "عرضها كقائمة"), `list:${key2}`, o);
  var draftPanel = ({ to, subject, lines, mailed }) => panel({
    title: L("Message", "رسالة"),
    mark: deputyStone(22),
    body: `<div class="who" style="margin-bottom:14px">${face(to[0], to[2], "small")}<span class="t-note"><span class="mute" style="display:block">${L("To", "إلى")}</span>${env.rtl ? line(to[1], "b") : `<b class="b">${typed(to[1])}</b>`}</span></div>
    <div class="sheet" lang="en" dir="ltr" contenteditable="true" tabindex="0" role="textbox" aria-multiline="true" aria-label="${L("The message", "نص الرسالة")}"><p class="b">${subject}</p>${lines.map((l) => Array.isArray(l) ? `<ol>${l.map((x) => `<li>${x}</li>`).join("")}</ol>` : `<p>${l}</p>`).join("")}</div>`,
    foot: `${mailed ? `<div class="acts">${go(L("Mark as sent", "تأكيد الإرسال"), "draft.sent")}${act(L("Open it again", "فتحها مجددًا"), "draft.mail")}${act(L("Copy", "نسخ"), "draft.copy")}</div>` : `<div class="acts">${go(L("Open in your email", "فتحها في بريدك"), "draft.mail")}${act(L("Copy", "نسخ"), "draft.copy")}</div>`}<p class="t-small mute">${mailed ? L("Send it there, then say so here.", "تُرسل من بريدك، ثم يُؤكَّد إرسالها هنا.") : L("Almodeer sends nothing. The message goes from your own email.", "لا يرسل التطبيق شيئًا، وتُرسل الرسالة من بريدك.")}</p>`
  });
  var message = (s2, id, name, kind2 = act, o = {}) => s2.sent?.[id] ? done(L("Marked as sent today", "أُكّد إرسالها اليوم"), `undraft:${id}`, `sent:${id}`) : s2.drafted?.[id] ? `${kind2(L("Read and send", "قراءتها وإرسالها"), `read:${id}`, o)}${act(L("Undo", "تراجع"), `undraft:${id}`, { sm: true })}` : kind2(name, `draft:${id}`, o);
  var drafting = (letters) => {
    const show = (id, a, from) => {
      a.state.reading = id;
      a.open(() => draftPanel({ ...letters[id](a.state), mailed: a.state.mailed?.[id] }), from);
    };
    return {
      draft: (id, a) => {
        a.state.drafted = { ...a.state.drafted, [id]: true };
        a.render();
        a.land(`read:${id}`);
        a.tell(L("The message is drafted. Read it and send it from your own email.", "صيغت الرسالة، بانتظار قراءتها وإرسالها من بريدك."));
      },
      undraft: (id, a) => {
        for (const k of ["drafted", "mailed", "sent"]) a.state[k] = { ...a.state[k], [id]: false };
        a.render();
        a.land(`draft:${id}`);
      },
      read: show,
      "draft.copy": (_, a) => {
        navigator.clipboard?.writeText(bare(document.querySelector(".sheet").innerText)).catch(() => {
        });
        a.tell(L("Copied", "نُسخت الرسالة"));
      },
      "draft.mail": (_, a) => {
        const id = a.state.reading;
        a.state.mailed = { ...a.state.mailed, [id]: true };
        show(id, a);
      },
      "draft.sent": (_, a) => {
        a.state.sent = { ...a.state.sent, [a.state.reading]: true };
        a.state.panel = null;
        a.render();
        a.land(`sent:${a.state.reading}`);
        a.tell(L("Marked as sent today", "أُكّد إرسالها اليوم"));
      }
    };
  };
  var draftsMade = (s2, names) => {
    const id = Object.keys(names).find((k) => s2.drafted?.[k] && !s2.sent?.[k]);
    return id ? [names[id](), L("Drafted just now, to read and send", "صيغت الآن، بانتظار القراءة والإرسال"), `read:${id}`] : void 0;
  };

  // kit/parts/entries.mjs
  var entries = (groups, open2, name = "open") => groups.map(([h, items]) => `<section class="grp"><h2 class="t-note mute" style="margin:20px 0 8px">${h}${items.length > FOLD ? ` <span class="num">${items.length}</span>` : ""}</h2><ul class="entries">${items.map((e, i) => `<li${i >= FOLD ? " hidden" : ""}><button class="entry${e.id === open2 ? " on" : ""}" data-do="${name}:${e.id}" data-key="${name}:${e.id}"${attrs({ "aria-current": e.id === open2 ? "true" : null })}><span class="st">${stones([e.state], { alt: e.stateWords })}</span><span class="grow"><span class="two t-body m5" data-lines="${nameLines() + (env.wide ? 0 : 1)}"><bdi lang="en">${e.name}</bdi></span><span class="t-note mute" style="display:block">${e.note}</span></span></button></li>`).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("");
  var key = (items) => `<p class="t-small mute key">${items.map(([k, w]) => `<span>${stone(k)}${w}</span>`).join("")}</p>`;
  var beside = (list, entry2) => `<div class="beside"><div class="lst">${list}</div><article class="ent">${entry2}</article></div>`;
  var tries = (name, items, chosen, plain2 = []) => `<ul class="tries">${items.map(([id, words2, note2]) => `<li><button class="try" aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span class="mk"></span><span class="grow"><span class="nm" style="display:block">${words2}</span>${note2 ? `<span class="t-note mute" style="display:block">${note2}</span>` : ""}</span></button></li>`).join("")}${plain2.map(([words2, note2, action]) => `<li class="way0"><span class="nm" style="display:block">${words2}</span><span class="t-note mute" style="display:block">${note2}</span><span class="acts">${action}</span></li>`).join("")}</ul>`;

  // kit/parts/rating.mjs
  var LIKELY = [["Rare", "نادر"], ["Unlikely", "مستبعد"], ["Possible", "ممكن"], ["Likely", "مرجّح"], ["Almost certain", "شبه مؤكد"]];
  var IMPACT = [["Negligible", "ضئيل"], ["Minor", "طفيف"], ["Moderate", "متوسط"], ["Major", "كبير"], ["Severe", "جسيم"]];
  var needsAttention = (l, i) => Math.max(l, i) >= 4 && Math.min(l, i) >= 3;
  var spoken = (l, i) => {
    const low = ([en, ar2]) => L(en.toLowerCase(), ar2);
    return `${L(`Likelihood ${low(LIKELY[l - 1])}, impact ${low(IMPACT[i - 1])}`, `الاحتمال ${low(LIKELY[l - 1])}، والأثر ${low(IMPACT[i - 1])}`)}${needsAttention(l, i) ? L(", needs attention", "، بحاجة إلى انتباه") : ""}`;
  };
  var rated = ({ l, i }) => spoken(l, i);
  var C = 44;
  function square(w, { l, i }) {
    const at2 = (n) => (n - 0.5) * C;
    const Y = (n) => 5 * C - (n - 0.5) * C;
    let svg = "";
    const labels = [];
    svg += path(`M${2 * C} 1V${2 * C}H${3 * C}V${3 * C}H${5 * C - 1}`, { line: "var(--control)", w: 1.25, dash: "3 3" });
    svg += path(`M0 0V${5 * C}H${5 * C}`, { line: "var(--planned)", w: 1.5 });
    for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) {
      if (a === l && b === i) svg += stoneAt(needsAttention(l, i) ? "risk" : "open", at2(b), Y(a) + 9, 1.35);
      else svg += dot(at2(b), Y(a), 2.25, { fill: "var(--planned)" });
      labels.push(`<button class="lb" style="inset-inline-start:${(b - 1) * C}px;top:${(5 - a) * C}px;width:${C}px;height:${C}px;border-radius:12px" data-do="rate:${a}.${b}" tabindex="-1" aria-hidden="true"></button>`);
    }
    return frame({ w: 5 * C, h: 5 * C, svg, labels, alt: spoken(l, i) });
  }
  var stepper = (name, words2, value, scale2) => `<div class="step"><span class="t-note mute">${words2}</span><div style="display:flex;align-items:center;gap:4px"><button class="sq ring" data-do="${name}:-1" data-key="${name}-" aria-label="${L(`${words2}: lower`, `${words2}: خفض`)}"${value === 1 ? ' aria-disabled="true"' : ""}>${icon("MinusBold", { size: 16 })}</button><b class="t-name" style="min-width:${env.rtl ? 5.75 : 6.75}rem;text-align:center">${L(...scale2[value - 1])}</b><button class="sq ring" data-do="${name}:1" data-key="${name}+" aria-label="${L(`${words2}: higher`, `${words2}: رفع`)}"${value === 5 ? ' aria-disabled="true"' : ""}>${icon("PlusBold", { size: 16 })}</button></div></div>`;
  var rating = ({ l, i }) => `<div class="rating"><div style="width:${5 * C}px;flex:none"><p class="t-small mute" style="margin-bottom:6px">${L("Likelihood", "الاحتمال")}</p><div data-draw="square"></div><p class="t-small mute" style="text-align:end;margin-top:6px">${L("Impact", "الأثر")}</p></div><div>${stepper("likely", L("Likelihood", "الاحتمال"), l, LIKELY)}${stepper("impact", L("Impact", "الأثر"), i, IMPACT)}<p class="t-note" style="margin-top:10px;max-width:220px">${needsAttention(l, i) ? `<span class="st2">${stone("risk")}<b class="b">${L("Needs attention", "بحاجة إلى انتباه")}</b></span>` : `<span class="st2 mute">${stone("open")}${L("Below the line", "دون الخط")}</span>`}</p></div></div>`;

  // kit/lib/measure.mjs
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
  var widthOf = (words2, { size = 14, weight = 500 } = {}) => font(size, weight, words2).measureText(plain(words2)).width;
  function kaf(root) {
    if (env.rtl) for (const el of root.querySelectorAll(".t-lead>span,h2:not(.t-lead),h3")) el.style.textIndent = /^ك/.test(el.textContent.trim()) ? ".14em" : "";
  }
  function dots2(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walk.nextNode()) if (walk.currentNode.data.includes(" · ") && !walk.currentNode.parentElement.closest(".sep,.sr")) found.push(walk.currentNode);
    for (const n of found) {
      const f2 = document.createDocumentFragment();
      n.data.split(" · ").forEach((part2, i) => {
        if (i) {
          const s2 = document.createElement("span");
          s2.className = "sep";
          s2.textContent = " · ";
          f2.append(s2);
        }
        if (part2) f2.append(part2);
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

  // kit/draw/bars.mjs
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
  var todayTicks = (x, top, base, labels) => todayLine(x, top - 6, top + 2, labels, { a: x < 24 ? "start" : "mid", by: x < 24 ? 1 : 0 }) + vline(x, base - 5, base + 15 * env.scale, { line: "var(--today)", w: 2, cap: "round" });
  var few = (rows2, phone2) => {
    if (rows2.length <= most.rows) return [rows2, 0];
    const n = phone2 ? most.phoneRows : most.rows;
    const kept2 = [...rows2.filter((r) => r.drives), ...rows2.filter((r) => !r.drives)].slice(0, n);
    return [rows2.filter((r) => kept2.includes(r)), rows2.length - n];
  };
  var moreRows = (n, list) => `<button class="act sm" data-do="list:${list}" data-key="list:${list}:more" aria-label="${moreSaid(n)}${L(", show as a list", "، عرضها كقائمة")}">${moreSaid(n)}</button>`;
  var moreSaid = (n) => count(n, [L("more task", ""), L("more tasks", "")], ["مهمة أخرى", "مهمتان أخريان", "مهام أخرى", "مهمة أخرى", "مهمة أخرى"]);
  var waited = (a, b, y) => bar(a, b, y, { kind: "past", tone: "var(--planned)", h: marks.bar.thick });

  // kit/draw/reach.mjs
  var TRACE = { line: "var(--planned)", w: 1.5, dash: "1.5 3" };
  var placeOf = (r, tried) => tried && r.tried ? r.tried : r.now;
  var standing2 = (r, tried) => {
    const [, lands] = placeOf(r, tried);
    const moved = day(lands) - day(r.to);
    return r.from === r.to ? `<span class="${moved > 0 ? "latew" : "mute"} nb">${lateWords(moved, r.other ? day(lands) - day(r.other) : void 0)}</span>` : `<span class="mute nb">${moved > 0 ? L(`${days(moved)} later`, `أبعد ${byDays(moved)}`) : L("not moved", "لم يتغيّر")}</span>`;
  };
  var wasBefore = (r, tried) => tried && r.tried && r.tried[1] !== r.now[1] ? `<span class="mute nb">${L(`was ${date(r.now[1], true)}`, `كان ${date(r.now[1], true)}`)}</span>` : "";
  var sayings = (r, phone2, tried) => {
    const lands = `<b class="b nb">${date(placeOf(r, tried)[1], phone2)}</b>`;
    const left = wasBefore(r, tried);
    return phone2 ? [lands, standing2(r, tried), left].filter(Boolean) : [`<span class="nb">${lands}${left ? `${L(", ", "، ")}${left}` : ""}</span>`, standing2(r, tried)];
  };
  function cascade(w, { rows: all, tried = false, today, from, to, p = 1, t = 1, list = "reach" }) {
    const k = env.scale;
    const phone2 = w / k < forms.cascade[0];
    const [rows2, rest] = few(all, phone2);
    const labels = [];
    const lh = note();
    const nameW = phone2 ? 0 : Math.min(240 * k, w * 0.36);
    const { arrived, show } = wordsAt(t);
    const both = [false, true].map((on) => rows2.map((r) => sayings(r, phone2, on)));
    const says = both[tried && arrived ? 1 : 0];
    const endW = Math.ceil(Math.max(...both.flat(2).map((x) => widthOf(x, { weight: 600 })))) + 4;
    const top = small() + 10;
    const under = phone2 && (w - endW - 12) / k < 130;
    const side2 = under ? w : w - endW - 12;
    const X = scale(day(from), day(to), nameW + (phone2 ? 1 : 14), under ? w - 10 : w - endW - (phone2 ? 12 : 18));
    const most2 = (f2) => Math.max(...both.map(f2));
    const nameLinesOf = (r) => Math.min(nameLines(), linesOf(r.name, (phone2 ? side2 : nameW) - 2, { weight: phone2 ? 500 : 400 }));
    const rowH = (r, i) => under ? nameLinesOf(r) * lh + 28 + most2((b) => linesOf(b[i].join(" "), w, { weight: 600 })) * lh + 18 : phone2 ? Math.max(nameLinesOf(r) * lh + 24, most2((b) => b[i].length) * lh) + 10 : Math.max(50, 2 * 19 * k + 6, nameLinesOf(r) * lh + 20);
    const tops = [];
    const more2 = rest ? 44 : 0;
    const foot = rows2.reduce((a, r, i) => {
      tops.push(a);
      return a + rowH(r, i);
    }, top);
    const base = foot + more2 - (phone2 && !more2 ? 8 : 0);
    const mid = (i) => phone2 ? tops[i] + nameLinesOf(rows2[i]) * lh + 14 : tops[i] + rowH(rows2[i], i) / 2;
    let over = "";
    const now = X.at(day(today));
    const svg = axis(X, day(from), day(to), base, labels, { lines: phone2 ? void 0 : top, edge: X.at(day(to)) + 6 });
    rows2.forEach((r, i) => {
      const y = mid(i);
      const x = (a) => X.at(a);
      const a1 = day(r.from);
      const b1 = day(r.to);
      const [a0, b0] = r.now.map(day);
      const [aE, bE] = placeOf(r, tried).map(day);
      const a2 = a0 + (aE - a0) * p;
      const b2 = b0 + (bE - b0) * p;
      const one = r.from === r.to;
      const moved = Math.round(b2 - b1);
      const left = b0 - b2 > 1;
      if (left) {
        const end = one ? x(b0) : x(b0 + 1);
        over += path(`M${one ? x(b2) + 7 : x(b2 + 1) + 2} ${y}H${end - (one ? 7 : 0)}`, { line: "var(--planned)", w: 1.25 }) + (one ? milestone("was", end, y, 6, `data-left="${i}"`) : vline(end, y - 5, y + 5, { line: "var(--planned)", w: 1.25 }));
      }
      const pair = r.other ? x(day(r.other)) : 0;
      const small2 = r.other ? Math.min(5, (pair - x(a1)) / 2 + 0.2) : 6;
      over += one ? (moved > 2 ? path(`M${(r.other ? pair : x(a1)) + small2 + 2} ${y}H${x(b2) - 9}`, TRACE) : "") + (r.other ? milestone(b2 > day(r.other) ? "was" : "open", pair, y, small2, "data-second") : "") + (moved ? milestone("was", x(a1), y, small2) : "") : path(`M${x(a1)} ${y}H${Math.min(x(b1 + 1), x(a2) - 3)}`, TRACE);
      over += `<g data-row="${i}">${one ? milestone(moved > 0 ? "late" : "forecast", x(b2), y, 7) : bar(x(a2), x(b2 + 1), y, { kind: "forecast", h: 11 })}</g>`;
      const said2 = says[i].map((l) => `<span style="display:block">${l}</span>`).join("");
      const name = `<bdi lang="en" class="t-note two">${r.name}</bdi>`;
      if (under) labels.push(label(0, tops[i], name, { w }), label(0, y + 14, `<span class="t-note" style="display:block">${says[i].join(" ")}</span>`, { w, lands: true }));
      else if (phone2) labels.push(label(0, tops[i], name, { w: side2 }), label(w - endW, tops[i], `<span class="t-note" style="display:block">${said2}</span>`, { w: endW, lands: true }));
      else labels.push(label(0, y, name, { w: nameW, mid: true, tag: `data-row="${i}"` }), label(w - endW, y, `<span class="t-note" style="display:block;line-height:${19 * k}px">${said2}</span>`, { w: endW, mid: true, lands: true }));
    });
    if (rest) labels.push(label(0, foot + more2 / 2, moreRows(rest, list), { w: nameW || w, mid: true }));
    const line2 = phone2 ? todayTicks(now, top - 2, base, labels) : todayLine(now, top - 4, base - 4, labels);
    return frame({ w, h: base + small(), svg: svg + line2, over, labels, show, step: X.per });
  }
  function wait(w, { rows: rows2, due, dueWords, dueFrom, what, today, from, to, saves }) {
    const k = env.scale;
    const phone2 = w / k < forms.wait[0];
    const s2 = small();
    const n = note();
    const labels = [];
    const X = scale(day(from), day(to), 1, w - 4);
    const at2 = (d) => X.at(day(d));
    const px2 = at2(iso(day(due) + 1));
    const now = at2(today);
    const answered = at2((rows2[0].idle ?? rows2[0].wait)[0]);
    const dueW = Math.min(Math.max(widthOf(dueWords, { weight: 600 }), widthOf(dueFrom, { size: 13 })) + 12, w - now - 10);
    const dueLines = linesOf(dueWords, dueW, { weight: 600 }) + linesOf(dueFrom, dueW, { size: 13 });
    const drop = Math.min(px2, w - dueW / 2) - dueW / 2 < now + widthOf(L("Today", "اليوم"), { size: 13, weight: 600 }) + 10 ? n + 4 : 0;
    const post = drop + dueLines * n + 11;
    const top = post + 21;
    const dueAt = Math.max(now + 10 + dueW / 2, Math.min(px2, w - dueW / 2));
    labels.push(label(dueAt, drop, `<span${k >= 1.25 ? ' style="text-align:start"' : ""}><span class="t-note b" style="display:block">${dueWords}</span><span class="t-small mute" style="display:block;line-height:${n}px">${dueFrom}</span></span>`, { w: dueW, a: "mid" }));
    let over = "";
    let y = top;
    const lands = [];
    rows2.forEach((r, i) => {
      const land = at2(iso(day(r.lands) + 1));
      const late = day(r.lands) - day(due);
      const headH = linesOf(r.words, w - 8 - answered, { weight: 600 }) * n * (phone2 && r.chip ? 2 : 1);
      const half0 = saves && i ? widthOf(saves, { size: 13, weight: 600 }) / 2 : 0;
      const meets = half0 && phone2 && r.chip && answered + widthOf(r.chip.replace(/<[^>]+>/g, ""), { size: 13 }) > Math.min((lands[0][0] + land) / 2, w - half0) - half0 - 8;
      const bar0 = y + headH + 15 + (meets ? s2 * 0.8 : 0);
      const under = bar0 + 11;
      labels.push(label(answered, y, `<span class="t-note" style="display:flex;flex-wrap:wrap;gap:0 12px;align-items:center"><b class="b">${r.words}</b> ${r.chip ?? ""}</span>`, { w: phone2 ? (i && k < 1.6 ? land - 30 * k : w) - answered : land - answered - 28 }));
      const starts = at2(r.work[0]);
      const texts = [];
      if (r.idle) {
        over += path(`M${at2(r.idle[0])} ${bar0}H${starts - 5}`, { line: "var(--planned)", w: 1.5, dash: "1.5 4", cap: "round" });
        texts.push([at2(r.idle[0]), starts - at2(r.idle[0]) - 8, r.idle[2], "start"]);
      }
      if (r.wait) {
        over += waited(at2(r.wait[0]), at2(r.wait[1]) - 3, bar0);
        texts.push([(at2(r.wait[0]) + at2(r.wait[1])) / 2, at2(r.wait[1]) - at2(r.wait[0]) - 8, r.wait[2], "mid"]);
      }
      const answer = at2((r.idle ?? r.wait)[0]);
      over += vline(answer, bar0 - 11, bar0 + 11, { line: "var(--ink)", w: 2, cap: "round" });
      over += bar(starts, px2, bar0, { kind: "forecast", h: 12 }) + bar(px2 + 1, land, bar0, { kind: "forecast", tone: "var(--late)", h: 12 }) + milestone("late", land, bar0, 7, `data-days="${late}" data-of="due"`);
      const work2 = [(starts + land) / 2, widthOf(r.work[2], { size: 13 }) + 8, r.work[2], "mid"];
      texts.push(work2);
      const landW = Math.max(widthOf(date(r.lands), { weight: 600 }), widthOf(L(`${days(late)} late`, `متأخرة ${daysOf(late)}`))) + 8;
      const lx = Math.min(land, w - landW / 2);
      const meet = lx - landW / 2 < work2[0] + work2[1] / 2 + 10;
      const ly = under + (meet ? s2 : 0);
      texts.forEach(([x, tw, words2, a]) => labels.push(label(x, under, `<span class="t-small mute bal" style="display:block">${words2}</span>`, { w: tw, a })));
      labels.push(label(lx, ly, `<span class="t-note" style="display:block">${heard(`${what}${L(", ", "، ")}`)}<b class="b nb">${date(r.lands)}</b><span class="latew nb" style="display:block">${L(`${days(late)} late`, `متأخرة ${daysOf(late)}`)}</span></span>`, { w: landW, a: "mid" }));
      lands.push([land, bar0]);
      const below = Math.max(ly - under + 2 * n, ...texts.map(([, tw, words2]) => linesOf(words2, tw, { size: 13 }) * s2));
      y = under + below + (phone2 ? 20 : 18);
    });
    if (saves) {
      const [[a], [b, yb]] = [lands[0], lands.at(-1)];
      const by = yb - 24;
      const mid = (a + b) / 2;
      const half = widthOf(saves, { size: 13, weight: 600 }) / 2;
      over += path(`M${a} ${by + 6}V${by}H${b}V${by + 6}`, { line: "var(--ink)", w: 1.25 });
      labels.push(label(Math.min(mid, w - half), by - s2 - 6, `<b class="b t-small nb">${saves}</b>`, { w: half * 2 + 8, a: "mid" }));
    }
    const base = y - 6;
    const svg = axis(X, day(from), day(to), base, labels) + todayLine(now, n + 4, base - 4, labels, { at: 0, a: "start" });
    const clear = answered + Math.min(widthOf(rows2[0].words, { weight: 600 }), w) < px2 - 6;
    over = rows2.map((_, i) => vline(px2, i || !clear ? lands[i][1] - 16 : post + 6, lands[i][1] + 10, { line: "var(--ink)", w: 2, cap: "round" })).join("") + (clear ? "" : vline(px2, post + 6, top - 3, { line: "var(--ink)", w: 2, cap: "round" })) + milestone("open", px2, post, 5.5, 'data-post="due"') + over;
    return frame({ w, h: base + s2, svg, over, labels, step: X.per });
  }
  var rulerPitch = () => 12 * Math.max(1, env.scale * 0.8);
  var rulerRest = (w, today) => day(today) + Math.floor((w / 2 - 2) / rulerPitch());
  function ruler(w, { value, centre, today, notes = [] }) {
    const k = env.scale;
    const pitch = rulerPitch();
    const s2 = small();
    const y = s2 + 8 + 34;
    const mid = w / 2;
    const c = centre ? day(centre) : rulerRest(w, today);
    const labels = [];
    let svg = "";
    const n = Math.ceil(mid / pitch) + 1;
    const first = Math.max(day(today), Math.ceil(c - mid / pitch));
    const firstX = mid + (first - c) * pitch;
    let next = Infinity;
    for (let i = -n; i <= n; i++) {
      const d = c + i;
      const x = mid + i * pitch;
      if (x < 1 || x > w - 1 || d < day(today)) continue;
      const isToday = d === day(today);
      const at2 = iso(d);
      const note2 = notes.find((m) => m.date === at2);
      svg += isToday ? vline(x, y - 34, y, { line: "var(--today)", w: 2.5, cap: "round" }) : ticks(d, 1, x - 1, y, { kind: note2 ? "past" : "plan", off: true, tone: "var(--ink)" });
      if (at2.endsWith("-01")) {
        const name = date(at2, true).split(" ")[1];
        const nw = widthOf(name, { size: 13 }) + 8;
        next = Math.min(next, x);
        if (x + nw <= w) labels.push(label(x, y + 9 + s2, `<span class="t-small mute nb">${name}</span>`, { w: nw }));
      }
      if (!isToday && new Date(d * 864e5).getUTCDay() === 0 && x < w - 9 * k && x > 11 * k) labels.push(label(x, y + 7, `<span class="t-small mute num">${Number(at2.slice(8))}</span>`, { w: 22 * k, a: "mid" }));
      if (note2) {
        const nw = widthOf(`${date(at2, true)} ${note2.words}`, { size: 13, weight: 600 }) + 10;
        labels.push(label(Math.max(0, Math.min(x, w - nw)), 0, `<span class="t-small nb"><b class="b">${date(at2, true)}</b> <span class="mute">${note2.words}</span></span>`, { w: Math.min(nw, w) }));
      }
      if (isToday) labels.push(label(x, 0, `<span class="t-small todayw b">${L("Today", "اليوم")}</span>`, { w: 60 * k, a: "start" }));
    }
    if (next - firstX > 60 * k) labels.push(label(Math.max(0, firstX), y + 9 + s2, `<span class="t-small mute nb">${date(iso(first), true).split(" ")[1]}</span>`, { w: 60 * k }));
    if (value) svg += vline(mid, y - 34, y + 2, { line: "var(--ink)", w: 4, cap: "round" });
    return frame({ w, h: y + 9 + 2 * s2, svg, labels });
  }
  function apart(w, { rows: rows2 }) {
    const k = env.scale;
    const s2 = small();
    const n = note();
    const labels = [];
    let over = "";
    const first = Math.min(...rows2.map((r) => day(r.from)));
    const last = Math.max(...rows2.flatMap((r) => r.lands.map(([d]) => day(d))));
    const pitch = Math.min(24, (w - 16) / (last - first));
    const at2 = (d) => 7 + (day(d) - first) * pitch;
    let y = 0;
    const lateBy = (d) => `<span class="latew nb">${lateWords(d)}</span>`;
    const plain2 = (h) => h.replace(/<[^>]+>/g, "");
    rows2.forEach((r, i) => {
      const two = r.lands[1];
      const [d1, w1] = r.lands[0];
      const n1 = day(d1) - day(r.from);
      const x0 = at2(r.from);
      const x1 = at2(d1);
      const what = r.what ? heard(`${r.what}${L(", ", "، ")}`) : "";
      const own = (d) => `<b class="b nb${r.live ? " latew" : ""}">${date(d)}</b>`;
      const tag = (d) => `data-days="${day(d) - day(r.from)}" data-of="${i}"`;
      const fromW = Math.max(widthOf(date(r.from), { weight: 600 }), widthOf(plain2(r.words), { size: 13 })) + 14;
      const farW = w - fromW - 10;
      const far = two && [`${own(two[0])} ${lateBy(day(two[0]) - day(r.from))}`, `${r.later}${L(", ", "، ")}${two[1]}`];
      const over1 = two ? Math.max(n + s2, linesOf(far[0], farW, { weight: 600 }) * n + linesOf(far[1], farW, { size: 13 }) * s2) : n;
      const b = y + over1 + 35;
      const lower = b + 13;
      const run2 = (a, d, count2) => path(`M${a} ${b}H${at2(d)}`, { line: "var(--late)", w: 1.5, dash: "4 3" }) + ticks(day(d), count2, a + pitch / 2, b - 12, { pitch, tone: "var(--late)", kind: "day" });
      over += run2(x0, d1, n1) + (two ? run2(x1, two[0], day(two[0]) - day(d1)) : "") + milestone("open", x0, b, 6, `data-post="${i}"`) + milestone("late", x1, b, 7, tag(d1)) + (two ? milestone("late", at2(two[0]), b, 7, tag(two[0])) : "");
      if (two) {
        const under = [`${own(d1)} ${lateBy(n1)}`, w1];
        const underW = Math.min(x1 + 7, Math.max(widthOf(under[0], { weight: 600 }), widthOf(w1, { size: 13 })) + 8);
        labels.push(label(x0 - 7, y, `<span class="t-note" style="display:block">${what}<b class="b nb">${date(r.from)}</b><span class="t-small mute" style="display:block">${r.words}</span></span>`, { w: fromW }), label(at2(two[0]) + 7, y, `<span class="t-note" style="display:block">${far[0]}<span class="t-small mute" style="display:block">${far[1]}</span></span>`, { w: Math.min(farW, at2(two[0]) + 7), a: "end" }), label(x1 + 7, lower, `<span class="t-note" style="display:block">${under[0]}<span class="t-small mute" style="display:block">${w1}</span></span>`, { w: underW, a: "end" }));
        y = lower + linesOf(under[0], underW, { weight: 600 }) * n + linesOf(w1, underW, { size: 13 }) * s2;
      } else {
        const end = i === rows2.length - 1;
        labels.push(label(x0 - 7, y, `<span class="t-note nb">${what}<b class="b">${date(r.from)}</b> ${r.words}</span>`, { w: Math.min(260 * k, w - x0 + 7) }), label(x0 - 7, lower, `<span class="t-note b">${lateBy(n1)}</span>`, { w: 120 * k }));
        if (end) labels.push(label(x1 + 7, lower, `<span class="t-note" style="display:block">${own(d1)}</span>`, { w: 100 * k, a: "end" }), label(x1 + 7, lower + n, `<span class="t-small mute nb" style="display:block">${w1}</span>`, { w: 170 * k, a: "end" }));
        y = lower + n + (end ? s2 : 18);
      }
    });
    return frame({ w, h: y, svg: "", over, labels, step: pitch });
  }

  // kit/draw/slip.mjs
  var W = marks.line;
  var PLAN = { line: "var(--ink)", w: W.plan, cap: "round", dash: "0.1 6" };
  var dueOf = (m, brief = true) => m.open ? L(`${date(m.due).split(" ")[0]} or ${date(m.open, brief)}`, `${date(m.due).split(" ")[0]} أو ${date(m.open, brief)}`) : date(m.due, brief);

  // pages/src/rehearsal.mjs
  var mile = (key2) => {
    const i = MILESTONES.findIndex((m2) => m2.key === key2);
    const m = MILESTONES[i];
    const early = SCENARIOS[1].dates[i - 1][0];
    return { name: m.name, from: m.due, to: m.due, now: [m.plan, m.plan], tried: early === m.plan ? null : [early, early], other: m.open, drives: true };
  };
  var work = (name, tried = null) => {
    const [n, a, b, c, d] = WORK.find((r) => r[0] === name);
    return { name: n, from: a, to: b, now: [c, d], tried, drives: true };
  };
  var REACH = [
    work("Client review of the design"),
    mile("design"),
    work("Build appointment booking", ["2027-03-10", "2027-04-20"]),
    work("Build test results and prescription renewals", ["2027-03-24", "2027-05-04"]),
    mile("release"),
    mile("live")
  ];
  var rows = () => REACH.filter((r) => !phone() || r.from === r.to);
  var WAYS = () => [
    { id: "design", title: L("Design acceptance slips and takes the build with it", "يتأخر قبول التصميم فيتأخر معه البناء"), when: L(`Now. The design was due on 7 March ${src("M2")}`, `الآن، فقد كان موعد التصميم 7 مارس ${src("M2")}`), short: L("Now. The design was due on 7 March.", "الآن، فقد كان موعد التصميم 7 مارس.") },
    { id: "hosting", title: L("Hosting approval takes weeks, not days", "تستغرق الموافقة على الاستضافة أسابيع لا أيامًا"), when: L(`In 5 days. A written approval ${src("B.4")} is needed by 15 March ${src("D1")}`, `بعد 5 أيام. الموافقة الكتابية ${src("B.4")} مطلوبة بحلول 15 مارس ${src("D1")}`), short: L("In 5 days. The approval is needed by 15 March.", "بعد 5 أيام، فالموافقة مطلوبة بحلول 15 مارس.") },
    { id: "dates", title: L("Testing starts on the wrong one of its two dates", "يبدأ الاختبار في الموعد الخطأ من موعديه"), when: L(`15 or 22 June. ${percent(30)} of the fee rests on this release ${src("8.2")}`, `15 أو 22 يونيو. يُطلق قبول هذا الإصدار ${percent(30)} من الأتعاب ${src("8.2")}`), short: L("15 or 22 June. The contract holds both.", "15 أو 22 يونيو، والموعدان كلاهما في العقد.") },
    { id: "holidays", title: L("Public holidays shorten the build without anyone noticing", "تقصّر العطل الرسمية مدة البناء دون أن ينتبه أحد"), when: L(`No date. The contract leaves public holidays out of its working days ${src("1.3")} and the Schedule holds none.`, `بلا موعد. لا يحسب العقد العطل الرسمية من أيام العمل ${src("1.3")} ولا يتضمن الجدول الزمني أي عطلة.`), short: L("No date. The Schedule holds no holidays.", "بلا موعد، فالجدول الزمني لا يتضمن أي عطلة.") }
  ];
  var BACK = () => {
    const [plan, pace] = SCENARIOS[1].dates.at(-1);
    return L(`Go-live: ${date(plan)} if the rest goes to plan, ${lateOn(date(pace))} at the pace so far`, `التشغيل: ${date(plan)} إذا سار باقي العمل وفق الخطة، و${lateOn(date(pace))} بالوتيرة الحالية`);
  };
  var CHANGES = () => [["build", L("Start the build work that does not wait on the review", "البدء بأعمال البناء التي لا تنتظر المراجعة"), BACK()]];
  var REVIEW_NOTE = () => L("Message to Salma", "رسالة إلى العميل");
  var OMAR_NOTE = () => L("Note to Omar", "مذكرة إلى الراعي");
  var OTHER = (s2) => [
    [L("Agree the review dates in writing now", "الاتفاق على مواعيد المراجعة كتابيًا الآن"), L(`Moves no date. It protects the 10 working days ${src("7.1")}`, `لا يغيّر أي موعد، لكنه يحمي مهلة 10 أيام العمل ${src("7.1")}`), message(s2, "review", REVIEW_NOTE(), act, { sm: true })],
    [L("Raise the milestone with the sponsor now", "إبلاغ الراعي بتأخر المَعلَم الآن"), L("Moves no date", "لا يغيّر أي موعد"), message(s2, "sponsor", OMAR_NOTE(), act, { sm: true })]
  ];
  var ANSWERS = () => [
    ["risk", L("Make it a risk", "تحويله إلى خطر"), L("Adds it to Risks and issues", "يُضاف إلى المخاطر والمشكلات"), L("Now a risk, in Risks and issues", "أصبح خطرًا في المخاطر والمشكلات")],
    ["try", L("Open in What if…", "فتحه في «ماذا لو…»"), L("Nothing in the plan changes", "لا يتغيّر شيء في الخطة"), L("Being tried, in What if…", "قيد التجربة في «ماذا لو…»")],
    ["covered", L("We have this covered", "لدينا ما يعالجه"), L("Then asks what covers it", "يليه سؤال عمّا يعالجه"), L("Covered", "لدينا ما يعالجه")],
    ["no", L("Not likely here", "غير مرجّح هنا"), L("Then asks why", "يليه سؤال عن السبب"), L("Set aside", "استُبعد")]
  ];
  var answerOf = (s2, id) => ANSWERS().find(([k]) => k === s2.said[id])[3];
  var ASKS = () => ({ covered: L("What covers it", "ما يعالجه"), no: L("Why", "السبب") });
  var reason = (s2, id) => {
    const ask = ASKS()[s2.said[id]];
    if (!ask) return "";
    const kept2 = s2.why[id];
    return kept2 ? `<p class="t-body" style="margin-top:8px"><span class="mute">${ask}:</span> <bdi>${esc(kept2)}</bdi></p>` : `<form class="why" data-form="why:${id}">${field(ask, `<input name="why" autocomplete="off" data-key="why:${id}">`, { help: L("Kept with the rehearsal, with who answered and when.", "يُحفظ مع التمرين، مع اسم من أجاب ووقت الإجابة.") })}<button class="btn line2" type="submit">${L("Save", "حفظ")}</button></form>`;
  };
  var cascadeWords = (s2) => `<div class="acts" style="margin-top:${phone() ? 6 : 14}px;justify-content:space-between"><p class="t-note mute">${phone() ? s2.tried === "build" ? L("Build work between: starts today", "أعمال البناء بينها: تبدأ اليوم") : L("Build work between: 35 days later", "أعمال البناء بينها: أبعد بـ35 يومًا") : L("Work is measured against the Schedule, milestones against the contract.", "يُقاس العمل بالجدول الزمني، والمعالم بالعقد.")}</p>${asList("reach", { sm: phone() })}</div>`;
  var proof = (id, s2) => ({
    design: () => `<div class="reach"><div><h3 class="t-body b" style="margin-bottom:6px">${L("What it moves, if the rest goes to plan", "ما يتأخر، إذا سار باقي العمل وفق الخطة")}</h3><div data-draw="reach"></div>${cascadeWords(s2)}</div><div><h3 class="t-body b">${L("What could change it", "ما قد يغيّره")}</h3>${tries("try", CHANGES(), s2.tried, OTHER(s2))}</div></div>`,
    hosting: () => `<div data-draw="hosting"></div><p class="${phone() ? "t-note" : "t-body"}" style="margin-top:${phone() ? 14 : 18}px"><b class="m5">${L("Go-live doesn’t move.", "لا يتغيّر موعد التشغيل.")}</b> <span class="mute">${L("The environment still lands weeks before it.", "فالبيئة تجهز قبله بأسابيع في الحالتين.")}</span></p>`,
    dates: () => `<div data-draw="dates" class="apt"></div>`,
    holidays: () => `<div data-draw="holidays" class="apt"></div>`
  })[id]();
  var heading = (w, s2, isOpen) => `<button class="wayt" data-do="way:${w.id}" data-key="way:${w.id}" aria-expanded="${isOpen}"><span class="st">${stone(s2.said[w.id] ? "done" : "open", isOpen && !phone() ? 1.25 : 1)}</span>${isOpen ? `<h2 class="t-title grow">${w.title}</h2>` : `<span class="grow"><span class="t-name" style="display:block">${w.title}</span><span class="t-note mute bal" style="display:block">${s2.said[w.id] ? answerOf(s2, w.id) : w.short}</span></span>`}${icon("CaretDownBold", { size: 16, cls: `car${isOpen ? " up" : ""}` })}</button>`;
  function open(w, s2) {
    return `<article class="way on">${heading(w, s2, true)}<div class="wayb"><p class="${phone() ? "t-note" : "t-body"} mute" style="margin-bottom:${phone() ? 10 : 26}px">${w.when}</p>${proof(w.id, s2)}
    <div style="margin-top:${phone() ? 24 : 30}px">${s2.said[w.id] ? `<div class="acts">${done(answerOf(s2, w.id), `unsay:${w.id}`, ANSWERS().map(([k]) => `say.${w.id}:${k}`).join(" "))}</div>${reason(s2, w.id)}` : `<h3 class="t-body b" style="margin-bottom:10px">${L("Your answer", "إجابتك")}</h3>${answers(`say.${w.id}`, ANSWERS(), void 0, { label: L("Your answer", "إجابتك"), stack: true })}`}</div></div></article>`;
  }
  var HAND = () => L("Sample ways written by hand until Deputy is connected.", "أمثلة كُتبت يدويًا إلى أن يُربط النائب.");
  var closed = (w, s2) => `<article class="way">${heading(w, s2, false)}</article>`;
  function render(s2) {
    if (s2.first) return firstDay();
    const all = WAYS();
    const left = all.filter((w) => !s2.said[w.id]).length;
    const name = L("Rehearsal room", "غرفة التمرين");
    const still = left === all.length ? L("None answered yet", "بلا إجابات بعد") : left ? count(left, ["to answer", "to answer"], ["طريقة واحدة بلا إجابة", "طريقتان بلا إجابة", "طرق بلا إجابة", "طريقة بلا إجابة"]) : L("All answered", "أُجيب عنها كلها");
    const strip = left < all.length ? stones(all.map((w) => s2.said[w.id] ? "done" : "open")) : "";
    return `<section class="wrap"><div class="in">${phone() ? pageName(name) : `<header class="mast"><span class="t-body b">${name}</span><span class="end"><span class="mcount"><span class="t-body m5">${still}</span>${strip}</span></span></header>`}
    ${lead(left ? say("rehearsal", "ways", { n: all.length }) : say("rehearsal", "answered"))}
    ${phone() ? strip ? `<p class="named t-note" style="margin-top:4px"><span class="m5">${still}</span>${strip}</p>` : "" : `<p class="t-note mute" style="margin-top:8px">${HAND()}</p>`}
    <div style="margin-top:${phone() ? 14 : 24}px">${all.map((w) => w.id === s2.open ? open(w, s2) : closed(w, s2)).join("")}</div>
    ${phone() ? `<p class="t-note mute bal" style="margin-top:20px">${HAND()}</p>` : ""}<div class="acts" style="margin-top:${phone() ? 4 : 20}px">${act(L("How they are chosen", "كيف تُختار الطرق"), "#", { sm: true })}${act(L("Rehearse again", "إعادة التمرين"), "#", { sm: true })}${act(L("Earlier rehearsals", "التمارين السابقة"), "#", { sm: true })}</div></div></section>`;
  }
  var READS = () => [["done", L("The contract", "العقد"), L("Read. 33 facts to check", "قُرئ. 33 معلومة بانتظار المراجعة")], ["open", L("The Schedule", "الجدول الزمني"), L("None yet", "لا جدول بعد")], ["open", L("Risks and issues", "المخاطر والمشكلات"), L("Nothing recorded yet", "لا شيء مسجّل بعد")]];
  function firstDay() {
    return `<section class="wrap"><div class="in">${phone() ? pageName(L("Rehearsal room", "غرفة التمرين")) : `<header class="mast"><span class="t-body b">${L("Rehearsal room", "غرفة التمرين")}</span></header>`}
    ${lead(say("rehearsal", "none"))}<p class="t-body mute" style="margin-top:8px;max-width:640px">${L("A rehearsal asks how the project could still fail. Without a Schedule it finds fewer signs, so rehearse again once there is one.", "التمرين يسأل كيف قد يتعثّر المشروع. ومن دون جدول زمني يجد مؤشرات أقل، فيُعاد بعد إعداده.")}</p>
    <div class="acts" style="margin-top:${phone() ? 24 : 28}px">${go(L("Rehearse the project", "بدء التمرين"), "none", { wide: phone() })}${act(L("How they are chosen", "كيف تُختار الطرق"), "#", { sm: phone() })}</div></div></section>
  <section class="wrap band" style="margin-top:${phone() ? 40 : 56}px"><div class="in">${head(L("What it reads", "ما يقرؤه التمرين"))}<ul class="rows" style="margin-top:8px;max-width:640px">${READS().map(([st, w, n]) => `<li><div class="row"><span class="mk18">${stone(st)}</span><span class="grow nm">${w}</span><span class="t-note mute">${n}</span></div></li>`).join("")}</ul></div></section>`;
  }
  var hostingWait = (w) => {
    const near = phone();
    return wait(w, { today: TODAY, due: BESIDE.due, what: BESIDE.name, dueWords: L("Production environment, due 13 May", "بيئة الإنتاج، الموعد 13 مايو"), dueFrom: L(`15 May in ${src("B.5")}`, `15 مايو في ${src("B.5")}`), from: TODAY, to: "2027-06-24", saves: L("14 days later", "أبعد بـ14 يومًا"), rows: [
      { words: L("Approved by 15 March", "إذا صدرت في موعدها"), idle: ["2027-03-15", "2027-04-19", near ? L("waits for the integration", "بانتظار التكامل") : L("starts ten working days into the integration", "تبدأ بعد عشرة أيام عمل من بدء التكامل")], work: ["2027-04-19", "2027-05-30", L("30 working days", "30 يوم عمل")], lands: "2027-05-30" },
      { words: L("Takes seven weeks again", "إذا استغرقت سبعة أسابيع مجددًا"), chip: src("lesson"), wait: ["2027-03-15", "2027-05-03", L("Seven weeks", "سبعة أسابيع")], work: ["2027-05-03", "2027-06-13", L("30 working days", "30 يوم عمل")], lands: "2027-06-13" }
    ] });
  };
  var reached = (r) => REACH.find((x) => x.name === r[0]) ?? (r[0] === BESIDE.name ? { name: r[0], from: BESIDE.due, to: BESIDE.due, now: [r[3], r[4]], tried: null } : MILESTONES.some((m) => m.name === r[0]) ? mile(MILESTONES.find((m) => m.name === r[0]).key) : work(r[0], EARLY[r[0]] ? [r[3], EARLY[r[0]]] : null));
  var ALONE = HELD.document.map(([name]) => name);
  var listRow = (on) => (r) => {
    const at2 = reached(r);
    const due = at2.from === at2.to ? L(`Due ${dueOf({ due: at2.to, open: at2.other }, false)}`, `الموعد ${dueOf({ due: at2.to, open: at2.other }, false)}`) : "";
    return { name: typed(r[0]), plain: r[0], note: `${people(r[5])}${due ? `<br>${due}` : ""}`, end: `${shortDate((on && at2.tried ? at2.tried : at2.now)[1])}${standing2(at2, on)}${wasBefore(at2, on)}` };
  };
  var page = {
    title: ["Rehearsal room", "غرفة التمرين"],
    state: (o) => ({ open: WAYS().some((w) => w.id === o.state) ? o.state : "design", said: o.state === "answered" ? { design: "risk", hosting: "risk", dates: "covered", holidays: "no" } : {}, tried: ["tried", "triedlist"].includes(o.state) ? "build" : null, why: {}, ...o.state === "reason" ? { open: "dates", said: { dates: "covered" } } : {}, p: 1, t: 1, first: o.state === "new", want: o.state }),
    frame: (s2) => ({ space: "plan", sub: "rehearsal", ...s2.first ? { count: 1, early: true, drafts: 0, today: FIRST.today } : { count: 4 }, back: ["plan", L("Plan", "الخطة")] }),
    render,
    draw: {
      reach: (w, s2) => cascade(w, { rows: rows(), tried: s2.tried === "build", today: TODAY, from: "2027-02-01", to: "2027-10-04", p: s2.p, t: s2.t }),
      hosting: hostingWait,
      dates: (w) => apart(w, { rows: [["2027-06-15", "4.3"], ["2027-06-22", "B.2"]].map(([from, by]) => ({ what: "Release for user acceptance testing", from, words: src(by), live: false, lands: [["2027-07-11", L("if the rest goes to plan", "إن سار الباقي حسب الخطة")]] })) }),
      holidays: (w) => apart(w, { rows: [{ live: true, what: L("Go-live", "التشغيل"), later: L("7 days later", "أبعد بـ7 أيام"), from: GOLIVE.due, words: `<span class="mute">${L("in the contract", "في العقد")}</span>`, lands: [["2027-09-26", L("if the rest goes to plan", "إن سار الباقي حسب الخطة")], ["2027-10-03", L("with 16 to 20 May off", "مع عطلة 16 إلى 20 مايو")]] }] })
    },
    lists: {
      reach: (s2) => ({ title: L("What the slip moves", "ما يتأخر مع القبول"), note: L("Where each lands if the rest goes to plan. A task is measured against the Schedule, a milestone against the contract.", "موعد كل منها إذا سار باقي العمل وفق الخطة. تُقاس المهمة بالجدول الزمني، والمَعلَم بالعقد."), groups: [["", WORK.slice(2).filter((r) => !ALONE.includes(r[0])).map(listRow(s2.tried === "build"))], [L("Wait on the document alone", "التزامان ينتظران الوثيقة وحدها"), WORK.filter((r) => ALONE.includes(r[0])).map(listRow(false))]] })
    },
    mine: (s2) => draftsMade(s2, { review: REVIEW_NOTE, sponsor: OMAR_NOTE }),
    opens: (s2) => ["list", "triedlist"].includes(s2.want) ? () => listPanel(page.lists.reach(s2)) : null,
    on: {
      ...drafting({ review: LETTERS.review, sponsor: LETTERS.sponsor }),
      way: (id, a) => {
        a.state.open = a.state.open === id ? null : id;
        a.render();
      },
      try: (id, a) => {
        const on = a.state.tried !== id;
        a.state.tried = on ? id : null;
        a.state.p = on ? 0 : 1;
        a.state.t = on ? 0 : 1;
        a.render();
        const n = rows().filter((r) => between(r.to, r.now[1]) > 0).length;
        a.tell(on ? CHANGES().find(([k]) => k === id).slice(1).join(". ").replace(/<[^>]+>/g, "") : L(`Not tried. ${n} still land after their dates.`, `أُلغيت التجربة. ${n} ما زالت بعد مواعيدها.`));
        const run2 = a.state.run = (a.state.run ?? 0) + 1;
        if (on) a.move(480, (p, t) => {
          if (run2 !== a.state.run) return;
          a.state.p = p;
          a.state.t = t;
          a.drawAll(["reach"]);
        });
      },
      none: () => {
      },
      unsay: (id, a) => {
        const was = a.state.said[id];
        delete a.state.said[id];
        delete a.state.why[id];
        a.state.open = id;
        a.render();
        a.land(`say.${id}:${was}`);
        a.tell(L("Undone", "تُراجع عنه"));
      },
      why: (id, a) => {
        a.state.why[id] = document.querySelector(`[data-key="why:${id}"]`)?.value.trim();
        a.render();
        a.land(`say.${id}:${a.state.said[id]}`);
        a.tell(L("Saved", "حُفظ"));
      },
      ...Object.fromEntries(["design", "hosting", "dates", "holidays"].map((id) => [`say.${id}`, (v, a) => {
        a.state.said[id] = v;
        a.render();
        const left = WAYS().filter((w) => !a.state.said[w.id]).length;
        a.tell(`${answerOf(a.state, id)}. ${left ? L(`${left} to answer`, count(left, [], ["طريقة واحدة بلا إجابة", "طريقتان بلا إجابة", "طرق بلا إجابة", "طريقة بلا إجابة"])) : say("rehearsal", "answered").join(" ")}`);
      }]))
    }
  };

  // pages/src/risks.mjs
  var noOwner = () => L("No owner", "بلا مسؤول");
  var past = () => L("Past its date", "تجاوز موعده");
  var flagged = (why) => L(`Needs attention: ${why[0]}`, `بحاجة إلى انتباه: ${why[1]}`);
  var GROUPS = () => [
    [L("Past the date to check", "تجاوزت موعد التحقق"), [
      { id: "A1", name: "The client names its sponsor and single point of contact on time.", note: `${noOwner()} · ${L("to check by 10 January", "للتحقق بحلول 10 يناير")}`, state: "late", stateWords: past() },
      { id: "A2", name: "Test environments of the hospital information system are available when integration starts.", note: `${noOwner()} · ${L("to check by 1 March", "للتحقق بحلول 1 مارس")}`, state: "late", stateWords: past() }
    ]],
    [L("In the next month", "خلال شهر"), [
      { id: "R1", name: "The production environment is late because hosting is not approved.", note: L("Approval needed by 15 March", "الموافقة مطلوبة بحلول 15 مارس"), state: "risk", stateWords: flagged(["possible, major", "ممكن، وأثره كبير"]) },
      { id: "D1", name: "The client’s written approval of the hosting company.", note: `${noOwner()} · ${L("needed by 15 March", "مطلوبة بحلول 15 مارس")}`, state: "risk", stateWords: flagged(["no owner", "بلا مسؤول"]) }
    ]],
    [L("Later", "لاحقًا"), [{ id: "A3", name: "The client supplies anonymised test data before testing starts.", note: `${noOwner()} · ${L("to check by 7 June", "للتحقق بحلول 7 يونيو")}`, state: "risk", stateWords: flagged(["no owner", "بلا مسؤول"]) }]],
    [L("No date", "بلا موعد"), [{ id: "R2", name: "Integration slips while test environments are unavailable.", note: L("No review date", "بلا موعد مراجعة"), state: "open", stateWords: L("Open", "مفتوح") }]]
  ];
  var KIND = { all: /./, risks: /^R/, relied: /^[AD]/ };
  var shown = (s2) => GROUPS().map(([h, items]) => [h, items.filter((e) => KIND[s2.show].test(e.id))]).filter(([, items]) => items.length);
  var TITLE = "The production environment is late because hosting is not approved.";
  var RESPONSE = "Ask for the written approval now and agree a date for it with the client.";
  var SIGN = "No approval a month before the environment is due.";
  var part = (h, body) => `<section class="part"><h2 class="t-name" style="margin-bottom:12px">${h}</h2>${body}</section>`;
  var said = (en) => env.rtl ? line(en) : typed(en);
  var step = (by, words2, off) => `<button class="sq ring" data-do="day:${by}" data-key="day:${by}" aria-label="${words2}"${off ? ' aria-disabled="true"' : ""}>${icon(by < 0 ? "CaretLeftBold" : "CaretRightBold", { size: 16, flip: true })}</button>`;
  function reviewDate(s2) {
    const v = s2.review;
    return `<div class="given"><div class="grow"><span class="t-title nb"${v ? "" : ' style="color:var(--mute)"'}>${v ? date(v) : L("No date yet", "بلا موعد")}</span>${v ? ` <span class="t-note mute nb">${L(`in ${days(between(TODAY, v))}`, `بعد ${daysOf(between(TODAY, v))}`)}</span>` : ""}</div>${step(-1, L("A day back", "يوم إلى الوراء"), !v || between(TODAY, v) <= 1)}${step(1, L("A day on", "يوم إلى الأمام"))}</div>
    <div data-draw="ruler" class="ruler" tabindex="0" role="slider" aria-label="${L("Review date", "موعد المراجعة")}" aria-valuemin="1" aria-valuemax="${FURTHEST}" aria-valuenow="${v ? between(TODAY, v) : 1}" aria-valuetext="${v ? date(v) : L("No date yet", "بلا موعد")}" data-key="ruler" style="margin-top:10px"></div>
    <div class="acts">${v ? act(L("Clear", "مسح"), "review:none", { sm: true }) : ""}${act(L("Type a date", "كتابة موعد"), "#", { sm: true })}</div>`;
  }
  var FURTHEST = 365;
  var within = (n) => Math.min(day(TODAY) + FURTHEST, Math.max(day(TODAY) + 1, n));
  var NOW = () => ({ still: L("Still likely, said today", "ما زال مرجّحًا، سُجّل اليوم"), happened: L("Happened. It is now an issue", "وقع، وأصبح مشكلة"), closed: L("Closed today", "أُغلق اليوم") });
  var given = (s2) => s2.review ? `${date(s2.review)}, ${L(`in ${days(between(TODAY, s2.review))}`, `بعد ${daysOf(between(TODAY, s2.review))}`)}` : L("No date yet", "بلا موعد");
  var kind = () => L("Risk, raised today", "خطر مُسجّل اليوم");
  var more = () => `<button class="sq" aria-label="${L("More", "المزيد")}" style="margin-inline-end:-10px">${icon("DotsThreeBold", { size: 22 })}</button>`;
  var need = (mark = "") => L(`The written approval ${src("B.4")} is needed by 15 March ${srcThen("D1", mark)}`, `الموافقة الكتابية ${src("B.4")} مطلوبة بحلول 15 مارس ${srcThen("D1", mark)}`);
  var ifNot = () => L("If it takes seven weeks again, the environment lands on 13 June, not 30 May. Go-live doesn’t move.", "وإذا استغرقت سبعة أسابيع مجددًا، تجهز البيئة في 13 يونيو بدلًا من 30 مايو، ولا يتغيّر موعد التشغيل.");
  var WRITE = () => L("Message to Salma", "رسالة إلى العميل");
  function entry(s2) {
    const small2 = phone();
    return `${small2 ? pageName(kind()) : `<header class="first"><p class="t-note mute">${kind()}</p>${more()}</header>`}<p class="t-name" style="max-width:560px">${line(TITLE)}</p>
    <div style="margin-top:${small2 ? 10 : 20}px">${lead(say("risks", "left", { n: 5 }))}</div>
    <p class="t-body mute" style="margin-top:6px;max-width:640px">${small2 ? need() : `${need(".")} ${ifNot()}`}</p>
    <div data-draw="hosting" style="margin-top:${small2 ? 16 : 26}px"></div>
    <div class="acts" style="margin-top:${small2 ? 12 : 22}px">${message(s2, "hosting", WRITE(), go, { wide: small2 })}${s2.drafted?.hosting || s2.sent?.hosting ? "" : `<span class="t-note mute">${L("Deputy drafts it. You read it and send it.", "يصوغها النائب، وعليك قراءتها وإرسالها.")}</span>`}</div>${small2 ? `<p class="t-body" style="margin-top:14px">${ifNot()}</p>` : ""}
    <div class="pair">${part(L("What we do about it", "ما الذي نفعله"), `<div class="who" style="align-items:flex-start;gap:14px">${face(PEOPLE.yousef[0], "us", "medium")}<div><p class="t-body m5">${said(RESPONSE)}</p><p class="t-note mute" style="margin-top:2px">${typed("Yousef Karim")} · ${L("owner", "المسؤول")}</p></div></div><p class="t-note mute" style="margin-top:14px">${L("Early sign", "العلامة المبكرة")}</p><p class="t-body bal">${said(SIGN)}</p>`)}
    ${part(L("Where it stands today", "وضعه اليوم"), s2.now ? `<div class="acts">${done(NOW()[s2.now], "unnow", "now")}</div>` : answers("now", [["still", L("Still likely", "ما زال مرجّحًا")], ["happened", L("Happened", "وقع")], ["closed", L("Closed", "أُغلق")]], void 0, { label: L("Where it stands today", "وضعه اليوم") }))}</div>
    <div class="pair">${part(L("How likely, and how much", "الاحتمال والأثر"), rating(s2))}
    ${part(L("Review it on", "موعد المراجعة"), reviewDate(s2))}</div>
    ${part(L("Tied to the same approval", "مرتبط بالموافقة نفسها"), `<ul class="rows">${LINKED().map(([w, n, to]) => `<li><div class="row"><span class="grow"><a class="nm stretch" style="font-weight:500;display:block" href="${to ? `${to}${location.hash}` : "#"}">${w}</a><span class="t-note mute">${n}</span></span>${caret()}</div></li>`).join("")}</ul>`)}
    <div class="acts" style="margin-top:20px">${act(L("Correct", "تصحيح"), "#", { sm: true })}${act(L("Set aside", "استبعاد"), "#", { sm: true })}${act(L("Comments", "التعليقات"), "#", { sm: true })}</div>`;
  }
  var LINKED = () => [
    [said("The client’s written approval of the hosting company."), L("Dependency, no owner", "اعتمادية بلا مسؤول")],
    [said("Production environment ready"), L(`Due 13 May, 15 May in ${src("B.5")}`, `الموعد 13 مايو، و15 مايو في ${src("B.5")}`)],
    [L("Is Bayan Hosting approved in writing?", "هل اعتُمدت شركة الاستضافة كتابيًا؟"), L("A question for Salma, in Today", "سؤال إلى العميل، في «اليوم»"), "today.html"],
    [L("Hosting approval takes weeks, not days", "تستغرق الموافقة على الاستضافة أسابيع لا أيامًا"), L("A way to fail, in the Rehearsal room", "طريقة للتعثّر، في «غرفة التمرين»"), "rehearsal.html"]
  ];
  var listSide = (s2) => `<header style="display:flex;align-items:center;justify-content:space-between;min-height:44px"><${phone() ? "h1" : "h2"} class="${env.wide || phone() ? "t-title" : "t-name"}">${L("Risks and issues", "المخاطر والمشكلات")}</${phone() ? "h1" : "h2"}><button class="sq" style="margin-inline-end:-10px" aria-label="${L("Add", "إضافة")}">${icon("PlusBold")}</button></header>
  <p class="t-note mute">${L("6 entries, 5 need attention", "6 بنود، منها 5 بحاجة إلى انتباه")}</p>
  <div class="seg" style="margin-top:6px" role="group" aria-label="${L("Show", "عرض")}">${[["all", L("All", "الكل")], ["risks", L("Risks", "المخاطر")], ["relied", L("Relied on", "ما نعتمد عليه")]].map(([k, w]) => `<button aria-pressed="${s2.show === k}" data-do="show:${k}" data-key="show:${k}"><span>${w}</span></button>`).join("")}</div>
  ${entries(shown(s2), phone() ? null : "R1")}${key([["late", L("past its date", "تجاوز موعده")], ["risk", L("needs attention", "بحاجة إلى انتباه")], ["open", L("open", "مفتوح")]])}<div class="acts" style="margin-top:14px">${act(L("Full table", "الجدول الكامل"), "#", { sm: true })}${act(L("Export", "تصدير"), "#", { sm: true })}</div>`;
  var KINDS = () => [
    [L("Risks", "المخاطر"), L("what may happen, with its response and early sign", "ما قد يقع، مع الاستجابة والعلامة المبكرة")],
    [L("Issues", "المشكلات"), L("what has happened and needs settling", "ما وقع ويحتاج إلى حل")],
    [L("Assumptions", "الافتراضات"), L("what we take as true until it is checked", "ما نفترض صحته إلى أن يُتحقق منه")],
    [L("Dependencies", "الاعتماديات"), L("what others must give us, and by when", "ما ننتظره من الآخرين، وموعده")]
  ];
  function firstDay2() {
    const name = L("Risks and issues", "المخاطر والمشكلات");
    return `<section class="wrap"><div class="in">${phone() ? pageName(name) : `<header class="mast"><span class="t-body b">${name}</span></header>`}
    ${lead(say("risks", "none"))}<p class="t-body mute" style="margin-top:8px;max-width:640px">${L("Almodeer composes the first entries from the contract and the team list, and Deputy drafts the rest. Nothing counts until you confirm it.", "تُؤلَّف البنود الأولى من العقد وقائمة الفريق، ويصوغ النائب الباقي. ولا يُحتسب شيء قبل تأكيدك له.")}</p>
    <div class="acts" style="margin-top:${phone() ? 24 : 28}px">${go(L("Start the registers", "بدء السجلات"), "none", { wide: phone() })}${act(L("Add one yourself", "إضافة بند يدويًا"), "#", { sm: phone() })}</div></div></section>
  <section class="wrap band" style="margin-top:${phone() ? 40 : 56}px"><div class="in">${head(L("What they will hold", "ما ستضمه السجلات"))}<ul class="rows" style="margin-top:8px;max-width:760px">${KINDS().map(([w, n]) => `<li><div class="row"><span class="mk18">${stone("open")}</span><span class="grow"><span class="nm" style="display:block">${w}</span><span class="t-note mute">${n}</span></span></div></li>`).join("")}</ul></div></section>`;
  }
  var page2 = {
    title: ["Risks and issues", "المخاطر والمشكلات"],
    state: (o) => ({ l: 3, i: 4, show: "all", review: null, centre: null, list: o.state === "list", first: o.state === "new", drafted: ["drafted", "message"].includes(o.state) ? { hosting: true } : {}, want: o.state }),
    frame: (s2) => ({ space: "plan", sub: "risks", ...s2.first ? { count: 1, early: true, drafts: 0, today: FIRST.today } : { count: 4 }, back: s2.list || s2.first || !phone() ? ["plan", L("Plan", "الخطة")] : ["risks", L("Risks and issues", "المخاطر والمشكلات"), "entries"] }),
    render: (s2) => s2.first ? firstDay2() : phone() ? s2.list ? `<section class="wrap"><div class="in" style="padding-top:8px">${listSide(s2)}</div></section>` : `<section class="wrap"><div class="in">${entry(s2)}</div></section>` : beside(listSide(s2), entry(s2)),
    draw: { hosting: hostingWait, square, ruler: (w, s2) => ruler(w, { value: s2.review, centre: s2.review ?? s2.centre, today: TODAY, notes: [{ date: "2027-03-15", words: L("approval needed", "الموافقة مطلوبة") }] }) },
    mine: (s2) => draftsMade(s2, { hosting: () => L("Message to Salma about the hosting approval", "رسالة إلى العميل عن الموافقة على الاستضافة") }),
    opens: (s2) => {
      if (s2.want === "message") {
        s2.reading = "hosting";
        return () => draftPanel(LETTERS.hosting());
      }
      return null;
    },
    after: (s2, a) => {
      const el = document.querySelector(".ruler");
      if (!el) return;
      const dir = env.rtl ? -1 : 1;
      let from = null;
      const pitch = rulerPitch();
      const set2 = (d) => {
        s2.review = iso(within(d));
        a.render();
        document.querySelector(".ruler").focus({ preventScroll: true });
      };
      el.addEventListener("pointerdown", (e) => {
        from = { x: e.clientX, c: s2.review || s2.centre ? day(s2.review ?? s2.centre) : rulerRest(el.clientWidth, TODAY), moved: false };
        el.setPointerCapture(e.pointerId);
      });
      el.addEventListener("pointermove", (e) => {
        if (!from) return;
        const by = Math.round((from.x - e.clientX) * dir / pitch);
        if (by) from.moved = true;
        s2.centre = iso(from.c + by);
        el.innerHTML = ruler(el.clientWidth, { value: s2.centre, centre: s2.centre, today: TODAY });
      });
      el.addEventListener("pointerup", (e) => {
        const r = el.getBoundingClientRect();
        const at2 = dir * Math.round((e.clientX - r.left - r.width / 2) / pitch);
        const f2 = from;
        from = null;
        set2(f2.moved ? day(s2.centre) : f2.c + at2);
      });
      el.addEventListener("keydown", (e) => {
        const now = day(s2.review ?? TODAY);
        const to = { ArrowRight: now + dir, ArrowLeft: now - dir, ArrowUp: now + 1, ArrowDown: now - 1, PageUp: now + 7, PageDown: now - 7, Home: day(TODAY) + 1, End: day(TODAY) + FURTHEST }[e.key];
        if (!to) return;
        e.preventDefault();
        set2(to);
      });
    },
    on: {
      none: () => {
      },
      ...drafting({ hosting: LETTERS.hosting }),
      rate: (v, a) => {
        [a.state.l, a.state.i] = v.split(".").map(Number);
        a.render();
      },
      likely: (v, a) => {
        a.state.l = Math.min(5, Math.max(1, a.state.l + Number(v)));
        a.render();
        a.tell(rated(a.state));
      },
      impact: (v, a) => {
        a.state.i = Math.min(5, Math.max(1, a.state.i + Number(v)));
        a.render();
        a.tell(rated(a.state));
      },
      day: (v, a) => {
        a.state.review = iso(within(day(a.state.review ?? TODAY) + Number(v)));
        a.render();
        a.tell(given(a.state));
      },
      review: (_, a) => {
        a.state.review = null;
        a.render();
        a.land("ruler");
        a.tell(given(a.state));
      },
      now: (v, a) => {
        a.state.now = v;
        a.render();
        a.tell(NOW()[v]);
      },
      unnow: (_, a) => {
        const was = a.state.now;
        a.state.now = null;
        a.render();
        a.land(`now:${was}`);
        a.tell(L("Undone", "تُراجع عنه"));
      },
      show: (v, a) => {
        a.state.show = v;
        a.render();
        const n = shown(a.state).reduce((t, [, items]) => t + items.length, 0);
        a.tell(count(n, ["entry", "entries"], ["بند واحد", "بندان", "بنود", "بندًا", "بند"]));
      },
      entries: (_, a) => {
        a.state.list = true;
        a.render();
        scrollTo(0, 0);
        a.land("open:R1");
      },
      open: (id, a) => {
        if (id !== "R1") return;
        a.state.list = false;
        a.render();
        scrollTo(0, 0);
        if (phone()) a.land();
      }
    }
  };
  var risks_default = page2;

  // kit/shell.mjs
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
  var counting = (said2, word2, n) => `<span class="sr">${said2}</span><span aria-hidden="true">${word2}</span><span class="n num" data-count aria-hidden="true">${n}</span>`;
  var deputySaid = (n) => n ? L(`Deputy, ${count(n, ["thing", "things"], [])} waiting for you`, `النائب، ${count(n, [], ["أمر واحد ينتظرك", "أمران ينتظرانك", "أمور تنتظرك", "أمرًا ينتظرك"])}`) : L("Deputy", "النائب");
  var FOLD2 = () => L("Collapse sidebar", "طيّ الشريط الجانبي");
  function side({ space, sub, count: count2, early, met, golive, today, drafts }) {
    const nav = SPACES.map(([k, ic, en, ar2]) => {
      const here = k === space;
      const on = here && !sub;
      const subs = here && PAGES[k] ? PAGES[k].map(([id, e, a, gap]) => `<a href="${href(id)}" class="sub${gap ? " gap" : ""}${id === sub ? " on" : ""}"${attrs({ "aria-current": id === sub ? "page" : null })}>${L(e, a)}</a>`).join("") : "";
      return `<a href="${href(k)}" class="${on ? "on" : ""}"${attrs({ "aria-current": on ? "page" : null })}>${icon(here ? `${ic}Fill` : ic)}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar2), count2) : `<span>${L(en, ar2)}</span>`}</a>${subs}`;
    }).join("");
    return `<aside class="side" aria-label="${L("Main navigation", "التنقل الرئيسي")}">
    <button class="proj" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><span class="p">${typed(NAME)}${icon("CaretUpDownBold", { size: 14 })}</span>${goLine(196, { early, met, today })}<span class="g">${golive ?? twoDates(early)}</span></button>
    <div class="tools"><button class="find">${icon("MagnifyingGlass")}<span>${L("Search", "بحث")}</span><kbd dir="ltr">Ctrl K</kbd></button><button class="sq fold" data-fold aria-label="${FOLD2()}" title="${FOLD2()} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon("SidebarSimple", { flip: true })}</button></div>
    <nav class="nav">${nav}<a href="#" class="gap" style="margin-top:12px">${icon("BookOpenText")}<span>${L("Knowledge", "المعرفة")}</span></a></nav>
    <div class="foot"><button class="dep" data-deputy>${deputyStone(18)}<span class="sr">${deputySaid(drafts)}</span><span aria-hidden="true">${L("Deputy", "النائب")}${drafts ? '<i class="waits"></i>' : ""}</span><kbd dir="ltr" aria-hidden="true">Ctrl J</kbd></button>
    <button class="acct" data-menu="account" aria-haspopup="menu" aria-expanded="false">${face("LH", "you", "small")}${typed("Layla Haddad")}${icon("CaretUpDownBold", { size: 14 })}</button></div></aside>`;
  }
  var menus = () => `<div class="menu" id="projects" role="menu" hidden>
  <a href="#" role="menuitem">${typed(NAME)}${icon("CheckBold", { size: 14, cls: "end" })}</a><a href="#" role="menuitem">${typed("Wadi Ghaim refill app")}</a><a href="#" role="menuitem" class="mute">${icon("PlusBold", { size: 14 })}${L("New project", "مشروع جديد")}</a><hr>
  <a href="#" role="menuitem">${icon("GearSix")}${L("Project settings", "إعدادات المشروع")}</a><a href="#" role="menuitem">${icon("Buildings")}${typed("Sarab Systems")}</a></div>
  <div class="menu" id="account" role="menu" hidden><button role="menuitem" data-look>${icon("Moon")}${L("Dark appearance", "المظهر الداكن")}</button><button role="menuitem" data-lang>${icon("Translate")}<span lang="${L("ar", "en")}">${L("العربية", "English")}</span></button><a href="#" role="menuitem">${icon("GearSix")}${L("Settings", "الإعدادات")}</a><hr><a href="#" role="menuitem">${icon("SignOut", { flip: true })}${L("Sign out", "تسجيل الخروج")}</a></div>`;
  var tab = ([k, ic, en, ar2], space, count2) => `<a href="${href(k)}" class="${k === space ? "on" : ""}"${attrs({ "aria-current": k === space ? "page" : null })}>${icon(k === space ? `${ic}Fill` : ic, { size: 24 })}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar2), count2) : `<span>${L(en, ar2)}</span>`}</a>`;
  function rail({ space, count: count2, drafts }) {
    const big = env.size === "desktop";
    return `<aside class="rail" aria-label="${L("Main navigation", "التنقل الرئيسي")}"><button class="sq" data-menu="projects" aria-haspopup="menu" aria-expanded="false" aria-label="QP, ${NAME}"><span class="face f-us" style="--s:40px;border-radius:12px" aria-hidden="true">QP</span></button>${big ? `<button class="sq" data-fold aria-label="${L("Expand sidebar", "توسيع الشريط الجانبي")}" title="${L("Expand sidebar", "توسيع الشريط الجانبي")} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon("SidebarSimple", { size: 22, flip: true })}</button>` : ""}<button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button>
    ${SPACES.map((x) => tab(x, space, count2)).join("")}<a href="#">${icon("BookOpenText", { size: 24 })}<span>${L("Knowledge", "المعرفة")}</span></a>
    <div class="foot"><button class="depb" data-deputy aria-label="${deputySaid(drafts)}">${deputyStone(24)}${drafts ? '<i class="waits" aria-hidden="true"></i>' : ""}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face("LH", "you", "small")}</button></div></aside>`;
  }
  function phoneBars({ space, count: count2, early, golive, band, back, drafts }) {
    const live = golive ?? (early ? L(`Go-live ${shortDate(GOLIVE.due)} in the contract`, `التشغيل ${shortDate(GOLIVE.due)} في العقد`) : L(`Go-live <span class="latew">${shortDate(GOLIVE.pace)} at the pace so far</span>`, `التشغيل <span class="latew">${shortDate(GOLIVE.pace)} بالوتيرة الحالية</span>`));
    const large = env.scale >= 1.6 || narrow();
    return `<header class="top"${band ? ' style="--bar-bg:var(--quiet)"' : ""}>${back ? `<${back[2] ? `button data-do="${back[2]}" data-key="${back[2]}"` : `a href="${href(back[0])}"`} class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon("CaretLeftBold", { flip: true })}</${back[2] ? "button" : "a"}>` : ""}<button class="p" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><b>${typed(NAME)}${icon("CaretDownBold", { size: 12 })}</b>${large || !live ? "" : `<small>${live}</small>`}</button><button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face("LH", "you", "small")}</button></header>${large && live ? `<p class="live t-small mute"${band ? ' style="background:var(--quiet)"' : ""}>${live}</p>` : ""}
  <div class="dock"><nav class="tabs" aria-label="${L("Main navigation", "التنقل الرئيسي")}">${SPACES.map((x) => tab(x, space, count2)).join("")}</nav><button class="depb" data-deputy aria-label="${deputySaid(drafts)}">${deputyStone(28)}${drafts ? '<i class="waits" aria-hidden="true"></i>' : ""}</button></div>`;
  }
  var WAITING = () => [[L("Second opinion on the charter", "الرأي الثاني في الميثاق"), L("3 points to answer", "3 ملاحظات بانتظار الرد")], [L("Issues", "المشكلات"), L("1 draft to confirm", "مسودة واحدة للتأكيد")], [L("Dependencies", "الاعتماديات"), L("1 draft to confirm", "مسودة واحدة للتأكيد")], [L("Lessons", "الدروس"), L("1 draft to confirm", "مسودة واحدة للتأكيد")]];
  var DRAFTS = WAITING().length;
  var deputyPanel = (mine, clear) => panel({
    title: L("Deputy", "النائب"),
    mark: deputyStone(22),
    body: `${clear ? "" : `<h3 class="t-note mute">${L("Waiting for you", "ما ينتظرك")} <span class="num">${WAITING().length + (mine ? 1 : 0)}</span></h3><ul class="rows">${mine ? `<li><button class="row" data-do="${mine[2]}"><span class="grow"><span class="nm">${mine[0]}</span><span class="t-note mute">${mine[1]}</span></span>${icon("CaretRightBold", { size: 14, flip: true, cls: "car" })}</button></li>` : ""}${WAITING().map(([a, b]) => `<li><a class="row" href="#"><span class="grow"><span class="nm">${a}</span><span class="t-note mute">${b}</span></span>${icon("CaretRightBold", { size: 14, flip: true, cls: "car" })}</a></li>`).join("")}</ul>`}
  <h3 class="t-note mute" style="margin-top:${clear ? 0 : 20}px">${L("Ask about this page", "أسئلة عن هذه الصفحة")}</h3><ul class="rows">${[["What does Clause 7.1 give the client?", "ماذا يمنح البند 7.1 للعميل؟"], ["What waits on the design?", "ما الذي ينتظر التصميم؟"]].map(([e, a]) => `<li><button class="row"><span class="grow m5">${L(e, a)}</span></button></li>`).join("")}</ul>`,
    foot: `<label class="field"><span class="sr">${L("Ask Deputy", "سؤال النائب")}</span><input data-ask placeholder="${L("Ask about the project", "سؤال عن المشروع")}"><button class="sq" style="width:32px;height:32px;margin-inline-end:-6px" aria-label="${L("Ask", "سؤال")}">${icon("ArrowUpBold", { size: 18 })}</button></label><p class="t-small mute">${L("Nothing is sent or changed until you approve it.", "لا يُرسل شيء ولا يتغيّر قبل موافقتك.")}</p>`
  });
  function shell(page3, body) {
    const p = { ...page3, drafts: page3.drafts ?? DRAFTS };
    const nav = env.size === "phone" ? phoneBars(p) : env.size === "tablet" || env.rail ? rail(p) : side(p);
    const [bars, dock] = env.size === "phone" ? nav.split('<div class="dock">') : [nav, ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock ? `<div class="dock">${dock}` : ""}${menus()}</div>`;
  }

  // kit/app.mjs
  var options = () => {
    const o = {};
    for (const part2 of decodeURIComponent(location.hash.slice(1)).split(",").filter(Boolean)) {
      const [k, v = true] = part2.split("=");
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
  function run(page3) {
    const o = options();
    const root = document.documentElement;
    const state = { ...page3.state?.(o) ?? {} };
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
        host.innerHTML = page3.draw[host.dataset.draw](host.clientWidth, state, host.dataset);
        cut(host);
        dots2(host);
      }
    };
    function render2() {
      const at2 = options();
      if (at2.text) root.style.fontSize = `${Number(at2.text) * 100}%`;
      env.lang = at2.ar ? "ar" : "en";
      env.rtl = env.lang === "ar";
      env.width = innerWidth;
      env.size = sizeClass(innerWidth);
      env.scale = parseFloat(getComputedStyle(root).fontSize) / 16;
      env.look = at2.dark ? "dark" : "light";
      const choice = at2.rail ? "1" : kept.get();
      const apart2 = !!page3.folds?.(state);
      if (apart2 !== away) {
        away = apart2;
        byHand = null;
      }
      env.rail = env.size === "desktop" && (away ? byHand ?? true : choice ? choice === "1" : finger.matches);
      env.content = contentWidth(innerWidth, env.rail);
      env.wide = env.content / env.scale >= wide;
      root.lang = env.lang;
      root.dir = env.rtl ? "rtl" : "ltr";
      root.dataset.size = env.size;
      for (const [name, on] of Object.entries({ mid: env.size !== "phone" && !env.wide, dark: env.look === "dark", still: !!at2.still, railed: env.rail, big: env.scale >= 1.6, slim: env.scale >= 1.6 || narrow(), more: env.size === "phone" && env.scale >= 1.25 })) root.classList.toggle(name, on);
      document.title = `${L(...page3.title)} · Qamar patient portal · Almodeer`;
      const p = { ...typeof page3.frame === "function" ? page3.frame(state) : page3.frame };
      p.drafts ??= DRAFTS + (page3.mine?.(state) ? 1 : 0);
      state.clear = !p.drafts;
      const held = document.activeElement;
      const focus = held?.dataset?.key;
      const inPanel = !!held?.closest?.(".panel");
      const y = scrollY;
      const stood = focus && !held.closest(".panel,.dock,.top,.side,.rail,.menu,.leaf") ? held.getBoundingClientRect().top : null;
      for (const el of document.querySelectorAll(".clip")) el.remove();
      place0.innerHTML = page3.bare ? page3.render(state) : shell(p, page3.render(state));
      fitLead(place0);
      kaf(place0);
      cut(place0);
      dots2(place0);
      drawAll();
      page3.after?.(state, api);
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
    function move(ms, step2, done2) {
      if (reduced.matches || o.still) {
        step2(1, 1);
        done2?.();
        return;
      }
      const t0 = performance.now();
      const tick2 = (t) => {
        const p = Math.min(1, (t - t0) / ms);
        step2(1 - (1 - p) ** 3, p);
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
    const open2 = (make, from) => {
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
    const api = { state, render: render2, drawAll, move, open: open2, close, land, tell };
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
      render2();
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
        render2();
        document.querySelector("[data-menu=account]")?.focus();
        return;
      }
      if (t.closest("[data-lang]")) {
        setHash({ ar: env.lang !== "ar" });
        render2();
        document.querySelector("[data-menu=account]")?.focus();
        return;
      }
      if (t.closest("[data-fold]")) {
        fold();
        return;
      }
      const dep = t.closest("[data-deputy]");
      if (dep) {
        open2(() => deputyPanel(page3.mine?.(state), state.clear), dep);
        return;
      }
      if (t.closest("[data-close]")) {
        close();
        return;
      }
      const more2 = t.closest("[data-more]");
      if (more2) {
        for (const li of more2.previousElementSibling.children) li.hidden = false;
        more2.previousElementSibling.children[FOLD].querySelector("a").focus();
        more2.remove();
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
          open2(() => listPanel(page3.lists[arg](state)), act2);
          return;
        }
        page3.on?.[name]?.(arg, api, act2);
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
      page3.on?.[name]?.(arg, api, f2);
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
      for (const g of document.querySelectorAll(".panel .grp")) {
        g.querySelector("[data-more]")?.remove();
        let any = false;
        for (const li of g.querySelectorAll("li")) {
          li.hidden = !li.dataset.name.toLowerCase().includes(q);
          any ||= !li.hidden;
        }
        g.hidden = !any;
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
      const g = e.target.closest?.("[role=radiogroup]");
      if (g && /^Arrow/.test(e.key)) {
        const all = [...g.querySelectorAll("[role=radio]")];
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
        render2();
      } else page3.hold?.(state);
    });
    for (const [type2, fn] of Object.entries(page3.listen ?? {})) document.addEventListener(type2, (e) => fn(e, api));
    render2();
    Promise.all(["Inter", '"IBM Plex Sans Arabic"'].flatMap((f2) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f2}`, "aع")))).then(render2);
    if (page3.opens) {
      const m = page3.opens(state);
      if (m) {
        state.panel = m;
        render2();
      }
    }
  }

  // <stdin>
  run(risks_default);
})();
