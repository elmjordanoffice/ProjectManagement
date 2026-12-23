/* eslint-disable */ /* Built by docs/ui/kit/build.mjs; change the modules, not this file. */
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
  var say = (page2, key, values) => {
    const f2 = FORMS[page2].forms[key];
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
    ...[...HELD.main, ...HELD.after, ...HELD.document].filter(([, on]) => on > TODAY && on <= "2027-03-24").map(([name, on]) => ({ on, name }))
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
  var layer = (w, h, inner, cls, said) => `<svg width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}"${[env.rtl && "turned", cls].some(Boolean) ? ` class="${[env.rtl && "turned", cls].filter(Boolean).join(" ")}"` : ""}${said ? ` role="img" aria-label="${said.replace(/"/g, "&quot;")}"` : ' aria-hidden="true"'}>${inner}</svg>`;
  var frame = ({ w, h, svg, over = "", labels = [], alt, step: step3, down, show = 1 }) => `<div class="draw"${step3 ? ` data-step="${step3.toFixed(4)}"` : ""}${down ? " data-down" : ""} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ""}">${layer(w, h, svg, "", alt)}${labels.join("")}${over ? layer(w, h, over, "over", "") : ""}</div>`;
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
        const tall2 = Math.max(...group2.map((el) => el.offsetHeight));
        for (const el of group2) el.style.minHeight = `${tall2}px`;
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
      const words3 = whole2.split(" ");
      let lo = 1;
      let hi = words3.length - 1;
      const put = (n) => {
        el.textContent = `${words3.slice(0, n).join(" ").replace(/[,.;:]$/, "")}…`;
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
    let over = "";
    const mid = (i) => top + i * rowH + (names ? rowH / 2 : lh + 6);
    rows.forEach(([name, a, b, c, d], i) => {
      const y = mid(i);
      const [x1, x2, x3, x4] = [a, iso(day(b) + 1), c, iso(day(d) + 1)].map((s2) => X.at(day(s2)));
      const m = (u, v) => u + (v - u) * p;
      const words3 = `<span class="${names ? "t-note" : "t-small"} two" data-lines="1" style="line-height:${lh}px"><bdi lang="en">${name}</bdi></span>`;
      labels.push(names ? label(0, y, words3, { w: nameW, mid: true, tag: `data-row="${i}"` }) : label(0, y - lh - 6, words3, { w }));
      if (a === b) {
        if (p) over += path(`M${x1 + 7} ${y}H${m(x1, x3)}`, { line: "var(--planned)", w: 1.5, dash: "1.5 3" }) + milestone("was", x1, y, 5);
        over += milestone("open", m(x1, x3), y, 5.5, `data-row="${i}"`);
        return;
      }
      if (p) over += path(`M${x1} ${y}H${Math.min(x2, m(x1, x3))}`, { line: "var(--planned)", w: 1.5, dash: "1.5 3", cap: "butt" });
      over += `<g data-row="${i}">${bar(m(x1, x3), m(x2, x4), y, { kind: "plan", h: 9 })}</g>`;
    });
    if (rest) labels.push(label(0, top + rows.length * rowH + more2 / 2, moreRows(rest, list), { w: nameW || w, mid: true }));
    svg += names ? todayLine(t, top - 4, base - 4, labels) : todayTicks(t, top, base, labels);
    return frame({ w, h: base + small(), svg, over, labels, alt: L(`${all.length} tasks are still planned before today. Moved, they start today or later`, `${all.length} مهام ما زالت مخططة قبل اليوم، وبعد النقل تبدأ اليوم أو بعده`) });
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
    const rowOf = (w - 4) / wait.n < 18 ? Math.ceil(wait.n / 2) : wait.n;
    const lines = num ? 0 : Math.ceil(wait.n / rowOf);
    svg += waiting(wait.n, 2, y + 4, rowOf, Math.min(20.6, (w - 4) / rowOf));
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
      const settled = [s2.asked && askNow(s2), settledQ(s2) && `${done(L("Four answers recorded", "سُجّلت الإجابات الأربع"), "unanswer")}${writeTo(s2, act, { sm: true })}`, (s2.moved || s2.notNow) && done(s2.moved ? L("24 tasks moved", "نُقلت 24 مهمة") : L("Not this week", "ليس هذا الأسبوع"), "unmove"), s2.looked && done(L(`Turned out: ${outcome(s2).toLowerCase()}`, `النتيجة: ${outcome(s2)}`), "unlook")].filter(Boolean);
      s2.at = Math.min(s2.at, Math.max(0, cards.length - 1));
      return `<div class="desk">${cards.length ? deck(cards, st, s2.at) : `<div style="padding:16px 20px 20px">${lead(say("today", "more"))}</div>`}${settled.length ? `<div class="settled">${settled.map((x) => `<div class="acts">${x}</div>`).join("")}</div>` : ""}</div><section class="wrap sec"><div class="in"><div class="pile">${ahead()}${spare()}</div>${foot(s2)}</div></section>`;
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
    const answer2 = (q) => q.id === "testing" ? date(releaseDay(s2)) : q.id === "annex" ? L("file added", "أُضيف الملف") : words2(q.plain.find(([k]) => k === q.chosen)[1]).toLowerCase();
    const row = ([d, name, note2, by]) => [Array.isArray(d) ? dueOf(RELEASE, false) : date(d), name.replace(/\.$/, ""), words2(`${note2}${by ? ` ${src(by)}` : ""}`)];
    return { title: CALL(), day: `${weekday(TODAY)} ${date(TODAY)}`, with: ["Salma Rahman", "Qamar Health Cluster"], questions: QUESTIONS(s2).map((q) => ({ title: words2(q.title), from: from[q.id].map((k) => words2(src(k)).slice(1, -1)).join(L("; ", "؛ ")), answer: q.chosen ? L(`Answer: ${answer2(q)}`, `الإجابة: ${answer2(q)}`) : "" })), lists: [[WE_OWE(), OWED(s2).map(row)], [THEY_OWE(), OWING(s2).map(row)]] };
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
    const page2 = {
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
    const after = page2.next[1] ? `<ul class="rows" style="margin-top:4px">${page2.next[1].map(readyRow).join("")}</ul>` : `<ul class="rows" style="margin-top:4px">${[[4, L("issues to settle in the contract", "مسائل في العقد للحسم")], [3, L("questions only the client can answer", "أسئلة لا يجيب عنها إلا العميل")], [7, L("plans to draft from what you confirm", "خطط تُصاغ مما تؤكده")]].map(quietRow).join("")}</ul>`;
    const top = `${phone() ? `<p class="named t-note" style="min-height:44px"><span class="mute">${weekday(d)} ${date(d)}</span>${page2.st.length ? strip(page2.st) : ""}</p>` : mast(d, page2.st)}
    ${lead(page2.lead)}<div data-draw="${page2.pic}" style="margin-top:${phone() ? 28 : 40}px"></div>
    ${page2.acts ? `<div class="acts" style="margin-top:${phone() ? 24 : 32}px">${page2.acts}${page2.note ? `<span class="t-note mute">${page2.note}</span>` : ""}</div>` : ""}`;
    return `<section class="wrap"><div class="in">${top}</div></section><section class="wrap band" style="margin-top:${wide2 ? 56 : 40}px"><div class="in cols"><div class="c6">${head(page2.next[0])}${after}</div><div class="c6"${phone() ? ' style="margin-top:36px"' : ""}>${head(L("Coming up", "المواعيد القادمة"))}<ul class="rows${page2.dates ? " doubt" : ""}" style="margin-top:4px">${page2.coming.map(comingRow).join("")}</ul></div></div></section><section class="wrap" style="padding-top:12px"><div class="in">${foot(s2, false)}</div></section>`;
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
  var counting = (said, word2, n) => `<span class="sr">${said}</span><span aria-hidden="true">${word2}</span><span class="n num" data-count aria-hidden="true">${n}</span>`;
  var deputySaid = (n) => n ? L(`Deputy, ${count(n, ["thing", "things"], [])} waiting for you`, `النائب، ${count(n, [], ["أمر واحد ينتظرك", "أمران ينتظرانك", "أمور تنتظرك", "أمرًا ينتظرك"])}`) : L("Deputy", "النائب");
  var FOLD2 = () => L("Collapse sidebar", "طيّ الشريط الجانبي");
  function side({ space, sub, count: count2, early, met, golive: golive2, today, drafts }) {
    const nav = SPACES.map(([k, ic, en, ar2]) => {
      const here = k === space;
      const on = here && !sub;
      const subs = here && PAGES[k] ? PAGES[k].map(([id, e, a, gap]) => `<a href="${href(id)}" class="sub${gap ? " gap" : ""}${id === sub ? " on" : ""}"${attrs({ "aria-current": id === sub ? "page" : null })}>${L(e, a)}</a>`).join("") : "";
      return `<a href="${href(k)}" class="${on ? "on" : ""}"${attrs({ "aria-current": on ? "page" : null })}>${icon(here ? `${ic}Fill` : ic)}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar2), count2) : `<span>${L(en, ar2)}</span>`}</a>${subs}`;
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
  var tab = ([k, ic, en, ar2], space, count2) => `<a href="${href(k)}" class="${k === space ? "on" : ""}"${attrs({ "aria-current": k === space ? "page" : null })}>${icon(k === space ? `${ic}Fill` : ic, { size: 24 })}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar2), count2) : `<span>${L(en, ar2)}</span>`}</a>`;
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
  function shell(page2, body) {
    const p = { ...page2, drafts: page2.drafts ?? DRAFTS };
    const nav = env.size === "phone" ? phoneBars(p) : env.size === "tablet" || env.rail ? rail(p) : side(p);
    const [bars, dock] = env.size === "phone" ? nav.split('<div class="dock">') : [nav, ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock ? `<div class="dock">${dock}` : ""}${menus()}</div>`;
  }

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
  function run(page2) {
    const o = options();
    const root = document.documentElement;
    const state = { ...page2.state?.(o) ?? {} };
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
  run(today_default);
})();
