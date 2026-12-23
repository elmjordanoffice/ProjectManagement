/* eslint-disable */ /* Built by docs/ui/kit/build.mjs; change the modules, not this file. */
(() => {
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

  // kit/lib/env.mjs
  var env = { lang: "en", rtl: false, size: "desktop", width: 1440, content: 1064, wide: true, look: "light", scale: 1, rail: false };
  var nameLines = () => env.scale >= 1.6 ? 4 : env.scale > 1.15 ? 3 : 2;
  var set = (size, lh) => `font-size:${size / 16}rem;line-height:${lh / 16}rem`;
  var TOGETHER = /(\d) (?=(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|ريال|(?:or|أو) \d))|(Clause|البند|SAR|(?<=\d[ \u00a0])(?:or|أو)|(?<=Annex )B,|(?<=Annex\u00a0)B,) (?=[\dBM])|(Annex|الملحق) (?=[AB]\b)|(اكتمل|done|Done) (?=\d+%|\u2066)/g;
  var keep = (s2) => typeof s2 === "string" ? s2.replace(TOGETHER, (_, a, b, c, d) => `${a ?? b ?? c ?? d} `).replace(/What if…/g, "What if…").replace(/ماذا لو…/g, "ماذا لو…").replace(/Go-live/g, "Go-⁠live").replace(/go-live/g, "go-⁠live") : s2;
  var L = (en, ar2) => keep(env.lang === "ar" ? ar2 : en);
  var phone = () => env.size === "phone";
  var narrow = () => phone() && env.width < 360;
  var esc = (s2) => String(s2).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  var typed = (s2, lang = "en") => `<bdi lang="${lang}">${s2}</bdi>`;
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
  var month = (m, short2 = true) => (env.lang === "ar" ? MONTHS.ar : short2 ? MONTHS.short : MONTHS.en)[m];
  var date = (s2, short2 = false) => {
    const [y, m, d] = s2.split("-").map(Number);
    return `${d} ${month(m - 1, short2)}${y === 2027 ? "" : ` ${y}`}`;
  };
  var shortDate = (s2) => date(s2, true);
  var count = (n, en, ar2) => {
    if (env.lang === "en") return `${n} ${n === 1 ? en[0] : en[1]}`;
    const r = n % 100;
    const [one, two, few, many, other = many] = ar2;
    return n === 1 ? one : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few : r >= 11 ? many : other}`;
  };
  var days = (n) => count(n, ["day", "days"], ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"]);
  var daysOf = (n) => count(n, ["day", "days"], ["يومًا واحدًا", "يومين", "أيام", "يومًا", "يوم"]);
  var byDays = (n) => n === 1 ? "بيوم واحد" : n === 2 ? "بيومين" : `بـ${daysOf(n)}`;
  var lateWords = (n, other) => {
    if (other !== void 0 && other !== n) return n <= 0 ? L("meets both dates", "ضمن الموعدين كليهما") : other <= 0 ? L(`up to ${days(n)} late`, `متأخر حتى ${daysOf(n)}`) : L(`${other} or ${days(n)} late`, `متأخر ${other <= 2 ? daysOf(other) : other} أو ${daysOf(n)}`);
    return n === 0 ? L("on its date", "في موعده") : n < 0 ? L(`${days(-n)} early`, `قبل موعده ${byDays(-n)}`) : L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
  };
  var before = (n) => {
    const w = Math.floor(n / 7);
    return w >= 2 ? L(`${w} weeks before go-live`, `قبل التشغيل ${w === 2 ? "بأسبوعين" : `بـ${w} ${w % 100 >= 3 && w % 100 <= 10 ? "أسابيع" : "أسبوعًا"}`}`) : L(`${days(n)} before go-live`, `قبل التشغيل ${byDays(n)}`);
  };
  var lateOn = (words2) => `<b class="b latew nb">${words2}</b>`;
  var clause = (n) => L(`Clause ${n}`, `البند ${n}`);
  var annex = (n) => L(`Annex B, ${n}`, `الملحق B، البند ${n}`);

  // kit/forms.mjs
  var EN = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var cap = (s2) => s2[0].toUpperCase() + s2.slice(1);
  var word = (n) => EN[n] ?? String(n);
  var ar = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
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
  var under = (page2, key, values) => {
    const f2 = FORMS[page2].forms[key];
    return f2.under?.(values ?? f2.ex)[env.lang === "ar" ? 1 : 0];
  };

  // kit/lib/project.mjs
  var TODAY = "2027-03-10";
  var START = "2027-01-10";
  var NAME = "Qamar patient portal";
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
  var FIRST = { today: "2027-01-11", facts: 33 };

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

  // kit/parts/controls.mjs
  var go = (words2, act2, o = {}) => `<button class="btn go${o.wide ? " wide" : ""}"${attrs({ "data-do": act2, "data-key": act2, "aria-describedby": o.by })}>${words2}</button>`;
  var act = (words2, to, o = {}) => to && !to.startsWith("#") && !to.endsWith(".html") ? `<button class="act${o.sm ? " sm" : ""}"${attrs({ "data-do": to, "data-key": to, "aria-expanded": o.open === void 0 ? null : String(o.open), "aria-controls": o.open ? o.opens : null })}>${words2}${o.icon ?? ""}</button>` : `<a class="act${o.sm ? " sm" : ""}" href="${to ? to === "#" ? "#" : `${to}${location.hash}` : "#"}">${words2}${o.icon ?? ""}</a>`;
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
  var clauseCard = (key) => {
    const [where, text, note2] = CLAUSES[key];
    const own = typeof where === "function";
    const place = own ? where() : typed(where);
    const end = key === "lesson" ? `<div class="acts" style="margin-top:6px">${[["Useful", "مفيد"], ["Make it a risk", "تحويله إلى خطر"], ["Not for this project", "لا يناسب هذا المشروع"]].map(([e, a]) => act(L(e, a), "none", { sm: true })).join("")}</div>` : own ? act(L("Open the dependency", "فتح الاعتمادية"), "#", { sm: true }) : act(L("Open the document", "فتح المستند"), "#", { sm: true });
    return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key).replace(/<[^>]+>/g, "")}"><p class="t-small mute">${words(key)} · ${place}</p><p class="quote${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:8px">${text}</p>${note2 ? `<p class="t-note mute" style="margin-top:8px">${note2()}</p>` : ""}${end}</div>`;
  };
  var caret = () => icon("CaretRightBold", { size: 14, flip: true, cls: "car" });
  var lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(" ")}</h1>`;
  var head = (words2, way = "", o = {}) => `<header class="hd${o.tall ? " tall" : ""}${o.sub ? " sub" : ""}"><h2 class="${o.sub ? "t-name" : "t-title"}">${words2}</h2>${way ? `<span class="acts">${way}</span>` : ""}</header>`;
  var sum = (left, right, cls = "") => `<bdi class="sum num ${cls}" dir="ltr"><span class="nb">${left}</span> <span class="nb">= ${right}</span></bdi>`;

  // kit/draw/frame.mjs
  var f = (n) => Number(n.toFixed(2));
  var path = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.cap ? ` stroke-linecap="${o.cap}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.join ? ` stroke-linejoin="${o.join}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}${o.id ? ` data-id="${o.id}"` : ""}${o.tag ? ` ${o.tag}` : ""}/>`;
  var hline = (a, b, y, o) => path(`M${f(a)} ${f(y)}H${f(b)}`, o);
  var vline = (x, a, b, o) => path(`M${f(x)} ${f(a)}V${f(b)}`, o);
  var group = (inner, o = {}) => `<g${o.id ? ` data-id="${o.id}"` : ""}${o.cls ? ` class="${o.cls}"` : ""}${o.at ? ` transform="translate(${f(o.at[0])} ${f(o.at[1])})"` : ""}>${inner}</g>`;
  var label = (s2, y, html, { w = 160, a = "start", cls = "", id, lane, mid, silent, lands, tag } = {}) => {
    const left = a === "mid" ? s2 - w / 2 : a === "end" ? s2 - w : s2;
    const kind = [a !== "start" && `at-${a}`, mid && "midway", lands && "lands", cls].filter(Boolean).join(" ");
    return `<div class="lb${kind ? ` ${kind}` : ""}"${id ? ` data-id="${id}"` : ""}${lane ? ` data-lane="${lane}"` : ""}${silent ? ' aria-hidden="true"' : ""}${tag ? ` ${tag}` : ""} style="inset-inline-start:${f(left)}px;top:${f(y)}px;width:${f(w)}px;text-align:${a === "mid" ? "center" : a}"><div class="gr">${html}</div></div>`;
  };
  var heard = (words2) => `<span class="sr">${words2}</span>`;
  var layer = (w, h, inner, cls, said) => `<svg width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}"${[env.rtl && "turned", cls].some(Boolean) ? ` class="${[env.rtl && "turned", cls].filter(Boolean).join(" ")}"` : ""}${said ? ` role="img" aria-label="${said.replace(/"/g, "&quot;")}"` : ' aria-hidden="true"'}>${inner}</svg>`;
  var wordsAt = (t = 1) => t >= 1 ? { arrived: true, show: 1 } : t < 0.21 ? { arrived: false, show: 1 - t / 0.21 } : { arrived: true, show: Math.max(0, (t - 0.69) / 0.31) };
  var frame = ({ w, h, svg, over = "", labels = [], alt, step, down, show = 1 }) => `<div class="draw"${step ? ` data-step="${step.toFixed(4)}"` : ""}${down ? " data-down" : ""} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ""}">${layer(w, h, svg, "", alt)}${labels.join("")}${over ? layer(w, h, over, "over", "") : ""}</div>`;
  var scale = (from, to, a, b) => {
    const per = (b - a) / (to - from);
    return { per, at: (d) => a + (d - from) * per };
  };
  var curve = (P) => {
    const n = P.length;
    if (n < 2) return "";
    const d = [];
    const m = [];
    for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0] || 1e-6));
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (P[i + 1][0] - P[i - 1][0]) / ((2 * P[i + 1][0] - P[i][0] - P[i - 1][0]) / d[i - 1] + (P[i + 1][0] + P[i][0] - 2 * P[i - 1][0]) / d[i]);
    let s2 = `M${f(P[0][0])},${f(P[0][1])}`;
    for (let i = 0; i < n - 1; i++) {
      const h = (P[i + 1][0] - P[i][0]) / 3;
      s2 += `C${f(P[i][0] + h)},${f(P[i][1] + m[i] * h)} ${f(P[i + 1][0] - h)},${f(P[i + 1][1] - m[i + 1] * h)} ${f(P[i + 1][0])},${f(P[i + 1][1])}`;
    }
    return s2;
  };
  var curveDown = (P) => curve(P.map(([x, y]) => [y, x])).replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, a, b) => `${b},${a}`);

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
    const parts2 = states.map((s2) => {
      const w2 = stoneWidth(s2) * k;
      const out = stoneAt(s2, x + w2 / 2, foot, k);
      x += w2 + gap * k;
      return out;
    });
    const w = Math.ceil(Math.max(0, x - gap * k));
    return `<svg class="stones${env.rtl ? " turned" : ""}" width="${w}" height="${foot}" viewBox="0 0 ${w} ${foot}"${alt ? ` role="img" aria-label="${alt}"` : ' aria-hidden="true"'}>${parts2.join("")}</svg>`;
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
  var landing = (x, y, { tone: tone2 = "var(--ink)", r = 7, w = 1.9, tag = "" } = {}) => path(diamond(x, y, r), { fill: GROUND, tag: `data-mark ${tag}` }) + path(corners(x, y, r), { line: tone2, w, cap: "butt", join: "round" });
  var milestone = (state, x, y, r = 6, tag = "") => state === "forecast" ? landing(x, y, { r, tag }) : state === "late" ? landing(x, y, { r, tone: "var(--late)", tag }) : state === "was" ? path(dots(x, y, r), { line: "var(--planned)", w: 1.9, cap: "round", tag: `data-mark ${tag}` }) : path(diamond(x, y, r), state === "done" ? { fill: "var(--ink)", tag: `data-mark ${tag}` } : { fill: GROUND, line: "var(--ink)", w: 1.75, tag: `data-mark ${tag}` });
  var bar = (a, b, y, { kind = "past", tone: tone2 = "var(--ink)", h = marks.bar.height } = {}) => {
    const w = Math.max(b - a, 1.5);
    if (kind === "past") return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone2}" data-mark/>`;
    return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone2}" stroke-width="1.5"${kind === "forecast" ? ' stroke-dasharray="4 3"' : ""} data-mark/>`;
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
  var asList = (key, o) => act(L("Show as a list", "عرضها كقائمة"), `list:${key}`, o);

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
  function apartLines(words2, room, { whole = false, ...o } = {}) {
    const m = /^(<b .*?<\/b>) (.+)$/s.exec(words2 ?? "");
    if (!m || widthOf(words2, o) <= room || whole && widthOf(m[2], o) > room) return [words2];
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
      const whole = el.dataset.whole ?? el.textContent;
      const room = Number(box.dataset.lines) || nameLines();
      const lh = parseFloat(getComputedStyle(box).lineHeight);
      el.textContent = whole;
      const over = () => box.scrollHeight > (room + 0.5) * lh;
      if (!box.clientWidth || !over()) continue;
      const words2 = whole.split(" ");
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
      el.dataset.whole = whole;
      el.innerHTML = `<span aria-hidden="true">${el.innerHTML}</span><span class="sr">${esc(whole)}</span>`;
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

  // kit/draw/slip.mjs
  var W = marks.line;
  var PACE = (late) => ({ line: late > 0 ? "var(--late)" : "var(--ink)", w: W.pace, cap: "butt", join: "round", dash: "10 5" });
  var PLAN = { line: "var(--ink)", w: W.plan, cap: "round", dash: "0.1 6" };
  var OLD = { line: "var(--planned)", w: 1.5, cap: "round" };
  var STRAND = { line: "var(--control)", w: 1, op: 0.55 };
  var LEADER = { line: "var(--control)", w: 1, cap: "round" };
  var blend = (A, B, p) => A.map((r, i) => r.map((d, k) => day(d) + (day(B[i][k]) - day(d)) * p));
  var paced = (x, y, late, r, tag) => landing(x, y, { r, tone: late > 0 ? "var(--late)" : "var(--ink)", tag });
  var isoOf = (n) => new Date(Math.round(n) * 864e5).toISOString().slice(0, 10);
  var has = (n) => n !== null && n !== void 0;
  var dueOf = (m, brief2 = true) => m.open ? L(`${date(m.due).split(" ")[0]} or ${date(m.open, brief2)}`, `${date(m.due).split(" ")[0]} أو ${date(m.open, brief2)}`) : date(m.due, brief2);
  var lateOf = (m, at2) => lateWords(Math.round(at2) - day(m.due), m.open && Math.round(at2) - day(m.open));
  var BASIS = {
    due: () => L("in the contract", "في العقد"),
    plan: () => L("if the rest goes to plan", "إذا سار باقي العمل وفق الخطة"),
    pace: () => L("at the pace so far", "بالوتيرة الحالية"),
    "due plan": () => L("in the contract and if the rest goes to plan", "في العقد، وإذا سار باقي العمل وفق الخطة"),
    "due pace": () => L("in the contract and at the pace so far", "في العقد وبالوتيرة الحالية"),
    "plan pace": () => L("if the rest goes to plan and at the pace so far", "إذا سار باقي العمل وفق الخطة وبالوتيرة الحالية"),
    "due plan pace": () => L("in the contract, if the rest goes to plan and at the pace so far", "في العقد، وإذا سار باقي العمل وفق الخطة، وبالوتيرة الحالية")
  };
  var brief = (words2) => words2.replace("إذا سار باقي العمل وفق الخطة", "إن سار الباقي حسب الخطة").replace("، وإن", " وإن");
  var TOO_EARLY = () => L("Too early to forecast", "من المبكر توقّع الموعد");
  var byDay = (due, [plan, pace]) => {
    const m = /* @__PURE__ */ new Map([[due, ["due"]]]);
    for (const [d, key] of [[plan, "plan"], [pace, "pace"]]) if (has(d)) m.set(Math.round(d), [...m.get(Math.round(d)) ?? [], key]);
    return [...m].sort((a, b) => a[0] - b[0]).map(([d, bases]) => ({ d, key: bases.join(" "), words: BASIS[bases.join(" ")]() }));
  };
  var tone = (d, due) => Math.round(d) > day(due) ? " latew" : "";
  var spokenAll = (due, [plan, pace] = []) => L(`Go-live: ${date(due)} in the contract${has(plan) ? `, ${date(isoOf(plan))} if the rest goes to plan` : ""}${has(pace) ? `, ${date(isoOf(pace))} at the pace so far.` : ". Too early to forecast."}`, `التشغيل: ${date(due)} في العقد${has(plan) ? `، و${date(isoOf(plan))} إذا سار باقي العمل وفق الخطة` : ""}${has(pace) ? `، و${date(isoOf(pace))} بالوتيرة الحالية.` : ". من المبكر توقّع الموعد."}`);
  var and = () => L(", ", "، ");
  var spoken = (open, T) => open.length <= most.flags ? open.map(() => true) : open.map((m, i) => day(m.due) < T || i === open.findIndex((x) => day(x.due) >= T) || i === open.length - 1);
  var parts = (dates, dues, T, from, at2) => {
    const pts = (i) => dates.map((r, j) => at2(r[i], r[i] - day(dues[j])));
    if (!has(dates[0][1])) return [[from, ...pts(0)], null];
    return day(dues[0]) < T ? [[from, ...pts(0)], [pts(0)[0], ...pts(1)]] : [[from, ...pts(0)], [from, ...pts(1)]];
  };
  var reachOf = (open, sets) => {
    const rows2 = sets.filter(Boolean).flatMap((D) => D.flatMap((r, i) => r.filter(has).map((d) => [d, d - day(open[i].due)])));
    return { last: Math.max(day(open.at(-1).due), ...rows2.map(([d]) => d)), late: Math.max(0, ...rows2.map(([, n]) => n)), early: Math.max(0, ...rows2.map(([, n]) => -n)) };
  };
  var spread = (want, pitch, least) => {
    const off = pitch.reduce((a, p) => [...a, a.at(-1) + p], [0]);
    const runs = [];
    want.forEach((y, i) => {
      runs.push([y - off[i], 1]);
      while (runs.length > 1 && runs.at(-2)[0] > runs.at(-1)[0]) {
        const [b, nb] = runs.pop();
        const [a, na] = runs.pop();
        runs.push([(a * na + b * nb) / (na + nb), na + nb]);
      }
    });
    return runs.flatMap(([z, n]) => Array(n).fill(Math.max(z, least))).map((z, i) => z + off[i]);
  };
  function slip(w, { miles, dates, was, from = dates, to = dates, t = 1, beside: beside2, start, today, all = [dates, from, to, was] }) {
    const k = env.scale;
    const open = miles.filter((m) => !m.done);
    const far = reachOf(open, all);
    if (w / k < forms.slip[0]) return upright(w, { miles, dates, was, from, to, t, today, far });
    const wide2 = w / k >= forms.slip[1];
    const dues = open.map((m) => m.due);
    const T = day(today);
    const live = open.length - 1;
    const due = day(dues[live]);
    const said = spoken(open, T);
    const flags = open.map((m, i) => i).filter((i) => i < live && said[i]);
    const { arrived, show } = wordsAt(t);
    const told = arrived ? to : from;
    const s2 = small();
    const step = 25 * k;
    const per = wide2 ? 2.05 : 1.75;
    const flagsEnd = 10 * k + (flags.length - 1) * step + note() / 2;
    const top = 22 * k + (flags.length + 1) * step + (far.early ? far.early * per + 2 * s2 : 0);
    const Y = (n) => top + n * per;
    const [nameSize, nameLh] = type.name[env.lang][env.size];
    const lineH = nameLh * k;
    const inline = (e) => widthOf(date(isoOf(e.d)), { size: nameSize, weight: 600 }) + widthOf(` ${e.words}`, { weight: 400 }) + 10;
    const crowded = far.late * per < 3 * lineH;
    const needs = Math.max(...(crowded ? all.filter(Boolean).flatMap((D) => byDay(due, D[live])) : [{ d: due, words: BASIS.due() }]).map((e) => Math.min(inline(e), w * 0.46))) + (crowded ? 44 * k : 18);
    const right = (wide2 ? 160 : 122) * k;
    const span = far.last + 2 - day(start);
    const fits0 = (room, d) => 3 + (w - room - 3) * span / (d - day(start));
    const x1 = Math.min(w - right, fits0(needs, due), ...flags.map((i) => fits0(18 + (env.rtl ? 5 : 1) + widthOf(dueOf(open[i], false), { weight: 600 }) + widthOf(` ${open[i].name}`, {}), day(open[i].due))));
    const X = scale(day(start), far.last + 2, 3, x1);
    const labels = [];
    const at2 = (d, n) => [X.at(d), Y(n)];
    const now = at2(T, Math.max(0, between(dues[0], today)));
    const c = X.at(due);
    const endsOf = (D) => {
      const list = byDay(due, D ? D[live] : []).map((e) => {
        const x = X.at(e.d);
        const block = inline(e) > w - x - 15;
        const under2 = block ? linesOf(e.words, w - x - 15, { weight: 400 }) : 0;
        const early = !D && e.key === "due" ? 1 : D && !has(D[live][1]) && e.key.includes("plan") ? 1 : 0;
        return { ...e, x, y: Y(e.d - due), block, early, down: lineH / 2 + (under2 + early) * note() };
      });
      const cy = spread(list.map((e) => e.y), list.slice(1).map((e, i) => list[i].down + lineH / 2 + 4), flagsEnd + lineH / 2 + 2);
      return list.map((e, i) => {
        const y = cy[i];
        const lx = Math.max(e.x + 15, ...list.filter((o) => o !== e && o.y + 8 > y - lineH / 2 + 4 && o.y - 8 < y + e.down - 4).map((o) => o.x + 16));
        return { ...e, cy: y, lx, box: [lx - 4, y - lineH / 2, Math.min(w, lx + (e.block ? w : inline(e))), y + e.down] };
      });
    };
    const ends2 = endsOf(told);
    const lowest = Math.max(...[to, from, was, ...all].filter((D, i, a) => a.indexOf(D) === i).flatMap((D) => endsOf(D).map((e) => e.box[3])));
    const floor = Math.max(Y(far.late) + 11 + 2 * s2, lowest);
    const lane = floor + 10 + 1.5 * s2;
    const base = beside2 ? lane + 1.5 * s2 + 12 : floor + 12;
    let svg = axis(X, day(start), far.last + 2, base, labels);
    let over = "";
    svg += hline(X.at(Math.min(T, day(dues[0]))), c - 8, Y(0), { line: "var(--ink)", w: W.contract });
    flags.forEach((i, row) => {
      const m = open[i];
      const x = X.at(day(m.due));
      const y = 10 * k + row * step;
      svg += vline(x, y - 6, Y(0) - 7, { line: "var(--planned)", w: 1 });
      labels.push(label(x + 8, y - note() / 2, `<span class="t-note nb"><b class="b" style="margin-inline-end:${env.rtl ? 5 : 1}px">${dueOf(m, false)}</b> <bdi class="mute" lang="en">${m.name}</bdi></span>`, { w: Math.min(420 * k, w - x - 8) }));
    });
    const name = (i) => heard(`${open[i].name}${and()}`);
    const onDue = (d, i) => Math.abs(d - day(dues[i])) < 0.5;
    const second = (m) => m.open ? X.at(day(m.open)) : X.at(day(m.due));
    const paceEnd = dates && has(dates[live][1]) ? dates[live][1] - due : null;
    if (dates) {
      dates.forEach((r, i) => {
        const to2 = has(r[1]) ? r[1] : r[0];
        if ((i || day(dues[0]) >= T) && !onDue(to2, i)) svg += path(`M${(X.at(day(dues[i])) + second(open[i])) / 2} ${Y(0) + (to2 < day(dues[i]) ? -1 : 1) * (open[i].open ? 3 : 7)}L${X.at(to2)} ${Y(to2 - day(dues[i]))}`, STRAND);
      });
      const [plan, pace] = parts(dates, dues, T, now, at2);
      if (pace) over += path(curve(pace), PACE(paceEnd));
      over += path(curve(plan), PLAN);
    }
    over += path(`M${X.at(day(start))} ${Y(0)}H${X.at(Math.min(T, day(dues[0])))}L${now[0]} ${now[1]}`, { line: "var(--ink)", w: W.past, cap: "round", join: "round" });
    over += miles.filter((m) => m.done).map((m) => milestone("done", X.at(day(m.due)), Y(0), 6)).join("") + open.map((m, i) => {
      const r = m.open && second(m) - X.at(day(m.due)) < 15 ? 5 : 6;
      return (m.open ? milestone("open", second(m), Y(0), r, `data-second="${i}"`) : "") + milestone("open", X.at(day(m.due)), Y(0), r, `data-post="${i}"`);
    }).join("");
    const tx = X.at(T);
    svg += todayLine(tx, Y(0) + 14, base - 4, labels, { at: Math.max(Y(far.late * 0.62), Y(0) + 14), a: tx < 60 * k ? "start" : "end", by: tx < 60 * k ? -7 : 7 });
    const taken = ends2.map((e) => e.box);
    const free = (boxes) => boxes.every((p) => taken.every((q) => p[2] < q[0] || p[0] > q[2] || p[3] < q[1] || p[1] > q[3]));
    const fits = (boxes) => {
      const ok = free(boxes);
      if (ok) taken.push(...boxes);
      return ok;
    };
    if (dates) dates.forEach((r, i) => {
      const big = i === live ? 7.5 : 6.5;
      const tag = (d) => t < 1 ? "" : `data-days="${Math.round(d - day(dues[i]))}" data-of="${i}"`;
      if (has(r[0]) && !onDue(r[0], i)) over += landing(X.at(r[0]), Y(r[0] - day(dues[i])), { r: 6.5, tag: tag(r[0]) });
      if (has(r[1]) && !onDue(r[1], i)) over += paced(X.at(r[1]), Y(r[1] - day(dues[i])), r[1] - day(dues[i]), big, tag(r[1]));
    });
    const old = was && to && was.some((r, i) => Math.abs(r[1] - to[i][1]) > 0.5) ? was : null;
    const trace = old && old.some((r, i) => Math.abs(r[1] - told[i][1]) > 0.5) && old.map((r, i) => at2(r[1], r[1] - day(dues[i])));
    const onTrace = (x0, x12, y0, y1) => !!trace && [0, 0.25, 0.5, 0.75, 1].some((f2) => {
      const x = x0 + (x12 - x0) * f2;
      const j = trace.findIndex((q) => q[0] >= x);
      if (j < 1) return false;
      const [a, b] = [trace[j - 1], trace[j]];
      const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      return y > y0 - 5 && y < y1 + 5;
    });
    if (told) told.forEach((r, i) => {
      const d = has(r[1]) ? r[1] : r[0];
      const late = Math.round(d) - day(dues[i]);
      const x = X.at(d);
      const y = Y(late);
      const rises = late < 0 || i > 0 && has(told[i - 1][1]) && y < Y(told[i - 1][1] - day(dues[i - 1])) - 4;
      const words2 = [date(isoOf(d), true), lateOf(open[i], d)];
      const [h0, h1] = words2.map((v) => widthOf(v, { size: 13, weight: 600 }) / 2 + 4);
      const oneW = widthOf(words2.join(" "), { size: 13, weight: 600 }) + 8;
      const cls = late > 0 ? "latew" : "mute";
      const half = Math.max(h0, h1);
      const cx = Math.abs(x - tx) < half + 4 ? tx + (x < tx ? -1 : 1) * (half + 6) : x;
      const py = has(r[0]) && Math.abs(X.at(r[0]) - cx) < half + 10 ? Y(r[0] - day(dues[i])) : y;
      const ty = rises ? (py < y && py > y - 19 - 2 * s2 ? py : y) - 11 - 2 * s2 : (py > y && py < y + 19 + 2 * s2 ? py : y) + 11;
      if (i < live && said[i]) {
        if (trace && Math.abs(old[i][1] - d) > 0.5 && onTrace(cx - half, cx + half, ty, ty + 2 * s2)) {
          taken.push([cx - oneW / 2, ty, cx + oneW / 2, ty + s2]);
          labels.push(label(cx, ty, `${name(i)}<span class="t-small nb"><b class="b">${words2[0]}</b> <span class="${cls}">${words2[1]}</span></span>`, { w: 220 * k, a: "mid", lands: true }));
        } else if (fits([[cx - h0, ty + 1, cx + h0, ty + s2 - 1], [cx - h1, ty + s2 + 1, cx + h1, ty + 2 * s2 - 1]])) labels.push(label(cx, ty, `${name(i)}<b class="b nb t-small" style="display:block">${words2[0]}</b>`, { w: 70 * k, a: "mid", lands: true }), label(cx, ty + s2, `<span class="t-small nb ${cls}" style="display:block">${words2[1]}</span>`, { w: 150 * k, a: "mid", lands: true }));
      }
      if (i < live && arrived && show === 1 && has(r[0]) && has(r[1])) labels.push(`<button type="button" class="peek" style="inset-inline-start:${(X.at(r[0]) - 22).toFixed(1)}px;top:${(Y(r[0] - day(dues[i])) - 22).toFixed(1)}px" aria-label="${open[i].name}${and()}${date(isoOf(r[0]))} ${BASIS.plan()}"><span class="tip t-small" aria-hidden="true"><b class="b nb">${date(isoOf(r[0]))}</b> <span class="nb">${BASIS.plan()}</span></span></button>`);
    });
    svg += group(ends2.filter((e) => Math.abs(e.cy - e.y) > 4 || e.lx - e.x > 18).map((e) => {
      const [dx, dy] = [e.lx - 7 - e.x, e.cy - e.y];
      const l = Math.hypot(dx, dy);
      return path(`M${(e.x + dx / l * 10).toFixed(1)} ${(e.y + dy / l * 10).toFixed(1)}L${(e.lx - 7).toFixed(1)} ${e.cy.toFixed(1)}`, LEADER);
    }).join(""), { cls: "lands" });
    ends2.forEach((e) => labels.push(label(e.lx, e.cy - lineH / 2, `<span class="${e.block ? "" : "nb"}">${name(live)}<b class="t-name nb${tone(e.d, dues[live])}">${date(isoOf(e.d))}</b> <span class="t-note mute"${e.block ? ' style="display:block"' : ""}>${e.words}</span>${e.early ? `<span class="t-note" style="display:block">${TOO_EARLY()}</span>` : ""}</span>`, { w: w - e.lx, lands: true, tag: "data-end" })));
    if (old) {
      const o = old[live][1];
      const oy = Y(o - due);
      const ow = Math.max(widthOf(date(isoOf(o)), { weight: 600 }), widthOf(L("in the plan as it is", "في الخطة كما هي"))) + 8;
      svg += group(path(curve(parts(old, dues, T, now, at2)[1]), OLD), { id: "was" });
      over += milestone("was", X.at(o), oy, 6);
      if (Math.abs(o - to[live][1]) * per > 2 * note() + 8 && free([[X.at(o) + 11, oy - lineH / 2, X.at(o) + 15 + ow, oy - lineH / 2 + 2 * note()]])) labels.push(label(X.at(o) + 15, oy - lineH / 2, `<span class="t-note mute" style="display:block"><b class="b nb">${date(isoOf(o))}</b><span style="display:block">${L("in the plan as it is", "في الخطة كما هي")}</span></span>`, { w: Math.min(ow, w - X.at(o) - 15), lands: true }));
    }
    if (beside2) {
      const b0 = X.at(day(beside2.due));
      const x = X.at(beside2.lands);
      const end = arrived ? beside2.to : beside2.from;
      const lx = X.at(Math.max(end, beside2.was ?? 0)) + 15;
      const [gp] = told[live];
      over += path(`M${b0 + 9} ${lane}H${x - 9}`, { line: "var(--late)", w: 1.75, dash: "5 4" }) + (beside2.was && Math.abs(beside2.was - beside2.to) > 0.5 ? milestone("was", X.at(beside2.was), lane, 5.5) : "") + milestone("open", b0, lane, 5.5, 'data-post="beside"') + landing(x, lane, { r: 6.5, tone: "var(--late)", tag: t < 1 ? "" : `data-days="${Math.round(beside2.lands - day(beside2.due))}" data-of="beside"` });
      labels.push(label(lx, lane, `<span class="t-small" style="display:block"><bdi class="b" lang="en" style="display:block">${beside2.name}</bdi>${besideSays(beside2, end, gp).map((l) => `<span style="display:block">${l}</span>`).join("")}</span>`, { w: w - lx, mid: true, lands: true }));
    }
    return frame({ w, h: base + s2, svg, over, labels, show, step: X.per, alt: spokenAll(dues[live], to?.[live]) });
  }
  var besideSays = (b, end, live, own) => {
    const said = [`<b class="b nb">${date(isoOf(end), true)}</b> <span class="${Math.round(end) > day(b.due) ? "latew" : "mute"} nb">${lateWords(Math.round(end) - day(b.due))}</span>`];
    const due = L(`due ${date(b.due, true)}`, `الموعد ${date(b.due, true)}`);
    const room = before(Math.round(live) - Math.round(end));
    return own ? [...said, `<span class="mute">${due}</span>`, `<span class="mute">${room}</span>`] : [...said, `<span class="mute"><span class="nb">${due}</span> · <span class="nb">${room}</span></span>`];
  };
  var standingUp = (w, { late, early }) => {
    const k = env.scale;
    const textW = w / k >= 480 ? 300 * k : Math.min(212 * k, w * 0.64);
    const tx = w - textW;
    const px2 = (tx - 24 - 9) / Math.max(45, late + early);
    const x0 = 9 + early * px2;
    return { x0, textW, tx, px: px2, X: (n) => x0 + n * px2 };
  };
  function upright(w, { miles, dates, was, from, to, t: clock, today, far }) {
    const k = env.scale;
    const T = day(today);
    const open = miles.filter((m) => !m.done);
    const dues = open.map((m) => m.due);
    const live = open.length - 1;
    const { x0, textW, tx, px: px2, X } = standingUp(w, far);
    const s2 = small();
    const labels = [];
    const { arrived, show } = wordsAt(clock);
    const missed = open.map((m, i) => i).filter((i) => day(dues[i]) < T);
    const top = 10 * k;
    const ym = (i) => top + (missed.indexOf(i) + 1) * (s2 + 14);
    const t = (missed.length ? ym(missed.at(-1)) : top) + s2 + 8;
    const nameSet = set(14, 19);
    const row = (told) => open.map((m, i) => {
      const [a, b] = told?.[i] ?? [];
      const last = i === live;
      const entries = last ? byDay(day(m.due), [a, b]) : [];
      const own = (d, red = tone(d, m.due)) => `<b class="b nb${red}">${date(isoOf(d), true)}</b>`;
      const late = (d) => `<span class="${Math.round(d) > day(m.due) ? "latew" : "mute"} nb">${lateOf(m, d)}</span>`;
      const inContract = `<b class="b nb">${dueOf(m)}</b> <span class="mute">${BASIS.due()}</span>`;
      if (last) {
        const rest = entries.filter((e) => e.key !== "pace" && e.key !== "due").flatMap((e) => apartLines(`${own(e.d)} <span class="mute">${brief(e.words)}</span>`, textW, { size: 13, weight: 600, whole: true }));
        const alone = entries.some((e) => e.key === "due");
        return [entries.some((e) => e.key === "pace") && `${own(b)} ${late(b)}`, ...rest, alone && (has(b) || has(a) ? `<span class="mute">${L(`due ${dueOf(m)}`, `الموعد ${dueOf(m)}`)}</span>` : inContract), !has(b) && `<span class="mute">${TOO_EARLY()}</span>`].filter(Boolean);
      }
      if (has(b)) return [`${own(b, "")} ${late(b)}`, !missed.includes(i) && `<span class="mute">${L(`due ${dueOf(m)}`, `الموعد ${dueOf(m)}`)}</span>`].filter(Boolean);
      return [has(a) && `${own(a, "")} <span class="mute">${brief(BASIS.plan())}</span>`, !missed.includes(i) && inContract].filter(Boolean);
    });
    const settled = row(to);
    const said = arrived ? settled : row(from);
    const lines = (x) => x.reduce((a, l) => a + linesOf(l, textW, { size: 13, weight: 600 }) * s2, 0);
    const tallOf = (i) => Math.min(nameLines(), linesOf(open[i].name, textW, { weight: 600 })) * 19 * k + lines(settled[i]);
    const tops = [];
    const foot = open.reduce((at2, m, i) => {
      tops.push(at2);
      return at2 + tallOf(i) + (env.rtl ? 15 : 17);
    }, t + s2 + 14);
    const y = (i) => tops[i];
    let h = y(live) - 12 * k + tallOf(live);
    const pts = (D, j) => D.map((r, i) => [X(r[j] - day(dues[i])), y(i)]);
    const start = [X(Math.max(0, between(dues[0], today))), t];
    const P = (D) => (!has(D[0][1]) ? [[start, ...pts(D, 0)]] : missed.length ? [[start, ...pts(D, 0)], [pts(D, 0)[0], ...pts(D, 1)]] : [[start, ...pts(D, 0)], [start, ...pts(D, 1)]]).map(curveDown);
    let svg = vline(x0, top, y(live), { line: "var(--ink)", w: W.contract });
    let over = "";
    if (was && was.some((r, i) => Math.abs(r[1] - to[i][1]) > 0.5)) {
      svg += path(P(was)[1], OLD);
      over += milestone("was", X(was[live][1] - day(dues[live])), y(live), 5.5);
    }
    const second = (m) => m.open ? X(day(m.open) - day(m.due)) : x0;
    if (dates) {
      dates.forEach((r, i) => {
        const x = X((has(r[1]) ? r[1] : r[0]) - day(dues[i]));
        if (Math.abs(x - x0) > 8) svg += missed.includes(i) ? path(`M${x0 + 4} ${ym(i) + 5}L${x} ${y(i)}`, STRAND) : hline((x < x0 ? x0 : second(open[i])) + (x < x0 ? -7 : 7), x, y(i), STRAND);
      });
      const [plan, pace] = P(dates);
      if (pace) svg += path(pace, PACE(dates[live][1] - day(dues[live])));
      svg += path(plan, PLAN);
    }
    svg += path(`M${x0} ${top - 4}V${missed.length ? ym(missed[0]) : t}L${start[0]} ${t}`, { line: "var(--ink)", w: W.past, cap: "round", join: "round" });
    over += (miles[0].done ? milestone("done", x0, top, 6) : "") + hline(start[0] + 6, tx - 8, t, { line: "var(--today)", w: 2, cap: "round" });
    if (miles[0].done) {
      const firstW = widthOf(`${date(miles[0].due, true)} ${miles[0].name}`, { weight: 600 }) + 14;
      const fx = Math.max(x0 + 15, Math.min(tx, w - firstW));
      labels.push(label(fx, top - note() / 2, `<span class="t-note two" data-lines="1"><b class="b">${date(miles[0].due, true)}</b> <bdi lang="en" class="mute">${miles[0].name}</bdi></span>`, { w: w - fx }));
    }
    missed.forEach((i) => {
      over += milestone("open", x0, ym(i), 5.5, `data-post="${i}"`);
      labels.push(label(x0 + 15, ym(i) - s2 / 2, `<span class="t-small nb">${heard(`${open[i].name}${and()}`)}<b class="b">${dueOf(open[i])}</b> <span class="mute">${BASIS.due()}</span></span>`, { w: w - x0 - 15 }));
    });
    labels.push(label(tx, t - note() / 2, `<span class="t-note todayw b">${L("Today", "اليوم")}</span>`, { w: textW }));
    const words2 = (name, list, at2) => label(tx, at2 - 12 * k, `<bdi lang="en" class="b two" style="${nameSet}">${name}</bdi><span class="t-small lands" style="display:block">${list.map((l) => `<span class="bal" style="display:block">${l}</span>`).join("")}</span>`, { w: textW });
    open.forEach((m, i) => {
      const [a, b] = (dates?.[i] ?? []).map((d) => has(d) ? d - day(dues[i]) : d);
      const tag = (n) => clock < 1 ? "" : `data-days="${Math.round(n)}" data-of="${i}"`;
      const off = (n) => has(n) && Math.abs(n) >= 0.5;
      const near = has(a) && has(b) && Math.abs(b - a) * px2 < 16;
      const two = m.open && second(m) - x0 < 14;
      over += (missed.includes(i) ? "" : (m.open ? milestone("open", second(m), y(i), two ? 5 : 5.5, `data-second="${i}"`) : "") + milestone("open", x0, y(i), two ? 5 : 5.5, `data-post="${i}"`)) + (off(a) ? landing(X(a), y(i), { r: near ? 5 : 6, w: 1.75, tag: tag(a) }) : "") + (off(b) ? paced(X(b), y(i), b, near ? 5 : i === live ? 7 : 6, tag(b)) : "");
      labels.push(words2(m.name, said[i], y(i)));
    });
    return frame({ w, h, svg, over, labels, show, step: px2, alt: spokenAll(dues[live], to?.[live]) });
  }
  function besideRow(w, { miles, to, from = to, all = [to], beside: beside2, t = 1 }) {
    const k = env.scale;
    const open = miles.filter((m) => !m.done);
    const { x0, textW, tx, px: px2, X } = standingUp(w, reachOf(open, all));
    const { arrived, show } = wordsAt(t);
    const s2 = small();
    const due = day(beside2.due);
    const x = X(beside2.lands - due);
    const y = 12 * k;
    const says = (at2, D) => besideSays(beside2, at2, D.at(-1)[0], true);
    const list = arrived ? says(beside2.to, to) : says(beside2.from, from);
    const over = path(`M${x0 + 8} ${y}H${x - 8}`, { line: "var(--late)", w: 1.75, dash: "5 4" }) + (beside2.was && Math.abs(beside2.was - beside2.to) > 0.5 ? milestone("was", X(beside2.was - due), y, 5) : "") + milestone("open", x0, y, 5.5, 'data-post="beside"') + landing(x, y, { r: 6, w: 1.75, tone: "var(--late)", tag: t < 1 ? "" : `data-days="${Math.round(beside2.lands - due)}" data-of="beside"` });
    const words2 = label(tx, 0, `<bdi lang="en" class="b two" style="${set(14, 19)}">${beside2.name}</bdi><span class="t-small lands" style="display:block">${list.map((l) => `<span class="bal" style="display:block">${l}</span>`).join("")}</span>`, { w: textW });
    const moves = beside2.was && beside2.was !== beside2.to;
    return frame({ w, h: Math.min(nameLines(), linesOf(beside2.name, textW, { weight: 600 })) * 19 * k + says(beside2.to, to).reduce((a, l) => a + linesOf(l, textW, { size: 13, weight: 600 }) * s2, 0), over, labels: [words2], show, step: px2, alt: L(`${beside2.name}: go-live waits for it, and it has room before go-live.${moves ? " It moves too." : ""}`, `${beside2.name}: ينتظره التشغيل، ويسبقه بمدة كافية.${moves ? " ويتحرّك هو أيضًا." : ""}`) });
  }
  function landings(w, { due, dates, was, from = dates, to = dates, t = 1, all = [dates, from, to, was] }) {
    const { arrived, show } = wordsAt(t);
    const D = day(due);
    const s2 = small();
    const sets = all.filter(Boolean);
    const X = scale(Math.min(D, ...sets.flat()), Math.max(D, ...sets.flat()) + 3, 7, w - 8);
    const c = X.at(D);
    const [a, b] = dates.map((d) => X.at(d));
    const labels = [];
    let svg = "";
    const text = (e) => `${date(isoOf(e.d), true)} ${brief(e.words)}`;
    const one = (e) => widthOf(text(e), { size: 13, weight: 600 }) + 12;
    const wraps = (e) => linesOf(text(e), w, { size: 13, weight: 600 });
    const plan = (told) => {
      const list = byDay(D, told);
      const first = list[0];
      const last = list.length > 1 ? list.at(-1) : null;
      const low = list.length > 2 || last && one(first) + one(last) > w && first.key !== "due" ? list.at(-2) : null;
      const head2 = low === first ? null : first;
      return { head: head2, last, low, two: !!head2 && !!last && one(head2) + one(last) > w };
    };
    const now = plan(arrived ? to : from);
    const each = sets.map(plan);
    const rows2 = each.some((p) => p.two) ? 2 : 1;
    const y = rows2 * s2 + 11;
    if (was && was.some((d, i) => Math.abs(d - to[i]) > 0.5)) svg += path(`M${b} ${y}H${X.at(was[1])}`, OLD) + was.map((d) => milestone("was", X.at(d), y, 5)).join("");
    svg += path(`M${c} ${y}H${b}`, { ...PACE(dates[1] - D), w: 3 }) + milestone("open", c, y, 6) + (Math.abs(dates[0] - D) < 0.5 ? "" : landing(a, y, { r: 5.5 })) + (Math.abs(dates[1] - D) < 0.5 ? "" : paced(b, y, dates[1] - D, 6.5));
    const words2 = (e, part) => `<span class="t-small${part ? "" : " nb"}"><b class="b nb${tone(e.d, due)}">${date(isoOf(e.d), true)}</b> <span class="mute">${brief(e.words)}</span></span>`;
    if (now.head) labels.push(label(0, 0, words2(now.head), { w: Math.min(w, one(now.head)), lands: true }));
    if (now.low) {
      const lw = Math.min(w, one(now.low));
      labels.push(label(Math.min(Math.max(0, X.at(now.low.d) - 6), w - lw), y + 10, words2(now.low, wraps(now.low) > 1), { w: lw, lands: true }));
    }
    if (now.last) labels.push(label(w, now.two || now.head && rows2 > 1 ? s2 : 0, words2(now.last), { w: Math.min(w, one(now.last)), a: "end", lands: true }));
    return frame({ w, h: y + 10 + s2 * Math.max(1, ...each.map((p) => p.low ? wraps(p.low) : 1)), svg, labels, show });
  }

  // pages/src/plan.mjs
  var AT = { on: GOLIVE.pace, late: between(GOLIVE.due, GOLIVE.pace) };
  var basis = (words2) => {
    const [say1, late] = words2.split(". ");
    return `<span class="mute">${say1}.</span> <b class="b latew nb">${late}</b>`;
  };
  var num = (D) => D.map((r) => r.map(day));
  var ends = (s2) => s2.dates.at(-1);
  var BASE = SCENARIOS[0];
  var nameOf = (s2) => s2.id === "asis" ? L("The plan as it is", "الخطة كما هي") : env.rtl ? line(s2.name) : typed(s2.name);
  var against = (d) => {
    const n = between(GOLIVE.due, d);
    return n > 0 ? `<span class="latew">${lateWords(n)}</span>` : `<span class="m5">${L("on the contract’s date", "في موعد العقد")}</span>`;
  };
  var moved = (s2, k) => {
    const d = day(ends(s2)[k]) - day(ends(BASE)[k]);
    return s2.id === "asis" || !d ? "" : d < 0 ? L(`${days(-d)} sooner`, `أبكر ${byDays(-d)}`) : L(`${days(d)} later`, `أبعد ${byDays(d)}`);
  };
  var cell = (s2, k) => `${moved(s2, k) ? `<b class="t-body b" style="display:block">${moved(s2, k)}</b>` : ""}<span class="${moved(s2, k) ? "t-note" : "t-body"} m5 nb" style="display:block">${date(ends(s2)[k])}</span><span class="t-small" style="display:block">${against(ends(s2)[k])}</span>`;
  var beside = (s2) => day(s2.beside) - day(BASE.beside);
  var fewer = (s2) => BASE.late - s2.late;
  var does = (s2) => beside(s2) ? [L(`${days(beside(s2))} later`, `أبعد ${byDays(beside(s2))}`), L("Production environment ready", "جاهزية بيئة الإنتاج")] : [L(`${fewer(s2)} fewer`, "أقل بالتزام واحد"), L("lands after its due date", "يتجاوز موعده")];
  var FIXED = () => L("Go-live doesn’t move", "لا يتغيّر موعد التشغيل");
  var stays = (s2) => {
    const [big, what] = does(s2);
    return `<b class="t-body b" style="display:block">${big}</b><span class="t-note m5 bal" style="display:block">${what}</span><span class="t-small mute" style="display:block">${FIXED()}</span>`;
  };
  var BASIS2 = () => [L("If the rest goes to plan", "إذا سار باقي العمل وفق الخطة"), L("At the pace so far", "بالوتيرة الحالية")];
  var short = () => [L("if the rest goes to plan", "إن سار الباقي حسب الخطة"), L("at the pace so far", "بالوتيرة الحالية")];
  var LABEL = () => L("Changes tried", "تغييرات سبقت تجربتها");
  var NOTES = {
    early: () => L("Go-live is back on the contract’s date if the rest goes to plan. 21 commitments still land after their due dates, not 24.", "يرجع موعد التشغيل إلى موعده في العقد إذا سار باقي العمل وفق الخطة. ويبقى 21 التزامًا متأخرًا عن موعده بدلًا من 24."),
    holidays: () => L("Five days off in May put go-live 7 days further from the contract.", "خمسة أيام عطلة في مايو تُبعد التشغيل عن موعد العقد 7 أيام أخرى."),
    hosting: () => {
      const [was, now] = [BASE, SCENARIOS[3]].map((c) => c.beside);
      return L(`The production environment lands on ${date(now)}, not ${date(was)}. That is still ${before(between(now, GOLIVE.plan))}, so go-live doesn’t move.`, `تجهز بيئة الإنتاج في ${date(now)} بدلًا من ${date(was)}. ويبقى ذلك ${before(between(now, GOLIVE.plan))}، فلا يتغيّر موعده.`);
    },
    after: () => L("It needs a change request: the contract has secure messaging before go-live. 23 commitments land after their due dates, not 24.", "يحتاج إلى طلب تغيير، فالعقد يضع المراسلة الآمنة قبل التشغيل. ويتجاوز 23 التزامًا موعده بدلًا من 24.")
  };
  var radio = (s2, c, cls, style = "") => `<button class="${cls}" role="radio" aria-checked="${s2.pick === c.id}" tabindex="${s2.pick === c.id ? 0 : -1}" data-do="pick:${c.id}" data-key="pick:${c.id}"${style ? ` style="${style}"` : ""}>`;
  var openIt = () => act(L("Open in What if…", "فتحه في «ماذا لو…»"), "#", { sm: phone() });
  var columns2 = (s2) => `<div class="compare" role="radiogroup" aria-label="${LABEL()}"><div class="h"><span></span>${BASIS2().map((b) => `<span class="cell t-note mute bal">${b}</span>`).join("")}</div>${SCENARIOS.map((c) => `${radio(s2, c, "col")}<span class="t-note b bal">${nameOf(c)}</span>${c.same ? `<span class="cell t-note">${stays(c)}</span>` : [0, 1].map((k) => `<span class="cell">${cell(c, k)}</span>`).join("")}</button>`).join("")}</div>`;
  var table = (s2) => `<div class="tries two2" role="radiogroup" aria-label="${LABEL()}"><div class="t-note mute heads"><span></span>${BASIS2().map((b) => `<span>${b}</span>`).join("")}</div>${SCENARIOS.map((c) => `<div style="border-top:1px solid var(--hair)">${radio(s2, c, "try")}<span class="mk"></span><span class="grow nm" style="padding-inline-end:20px">${nameOf(c)}</span>${c.same ? `<span class="v2 t-note">${stays(c)}</span>` : [0, 1].map((k) => `<span class="v">${cell(c, k)}</span>`).join("")}</button></div>`).join("")}</div>`;
  var rows = (s2) => `<div class="tries" role="radiogroup" aria-label="${LABEL()}">${SCENARIOS.map((c, i) => `<div${i ? ' style="border-top:1px solid var(--hair)"' : ""}>${radio(s2, c, "try")}<span class="mk"></span><span class="grow"><span class="nm" style="display:block">${nameOf(c)}</span>${heard(". ")}${c.same ? `<span class="t-note" style="display:block"><b class="m5">${does(c)[0]}</b> <span class="mute">${does(c)[1]}</span></span><span class="t-note mute" style="display:block">${FIXED()}</span>` : [0, 1].map((k) => `<span class="t-note bal" style="display:block"><b class="m5${between(GOLIVE.due, ends(c)[k]) > 0 ? " latew" : ""}">${shortDate(ends(c)[k])}</b> <span class="mute">${ends(c)[k] === GOLIVE.due ? L("in the contract and if the rest goes to plan", "في العقد وإن سار الباقي حسب الخطة") : short()[k]}</span></span>`).join(heard(", "))}</span></button>${s2.pick === c.id && NOTES[c.id] ? `<div class="says"><p class="t-note">${NOTES[c.id]()}</p>${openIt()}</div>` : ""}</div>`).join("")}</div>`;
  var form = () => phone() || env.content / env.scale < forms.compare[0] ? rows : env.content / env.scale < forms.compare[1] ? table : columns2;
  var PAGES = () => [
    [L("What we promised", "ما التزمنا به"), [
      ["#", L("Contract", "العقد"), L("13 dates to set", "13 موعدًا ينتظر التحديد"), 1],
      ["#", L("Scope and quality", "النطاق والجودة"), L("5 deliverables without acceptance criteria", "5 مُخرَجات بلا معايير قبول"), 1],
      ["#", L("Charter and plans", "الميثاق والخطط"), L("7 plans, none approved yet", "7 خطط لم تُعتمد بعد"), 1],
      ["#", L("Documents", "المستندات"), L("Annex A is missing", "الملحق A مفقود"), 1]
    ]],
    [L("How we get there", "كيف نصل إليه"), [
      ["#", L("Schedule", "الجدول الزمني"), L("28 tasks, 4 done, 5 past their planned finish", "28 مهمة: أُنجزت 4، و5 تجاوزت موعد انتهائها المخطط"), 1],
      ["#", L("Budget", "الميزانية"), L("SAR 308,654 over, at the cost so far", "تجاوز 308,654 ريالًا بمعدل الإنفاق الحالي"), 1],
      ["#", L("Stakeholders", "أصحاب المصلحة"), L("2 parties no planned message reaches", "طرفان لا تصلهما أي رسالة مخططة"), 1],
      ["#", L("Team and roles", "الفريق والأدوار"), L("11 people in 3 parties", "11 شخصًا في 3 أطراف")]
    ]],
    [L("What could change it", "ما قد يغيّره"), [
      ["risks.html", L("Risks and issues", "المخاطر والمشكلات"), L("5 of 6 need attention", "5 من 6 بحاجة إلى انتباه"), 1, ["late", "late", "risk", "risk", "risk", "open"]],
      ["rehearsal.html", L("Rehearsal room", "غرفة التمرين"), L("4 ways to fail, none answered", "4 طرق للتعثّر لم يُجب عن أي منها"), 1],
      ["#", L("Decisions and lessons", "القرارات والدروس"), L("2 decisions due, 15 and 24 March", "قراران مطلوبان في 15 و24 مارس"), 1],
      ["#", L("What if…", "ماذا لو…"), L("4 changes kept", "4 تغييرات محفوظة")]
    ]]
  ];
  var FIRST_FACTS = () => {
    const none = L("Nothing yet", "لا شيء بعد");
    return [[[L(`${FIRST.facts} facts to check`, `${FIRST.facts} معلومة بانتظار المراجعة`), 1], none, L("7 plans to draft from what you confirm", "7 خطط تُصاغ مما تؤكده"), L("The contract, read", "العقد، وقد قُرئ")], [L("No tasks yet", "لا مهام بعد"), none, none, none], [none, L("Not rehearsed yet", "لم يُجرَ تمرين بعد"), none, L("Needs a Schedule", "يحتاج إلى جدول زمني")]];
  };
  var firstPages = () => PAGES().map(([h, list], g) => [h, list.map(([to, name], i) => {
    const f2 = FIRST_FACTS()[g][i];
    return Array.isArray(f2) ? [to, name, ...f2] : [to, name, f2];
  })]);
  var pageRow = ([to, name, fact, gap, marks2]) => `<li><a class="row" href="${to === "#" ? "#" : `${to}${location.hash}`}"><span class="grow"><span class="nm">${name}</span><span class="t-note${gap ? "" : " mute"}">${fact}</span></span>${marks2 ? stones(marks2, { k: 0.86 }) : ""}</a></li>`;
  var gives = (c) => {
    const [plan, pace] = ends(c);
    const d = (on, brief2) => on > GOLIVE.due ? lateOn(date(on, brief2)) : `<b class="b nb" style="color:var(--ink)">${date(on, brief2)}</b>`;
    return c.same ? FIXED() : phone() ? `${d(plan, true)} ${short()[0]}` : !env.wide ? `${d(pace)} ${short()[1]}` : L(`${d(plan)} if the rest goes to plan, ${d(pace)} at the pace so far`, `${d(plan)} إذا سار باقي العمل وفق الخطة، و${d(pace)} بالوتيرة الحالية`);
  };
  var trying = (s2) => {
    const c = SCENARIOS.find((x) => x.id === s2.pick);
    if (s2.pick === "asis") return phone() ? "" : '<div class="trying"></div>';
    return `<p class="trying t-note">${heard(L("With this change: ", "مع هذا التغيير: "))}<b class="b">${typed(c.name)}</b>${heard(": ")}<span class="mute">${gives(c)}</span></p>`;
  };
  function render(s2) {
    if (s2.first) return firstDay(s2);
    const wide2 = env.wide;
    const low = phone() || !wide2;
    const pick = SCENARIOS.find((c) => c.id === s2.pick);
    const note2 = NOTES[s2.pick]?.();
    const make = form();
    const inRow = make === rows;
    const at2 = { ...AT, tried: s2.pick !== "asis" };
    const hint = `<p class="t-note mute bal" style="margin:${phone() ? 4 : 0}px 0 ${phone() ? 8 : 16}px">${L("Choose one to see the line bend. Nothing in the plan changes.", "اختيار أحدها يحرّك الخط، ولا يتغيّر شيء في الخطة.")}</p>`;
    const ways = `${asList("slip", { sm: true })}${act(L("How this is worked out", "طريقة الحساب"), "sums", { open: !!s2.sums, opens: "sums", sm: true })}`;
    const tryIt = go(L("Try a change", "تجربة تغيير"), "try", { wide: phone() });
    return `<section class="wrap"><div class="in">${phone() ? "" : `<header class="mast"><span class="t-body b">${L("Plan", "الخطة")}</span></header>`}
    <div${phone() ? ' style="margin-top:8px"' : ""}>${lead(say("plan", "pace", at2))}<div class="basis"><p class="t-body">${basis(under("plan", "pace", at2))}</p>${low ? "" : `<span class="acts">${ways}</span>`}</div></div>
    ${trying(s2)}<div data-draw="slip"></div>${phone() ? `<div style="margin-top:18px">${tryIt}</div>` : ""}${low ? `<div class="acts" style="margin-top:${phone() ? 6 : 14}px${phone() ? ";justify-content:center" : ""}">${ways}</div>` : ""}${s2.sums ? sums() : ""}${phone() ? '<div class="apart"><div data-draw="beside"></div></div>' : ""}</div></section>
  <section class="wrap" style="padding-top:${phone() ? 36 : 28}px"><div class="in"><header class="hd"><h2 class="t-title">${LABEL()}</h2>${phone() ? "" : tryIt}</header>${hint}
    ${inRow ? `<div class="pin"><div data-draw="ends"></div></div>` : ""}${make(s2)}
    ${inRow || !note2 ? "" : `<div class="acts" style="margin-top:14px;justify-content:space-between"><p class="t-note bal" style="flex:1 1 380px;max-width:640px">${note2}</p>${openIt()}</div>`}</div></section>
  ${behind(PAGES(), `${act(count(12, ["gap", "gaps"], ["فجوة واحدة", "فجوتان", "فجوات", "فجوة", "فجوة"]), "#")}${act(count(3, ["draft to confirm", "drafts to confirm"], ["مسودة للتأكيد", "مسودتان للتأكيد", "مسودات للتأكيد", "مسودة للتأكيد"]), "#")}`)}`;
  }
  var behind = (pages, ways) => `<section class="wrap band" style="margin-top:${env.wide ? 48 : 40}px"><div class="in">${head(L("What the plan rests on", "ما تقوم عليه الخطة"), ways)}
    <div class="idx" style="margin-top:${phone() ? 12 : 20}px">${pages.map(([h, list], i) => `<div${i && phone() ? ' style="margin-top:28px"' : ""}><h3 class="t-note mute m5">${h}</h3><ul class="rows">${list.map(pageRow).join("")}</ul></div>`).join("")}</div></div></section>`;
  function firstDay() {
    return `<section class="wrap"><div class="in">${phone() ? "" : `<header class="mast"><span class="t-body b">${L("Plan", "الخطة")}</span></header>`}
    <div${phone() ? ' style="margin-top:8px"' : ""}>${lead(say("plan", "asked", { on: GOLIVE.due }))}<p class="t-body mute" style="margin-top:8px">${under("plan", "asked", { on: GOLIVE.due })}</p></div>
    <div data-draw="first" style="margin-top:${phone() ? 20 : 32}px"></div>
    <div class="acts" style="margin-top:${phone() ? 20 : 24}px;${phone() ? "justify-content:center" : ""}">${go(L("Check the contract’s facts", "مراجعة معلومات العقد"), "none", { wide: phone() })}${asList("first", { sm: phone() })}</div><p class="t-note mute" style="margin-top:${phone() ? 8 : 12}px;max-width:560px">${L("The dates become a plan once you confirm them. The pace is measured after four weeks of work.", "تصبح هذه المواعيد خطة بعد تأكيدها. ولا تُقاس الوتيرة قبل مضيّ أربعة أسابيع عمل.")}</p></div></section>
  ${behind(firstPages(), "")}`;
  }
  var KINDS = () => [
    [L("The work", "العمل"), [[L("Run two tasks side by side", "تنفيذ مهمتين معًا"), L("Such as the build during the design’s review", "مثل البناء أثناء مراجعة التصميم")], [L("A task takes longer or shorter", "مهمة تستغرق مدة أطول أو أقصر")], [L("A task starts later or earlier", "مهمة تبدأ لاحقًا أو مبكرًا")], [L("Move work after go-live", "نقل عمل إلى ما بعد التشغيل")], [L("Days off", "أيام عطلة"), L("The summer’s public holidays aren’t in the plan yet", "عطل الصيف الرسمية غير موجودة في الخطة بعد")], [L("A working day more or less", "يوم عمل زائد أو ناقص في الأسبوع")]]],
    [L("What it waits for", "ما ينتظره العمل"), [[L("A dependency arrives on a date", "اعتمادية تصل في موعد"), L("The hosting approval is needed by 15 March", "الموافقة على الاستضافة مطلوبة بحلول 15 مارس")], [L("A client duty arrives late", "التزام على العميل يتأخر")], [L("An assumption proves wrong", "افتراض يتبيّن خطؤه")]]],
    [L("Money", "المال"), [[L("An extra cost", "تكلفة إضافية")]]]
  ];
  var tryPanel = () => panel({ title: L("Try a change", "تجربة تغيير"), body: KINDS().map(([h, list]) => `<section class="grp"><h3 class="t-note mute">${h}</h3><ul class="rows">${list.map(([w, n]) => `<li><a class="row" href="#"><span class="grow"><span class="nm">${w}</span>${n ? `<span class="t-note mute" style="display:block">${n}</span>` : ""}</span>${caret()}</a></li>`).join("")}</ul></section>`).join(""), foot: `<p class="t-small mute">${L("Nothing in the plan changes until you apply it.", "لا يتغيّر شيء في الخطة قبل تطبيقه.")}</p>` });
  var sums = () => `<div id="sums" class="cols worked">${[
    [L("If the rest goes to plan", "إذا سار باقي العمل وفق الخطة"), "", L("Unfinished work starts today or when what it follows ends, and takes the time planned for it. That ends on {}.", "يبدأ العمل غير المنجز اليوم أو بعد انتهاء ما يسبقه، ويستغرق المدة المخططة له، فينتهي في {}.").replace("{}", lateOn(date(GOLIVE.plan)))],
    [L("At the pace so far", "بالوتيرة الحالية"), sum("142 × 50 ÷ 36.5", "194.5"), L("142 working days of work remain. 36.5 of the 50 planned by today are done. 195 working days from today end on {}.", "بقي 142 يوم عمل، وأُنجز 36.5 من 50 يومًا كانت مخططة حتى اليوم. أي 195 يوم عمل من اليوم، تنتهي في {}.").replace("{}", lateOn(date(GOLIVE.pace)))]
  ].map(([h, f2, w]) => `<div class="c6"><h3 class="t-body b">${h}</h3>${f2}<p class="t-note mute">${w}</p></div>`).join("")}</div>`;
  var scene = (id) => SCENARIOS.find((c) => c.id === id);
  var chosen = (s2) => scene(s2.pick).dates;
  var standing2 = (s2) => {
    const p = s2.p ?? 1;
    const t = s2.t ?? 1;
    const a = scene(t < 1 ? s2.last ?? "asis" : s2.pick);
    const b = scene(s2.pick);
    const quiet = s2.pick === "asis" && t === 1;
    return { miles: MILESTONES, all: SCENARIOS.map((c) => num(c.dates)), from: num(a.dates), to: num(b.dates), t, dates: p < 1 ? blend(a.dates, b.dates, p) : num(b.dates), was: quiet ? null : num(BASE.dates), beside: { ...BESIDE, from: day(a.beside), to: day(b.beside), lands: day(a.beside) + (day(b.beside) - day(a.beside)) * p, was: quiet ? null : day(BASE.beside) } };
  };
  var spoken2 = (s2) => {
    const [plan, pace] = ends(scene(s2.pick));
    const met = plan === GOLIVE.due;
    return `${scene(s2.pick).id === "asis" ? nameOf(scene("asis")) : scene(s2.pick).name}. ${L(`Go-live: ${met ? `${date(plan)} in the contract and if the rest goes to plan` : `${date(plan)} if the rest goes to plan`}, ${date(pace)} at the pace so far.`, `التشغيل: ${met ? `${date(plan)} في العقد وإن سار الباقي حسب الخطة` : `${date(plan)} إن سار الباقي حسب الخطة`}، و${date(pace)} بالوتيرة الحالية.`)} ${NOTES[s2.pick]?.() ?? ""}`;
  };
  var CONTRACT = [...MILESTONES.map((m) => ({ ...m, done: false })), { key: BESIDE.key, name: BESIDE.name, due: "2027-05-15", from: BESIDE.from }].sort((a, b) => a.due.localeCompare(b.due));
  var page = {
    title: ["Plan", "الخطة"],
    state: (o) => ({ pick: SCENARIOS.some((c) => c.id === o.state) ? o.state : "asis", sums: o.state === "sums", first: o.state === "new", want: o.state }),
    frame: (s2) => s2.first ? { space: "plan", count: 1, early: true, drafts: 0, today: FIRST.today } : { space: "plan", count: 4 },
    render,
    draw: {
      beside: (w, s2) => besideRow(w, standing2(s2)),
      slip: (w, s2) => slip(w, { ...standing2(s2), start: START, today: TODAY }),
      first: (w) => slip(w, { miles: CONTRACT, dates: null, start: START, today: FIRST.today }),
      ends: (w, s2) => {
        const { dates, from, to, was, t, all } = standing2(s2);
        return landings(w, { due: GOLIVE.due, dates: dates.at(-1), from: from.at(-1), to: to.at(-1), was: was?.at(-1), t, all: all.map((D) => D.at(-1)) });
      }
    },
    lists: {
      slip: (s2) => ({
        title: L("Every contract date", "مواعيد العقد كلها"),
        note: s2.pick === "asis" ? L("Where each one lands at the pace so far.", "موعد وصول كل منها بالوتيرة الحالية.") : L("Where each one lands at the pace so far, with the change chosen.", "موعد وصول كل منها بالوتيرة الحالية، مع التغيير المختار."),
        groups: [["", MILESTONES.filter((m) => !m.done).map((m, i) => {
          const [a, b] = num(chosen(s2))[i];
          return { name: typed(m.name), plain: m.name, note: `${L(`Due ${dueOf(m)}`, `الموعد ${dueOf(m)}`)}<br>${L(`${shortDate(iso(a))} if the rest goes to plan`, `${shortDate(iso(a))} إن سار الباقي حسب الخطة`)}`, end: `${shortDate(iso(b))}<span class="latew">${lateOf(m, b)}</span>` };
        })], [L("Has room before go-live", "يسبق التشغيل بمدة كافية"), [(() => {
          const d = scene(s2.pick).beside;
          return { name: typed(BESIDE.name), plain: BESIDE.name, note: `${L(`Due ${date(BESIDE.due, true)} in the Schedule, 15 May in the contract`, `الموعد ${date(BESIDE.due, true)} في الجدول الزمني، و15 مايو في العقد`)}<br>${L(`${before(between(d, ends(scene(s2.pick))[0]))}, if the rest goes to plan`, `${before(between(d, ends(scene(s2.pick))[0]))} إن سار الباقي حسب الخطة`)}<br>${L("No date at the pace so far is worked out for it", "لا يُحسب له موعد بالوتيرة الحالية")}`, end: `${shortDate(d)}<span class="latew">${lateWords(between(BESIDE.due, d))}</span><span>${L("if the rest goes to plan", "إن سار الباقي حسب الخطة")}</span>` };
        })()]], [L("Met", "تحقّقت"), MILESTONES.filter((m) => m.done).map((m) => ({ name: typed(m.name), plain: m.name, state: "done", end: shortDate(m.due) }))]]
      }),
      first: () => ({ title: L("Every contract date", "مواعيد العقد كلها"), note: L("As the contract gives them. None is confirmed yet.", "كما وردت في العقد، ولم يُؤكَّد أي منها بعد."), groups: [["", CONTRACT.map((m) => ({ name: typed(m.name), plain: m.name, end: dueOf(m) }))]] })
    },
    opens: (s2) => s2.want === "list" ? () => listPanel(page.lists.slip(s2)) : s2.want === "try" ? tryPanel : null,
    on: {
      pick: (id, a) => {
        if (id === a.state.pick) return;
        a.state.last = a.state.pick;
        a.state.pick = id;
        a.state.p = 0;
        a.state.t = 0;
        a.render();
        a.tell(spoken2(a.state));
        const run2 = a.state.run = (a.state.run ?? 0) + 1;
        a.move(480, (p, t) => {
          if (run2 !== a.state.run) return;
          a.state.p = p;
          a.state.t = t;
          a.drawAll(["slip", "ends", "beside"]);
        });
      },
      sums: (_, a) => {
        a.state.sums = !a.state.sums;
        a.render();
      },
      try: (_, a, b) => a.open(tryPanel, b),
      none: () => {
      }
    }
  };
  var plan_default = page;

  // kit/shell.mjs
  var SPACES = [["today", "SunHorizon", "Today", "اليوم"], ["plan", "MapTrifold", "Plan", "الخطة"], ["run", "Kanban", "Run", "التنفيذ"], ["report", "PresentationChart", "Report", "التقارير"]];
  var PAGES2 = {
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
  function side({ space, sub, count: count2, early, met, golive, today, drafts }) {
    const nav = SPACES.map(([k, ic, en, ar2]) => {
      const here = k === space;
      const on = here && !sub;
      const subs = here && PAGES2[k] ? PAGES2[k].map(([id, e, a, gap]) => `<a href="${href(id)}" class="sub${gap ? " gap" : ""}${id === sub ? " on" : ""}"${attrs({ "aria-current": id === sub ? "page" : null })}>${L(e, a)}</a>`).join("") : "";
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
    const api = { state, render: render2, drawAll, move, open, close, land, tell };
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
      const src = t.closest("[data-src]");
      if (src) {
        closeMenus();
        pressed = src;
        document.body.insertAdjacentHTML("beforeend", clauseCard(src.dataset.src));
        const c = document.querySelector(".clip");
        place(c, src);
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
        render2();
      } else page2.hold?.(state);
    });
    for (const [type2, fn] of Object.entries(page2.listen ?? {})) document.addEventListener(type2, (e) => fn(e, api));
    render2();
    Promise.all(["Inter", '"IBM Plex Sans Arabic"'].flatMap((f2) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f2}`, "aع")))).then(render2);
    if (page2.opens) {
      const m = page2.opens(state);
      if (m) {
        state.panel = m;
        render2();
      }
    }
  }

  // <stdin>
  run(plan_default);
})();
