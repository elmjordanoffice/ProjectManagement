/* eslint-disable */ /* Built by docs/ui/kit/sheets-states/build.mjs; change the modules, not this file. */
(() => {
  // kit/lib/env.mjs
  var env = { lang: "en", rtl: false, size: "desktop", width: 1440, content: 1064, wide: true, look: "light", scale: 1, rail: false };
  var nameLines = () => env.scale >= 1.6 ? 4 : env.scale > 1.15 ? 3 : 2;
  var set = (size, lh) => `font-size:${size / 16}rem;line-height:${lh / 16}rem`;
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
    const [one, two, few2, many, other2 = many] = ar2;
    return n === 1 ? one : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few2 : r >= 11 ? many : other2}`;
  };
  var days = (n) => count(n, ["day", "days"], ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"]);
  var daysOf = (n) => count(n, ["day", "days"], ["يومًا واحدًا", "يومين", "أيام", "يومًا", "يوم"]);
  var byDays = (n) => n === 1 ? "بيوم واحد" : n === 2 ? "بيومين" : `بـ${daysOf(n)}`;
  var lateWords = (n, other2) => {
    if (other2 !== void 0 && other2 !== n) return n <= 0 ? L("meets both dates", "ضمن الموعدين كليهما") : other2 <= 0 ? L(`up to ${days(n)} late`, `متأخر حتى ${daysOf(n)}`) : L(`${other2} or ${days(n)} late`, `متأخر ${other2 <= 2 ? daysOf(other2) : other2} أو ${daysOf(n)}`);
    return n === 0 ? L("on its date", "في موعده") : n < 0 ? L(`${days(-n)} early`, `قبل موعده ${byDays(-n)}`) : L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
  };
  var late = (n) => env.lang === "ar" ? `متأخرة ${daysOf(n)}` : `${days(n)} late`;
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
      pace: { kind: "trouble", when: "The pace so far lands after the contract", ex: { on: "2027-12-08", late: 99 }, say: ({ on: on2 }) => [[date(on2)], [date(on2)]], under: ({ late: late2, tried }) => [`Go-live at the pace so far${tried ? ", in the plan as it is" : ""}. ${s(late2, "day", "days")} late`, `موعد التشغيل بالوتيرة الحالية${tried ? "، في الخطة كما هي" : ""}. متأخر ${ar(late2, "يومًا واحدًا", "يومين", "أيام", "يومًا")}`] },
      early: { kind: "good", when: "The pace so far lands before the contract", ex: { on: "2027-08-24", early: 7 }, say: ({ on: on2 }) => [[date(on2)], [date(on2)]], under: ({ early }) => [`Go-live at the pace so far. ${s(early, "day", "days")} early`, `موعد التشغيل بالوتيرة الحالية. قبل موعده ${byDays2(early)}`] },
      holds: { kind: "clear", when: "The pace so far lands on the contract’s day", ex: { on: "2027-08-31" }, say: ({ on: on2 }) => [[date(on2)], [date(on2)]], under: () => ["Go-live at the pace so far, the day the contract asks", "موعد التشغيل بالوتيرة الحالية، وهو موعده في العقد"] },
      asked: { kind: "new", when: "Too little is finished to give a pace", ex: { on: "2027-08-31" }, say: ({ on: on2 }) => [[date(on2)], [date(on2)]], under: () => ["Go-live in the contract. Too early to forecast", "موعد التشغيل في العقد. من المبكر توقّع الموعد"] },
      none: { kind: "little", when: "No go-live date is confirmed", ex: {}, say: () => [["No go-live", "date yet"], ["لا موعد", "للتشغيل بعد"]] }
    } },
    run: { name: "Run", forms: {
      late: { kind: "trouble", when: "Commitments past their dates", ex: { n: 5 }, say: ({ n }) => [n === 1 ? ["One commitment is", "past its date"] : [`${n} commitments are`, "past their dates"], n === 1 ? ["التزام واحد", "تجاوز موعده"] : n === 2 ? ["التزامان", "تجاوزا موعديهما"] : [ar(n, "", "", "التزامات", "التزامًا"), "تجاوزت مواعيدها"]] },
      unheard: { kind: "trouble", when: "Due within a week, and nobody has said when", ex: { n: 3 }, say: ({ n }) => [["No word yet on", n === 1 ? "one commitment" : `${n} commitments`], ["لا خبر بعد", `عن ${ar(n, "التزام واحد", "التزامين", "التزامات", "التزامًا")}`]] },
      kept: { kind: "good", when: "Nothing is late; something was finished this week", ex: { n: 4 }, say: ({ n }) => [[n === 1 ? "One commitment kept" : `${n} commitments kept`, "this week"], [`${n < 3 ? "أُنجز" : "أُنجزت"} ${ar(n, "التزام واحد", "التزامان", "التزامات", "التزامًا")}`, "هذا الأسبوع"]] },
      first: { kind: "new", when: "Nothing has come due yet", ex: { on: "2027-01-17" }, say: ({ on: on2 }) => [["The first commitment", `is due ${date(on2)}`], ["أول التزام", `موعده ${date(on2)}`]] },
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
      began: { kind: "new", when: "The project has just begun", ex: { on: "2027-01-10" }, say: ({ on: on2 }) => [["The project began", `on ${date(on2)}`], ["بدأ المشروع", `في ${date(on2)}`]] },
      none: { kind: "little", when: "No status and no report", ex: {}, say: () => [["No report yet"], ["لا تقرير بعد"]] }
    } },
    mine: { name: "Today for a team member, the client or a vendor", forms: {
      past: { kind: "trouble", when: "Their own work is past its date", ex: { n: 1 }, say: ({ n }) => [n === 1 ? ["One of your tasks", "is past its date"] : [`${n} of your tasks`, "are past their dates"], n === 1 ? ["إحدى مهامك", "تجاوزت موعدها"] : n === 2 ? ["اثنتان من مهامك", "تجاوزتا موعديهما"] : [`${n} من مهامك`, "تجاوزت مواعيدها"]] },
      done: { kind: "good", when: "Everything of theirs is done", ex: {}, say: () => [["All your tasks", "are done"], ["أُنجزت", "مهامك كلها"]] },
      first: { kind: "new", when: "Nothing of theirs has come due", ex: { on: "2027-03-21" }, say: ({ on: on2 }) => [["Your first task", `is due ${date(on2)}`], ["أول مهمة لك", `موعدها ${date(on2)}`]] },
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
  var say = (page3, key, values) => {
    const f2 = FORMS[page3].forms[key];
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
    ...[...HELD.main, ...HELD.after, ...HELD.document].filter(([, on2]) => on2 > TODAY && on2 <= "2027-03-24").map(([name, on2]) => ({ on: on2, name }))
  ];
  var isMilestone = (name) => MILESTONES.some((m) => m.name === name) || name === BESIDE.name;

  // kit/lib/letters.mjs
  var whole = (x) => Array.isArray(x) ? x.map(whole) : keep(x);
  var LINES = {
    /* Four points, as far as each is still open. "Not yet" leaves the plan waiting, so the approval stays in the message, as the one thing that is still missing: its day. */
    questions: (s2 = {}) => {
      const open = [s2.hosting !== "yes" && (s2.hosting ? "You told us today the approval of Bayan Hosting isn’t given yet. Annex B, B.4 asks for it in writing, and we need it by 15 March. What day can we expect it?" : "Has Qamar approved Bayan Hosting in writing? Annex B, B.4 asks for it, and we need it by 15 March."), !s2.testing && "Is the release for testing due on 15 June, as Clause 4.3 says, or on 22 June, as Annex B, B.2 says?", !s2.annex && "Could you send us Annex A? Clause 1.1 describes the portal by it, and we don’t have it.", !s2.reports && "Is a progress report due every two weeks, as Clause 6.2 says, or every month, as Annex B, B.3 says?"].filter(Boolean);
      const n = ["No", "One", "Two", "Three", "Four"][open.length];
      const one = open.length === 1;
      return { to: PEOPLE.salma, subject: `${n} question${one ? "" : "s"} about the patient portal`, lines: ["Salma,", `${n} point${one ? "" : "s"} in the contract need${one ? "s" : ""} an answer from Qamar.`, open, "Layla Haddad"] };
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
  var go = (words3, act2, o = {}) => `<button class="btn go${o.wide ? " wide" : ""}"${attrs({ "data-do": act2, "data-key": act2, "aria-describedby": o.by })}>${words3}</button>`;
  var second = (words3, act2, o = {}) => `<button class="btn line2${o.wide ? " wide" : ""}"${attrs({ "data-do": act2, "data-key": act2 })}>${words3}</button>`;
  var act = (words3, to, o = {}) => to && !to.startsWith("#") && !to.endsWith(".html") ? `<button class="act${o.sm ? " sm" : ""}"${attrs({ "data-do": to, "data-key": to, "aria-expanded": o.open === void 0 ? null : String(o.open), "aria-controls": o.open ? o.opens : null })}>${words3}${o.icon ?? ""}</button>` : `<a class="act${o.sm ? " sm" : ""}" href="${to ? to === "#" ? "#" : `${to}${location.hash}` : "#"}">${words3}${o.icon ?? ""}</a>`;
  var done = (words3, undo, took = "") => `<span class="said" tabindex="-1" data-took="${took}">${icon("CheckBold", { size: 16 })}${words3}</span>${undo ? act(L("Undo", "تراجع"), undo, { sm: true }) : ""}`;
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
  var choices = (name, items, chosen, o = {}) => `<div class="choices" role="radiogroup" aria-label="${o.label}">${items.map(([id, html, cls = ""], i) => `<button class="choice ${cls}" role="radio" aria-checked="${chosen === id}" tabindex="${chosen === id || chosen === void 0 && i === 0 ? 0 : -1}" data-do="${name}:${id}" data-key="${name}:${id}">${html}<span class="tk">${icon("CheckBold", { size: 14 })}</span></button>`).join("")}</div>`;
  var answers = (name, items, chosen, o = {}) => `<div class="answers${o.stack ? " stack" : ""}${o.four ? " four" : ""}" role="group" aria-label="${o.label}">${items.map(([id, w, what]) => `<button aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}</span>${what ? `<small>${what}</small>` : ""}</button>`).join("")}</div>`;
  var caret = () => icon("CaretRightBold", { size: 14, flip: true, cls: "car" });
  var lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(" ")}</h1>`;
  var pageName = (name, end = "") => phone() ? `<p class="named t-note"><span class="m5">${name}</span>${end ? `<span class="mute">${end}</span>` : ""}</p>` : "";
  var head = (words3, way = "", o = {}) => `<header class="hd${o.tall ? " tall" : ""}${o.sub ? " sub" : ""}"><h2 class="${o.sub ? "t-name" : "t-title"}">${words3}</h2>${way ? `<span class="acts">${way}</span>` : ""}</header>`;
  var locked = (key, open, body, beside = "") => `<div class="lockline"><button class="lockrow" data-do="${key}" data-key="${key}" aria-expanded="${!!open}"${open ? ` aria-controls="in-${key}"` : ""}>${icon("LockSimple")}<span>${L("Private to you", "خاص بك")}</span>${icon("CaretDownBold", { size: 14, cls: open ? "up" : "" })}</button>${beside}</div>${open ? `<div id="in-${key}">${body}</div>` : ""}`;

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
  var hline = (a, b, y, o) => path(`M${f(a)} ${f(y)}H${f(b)}`, o);
  var vline = (x, a, b, o) => path(`M${f(x)} ${f(a)}V${f(b)}`, o);
  var label = (s2, y, html, { w = 160, a = "start", cls = "", id, lane, mid, silent, lands, tag } = {}) => {
    const left = a === "mid" ? s2 - w / 2 : a === "end" ? s2 - w : s2;
    const kind = [a !== "start" && `at-${a}`, mid && "midway", lands && "lands", cls].filter(Boolean).join(" ");
    return `<div class="lb${kind ? ` ${kind}` : ""}"${id ? ` data-id="${id}"` : ""}${lane ? ` data-lane="${lane}"` : ""}${silent ? ' aria-hidden="true"' : ""}${tag ? ` ${tag}` : ""} style="inset-inline-start:${f(left)}px;top:${f(y)}px;width:${f(w)}px;text-align:${a === "mid" ? "center" : a}"><div class="gr">${html}</div></div>`;
  };
  var layer = (w, h, inner, cls, said2) => `<svg width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}"${[env.rtl && "turned", cls].some(Boolean) ? ` class="${[env.rtl && "turned", cls].filter(Boolean).join(" ")}"` : ""}${said2 ? ` role="img" aria-label="${said2.replace(/"/g, "&quot;")}"` : ' aria-hidden="true"'}>${inner}</svg>`;
  var frame = ({ w, h, svg, over: over2 = "", labels = [], alt, step: step3, down, show = 1 }) => `<div class="draw"${step3 ? ` data-step="${step3.toFixed(4)}"` : ""}${down ? " data-down" : ""} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ""}">${layer(w, h, svg, "", alt)}${labels.join("")}${over2 ? layer(w, h, over2, "over", "") : ""}</div>`;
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
  var stones = (states2, { k: size = 1, gap = S.gap, alt, still } = {}) => {
    const k = size * (still ? 1 : env.scale);
    let x = 0;
    const foot2 = Math.ceil(16 * k);
    const parts = states2.map((s2) => {
      const w2 = stoneWidth(s2) * k;
      const out = stoneAt(s2, x + w2 / 2, foot2, k);
      x += w2 + gap * k;
      return out;
    });
    const w = Math.ceil(Math.max(0, x - gap * k));
    return `<svg class="stones${env.rtl ? " turned" : ""}" width="${w}" height="${foot2}" viewBox="0 0 ${w} ${foot2}"${alt ? ` role="img" aria-label="${alt}"` : ' aria-hidden="true"'}>${parts.join("")}</svg>`;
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
  var ticks = (from, n, x, y, { pitch = tick.pitch, kind = "past", tone = "var(--ink)", off = false } = {}) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const h = off && isOff(from + i) ? tick.off : kind === "past" ? tick.tall : tick.short;
      const at2 = (x + i * pitch + tick.width / 2).toFixed(2);
      d += `M${at2} ${y}V${y - h}`;
    }
    return path(d, { line: kind === "plan" ? "var(--planned)" : tone, w: tick.width, tag: `data-ticks="${n}"${kind === "past" && tone === "var(--late)" ? " data-lost" : ""}` });
  };
  var bar = (a, b, y, { kind = "past", tone = "var(--ink)", h = marks.bar.height } = {}) => {
    const w = Math.max(b - a, 1.5);
    if (kind === "past") return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone}" data-mark/>`;
    return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone}" stroke-width="1.5"${kind === "forecast" ? ' stroke-dasharray="4 3"' : ""} data-mark/>`;
  };
  var face = (initials, side2 = "us", size = "medium") => `<span class="face f-${side2}" style="--s:${marks.face[size]}px" aria-hidden="true">${initials}</span>`;

  // kit/parts/matters.mjs
  var strip = (states2) => {
    const n = states2.length;
    return n ? `<span class="mcount"><span class="${env.size === "phone" ? "t-note" : "t-body"} m5">${needs(n)}</span>${stones(states2)}</span>` : "";
  };
  var leaf = ({ title, body, foot: foot2, id }, i, _, at2 = 0) => `<article class="leaf" data-card="${id}"${i === at2 ? "" : ' inert aria-hidden="true"'}><${i ? "h2" : "h1"} class="t-lead" tabindex="-1">${title.map((l) => `<span>${l}</span>`).join(" ")}</${i ? "h2" : "h1"}><div class="card"><div>${body}</div>${foot2 ? `<div class="foot">${foot2}</div>` : ""}</div></article>`;
  var needs = (n) => count(n, ["thing needs you", "things need you"], ["أمر واحد بحاجة إليك", "أمران بحاجة إليك", "أمور بحاجة إليك", "أمرًا بحاجة إليك", "أمر بحاجة إليك"]);
  var deck = (cards, states2, at2 = 0) => `<div class="mcount" style="padding-inline:20px;justify-content:space-between"><span class="t-note m5">${needs(cards.length)}</span>${cards.length > 1 ? `<span class="dots" role="group" aria-label="${L("Which one", "أيها")}">${states2.map((x, i) => `<button data-do="card:${i}" data-key="card:${i}"${i === at2 ? ' aria-current="true"' : ""} aria-label="${L(`${i + 1} of ${cards.length}`, `${i + 1} من ${cards.length}`)}: ${cards[i].title.join(" ").replace(/<[^>]+>/g, "")}"><span>${stones([x], { still: true })}</span></button>`).join("")}</span>` : ""}</div><div class="deck" data-deck role="group" aria-label="${L("What needs you", "ما يحتاج إليك")}" data-at="${at2}">${cards.map((c, i) => leaf(c, i, cards, at2)).join("")}</div>`;
  var quietRow = ([n, words3, to]) => `<li><a class="row" href="${to ? `${to}${location.hash}` : "#"}"><span class="t-name num" style="width:${env.size === "phone" ? 2.25 : 2.75}rem">${n}</span><span class="grow nm" style="font-weight:500">${words3}</span></a></li>`;

  // kit/parts/question.mjs
  var RECORDED = () => L("Recorded today, with this answer as its source.", "سُجّلت الإجابة اليوم، وهي المصدر.");
  var question = ({ id, title, by, proof = "", options: options2, plain: plain2, stack, chosen, note: note2, still, doing = "", size = "t-name" }) => `<section class="q${chosen && !still ? " answered" : ""}" aria-labelledby="q-${id}"><div><${size === "t-title" ? "h2" : "h3"} class="${size}" id="q-${id}" style="display:inline">${title}</${size === "t-title" ? "h2" : "h3"}>${by ? ` ${src(by)}` : ""}</div>${proof}
  ${options2 || plain2 ? `<div style="margin-top:14px">${options2 ? choices(id, options2, chosen, { label: title }) : answers(id, plain2, chosen, { label: title, stack })}</div>` : ""}
  ${note2 && (!chosen || still) ? `<p class="t-note mute" style="margin-top:12px">${note2}</p>` : ""}${still ? `<p class="t-note" style="margin-top:8px">${still}</p>` : ""}${doing}${chosen && !doing && !still ? `<p class="t-note mute" style="margin-top:8px">${RECORDED()}</p>` : ""}</section>`;
  var reportsQuestion = (brief = false) => ({
    id: "reports",
    title: L("How often is a report owed?", "كل كم يُرفع التقرير؟"),
    plain: [["weeks", L("Every two weeks", "كل أسبوعين"), !brief && L("to the client", "إلى العميل")], ["month", L("Every month", "كل شهر"), !brief && L("to the steering committee", "إلى اللجنة التوجيهية")], ["both", L("Both", "كلاهما"), !brief && L("one to each", "تقرير لكل جهة")]],
    note: L(`The contract asks for one every two weeks ${src("6.2")} and one every month ${src("B.3")}`, `ينص العقد على تقرير كل أسبوعين ${src("6.2")} وعلى تقرير كل شهر ${src("B.3")}`)
  });

  // kit/parts/panel.mjs
  var panel = ({ title, mark = "", body, foot: foot2 = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot2 ? `<footer>${foot2}</footer>` : ""}</section>`;
  var FOLD = 10;
  var item = ({ name, note: note2, end, state, plain: plain2 }, i) => `<li${i >= FOLD ? " hidden" : ""} data-name="${plain2 ?? name.replace(/<[^>]+>/g, "")}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ""}<span class="grow"><span class="m5" style="display:block">${name}</span>${note2 ? `<span class="t-note mute" style="display:block">${note2}</span>` : ""}</span>${end ? `<span class="t-note end">${end}</span>` : ""}</a></li>`;
  var listPanel = ({ title, note: note2 = "", groups }) => {
    const all = groups.reduce((a, [, items]) => a + items.length, 0);
    return panel({ title, body: `${note2 ? `<p class="t-note mute" style="margin-bottom:12px">${note2}</p>` : ""}${all > 20 ? `<label class="field" style="margin-bottom:8px">${icon("MagnifyingGlass")}<input data-find placeholder="${L("Find a name", "البحث عن اسم")}" aria-label="${L("Find a name", "البحث عن اسم")}"></label>` : ""}${groups.map(([h, items, bare2]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare2 ? ` <span class="mute num">${items.length}</span>` : ""}</h3>` : ""}<ul class="rows">${items.map(item).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("")}` });
  };
  var asList = (key, o) => act(L("Show as a list", "عرضها كقائمة"), `list:${key}`, o);
  var draftPanel = ({ to, subject, lines, mailed }) => panel({
    title: L("Message", "رسالة"),
    mark: deputyStone(22),
    body: `<div class="who" style="margin-bottom:14px">${face(to[0], to[2], "small")}<span class="t-note"><span class="mute" style="display:block">${L("To", "إلى")}</span>${env.rtl ? line(to[1], "b") : `<b class="b">${typed(to[1])}</b>`}</span></div>
    <div class="sheet" lang="en" dir="ltr" contenteditable="true" tabindex="0" role="textbox" aria-multiline="true" aria-label="${L("The message", "نص الرسالة")}"><p class="b">${subject}</p>${lines.map((l) => Array.isArray(l) ? `<ol>${l.map((x) => `<li>${x}</li>`).join("")}</ol>` : `<p>${l}</p>`).join("")}</div>`,
    foot: `${mailed ? `<div class="acts">${go(L("Mark as sent", "تأكيد الإرسال"), "draft.sent")}${act(L("Open it again", "فتحها مجددًا"), "draft.mail")}${act(L("Copy", "نسخ"), "draft.copy")}</div>` : `<div class="acts">${go(L("Open in your email", "فتحها في بريدك"), "draft.mail")}${act(L("Copy", "نسخ"), "draft.copy")}</div>`}<p class="t-small mute">${mailed ? L("Send it there, then say so here.", "تُرسل من بريدك، ثم يُؤكَّد إرسالها هنا.") : L("Almodeer sends nothing. The message goes from your own email.", "لا يرسل التطبيق شيئًا، وتُرسل الرسالة من بريدك.")}</p>`
  });
  var message = (s2, id, name, kind = act, o = {}) => s2.sent?.[id] ? done(L("Marked as sent today", "أُكّد إرسالها اليوم"), `undraft:${id}`, `sent:${id}`) : s2.drafted?.[id] ? `${kind(L("Read and send", "قراءتها وإرسالها"), `read:${id}`, o)}${act(L("Undo", "تراجع"), `undraft:${id}`, { sm: true })}` : kind(name, `draft:${id}`, o);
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

  // kit/lib/measure.mjs
  var pen = () => pen.c ??= document.createElement("canvas").getContext("2d");
  var plain = (html) => html.replace(/<button class="src"[^>]*>(.*?)<\/button>/g, (_, w) => w.replace(/ /g, " ")).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
  var font = (size, weight, words3) => {
    const c = pen();
    c.font = `${weight} ${size * env.scale}px ${env.rtl && /[\u0600-\u06ff]/.test(words3) ? '"IBM Plex Sans Arabic",' : ""}Inter,sans-serif`;
    return c;
  };
  function linesOf(words3, width, { size = 14, weight = 500 } = {}) {
    const c = font(size, weight, words3);
    let n = 1;
    let at2 = 0;
    const gap = c.measureText(" ").width;
    for (const w of plain(words3).split(" ")) {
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
  var widthOf = (words3, { size = 14, weight = 500 } = {}) => font(size, weight, words3).measureText(plain(words3)).width;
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
    for (const group3 of [cards, ...alone.map((el) => [el])]) {
      if (!group3.length) continue;
      if (env.scale <= 1.3) {
        const share2 = Math.min(...group3.map((el) => {
          el.style.whiteSpace = "nowrap";
          const wide2 = Math.max(...[...el.children].map((x) => {
            const r = document.createRange();
            r.selectNodeContents(x);
            return r.getBoundingClientRect().width;
          }));
          el.style.whiteSpace = "";
          return (el.clientWidth - 1) / wide2;
        }));
        if (share2 < 1) for (const el of group3) {
          const c = getComputedStyle(el);
          const by = Math.max(share2, (narrow() ? 0.8 : 1) / env.scale);
          const size = parseFloat(c.fontSize) * by;
          const line2 = parseFloat(c.lineHeight) * by;
          el.style.fontSize = `${size}px`;
          el.style.lineHeight = `${line2}px`;
        }
      } else for (const el of group3) if (!el.querySelector("svg") && [...el.children].some((x) => x.offsetHeight > parseFloat(getComputedStyle(el).lineHeight) * 1.5)) el.classList.add("flow");
      if (group3.length > 1) {
        const tall2 = Math.max(...group3.map((el) => el.offsetHeight));
        for (const el of group3) el.style.minHeight = `${tall2}px`;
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
      const words3 = whole2.split(" ");
      let lo = 1;
      let hi = words3.length - 1;
      const put = (n) => {
        el.textContent = `${words3.slice(0, n).join(" ").replace(/[,.;:]$/, "")}…`;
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
  var few = (rows, phone2) => {
    if (rows.length <= most.rows) return [rows, 0];
    const n = phone2 ? most.phoneRows : most.rows;
    const kept2 = [...rows.filter((r) => r.drives), ...rows.filter((r) => !r.drives)].slice(0, n);
    return [rows.filter((r) => kept2.includes(r)), rows.length - n];
  };
  var moreRows = (n, list) => `<button class="act sm" data-do="list:${list}" data-key="list:${list}:more" aria-label="${moreSaid(n)}${L(", show as a list", "، عرضها كقائمة")}">${moreSaid(n)}</button>`;
  var moreSaid = (n) => count(n, [L("more task", ""), L("more tasks", "")], ["مهمة أخرى", "مهمتان أخريان", "مهام أخرى", "مهمة أخرى", "مهمة أخرى"]);
  function moves(w, { rows: all, today, from, to, p = 1, list = "moves" }) {
    const k = env.scale;
    const names = w / k >= forms.moves[0];
    const [rows, rest] = few(all, !names);
    const nameW = names ? Math.min(310 * k, w * 0.5) : 0;
    const lh = names ? 20 * k : 17 * k;
    const rowH = names ? Math.max(30, lh + 10) : lh + 18;
    const top = small() + 8;
    const more2 = rest ? Math.max(36, lh + 12) : 0;
    const X = scale(day(from), day(to), nameW + (names ? 16 : 2), w - 8);
    const base = top + rows.length * rowH + more2 + 4;
    const labels = [];
    const t = X.at(day(today));
    let svg = axis(X, day(from), day(to), base, labels, { edge: w, lines: names ? top : void 0 });
    let over2 = "";
    const mid = (i) => top + i * rowH + (names ? rowH / 2 : lh + 6);
    rows.forEach(([name, a, b, c, d], i) => {
      const y = mid(i);
      const [x1, x2, x3, x4] = [a, iso(day(b) + 1), c, iso(day(d) + 1)].map((s2) => X.at(day(s2)));
      const m = (u, v) => u + (v - u) * p;
      const words3 = `<span class="${names ? "t-note" : "t-small"} two" data-lines="1" style="line-height:${lh}px"><bdi lang="en">${name}</bdi></span>`;
      labels.push(names ? label(0, y, words3, { w: nameW, mid: true, tag: `data-row="${i}"` }) : label(0, y - lh - 6, words3, { w }));
      if (a === b) {
        if (p) over2 += path(`M${x1 + 7} ${y}H${m(x1, x3)}`, { line: "var(--planned)", w: 1.5, dash: "1.5 3" }) + milestone("was", x1, y, 5);
        over2 += milestone("open", m(x1, x3), y, 5.5, `data-row="${i}"`);
        return;
      }
      if (p) over2 += path(`M${x1} ${y}H${Math.min(x2, m(x1, x3))}`, { line: "var(--planned)", w: 1.5, dash: "1.5 3", cap: "butt" });
      over2 += `<g data-row="${i}">${bar(m(x1, x3), m(x2, x4), y, { kind: "plan", h: 9 })}</g>`;
    });
    if (rest) labels.push(label(0, top + rows.length * rowH + more2 / 2, moreRows(rest, list), { w: nameW || w, mid: true }));
    svg += names ? todayLine(t, top - 4, base - 4, labels) : todayTicks(t, top, base, labels);
    return frame({ w, h: base + small(), svg, over: over2, labels, alt: L(`${all.length} tasks are still planned before today. Moved, they start today or later`, `${all.length} مهام ما زالت مخططة قبل اليوم، وبعد النقل تبدأ اليوم أو بعده`) });
  }
  function waits(w, { items }) {
    const most2 = Math.max(...items.map((i) => i.days));
    const per = Math.min(marks.tick.pitch * 1.2, (w - 2) / most2);
    const labels = [];
    let svg = "";
    let y = 0;
    for (const it of items) {
      const words3 = `<span class="t-note" style="display:block">${it.words}</span>`;
      labels.push(label(0, y, words3, { w }));
      y += heightOf(words3, w) + 6;
      if (it.days <= marks.tick.most) svg += ticks(day(it.from), it.days, 0, y + 14, { pitch: per, kind: "plan", tone: "var(--ink)" }).replace("var(--planned)", "var(--ink)");
      else svg += waited(0, it.days * per, y + 7);
      y += 14 + 14;
    }
    return frame({ w, h: y - 10, svg, labels });
  }
  var waited = (a, b, y) => bar(a, b, y, { kind: "past", tone: "var(--planned)", h: marks.bar.thick });
  function countdown(w, { today, until, marksAt }) {
    const k = env.scale;
    const n = day(until) - day(today);
    const labels = [];
    const phone2 = w / k < forms.countdown[0];
    const last = (phone2 ? 62 : 90) * k;
    const pitch = (w - last) / n;
    const y = note() + 14 + 44;
    let svg = "";
    const each = Math.ceil((widthOf("30", { size: 13 }) + 7) / pitch);
    for (let i = 1; i <= n; i++) {
      const s2 = iso(day(today) + i);
      const mark = marksAt.find((m) => m.date === s2);
      if (!mark) svg += ticks(day(today) + i, 1, i * pitch, y, { kind: "plan", off: true });
      if (i % each === 0 || mark) labels.push(label(i * pitch + 1, y + 7, `<span class="t-small mute num">${Number(s2.slice(8))}</span>`, { w: 30 * k, a: "mid", silent: true }));
    }
    svg += path(`M1 ${y - 40}V${y}`, { line: "var(--today)", w: 2.5, cap: "round" });
    labels.push(label(0, 0, `<span class="t-note b todayw">${L("Today", "اليوم")}</span>`, { w: 80 * k }));
    const xs = marksAt.map((m) => (day(m.date) - day(today)) * pitch + 1);
    const wide2 = Math.min((phone2 ? 122 : 270) * k, ...xs.slice(1).map((x, i) => x - xs[i] - 6));
    marksAt.forEach((m) => {
      const x = (day(m.date) - day(today)) * pitch + 1;
      const own = Math.min(wide2, widthOf(m.words) + 12);
      svg += vline(x, y - 24, y, { line: "var(--planned)", w: 1 }) + milestone(m.state ?? "open", x, y - 33, 7.5);
      labels.push(label(x, 0, `<b class="t-note b nb">${date(m.date, phone2)}</b>`, { w: 110 * k, a: "mid" }), label(Math.min(x, w - own / 2), y + 9 + small(), `<span class="t-note mute bal" style="display:block">${m.words}</span>`, { w: own, a: "mid" }));
    });
    const lines = Math.max(...marksAt.map((m) => linesOf(m.words, wide2)));
    return frame({ w, h: y + 11 + small() + lines * note(), svg, labels });
  }

  // kit/draw/chain.mjs
  var P = marks.tick.pitch;
  var waiting = (n, x, y, per = 5, dx = 21, dy = 17) => n > most.stones ? "" : Array.from({ length: n }, (_, i) => stoneAt("open", x + 8 + i % per * dx, y + 11 + Math.floor(i / per) * dy)).join("");
  var nm = () => set(16, 22);
  var rowText = (r, link) => `${link ? `<a href="#" class="hold" data-holds="${link.holds}" style="${link.box}"><span class="nm two" style="${nm()}">${r.name}</span></a>` : `<span class="nm two" style="${nm()}">${r.name}</span>`}<span class="t-note mute" style="display:block">${r.note}</span>`;
  var under = (r) => `<span class="t-note"><b class="b latew">${r.lateWords}</b><span class="mute">${L(", due", "، والموعد")} ${date(r.due)}</span></span>`;
  var tallOf = (name, lines, w) => Math.min(nameLines(), linesOf(name, w, { size: 16, weight: 600 })) * 22 * env.scale + lines.reduce((a, l) => a + linesOf(l, w, { weight: 600 }) * note(), 0);
  var step = (t) => `<span class="nm" style="display:block;${nm()}">${t.name}</span>${t.lines.map((l) => `<span class="t-note mute bal" style="display:block">${l}</span>`).join("")}`;
  var more = (n) => L(`${n} more late tasks`, `${n % 100 >= 3 && n % 100 <= 10 ? `${n} مهام متأخرة` : `${n} مهمة متأخرة`} أخرى`);
  function chain(w, { late: all, then, wait, aside, today, early }) {
    const k = env.scale;
    const late2 = all.slice(0, most.late);
    const rest = all.length - late2.length;
    if (w / k < forms.chain[0]) return tall(w, { late: late2, rest, then, wait, aside, today, early });
    const wide2 = w / k >= forms.chain[1];
    const F = 48;
    const x0 = !wide2 && late2.length > 1 ? 12 : 0;
    const textAt = x0 + F + 14;
    const most2 = Math.max(0, ...late2.filter((r) => !r.done).map((r) => between(r.due, today)));
    const W2 = Math.min(w, 1240);
    const spare2 = wide2 ? W2 - 1064 : 0;
    const now = wide2 ? 508 + Math.max(0, spare2) * 0.36 : w - 6;
    const textW = now - (most2 ? most2 * P + 24 : 190) - textAt;
    const rowH = (wide2 ? 116 : 98) * k;
    const lane = (i) => 26 + i * rowH;
    const last = lane(late2.length - 1);
    let svg = "";
    const labels = [];
    const g = (id, inner) => `<g data-lane="${id}">${inner}</g>`;
    const wire = { line: "var(--planned)", w: 1.5 };
    const solid = { line: "var(--ink)", w: 2.25 };
    const wireOf = (r) => r?.done ? solid : wire;
    const holds = (r) => [r.id, "main", "wait", ...then.map((t) => t.id), aside?.from === r.id && "aside"].filter(Boolean).join(" ");
    late2.forEach((r, i) => {
      const y2 = lane(i);
      labels.push(`<div class="lb who" data-lane="${r.id}" style="top:${y2 - 24}px;inset-inline-start:${x0}px">${face(r.who[0], r.who[2])}</div>`, label(textAt, y2 - 24, rowText(r, r.done ? null : { holds: holds(r), box: `--s:${-textAt - 8}px;--w:${now + 8}px;--h:${(env.rtl ? 78 : 74) * k}px` }), { w: textW, lane: r.id }));
      if (r.done) {
        svg += g(r.id, stoneAt("done", now - 10, y2 + 7, 1.35));
        labels.push(label(now - 30, y2 - note() / 2, `<span class="t-note mute nb">${r.done}</span>`, { w: 180, a: "end", lane: r.id }));
        return;
      }
      const n = between(r.due, today);
      svg += g(r.id, ticks(day(r.due), n, now - n * P, y2 + 11, { tone: "var(--late)" }));
      labels.push(label(now - 4, y2 + 18, under(r), { w: 230 * k, a: "end", lane: r.id }));
    });
    if (rest) {
      const y2 = last + rowH * 0.92;
      svg += Array.from({ length: Math.min(rest, most.stones) }, (_, i) => stoneAt("late", now - 8 - i * 14, y2 + 8)).join("");
      labels.push(label(textAt, y2 - note() / 2, `<span class="t-note b">${more(rest)}</span>`, { w: 220 * k }));
      if (wide2) svg += path(`M${now + 14} ${y2}H${now + 32}q10 0 10 -10V${last + 10}q0 -10 10 -10`, wire);
    }
    if (most2) {
      svg += vline(now + 1, lane(0) - 16, last + 16, { line: "var(--today)", w: 2, cap: "round" });
      labels.push(label(now + 1, lane(0) - 42, `<span class="t-small todayw b">${L("Today", "اليوم")}</span>`, { w: 60 * k, a: wide2 ? "mid" : "end" }));
    }
    const waits2 = `<span class="nm" style="display:block;${nm()}">${wait.words[0]}</span><span class="mute t-note" style="display:block">${wait.words[1]}</span>`;
    const ahead2 = (a, b, y2) => {
      const gap = Math.min(12, (b - a) / (early.days + 1));
      const x02 = a + (b - a - early.days * gap) / 2;
      svg += g("early", ticks(day(early.from), early.days, x02, y2 + 11, { pitch: gap }) + milestone("open", x02 + early.days * gap + 5, y2, 6.5));
      labels.push(label((a + b) / 2, y2 - 26 - note(), `<span class="t-note nb"><b class="b">${early.words}</b></span>`, { w: 130 * k, a: "mid" }));
    };
    if (wide2) {
      const x1 = now + 92;
      const gap = Math.max(0, spare2) * 0.32;
      const xs2 = [x1, x1 + 184 + gap];
      const end2 = xs2[1] + 176 + gap;
      const y2 = last;
      const stepW2 = [168 + gap, 166 + gap];
      if (aside) {
        const y0 = lane(late2.findIndex((r) => r.id === aside.from));
        svg += g("aside", hline(now + 14, end2 - 10, y0, wire) + waiting(aside.n, end2, y0 - 6));
        labels.push(label(W2, y0 + 14, `<span class="t-note"><b class="b">${aside.words[0]}</b> <span class="mute">${aside.words[1]}</span></span>`, { w: 420, a: "end", lane: "aside" }));
      }
      late2.slice(0, -1).forEach((r, i) => {
        svg += g(r.id, path(`M${now + 14} ${lane(i)}H${now + 32}q10 0 10 10V${y2 - 10}q0 10 10 10`, wireOf(r)));
      });
      svg += g("main", hline(now + 14, xs2[0] - 10, y2, wireOf(late2.at(-1))));
      then.forEach((t, i) => {
        const a = xs2[i] + F + 10;
        const next = i + 1 < then.length ? xs2[i + 1] - 10 : end2 - 14;
        if (early && i + 1 === then.length) ahead2(a, next, y2);
        else svg += g(t.id, hline(a, next, y2, wireOf(t)));
        labels.push(`<div class="lb" data-lane="${t.id}" style="top:${y2 - F / 2}px;inset-inline-start:${xs2[i]}px">${face(t.who[0], t.who[2])}</div>`, label(xs2[i], y2 + 34, step(t), { w: stepW2[i], lane: t.id }));
      });
      svg += g("wait", waiting(wait.n, end2, y2 - 27));
      labels.push(label(end2, wait.n > most.stones ? y2 - 14 : y2 + 34, waits2, { w: 120 * k, lane: "wait" }));
      const lines2 = then.map((t, i) => tallOf(t.name, t.lines, stepW2[i]));
      return frame({ w, h: Math.max(y2 + 38 + Math.max(...lines2), rest ? last + rowH + 20 : 0), svg, labels, alt: null });
    }
    const y = last + (rest ? rowH * 0.92 : 0) + 96 * k;
    const xs = [x0, w * 0.36];
    const end = w * 0.72;
    const stepW = w * 0.31;
    svg += g("main", path(`M${x0 + F / 2} ${last + 34}V${y - F / 2 - 8}`, wireOf(late2.at(-1)))) + late2.slice(0, -1).map((r, i) => g(r.id, outer(lane(i), last + 50, x0 + F / 2, wireOf(r), x0))).join("");
    then.forEach((t, i) => {
      const a = xs[i] + F + 10;
      const next = i + 1 < then.length ? xs[i + 1] - 10 : end - 12;
      if (early && i + 1 === then.length) ahead2(a, next, y);
      else svg += g(t.id, hline(a, next, y, wireOf(t)));
      labels.push(`<div class="lb" data-lane="${t.id}" style="top:${y - F / 2}px;inset-inline-start:${xs[i]}px">${face(t.who[0], t.who[2])}</div>`, label(xs[i], y + 34, step(t), { w: stepW, lane: t.id }));
    });
    svg += g("wait", waiting(wait.n, end, y - 27));
    labels.push(label(end, y + 34, waits2, { w: w - end, lane: "wait" }));
    const two = y + 34 + (env.rtl ? 28 + 23 : 24 + 20) * k + 12;
    if (aside) {
      svg += g("aside", waiting(aside.n, end, two));
      labels.push(label(end + aside.n * 21 + 4, two, `<span class="t-note mute">${aside.words[1]}</span>`, { w: w - end - aside.n * 21 - 4, lane: "aside" }));
    }
    const lines = then.map((t) => tallOf(t.name, t.lines, stepW));
    const side2 = aside ? two - y - 34 + linesOf(aside.words[1], w - end - aside.n * 21 - 4) * note() : 0;
    return frame({ w, h: y + 38 + Math.max(...lines, side2), svg, labels });
  }
  var outer = (from, to, x, o, x0 = 0) => path(`M${x0 - 3} ${from}q-8 0 -8 8V${to - 8}q0 8 8 8H${x}`, o);
  function tall(w, { late: late2, rest, then, wait, aside, today, early }) {
    const k = env.scale;
    const F = 40;
    const at2 = F + 12;
    const room = w - at2;
    const wire = { line: "var(--planned)", w: 1.5 };
    const solid = { line: "var(--ink)", w: 2.25 };
    const gap = env.rtl ? 14 : 15;
    const mids = [];
    const most2 = Math.max(1, ...late2.filter((r) => !r.done).map((r) => between(r.due, today)));
    const words3 = 92 * k;
    const beside = (room - words3) / most2 >= 3;
    const pitch = Math.min(6, (beside ? room - words3 : room) / most2);
    let y = 0;
    let svg = "";
    const labels = [];
    const face40 = (who, top) => `<div class="lb" style="top:${top}px;inset-inline-start:0"><span class="face f-${who[2]}" style="--s:${F}px" aria-hidden="true">${who[0]}</span></div>`;
    const text = (r, lines2) => `<span class="nm two" style="${nm()}">${r.name}</span>${lines2.map((l) => `<span class="t-note mute" style="display:block">${l}</span>`).join("")}`;
    late2.forEach((r) => {
      const h = tallOf(r.name, [r.note, r.done].filter(Boolean), room);
      labels.push(face40(r.who, y), label(at2, y - 1, text(r, [r.note, r.done && `${r.done}`].filter(Boolean)), { w: room }));
      mids.push(y + F);
      if (r.done) {
        y += Math.max(F, h) + gap;
        return;
      }
      const n = between(r.due, today);
      svg += ticks(day(r.due), n, at2, y + h + 26, { pitch, tone: "var(--late)" });
      labels.push(label(beside ? at2 + n * pitch + 8 : at2, beside ? y + h + 15 - note() / 2 : y + h + 30, `<b class="b latew t-note nb">${r.lateWords}</b>`, { w: beside ? 120 * k : room }));
      y += h + 26 + (beside ? 0 : note() + 4) + gap;
    });
    if (rest) {
      labels.push(label(at2, y - 4, `<span class="t-note b">${L("and ", "و")}${more(rest)}</span>`, { w: room }));
      y += note() + gap - 4;
    }
    const tops = then.map((t) => {
      const top = y;
      labels.push(face40(t.who, top), label(at2, top - 1, text(t, [t.short]), { w: room }));
      y += Math.max(F, tallOf(t.name, [t.short], room)) + gap;
      return top;
    });
    let from = [tops.at(-1) + F + 2, y + 2];
    if (early) {
      const p = Math.min(10, (room - 130 * k) / (early.days + 1));
      svg += ticks(day(early.from), early.days, at2, y + 17, { pitch: p }) + milestone("open", at2 + early.days * p + 7, y + 7, 6.5);
      labels.push(label(at2 + early.days * p + 22, y + 7 - note() / 2, `<b class="b t-note nb">${early.words}</b>`, { w: 130 * k }));
      y += 34;
      from[1] = y + 2;
    }
    const num = wait.n > most.stones;
    const rowOf2 = (w - 4) / wait.n < 18 ? Math.ceil(wait.n / 2) : wait.n;
    const lines = num ? 0 : Math.ceil(wait.n / rowOf2);
    svg += waiting(wait.n, 2, y + 4, rowOf2, Math.min(20.6, (w - 4) / rowOf2));
    y += lines * 17 + 7;
    const last = `<b class="b">${wait.words[0]}</b> <span class="mute">${wait.words[1]}${aside ? L(`, and ${aside.long}`, `، و${aside.long}`) : ""}</span>`;
    labels.push(label(0, y, `<span class="t-note" style="display:block">${last}</span>`, { w }));
    y += linesOf(last, w, { weight: 600 }) * note();
    const join = tops[0] - 12;
    late2.slice(0, -1).forEach((r, i) => {
      svg += outer(mids[i] - F / 2, join, F / 2, r.done ? solid : wire);
    });
    const stops = [[null, mids.at(-1) + 4, late2.at(-1)], ...tops.map((t, i) => [t - 4, t + F + 2, then[i]])];
    for (let i = 0; i + 1 < stops.length; i++) svg += vline(F / 2, stops[i][1], stops[i + 1][0], stops[i][2].done ? solid : wire);
    svg += vline(F / 2, ...from, wire);
    return frame({ w, h: y, svg, labels });
  }

  // kit/draw/slip.mjs
  var W = marks.line;
  var PLAN = { line: "var(--ink)", w: W.plan, cap: "round", dash: "0.1 6" };
  var dueOf = (m, brief = true) => m.open ? L(`${date(m.due).split(" ")[0]} or ${date(m.open, brief)}`, `${date(m.due).split(" ")[0]} أو ${date(m.open, brief)}`) : date(m.due, brief);

  // pages/src/today.mjs
  var person = (k) => typed(PEOPLE[k][1]);
  var red = (words3) => `<b class="b latew nb">${words3}</b>`;
  var LATE = () => [
    { id: "document", who: PEOPLE.yousef, name: typed("Write the solution design document"), plain: "Write the solution design document", note: `${person("yousef")} · ${L(`${percent(60)} done`, `اكتمل ${percent(60)}`)}`, due: "2027-02-14", lateWords: late(24) },
    { id: "prototype", who: PEOPLE.dana, name: typed("UX design and clickable prototype"), plain: "UX design and clickable prototype", note: `${person("dana")} · ${L(`${percent(50)} done`, `اكتمل ${percent(50)}`)}`, due: "2027-02-10", lateWords: late(28) }
  ];
  var REVIEW = () => ({ id: "review", who: PEOPLE.salma, name: typed("Client review of the design"), lines: [person("salma"), L("10 working days, once both are in", "10 أيام عمل بعد وصولهما")], short: `${person("salma")} · ${L("10 working days", "10 أيام عمل")}` });
  var ACCEPT = () => ({ id: "accept", who: PEOPLE.layla, name: typed("Solution design accepted"), lines: [`${red(L("3 days late", "متأخر 3 أيام"))}${L(", due 7 March", "، والموعد 7 مارس")}`, L("Yours", "ضمن التزاماتك"), `<span class="b" style="color:var(--ink)">${L(`Releases ${percent(20)} of the fee`, `يُطلق ${percent(20)} من الأتعاب`)}</span>`], short: `${red(L("3 days late", "متأخر 3 أيام"))} · ${L(`releases ${percent(20)} of the fee`, `يُطلق ${percent(20)} من الأتعاب`)}` });
  var openQ = (s2) => [s2.hosting === "yes", s2.testing, s2.annex, s2.reports].filter((x) => !x).length;
  var settledQ = (s2) => !openQ(s2);
  var heard2 = (s2) => !!(s2.hosting || s2.testing || s2.annex || s2.reports);
  var NOT_YET = () => L("Not yet, recorded today. Needed in 5 days", "ليس بعد، سُجّل اليوم. مطلوبة خلال 5 أيام");
  var states = (s2) => [!s2.asked && "late", !settledQ(s2) && "open", !s2.moved && !s2.notNow && "open", !s2.looked && "open"].filter(Boolean);
  var step2 = (el) => el.children[0].offsetWidth + 12;
  var hold = (s2, behavior = "instant") => {
    const el = document.querySelector("[data-deck]");
    if (el) el.scrollTo({ left: (env.rtl ? -1 : 1) * s2.at * step2(el), behavior });
  };
  var chainPic = (w) => chain(w, { today: TODAY, late: LATE(), then: [REVIEW(), ACCEPT()], wait: { n: 15, words: [L("15 more", "15 التزامًا"), L("start after it", "تبدأ بعد القبول")] }, aside: { n: 2, from: "document", words: [L("2 more", "التزامان"), L("wait on the document alone", "ينتظران الوثيقة وحدها")], long: L("2 wait on the document alone", "التزامان ينتظران الوثيقة وحدها") } });
  var askNow = (s2, wide2) => s2.asked ? done(L("Asked Yousef and Dana today", "سُئلا اليوم عن موعد الإنجاز"), "unask", phone() ? "" : "ask") : go(L("Ask both for a date", "سؤالهما عن موعد الإنجاز"), "ask", { wide: wide2 });
  var chainWays = () => `${act(L("Open the tasks", "فتح المهمتين"), "#")}${asList("chain")}`;
  var QUESTIONS = (s2) => [
    { id: "hosting", title: L("Is Bayan Hosting approved in writing?", "هل اعتُمدت شركة الاستضافة كتابيًا؟"), by: "B.4", short: L("Needed in 5 days. It took seven weeks last time.", "مطلوبة خلال 5 أيام، واستغرقت سبعة أسابيع في المرة السابقة."), proof: '<div data-draw="waits" style="margin-top:12px"></div>', plain: [["yes", L("Yes, in writing", "نعم، كتابيًا")], ["no", L("Not yet", "ليس بعد")]], chosen: s2.hosting, still: s2.hosting === "no" && NOT_YET() },
    { id: "testing", title: L("Which date holds for testing?", "أي الموعدين هو المعتمد للاختبار؟"), short: L(`15 or 22 June. ${percent(30)} of the fee rests on it.`, `15 أو 22 يونيو، وقبول الإصدار يُطلق ${percent(30)} من الأتعاب.`), options: [["15", `<span class="t-title nb">${date("2027-06-15")}</span><small>${L("Clause 4.3", "البند 4.3")}</small>`, "date"], ["22", `<span class="t-title nb">${date("2027-06-22")}</span><small>${L("Annex B, B.2", "الملحق B، البند B.2")}</small>`, "date"]], chosen: s2.testing, note: L(`${percent(30)} of the fee rests on this release ${src("8.2")}`, `يُطلق قبول هذا الإصدار ${percent(30)} من الأتعاب ${src("8.2")}`) },
    { id: "annex", title: L("Where is Annex A?", "أين الملحق A؟"), short: L("The contract defines the portal by it.", "يعرّف العقد البوابة به."), proof: `<p class="quote mute${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:6px">“the web and mobile patient portal <span class="b" style="color:var(--ink)">described in Annex A</span>”${env.rtl ? "" : ` ${src("1.1")}`}</p>${env.rtl ? src("1.1") : ""}`, file: true, chosen: s2.annex || null },
    { ...reportsQuestion(!phone()), short: L("Every two weeks, or every month?", "كل أسبوعين أم كل شهر؟"), chosen: s2.reports }
  ];
  var questionBlock = (q, s2) => question({ ...q, stack: q.plain?.length > 2, doing: q.file ? `<div class="acts" style="margin-top:8px">${s2.annex ? done(L("File added today", "أُضيف الملف اليوم"), "unfile", "file") : second(L("Add the file", "إضافة الملف"), "file")}</div>` : "" });
  var CALL = () => L("Brief for the call", "إحاطة المكالمة");
  var WRITE = () => L("Message to Salma", "رسالة إلى العميل");
  var LETTER = { questions: LETTERS.questions, answers: LETTERS.answers };
  var writeTo = (s2, kind, o) => message(s2, settledQ(s2) ? "answers" : "questions", WRITE(), kind, o);
  var allMoves = () => act(L("See all 24", "عرضها كلها"), "list:moves", { sm: phone() });
  var moveWords = (s2) => {
    const days2 = `<span class="t-name${s2.moved ? " mute" : ""}">${date("2027-08-22")}</span><span class="mute">${icon("ArrowRightBold", { size: 14, flip: true })}</span><span class="t-name">${date(GOLIVE.plan)}</span>`;
    const by = (w) => `<b class="t-note b latew">${w}</b>`;
    return phone() ? `<div class="mvw"><p class="t-note mute">${L("With the 16 that follow, go-live moves", "مع 16 مهمة تليها، ينتقل موعد التشغيل")}</p><p class="mvd">${days2}</p><p class="mvd">${by(L("26 days late", "متأخر 26 يومًا"))}${bringsBack()}</p></div>` : `<div class="mvw"><p class="t-note mute">${L("With the 16 that follow them, go-live in the Schedule moves", "مع 16 مهمة تليها، ينتقل موعد التشغيل في الجدول الزمني")}</p><p class="mvd">${days2}${by(L("26 days after the contract", "بعد موعد العقد بـ26 يومًا"))}</p>${bringsBack()}</div>`;
  };
  var bringsBack = () => `<a class="act${phone() ? " sm" : ""}" href="${planWith("early")}">${phone() ? L("What brings back 31 August", "ما يُرجعه إلى 31 أغسطس") : L("See what brings back 31 August", "عرض ما يُرجع الموعد إلى 31 أغسطس")}</a>`;
  var moveActs = (s2) => s2.moved ? `<div class="acts">${done(L("24 tasks moved", "نُقلت 24 مهمة"), "unmove", "move")}</div>` : s2.notNow ? `<div class="acts">${done(L("Not this week", "ليس هذا الأسبوع"), "unmove", "notnow")}</div>` : phone() ? `${second(L("Move 24 tasks", "نقل 24 مهمة"), "move", { wide: true })}<div class="acts">${allMoves()}${act(L("Not this week", "ليس هذا الأسبوع"), "notnow", { sm: true })}</div>` : `<div class="acts">${second(L("Move 24 tasks", "نقل 24 مهمة"), "move")}${allMoves()}${act(L("Not this week", "ليس هذا الأسبوع"), "notnow")}</div>`;
  var OUTCOMES = () => [["as", L("As expected", "كما كان متوقعًا")], ["better", L("Better", "أفضل من المتوقع")], ["worse", L("Worse", "أسوأ من المتوقع")], ["mixed", L("Mixed", "متفاوتة")]];
  var outcome = (s2) => OUTCOMES().find(([k]) => k === s2.looked)[1];
  var lookAnswer = (s2) => `<p class="t-note m5" style="margin:${phone() ? 0 : 18}px 0 10px">${L("How did it turn out?", "كيف كانت النتيجة؟")}</p>${s2.looked ? `<div class="acts">${done(outcome(s2), "unlook", "look")}</div>` : answers("look", OUTCOMES(), void 0, { label: L("How did it turn out?", "كيف كانت النتيجة؟"), four: true })}`;
  var lookBody = () => `<p class="nm">${line("How do we run the client’s design review?")}</p>
  <ul style="margin-top:12px"><li class="opt">${icon("CheckBold", { size: 16 })}<span class="m5">${line("One review workshop with the client")}</span></li><li class="opt mute"><span class="no"></span><span>${line("Written comments on each section")}</span></li></ul>
  <p class="t-note mute" style="margin-top:12px">${L("Decided 24 February, because", "تقرّر في 24 فبراير، والسبب")}</p><p class="t-note">${line("A workshop gathers all comments in one sitting, inside the ten working days clause 7.1 allows.")}</p>`;
  var quiet = () => [[3, L("points to answer on the charter", "نقاط في الميثاق بانتظار الإجابة")], [6, L("plans without a second opinion", "خطط بلا رأي ثانٍ")], [13, L("contract dates to set", "موعدًا في العقد ينتظر التحديد")], [12, L("gaps in the registers", "فجوة في السجلات")], [3, L("drafts to confirm", "مسودات للتأكيد")], [3, L("lessons from an earlier project", "دروس من مشروع سابق")]];
  var [SECOND, SPEC] = DECISIONS;
  var COMING = () => [
    [SECOND.due, typed(SECOND.name), L("For Omar Saleh to approve", `بانتظار الاعتماد · ${person("omar")}`)],
    ["2027-03-21", typed("Build secure messaging"), `${person("sami")} · ${L("no check-in yet", "لا تقدير بعد")}`],
    ["2027-03-24", L("Off track, unless go-live at the pace so far comes back to 31 August", "خارج المسار، ما لم يرجع موعد التشغيل بالوتيرة الحالية إلى 31 أغسطس"), L("The status the sponsor will see", "الحالة التي سيراها الراعي")],
    [SPEC.due, typed(SPEC.name), L("For Omar Saleh to decide", `بانتظار القرار · ${person("omar")}`)]
  ];
  var comingRow = ([d, w, n, by]) => {
    const at2 = Array.isArray(d) ? d[1] : shortDate(d);
    return `<li><div class="row by"><b class="when nb">${at2}</b><span class="grow"><a class="stretch" href="#" aria-label="${w.replace(/<[^>]+>/g, "")}${L(", ", "، ")}${at2}"><span class="${w.includes("<bdi") ? "two" : "whole"}" style="font-weight:500">${w}</span></a>${n || by ? `<span class="t-note mute">${n ?? ""}${by ? ` ${src(by)}` : ""}</span>` : ""}</span></div></li>`;
  };
  var spare = () => `<section>${head(L("When you have time", "حين يتسع الوقت"))}<ul class="rows quiet2" style="margin-top:4px">${quiet().map(quietRow).join("")}</ul></section>`;
  var ahead = () => `<section>${head(L("Coming up", "المواعيد القادمة"))}<ul class="rows" style="margin-top:4px">${COMING().map(comingRow).join("")}</ul></section>`;
  var foot = (s2, rule = true) => {
    const more2 = `<div class="acts"${phone() ? ' style="margin-top:8px"' : ""}>${act(L("Prepare another meeting", "التحضير لاجتماع آخر"), "#", { sm: true })}${act(L("What changed since you last looked", "ما تغيّر منذ آخر زيارة"), "#", { sm: true })}</div>`;
    return `<div style="margin-top:${phone() ? 20 : 28}px${rule ? ";border-top:1px solid var(--hair)" : ""}">${locked("private", s2.private, `<ul class="rows" style="padding-inline-start:32px">${[L("Prompts about people", "تنبيهات عن الأشخاص"), L("Private reviews", "المراجعات الخاصة")].map((w) => `<li><a class="row" href="#"><span class="grow nm" style="font-weight:500">${w}</span>${caret()}</a></li>`).join("")}</ul>`, phone() ? "" : more2)}</div>${phone() ? more2 : ""}`;
  };
  var mast = (d, st) => `<header class="mast"><span class="t-body b">${L("Good morning, Layla", "صباح الخير")}</span><span class="t-body mute">${weekday(d)} ${date(d)}</span><span class="end">${strip(st)}</span></header>`;
  var FOUR = (s2) => openQ(s2) ? say("matters", "questions", { n: openQ(s2), who: "Salma" }) : say("matters", "answered");
  var EIGHT = () => say("matters", "moves", { n: 8 });
  var LOOK = () => say("matters", "look");
  var silence = (s2, short) => heard2(s2) ? L("Last recorded today.", "آخر ما سُجّل من العميل كان اليوم.") : short ? L("Nothing recorded since 17 February.", "لا شيء مسجّل من العميل منذ 17 فبراير.") : L("Nothing recorded from Qamar Health Cluster since 17 February.", "لا شيء مسجّل من العميل منذ 17 فبراير.");
  function trouble(s2) {
    const st = states(s2);
    const qs = QUESTIONS(s2);
    if (phone()) {
      const q = qs.find((x) => x.id === s2.q);
      const shut = (x) => x.chosen && !x.still;
      const cards = [
        !s2.asked && { id: "late", title: say("today", "waits", { held: 19, late: 2 }), body: '<div data-draw="chain"></div>', foot: `${askNow(s2, true)}<div class="acts">${chainWays()}</div>` },
        !settledQ(s2) && { id: "salma", title: FOUR(s2), body: q ? `<button class="act sm" data-do="open:" data-key="open:">${icon("CaretLeftBold", { size: 13, flip: true })}${L("All four", "الأسئلة الأربعة")}</button><div class="qs" style="margin-top:8px">${questionBlock(q, s2)}</div>` : `<div class="who">${face(PEOPLE.salma[0], "client", "small")}<span class="t-note">${env.rtl ? line("Salma Rahman", "b") : ""}<span class="mute">${silence(s2, true)}</span></span></div><ul class="rows" style="margin-top:8px">${qs.map((x) => `<li><button class="row" data-do="open:${x.id}" data-key="open:${x.id}"><span class="grow"><span class="nm${shut(x) ? " mute" : ""}">${x.title}</span><span class="t-note mute" style="display:block">${shut(x) ? L("Recorded today", "سُجّلت الإجابة اليوم") : x.still || x.short}</span></span>${shut(x) ? icon("CheckBold", { size: 16 }) : caret()}</button></li>`).join("")}</ul>`, foot: second(CALL(), "call", { wide: true }) + `<div class="acts">${writeTo(s2)}</div>` },
        !s2.moved && !s2.notNow && { id: "past", title: EIGHT(), body: `<div data-draw="moves"></div><div style="margin-top:8px">${moveWords(s2)}</div>`, foot: moveActs(s2) },
        !s2.looked && { id: "look", title: LOOK(), body: lookBody(), foot: lookAnswer(s2) }
      ].filter(Boolean);
      const settled2 = [s2.asked && askNow(s2), settledQ(s2) && `${done(L("Four answers recorded", "سُجّلت الإجابات الأربع"), "unanswer")}${writeTo(s2, act, { sm: true })}`, (s2.moved || s2.notNow) && done(s2.moved ? L("24 tasks moved", "نُقلت 24 مهمة") : L("Not this week", "ليس هذا الأسبوع"), "unmove"), s2.looked && done(L(`Turned out: ${outcome(s2).toLowerCase()}`, `النتيجة: ${outcome(s2)}`), "unlook")].filter(Boolean);
      s2.at = Math.min(s2.at, Math.max(0, cards.length - 1));
      return `<div class="desk">${cards.length ? deck(cards, st, s2.at) : `<div style="padding:16px 20px 20px">${lead(say("today", "more"))}</div>`}${settled2.length ? `<div class="settled">${settled2.map((x) => `<div class="acts">${x}</div>`).join("")}</div>` : ""}</div><section class="wrap sec"><div class="in"><div class="pile">${ahead()}${spare()}</div>${foot(s2)}</div></section>`;
    }
    const wide2 = env.wide;
    const past2 = `<section>${head(EIGHT().join(" "))}<div data-draw="moves" style="margin-top:14px"></div><div class="mv">${moveWords(s2)}${moveActs(s2)}</div></section>`;
    const look = `<section>${head(LOOK().join(" "))}<div style="margin-top:8px">${lookBody()}${lookAnswer(s2)}</div></section>`;
    return `<section class="wrap"><div class="in">${mast(TODAY, st)}${lead(say("today", "waits", { held: 19, late: 2 }))}
    <div data-draw="chain" style="margin-top:${env.rtl ? 24 : 32}px"></div>
    <div class="acts" style="margin-top:24px">${askNow(s2)}${chainWays()}${s2.asked ? "" : `<span class="t-note mute">${L("They get one question: when will it be done?", "يصل كلًّا منهما سؤال واحد: متى ينتهي العمل؟")}</span>`}</div></div></section>
  <section class="wrap band" style="margin-top:${env.rtl ? 40 : 48}px"><div class="in"><header class="asks"><div class="who" style="gap:16px">${face(PEOPLE.salma[0], "client", "large")}<div><h2 class="t-title">${FOUR(s2).join(" ")}</h2><p class="t-note mute">${env.rtl ? `<span class="line m5" dir="ltr">${typed("Salma Rahman")}, ${typed("Qamar Health Cluster")}</span>` : ""}${silence(s2)}</p></div></div><div class="acts">${second(CALL(), "call")}${writeTo(s2)}</div></header>
    <div class="qs" style="margin-top:${wide2 ? 32 : 28}px">${qs.map((q) => questionBlock(q, s2)).join("")}</div></div></section>
  <section class="wrap sec"><div class="in"><div class="cols">${wide2 ? `<div class="c7 pile">${past2}${spare()}</div><div class="c5 pile" style="padding-inline-start:40px">${look}${ahead()}</div>` : `<div class="pile" style="grid-column:1/-1">${past2}${look}${ahead()}${spare()}</div>`}</div>${foot(s2)}</div></section>`;
  }
  var RELEASE = MILESTONES.find((m) => m.open);
  var releaseDay = (s2) => s2.testing ? s2.testing === "22" ? RELEASE.open : RELEASE.due : null;
  var settledOn = () => L("Recorded today", "سُجّل اليوم");
  var OWED = (s2) => [
    ["2027-03-07", "Solution design accepted", `${red(L("3 days late", "متأخر 3 أيام"))} · ${inContract()}`, "M2"],
    ["2027-04-30", "Integration complete", inContract(), "M3"],
    releaseDay(s2) ? [releaseDay(s2), RELEASE.name, settledOn()] : [[RELEASE.due, dueOf(RELEASE, true)], RELEASE.name, L("The contract holds both dates", "والموعدان كلاهما في العقد")],
    ["2027-07-18", "Train forty client staff as trainers", inSchedule()],
    ["2027-08-03", "User acceptance testing complete", inContract(), "M5"],
    ["2027-08-31", "Go-live", inContract(), "4.4"],
    ["2027-09-26", "Hand over and close the project", inSchedule()]
  ];
  var inContract = () => L("In the contract", "في العقد");
  var inSchedule = () => L("In the Schedule", "في الجدول الزمني");
  var OWING = (s2) => [["2027-03-15", "The client’s written approval of the hosting company.", s2.hosting === "yes" ? L("Approved in writing, recorded today", "اعتُمدت كتابيًا، وسُجّل ذلك اليوم") : s2.hosting ? NOT_YET() : L("Needed in 5 days", "مطلوبة خلال 5 أيام"), s2.hosting ? void 0 : "D1"], ["2027-05-23", "Anonymised test data from the client", inSchedule()]];
  var WE_OWE = () => L("What we owe Qamar", "ما علينا تجاه العميل");
  var THEY_OWE = () => L("What Qamar owes us", "ما على العميل تجاهنا");
  var owedRow = ([d, name, words3, by]) => comingRow([d, typed(name), words3, by]);
  var GO = () => [[GOLIVE.due, L("in the contract", "في العقد"), src("4.4")], [GOLIVE.plan, L("if the rest goes to plan", "إن سار الباقي حسب الخطة")], [GOLIVE.pace, L("at the pace so far", "بالوتيرة الحالية")]];
  var planWith = (id) => `plan.html#${[...location.hash.slice(1).split(",").filter((x) => x && !x.startsWith("state=")), `state=${id}`].join(",")}`;
  var aloud = (words3) => `<p class="aloud">${words3}</p>`;
  var mineAlone = () => `<div class="cols alone"><section class="c6">${head(L("If the design comes up", "إذا سأل العميل عن التصميم"), "", { sub: true })}${aloud(L(`Your ten working days would run from 22 March to 4 April, if both finish as planned ${src("7.1")}`, `أيام العمل العشرة لمراجعتكم تمتد من 22 مارس إلى 4 أبريل، إذا انتهت المهمتان كما هو مخطط ${src("7.1")}`))}<ul class="rows" style="margin-top:4px">${[["2027-03-17", LATE()[0].name], ["2027-03-21", LATE()[1].name]].map(comingRow).join("")}</ul><p class="t-note" style="margin-top:8px">${L("The integration section waits for Qamar’s interface specification.", "قسم التكامل بانتظار مواصفة الواجهة من العميل.")} <span class="mute">${L(`With Omar Saleh, to decide by ${date(SPEC.due)}.`, `والقرار لدى الراعي، مطلوب حتى ${date(SPEC.due)}.`)}</span></p></section>
    <section class="c6">${head(L("If go-live comes up", "إذا سأل العميل عن موعد التشغيل"), "", { sub: true })}<ul class="three">${GO().map(([d, words3, by]) => `<li><b class="t-name nb${d > GOLIVE.due ? " latew" : ""}">${date(d)}</b> <span class="t-note mute">${words3}${by ? ` ${by}` : ""}</span></li>`).join("")}</ul><p class="t-note bal" style="margin-top:10px">${L("Starting the build during the review brings back 31 August, if the rest goes to plan.", "البدء بأعمال البناء أثناء المراجعة يُرجع موعد التشغيل إلى 31 أغسطس، إن سار الباقي حسب الخطة.")}</p><a class="act sm" href="${planWith("early")}">${L("See it on Plan", "عرض ذلك في الخطة")}</a></section></div><div class="acts">${act(L("Let Deputy choose the one difficult topic", "ترك اختيار الموضوع الصعب للنائب"), "#", { sm: true })}</div>`;
  function call(s2) {
    const wide2 = env.wide;
    const qs = QUESTIONS(s2);
    const left = openQ(s2);
    const shown = ["Solution design accepted", "Integration complete", RELEASE.name, "Go-live"];
    const side2 = `<section>${head(WE_OWE(), "", { sub: true })}<ul class="rows${releaseDay(s2) ? "" : " doubt"}" style="margin-top:4px">${OWED(s2).filter(([, n]) => shown.includes(n)).map(owedRow).join("")}</ul>${act(L("All 7, to the handover on 26 September", "كلها، وعددها 7، حتى التسليم في 26 سبتمبر"), "list:owed", { sm: true })}</section>
    <section>${head(THEY_OWE(), "", { sub: true })}<ul class="rows${releaseDay(s2) ? "" : " doubt"}" style="margin-top:4px">${OWING(s2).map(owedRow).join("")}</ul></section>`;
    const tools = `${act(L("Print", "طباعة"), "print", { sm: true })}${act(L("Copy as text", "نسخ كنص"), "copycall", { sm: true })}`;
    return `<section class="wrap"><div class="in">${phone() ? pageName(CALL(), left ? L(`${left} to answer`, count(left, [], ["سؤال واحد بلا إجابة", "سؤالان بلا إجابة", "أسئلة بلا إجابة", "سؤالًا بلا إجابة"])) : L("All answered", "أُجيب عنها كلها")) : `<header class="mast"><button class="act sm" data-do="endcall" data-key="endcall">${icon("CaretLeftBold", { size: 13, flip: true })}${L("Today", "اليوم")}</button><span class="t-body b">${CALL()}</span><span class="end">${tools}</span></header>`}
    ${lead(left ? say("call", "open", { n: left }) : say("call", "done"))}
    <p class="t-body mute bal" style="margin-top:8px">${env.rtl ? `<span class="line m5" dir="ltr">${typed("Salma Rahman")}, ${typed("Qamar Health Cluster")}</span>` : `<span style="display:inline-block">${typed("Salma Rahman")}, ${typed("Qamar Health Cluster")}.</span> `}${silence(s2, true)}</p>${left ? "" : `<div class="acts" style="margin-top:${phone() ? 16 : 20}px">${writeTo(s2, go, { wide: phone() })}<span class="t-note mute bal">${L("The four answers and their clauses, written back to her.", "الإجابات الأربع وبنودها، مكتوبة إلى العميل.")}</span></div>`}</div></section>
  <section class="wrap" style="padding-top:${phone() ? 24 : 32}px"><div class="in cols talk"><div class="c7 qs one"${wide2 ? "" : ' style="grid-column:1/-1"'}>${qs.map((q, i) => `<div class="ask${q.chosen && !q.still ? " answered" : ""}"><span class="t-name mute num">${i + 1}</span>${questionBlock(q, s2)}</div>`).join("")}</div><div class="c5 pile"${wide2 ? ' style="padding-inline-start:40px"' : ` style="grid-column:1/-1;margin-top:${phone() ? 44 : 56}px"`}>${side2}</div></div>
    <div class="in" style="margin-top:${phone() ? 28 : 36}px"><div style="border-top:1px solid var(--hair)">${locked("alone", s2.alone, mineAlone())}</div>${phone() ? `<div class="acts">${tools}</div>` : ""}</div></section>${paper(s2)}`;
  }
  var words2 = (h) => h.replace(/<button class="src"[^>]*>(.*?)<\/button>/g, "($1)").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  var outside = (s2) => {
    const from = { hosting: ["B.4"], testing: ["4.3", "B.2"], annex: ["1.1"], reports: ["6.2", "B.3"] };
    const answer3 = (q) => q.id === "testing" ? date(releaseDay(s2)) : q.id === "annex" ? L("file added", "أُضيف الملف") : words2(q.plain.find(([k]) => k === q.chosen)[1]).toLowerCase();
    const row = ([d, name, note2, by]) => [Array.isArray(d) ? dueOf(RELEASE, false) : date(d), name.replace(/\.$/, ""), words2(`${note2}${by ? ` ${src(by)}` : ""}`)];
    return { title: CALL(), day: `${weekday(TODAY)} ${date(TODAY)}`, with: ["Salma Rahman", "Qamar Health Cluster"], questions: QUESTIONS(s2).map((q) => ({ title: words2(q.title), from: from[q.id].map((k) => words2(src(k)).slice(1, -1)).join(L("; ", "؛ ")), answer: q.chosen ? L(`Answer: ${answer3(q)}`, `الإجابة: ${answer3(q)}`) : "" })), lists: [[WE_OWE(), OWED(s2).map(row)], [THEY_OWE(), OWING(s2).map(row)]] };
  };
  var callText = (s2) => {
    const o = outside(s2);
    return [o.title, o.day, o.with.join(", "), "", ...o.questions.map((q, i) => `${i + 1}. ${q.title} (${q.from})${q.answer ? ` ${q.answer}.` : ""}`), ...o.lists.flatMap(([h, rows]) => ["", h, ...rows.map(([d, name, note2]) => `${d}  ${name}. ${note2}`)])].join("\n");
  };
  var paper = (s2) => {
    const o = outside(s2);
    return `<article class="onpaper"><h1>${o.title}</h1><p>${o.day}</p><p dir="ltr">${o.with.map((n) => typed(n)).join(", ")}</p><h2>${L("Questions", "الأسئلة")}</h2><ol>${o.questions.map((q, i) => `<li><span>${i + 1}</span><div><p>${q.title}</p><p>${q.from}</p>${q.answer ? `<p><b class="b" style="color:var(--ink)">${q.answer}</b></p>` : ""}</div></li>`).join("")}</ol>${o.lists.map(([h, rows]) => `<h2>${h}</h2><ul>${rows.map(([d, name, note2]) => `<li><b class="b nb">${d}</b><div><p>${typed(name)}</p><p>${note2}</p></div></li>`).join("")}</ul>`).join("")}</article>`;
  };
  var DAYS2 = { good: "2027-02-28", clear: "2027-04-18", new: "2027-01-11" };
  var readyRow = ([who, name, more2]) => `<li><a class="row by" href="#">${face(PEOPLE[who][0], PEOPLE[who][2], "small")}<span class="grow"><span class="two" style="font-weight:500">${typed(name)}</span><span class="t-note mute">${typed(PEOPLE[who][1])}${more2 ? ` · ${more2}` : ""}</span></span></a></li>`;
  var starts = (d) => L(`planned from ${date(d)}`, `مخطط من ${date(d)}`);
  function other(s2) {
    const d = DAYS2[s2.day];
    const wide2 = env.wide;
    const page3 = {
      good: {
        st: ["open"],
        lead: say("today", "met", { early: 7 }),
        pic: "good",
        acts: go(L("Prepare the payment request", "إعداد طلب الدفعة"), "none", { wide: phone() }) + act(L("Read the acceptance", "قراءة القبول"), "#"),
        note: L(`This acceptance releases ${percent(20)} of the fee ${src("8.2")}`, `يُطلق هذا القبول ${percent(20)} من الأتعاب ${src("8.2")}`),
        next: [L("Can start now", "يمكن أن يبدأ الآن"), [["tariq", "Build appointment booking", starts("2027-03-01")], ["sami", "Integrate with the hospital information system", starts("2027-03-01")]]],
        coming: [["2027-03-15", typed("The client’s written approval of the hosting company."), L("Needed from Qamar", "مطلوبة من العميل"), "D1"], ["2027-04-30", typed("Integration complete"), L("In the contract. The Schedule has it on 25 April.", "في العقد، وهو في الجدول الزمني 25 أبريل.")]]
      },
      clear: {
        st: [],
        lead: say("today", "clear"),
        pic: "clear",
        acts: "",
        next: [L("Under way", "قيد التنفيذ"), [["sami", "Integrate with the hospital information system"], ["tariq", "Build test results and prescription renewals"], ["rami", "Production environment ready"]]],
        dates: true,
        coming: [["2027-05-13", typed("Production environment ready"), L("Due in the Schedule. 15 May in the contract", "موعده في الجدول الزمني، و15 مايو في العقد"), "B.5"], ["2027-05-23", typed("Anonymised test data from the client"), L("Planned, from Salma Rahman", `مخطط · ${person("salma")}`)], [["2027-06-15", L("15 or 22 Jun", "15 أو 22 يونيو")], typed("Release for user acceptance testing"), L("The contract holds both dates.", "والموعدان كلاهما في العقد.")]]
      },
      new: {
        st: ["open"],
        lead: say("today", "facts", { n: 33 }),
        pic: "fresh",
        acts: go(L("Check the first fact", "مراجعة المعلومة الأولى"), "none", { wide: phone() }) + act(L("Read the contract", "قراءة العقد"), "#"),
        note: L("Planning uses only what you confirm.", "لا يُبنى التخطيط إلا على ما تؤكده."),
        next: [L("After that", "وبعد ذلك"), null],
        coming: [["2027-01-17", typed("Project kick-off"), inContract(), "M1"], ["2027-03-07", typed("Solution design accepted"), inContract(), "M2"], ["2027-04-30", typed("Integration complete"), inContract(), "M3"]]
      }
    }[s2.day];
    const after = page3.next[1] ? `<ul class="rows" style="margin-top:4px">${page3.next[1].map(readyRow).join("")}</ul>` : `<ul class="rows" style="margin-top:4px">${[[4, L("issues to settle in the contract", "مسائل في العقد للحسم")], [3, L("questions only the client can answer", "أسئلة لا يجيب عنها إلا العميل")], [7, L("plans to draft from what you confirm", "خطط تُصاغ مما تؤكده")]].map(quietRow).join("")}</ul>`;
    const top = `${phone() ? `<p class="named t-note" style="min-height:44px"><span class="mute">${weekday(d)} ${date(d)}</span>${page3.st.length ? strip(page3.st) : ""}</p>` : mast(d, page3.st)}
    ${lead(page3.lead)}<div data-draw="${page3.pic}" style="margin-top:${phone() ? 28 : 40}px"></div>
    ${page3.acts ? `<div class="acts" style="margin-top:${phone() ? 24 : 32}px">${page3.acts}${page3.note ? `<span class="t-note mute">${page3.note}</span>` : ""}</div>` : ""}`;
    return `<section class="wrap"><div class="in">${top}</div></section><section class="wrap band" style="margin-top:${wide2 ? 56 : 40}px"><div class="in cols"><div class="c6">${head(page3.next[0])}${after}</div><div class="c6"${phone() ? ' style="margin-top:36px"' : ""}>${head(L("Coming up", "المواعيد القادمة"))}<ul class="rows${page3.dates ? " doubt" : ""}" style="margin-top:4px">${page3.coming.map(comingRow).join("")}</ul></div></div></section><section class="wrap" style="padding-top:12px"><div class="in">${foot(s2, false)}</div></section>`;
  }
  var FACTS2 = () => [[4, L("Scope", "النطاق")], [5, L("Deliverables", "المُخرَجات")], [2, L("Acceptance", "القبول")], [7, L("Milestones", "المعالم")], [6, L("Payments", "الدفعات")], [1, L("Penalty", "الغرامة")], [8, L("Obligations", "الالتزامات")]];
  var fresh = () => `<div class="facts">${FACTS2().map(([n, w]) => `<a href="#" class="fact"><span class="t-note"><b class="b">${w}</b> <span class="mute num">${n}</span></span>${stones(Array(n).fill("open"), { alt: count(n, ["fact to check", "facts to check"], ["معلومة واحدة", "معلومتان", "معلومات", "معلومة"]) })}</a>`).join("")}</div>`;
  var goodPic = (w) => {
    const [a, b] = LATE();
    const fin = (d) => L(`Finished ${date(d)}`, `أُنجزت في ${date(d)}`);
    return chain(w, { today: DAYS2.good, late: [{ ...a, note: person("yousef"), done: fin("2027-02-14") }, { ...b, note: person("dana"), done: fin("2027-02-10") }], then: [{ ...REVIEW(), done: true, lines: [person("salma"), L("10 working days", "10 أيام عمل")], short: `${person("salma")} · ${L("10 working days", "10 أيام عمل")}` }, { ...ACCEPT(), done: true, lines: [L("28 February", "28 فبراير")], short: L("28 February", "28 فبراير") }], early: { days: 7, from: "2027-02-28", due: "2027-03-07", words: L("7 days early", "قبل موعده بسبعة أيام") }, wait: { n: 15, words: [L("15 others", "15 التزامًا"), L("no longer wait", "لم تعد تنتظر")] } });
  };
  var golive = (s2) => s2.day === "good" || s2.day === "clear" ? env.size === "phone" ? L(`Go-live ${shortDate("2027-08-22")} if the rest goes to plan`, `التشغيل ${shortDate("2027-08-22")} إن سار الباقي حسب الخطة`) : `<span>${L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`)}</span><span>${L(`${shortDate("2027-08-22")} if the rest goes to plan`, `${shortDate("2027-08-22")} إن سار الباقي حسب الخطة`)}</span>` : void 0;
  function light(e) {
    const at2 = e.target.closest?.("[data-holds]");
    const pic = document.querySelector("[data-draw=chain] .draw");
    if (!pic) return;
    pic.classList.toggle("lit", !!at2);
    if (at2) for (const el of pic.querySelectorAll("[data-lane]")) el.classList.toggle("on", at2.dataset.holds.split(" ").includes(el.dataset.lane));
  }
  var past = (d, name) => d < TODAY ? `<span class="latew">${isMilestone(name) ? lateWords(between(d, TODAY)) : late(between(d, TODAY))}</span>` : "";
  var listed = (s2) => ([name, d, who]) => ({ name: typed(name), plain: name, note: people(who), end: name !== RELEASE.name ? `${shortDate(d)}${past(d, name)}` : releaseDay(s2) ? `${shortDate(releaseDay(s2))}<span>${L("recorded today", "سُجّل اليوم")}</span>` : dueOf(RELEASE) });
  var set2 = (key, value, words3) => (_, a) => {
    a.state[key] = value;
    a.render();
    a.tell(words3?.(a.state) ?? "");
  };
  var UNDONE = () => L("Undone", "تُراجع عنه");
  var recorded = (s2, key) => `${key === "hosting" && s2.hosting === "no" ? NOT_YET() : L("Recorded today", "سُجّلت الإجابة اليوم")}. ${FOUR(s2).join(" ")}`;
  var answer = (key) => (v, a) => {
    a.state[key] = v;
    a.render();
    a.tell(recorded(a.state, key));
  };
  var page = {
    title: ["Today", "اليوم"],
    state: (o) => ({ day: ["good", "clear", "new"].includes(o.state) ? o.state : void 0, call: /^call/.test(o.state), at: o.state === "question" ? 1 : Number(/^card(\d)$/.exec(o.state)?.[1] ?? 1) - 1, q: o.state === "question" ? "hosting" : null, asked: false, drafted: o.state === "message" ? { questions: true } : {}, alone: o.state === "callopen", ...o.state === "callnot" ? { hosting: "no", testing: "22", annex: true, reports: "both" } : o.state === "callsome" ? { hosting: "yes", testing: "22" } : o.state === "callall" ? { hosting: "yes", testing: "22", annex: true, reports: "both" } : {}, want: o.state }),
    frame: (s2) => ({ space: "today", count: s2.day ? s2.day === "clear" ? 0 : 1 : states(s2).length, early: !!s2.day, golive: s2.call && phone() ? "" : golive(s2), drafts: s2.day ? 0 : void 0, today: s2.day ? DAYS2[s2.day] : TODAY, band: !s2.day && !s2.call, back: s2.call ? ["today", L("Today", "اليوم")] : void 0 }),
    render: (s2) => s2.call ? call(s2) : s2.day ? other(s2) : trouble(s2),
    draw: {
      chain: chainPic,
      fresh,
      good: goodPic,
      clear: (w) => countdown(w, { today: DAYS2.clear, until: "2027-04-30", marksAt: [{ date: "2027-04-25", words: L("Integration complete in the Schedule", "اكتمال التكامل في الجدول الزمني") }, { date: "2027-04-30", words: L("Its date in the contract", "موعده في العقد") }] }),
      waits: (w) => waits(w, { items: [{ days: 5, from: TODAY, words: L(`<b class="b">${days(5)}</b> until it is needed, 15 March ${src("D1")}`, `<b class="b">بقيت 5 أيام</b> على موعد الموافقة، 15 مارس ${src("D1")}`) }, { days: 49, from: TODAY, words: L(`<b class="b">Seven weeks</b> is what it took last time ${src("lesson")}`, `<b class="b">سبعة أسابيع</b> استغرقتها الموافقة في المرة السابقة ${src("lesson")}`) }] }),
      moves: (w, s2) => moves(w, { rows: PAST, today: TODAY, from: "2027-01-21", to: "2027-05-31", p: s2.p ?? 1 })
    },
    /** The drawings as lists: the same names and dates, all of them. */
    lists: {
      chain: (s2) => ({ title: L("What waits on two late tasks", "ما ينتظر المهمتين المتأخرتين"), note: L("The date is the one each commitment is due.", "التاريخ هو موعد كل التزام."), groups: [[L("The two late tasks", "مهمتان متأخرتان"), LATE().map((r) => ({ name: r.name, plain: r.plain, note: r.note, state: "late", end: `${shortDate(r.due)}<span class="latew">${r.lateWords}</span>` })), true], [L("Wait on both", "التزامان ينتظرانهما معًا"), [{ ...listed(s2)(HELD.main[0]), note: `${people(HELD.main[0][2])}<br>${L("Starts when both are in", "تبدأ بعد وصولهما")}`, end: shortDate(HELD.main[0][1]) }, listed(s2)(HELD.main[1])], true], [L("Start after the acceptance", "تبدأ بعد القبول"), HELD.after.map(listed(s2))], [L("Wait on the document alone", "التزامان ينتظران الوثيقة وحدها"), HELD.document.map(listed(s2)), true]] }),
      moves: () => ({ title: L("24 tasks that would move", "24 مهمة ستُنقل"), note: L("Its finish now, and once moved.", "موعد انتهائها الآن، وبعد النقل."), groups: [[L("Planned before today", "مخططة قبل اليوم"), PAST], [L("Follow them", "تليها"), WORK.filter((r) => !PAST.includes(r))]].map(([h, rows]) => [h, rows.map(([name, , to, , next, who]) => ({ name: typed(name), plain: name, note: people(who), end: `${shortDate(next)}<span>${L(`now ${shortDate(to)}`, `الآن ${shortDate(to)}`)}</span>` }))]) }),
      owed: (s2) => ({ title: WE_OWE(), groups: [["", OWED(s2).map(([d, name, note2]) => {
        const day2 = Array.isArray(d) ? null : d;
        return { name: typed(name), plain: name, note: `${L("Due ", "الموعد ")}${day2 ? date(day2) : dueOf(RELEASE, false)}`, end: day2 ? shortDate(day2) : dueOf(RELEASE), ...note2 === settledOn() ? { note: note2 } : { note: words2(note2) } };
      })]] })
    },
    mine: (s2) => draftsMade(s2, { questions: WRITE, answers: WRITE }),
    /** The brief for the call is read beside someone else. */
    folds: (s2) => !!s2.call,
    /** Turning the phone keeps the card in the hand. */
    hold,
    /** The stones follow the card in the hand, and only that card's words show. */
    after: (s2, a) => {
      const el = document.querySelector("[data-deck]");
      if (!el) return;
      hold(s2);
      const cards = [...el.children];
      const dots3 = [...document.querySelectorAll(".dots button")];
      el.addEventListener("scroll", () => {
        if (innerWidth !== env.width || !el.isConnected) return;
        const at2 = Math.min(cards.length - 1, Math.round(Math.abs(el.scrollLeft) / step2(el)));
        if (at2 === s2.at) return;
        s2.at = at2;
        cards.forEach((c, i) => {
          c.inert = i !== at2;
          if (i === at2) c.removeAttribute("aria-hidden");
          else c.setAttribute("aria-hidden", "true");
        });
        dots3.forEach((d, i) => i === at2 ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current"));
        a.tell(`${dots3[at2]?.getAttribute("aria-label") ?? cards[at2].querySelector(".t-lead").textContent}`);
      }, { passive: true });
    },
    opens: (s2) => {
      if (s2.want === "message") {
        s2.reading = "questions";
        return () => draftPanel(LETTERS.questions(s2));
      }
      return s2.want === "list" ? () => listPanel(page.lists.chain(s2)) : null;
    },
    /** A late task lights what it holds, for a pointer and for the keyboard alike. */
    listen: { mouseover: light, focusin: light },
    on: {
      ...drafting(LETTER),
      card: (i, a) => {
        const el = document.querySelector("[data-deck]");
        a.state.at = -1;
        el.scrollTo({ left: (env.rtl ? -1 : 1) * i * step2(el), behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth" });
        if (Math.round(Math.abs(el.scrollLeft) / step2(el)) === Number(i)) {
          a.state.at = Number(i);
          a.render();
        }
      },
      ask: set2("asked", true, () => L("Asked Yousef and Dana today", "سُئلا اليوم عن موعد الإنجاز")),
      unask: set2("asked", false, UNDONE),
      private: (_, a) => {
        a.state.private = !a.state.private;
        a.render();
      },
      alone: (_, a) => {
        a.state.alone = !a.state.alone;
        a.render();
      },
      move: set2("moved", true, () => L("24 tasks moved", "نُقلت 24 مهمة")),
      notnow: set2("notNow", true, () => L("Not this week", "ليس هذا الأسبوع")),
      unmove: (_, a) => {
        const back = a.state.moved ? "move" : "notnow";
        a.state.moved = false;
        a.state.notNow = false;
        a.render();
        a.land(back);
        a.tell(UNDONE());
      },
      look: (v, a) => {
        a.state.looked = v;
        a.render();
        a.tell(L(`Turned out: ${outcome(a.state).toLowerCase()}`, `النتيجة: ${outcome(a.state)}`));
      },
      unlook: (_, a) => {
        const was = a.state.looked;
        a.state.looked = null;
        a.render();
        a.land(`look:${was}`);
        a.tell(UNDONE());
      },
      hosting: answer("hosting"),
      testing: answer("testing"),
      reports: answer("reports"),
      file: (_, a) => answer("annex")(true, a),
      unfile: set2("annex", false, UNDONE),
      open: (id, a) => {
        const was = a.state.q;
        a.state.q = id || null;
        a.render();
        a.land(id ? `q-${id}` : `open:${was}`);
      },
      unanswer: (_, a) => {
        Object.assign(a.state, { hosting: null, testing: null, reports: null, annex: false, q: null });
        a.render();
        a.tell(UNDONE());
      },
      none: () => {
      },
      call: (_, a) => {
        a.state.call = true;
        a.state.alone = false;
        a.render();
        scrollTo(0, 0);
      },
      endcall: (_, a) => {
        a.state.call = false;
        a.render();
        a.land("call");
      },
      print: () => print(),
      copycall: (_, a) => {
        navigator.clipboard?.writeText(bare(callText(a.state))).catch(() => {
        });
        a.tell(L("Copied", "نُسخ النص"));
      }
    }
  };
  var today_default = page;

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
  function side({ space, sub, count: count2, early, met, golive: golive2, today, drafts }) {
    const nav = SPACES.map(([k, ic2, en, ar2]) => {
      const here = k === space;
      const on2 = here && !sub;
      const subs = here && PAGES[k] ? PAGES[k].map(([id, e, a, gap]) => `<a href="${href(id)}" class="sub${gap ? " gap" : ""}${id === sub ? " on" : ""}"${attrs({ "aria-current": id === sub ? "page" : null })}>${L(e, a)}</a>`).join("") : "";
      return `<a href="${href(k)}" class="${on2 ? "on" : ""}"${attrs({ "aria-current": on2 ? "page" : null })}>${icon(here ? `${ic2}Fill` : ic2)}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar2), count2) : `<span>${L(en, ar2)}</span>`}</a>${subs}`;
    }).join("");
    return `<aside class="side" aria-label="${L("Main navigation", "التنقل الرئيسي")}">
    <button class="proj" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><span class="p">${typed(NAME)}${icon("CaretUpDownBold", { size: 14 })}</span>${goLine(196, { early, met, today })}<span class="g">${golive2 ?? twoDates(early)}</span></button>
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
  function phoneBars({ space, count: count2, early, golive: golive2, band, back, drafts }) {
    const live = golive2 ?? (early ? L(`Go-live ${shortDate(GOLIVE.due)} in the contract`, `التشغيل ${shortDate(GOLIVE.due)} في العقد`) : L(`Go-live <span class="latew">${shortDate(GOLIVE.pace)} at the pace so far</span>`, `التشغيل <span class="latew">${shortDate(GOLIVE.pace)} بالوتيرة الحالية</span>`));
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

  // kit/draw/reach.mjs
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
  var sheet = ({ title, plain: plain2, mark = "", back, sub = "", more: more2, body, foot: foot2 = "", cls = "" }) => `<div class="scrim" data-close></div><section class="panel ${cls}" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${(plain2 ?? title).replace(/<[^>]+>/g, "").replace(/"/g, "&quot;")}" tabindex="-1">${phone() ? '<i class="grab" aria-hidden="true"></i>' : ""}<header class="phd">${back ? `<button class="sq" style="margin:-10px;margin-inline-end:-4px" data-do="${back[0]}" data-key="${back[0]}" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon("CaretLeftBold", { flip: true })}</button>` : mark ? `<span class="pmk">${mark}</span>` : ""}<span class="grow"><h2 class="t-name" tabindex="-1">${title}</h2>${sub ? `<span class="t-note mute" style="display:block;margin-top:2px">${sub}</span>` : ""}</span>${more2 ? `<button class="sq" data-menu="more" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button>` : ""}<button class="sq x" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot2 ? `<footer>${foot2}</footer>` : ""}</section>${more2 ? `<div class="menu" id="more" role="menu" hidden>${more2}</div>` : ""}`;
  var menuItem = (words3, to, ic2, cls = "") => `<button role="menuitem" class="${cls}" data-do="${to}" data-key="${to}">${ic2 ? icon(ic2) : ""}${words3}</button>`;
  var fold = (key, name, value, open, body = "") => `<div class="fold1"><button class="foldrow" data-do="fold:${key}" data-key="fold:${key}" aria-expanded="${!!open}"${open ? ` aria-controls="f-${key}"` : ""}><span class="m5">${name}</span><span class="t-note mute val">${open ? "" : value}</span>${icon("CaretDownBold", { size: 14, cls: open ? "up" : "" })}</button>${open ? `<div class="foldin" id="f-${key}">${body}</div>` : ""}</div>`;
  var fact = (name, value, to) => `<div class="fact1"><span class="t-note mute">${name}</span>${to ? `<button class="val1" data-do="${to}" data-key="${to}"><span class="m5">${value}</span>${icon("CaretDownBold", { size: 12, cls: "mute" })}</button>` : `<span class="m5 val1">${value}</span>`}</div>`;
  var share = (n, key = "pct") => `<div class="pct"><div class="pcth">${env.rtl ? `<span class="t-note mute">اكتمل</span><b class="t-name num grow">${percent(n)}</b>` : `<b class="t-name num">${percent(n)}</b><span class="t-note mute grow">done</span>`}<button class="sq ring" data-do="${key}:-5" data-key="${key}-" aria-label="${L("Less", "أقل")}"${n <= 0 ? ' aria-disabled="true"' : ""}>${icon("MinusBold", { size: 16 })}</button><button class="sq ring" data-do="${key}:5" data-key="${key}+" aria-label="${L("More", "أكثر")}"${n >= 100 ? ' aria-disabled="true"' : ""}>${icon("PlusBold", { size: 16 })}</button></div><div class="pbar" aria-hidden="true"><i style="width:${n}%"></i></div></div>`;
  var writing = ({ label: label2, hint, send, to = "none", ask, attach, name = "say" }) => `<label class="field wbox"><span class="sr">${label2}</span><textarea rows="1" data-write data-field="${name}" placeholder="${hint ?? label2}"${ask ? " data-ask" : ""}></textarea>${attach ? `<button class="sq" data-do="none" aria-label="${L("Attach a file or a photo", "إرفاق ملف أو صورة")}">${icon("Paperclip")}</button>` : ""}<button class="sq send" data-do="${to}" aria-label="${send}" aria-disabled="true">${icon("ArrowUpBold", { size: 18 })}</button></label>`;
  var unsaved = (words3, why) => `<p class="unsaved" role="alert">${icon("WarningCircleFill", { size: 18, cls: "latew" })}<span><b class="b">${words3}</b> <span class="mute">${why}</span></span></p>`;
  var area = (label2, value, o = {}) => `<label style="display:block">${label2 ? `<span class="t-note b" style="display:block;margin-bottom:6px">${label2}</span>` : ""}<span class="field area${o.error ? " bad" : ""}"><textarea rows="${o.rows ?? 2}" style="--rows:${o.rows ?? 2}"${attrs({ placeholder: o.hint, "data-field": o.name, "aria-label": label2 ? null : o.hint, "data-ask": o.first, lang: value ? "en" : null, dir: value ? "ltr" : null })}>${value ?? ""}</textarea></span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;
  var FAR = 365;
  var FIRST = day(TODAY) + 1;
  var within = (n) => Math.min(day(TODAY) + FAR, Math.max(FIRST, n));
  var typedDay = (words3) => {
    const m = /(\d{1,2})\s+(\S+?)(?:\s+(\d{4}))?\s*$/.exec(words3.trim().replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    if (!m) return null;
    const at2 = Array.from({ length: 12 }, (_, i) => date(`2027-${String(i + 1).padStart(2, "0")}-01`).replace(/^\D*1\s*/, "").trim().toLowerCase()).findIndex((n) => n.startsWith(m[2].toLowerCase().slice(0, 9)) && m[2].length > 2);
    return at2 < 0 ? null : `${m[3] ?? TODAY.slice(0, 4)}-${String(at2 + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  };
  var saidDay = (v, first) => v ? `${weekday(v)} ${date(v)}` : first ?? L("No day yet", "بلا موعد");
  var grip = null;
  var redrawing = false;
  var rulerListen = {
    pointerdown: (e, a) => {
      const el = e.target.closest?.("[data-ruler]");
      if (!el) return;
      const key = el.dataset.ruler;
      const v = a.state[key] ?? a.state[`${key}At`];
      grip = { el, key, x: e.clientX, c: v ? day(v) : rulerRest(el.clientWidth, TODAY), moved: false };
    },
    pointermove: (e, a) => {
      if (!grip) return;
      const by = Math.round((grip.x - e.clientX) * (env.rtl ? -1 : 1) / rulerPitch());
      if (!by && !grip.moved) return;
      grip.moved = true;
      const at2 = iso(within(grip.c + by));
      a.state[`${grip.key}At`] = at2;
      grip.el.innerHTML = ruler(grip.el.clientWidth, { value: at2, centre: at2, today: TODAY });
    },
    pointerup: (e, a) => {
      if (!grip) return;
      const { el, key, c, moved } = grip;
      grip = null;
      const r = el.getBoundingClientRect();
      a.state[key] = moved ? a.state[`${key}At`] : iso(within(c + (env.rtl ? -1 : 1) * Math.round((e.clientX - r.left - r.width / 2) / rulerPitch())));
      settled(a, key);
      a.render();
      document.querySelector(`[data-ruler="${key}"]`)?.focus({ preventScroll: true });
    },
    change: (e, a) => {
      const key = e.target.dataset?.field;
      if (redrawing || !key || !document.querySelector(`[data-ruler="${key}"]`)) return;
      const d = typedDay(e.target.value);
      const good = d && day(d) >= FIRST;
      const stays = document.activeElement === e.target;
      if (good && a.state[key] === d && !stays) return;
      a.state[key] = good ? d : null;
      a.state[`${key}Wrong`] = !good;
      if (good) {
        a.state[`${key}Typed`] = false;
        delete a.state.typed[key];
      }
      a.render();
      if (stays) document.querySelector(good ? `[data-key="typeday:${key}"]` : `[data-field="${key}"]`)?.focus({ preventScroll: true });
      a.tell(good ? saidDay(d) : L("Give tomorrow or a later day", "يُختار الغد أو يوم بعده"));
    }
  };
  var typeAlong = (e, a) => {
    const key = e.target.dataset?.field;
    if (!key || !document.querySelector(`[data-ruler="${key}"]`)) return;
    const d = typedDay(e.target.value);
    const v = d && day(d) >= FIRST ? d : null;
    if (v === (a.state[key] ?? null) && !a.state[`${key}Wrong`]) return;
    const at2 = e.target.selectionStart;
    a.state[key] = v;
    a.state[`${key}Wrong`] = false;
    redrawing = true;
    a.render();
    redrawing = false;
    const f2 = document.querySelector(`[data-field="${key}"]`);
    f2?.focus({ preventScroll: true });
    f2?.setSelectionRange(at2, at2);
  };
  var settled = (a, key) => {
    a.state[`${key}Wrong`] = false;
    a.state[`${key}Typed`] = false;
    if (a.state.typed) delete a.state.typed[key];
  };
  var rulerKeys = (e, a) => {
    const el = e.target.closest?.("[data-ruler]");
    if (!el) return false;
    const key = el.dataset.ruler;
    const now = day(a.state[key] ?? TODAY);
    const dir = env.rtl ? -1 : 1;
    const to = { ArrowRight: now + dir, ArrowLeft: now - dir, ArrowUp: now + 1, ArrowDown: now - 1, PageUp: now + 7, PageDown: now - 7, Home: FIRST, End: day(TODAY) + FAR }[e.key];
    if (!to) return false;
    e.preventDefault();
    settled(a, key);
    a.state[key] = iso(within(to));
    a.render();
    return true;
  };
  var rulerOn = {
    dayis: (v, a) => {
      const [key, d] = v.split("/");
      a.state[`${key}Other`] = d === "other";
      if (d !== "other") {
        settled(a, key);
        a.state[key] = d;
      }
      a.render();
      if (d === "other") document.querySelector(`[data-ruler="${key}"]`)?.scrollIntoView({ block: "center" });
    },
    dayby: (v, a) => {
      const [key, by] = v.split("/");
      settled(a, key);
      a.state[key] = iso(within(day(a.state[key] ?? TODAY) + Number(by)));
      a.render();
      a.tell(saidDay(a.state[key]));
    },
    typeday: (key, a) => {
      a.state[`${key}Typed`] = true;
      a.render();
      document.querySelector(`[data-field="${key}"]`)?.focus();
    },
    untype: (key, a) => {
      settled(a, key);
      a.render();
      document.querySelector(`[data-ruler="${key}"]`)?.focus({ preventScroll: true });
    }
  };

  // kit/sheets-states/draw.mjs
  var lost = (a, b, n, y) => {
    const p = (b - a) / (n + 1);
    return p >= 3.2 ? ticks(0, n, a + p - 1, y, { pitch: p, tone: "var(--late)" }) : bar(a + 3, b - 3, y - 4, { tone: "var(--late)", h: 8 });
  };
  var wideOf = (words3, weight = 500, size = 13) => widthOf(words3, { size, weight }) + 10;
  function taskTime(w, { from, due, to, started, lands, today = TODAY }) {
    const late2 = day(today) > day(due);
    const end = Math.max(day(today), day(to ?? due), day(due), lands ? day(lands) : 0);
    const X = scale(Math.min(day(from), day(today)), end, 4, w - (lands ? 10 : 4));
    const s2 = small();
    const y = s2 + 26;
    const labels = [];
    let svg = "";
    let over2 = "";
    const x1 = X.at(day(from));
    const xd = X.at(day(due));
    const xt = X.at(day(today));
    const xe = X.at(day(to ?? due));
    const put = (x, top, html, n, a) => labels.push(label(x, top, html, { w: n, a }));
    if (started) svg += bar(x1, Math.min(xd, xt), y - 4, { h: 8 });
    else svg += bar(x1, xe, y - 4, { kind: "plan", h: 10 });
    if (started && !late2) svg += bar(xt, xe, y - 4, { kind: "plan", h: 10 });
    if (late2) svg += lost(xd, xt, between(due, today), y);
    over2 += vline(xd, y - 18, y + 6, { line: "var(--ink)", w: 2, cap: "round" }) + vline(xt, y - 22, y + 6, { line: "var(--today)", w: 2.5, cap: "round" });
    const tw = 60 * env.scale;
    put(Math.min(Math.max(xt, 0), w), 0, `<b class="t-small b todayw">${L("Today", "اليوم")}</b>`, tw, xt > w - tw / 2 ? "end" : xt < tw / 2 ? "start" : "mid");
    const st = started ? L(`Started ${shortDate(from)}`, `بدأت ${shortDate(from)}`) : L(`Planned from ${shortDate(from)}`, `مخططة من ${shortDate(from)}`);
    const sw = wideOf(st);
    const words3 = L(`Due ${shortDate(due)}`, `موعدها ${shortDate(due)}`);
    const wd = wideOf(words3, 600);
    const dueHtml = `<b class="t-small b nb">${words3}</b>`;
    const apart = to && to !== due;
    const foot2 = y + 11;
    let left = 0;
    let h = foot2 + s2 + 2;
    if (apart) put(Math.min(Math.max(xd, wd / 2), w - wd / 2), 0, dueHtml, wd, "mid");
    else {
      const mid = Math.min(Math.max(0, xd - wd / 2), w - wd);
      const at2 = sw + 8 <= mid ? mid : sw + 8 <= xd - 3 ? Math.min(xd - 3, w - wd) : mid;
      put(at2, foot2, dueHtml, wd, "start");
      left = at2;
    }
    if (apart || sw + 8 <= left) put(0, foot2, `<span class="t-small mute nb">${st}</span>`, sw, "start");
    if (apart) {
      const n = between(due, to);
      const pw = `${L(`Planned ${shortDate(to)}`, `مخططة حتى ${shortDate(to)}`)}`;
      const more2 = L(`${days(n)} after`, `بعده ${byDays(n)}`);
      const all = wideOf(`${pw}, ${more2}`, 600);
      const one = all + sw + 8 <= w;
      put(xe, foot2 + (one ? 0 : s2 + 2), `<span class="t-small nb">${pw}${L(", ", "، ")}<b class="b">${more2}</b></span>`, all, "end");
      if (!one) h += s2 + 2;
    }
    if (lands) {
      const past2 = between(due, lands);
      const tone = past2 > 0 ? "var(--late)" : "var(--ink)";
      const xl = X.at(day(lands));
      over2 += path(`M${xt + 4} ${y - 4}H${xl - 11}`, { line: tone, w: 2.5, dash: "5 4" }) + landing(xl, y - 4, { r: 7.5, tone });
      const say2 = `<b class="t-small b nb${past2 > 0 ? " latew" : ""}">${shortDate(lands)}${past2 > 0 ? `${L(", ", "، ")}${late1(past2)}` : ""}</b>`;
      const n = wideOf(`${shortDate(lands)}, ${late1(past2)}`, 600);
      const one = left + wd + 8 + n <= w;
      put(w, foot2 + (one ? 0 : s2 + 2), say2, n, "end");
      if (!one) h += s2 + 2;
    }
    return frame({ w, h, svg, over: over2, labels, alt: late2 ? L(`Due ${date(due)}, ${days(between(due, today))} ago`, `الموعد ${date(due)}، قبل ${daysOf(between(due, today))}`) : void 0 });
  }
  var late1 = (n) => L(`${days(n)} late`, `متأخرة ${daysOf(n)}`);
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
    const row = (on2, words3, attr, lang) => `<button role="menuitemradio" aria-checked="${on2}" ${on2 ? 'data-do="none"' : attr}${lang ? ` lang="${lang}"` : ""}><span class="grow">${words3}</span>${on2 ? icon("CheckBold", { size: 14 }) : ""}</button>`;
    const part = (label2, rows) => `<div role="group" aria-label="${label2}"><p class="t-small mute mhead">${label2}</p>${rows.join("")}</div>`;
    return `<div class="menu" id="account" role="menu" aria-label="${name}" hidden><div class="mwho"><b class="b">${typed(name)}</b><span class="t-small mute">${typed(mail)}</span></div><hr>
  ${part(L("Appearance", "المظهر"), looks().map(([k, words3]) => row(env.look === k, words3, k === "auto" ? 'data-do="none"' : "data-look")))}<hr>${part(L("Language", "اللغة"), [row(env.lang === "en", "English", "data-lang", "en"), row(env.lang === "ar", "العربية", "data-lang", "ar")])}<hr>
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
    const open = drafts.find((d) => d.id === s2.draft);
    const settled2 = s2.settled ?? {};
    if (open) {
      const was = settled2[open.id];
      return sheet({
        title: open.kind,
        cls: "dp",
        back: ["draft", L("Deputy", "النائب")],
        body: `${s2.editing ? area("", open.words, { rows: 4, hint: L("The words", "النص"), name: "draftwords" }) : `<button class="dwords" data-do="edit" data-key="edit"><span class="sr">${L("Change the words", "تعديل النص")}: </span><span class="t-name" lang="en" dir="ltr">${keep(open.words)}</span>${icon("PencilSimple", { size: 18, cls: "mute" })}</button>`}
      <div class="proof"><p class="t-note mute">${L("From", "من")} ${open.by}</p>${open.quote ? `<p class="quote said1" lang="en" dir="ltr">${open.quote}</p>` : ""}</div>${open.facts().map(([a, b]) => `<div class="fact1"><span class="t-note mute">${a}</span><button class="val1" data-do="none"><span class="m5">${b}</span>${icon("CaretDownBold", { size: 12, cls: "mute" })}</button></div>`).join("")}`,
        foot: was ? `<div class="acts">${done(was === "yes" ? L(`Recorded as ${open.as}`, `سُجّلت بوصفها ${open.as}`) : L("Set aside", "استُبعدت"), `unsettle:${open.id}`, `settle:${open.id}/yes settle:${open.id}/no`)}</div>${nextOf(drafts, settled2, open)}` : `<div class="acts">${go(L(`Record as ${open.as}`, `تسجيلها ${open.as}`), `settle:${open.id}/yes`)}${act(L("Set aside", "استبعادها"), `settle:${open.id}/no`)}</div><p class="t-small mute">${L("Deputy drafted this. You record it in your own name.", "صاغها النائب، وتُسجَّل باسمك.")}</p>`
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
    <div style="margin-top:18px">${fold("log", L("What Deputy did", "ما أنجزه النائب"), L("Last today", "آخره اليوم"), s2.fold?.log, `${LOG().map(([d, rows]) => `<h4 class="t-small mute">${d}</h4><ul class="rows log">${rows.map(([w, k]) => `<li class="t-note"><span class="grow">${w}</span>${k ? `<span class="mute" style="text-align:end">${k}</span>` : ""}</li>`).join("")}</ul>`).join("")}${act(L("All of it", "السجل كاملًا"), "#", { sm: true })}`)}</div>`, foot: askFoot() });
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
    const on2 = !!o.on && !phone();
    return `<li role="none"><a class="hit${on2 ? " on" : ""}" role="option" aria-selected="${on2}" href="${o.to ?? "#"}"${o.do ? ` data-do="${o.do}"` : ""}><span class="hm">${mark}</span><span class="grow"><span class="hn${o.quiet ? " quiet" : ""}">${name}</span>${says?.length ? `<span class="t-note mute" style="display:block">${says.filter(Boolean).join(" · ")}</span>` : ""}</span>${o.end ?? ""}</a></li>`;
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
  var QUESTIONS2 = { ask: ASKED, refused: REFUSED };
  var isQuestion = (q) => /[?؟]\s*$/.test(q) || /^(who|what|when|which|how|why|كم|من|ما|متى|أي|كيف|لماذا|هل)\s/i.test(q);
  var askRow = (q, on2) => hit(deputyStone(18), L(`Ask Deputy: ${typed(q, env.lang)}`, `سؤال النائب: ${typed(q, env.lang)}`), null, { on: on2, do: "ask", end: phone() ? icon("CaretRightBold", { size: 14, flip: true, cls: "car" }) : `<kbd dir="ltr" class="keys">↵</kbd>` });
  var lateSaid = (n) => `<b class="b latew">${late(n)}</b>`;
  var needs2 = () => `<b class="b">${L("Needs attention", "بحاجة إلى انتباه")}</b>`;
  function results(s2) {
    const q = (s2.q ?? "").trim();
    if (s2.answer) return `<section aria-label="${L("The answer", "الإجابة")}">${answer2(s2)}</section>`;
    const list = (html) => `<div role="listbox" id="found" aria-label="${L("Results", "النتائج")}">${html}</div>`;
    const kind = { risk: L("Risk <bdi>R1</bdi>", "خطر <bdi>R1</bdi>"), task: L("Task", "مهمة"), decision: L("Decision", "قرار") };
    if (!q) return list(`${group2(L("Opened lately", "فُتح مؤخرًا"), [hit(stone("risk"), lit("The production environment is late because hosting is not approved."), [needs2(), typed("Yousef Karim"), kind.risk], { on: true }), hit(stone("late"), lit("Write the solution design document"), [lateSaid(24), typed("Yousef Karim"), kind.task]), hit(ic("Scales"), lit("How do we run the client’s design review?"), [L("To look back on today", "للمراجعة اليوم"), kind.decision])])}
    ${group2(L("Your last questions", "أسئلتك الأخيرة"), [hit(deputyStone(18), L("When is go-live due?", "ما موعد التشغيل في العقد؟"), [L("Asked today", "سؤال اليوم")], { do: "ask" })])}
    ${group2(L("Do", "إجراءات"), [hit(ic("Warning"), L("Add a risk", "إضافة خطر"), null, { to: "add-risk.html" }), hit(ic("Scales"), L("Add a question to decide", "إضافة سؤال للبتّ فيه"), null, { to: "decision.html#state=add" }), hit(ic("UserPlus"), L("Invite someone", "دعوة شخص"), null, { to: "invite.html" }), hit(ic("ListBullets"), L("Every action", "كل الإجراءات"), [L("Add a task, a milestone or a document, prepare a meeting, and 8 more", "إضافة مهمة أو معلَم أو مستند، والتحضير لاجتماع، و8 إجراءات أخرى")])])}`);
    if (/^hosting/i.test(q)) return list(`${group2(L("Records", "السجلات"), [hit(stone("risk"), lit("The production environment is late because hosting is not approved.", q), [needs2(), typed("Yousef Karim"), kind.risk], { on: true, quiet: true }), hit(stone("risk"), lit("The client’s written approval of the hosting company.", q), [`${needs2()}${L(", no owner", "، بلا مسؤول")}`, L(`needed by ${date("2027-03-15")}`, `مطلوبة بحلول ${date("2027-03-15")}`), L("Dependency <bdi>D1</bdi>", "اعتمادية <bdi>D1</bdi>")], { quiet: true }), hit(face("RA", "vendor", "small"), lit("Rami Aoun"), [L(`Account manager, ${lit("Bayan Hosting", q)}`, `مدير الحساب، ${lit("Bayan Hosting", q)}`)]), hit(ic("Buildings"), lit("Bayan Hosting", q), [L("Company", "شركة")], { quiet: true })])}
    ${group2(L("In the documents", "في المستندات"), [hit(ic("FileText"), `<span lang="en" dir="ltr">“${lit("The production environment will be hosted by Bayan Hosting in its Riyadh data centre", "hosted|hosting")}”</span>`, [L("Annex B, B.4", "الملحق B، البند B.4")], { quiet: true }), hit(ic("FileText"), `<span lang="en" dir="ltr">“${lit("The Supplier may use a hosting subcontractor approved in writing by the Client.", q)}”</span>`, [L("Clause 11.2", "البند 11.2")], { quiet: true }), hit(ic("ListBullets"), L("3 more passages", "3 مقاطع أخرى"))])}
    <ul role="none" style="margin-top:8px">${askRow(q)}</ul>`);
    return `<p class="t-body b" style="padding:14px 12px 4px">${isQuestion(q) ? "" : L(`Nothing here mentions “${typed(q, env.lang)}”`, `لا نتائج عن «${typed(q, env.lang)}»`)}</p>${list(`<ul role="none">${askRow(q, true)}</ul>`)}${isQuestion(q) || s2.scope === "all" ? "" : `<div class="acts" style="padding:4px 12px">${act(L("Search all my projects", "البحث في كل مشاريعي"), "scope:all", { sm: true })}</div>`}`;
  }
  function answer2(s2) {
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
        a.state.q = QUESTIONS2.ask[env.lang];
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
        a.state.q = QUESTIONS2.ask[env.lang];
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
  var behind = (on2) => {
    const root = document.getElementById("root");
    if (root) root.inert = on2;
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

  // kit/sheets-states/record.mjs
  var person2 = (ini, name, side2, end) => `<div class="who" style="min-height:44px"><button class="who" data-do="owner" data-key="owner">${face(ini, side2, "medium")}<span class="m5">${typed(name)}</span><span class="sr">${L(", change who does it", "، تغيير المسؤول")}</span>${icon("CaretDownBold", { size: 12, cls: "mute" })}</button><span class="grow"></span>${end}</div>`;
  var waiting2 = (name, who, end, state) => `<li><a class="row" href="#"><span class="st">${stone(state)}</span><span class="grow"><span class="m5" style="display:block">${typed(name)}</span><span class="t-note mute">${typed(who)}</span></span><span class="t-note end">${end}</span></a></li>`;
  var gone = (n) => `<span class="latew">${L(`${days(n)} late`, `متأخرة ${daysOf(n)}`)}</span>`;
  var said = ([ini, name, side2], when, words3) => `<li class="msg"><span>${face(ini, side2, "small")}</span><div><span class="by1"><b class="b t-note">${typed(name)}</b><span class="t-small mute">${when}</span></span><p class="tx" dir="auto">${words3}</p></div></li>`;
  var YK = ["YK", "Yousef Karim", "us"];
  var LH = ["LH", "Layla Haddad", "you"];
  var comment = () => writing({ label: L("Write a comment", "كتابة تعليق"), send: L("Send", "إرسال"), to: "say", attach: true, name: "comment" });
  var sayOn = { say: (_, a) => {
    const words3 = a.state.typed?.comment?.trim();
    if (!words3) return;
    a.state.notes = [words3.replace(/</g, "&lt;"), ...a.state.notes ?? []];
    a.state.typed.comment = "";
    a.state.fold = { ...a.state.fold, said: true };
    a.render();
    a.tell(L("Sent", "أُرسل"));
  } };
  var mineSaid = (s2) => (s2.notes ?? []).map((w) => said(s2.who === "layla" ? LH : [...YK.slice(0, 2), "you"], L("Today", "اليوم"), w)).join("");
  var saidFold = (s2, body = "", newest) => fold("said", L("What was said", "ما قيل"), s2.notes?.length ? L("Today", "اليوم") : newest ?? L("Nothing yet", "لا شيء بعد"), s2.fold?.said, body || s2.notes?.length ? `<ul>${mineSaid(s2)}${body}</ul>` : `<p class="t-note mute">${L("Nothing yet", "لا شيء بعد")}</p>`);
  var notesFold = (s2, value, text = "") => fold("notes", L("Notes and files", "الملاحظات والملفات"), value ?? L("None", "لا يوجد"), s2.fold?.notes, area("", text, { hint: L("A note for whoever opens this", "ملاحظة لمن يفتح هذه المهمة"), rows: text ? 2 : 3, name: "note" }));
  var docFolds = (s2) => {
    const f2 = s2.fold ?? {};
    return `${saidFold(s2, `${said(YK, shortDate("2027-03-09"), "Sent sections 1 to 4 to Layla for an early read.")}${said(YK, shortDate("2027-03-08"), "Section 5, the integration design, is half written. It needs the interface specification of the hospital information system.")}<li class="t-note" style="display:flex;gap:14px;align-items:flex-start;padding:8px 0"><span style="width:32px;display:flex;justify-content:center;padding-top:3px">${stone("open")}</span><span class="grow"><b class="m5">${L("Likely", "على الأرجح")}</b> <span class="mute">${L("said on 2 March", "إجابة 2 مارس")}</span><br><span class="mute" lang="en" dir="ltr">Sections 1 to 4 are drafted.</span></span></li>`, L(`${typed("Yousef Karim")}, 9 March`, `${typed("Yousef Karim")}، 9 مارس`))}
      ${fold("dates", L("Dates", "المواعيد"), L("15 working days", "15 يوم عمل"), f2.dates, `${fact(L("Start", "البداية"), date("2027-01-25"), "none")}${fact(L("Finish", "النهاية"), date("2027-02-14"), "none")}${fact(L("Length", "المدة"), L("15 working days", "15 يوم عمل"), "none")}${fact(L("How it is placed", "طريقة تحديد الموعد"), L("As soon as possible", "في أقرب وقت ممكن"), "none")}${fact(L("Contract date", "موعد العقد"), L("None", "لا يوجد"), "none")}${fact(L("Promised to", "الالتزام تجاه"), L("The project team", "فريق المشروع"), "none")}${fact(L("Started", "البداية الفعلية"), date("2027-02-02"))}${fact(L("First plan", "الخطة الأولى"), date("2027-02-14"))}${fact(L("Slack", "الهامش"), L("None", "لا يوجد"))}`)}
      ${fold("links", L("Order", "الترتيب"), L("One before it, two after", "قبلها مهمة وبعدها مهمتان"), f2.links, `<p class="t-note mute" style="margin-bottom:2px">${L("Starts after", "تبدأ بعد")}</p><ul class="rows"><li class="row"><span class="st">${stone("done")}</span><span class="grow"><span class="m5" style="display:block">${typed("Requirements workshops")}</span><span class="t-note mute">${L("5 days after they start", "بعد بدئها بـ5 أيام")}</span></span></li></ul><p class="t-note mute" style="margin:12px 0 2px">${L("These follow it", "تتبعها")}</p><ul class="rows"><li class="row"><span class="st">${stone("open")}</span><span class="grow m5">${typed("Client review of the design")}</span></li><li class="row"><span class="st">${stone("late")}</span><span class="grow"><span class="m5" style="display:block">${typed("Set up development and test environments")}</span><span class="t-note mute">${L("Can start 5 days early", "يمكن أن تبدأ قبلها بـ5 أيام")}</span></span><span class="t-note end">${gone(17)}</span></li></ul>${act(L("Add a link", "إضافة ارتباط"), "none", { sm: true })}`)}
      ${notesFold(s2)}`;
  };
  var LEVELS = () => [["sure", L("Sure", "ستُنجز في موعدها"), L("It will be done", "إجابة مؤكدة")], ["likely", L("Likely", "ستُنجز في موعدها على الأرجح"), L("If nothing changes", "إن لم يتغيّر شيء")], ["at_risk", L("At risk", "في خطر"), L("It could slip", "قد تتأخر")], ["will_miss", L("Will miss", "ستتأخر"), L("It needs a new date", "تحتاج إلى موعد جديد")]];

  // kit/sheets-states/behind.mjs
  var MINE = [
    { id: "doc", name: "Write the solution design document", due: "2027-02-14", from: "2027-02-02", state: "late", done: 60 },
    { id: "his", name: "Integrate with the hospital information system", due: "2027-04-18", to: "2027-04-25", from: "2027-03-01", state: "open", done: 0 },
    { id: "int", name: "Integration complete", due: "2027-04-30", state: "open" },
    { id: "rel", name: "Release for user acceptance testing", due: "2027-06-15", other: "2027-06-22", state: "open" },
    { id: "ops", name: "Write the operations handbook", due: "2027-07-25", state: "open" },
    { id: "mig", name: "Migrate data and rehearse go-live", due: "2027-08-22", state: "open" },
    { id: "hyp", name: "Hypercare support", due: "2027-09-19", state: "open" }
  ];
  var rowOf = (t, s2) => `<li><button class="row by" data-do="open:${t.id}" data-key="open:${t.id}"><span class="when nm nb">${shortDate(t.due)}</span><span class="st">${stones([t.state])}</span><span class="grow"><span class="two" data-lines="2">${typed(t.name)}</span>${t.state === "late" ? `<span class="t-note m5 latew">${s2.settledDate ? L(`Lands ${shortDate(s2.settledDate)}, ${late(between(t.due, s2.settledDate))}`, `إنجازها ${shortDate(s2.settledDate)}، ${late(between(t.due, s2.settledDate))}`) : late(between(t.due, TODAY))}</span>` : t.to ? `<span class="t-note mute">${L(`Planned ${shortDate(t.to)}`, `مخططة ${shortDate(t.to)}`)}</span>` : t.other ? `<span class="t-note mute">${L(`or ${shortDate(t.other)}, the contract gives both`, `أو ${shortDate(t.other)}، فالعقد يذكر الموعدين`)}</span>` : ""}</span>${caret()}</button></li>`;
  var myTasks = (s2) => `<section class="wrap"><div class="in">${phone() ? "" : '<div style="height:32px"></div>'}<header class="hd" style="min-height:48px"><h1 class="t-title" tabindex="-1">${L("My tasks", "مهامي")}</h1><span class="t-note mute">${L("1 late, 6 to come", "واحدة متأخرة و6 قادمة")}</span></header>
  <div class="cols" style="margin-top:20px"><div class="c8"><ul class="rows">${rowOf(MINE[0], s2)}</ul><h2 class="t-note mute" style="margin:28px 0 4px">${L("To come", "القادمة")}</h2><ul class="rows">${MINE.slice(1).map((t) => rowOf(t, s2)).join("")}</ul><h2 class="t-note mute" style="margin:28px 0 4px">${L("Done lately", "أُنجزت مؤخرًا")}</h2><ul class="rows"><li><button class="row by"><span class="when nb mute">${shortDate("2027-02-04")}</span><span class="st">${stones(["done"])}</span><span class="grow mute">${typed("Requirements workshops")}</span>${caret()}</button></li></ul></div></div></div></section>`;

  // pages/sheets-states/src/task.mjs
  var DOC = MINE[0];
  var HIS = MINE[1];
  function manager(s2) {
    const n = between(DOC.due, TODAY);
    const w = inPanel();
    const ask = s2.asked ? `<div class="acts">${done(L("Asked today for a date", "طُلب الموعد اليوم"), "unask1", "ask1")}</div><p class="t-note mute">${L("It shows on Yousef’s Today until there is an answer.", `يظهر السؤال في «اليوم» لدى ${typed("Yousef Karim")} إلى أن تصل الإجابة.`)}</p>` : `<div class="acts">${go(L("Ask for a date", "السؤال عن موعد الإنجاز"), "ask1")}${act(L("Record the answer", "تسجيل الإجابة"), "open:doc")}</div>`;
    return sheet({
      title: typed(DOC.name),
      plain: DOC.name,
      mark: stone("late", 1.25),
      sub: L(`In ${typed("Design")}, holds go-live`, `المرحلة ${typed("Design")}<br>تحدد موعد التشغيل`),
      more: `${menuItem(L("Assign more people", "إضافة مسؤولين"), "none", "UserPlus")}${menuItem(L("Record the delivery", "تسجيل التسليم"), "none", "CheckBold")}${menuItem(L("Show it in the Schedule", "عرضها في الجدول الزمني"), "none", "ListChecks")}<hr>${menuItem(L("Delete the task", "حذف المهمة"), "none", "Trash")}`,
      body: `${person2(...YK, `<b class="b latew">${late(n)}</b>`)}
      <div style="margin-top:10px">${taskTime(w, { from: DOC.from, due: DOC.due, started: true })}</div>
      <div class="sec1">${ask}</div>
      <div class="sec1">${share(s2.pct)}</div>
      <section class="sec1"><h3 class="t-note b">${L("19 commitments wait on it and the prototype", "19 التزامًا بانتظارها مع النموذج الأولي")}</h3><ul class="rows">${waiting2("Client review of the design", "Salma Rahman", `<span class="mute">${L("waits for both", "بانتظار المهمتين")}</span>`, "open")}${waiting2("Set up development and test environments", "Tariq Habib", gone(17), "late")}</ul>${act(L("All 19 as a list", "الالتزامات الـ19 كقائمة"), "list:chain", { sm: true })}</section>
      <section class="sec1">${docFolds(s2)}</section>`,
      foot: comment()
    });
  }
  function gate(s2) {
    const f2 = s2.fold ?? {};
    const now = s2.delivered ? 1 : 0;
    const DUE = "2027-03-07";
    const BY = "2027-03-24";
    const past2 = (words3) => `<b class="b latew">${words3}</b>`;
    const step3 = (i, name, words3, end = "", state) => `<li class="${i < now ? "was" : i === now ? "now" : ""}"${i === now ? ' aria-current="step"' : ""}><span class="st">${stone(state ?? (i <= now ? "done" : "open"))}</span><span class="grow"><span class="${i === now ? "b" : "m5"}" style="display:block">${name}</span><span class="t-note mute">${words3}</span></span>${end}</li>`;
    const path2 = `<ol class="path4">${step3(0, L("Delivered", "التسليم"), s2.delivered ? L(`Today, ${date(TODAY)}`, `اليوم، ${date(TODAY)}`) : L("Once the two tasks below are done", "بعد إنجاز المهمتين أدناه"), s2.delivered ? act(L("Undo", "تراجع"), "undeliver", { sm: true }) : "", s2.delivered ? "done" : "open")}${step3(1, L("In review", "المراجعة"), `${s2.delivered ? L(`Until ${date(BY)}`, `حتى ${date(BY)}`) : L("Ten working days", "عشرة أيام عمل")} ${src("7.1")}`, "", s2.delivered ? "done" : "open")}${step3(2, L("Accepted", "القبول"), s2.delivered ? `${past2(L(`By ${date(BY)}, 17 days after ${date(DUE)}`, `بحلول ${date(BY)}، بعد ${date(DUE)} بـ17 يومًا`))} ${src("M2")}` : `${past2(L("3 days late", "متأخر 3 أيام"))}${L(", ", "، ")}${L(`due ${date(DUE)}`, `وموعده ${date(DUE)}`)} ${src("M2")}`, "", "late")}${step3(3, L("Invoiced", "إصدار الفاتورة"), `${L("20% of the fee", `${percent(20)} من الأتعاب`)} ${src("8.2")}`)}</ol>`;
    const acts = s2.delivered ? `<div class="acts">${go(L("Ask Qamar to answer here", "طلب إجابة العميل هنا"), "none")}${act(L("Record the answer", "تسجيل الإجابة"), "none")}</div>` : `<div class="acts">${s2.asked ? done(L("Asked both today for a date", "طُلب الموعدان اليوم"), "unask1", "ask1") : go(L("Ask both for a date", "السؤال عن الموعدين"), "ask1")}${act(L("Record the delivery", "تسجيل التسليم"), "deliver")}</div>`;
    return sheet({
      title: typed("Solution design accepted"),
      plain: "Solution design accepted",
      mark: stone("late", 1.25),
      sub: L(`A milestone promised to ${typed("Qamar Health Cluster")}`, "مَعلَم والتزام تجاه العميل"),
      more: `${menuItem(L("Show it in the Schedule", "عرضه في الجدول الزمني"), "none", "ListChecks")}<hr>${menuItem(L("Delete the milestone", "حذف المَعلَم"), "none", "Trash")}`,
      body: `${person2(...LH, `<b class="b latew">${L("3 days late", "متأخر 3 أيام")}</b>`)}
      <div style="margin-top:14px">${path2}</div>
      <div class="sec1" style="margin-top:18px">${acts}</div>
      ${s2.delivered ? "" : `<section class="sec1"><h3 class="t-note"><b class="b">${L("Waits for", "بانتظار")}</b></h3><ul class="rows">${waiting2(DOC.name, "Yousef Karim", gone(24), "late")}${waiting2("UX design and clickable prototype", "Dana Yassin", gone(28), "late")}</ul></section>`}
      <section class="sec1">${fold("after", L("Wait on it", "بانتظاره"), L("15 commitments", "15 التزامًا"), f2.after, act(L("All 15 as a list", "الالتزامات الـ15 كقائمة"), "list:chain", { sm: true }))}
      ${fold("dates", L("Dates", "المواعيد"), L("A week after the plan", "بعد المخطط بأسبوع"), f2.dates, `${fact(L("Contract date", "موعد العقد"), date(DUE), "none")}${fact(L("Planned", "المخطط"), date("2027-02-28"), "none")}${fact(L("Slack", "الهامش"), L("None", "لا يوجد"))}`)}
      ${saidFold(s2)}${notesFold(s2, L("One note", "ملاحظة واحدة"), "Annex B, M2. Triggers the 20% instalment (clause 8.2).")}
      <div class="fold1"><a class="foldrow" href="review.html"><span class="st2 mute">${icon("LockSimple")}<span class="m5">${L("Your private review", "مراجعتك الخاصة")}</span></span><span class="t-note mute val">${L("Private to you", "خاص بك")}</span>${icon("CaretRightBold", { size: 14, flip: true })}</a></div></section>`,
      foot: comment()
    });
  }
  function owner(s2) {
    const lev = LEVELS().find(([k]) => k === s2.level);
    const f2 = s2.fold ?? {};
    const saved = lev && !s2.fail && !s2.away;
    const help = lev && !s2.fail && ["at_risk", "will_miss"].includes(s2.level);
    return sheet({
      title: typed(HIS.name),
      plain: HIS.name,
      mark: stone(saved && s2.level === "at_risk" ? "risk" : saved && s2.level === "will_miss" ? "late" : "open", 1.25),
      sub: saved && help ? `<b class="b${s2.level === "will_miss" ? " latew" : ""}">${lev[1]}</b>${L(", yours with", "، بالمشاركة مع")} ${typed("Sami Odeh")}` : L(`Yours, with ${typed("Sami Odeh")}`, `من مسؤولياتك، بالمشاركة مع ${typed("Sami Odeh")}`),
      more: menuItem(L("Show it in the Schedule", "عرضها في الجدول الزمني"), "none", "ListChecks"),
      body: `<div>${taskTime(inPanel(), { from: HIS.from, due: HIS.due, to: HIS.to })}</div>
      <section class="sec1"><h3 class="t-name" id="q-level"${phone() && help ? ' style="margin-bottom:12px"' : ""}>${L(`Will it be done by ${date(HIS.due)}?`, `هل ستُنجز بحلول ${date(HIS.due)}؟`)}</h3><p class="t-note mute${phone() && help ? " sr" : ""}" style="margin:4px 0 14px">${lev ? L("One press saves it", "تُحفظ الإجابة بضغطة واحدة") : L("No answer from you yet", "لم تُسجَّل إجابة منك بعد")}</p>${answers("level", LEVELS(), s2.level, { four: true, label: L("How sure are you?", "ما مدى ثقتك؟") })}
      ${s2.fail ? `<div style="margin-top:14px">${unsaved(L("Not saved.", "لم يُحفظ."), L("Almodeer didn’t answer. Everything you wrote is still here.", "لم يستجب الخادم. كل ما كُتب باقٍ هنا."))}<div class="acts" style="margin-top:10px">${second(L("Try again", "إعادة المحاولة"), "again")}</div></div>` : s2.away ? `<div class="acts" style="margin-top:6px"><p class="t-note"><span class="st2">${icon("ClockCounterClockwise", { size: 18, cls: "mute" })}<b class="b">${L("Goes when you’re online again", "تُرسل عند عودة الاتصال")}</b></span></p>${act(L("Undo", "تراجع"), "unlevel", { sm: true })}</div>` : lev ? `<div class="acts" style="margin-top:6px">${done(L("Saved today", "حُفظت اليوم"), "unlevel", LEVELS().map(([k]) => `level:${k}`).join(" "))}</div>` : ""}</section>
      ${help ? `<section class="help1" style="margin-top:14px">${area(L("What would help?", "ما الذي يساعد؟"), s2.help ? "The interface specification from Qamar, before 24 March." : "", { rows: phone() ? 2 : 3, name: "help", hint: L("Optional", "اختياري"), help: L(`Only ${typed("Layla Haddad")} sees this.`, "لا تظهر الإجابة إلا لمدير المشروع.") })}<div class="acts" style="margin-top:12px">${s2.told ? done(L("Sent to Layla", "أُرسلت"), "untell", "tell1") : go(L("Send it", "إرسالها"), "tell1")}</div></section>` : ""}
      <div class="sec1">${share(s2.pct)}</div>
      <section class="sec1">${fold("waits", L("Waits for", "بانتظار"), L("The design to be accepted", "قبول التصميم"), f2.waits, `<ul class="rows">${waiting2("Solution design accepted", "Layla Haddad", `<span class="latew">${L("3 days late", "متأخر 3 أيام")}</span>`, "late")}</ul>`)}${fold("dates", L("Dates", "المواعيد"), L("40 working days", "40 يوم عمل"), f2.dates, `${fact(L("Planned", "المخطط"), L("1 March to 25 April", "من 1 مارس إلى 25 أبريل"))}${fact(L("Agreed date", "الموعد المتفق عليه"), date(HIS.due))}`)}${saidFold(s2)}</section>`,
      foot: help && !s2.told ? "" : comment()
    });
  }
  var set3 = (k, v, words3) => (_, a) => {
    a.state[k] = v;
    a.render();
    a.land(...{ asked: ["ask1", "unask1"], told: ["tell1", "untell"], delivered: ["deliver", "undeliver"] }[k]);
    if (words3) a.tell(words3());
  };
  var on = {
    ...sayOn,
    open: (id, a, el) => {
      a.state.id = id;
      a.open(() => a.state.who === "yousef" ? owner(a.state) : a.state.gate ? gate(a.state) : manager(a.state), el);
    },
    owner: () => {
    },
    ask1: set3("asked", true, () => L("Asked today", "طُلب اليوم")),
    unask1: set3("asked", false, () => L("Undone", "تُراجع عنه")),
    tell1: set3("told", true, () => L("Sent", "أُرسلت")),
    untell: set3("told", false),
    deliver: set3("delivered", true, () => L("The delivery is recorded", "سُجّل التسليم")),
    undeliver: set3("delivered", false, () => L("Undone", "تُراجع عنه")),
    pct: (v, a) => {
      a.state.pct = Math.min(100, Math.max(0, a.state.pct + Number(v)));
      a.render();
      a.tell(`${percent(a.state.pct)} ${L("done", "منجز")}`);
    },
    level: (v, a) => {
      a.state.level = v;
      a.state.fail = false;
      a.state.told = false;
      a.state.show = ["at_risk", "will_miss"].includes(v);
      a.render();
      a.tell(a.state.away ? L("Goes when you’re online again", "تُرسل عند عودة الاتصال") : `${L("Saved today", "حُفظت اليوم")}: ${LEVELS().find(([k]) => k === v)[1]}`);
    },
    unlevel: (_, a) => {
      const was = a.state.level;
      a.state.level = null;
      a.state.told = false;
      a.render();
      a.land(`level:${was}`);
      a.tell(L("Undone", "تُراجع عنه"));
    },
    again: (_, a) => {
      a.state.fail = false;
      a.render();
      a.land(`level:${a.state.level}`);
    }
  };
  var settle = (s2) => {
    if (!s2.show) return;
    s2.show = false;
    const box = document.querySelector(".panel .inner");
    const part = document.querySelector(".panel .help1");
    if (!box || !part) return;
    const by = part.getBoundingClientRect().bottom + 34 - box.getBoundingClientRect().bottom;
    const ask = part.closest(".panel").querySelector("#q-level")?.getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
    if (by > 0) box.scrollTop += Math.max(by, ask || 0);
  };
  var yousefs = /state=(mine|risk|notsaved|kept)/.test(decodeURIComponent(location.hash));
  var page2 = yousefs ? moment({
    title: ["My tasks", "مهامي"],
    state: (o) => ({ who: "yousef", pct: 0, level: o.state === "mine" ? null : "at_risk", help: o.state === "risk", fail: o.state === "notsaved", away: o.state === "kept", show: ["risk", "kept"].includes(o.state) }),
    frame: () => ({ who: "yousef", space: "run", count: 1, drafts: 0, back: ["run", L("Run", "التنفيذ")] }),
    render: myTasks,
    opens: (s2) => () => owner(s2),
    on,
    settle
  }) : over(today_default, {}, { state: (o) => ({ who: "layla", pct: DOC.done, asked: o.state === "asked", gate: ["milestone", "delivered"].includes(o.state), delivered: o.state === "delivered", list: o.state === "list", fold: o.state === "more" ? { said: true, dates: true, links: true } : {}, reveal: o.state === "more" ? "dates" : null }), opens: (s2) => () => s2.list ? listPanel(today_default.lists.chain(s2)) : s2.gate ? gate(s2) : manager(s2), on });
  var task_default = page2;

  // kit/app.mjs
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
  function run(page3) {
    const o = options();
    const root = document.documentElement;
    const state = { ...page3.state?.(o) ?? {} };
    document.body.innerHTML = '<div id="root"></div><p class="sr" id="tell" role="status"></p>';
    const place0 = document.getElementById("root");
    const ear = document.getElementById("tell");
    let telling = 0;
    const tell = (words3) => {
      clearTimeout(telling);
      ear.textContent = "";
      const plain2 = String(words3).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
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
      const apart = !!page3.folds?.(state);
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
      for (const [name, on2] of Object.entries({ mid: env.size !== "phone" && !env.wide, dark: env.look === "dark", still: !!at2.still, railed: env.rail, big: env.scale >= 1.6, slim: env.scale >= 1.6 || narrow(), more: env.size === "phone" && env.scale >= 1.25 })) root.classList.toggle(name, on2);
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
    const lost2 = () => !document.activeElement || document.activeElement === document.body;
    function move(ms, step3, done2) {
      if (reduced.matches || o.still) {
        step3(1, 1);
        done2?.();
        return;
      }
      const t0 = performance.now();
      const tick2 = (t) => {
        const p = Math.min(1, (t - t0) / ms);
        step3(1 - (1 - p) ** 3, p);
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
      if (lost2()) land();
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
    const fold2 = () => {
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
        fold2();
        return;
      }
      const dep = t.closest("[data-deputy]");
      if (dep) {
        open(() => deputyPanel(page3.mine?.(state), state.clear), dep);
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
          open(() => listPanel(page3.lists[arg](state)), act2);
          return;
        }
        page3.on?.[name]?.(arg, api, act2);
        if (lost2()) land(act2.dataset.do, name, name.replace(/^un/, ""));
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
      if (lost2()) land(f2.dataset.form);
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
        render();
      } else page3.hold?.(state);
    });
    for (const [type2, fn] of Object.entries(page3.listen ?? {})) document.addEventListener(type2, (e) => fn(e, api));
    render();
    Promise.all(["Inter", '"IBM Plex Sans Arabic"'].flatMap((f2) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f2}`, "aع")))).then(render);
    if (page3.opens) {
      const m = page3.opens(state);
      if (m) {
        state.panel = m;
        render();
      }
    }
  }

  // <stdin>
  run(task_default);
})();
