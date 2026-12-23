/* eslint-disable */ /* Built by docs/ui/kit/sheets-states/build.mjs; change the modules, not this file. */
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
  var WEEK = { en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], ar: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] };
  var month = (m, short = true) => (env.lang === "ar" ? MONTHS.ar : short ? MONTHS.short : MONTHS.en)[m];
  var date = (s2, short = false) => {
    const [y, m, d] = s2.split("-").map(Number);
    return `${d} ${month(m - 1, short)}${y === 2027 ? "" : ` ${y}`}`;
  };
  var shortDate = (s2) => date(s2, true);
  var weekday = (s2) => WEEK[env.lang][(/* @__PURE__ */ new Date(`${s2}T00:00Z`)).getUTCDay()];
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
  var late = (n) => env.lang === "ar" ? `متأخرة ${daysOf(n)}` : `${days(n)} late`;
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
      waits: { kind: "trouble", when: "Late work holds other commitments up", ex: { held: 19, late: 2 }, say: ({ held, late: late2 }) => [[held === 1 ? "One commitment waits" : `${held} commitments wait`, late2 === 1 ? "on a late task" : `on ${word(late2)} late tasks`], [ar(held, "التزام واحد", "التزامان", "التزامات", "التزامًا"), `بانتظار ${ar(late2, "مهمة متأخرة", "مهمتين متأخرتين", "مهام متأخرة", "مهمة متأخرة")}`]] },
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
      pace: { kind: "trouble", when: "The pace so far lands after the contract", ex: { on: "2027-12-08", late: 99 }, say: ({ on }) => [[date(on)], [date(on)]], under: ({ late: late2, tried }) => [`Go-live at the pace so far${tried ? ", in the plan as it is" : ""}. ${s(late2, "day", "days")} late`, `موعد التشغيل بالوتيرة الحالية${tried ? "، في الخطة كما هي" : ""}. متأخر ${ar(late2, "يومًا واحدًا", "يومين", "أيام", "يومًا")}`] },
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
  var second = (words2, act2, o = {}) => `<button class="btn line2${o.wide ? " wide" : ""}"${attrs({ "data-do": act2, "data-key": act2 })}>${words2}</button>`;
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
    const place2 = own ? where() : typed(where);
    const end = key2 === "lesson" ? `<div class="acts" style="margin-top:6px">${[["Useful", "مفيد"], ["Make it a risk", "تحويله إلى خطر"], ["Not for this project", "لا يناسب هذا المشروع"]].map(([e, a]) => act(L(e, a), "none", { sm: true })).join("")}</div>` : own ? act(L("Open the dependency", "فتح الاعتمادية"), "#", { sm: true }) : act(L("Open the document", "فتح المستند"), "#", { sm: true });
    return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key2).replace(/<[^>]+>/g, "")}"><p class="t-small mute">${words(key2)} · ${place2}</p><p class="quote${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:8px">${text}</p>${note2 ? `<p class="t-note mute" style="margin-top:8px">${note2()}</p>` : ""}${end}</div>`;
  };
  var answers = (name, items, chosen, o = {}) => `<div class="answers${o.stack ? " stack" : ""}${o.four ? " four" : ""}" role="group" aria-label="${o.label}">${items.map(([id, w, what]) => `<button aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}</span>${what ? `<small>${what}</small>` : ""}</button>`).join("")}</div>`;
  var caret = () => icon("CaretRightBold", { size: 14, flip: true, cls: "car" });
  var lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(" ")}</h1>`;
  var pageName = (name, end = "") => phone() ? `<p class="named t-note"><span class="m5">${name}</span>${end ? `<span class="mute">${end}</span>` : ""}</p>` : "";
  var head = (words2, way = "", o = {}) => `<header class="hd${o.tall ? " tall" : ""}${o.sub ? " sub" : ""}"><h2 class="${o.sub ? "t-name" : "t-title"}">${words2}</h2>${way ? `<span class="acts">${way}</span>` : ""}</header>`;
  var field = (labelText, input2, o = {}) => `<label style="display:block"><span class="t-note b" style="display:block;margin-bottom:6px">${labelText}</span><span class="field${o.error ? " bad" : ""}">${input2}${o.end ?? ""}</span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;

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
  var frame = ({ w, h, svg, over: over2 = "", labels = [], alt, step: step2, down, show = 1 }) => `<div class="draw"${step2 ? ` data-step="${step2.toFixed(4)}"` : ""}${down ? " data-down" : ""} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ""}">${layer(w, h, svg, "", alt)}${labels.join("")}${over2 ? layer(w, h, over2, "over", "") : ""}</div>`;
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
    for (const group3 of [cards, ...alone.map((el) => [el])]) {
      if (!group3.length) continue;
      if (env.scale <= 1.3) {
        const share = Math.min(...group3.map((el) => {
          el.style.whiteSpace = "nowrap";
          const wide2 = Math.max(...[...el.children].map((x) => {
            const r = document.createRange();
            r.selectNodeContents(x);
            return r.getBoundingClientRect().width;
          }));
          el.style.whiteSpace = "";
          return (el.clientWidth - 1) / wide2;
        }));
        if (share < 1) for (const el of group3) {
          const c = getComputedStyle(el);
          const by = Math.max(share, (narrow() ? 0.8 : 1) / env.scale);
          const size = parseFloat(c.fontSize) * by;
          const line2 = parseFloat(c.lineHeight) * by;
          el.style.fontSize = `${size}px`;
          el.style.lineHeight = `${line2}px`;
        }
      } else for (const el of group3) if (!el.querySelector("svg") && [...el.children].some((x) => x.offsetHeight > parseFloat(getComputedStyle(el).lineHeight) * 1.5)) el.classList.add("flow");
      if (group3.length > 1) {
        const tall = Math.max(...group3.map((el) => el.offsetHeight));
        for (const el of group3) el.style.minHeight = `${tall}px`;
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
      const over2 = () => box.scrollHeight > (room + 0.5) * lh;
      if (!box.clientWidth || !over2()) continue;
      const words2 = whole2.split(" ");
      let lo = 1;
      let hi = words2.length - 1;
      const put = (n) => {
        el.textContent = `${words2.slice(0, n).join(" ").replace(/[,.;:]$/, "")}…`;
      };
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        put(mid);
        if (over2()) hi = mid - 1;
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
    let over2 = "";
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
        over2 += path(`M${one ? x(b2) + 7 : x(b2 + 1) + 2} ${y}H${end - (one ? 7 : 0)}`, { line: "var(--planned)", w: 1.25 }) + (one ? milestone("was", end, y, 6, `data-left="${i}"`) : vline(end, y - 5, y + 5, { line: "var(--planned)", w: 1.25 }));
      }
      const pair = r.other ? x(day(r.other)) : 0;
      const small2 = r.other ? Math.min(5, (pair - x(a1)) / 2 + 0.2) : 6;
      over2 += one ? (moved > 2 ? path(`M${(r.other ? pair : x(a1)) + small2 + 2} ${y}H${x(b2) - 9}`, TRACE) : "") + (r.other ? milestone(b2 > day(r.other) ? "was" : "open", pair, y, small2, "data-second") : "") + (moved ? milestone("was", x(a1), y, small2) : "") : path(`M${x(a1)} ${y}H${Math.min(x(b1 + 1), x(a2) - 3)}`, TRACE);
      over2 += `<g data-row="${i}">${one ? milestone(moved > 0 ? "late" : "forecast", x(b2), y, 7) : bar(x(a2), x(b2 + 1), y, { kind: "forecast", h: 11 })}</g>`;
      const said2 = says[i].map((l) => `<span style="display:block">${l}</span>`).join("");
      const name = `<bdi lang="en" class="t-note two">${r.name}</bdi>`;
      if (under) labels.push(label(0, tops[i], name, { w }), label(0, y + 14, `<span class="t-note" style="display:block">${says[i].join(" ")}</span>`, { w, lands: true }));
      else if (phone2) labels.push(label(0, tops[i], name, { w: side2 }), label(w - endW, tops[i], `<span class="t-note" style="display:block">${said2}</span>`, { w: endW, lands: true }));
      else labels.push(label(0, y, name, { w: nameW, mid: true, tag: `data-row="${i}"` }), label(w - endW, y, `<span class="t-note" style="display:block;line-height:${19 * k}px">${said2}</span>`, { w: endW, mid: true, lands: true }));
    });
    if (rest) labels.push(label(0, foot + more2 / 2, moreRows(rest, list), { w: nameW || w, mid: true }));
    const line2 = phone2 ? todayTicks(now, top - 2, base, labels) : todayLine(now, top - 4, base - 4, labels);
    return frame({ w, h: base + small(), svg: svg + line2, over: over2, labels, show, step: X.per });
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
    let over2 = "";
    let y = top;
    const lands = [];
    rows2.forEach((r, i) => {
      const land = at2(iso(day(r.lands) + 1));
      const late2 = day(r.lands) - day(due);
      const headH = linesOf(r.words, w - 8 - answered, { weight: 600 }) * n * (phone2 && r.chip ? 2 : 1);
      const half0 = saves && i ? widthOf(saves, { size: 13, weight: 600 }) / 2 : 0;
      const meets = half0 && phone2 && r.chip && answered + widthOf(r.chip.replace(/<[^>]+>/g, ""), { size: 13 }) > Math.min((lands[0][0] + land) / 2, w - half0) - half0 - 8;
      const bar0 = y + headH + 15 + (meets ? s2 * 0.8 : 0);
      const under = bar0 + 11;
      labels.push(label(answered, y, `<span class="t-note" style="display:flex;flex-wrap:wrap;gap:0 12px;align-items:center"><b class="b">${r.words}</b> ${r.chip ?? ""}</span>`, { w: phone2 ? (i && k < 1.6 ? land - 30 * k : w) - answered : land - answered - 28 }));
      const starts = at2(r.work[0]);
      const texts = [];
      if (r.idle) {
        over2 += path(`M${at2(r.idle[0])} ${bar0}H${starts - 5}`, { line: "var(--planned)", w: 1.5, dash: "1.5 4", cap: "round" });
        texts.push([at2(r.idle[0]), starts - at2(r.idle[0]) - 8, r.idle[2], "start"]);
      }
      if (r.wait) {
        over2 += waited(at2(r.wait[0]), at2(r.wait[1]) - 3, bar0);
        texts.push([(at2(r.wait[0]) + at2(r.wait[1])) / 2, at2(r.wait[1]) - at2(r.wait[0]) - 8, r.wait[2], "mid"]);
      }
      const answer2 = at2((r.idle ?? r.wait)[0]);
      over2 += vline(answer2, bar0 - 11, bar0 + 11, { line: "var(--ink)", w: 2, cap: "round" });
      over2 += bar(starts, px2, bar0, { kind: "forecast", h: 12 }) + bar(px2 + 1, land, bar0, { kind: "forecast", tone: "var(--late)", h: 12 }) + milestone("late", land, bar0, 7, `data-days="${late2}" data-of="due"`);
      const work2 = [(starts + land) / 2, widthOf(r.work[2], { size: 13 }) + 8, r.work[2], "mid"];
      texts.push(work2);
      const landW = Math.max(widthOf(date(r.lands), { weight: 600 }), widthOf(L(`${days(late2)} late`, `متأخرة ${daysOf(late2)}`))) + 8;
      const lx = Math.min(land, w - landW / 2);
      const meet = lx - landW / 2 < work2[0] + work2[1] / 2 + 10;
      const ly = under + (meet ? s2 : 0);
      texts.forEach(([x, tw, words2, a]) => labels.push(label(x, under, `<span class="t-small mute bal" style="display:block">${words2}</span>`, { w: tw, a })));
      labels.push(label(lx, ly, `<span class="t-note" style="display:block">${heard(`${what}${L(", ", "، ")}`)}<b class="b nb">${date(r.lands)}</b><span class="latew nb" style="display:block">${L(`${days(late2)} late`, `متأخرة ${daysOf(late2)}`)}</span></span>`, { w: landW, a: "mid" }));
      lands.push([land, bar0]);
      const below = Math.max(ly - under + 2 * n, ...texts.map(([, tw, words2]) => linesOf(words2, tw, { size: 13 }) * s2));
      y = under + below + (phone2 ? 20 : 18);
    });
    if (saves) {
      const [[a], [b, yb]] = [lands[0], lands.at(-1)];
      const by = yb - 24;
      const mid = (a + b) / 2;
      const half = widthOf(saves, { size: 13, weight: 600 }) / 2;
      over2 += path(`M${a} ${by + 6}V${by}H${b}V${by + 6}`, { line: "var(--ink)", w: 1.25 });
      labels.push(label(Math.min(mid, w - half), by - s2 - 6, `<b class="b t-small nb">${saves}</b>`, { w: half * 2 + 8, a: "mid" }));
    }
    const base = y - 6;
    const svg = axis(X, day(from), day(to), base, labels) + todayLine(now, n + 4, base - 4, labels, { at: 0, a: "start" });
    const clear = answered + Math.min(widthOf(rows2[0].words, { weight: 600 }), w) < px2 - 6;
    over2 = rows2.map((_, i) => vline(px2, i || !clear ? lands[i][1] - 16 : post + 6, lands[i][1] + 10, { line: "var(--ink)", w: 2, cap: "round" })).join("") + (clear ? "" : vline(px2, post + 6, top - 3, { line: "var(--ink)", w: 2, cap: "round" })) + milestone("open", px2, post, 5.5, 'data-post="due"') + over2;
    return frame({ w, h: base + s2, svg, over: over2, labels, step: X.per });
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
    let over2 = "";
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
      over2 += run2(x0, d1, n1) + (two ? run2(x1, two[0], day(two[0]) - day(d1)) : "") + milestone("open", x0, b, 6, `data-post="${i}"`) + milestone("late", x1, b, 7, tag(d1)) + (two ? milestone("late", at2(two[0]), b, 7, tag(two[0])) : "");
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
    return frame({ w, h: y, svg: "", over: over2, labels, step: pitch });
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
    const nav = SPACES.map(([k, ic2, en, ar2]) => {
      const here = k === space;
      const on = here && !sub;
      const subs = here && PAGES[k] ? PAGES[k].map(([id, e, a, gap]) => `<a href="${href(id)}" class="sub${gap ? " gap" : ""}${id === sub ? " on" : ""}"${attrs({ "aria-current": id === sub ? "page" : null })}>${L(e, a)}</a>`).join("") : "";
      return `<a href="${href(k)}" class="${on ? "on" : ""}"${attrs({ "aria-current": on ? "page" : null })}>${icon(here ? `${ic2}Fill` : ic2)}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar2), count2) : `<span>${L(en, ar2)}</span>`}</a>${subs}`;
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
  var tab = ([k, ic2, en, ar2], space, count2) => `<a href="${href(k)}" class="${k === space ? "on" : ""}"${attrs({ "aria-current": k === space ? "page" : null })}>${icon(k === space ? `${ic2}Fill` : ic2, { size: 24 })}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar2), count2) : `<span>${L(en, ar2)}</span>`}</a>`;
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

  // kit/sheets-states/icons.mjs
  Object.assign(icons, {
    "Paperclip": "M209.66 122.34a8 8 0 0 1 0 11.32l-82.05 82a56 56 0 0 1-79.2-79.21l99.26-100.72a40 40 0 1 1 56.61 56.55L105 193a24 24 0 1 1-34-34l83.3-84.62a8 8 0 1 1 11.4 11.22l-83.31 84.71a8 8 0 1 0 11.27 11.36L192.93 81A24 24 0 1 0 159 47L59.76 147.68a40 40 0 1 0 56.53 56.62l82.06-82a8 8 0 0 1 11.31.04",
    "PushPin": "m235.32 81.37-60.69-60.68a16 16 0 0 0-22.63 0l-53.63 53.8c-10.66-3.34-35-7.37-60.4 13.14a16 16 0 0 0-1.29 23.78L85 159.71l-42.66 42.63a8 8 0 0 0 11.32 11.32L96.29 171l48.29 48.29A16 16 0 0 0 155.9 224h1.13a15.93 15.93 0 0 0 11.64-6.33c19.64-26.1 17.75-47.32 13.19-60L235.33 104a16 16 0 0 0-.01-22.63M224 92.69l-57.27 57.46a8 8 0 0 0-1.49 9.22c9.46 18.93-1.8 38.59-9.34 48.62L48 100.08c12.08-9.74 23.64-12.31 32.48-12.31A40.1 40.1 0 0 1 96.81 91a8 8 0 0 0 9.25-1.51L163.32 32 224 92.68Z",
    "Megaphone": "M248 120a48.05 48.05 0 0 0-48-48h-39.8c-2.91-.17-53.62-3.74-101.91-44.24A16 16 0 0 0 32 40v160a16 16 0 0 0 26.29 12.25c37.77-31.68 77-40.76 93.71-43.3v31.72a16 16 0 0 0 7.12 13.33l11 7.33A16 16 0 0 0 194.5 212l11.77-44.36A48.07 48.07 0 0 0 248 120M48 199.93V40c42.81 35.91 86.63 45 104 47.24v65.48c-17.35 2.28-61.16 11.35-104 47.21m131 8v.11l-11-7.33V168h21.6ZM200 152h-32V88h32a32 32 0 1 1 0 64",
    "Hash": "M224 88h-48.6l8.47-46.57a8 8 0 0 0-15.74-2.86l-9 49.43H111.4l8.47-46.57a8 8 0 0 0-15.74-2.86L95.14 88H48a8 8 0 0 0 0 16h44.23l-8.73 48H32a8 8 0 0 0 0 16h48.6l-8.47 46.57a8 8 0 0 0 6.44 9.3A8 8 0 0 0 80 224a8 8 0 0 0 7.86-6.57l9-49.43h47.74l-8.47 46.57a8 8 0 0 0 6.44 9.3 8 8 0 0 0 1.43.13 8 8 0 0 0 7.86-6.57l9-49.43H208a8 8 0 0 0 0-16h-44.23l8.73-48H224a8 8 0 0 0 0-16m-76.5 64H99.77l8.73-48h47.73Z",
    "LinkSimple": "M165.66 90.34a8 8 0 0 1 0 11.32l-64 64a8 8 0 0 1-11.32-11.32l64-64a8 8 0 0 1 11.32 0M215.6 40.4a56 56 0 0 0-79.2 0l-30.06 30.05a8 8 0 0 0 11.32 11.32l30.06-30a40 40 0 0 1 56.57 56.56l-30.07 30.06a8 8 0 0 0 11.31 11.32l30.07-30.11a56 56 0 0 0 0-79.2m-77.26 133.82-30.06 30.06a40 40 0 1 1-56.56-56.57l30.05-30.05a8 8 0 0 0-11.32-11.32L40.4 136.4a56 56 0 0 0 79.2 79.2l30.06-30.07a8 8 0 0 0-11.32-11.31",
    "Envelope": "M224 48H32a8 8 0 0 0-8 8v136a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a8 8 0 0 0-8-8m-96 85.15L52.57 64h150.86ZM98.71 128 40 181.81V74.19Zm11.84 10.85 12 11.05a8 8 0 0 0 10.82 0l12-11.05 58 53.15H52.57ZM157.29 128 216 74.18v107.64Z",
    "CaretUpBold": "M216.49 168.49a12 12 0 0 1-17 0L128 97l-71.51 71.49a12 12 0 0 1-17-17l80-80a12 12 0 0 1 17 0l80 80a12 12 0 0 1 0 17",
    "ClockCounterClockwise": "M136 80v43.47l36.12 21.67a8 8 0 0 1-8.24 13.72l-40-24A8 8 0 0 1 120 128V80a8 8 0 0 1 16 0m-8-48a95.44 95.44 0 0 0-67.92 28.15C52.81 67.51 46.35 74.59 40 82V64a8 8 0 0 0-16 0v40a8 8 0 0 0 8 8h40a8 8 0 0 0 0-16H49c7.15-8.42 14.27-16.35 22.39-24.57a80 80 0 1 1 1.66 114.75 8 8 0 1 0-11 11.64A96 96 0 1 0 128 32",
    "Trash": "M216 48h-40v-8a24 24 0 0 0-24-24h-48a24 24 0 0 0-24 24v8H40a8 8 0 0 0 0 16h8v144a16 16 0 0 0 16 16h128a16 16 0 0 0 16-16V64h8a8 8 0 0 0 0-16M96 40a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8v8H96Zm96 168H64V64h128Zm-80-104v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0m48 0v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0",
    "Keyboard": "M224 48H32a16 16 0 0 0-16 16v128a16 16 0 0 0 16 16h192a16 16 0 0 0 16-16V64a16 16 0 0 0-16-16m0 144H32V64h192zm-16-64a8 8 0 0 1-8 8H56a8 8 0 0 1 0-16h144a8 8 0 0 1 8 8m0-32a8 8 0 0 1-8 8H56a8 8 0 0 1 0-16h144a8 8 0 0 1 8 8M72 160a8 8 0 0 1-8 8h-8a8 8 0 0 1 0-16h8a8 8 0 0 1 8 8m96 0a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8m40 0a8 8 0 0 1-8 8h-8a8 8 0 0 1 0-16h8a8 8 0 0 1 8 8",
    "FileText": "m213.66 82.34-56-56A8 8 0 0 0 152 24H56a16 16 0 0 0-16 16v176a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16V88a8 8 0 0 0-2.34-5.66M160 51.31 188.69 80H160ZM200 216H56V40h88v48a8 8 0 0 0 8 8h48zm-32-80a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8m0 32a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8",
    "UsersThree": "M244.8 150.4a8 8 0 0 1-11.2-1.6A51.6 51.6 0 0 0 192 128a8 8 0 0 1-7.37-4.89 8 8 0 0 1 0-6.22A8 8 0 0 1 192 112a24 24 0 1 0-23.24-30 8 8 0 1 1-15.5-4A40 40 0 1 1 219 117.51a67.94 67.94 0 0 1 27.43 21.68 8 8 0 0 1-1.63 11.21M190.92 212a8 8 0 1 1-13.84 8 57 57 0 0 0-98.16 0 8 8 0 1 1-13.84-8 72.06 72.06 0 0 1 33.74-29.92 48 48 0 1 1 58.36 0A72.06 72.06 0 0 1 190.92 212M128 176a32 32 0 1 0-32-32 32 32 0 0 0 32 32m-56-56a8 8 0 0 0-8-8 24 24 0 1 1 23.24-30 8 8 0 1 0 15.5-4A40 40 0 1 0 37 117.51a67.94 67.94 0 0 0-27.4 21.68 8 8 0 1 0 12.8 9.61A51.6 51.6 0 0 1 64 128a8 8 0 0 0 8-8",
    "Flag": "M42.76 50A8 8 0 0 0 40 56v168a8 8 0 0 0 16 0v-44.23c26.79-21.16 49.87-9.75 76.45 3.41 16.4 8.11 34.06 16.85 53 16.85 13.93 0 28.54-4.75 43.82-18a8 8 0 0 0 2.76-6V56a8 8 0 0 0-13.27-6c-28 24.23-51.72 12.49-79.21-1.12C111.07 34.76 78.78 18.79 42.76 50M216 172.25c-26.79 21.16-49.87 9.74-76.45-3.41-25-12.35-52.81-26.13-83.55-8.4V59.79c26.79-21.16 49.87-9.75 76.45 3.4 25 12.35 52.82 26.13 83.55 8.4Z",
    "Scales": "m239.43 133-32-80a8 8 0 0 0-9.16-4.84L136 62V40a8 8 0 0 0-16 0v25.58L54.26 80.19A8 8 0 0 0 48.57 85v.06l-32 79.94a7.9 7.9 0 0 0-.57 3c0 23.31 24.54 32 40 32s40-8.69 40-32a7.9 7.9 0 0 0-.57-3L66.92 93.77 120 82v126h-16a8 8 0 0 0 0 16h48a8 8 0 0 0 0-16h-16V78.42l51-11.32-26.43 65.9a7.9 7.9 0 0 0-.57 3c0 23.31 24.54 32 40 32s40-8.69 40-32a7.9 7.9 0 0 0-.57-3M56 184c-7.53 0-22.76-3.61-23.93-14.64L56 109.54l23.93 59.82C78.76 180.39 63.53 184 56 184m144-32c-7.53 0-22.76-3.61-23.93-14.64L200 77.54l23.93 59.82C222.76 148.39 207.53 152 200 152",
    "ArrowSquareOut": "M224 104a8 8 0 0 1-16 0V59.32l-66.33 66.34a8 8 0 0 1-11.32-11.32L196.68 48H152a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8Zm-40 24a8 8 0 0 0-8 8v72H48V80h72a8 8 0 0 0 0-16H48a16 16 0 0 0-16 16v128a16 16 0 0 0 16 16h128a16 16 0 0 0 16-16v-72a8 8 0 0 0-8-8",
    "CircleHalf": "M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m8 16.37a86.4 86.4 0 0 1 16 3v169.3a86.4 86.4 0 0 1-16 3Zm32 9.26a87.8 87.8 0 0 1 16 10.54v135.66a87.8 87.8 0 0 1-16 10.54ZM40 128a88.11 88.11 0 0 1 80-87.63v175.26A88.11 88.11 0 0 1 40 128m160 50.54V77.46a87.82 87.82 0 0 1 0 101.08",
    "ArrowBendUpLeft": "M232 200a8 8 0 0 1-16 0 88.1 88.1 0 0 0-88-88H51.31l34.35 34.34a8 8 0 0 1-11.32 11.32l-48-48a8 8 0 0 1 0-11.32l48-48a8 8 0 0 1 11.32 11.32L51.31 96H128a104.11 104.11 0 0 1 104 104",
    "ArrowClockwiseBold": "M244 56v48a12 12 0 0 1-12 12h-48a12 12 0 1 1 0-24h17.1l-19-17.38c-.13-.12-.26-.24-.38-.37A76 76 0 1 0 127 204h1a75.53 75.53 0 0 0 52.15-20.72 12 12 0 0 1 16.49 17.45A99.45 99.45 0 0 1 128 228h-1.37a100 100 0 1 1 71.88-170.94L220 76.72V56a12 12 0 0 1 24 0",
    "UserPlus": "M256 136a8 8 0 0 1-8 8h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1 0-16h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 8 8m-57.87 58.85a8 8 0 0 1-12.26 10.3C165.75 181.19 138.09 168 108 168s-57.75 13.19-77.87 37.15a8 8 0 0 1-12.25-10.3c14.94-17.78 33.52-30.41 54.17-37.17a68 68 0 1 1 71.9 0c20.65 6.76 39.23 19.39 54.18 37.17M108 152a52 52 0 1 0-52-52 52.06 52.06 0 0 0 52 52",
    "UploadSimple": "M224 144v64a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8v-64a8 8 0 0 1 16 0v56h160v-56a8 8 0 0 1 16 0M93.66 77.66 120 51.31V144a8 8 0 0 0 16 0V51.31l26.34 26.35a8 8 0 0 0 11.32-11.32l-40-40a8 8 0 0 0-11.32 0l-40 40a8 8 0 0 0 11.32 11.32",
    "Eye": "M247.31 124.76c-.35-.79-8.82-19.58-27.65-38.41C194.57 61.26 162.88 48 128 48S61.43 61.26 36.34 86.35C17.51 105.18 9 124 8.69 124.76a8 8 0 0 0 0 6.5c.35.79 8.82 19.57 27.65 38.4C61.43 194.74 93.12 208 128 208s66.57-13.26 91.66-38.34c18.83-18.83 27.3-37.61 27.65-38.4a8 8 0 0 0 0-6.5M128 192c-30.78 0-57.67-11.19-79.93-33.25A133.5 133.5 0 0 1 25 128a133.3 133.3 0 0 1 23.07-30.75C70.33 75.19 97.22 64 128 64s57.67 11.19 79.93 33.25A133.5 133.5 0 0 1 231.05 128c-7.21 13.46-38.62 64-103.05 64m0-112a48 48 0 1 0 48 48 48.05 48.05 0 0 0-48-48m0 80a32 32 0 1 1 32-32 32 32 0 0 1-32 32",
    "Lightning": "M215.79 118.17a8 8 0 0 0-5-5.66L153.18 90.9l14.66-73.33a8 8 0 0 0-13.69-7l-112 120a8 8 0 0 0 3 13l57.63 21.61-14.62 73.25a8 8 0 0 0 13.69 7l112-120a8 8 0 0 0 1.94-7.26M109.37 214l10.47-52.38a8 8 0 0 0-5-9.06L62 132.71l84.62-90.66-10.46 52.38a8 8 0 0 0 5 9.06l52.8 19.8Z",
    "Quotes": "M100 56H40a16 16 0 0 0-16 16v64a16 16 0 0 0 16 16h60v8a32 32 0 0 1-32 32 8 8 0 0 0 0 16 48.05 48.05 0 0 0 48-48V72a16 16 0 0 0-16-16m0 80H40V72h60Zm116-80h-60a16 16 0 0 0-16 16v64a16 16 0 0 0 16 16h60v8a32 32 0 0 1-32 32 8 8 0 0 0 0 16 48.05 48.05 0 0 0 48-48V72a16 16 0 0 0-16-16m0 80h-60V72h60Z",
    "At": "M128 24a104 104 0 0 0 0 208c21.51 0 44.1-6.48 60.43-17.33a8 8 0 0 0-8.86-13.33C166 210.38 146.21 216 128 216a88 88 0 1 1 88-88c0 26.45-10.88 32-20 32s-20-5.55-20-32V88a8 8 0 0 0-16 0v4.26a48 48 0 1 0 5.93 65.1c6 12 16.35 18.64 30.07 18.64 22.54 0 36-17.94 36-48A104.11 104.11 0 0 0 128 24m0 136a32 32 0 1 1 32-32 32 32 0 0 1-32 32",
    "ListChecks": "M224 128a8 8 0 0 1-8 8h-88a8 8 0 0 1 0-16h88a8 8 0 0 1 8 8m-96-56h88a8 8 0 0 0 0-16h-88a8 8 0 0 0 0 16m88 112h-88a8 8 0 0 0 0 16h88a8 8 0 0 0 0-16M82.34 42.34 56 68.69 45.66 58.34a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32m0 64L56 132.69l-10.34-10.35a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32m0 64L56 196.69l-10.34-10.35a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32",
    "Warning": "M236.8 188.09 149.35 36.22a24.76 24.76 0 0 0-42.7 0L19.2 188.09a23.51 23.51 0 0 0 0 23.72A24.35 24.35 0 0 0 40.55 224h174.9a24.35 24.35 0 0 0 21.33-12.19 23.51 23.51 0 0 0 .02-23.72m-13.87 15.71a8.5 8.5 0 0 1-7.48 4.2H40.55a8.5 8.5 0 0 1-7.48-4.2 7.59 7.59 0 0 1 0-7.72l87.45-151.87a8.75 8.75 0 0 1 15 0l87.45 151.87a7.59 7.59 0 0 1-.04 7.72M120 144v-40a8 8 0 0 1 16 0v40a8 8 0 0 1-16 0m20 36a12 12 0 1 1-12-12 12 12 0 0 1 12 12",
    "Lightbulb": "M176 232a8 8 0 0 1-8 8H88a8 8 0 0 1 0-16h80a8 8 0 0 1 8 8m40-128a87.55 87.55 0 0 1-33.64 69.21A16.24 16.24 0 0 0 176 186v6a16 16 0 0 1-16 16H96a16 16 0 0 1-16-16v-6a16 16 0 0 0-6.23-12.66A87.59 87.59 0 0 1 40 104.49C39.74 56.83 78.26 17.14 125.88 16A88 88 0 0 1 216 104m-16 0a72 72 0 0 0-73.74-72c-39 .92-70.47 33.39-70.26 72.39a71.65 71.65 0 0 0 27.64 56.3A32 32 0 0 1 96 186v6h64v-6a32.15 32.15 0 0 1 12.47-25.35A71.65 71.65 0 0 0 200 104m-16.11-9.34a57.6 57.6 0 0 0-46.56-46.55 8 8 0 0 0-2.66 15.78c16.57 2.79 30.63 16.85 33.44 33.45A8 8 0 0 0 176 104a9 9 0 0 0 1.35-.11 8 8 0 0 0 6.54-9.23",
    "CalendarDots": "M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-68-76a12 12 0 1 1-12-12 12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12 12 12 0 0 1 12 12m-88 40a12 12 0 1 1-12-12 12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12 12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12 12 12 0 0 1 12 12",
    "SquaresFour": "M104 40H56a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 64H56V56h48zm96-64h-48a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 64h-48V56h48zm-96 32H56a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16m0 64H56v-48h48zm96-64h-48a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16m0 64h-48v-48h48z",
    "Plus": "M224 128a8 8 0 0 1-8 8h-80v80a8 8 0 0 1-16 0v-80H40a8 8 0 0 1 0-16h80V40a8 8 0 0 1 16 0v80h80a8 8 0 0 1 8 8",
    "Info": "M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88 88.1 88.1 0 0 1-88 88m16-40a8 8 0 0 1-8 8 16 16 0 0 1-16-16v-40a8 8 0 0 1 0-16 16 16 0 0 1 16 16v40a8 8 0 0 1 8 8m-32-92a12 12 0 1 1 12 12 12 12 0 0 1-12-12",
    "ThumbsUp": "M234 80.12A24 24 0 0 0 216 72h-56V56a40 40 0 0 0-40-40 8 8 0 0 0-7.16 4.42L75.06 96H32a16 16 0 0 0-16 16v88a16 16 0 0 0 16 16h172a24 24 0 0 0 23.82-21l12-96A24 24 0 0 0 234 80.12M32 112h40v88H32Zm191.94-15-12 96a8 8 0 0 1-7.94 7H88v-94.11l36.71-73.43A24 24 0 0 1 144 56v24a8 8 0 0 0 8 8h64a8 8 0 0 1 7.94 9",
    "FolderSimple": "M216 72h-85.33l-27.74-20.8a16.12 16.12 0 0 0-9.6-3.2H40a16 16 0 0 0-16 16v136a16 16 0 0 0 16 16h176.89A15.13 15.13 0 0 0 232 200.89V88a16 16 0 0 0-16-16m0 128H40V64h53.33l29.87 22.4A8 8 0 0 0 128 88h88Z",
    "TreeStructure": "M160 112h48a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16h-48a16 16 0 0 0-16 16v16h-16a24 24 0 0 0-24 24v32H72v-8a16 16 0 0 0-16-16H24a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h32a16 16 0 0 0 16-16v-8h32v32a24 24 0 0 0 24 24h16v16a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16h-48a16 16 0 0 0-16 16v16h-16a8 8 0 0 1-8-8V88a8 8 0 0 1 8-8h16v16a16 16 0 0 0 16 16M56 144H24v-32h32zm104 16h48v48h-48Zm0-112h48v48h-48Z",
    "ArrowsClockwiseBold": "M228 48v48a12 12 0 0 1-12 12h-48a12 12 0 0 1 0-24h19l-7.8-7.8a75.55 75.55 0 0 0-53.32-22.26h-.43a75.5 75.5 0 0 0-53.06 21.63 12 12 0 1 1-16.78-17.16 99.38 99.38 0 0 1 69.87-28.47h.52a99.42 99.42 0 0 1 70.2 29.29L204 67V48a12 12 0 0 1 24 0m-44.39 132.43a75.5 75.5 0 0 1-53.09 21.63h-.43a75.55 75.55 0 0 1-53.32-22.26L69 172h19a12 12 0 0 0 0-24H40a12 12 0 0 0-12 12v48a12 12 0 0 0 24 0v-19l7.8 7.8a99.42 99.42 0 0 0 70.2 29.26h.56a99.38 99.38 0 0 0 69.87-28.47 12 12 0 0 0-16.78-17.16Z",
    "ArrowElbowDownLeftBold": "M204 32v144a12 12 0 0 1-12 12H77l27.52 27.51a12 12 0 0 1-17 17l-48-48a12 12 0 0 1 0-17l48-48a12 12 0 1 1 17 17L77 164h103V32a12 12 0 0 1 24 0",
    "ImageSquare": "M208 32H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M48 48h160v77.38l-24.69-24.7a16 16 0 0 0-22.62 0L53.37 208H48Zm160 160H76l96-96 36 36zM96 120a24 24 0 1 0-24-24 24 24 0 0 0 24 24m0-32a8 8 0 1 1-8 8 8 8 0 0 1 8-8",
    "Path": "M200 168a32.06 32.06 0 0 0-31 24H72a32 32 0 0 1 0-64h96a40 40 0 0 0 0-80H72a8 8 0 0 0 0 16h96a24 24 0 0 1 0 48H72a48 48 0 0 0 0 96h97a32 32 0 1 0 31-40m0 48a16 16 0 1 1 16-16 16 16 0 0 1-16 16",
    "Stack": "M230.91 172a8 8 0 0 1-2.91 10.91l-96 56a8 8 0 0 1-8.06 0l-96-56A8 8 0 0 1 36 169.09l92 53.65 92-53.65a8 8 0 0 1 10.91 2.91M220 121.09l-92 53.65-92-53.65a8 8 0 0 0-8 13.82l96 56a8 8 0 0 0 8.06 0l96-56a8 8 0 1 0-8.06-13.82M24 80a8 8 0 0 1 4-6.91l96-56a8 8 0 0 1 8.06 0l96 56a8 8 0 0 1 0 13.82l-96 56a8 8 0 0 1-8.06 0l-96-56A8 8 0 0 1 24 80m23.88 0L128 126.74 208.12 80 128 33.26Z"
  });

  // kit/sheets-states/parts.mjs
  var inPanel = () => ({ phone: env.width - 40, tablet: 420 })[env.size] ?? 380;
  var sheet = ({ title, plain: plain2, mark = "", back, sub = "", more: more2, body, foot = "", cls = "" }) => `<div class="scrim" data-close></div><section class="panel ${cls}" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${(plain2 ?? title).replace(/<[^>]+>/g, "").replace(/"/g, "&quot;")}" tabindex="-1">${phone() ? '<i class="grab" aria-hidden="true"></i>' : ""}<header class="phd">${back ? `<button class="sq" style="margin:-10px;margin-inline-end:-4px" data-do="${back[0]}" data-key="${back[0]}" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon("CaretLeftBold", { flip: true })}</button>` : mark ? `<span class="pmk">${mark}</span>` : ""}<span class="grow"><h2 class="t-name" tabindex="-1">${title}</h2>${sub ? `<span class="t-note mute" style="display:block;margin-top:2px">${sub}</span>` : ""}</span>${more2 ? `<button class="sq" data-menu="more" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button>` : ""}<button class="sq x" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>${more2 ? `<div class="menu" id="more" role="menu" hidden>${more2}</div>` : ""}`;
  var fold = (key2, name, value, open2, body = "") => `<div class="fold1"><button class="foldrow" data-do="fold:${key2}" data-key="fold:${key2}" aria-expanded="${!!open2}"${open2 ? ` aria-controls="f-${key2}"` : ""}><span class="m5">${name}</span><span class="t-note mute val">${open2 ? "" : value}</span>${icon("CaretDownBold", { size: 14, cls: open2 ? "up" : "" })}</button>${open2 ? `<div class="foldin" id="f-${key2}">${body}</div>` : ""}</div>`;
  var fact = (name, value, to) => `<div class="fact1"><span class="t-note mute">${name}</span>${to ? `<button class="val1" data-do="${to}" data-key="${to}"><span class="m5">${value}</span>${icon("CaretDownBold", { size: 12, cls: "mute" })}</button>` : `<span class="m5 val1">${value}</span>`}</div>`;
  var seats = (name, all, chosen, label2, other) => `<div class="seats"><div role="radiogroup" aria-label="${label2}" style="display:contents">${all.map(([id, ini, who, side2 = "us"], i) => `<button role="radio" aria-checked="${chosen === id}" tabindex="${chosen === id || !chosen && i === 0 ? 0 : -1}" data-do="${name}:${id}" data-key="${name}:${id}" class="seat"><span class="ring1">${face(ini, side2 === "you" ? "us" : side2, "medium")}<span class="tk">${icon("CheckBold", { size: 11 })}</span></span><span class="t-small">${typed(who)}</span></button>`).join("")}</div>${other ? `<button class="seat" data-do="none"><span class="ring1"><span class="face more1" style="--s:48px">${icon("PlusBold", { size: 18 })}</span></span><span class="t-small">${other}</span></button>` : ""}</div>`;
  var writing = ({ label: label2, hint, send, to = "none", ask, attach, name = "say" }) => `<label class="field wbox"><span class="sr">${label2}</span><textarea rows="1" data-write data-field="${name}" placeholder="${hint ?? label2}"${ask ? " data-ask" : ""}></textarea>${attach ? `<button class="sq" data-do="none" aria-label="${L("Attach a file or a photo", "إرفاق ملف أو صورة")}">${icon("Paperclip")}</button>` : ""}<button class="sq send" data-do="${to}" aria-label="${send}" aria-disabled="true">${icon("ArrowUpBold", { size: 18 })}</button></label>`;
  var toggle = (words2, note2, on, to) => `<button class="swrow" role="switch" aria-checked="${!!on}" data-do="${to}" data-key="${to}"><span class="grow"><span class="m5 bal" style="display:block">${words2}</span>${note2 ? `<span class="t-note mute" style="display:block">${note2}</span>` : ""}</span><span class="sw" aria-hidden="true"><i></i></span></button>`;
  var busy = (words2, o = {}) => `<button class="btn go busy${o.wide ? " wide" : ""}" aria-disabled="false" aria-busy="true" data-key="busy"><i class="spin" aria-hidden="true"></i>${words2}</button>`;
  var notYet = (words2, why, o = {}) => `<button class="btn${o.wide ? " wide" : ""}" aria-disabled="true"${why ? ' aria-describedby="why"' : ""} data-do="${o.to ?? "none"}" data-key="${o.to ?? "notyet"}">${words2}</button>${why ? `<span class="t-note mute" id="why">${why}</span>` : ""}`;
  var unsaved = (words2, why) => `<p class="unsaved" role="alert">${icon("WarningCircleFill", { size: 18, cls: "latew" })}<span><b class="b">${words2}</b> <span class="mute">${why}</span></span></p>`;
  var area = (label2, value, o = {}) => `<label style="display:block">${label2 ? `<span class="t-note b" style="display:block;margin-bottom:6px">${label2}</span>` : ""}<span class="field area${o.error ? " bad" : ""}"><textarea rows="${o.rows ?? 2}" style="--rows:${o.rows ?? 2}"${attrs({ placeholder: o.hint, "data-field": o.name, "aria-label": label2 ? null : o.hint, "data-ask": o.first, lang: value ? "en" : null, dir: value ? "ltr" : null })}>${value ?? ""}</textarea></span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;
  var grows = (o) => env.scale >= 1.6 && o.value && !o.type && !o.own;
  var input = (o = {}) => grows(o) ? `<textarea rows="1" class="in1"${attrs({ placeholder: o.hint, "data-field": o.name, "aria-invalid": o.bad ? "true" : null, "aria-label": o.label, lang: "en", dir: "ltr", readonly: o.fixed })}>${o.value}</textarea>` : `<input${attrs({ value: o.value, placeholder: o.hint, "data-field": o.name, type: o.type, inputmode: o.mode, "aria-invalid": o.bad ? "true" : null, "aria-label": o.label, "data-ask": o.first, lang: o.value && !o.own ? "en" : null, dir: o.value && !o.own ? "ltr" : null, readonly: o.fixed, autocomplete: "off" })}>`;
  var FAR = 365;
  var FIRST2 = day(TODAY) + 1;
  var within2 = (n) => Math.min(day(TODAY) + FAR, Math.max(FIRST2, n));
  var typedDay = (words2) => {
    const m = /(\d{1,2})\s+(\S+?)(?:\s+(\d{4}))?\s*$/.exec(words2.trim().replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    if (!m) return null;
    const at2 = Array.from({ length: 12 }, (_, i) => date(`2027-${String(i + 1).padStart(2, "0")}-01`).replace(/^\D*1\s*/, "").trim().toLowerCase()).findIndex((n) => n.startsWith(m[2].toLowerCase().slice(0, 9)) && m[2].length > 2);
    return at2 < 0 ? null : `${m[3] ?? TODAY.slice(0, 4)}-${String(at2 + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  };
  var saidDay = (v, first) => v ? `${weekday(v)} ${date(v)}` : first ?? L("No day yet", "بلا موعد");
  var givenDay = (s2, key2, { notes = [], w = inPanel(), label: label2, first } = {}) => {
    const typing2 = s2[`${key2}Typed`];
    const error = s2[`${key2}Wrong`] ? L("Give tomorrow or a later day", "يُختار الغد أو يوم بعده") : "";
    const v = s2[key2];
    const step2 = (by, words2, ic2, off) => `<button class="sq ring" data-do="dayby:${key2}/${by}" data-key="${key2}${by}" aria-label="${words2}"${off ? ' aria-disabled="true"' : ""}>${icon(ic2, { size: 16, flip: true })}</button>`;
    const under = error ? `<span class="latew" role="alert"><b class="b">${error}</b></span>` : v ? `${weekday(v)}${L(", ", "، ")}${L(`in ${days(between(TODAY, v))}`, `بعد ${daysOf(between(TODAY, v))}`)}` : L("Drag the days, or press one", "يُختار اليوم بالسحب أو بالضغط عليه");
    return `<div class="given"><div class="grow">${typing2 ? `<span class="field dayf${error ? " bad" : ""}">${input({ value: s2.typed?.[key2] ?? date(v ?? iso(FIRST2)), name: key2, label: label2, own: true, bad: !!error })}</span>` : `<button class="dayin t-title nb" data-do="typeday:${key2}" data-key="typeday:${key2}" aria-label="${saidDay(v, first)}. ${L("Type a date", "كتابة الموعد")}"${v ? "" : ' style="color:var(--mute)"'}>${v ? date(v) : first ?? L("No day yet", "بلا موعد")}</button>`}<p class="t-note mute">${under}</p></div>${step2(-1, L("A day back", "يوم إلى الوراء"), "CaretLeftBold", !v || day(v) <= FIRST2)}${step2(1, L("A day on", "يوم إلى الأمام"), "CaretRightBold")}</div>
  <div class="ruler" data-ruler="${key2}" tabindex="0" role="slider" aria-label="${label2}" aria-valuemin="1" aria-valuemax="${FAR}" aria-valuenow="${v ? between(TODAY, v) : 1}" aria-valuetext="${saidDay(v, first)}" data-key="ruler:${key2}">${ruler(w, { value: v, centre: v ?? s2[`${key2}At`], today: TODAY, notes })}</div>
  <div class="acts">${act(typing2 ? L("Choose on the days", "الاختيار من الأيام") : L("Type a date", "كتابة الموعد"), typing2 ? `untype:${key2}` : `typeday:${key2}`, { sm: true })}</div>`;
  };
  var grip = null;
  var redrawing = false;
  var rulerListen = {
    pointerdown: (e, a) => {
      const el = e.target.closest?.("[data-ruler]");
      if (!el) return;
      const key2 = el.dataset.ruler;
      const v = a.state[key2] ?? a.state[`${key2}At`];
      grip = { el, key: key2, x: e.clientX, c: v ? day(v) : rulerRest(el.clientWidth, TODAY), moved: false };
    },
    pointermove: (e, a) => {
      if (!grip) return;
      const by = Math.round((grip.x - e.clientX) * (env.rtl ? -1 : 1) / rulerPitch());
      if (!by && !grip.moved) return;
      grip.moved = true;
      const at2 = iso(within2(grip.c + by));
      a.state[`${grip.key}At`] = at2;
      grip.el.innerHTML = ruler(grip.el.clientWidth, { value: at2, centre: at2, today: TODAY });
    },
    pointerup: (e, a) => {
      if (!grip) return;
      const { el, key: key2, c, moved } = grip;
      grip = null;
      const r = el.getBoundingClientRect();
      a.state[key2] = moved ? a.state[`${key2}At`] : iso(within2(c + (env.rtl ? -1 : 1) * Math.round((e.clientX - r.left - r.width / 2) / rulerPitch())));
      settled(a, key2);
      a.render();
      document.querySelector(`[data-ruler="${key2}"]`)?.focus({ preventScroll: true });
    },
    change: (e, a) => {
      const key2 = e.target.dataset?.field;
      if (redrawing || !key2 || !document.querySelector(`[data-ruler="${key2}"]`)) return;
      const d = typedDay(e.target.value);
      const good = d && day(d) >= FIRST2;
      const stays = document.activeElement === e.target;
      if (good && a.state[key2] === d && !stays) return;
      a.state[key2] = good ? d : null;
      a.state[`${key2}Wrong`] = !good;
      if (good) {
        a.state[`${key2}Typed`] = false;
        delete a.state.typed[key2];
      }
      a.render();
      if (stays) document.querySelector(good ? `[data-key="typeday:${key2}"]` : `[data-field="${key2}"]`)?.focus({ preventScroll: true });
      a.tell(good ? saidDay(d) : L("Give tomorrow or a later day", "يُختار الغد أو يوم بعده"));
    }
  };
  var typeAlong = (e, a) => {
    const key2 = e.target.dataset?.field;
    if (!key2 || !document.querySelector(`[data-ruler="${key2}"]`)) return;
    const d = typedDay(e.target.value);
    const v = d && day(d) >= FIRST2 ? d : null;
    if (v === (a.state[key2] ?? null) && !a.state[`${key2}Wrong`]) return;
    const at2 = e.target.selectionStart;
    a.state[key2] = v;
    a.state[`${key2}Wrong`] = false;
    redrawing = true;
    a.render();
    redrawing = false;
    const f2 = document.querySelector(`[data-field="${key2}"]`);
    f2?.focus({ preventScroll: true });
    f2?.setSelectionRange(at2, at2);
  };
  var settled = (a, key2) => {
    a.state[`${key2}Wrong`] = false;
    a.state[`${key2}Typed`] = false;
    if (a.state.typed) delete a.state.typed[key2];
  };
  var rulerKeys = (e, a) => {
    const el = e.target.closest?.("[data-ruler]");
    if (!el) return false;
    const key2 = el.dataset.ruler;
    const now = day(a.state[key2] ?? TODAY);
    const dir = env.rtl ? -1 : 1;
    const to = { ArrowRight: now + dir, ArrowLeft: now - dir, ArrowUp: now + 1, ArrowDown: now - 1, PageUp: now + 7, PageDown: now - 7, Home: FIRST2, End: day(TODAY) + FAR }[e.key];
    if (!to) return false;
    e.preventDefault();
    settled(a, key2);
    a.state[key2] = iso(within2(to));
    a.render();
    return true;
  };
  var rulerOn = {
    dayis: (v, a) => {
      const [key2, d] = v.split("/");
      a.state[`${key2}Other`] = d === "other";
      if (d !== "other") {
        settled(a, key2);
        a.state[key2] = d;
      }
      a.render();
      if (d === "other") document.querySelector(`[data-ruler="${key2}"]`)?.scrollIntoView({ block: "center" });
    },
    dayby: (v, a) => {
      const [key2, by] = v.split("/");
      settled(a, key2);
      a.state[key2] = iso(within2(day(a.state[key2] ?? TODAY) + Number(by)));
      a.render();
      a.tell(saidDay(a.state[key2]));
    },
    typeday: (key2, a) => {
      a.state[`${key2}Typed`] = true;
      a.render();
      document.querySelector(`[data-field="${key2}"]`)?.focus();
    },
    untype: (key2, a) => {
      settled(a, key2);
      a.render();
      document.querySelector(`[data-ruler="${key2}"]`)?.focus({ preventScroll: true });
    }
  };

  // kit/sheets-states/draw.mjs
  function projectLine(w, { start, due, likely, cal, today = TODAY }) {
    const X = scale(day(cal[0]), day(cal[1]), 1, w - 8);
    const c = X.at(day(due));
    const l = X.at(day(likely));
    const xt = X.at(day(today));
    const over2 = l > c;
    const y = 11;
    const g = path(`M${xt} ${y}H${over2 ? c - 6 : l - 7}`, { line: "var(--planned)", w: 1.5 }) + (over2 ? path(`M${c + 8} ${y}H${l - 8}`, { line: "var(--late)", w: 2.5, dash: "5 4" }) : path(`M${l + 7} ${y}H${c - 7}`, { line: "var(--planned)", w: 1.5 })) + bar(X.at(day(start)), xt, y, { h: 5 }) + landing(l, y, { r: 5.5, w: 1.75, tone: over2 ? "var(--late)" : "var(--ink)" }) + milestone("open", c, y, 5.5) + vline(xt, 1, 21, { line: "var(--today)", w: 2.5, cap: "round" });
    return wrap(w, g);
  }
  var calAt = (w, cal, d = TODAY) => scale(day(cal[0]), day(cal[1]), 1, w - 8).at(day(d));
  var wrap = (w, g) => `<svg width="${w}" height="22" viewBox="0 0 ${w} 22" class="${env.rtl ? "turned" : ""}" aria-hidden="true">${g}</svg>`;
  function place({ l, i, w, most: most2 = 60, act: act2 = "rrate", high, said: said2 }) {
    const s2 = small();
    const up2 = L("Likelihood", "الاحتمال");
    const ends = [LIKELY.at(-1), LIKELY[0], IMPACT[0], IMPACT.at(-1)].map((x) => Array.isArray(x) ? L(...x) : x);
    const side2 = Math.max(widthOf(up2, { size: 13, weight: 600 }), widthOf(ends[0], { size: 13 }), widthOf(ends[1], { size: 13 })) + 16;
    const fits = (w - side2) / 5 >= 44;
    const top = L(`${ends[0]} at the top`, `${ends[0]} في الأعلى`);
    const two = widthOf(`${up2} `, { size: 13, weight: 600 }) + widthOf(top, { size: 13 }) > w;
    const g = fits ? side2 : 0;
    const t = fits ? 0 : (two ? 2 : 1) * s2 + 8;
    const C2 = Math.min(most2, Math.floor((w - g) / 5));
    const S2 = 5 * C2;
    const X = (n) => g + (n - 0.5) * C2;
    const Y = (n) => t + S2 - (n - 0.5) * C2;
    const labels = [];
    const words2 = (x, y, html, ww, a, mid) => labels.push(label(x, y, `<span class="t-small nb">${html}</span>`, { w: ww, a, mid }));
    let svg = path(`M${g + 2 * C2} ${t + 1}V${t + 2 * C2}H${g + 3 * C2}V${t + 3 * C2}H${g + S2 - 1}`, { line: "var(--control)", w: 1.5, dash: "3 3" }) + path(`M${g + 1} ${t}V${t + S2 - 1}H${g + S2}`, { line: "var(--planned)", w: 1.5 });
    if (fits) {
      words2(g - 8, Y(5), `<span class="mute">${ends[0]}</span>`, side2, "end", true);
      words2(g - 8, Y(3), `<b class="b">${up2}</b>`, side2, "end", true);
      words2(g - 8, Y(1), `<span class="mute">${ends[1]}</span>`, side2, "end", true);
    } else words2(0, 0, `<b class="b">${up2}</b>${two ? "<br>" : " "}<span class="mute">${top}</span>`, w, "start");
    words2(g, t + S2 + 6, `<span class="mute">${ends[2]}</span>`, S2 / 2, "start");
    words2(g + S2 / 2, t + S2 + 6, `<b class="b">${L("Impact", "الأثر")}</b>`, 80 * env.scale, "mid");
    words2(g + S2, t + S2 + 6, `<span class="mute">${ends[3]}</span>`, S2 / 2, "end");
    const hot = L("Needs attention", "بحاجة إلى انتباه");
    const hw = widthOf(hot, { size: 13 }) + 12;
    if (!l && hw < 3 * C2) words2(g + 3.5 * C2, t + C2, `<span class="mute">${hot}</span>`, hw, "mid", true);
    for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) {
      svg += a === l && b === i ? stoneAt(high ? "risk" : "open", X(b), Y(a) + 9, 1.35) : dot(X(b), Y(a), 2.25, { fill: "var(--planned)" });
      if (act2) labels.push(`<button class="lb hot" style="inset-inline-start:${X(b) - C2 / 2}px;top:${Y(a) - C2 / 2}px;width:${C2}px;height:${C2}px;border-radius:12px" data-do="${act2}:${a}.${b}" tabindex="-1" aria-hidden="true"></button>`);
    }
    return frame({ w: g + S2, h: t + S2 + s2 + 8, svg, labels, alt: said2 });
  }

  // kit/sheets-states/moments.mjs
  var WHO = { layla: ["LH", "Layla Haddad", "layla@sarab.example"], yousef: ["YK", "Yousef Karim", "yousef@sarab.example"], omar: ["OS", "Omar Saleh", "omar@sarab.example"] };
  var up = (html) => html.replace(/href="(today|plan|rehearsal|risks|report)\.html/g, 'href="../$1.html');
  var PROJECTS = () => {
    const due = (d) => L(`${shortDate(d)} in the contract`, `${shortDate(d)} في العقد`);
    return [
      { name: NAME, here: true, state: "risk", word: L("At risk", "معرّض للخطر"), line: { start: "2027-01-10", due: GOLIVE.due, likely: GOLIVE.pace }, says: [due(GOLIVE.due), `<span class="latew m5">${L(`${shortDate(GOLIVE.pace)} at the pace so far`, `${shortDate(GOLIVE.pace)} بالوتيرة الحالية`)}</span>`] },
      { name: "Wadi Ghaim refill app", state: "done", word: L("On track", "في المسار الصحيح"), line: { start: "2027-01-03", due: "2027-07-29", likely: "2027-07-15" }, says: [L(`${shortDate("2027-07-15")} if the rest goes to plan`, `${shortDate("2027-07-15")} إن سار الباقي حسب الخطة`), due("2027-07-29")] }
    ];
  };
  var switcher = () => {
    const all = PROJECTS();
    const w = Math.min(392, env.width - 16) - 48;
    const cal = [all.map((p) => p.line.start).sort()[0], all.flatMap((p) => [p.line.due, p.line.likely]).sort().at(-1)];
    const x = calAt(w, cal);
    return `<div class="menu wide" id="projects" role="menu" aria-label="${L("Projects", "المشاريع")}" hidden><div class="mcal"><span class="t-small b todayw" aria-hidden="true" style="margin-inline-start:${Math.max(0, x - 19 * env.scale)}px">${L("Today", "اليوم")}</span></div>${all.map((p) => `<a href="#" role="menuitem" class="prow"${p.here ? ' aria-current="true"' : ""}><span class="pl"><span class="nm">${typed(p.name)}</span><span class="t-small m5 end st1">${stone(p.state)}${p.word}</span>${p.here ? icon("CheckBold", { size: 14 }) : ""}</span>${projectLine(w, { ...p.line, cal })}<span class="t-small mute pl"><span>${p.says[0]}</span><span class="end">${p.says[1]}</span></span></a>`).join("")}
  <a href="#" role="menuitem">${icon("ClockCounterClockwise")}<span class="grow">${L("Finished", "المشاريع المنتهية")}</span><span class="t-small mute">1</span></a><hr>
  <a href="#" role="menuitem">${icon("SquaresFour")}${L("All projects", "كل المشاريع")}</a><a href="new-project.html${location.hash.replace(/state=\w+,?/, "")}" role="menuitem">${icon("PlusBold", { size: 18 })}${L("New project", "مشروع جديد")}</a><hr>
  <a href="settings.html#state=project" role="menuitem">${icon("GearSix")}${L("Settings of this project", "إعدادات هذا المشروع")}</a><a href="#" role="menuitem">${icon("Buildings")}${typed("Sarab Systems")}</a></div>`;
  };
  var looks = () => [["auto", L("As the device", "حسب الجهاز")], ["light", L("Light", "فاتح")], ["dark", L("Dark", "داكن")]];
  var account = (who) => {
    const [, name, mail] = WHO[who];
    const row = (on, words2, attr, lang) => `<button role="menuitemradio" aria-checked="${on}" ${on ? 'data-do="none"' : attr}${lang ? ` lang="${lang}"` : ""}><span class="grow">${words2}</span>${on ? icon("CheckBold", { size: 14 }) : ""}</button>`;
    const part2 = (label2, rows2) => `<div role="group" aria-label="${label2}"><p class="t-small mute mhead">${label2}</p>${rows2.join("")}</div>`;
    return `<div class="menu" id="account" role="menu" aria-label="${name}" hidden><div class="mwho"><b class="b">${typed(name)}</b><span class="t-small mute">${typed(mail)}</span></div><hr>
  ${part2(L("Appearance", "المظهر"), looks().map(([k, words2]) => row(env.look === k, words2, k === "auto" ? 'data-do="none"' : "data-look")))}<hr>${part2(L("Language", "اللغة"), [row(env.lang === "en", "English", "data-lang", "en"), row(env.lang === "ar", "العربية", "data-lang", "ar")])}<hr>
  <a href="settings.html" role="menuitem">${icon("GearSix")}${L("Settings", "الإعدادات")}</a><a href="sign-in.html" role="menuitem">${icon("SignOut", { flip: true })}${L("Sign out", "تسجيل الخروج")}</a></div>`;
  };
  function frame2(p, body) {
    asks = p.asks;
    const who = p.who ?? "layla";
    const [ini, name] = WHO[who];
    let bars = shell(p, "").replace(menus(), `${switcher()}${account(who)}`);
    if (who !== "layla") bars = bars.replaceAll(">LH<", `>${ini}<`).replaceAll("LH, Layla Haddad", `${ini}, ${name}`).replace(typed("Layla Haddad"), typed(name));
    bars = bars.replaceAll(" data-deputy", ' data-do="deputy" data-key="deputy"').replace('<button class="find"', '<button class="find" data-do="find" data-key="find"').replace(new RegExp(`<button class="sq" aria-label="${L("Search", "بحث")}"`), (m) => `${m} data-do="find" data-key="find"`);
    if (who !== "layla") bars = bars.replace(new RegExp(`<a [^>]*class="sub[^>]*>(${[L("Contract", "العقد"), L("Budget", "الميزانية"), L("What", "ماذا") + " " + L("if", "لو"), L("Rehearsal room", "غرفة التمرين"), L("Project health", "صحة المشروع"), L("What the sponsor sees", "ما يراه الراعي")].join("|")})[^<]*</a>`, "g"), "");
    if (p.back?.[3]) bars = bars.replace(/href="#"( class="sq" style="margin-inline-start:-14px")/, `href="${p.back[3]}"$1`);
    return up(bars.replace("", body));
  }
  var WAIT = () => {
    const about = L("About", "المهمة المعنية");
    return [
      { id: "issue", kind: L("An issue", "مشكلة"), as: L("an issue", "مشكلة"), words: "The booking flow needs a further design round with the clinicians.", by: L(`${typed("Dana Yassin")}’s check-in, ${date("2027-03-04")}`, `تقدير ${typed("Dana Yassin")}، ${date("2027-03-04")}`), quote: "The booking flow needs <mark>another round</mark> with the clinicians.", facts: () => [[L("Owner", "المسؤول"), typed("Dana Yassin")], [about, typed("UX design and clickable prototype")]] },
      { id: "need", kind: L("A dependency", "اعتمادية"), as: L("a dependency", "اعتمادية"), words: "The interface specification of the hospital information system.", by: L(`${typed("Yousef Karim")}’s comment, ${date("2027-03-08")}`, `تعليق ${typed("Yousef Karim")}، ${date("2027-03-08")}`), quote: "Section 5, the integration design, is half written. It needs <mark>the interface specification of the hospital information system</mark>.", facts: () => [[L("We wait for", "ننتظرها من"), typed("Qamar Health Cluster")], [about, typed("Write the solution design document")]] },
      { id: "lesson", kind: L("A lesson", "درس"), as: L("a lesson", "درسًا"), words: "Solution design accepted was due on 7 March (Annex B, M2) and was not accepted by then.", by: L(`The milestone and ${src("M2")}`, `المعلَم و${src("M2")}`), quote: "", facts: () => [] }
    ];
  };
  var LOG = () => [[L("Today", "اليوم"), [[L("Answered your question about hosting", "إجابة سؤالك عن الاستضافة"), ""], [L("Drafted a progress update for Yousef", "صياغة تحديث عن تقدّم المهمة"), L("Kept 1", "اعتُمد 1")], [L("Drafted the words of a report", "صياغة نص تقرير"), L("Kept 6, dropped 1", "اعتُمد 6 وحُذف 1")], [L("Drafted the registers", "صياغة السجلات"), L("Kept 10, dropped 11", "اعتُمد 10 وحُذف 11")], [L("Gave a second opinion on the charter", "رأي ثانٍ في الميثاق"), L("Kept 2", "اعتُمد 2")], [L("Read the documents", "قراءة المستندات"), L("Kept 40", "اعتُمد 40")]]]];
  var asks = null;
  var PROJECT_ASKS = [["What is late, and what waits on it?", "ما المتأخر، وما الذي ينتظره؟"], ["What does the contract say about delay?", "ماذا يقول العقد عن التأخير؟"]];
  var askFoot = () => `${writing({ label: L("Ask Deputy", "سؤال النائب"), hint: L("Ask about the project", "سؤال عن المشروع"), send: L("Ask", "سؤال"), to: "find:ask", ask: true, name: "askq" })}<p class="t-small mute">${L("Nothing is sent or changed until you approve it.", "لا يُرسل شيء ولا يتغيّر قبل موافقتك.")}</p>`;
  function deputy(s2) {
    const drafts = WAIT();
    const open2 = drafts.find((d) => d.id === s2.draft);
    const settled2 = s2.settled ?? {};
    if (open2) {
      const was = settled2[open2.id];
      return sheet({
        title: open2.kind,
        cls: "dp",
        back: ["draft", L("Deputy", "النائب")],
        body: `${s2.editing ? area("", open2.words, { rows: 4, hint: L("The words", "النص"), name: "draftwords" }) : `<button class="dwords" data-do="edit" data-key="edit"><span class="sr">${L("Change the words", "تعديل النص")}: </span><span class="t-name" lang="en" dir="ltr">${keep(open2.words)}</span>${icon("PencilSimple", { size: 18, cls: "mute" })}</button>`}
      <div class="proof"><p class="t-note mute">${L("From", "من")} ${open2.by}</p>${open2.quote ? `<p class="quote said1" lang="en" dir="ltr">${open2.quote}</p>` : ""}</div>${open2.facts().map(([a, b]) => `<div class="fact1"><span class="t-note mute">${a}</span><button class="val1" data-do="none"><span class="m5">${b}</span>${icon("CaretDownBold", { size: 12, cls: "mute" })}</button></div>`).join("")}`,
        foot: was ? `<div class="acts">${done(was === "yes" ? L(`Recorded as ${open2.as}`, `سُجّلت بوصفها ${open2.as}`) : L("Set aside", "استُبعدت"), `unsettle:${open2.id}`, `settle:${open2.id}/yes settle:${open2.id}/no`)}</div>${nextOf(drafts, settled2, open2)}` : `<div class="acts">${go(L(`Record as ${open2.as}`, `تسجيلها ${open2.as}`), `settle:${open2.id}/yes`)}${act(L("Set aside", "استبعادها"), `settle:${open2.id}/no`)}</div><p class="t-small mute">${L("Deputy drafted this. You record it in your own name.", "صاغها النائب، وتُسجَّل باسمك.")}</p>`
      });
    }
    const left = drafts.filter((d) => !settled2[d.id]);
    const none = s2.nothing || !left.length;
    const n = none ? 0 : left.length + 1;
    const car = icon("CaretRightBold", { size: 14, flip: true, cls: "car" });
    const most2 = 10;
    const list = none ? `<div class="calm">${stone("done")}<p class="t-body m5">${L("Nothing waits for you", "لا شيء ينتظرك")}</p></div>` : `<h3 class="t-note b">${L("Drafted for you", "ما أعدّه النائب لك")} <span class="num">${n}</span></h3><ul class="rows">${left.slice(0, most2).map((d) => `<li><button class="row" data-do="draft:${d.id}" data-key="draft:${d.id}"><span class="grow"><span class="t-small mute" style="display:block">${d.kind}</span><span class="m5 dl" lang="en" dir="ltr">${keep(d.words)}</span></span>${car}</button></li>`).join("")}${left.length > most2 ? `<li>${act(L(`${left.length - most2} more`, `${left.length - most2} غيرها`), "none", { sm: true })}</li>` : ""}<li><a class="row" href="#"><span class="grow"><span class="t-small mute" style="display:block">${L("Second opinion on the charter", "رأي ثانٍ في الميثاق")}</span><span class="m5" style="display:block">${L("3 points to answer", "3 ملاحظات بانتظار الرد")}</span></span>${car}</a></li></ul>`;
    const ask = `<section style="margin-top:26px"><h3 class="t-note b">${asks ? L("Ask about this page", "أسئلة عن هذه الصفحة") : L("Ask about the project", "أسئلة عن المشروع")}</h3><ul class="rows">${(asks ?? PROJECT_ASKS).map(([e, a]) => `<li><button class="row" data-do="find:ask"><span class="grow m5">${L(e, a)}</span>${car}</button></li>`).join("")}</ul></section>`;
    return sheet({ title: L("Deputy", "النائب"), cls: "dp", mark: deputyStone(22), body: `${list}${ask}
    <div style="margin-top:18px">${fold("log", L("What Deputy did", "ما أنجزه النائب"), L("Last today", "آخره اليوم"), s2.fold?.log, `${LOG().map(([d, rows2]) => `<h4 class="t-small mute">${d}</h4><ul class="rows log">${rows2.map(([w, k]) => `<li class="t-note"><span class="grow">${w}</span>${k ? `<span class="mute" style="text-align:end">${k}</span>` : ""}</li>`).join("")}</ul>`).join("")}${act(L("All of it", "السجل كاملًا"), "#", { sm: true })}`)}</div>`, foot: askFoot() });
  }
  var nextOf = (all, settled2, now) => {
    const n = all.find((d) => d !== now && !settled2[d.id]);
    return n ? `<div class="acts">${second(L("Next draft", "المسودة التالية"), `draft:${n.id}`)}</div>` : "";
  };
  var deputyOn = {
    deputy: (_, a, el) => {
      a.state.draft = null;
      a.open(() => deputy(a.state), el);
    },
    draft: (id, a) => {
      a.state.draft = id || null;
      a.state.editing = false;
      if (!a.state.panel) a.open(() => deputy(a.state));
      else a.render();
      document.querySelector(".panel h2")?.focus({ preventScroll: true });
    },
    edit: (_, a) => {
      a.state.editing = true;
      a.render();
      document.querySelector("[data-field=draftwords]")?.focus();
    },
    settle: (v, a) => {
      const [id, how] = v.split("/");
      a.state.settled = { ...a.state.settled, [id]: how };
      a.state.editing = false;
      a.render();
      a.land(`settle:${id}/${how}`);
      a.tell(how === "yes" ? L("Recorded", "سُجّلت") : L("Set aside", "استُبعدت"));
    },
    unsettle: (id, a) => {
      const was = a.state.settled[id];
      a.state.settled = { ...a.state.settled, [id]: null };
      a.render();
      a.land(`settle:${id}/${was}`);
      a.tell(L("Undone", "تُراجع عنه"));
    }
  };
  var hit = (mark, name, says, o = {}) => {
    const on = !!o.on && !phone();
    return `<li role="none"><a class="hit${on ? " on" : ""}" role="option" aria-selected="${on}" href="${o.to ?? "#"}"${o.do ? ` data-do="${o.do}"` : ""}><span class="hm">${mark}</span><span class="grow"><span class="hn${o.quiet ? " quiet" : ""}">${name}</span>${says?.length ? `<span class="t-note mute" style="display:block">${says.filter(Boolean).join(" · ")}</span>` : ""}</span>${o.end ?? ""}</a></li>`;
  };
  var around = (text, q, room = 96) => {
    const at2 = text.toLowerCase().indexOf(q.toLowerCase());
    if (text.length <= room || at2 < 0) return text;
    const from = at2 < room * 0.5 ? 0 : text.lastIndexOf(" ", at2 - 24) + 1;
    const to = text.length <= from + room ? text.length : text.lastIndexOf(" ", Math.max(from + room, at2 + q.length));
    return `${from ? "…" : ""}${text.slice(from, to)}${to < text.length ? "…" : ""}`;
  };
  var lit = (text, q) => `<bdi lang="en">${q ? around(text, q).replace(new RegExp(`(${q})`, "ig"), '<b class="hl">$1</b>') : text}</bdi>`;
  var ic = (n) => icon(n, { cls: "mute" });
  var group2 = (h, items) => items.length ? `<section role="group" aria-label="${h}"><p class="t-note b hh" aria-hidden="true">${h}</p><ul role="none">${items.join("")}</ul></section>` : "";
  var ASKED = { en: "How long did Qamar take to approve hosting?", ar: "كم استغرق اعتماد Qamar لبيئة الاستضافة؟" };
  var REFUSED = { en: "Who on the team is the slowest?", ar: "من الأبطأ في الفريق؟" };
  var QUESTIONS = { ask: ASKED, refused: REFUSED };
  var isQuestion = (q) => /[?؟]\s*$/.test(q) || /^(who|what|when|which|how|why|كم|من|ما|متى|أي|كيف|لماذا|هل)\s/i.test(q);
  var askRow = (q, on) => hit(deputyStone(18), L(`Ask Deputy: ${typed(q, env.lang)}`, `سؤال النائب: ${typed(q, env.lang)}`), null, { on, do: "ask", end: phone() ? icon("CaretRightBold", { size: 14, flip: true, cls: "car" }) : `<kbd dir="ltr" class="keys">↵</kbd>` });
  var lateSaid = (n) => `<b class="b latew">${late(n)}</b>`;
  var needs = () => `<b class="b">${L("Needs attention", "بحاجة إلى انتباه")}</b>`;
  function results(s2) {
    const q = (s2.q ?? "").trim();
    if (s2.answer) return `<section aria-label="${L("The answer", "الإجابة")}">${answer(s2)}</section>`;
    const list = (html) => `<div role="listbox" id="found" aria-label="${L("Results", "النتائج")}">${html}</div>`;
    const kind2 = { risk: L("Risk <bdi>R1</bdi>", "خطر <bdi>R1</bdi>"), task: L("Task", "مهمة"), decision: L("Decision", "قرار") };
    if (!q) return list(`${group2(L("Opened lately", "فُتح مؤخرًا"), [hit(stone("risk"), lit("The production environment is late because hosting is not approved."), [needs(), typed("Yousef Karim"), kind2.risk], { on: true }), hit(stone("late"), lit("Write the solution design document"), [lateSaid(24), typed("Yousef Karim"), kind2.task]), hit(ic("Scales"), lit("How do we run the client’s design review?"), [L("To look back on today", "للمراجعة اليوم"), kind2.decision])])}
    ${group2(L("Your last questions", "أسئلتك الأخيرة"), [hit(deputyStone(18), L("When is go-live due?", "ما موعد التشغيل في العقد؟"), [L("Asked today", "سؤال اليوم")], { do: "ask" })])}
    ${group2(L("Do", "إجراءات"), [hit(ic("Warning"), L("Add a risk", "إضافة خطر"), null, { to: "add-risk.html" }), hit(ic("Scales"), L("Add a question to decide", "إضافة سؤال للبتّ فيه"), null, { to: "decision.html#state=add" }), hit(ic("UserPlus"), L("Invite someone", "دعوة شخص"), null, { to: "invite.html" }), hit(ic("ListBullets"), L("Every action", "كل الإجراءات"), [L("Add a task, a milestone or a document, prepare a meeting, and 8 more", "إضافة مهمة أو معلَم أو مستند، والتحضير لاجتماع، و8 إجراءات أخرى")])])}`);
    if (/^hosting/i.test(q)) return list(`${group2(L("Records", "السجلات"), [hit(stone("risk"), lit("The production environment is late because hosting is not approved.", q), [needs(), typed("Yousef Karim"), kind2.risk], { on: true, quiet: true }), hit(stone("risk"), lit("The client’s written approval of the hosting company.", q), [`${needs()}${L(", no owner", "، بلا مسؤول")}`, L(`needed by ${date("2027-03-15")}`, `مطلوبة بحلول ${date("2027-03-15")}`), L("Dependency <bdi>D1</bdi>", "اعتمادية <bdi>D1</bdi>")], { quiet: true }), hit(face("RA", "vendor", "small"), lit("Rami Aoun"), [L(`Account manager, ${lit("Bayan Hosting", q)}`, `مدير الحساب، ${lit("Bayan Hosting", q)}`)]), hit(ic("Buildings"), lit("Bayan Hosting", q), [L("Company", "شركة")], { quiet: true })])}
    ${group2(L("In the documents", "في المستندات"), [hit(ic("FileText"), `<span lang="en" dir="ltr">“${lit("The production environment will be hosted by Bayan Hosting in its Riyadh data centre", "hosted|hosting")}”</span>`, [L("Annex B, B.4", "الملحق B، البند B.4")], { quiet: true }), hit(ic("FileText"), `<span lang="en" dir="ltr">“${lit("The Supplier may use a hosting subcontractor approved in writing by the Client.", q)}”</span>`, [L("Clause 11.2", "البند 11.2")], { quiet: true }), hit(ic("ListBullets"), L("3 more passages", "3 مقاطع أخرى"))])}
    <ul role="none" style="margin-top:8px">${askRow(q)}</ul>`);
    return `<p class="t-body b" style="padding:14px 12px 4px">${isQuestion(q) ? "" : L(`Nothing here mentions “${typed(q, env.lang)}”`, `لا نتائج عن «${typed(q, env.lang)}»`)}</p>${list(`<ul role="none">${askRow(q, true)}</ul>`)}${isQuestion(q) || s2.scope === "all" ? "" : `<div class="acts" style="padding:4px 12px">${act(L("Search all my projects", "البحث في كل مشاريعي"), "scope:all", { sm: true })}</div>`}`;
  }
  function answer(s2) {
    if (s2.answer === "wait") return `<div class="ans"><p class="t-note mute" style="display:flex;gap:10px;align-items:center"><i class="spin ink"></i>${L("Reading 2 sources", "تجري قراءة مصدرين")}</p></div>`;
    if (s2.answer === "no") return `<div class="ans"><p class="t-title">${L("Almodeer doesn’t compare people", "لا يقارن التطبيق بين الأشخاص")}</p><p class="t-body mute" style="margin-top:8px">${L("It can say what is late and what waits on it.", "ويمكنه بيان ما تأخّر وما ينتظره.")}</p><div class="acts" style="margin-top:14px">${second(L("Ask what is late", "السؤال عمّا تأخّر"), "ask")}</div></div>`;
    const cite = (n, k, t) => `<li><button class="cite" data-src="${k}" aria-haspopup="dialog"><b class="num">${n}</b><span class="grow"><span class="quote" lang="en" dir="ltr" style="display:block">“${t[0]}”</span><span class="t-note mute" style="display:block;margin-top:2px">${t[1]}</span></span>${icon("CaretRightBold", { size: 14, flip: true, cls: "car" })}</button></li>`;
    return `<div class="ans"><p class="anstext">${L("The agreement gave Qamar <b>ten working days</b>, about two weeks, to approve the hosting.<sup>1</sup> The approval came <b>seven weeks</b> after the request.<sup>2</sup>", "منحت الاتفاقية العميل <b>عشرة أيام عمل</b>، أي نحو أسبوعين، لاعتماد الاستضافة.<sup>1</sup> وجاء الاعتماد بعد <b>سبعة أسابيع</b> من الطلب.<sup>2</sup>")}</p>
    <ol class="cites">${cite(1, "lesson", ["approve the hosting environment within ten working days", L(`Clause 4.1, ${typed("Qamar lab results app")}`, `البند 4.1، ${typed("Qamar lab results app")}`)])}${cite(2, "lesson", ["approved the hosting environment seven weeks after our request", L(`Lesson, 23 November 2026, ${typed("Qamar lab results app")}`, `درس، 23 نوفمبر 2026، ${typed("Qamar lab results app")}`)])}</ol>
    <div class="acts" style="margin-top:12px">${s2.rated ? done(L("Thank you, noted", "سُجّل رأيك"), "unrate", "rate1:yes rate1:no") : `${act(L("It helped", "إجابة مفيدة"), "rate1:yes", { sm: true })}${act(L("Something is wrong", "فيها خطأ"), "rate1:no", { sm: true })}`}${act(L("Remove the question", "إزالة السؤال"), "clearq", { sm: true })}</div></div>`;
  }
  var finder = (s2) => {
    const all = s2.scope === "all";
    const placeholder = L("Search, or ask a question", "بحث، أو سؤال");
    const q = (s2.q ?? "").replace(/"/g, "&quot;");
    const common1 = `data-ask data-q dir="auto" aria-label="${placeholder}" placeholder="${placeholder}" enterkeyhint="search"`;
    return `<div class="scrim show" data-close></div><section class="panel finder" role="dialog" aria-modal="true" aria-label="${L("Search", "بحث")}" tabindex="-1"><h2 class="sr" tabindex="-1">${L("Search", "بحث")}</h2>
    <div class="fhead">${icon("MagnifyingGlass", { size: 22, cls: "mute" })}${s2.answer ? `<textarea rows="1" ${common1}>${q}</textarea>` : `<input ${common1} role="combobox" aria-expanded="true" aria-controls="found" value="${q}" autocomplete="off">`}${s2.q ? `<button class="sq x1" data-do="clearq" aria-label="${L("Clear", "مسح")}">${icon("XBold", { size: 16 })}</button>` : ""}<button class="act sm" data-close>${L("Close", "إغلاق")}</button></div>
    <div class="fscope seg" role="group" aria-label="${L("Where to look", "نطاق البحث")}">${[["project", L("This project", "هذا المشروع")], ["all", L("All my projects", "كل مشاريعي")]].map(([k, w]) => `<button aria-pressed="${k === "all" === all}" data-do="scope:${k}" data-key="scope:${k}"><span>${w}</span></button>`).join("")}</div>
    <div class="inner" id="hits">${results(s2)}</div>
    <footer class="t-small mute">${s2.answer ? `<span>${s2.answer === "no" ? L("Answers come from the project’s records only.", "الإجابات من سجلات المشروع فقط.") : L("2 sources you can read. Deputy can be wrong.", "من مصدرين يمكنك قراءتهما. وقد يخطئ النائب.")}</span>` : `<span class="keys"><kbd dir="ltr">↑ ↓</kbd> ${L("to move", "للتنقل")}</span><span class="keys"><kbd dir="ltr">↵</kbd> ${L("to open", "للفتح")}</span><span class="keys"><kbd dir="ltr">esc</kbd> ${L("to close", "للإغلاق")}</span>`}</footer></section>`;
  };
  var findOn = {
    find: (v, a, el) => {
      if (v === "ask") {
        a.state.q = QUESTIONS.ask[env.lang];
        a.state.answer = "yes";
        a.state.scope = "all";
      } else Object.assign(a.state, { q: "", answer: null });
      a.open(() => finder(a.state), el);
      document.querySelector(".finder [data-q]")?.focus();
    },
    scope: (v, a) => {
      a.state.scope = v;
      a.render();
    },
    ask: (_, a) => {
      a.state.answer = /slowest|الأبطأ/.test(a.state.q ?? "") ? "no" : "yes";
      if (a.state.answer === "yes") {
        a.state.q = QUESTIONS.ask[env.lang];
        a.state.scope = "all";
      }
      a.render();
      a.tell(L("Answered", "وصلت الإجابة"));
    },
    clearq: (_, a) => {
      a.state.q = "";
      a.state.answer = null;
      a.state.rated = null;
      a.render();
      document.querySelector(".finder [data-q]")?.focus();
    },
    rate1: (v, a) => {
      a.state.rated = v;
      a.render();
      a.land(`rate1:${v}`);
    },
    unrate: (_, a) => {
      const was = a.state.rated;
      a.state.rated = null;
      a.render();
      a.land(`rate1:${was}`);
    }
  };
  var typing = (e, a) => {
    if (!e.target.matches?.("[data-q]")) return;
    a.state.q = e.target.value;
    a.state.answer = null;
    const box = document.getElementById("hits");
    if (box) box.innerHTML = results(a.state);
  };
  var moving = (e) => {
    if (!e.target.matches?.("[data-q]") || !/^Arrow(Up|Down)$|^Enter$/.test(e.key)) return false;
    const all = [...document.querySelectorAll(".finder .hit")];
    const at2 = all.findIndex((x) => x.classList.contains("on"));
    if (e.key === "Enter") {
      all[at2]?.click();
      return true;
    }
    e.preventDefault();
    const n = all[(at2 + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length];
    all.forEach((x) => {
      x.classList.toggle("on", x === n);
      x.setAttribute("aria-selected", String(x === n));
    });
    n?.scrollIntoView({ block: "nearest" });
    return true;
  };
  var common = { ...deputyOn, ...findOn, ...rulerOn, none: () => {
  }, missing: (f2) => {
    document.querySelector(`[data-field="${f2}"]`)?.focus();
  }, fold: (k, a) => {
    a.state.fold = { ...a.state.fold, [k]: !a.state.fold?.[k] };
    a.state.reveal = a.state.fold[k] ? k : null;
    a.render();
  } };
  var reveal = (s2, box) => {
    const el = document.querySelector(`[data-key="fold:${s2.reveal}"]`)?.closest(".fold1");
    s2.reveal = null;
    if (!el || !box) return;
    const e = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const by = e.bottom + 30 - b.bottom;
    if (by > 0) box.scrollTop += Math.min(by, e.top - b.top - 8);
  };
  var refoot = (a, page3) => {
    const at2 = (root) => [...root.querySelectorAll(".panel>footer,[data-foot]")];
    const here = at2(document);
    if (!here.length) return;
    const t = document.createElement("template");
    t.innerHTML = `${page3.render(a.state)}${a.state.panel?.() ?? ""}`;
    at2(t.content).forEach((n, i) => {
      const el = here[i];
      if (el && !el.contains(document.activeElement) && el.querySelector(".btn")?.getAttribute("aria-disabled") !== n.querySelector(".btn")?.getAttribute("aria-disabled")) el.innerHTML = n.innerHTML;
    });
  };
  var cover = () => document.querySelector("body>.panel[aria-modal=true]");
  var behind = (on) => {
    const root = document.getElementById("root");
    if (root) root.inert = on;
  };
  var guard = () => {
    if (guard.on) return;
    guard.on = true;
    new MutationObserver(() => behind(!!cover())).observe(document.body, { childList: true });
    document.addEventListener("click", (e) => {
      if (e.target.closest?.("[data-close]")) behind(false);
    }, true);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !document.querySelector(".clip,.menu:not([hidden])")) behind(false);
      const p = cover();
      if (e.key !== "Tab" || !p || document.querySelector(".clip")) return;
      const all = [...p.querySelectorAll('button,a[href],input,textarea,[tabindex="0"]')].filter((x) => x.getClientRects().length && x.tabIndex >= 0);
      const at2 = document.activeElement;
      if (!all.length) return;
      if (!p.contains(at2) || (e.shiftKey ? at2 === all[0] || at2.matches("h2,section") : at2 === all.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? all.at(-1) : all[0]).focus();
      }
    }, true);
  };
  var wrapApi = (a) => ({ ...a, close: () => {
    behind(false);
    a.close();
  } });
  var moment = (page3) => ({
    ...page3,
    bare: true,
    draw: page3.draw ?? {},
    on: Object.fromEntries(Object.entries({ ...common, ...page3.on }).map(([k, fn]) => [k, (arg, a, el) => fn(arg, wrapApi(a), el)])),
    render: (s2) => page3.alone?.(s2) ? up(page3.render(s2)) : frame2({ ...typeof page3.frame === "function" ? page3.frame(s2) : page3.frame, ...s2.settled ? { drafts: DRAFTS - Object.values(s2.settled).filter(Boolean).length } : {} }, page3.render(s2)),
    after: (s2, a) => {
      if (page3.alone?.(s2)) document.title = `${L(...page3.title)} · Almodeer`;
      page3.after?.(s2, a);
      guard();
      for (const m of document.querySelectorAll("body>.menu")) m.remove();
      const at2 = document.querySelector(".panel .inner")?.scrollTop ?? 0;
      const root = document.documentElement;
      queueMicrotask(() => {
        const box = document.querySelector(".panel .inner");
        if (box && at2) box.scrollTop = at2;
        if (s2.reveal) reveal(s2, box);
        for (const el of document.querySelectorAll("[data-field]")) if (s2.typed?.[el.dataset.field] !== void 0 && el.value !== s2.typed[el.dataset.field]) el.value = s2.typed[el.dataset.field];
        for (const el of document.querySelectorAll("[data-write]")) ready(el);
        behind(!!cover());
        if (s2.panel && document.activeElement === document.body) document.querySelector(".panel h2")?.focus({ preventScroll: true });
        page3.settle?.(s2, a);
      });
      if (!s2.panel) root.classList.remove("opened");
      else setTimeout(() => root.classList.toggle("opened", !!s2.panel), 300);
    },
    listen: {
      ...page3.listen,
      ...Object.fromEntries(Object.entries(rulerListen).map(([k, fn]) => [k, (e, a) => {
        fn(e, a);
        page3.listen?.[k]?.(e, a);
      }])),
      input: (e, a) => {
        typing(e, a);
        if (e.target.matches?.("[data-write]")) ready(e.target);
        const f2 = e.target.dataset?.field;
        if (f2) {
          a.state.typed = { ...a.state.typed, [f2]: e.target.value };
          refoot(a, page3);
          typeAlong(e, a);
        }
        page3.listen?.input?.(e, a);
      },
      keydown: (e, a) => {
        if (rulerKeys(e, a) || moving(e)) return;
        if (e.key === "Enter" && !e.shiftKey && e.target.matches?.("[data-write]")) {
          e.preventDefault();
          e.target.parentElement.querySelector(".send")?.click();
          return;
        }
        if (e.ctrlKey && e.key === "k") {
          e.preventDefault();
          document.querySelector("[data-do=find]")?.click();
        }
        if (e.ctrlKey && e.key === "j") {
          e.preventDefault();
          document.querySelector("[data-do=deputy]")?.click();
        }
        page3.listen?.keydown?.(e, a);
      }
    }
  });
  var ready = (el) => el.parentElement.querySelector(".send")?.setAttribute("aria-disabled", String(!el.value.trim()));
  var over = (base, opts, page3) => {
    const b = { ...base };
    return moment({ title: b.title, ...page3, state: (o) => ({ ...b.state?.(opts ?? {}), ...page3.state?.(o) }), frame: page3.frame ?? b.frame, render: page3.render ?? b.render, draw: { ...b.draw, ...page3.draw }, lists: b.lists, hold: b.hold, after: (s2, a) => {
      b.after?.(s2, a);
      page3.after?.(s2, a);
    }, listen: { ...b.listen, ...page3.listen }, on: { ...b.on, ...page3.on } });
  };

  // kit/sheets-states/behind.mjs
  var withNew = (html, entry2) => {
    const before2 = L("6 entries, 5 need attention", "6 بنود، منها 5 بحاجة إلى انتباه");
    return html.replace(before2, L("7 entries, 6 need attention", "7 بنود، منها 6 بحاجة إلى انتباه")).replace('<section class="grp">', () => `${entries([[L("New today", "أُضيف اليوم"), [entry2]]], null).replace('class="entry"', 'class="entry new1"')}<section class="grp">`);
  };

  // pages/sheets-states/src/add-risk.mjs
  var TITLE2 = "The clinicians cannot give the time for another design round.";
  var PEOPLE2 = [["lh", "LH", "Layla Haddad"], ["ha", "HA", "Hana Aziz"], ["yk", "YK", "Yousef Karim"], ["dy", "DY", "Dana Yassin"]];
  var attention = (s2) => s2.rl && s2.ri ? needsAttention(s2.rl, s2.ri) ? `<span class="st2">${stone("risk")}<b class="b">${L("Needs attention", "بحاجة إلى انتباه")}</b></span>` : `<span class="st2 mute">${stone("open")}${L("Below the line", "دون الخط")}</span>` : `<span class="st2 mute">${stone("open")}${L("Not rated yet", "لم يُقيَّم بعد")}</span>`;
  var grid = (s2) => place({ l: s2.rl, i: s2.ri, w: inPanel(), most: 48, high: s2.rl && s2.ri && needsAttention(s2.rl, s2.ri), said: s2.rl && s2.ri ? rated({ l: s2.rl, i: s2.ri }) : L("Not rated yet", "لم يُقيَّم بعد") });
  var rate = (s2) => {
    const word2 = (k, name, all, v) => `<div style="flex:1;min-width:0"><span class="t-note mute">${name}</span><button class="val1 field pickb" data-menu="m-${k}" data-key="m-${k}" aria-haspopup="menu" aria-expanded="false" aria-label="${name}: ${v ? L(...all[v - 1]) : L("Choose", "اختيار")}"><span class="grow ${v ? "b" : "mute"}">${v ? L(...all[v - 1]) : L("Choose", "اختيار")}</span>${icon("CaretDownBold", { size: 12, cls: "mute" })}</button><div class="menu" id="m-${k}" role="menu" hidden>${all.map(([e, a], i) => `<button role="menuitemradio" aria-checked="${v === i + 1}" data-do="${k}:${i + 1}"><span class="grow">${L(e, a)}</span>${v === i + 1 ? icon("CheckBold", { size: 14 }) : ""}</button>`).reverse().join("")}</div></div>`;
    return `<div style="margin-top:8px">${grid(s2)}</div><div style="display:flex;gap:12px;margin-top:12px">${word2("rl", L("Likelihood", "الاحتمال"), LIKELY, s2.rl)}${word2("ri", L("Impact", "الأثر"), IMPACT, s2.ri)}</div><p class="t-note" style="min-height:24px;margin-top:10px">${attention(s2)}</p>`;
  };
  var form = (s2) => sheet({
    title: L("A new risk", "خطر جديد"),
    cls: "form",
    body: `<div class="stack1">${area(L("What could go wrong?", "ما الذي قد يحدث؟"), s2.full ? TITLE2 : "", { rows: 2, name: "title", first: true, error: s2.wrong ? L("Write what could go wrong", "يلزم وصف ما قد يحدث") : "" })}
    <div><span class="t-note b">${L("How bad?", "ما مدى خطورته؟")}</span><p class="t-note mute">${L("Press a place, or choose the two words under it", "يُحدَّد موضعه في المربع، أو بالاختيارين تحته")}</p>${rate(s2)}</div>
    <div><span class="t-note b lab">${L("Who watches it?", "من يتابعه؟")}</span>${seats("own", PEOPLE2, s2.own, L("Who watches it?", "من يتابعه؟"), L("Someone else", "اختيار شخص آخر"))}</div>
    ${s2.full ? `<div><span class="t-note b lab">${L("What does it threaten?", "ما الذي يهدده؟")}</span><div class="fact1" style="border:0;min-height:48px"><span class="m5">${typed("UX design and clickable prototype")}</span><button class="sq" data-do="none" aria-label="${L("Take it off", "إزالته")}" style="margin-inline-end:-12px">${icon("XBold", { size: 14 })}</button></div></div>` : field(L("What does it threaten?", "ما الذي يهدده؟"), input({ name: "at", hint: L("Find a task or a milestone", "البحث عن مهمة أو معلَم") }), { end: icon("MagnifyingGlass", { cls: "mute" }) })}
    <div>${fold("rmore", L("More about it", "تفاصيل أخرى"), L("Response, first sign, review day", "الاستجابة والإشارة الأولى وموعد المراجعة"), s2.fold?.rmore, `<div class="stack1">${area(L("What will be done about it?", "ما الذي سيُفعل حياله؟"), "", { name: "resp", rows: 2 })}${area(L("What would be the first sign?", "ما الإشارة الأولى إليه؟"), "", { name: "sign", rows: 1 })}${area(L("Cause, effect, or anything else", "السبب أو الأثر أو غير ذلك"), "", { name: "desc", rows: 2 })}<div><span class="t-note b lab">${L("Look at it again on", "تُعاد مراجعته في")}</span>${givenDay(s2, "review", { label: L("Look at it again on", "تُعاد مراجعته في") })}</div>${toggle(L("Safe to share outside", "يمكن مشاركته خارج الشركة"), s2.share ? L("The client can see it now", "يمكن للعميل الاطلاع عليه الآن") : L("Only Sarab Systems sees it now", "لا يظهر الآن إلا داخل الشركة"), s2.share, "share")}</div>`)}</div></div>`,
    foot: `${s2.failed ? unsaved(L("Not saved.", "لم يُحفظ."), L("Almodeer didn’t answer. Everything you wrote is still here.", "لم يستجب الخادم. كل ما كُتب باقٍ هنا.")) : ""}${s2.saving ? busy(L("Add the risk", "إضافة الخطر"), { wide: true }) : !(s2.typed?.title?.trim() ?? s2.full) ? notYet(L("Add the risk", "إضافة الخطر"), s2.wrong ? "" : L("Write what could go wrong first.", "يلزم وصف ما قد يحدث أولًا."), { wide: true, to: "addrisk" }) : go(s2.failed ? L("Try again", "إعادة المحاولة") : L("Add the risk", "إضافة الخطر"), "addrisk", { wide: true })}`
  });
  var added = (s2) => {
    const who = PEOPLE2.find(([k]) => k === s2.own);
    return sheet({
      title: typed(s2.typed?.title?.trim().replace(/</g, "&lt;") || TITLE2),
      plain: L("Risk R3", "الخطر R3"),
      mark: stone(s2.rl && s2.ri && needsAttention(s2.rl, s2.ri) ? "risk" : "open", 1.25),
      sub: `<b class="b">${s2.rl && s2.ri && needsAttention(s2.rl, s2.ri) ? L("Needs attention", "بحاجة إلى انتباه") : L("Open", "مفتوح")}</b>${L(", risk", "، خطر")} <bdi>R3</bdi>`,
      body: `${who ? `<div class="who" style="min-height:44px">${face(who[1], "us", "medium")}<span class="m5">${typed(who[2])}</span><span class="grow"></span><span class="t-note mute">${L("watches it", "المتابعة")}</span></div>` : ""}<div style="margin-top:18px">${grid(s2)}</div>${s2.rl && s2.ri ? `<p class="t-body b" style="margin-top:14px">${L(LIKELY[s2.rl - 1][0], LIKELY[s2.rl - 1][1])}${L(", ", "، ")}${L(IMPACT[s2.ri - 1][0].toLowerCase(), `وأثره ${IMPACT[s2.ri - 1][1]}`)}</p>` : ""}
    <div style="margin-top:14px">${fact(L("Threatens", "يهدد"), s2.full ? typed("UX design and clickable prototype") : L("Nothing named yet", "لم يُحدَّد بعد"), "none")}${fact(L("What will be done", "الاستجابة"), L("Not written yet", "لم تُكتب بعد"), "none")}${fact(L("Look at it again", "موعد المراجعة"), s2.review ? date(s2.review) : L("No day yet", "بلا موعد"), "none")}</div>`,
      foot: `<div class="acts">${done(L("Added today", "أُضيف اليوم"), "unadd", "addrisk")}</div>`
    });
  };
  var ROW = (s2) => ({ id: "R3", name: s2.typed?.title?.trim().replace(/</g, "&lt;") || TITLE2, note: L("No response yet", "بلا استجابة بعد"), state: s2.rl && s2.ri && !needsAttention(s2.rl, s2.ri) ? "open" : "risk", stateWords: L("Needs attention", "بحاجة إلى انتباه") });
  var add_risk_default = over(risks_default, {}, {
    state: (o) => {
      const full = ["filled", "more", "failed", "added"].includes(o.state);
      return { full, added: o.state === "added", list: true, rl: full ? 3 : null, ri: full ? 4 : null, own: full ? "dy" : null, wrong: o.state === "wrong", failed: o.state === "failed", fold: o.state === "more" ? { rmore: true } : {}, reveal: o.state === "more" ? "rmore" : null };
    },
    render: (s2) => s2.added ? withNew(risks_default.render(s2), ROW(s2)) : risks_default.render(s2),
    opens: (s2) => () => s2.added ? added(s2) : form(s2),
    on: {
      rrate: (v, a) => {
        [a.state.rl, a.state.ri] = v.split(".").map(Number);
        a.render();
        a.tell(rated({ l: a.state.rl, i: a.state.ri }));
      },
      rl: (v, a) => {
        a.state.rl = Number(v);
        a.render();
      },
      ri: (v, a) => {
        a.state.ri = Number(v);
        a.render();
      },
      own: (v, a) => {
        a.state.own = v;
        a.render();
      },
      share: (_, a) => {
        a.state.share = !a.state.share;
        a.render();
      },
      addrisk: (_, a) => {
        if (!(a.state.typed?.title?.trim() ?? a.state.full)) {
          a.state.wrong = true;
          a.render();
          document.querySelector("[data-field=title]")?.focus();
          a.tell(L("Write what could go wrong", "يلزم وصف ما قد يحدث"));
          return;
        }
        a.state.added = true;
        a.state.failed = false;
        a.render();
        a.land("addrisk");
        a.tell(L("Risk R3 added", "أُضيف الخطر R3"));
      },
      unadd: (_, a) => {
        a.state.added = false;
        a.render();
        a.land("addrisk");
        a.tell(L("Undone", "تُراجع عنه"));
      }
    }
  });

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
    const setHash = (over2) => {
      const n = { ...options(), ...over2 };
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
      const inPanel2 = !!held?.closest?.(".panel");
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
      if (inPanel2 && state.panel && !document.activeElement?.closest?.(".panel")) document.querySelector(".panel h2").focus({ preventScroll: true });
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
      place2(m, button);
      m.querySelector("a,button").focus();
    }
    function place2(m, button) {
      const r = button.getBoundingClientRect();
      const w2 = m.offsetWidth;
      const h = m.offsetHeight;
      const below = r.bottom + 6 + h < innerHeight;
      m.style.position = "fixed";
      m.style.top = `${below ? r.bottom + 6 : Math.max(12, r.top - h - 6)}px`;
      m.style.left = `${Math.min(Math.max(12, env.rtl ? r.right - w2 : r.left), innerWidth - w2 - 12)}px`;
      m.style.transformOrigin = `${env.rtl ? "100%" : "0"} ${below ? "0" : "100%"}`;
    }
    const fold2 = () => {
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
        fold2();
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
        place2(c, src2);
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
        fold2();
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
  run(add_risk_default);
})();
