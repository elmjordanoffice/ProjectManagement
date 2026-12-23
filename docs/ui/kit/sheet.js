/* Built by docs/ui/kit/build.mjs; change the modules, not this file. */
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
  var month = (m, short2 = true) => (env.lang === "ar" ? MONTHS.ar : short2 ? MONTHS.short : MONTHS.en)[m];
  var date = (s2, short2 = false) => {
    const [y, m, d] = s2.split("-").map(Number);
    return `${d} ${month(m - 1, short2)}${y === 2027 ? "" : ` ${y}`}`;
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
    const [one, two, few2, many2, other2 = many2] = ar2;
    return n === 1 ? one : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few2 : r >= 11 ? many2 : other2}`;
  };
  var days = (n) => count(n, ["day", "days"], ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"]);
  var daysOf = (n) => count(n, ["day", "days"], ["يومًا واحدًا", "يومين", "أيام", "يومًا", "يوم"]);
  var byDays = (n) => n === 1 ? "بيوم واحد" : n === 2 ? "بيومين" : `بـ${daysOf(n)}`;
  var lateWords = (n, other2) => {
    if (other2 !== void 0 && other2 !== n) return n <= 0 ? L("meets both dates", "ضمن الموعدين كليهما") : other2 <= 0 ? L(`up to ${days(n)} late`, `متأخر حتى ${daysOf(n)}`) : L(`${other2} or ${days(n)} late`, `متأخر ${other2 <= 2 ? daysOf(other2) : other2} أو ${daysOf(n)}`);
    return n === 0 ? L("on its date", "في موعده") : n < 0 ? L(`${days(-n)} early`, `قبل موعده ${byDays(-n)}`) : L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
  };
  var before = (n) => {
    const w = Math.floor(n / 7);
    return w >= 2 ? L(`${w} weeks before go-live`, `قبل التشغيل ${w === 2 ? "بأسبوعين" : `بـ${w} ${w % 100 >= 3 && w % 100 <= 10 ? "أسابيع" : "أسبوعًا"}`}`) : L(`${days(n)} before go-live`, `قبل التشغيل ${byDays(n)}`);
  };
  var workingDays = (n) => count(n, ["working day", "working days"], ["يوم عمل واحد", "يوما عمل", "أيام عمل", "يوم عمل", "يوم عمل"]);
  var late = (n) => env.lang === "ar" ? `متأخرة ${daysOf(n)}` : `${days(n)} late`;
  var lateOn = (words3) => `<b class="b latew nb">${words3}</b>`;
  var million = (n) => env.lang === "ar" ? `${n.toFixed(2)} مليون ريال` : `SAR ${n.toFixed(2)}M`;
  var clause = (n) => L(`Clause ${n}`, `البند ${n}`);
  var annex = (n) => L(`Annex B, ${n}`, `الملحق B، البند ${n}`);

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
  var isMilestone = (name) => MILESTONES.some((m) => m.name === name) || name === BESIDE.name;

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
  var space = { x1: 4, x2: 8, x3: 12, x4: 16, x5: 20, x6: 24, x8: 32, x10: 40, x12: 48, x14: 56, x16: 64, x20: 80 };
  var bandPad = { desktop: 56, tablet: 48, phone: 36 };
  var type = {
    lead: { weight: 600, grow: 1.3, en: { desktop: [60, 64, -0.042], tablet: [48, 52, -0.04], phone: [34, 38, -0.036] }, ar: { desktop: [68, 96, 0], tablet: [52, 74, 0], phone: [36, 52, 0] } },
    title: { weight: 600, grow: 1.6, en: { desktop: [28, 34, -0.022], tablet: [26, 32, -0.022], phone: [24, 30, -0.02] }, ar: { desktop: [28, 42, 0], tablet: [26, 40, 0], phone: [24, 36, 0] } },
    name: { weight: 600, en: { desktop: [20, 27, -0.013], tablet: [19, 26, -0.012], phone: [18, 24, -0.011] }, ar: { desktop: [20, 32, 0], tablet: [19, 31, 0], phone: [18, 29, 0] } },
    body: { weight: 400, en: { desktop: [16, 24, -5e-3], tablet: [16, 24, -5e-3], phone: [16, 23, -5e-3] }, ar: { desktop: [16, 28, 0], tablet: [16, 28, 0], phone: [16, 27, 0] } },
    note: { weight: 400, en: { desktop: [14, 20, 0], tablet: [14, 20, 0], phone: [14, 20, 0] }, ar: { desktop: [14, 23, 0], tablet: [14, 23, 0], phone: [14, 23, 0] } },
    small: { weight: 500, en: { desktop: [13, 18, 0], tablet: [13, 18, 0], phone: [13, 18, 0] }, ar: { desktop: [13, 21, 0], tablet: [13, 21, 0], phone: [13, 21, 0] } }
  };
  var families = { en: "Inter", ar: "IBM Plex Sans Arabic" };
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
  var dot = (x, y, r, o = {}) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}/>`;
  var group = (inner, o = {}) => `<g${o.id ? ` data-id="${o.id}"` : ""}${o.cls ? ` class="${o.cls}"` : ""}${o.at ? ` transform="translate(${f(o.at[0])} ${f(o.at[1])})"` : ""}>${inner}</g>`;
  var label = (s2, y, html, { w = 160, a = "start", cls = "", id, lane, mid, silent, lands, tag } = {}) => {
    const left = a === "mid" ? s2 - w / 2 : a === "end" ? s2 - w : s2;
    const kind2 = [a !== "start" && `at-${a}`, mid && "midway", lands && "lands", cls].filter(Boolean).join(" ");
    return `<div class="lb${kind2 ? ` ${kind2}` : ""}"${id ? ` data-id="${id}"` : ""}${lane ? ` data-lane="${lane}"` : ""}${silent ? ' aria-hidden="true"' : ""}${tag ? ` ${tag}` : ""} style="inset-inline-start:${f(left)}px;top:${f(y)}px;width:${f(w)}px;text-align:${a === "mid" ? "center" : a}"><div class="gr">${html}</div></div>`;
  };
  var heard = (words3) => `<span class="sr">${words3}</span>`;
  var layer = (w, h, inner, cls, said2) => `<svg width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}"${[env.rtl && "turned", cls].some(Boolean) ? ` class="${[env.rtl && "turned", cls].filter(Boolean).join(" ")}"` : ""}${said2 ? ` role="img" aria-label="${said2.replace(/"/g, "&quot;")}"` : ' aria-hidden="true"'}>${inner}</svg>`;
  var wordsAt = (t = 1) => t >= 1 ? { arrived: true, show: 1 } : t < 0.21 ? { arrived: false, show: 1 - t / 0.21 } : { arrived: true, show: Math.max(0, (t - 0.69) / 0.31) };
  var frame = ({ w, h, svg, over = "", labels = [], alt, step: step4, down, show = 1 }) => `<div class="draw"${step4 ? ` data-step="${step4.toFixed(4)}"` : ""}${down ? " data-down" : ""} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ""}">${layer(w, h, svg, "", alt)}${labels.join("")}${over ? layer(w, h, over, "over", "") : ""}</div>`;
  var scale = (from, to, a, b) => {
    const per = (b - a) / (to - from);
    return { per, at: (d) => a + (d - from) * per };
  };
  var curve = (P2) => {
    const n = P2.length;
    if (n < 2) return "";
    const d = [];
    const m = [];
    for (let i = 0; i < n - 1; i++) d.push((P2[i + 1][1] - P2[i][1]) / (P2[i + 1][0] - P2[i][0] || 1e-6));
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (P2[i + 1][0] - P2[i - 1][0]) / ((2 * P2[i + 1][0] - P2[i][0] - P2[i - 1][0]) / d[i - 1] + (P2[i + 1][0] + P2[i][0] - 2 * P2[i - 1][0]) / d[i]);
    let s2 = `M${f(P2[0][0])},${f(P2[0][1])}`;
    for (let i = 0; i < n - 1; i++) {
      const h = (P2[i + 1][0] - P2[i][0]) / 3;
      s2 += `C${f(P2[i][0] + h)},${f(P2[i][1] + m[i] * h)} ${f(P2[i + 1][0] - h)},${f(P2[i + 1][1] - m[i + 1] * h)} ${f(P2[i + 1][0])},${f(P2[i + 1][1])}`;
    }
    return s2;
  };
  var curveDown = (P2) => curve(P2.map(([x, y]) => [y, x])).replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, a, b) => `${b},${a}`);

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
    const parts2 = states2.map((s2) => {
      const w2 = stoneWidth(s2) * k;
      const out = stoneAt(s2, x + w2 / 2, foot2, k);
      x += w2 + gap * k;
      return out;
    });
    const w = Math.ceil(Math.max(0, x - gap * k));
    return `<svg class="stones${env.rtl ? " turned" : ""}" width="${w}" height="${foot2}" viewBox="0 0 ${w} ${foot2}"${alt ? ` role="img" aria-label="${alt}"` : ' aria-hidden="true"'}>${parts2.join("")}</svg>`;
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
  var landing = (x, y, { tone: tone2 = "var(--ink)", r = 7, w = 1.9, tag = "" } = {}) => path(diamond(x, y, r), { fill: GROUND, tag: `data-mark ${tag}` }) + path(corners(x, y, r), { line: tone2, w, cap: "butt", join: "round" });
  var milestone = (state, x, y, r = 6, tag = "") => state === "forecast" ? landing(x, y, { r, tag }) : state === "late" ? landing(x, y, { r, tone: "var(--late)", tag }) : state === "was" ? path(dots(x, y, r), { line: "var(--planned)", w: 1.9, cap: "round", tag: `data-mark ${tag}` }) : path(diamond(x, y, r), state === "done" ? { fill: "var(--ink)", tag: `data-mark ${tag}` } : { fill: GROUND, line: "var(--ink)", w: 1.75, tag: `data-mark ${tag}` });
  var ticks = (from, n, x, y, { pitch = tick.pitch, kind: kind2 = "past", tone: tone2 = "var(--ink)", off = false } = {}) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const h = off && isOff(from + i) ? tick.off : kind2 === "past" ? tick.tall : tick.short;
      const at2 = (x + i * pitch + tick.width / 2).toFixed(2);
      d += `M${at2} ${y}V${y - h}`;
    }
    return path(d, { line: kind2 === "plan" ? "var(--planned)" : tone2, w: tick.width, tag: `data-ticks="${n}"${kind2 === "past" && tone2 === "var(--late)" ? " data-lost" : ""}` });
  };
  var bar = (a, b, y, { kind: kind2 = "past", tone: tone2 = "var(--ink)", h = marks.bar.height } = {}) => {
    const w = Math.max(b - a, 1.5);
    if (kind2 === "past") return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone2}" data-mark/>`;
    return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone2}" stroke-width="1.5"${kind2 === "forecast" ? ' stroke-dasharray="4 3"' : ""} data-mark/>`;
  };
  var face = (initials, side2 = "us", size = "medium") => `<span class="face f-${side2}" style="--s:${marks.face[size]}px" aria-hidden="true">${initials}</span>`;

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
  var choices = (name, items, chosen2, o = {}) => `<div class="choices" role="radiogroup" aria-label="${o.label}">${items.map(([id, html, cls = ""], i) => `<button class="choice ${cls}" role="radio" aria-checked="${chosen2 === id}" tabindex="${chosen2 === id || chosen2 === void 0 && i === 0 ? 0 : -1}" data-do="${name}:${id}" data-key="${name}:${id}">${html}<span class="tk">${icon("CheckBold", { size: 14 })}</span></button>`).join("")}</div>`;
  var answers = (name, items, chosen2, o = {}) => `<div class="answers${o.stack ? " stack" : ""}${o.four ? " four" : ""}" role="group" aria-label="${o.label}">${items.map(([id, w, what]) => `<button aria-pressed="${chosen2 === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}</span>${what ? `<small>${what}</small>` : ""}</button>`).join("")}</div>`;
  var caret = () => icon("CaretRightBold", { size: 14, flip: true, cls: "car" });
  var lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(" ")}</h1>`;
  var pageName = (name, end = "") => phone() ? `<p class="named t-note"><span class="m5">${name}</span>${end ? `<span class="mute">${end}</span>` : ""}</p>` : "";
  var head = (words3, way = "", o = {}) => `<header class="hd${o.tall ? " tall" : ""}${o.sub ? " sub" : ""}"><h2 class="${o.sub ? "t-name" : "t-title"}">${words3}</h2>${way ? `<span class="acts">${way}</span>` : ""}</header>`;
  var field = (labelText, input, o = {}) => `<label style="display:block"><span class="t-note b" style="display:block;margin-bottom:6px">${labelText}</span><span class="field${o.error ? " bad" : ""}">${input}${o.end ?? ""}</span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;
  var sum = (left, right, cls = "") => `<bdi class="sum num ${cls}" dir="ltr"><span class="nb">${left}</span> <span class="nb">= ${right}</span></bdi>`;
  var locked = (key2, open2, body, beside3 = "") => `<div class="lockline"><button class="lockrow" data-do="${key2}" data-key="${key2}" aria-expanded="${!!open2}"${open2 ? ` aria-controls="in-${key2}"` : ""}>${icon("LockSimple")}<span>${L("Private to you", "خاص بك")}</span>${icon("CaretDownBold", { size: 14, cls: open2 ? "up" : "" })}</button>${beside3}</div>${open2 ? `<div id="in-${key2}">${body}</div>` : ""}`;

  // kit/parts/panel.mjs
  var panel = ({ title, mark = "", body, foot: foot2 = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot2 ? `<footer>${foot2}</footer>` : ""}</section>`;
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
  function side({ space: space2, sub, count: count2, early, met, golive: golive2, today, drafts }) {
    const nav = SPACES.map(([k, ic, en, ar2]) => {
      const here = k === space2;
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
  var tab = ([k, ic, en, ar2], space2, count2) => `<a href="${href(k)}" class="${k === space2 ? "on" : ""}"${attrs({ "aria-current": k === space2 ? "page" : null })}>${icon(k === space2 ? `${ic}Fill` : ic, { size: 24 })}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar2), count2) : `<span>${L(en, ar2)}</span>`}</a>`;
  function rail({ space: space2, count: count2, drafts }) {
    const big = env.size === "desktop";
    return `<aside class="rail" aria-label="${L("Main navigation", "التنقل الرئيسي")}"><button class="sq" data-menu="projects" aria-haspopup="menu" aria-expanded="false" aria-label="QP, ${NAME}"><span class="face f-us" style="--s:40px;border-radius:12px" aria-hidden="true">QP</span></button>${big ? `<button class="sq" data-fold aria-label="${L("Expand sidebar", "توسيع الشريط الجانبي")}" title="${L("Expand sidebar", "توسيع الشريط الجانبي")} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon("SidebarSimple", { size: 22, flip: true })}</button>` : ""}<button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button>
    ${SPACES.map((x) => tab(x, space2, count2)).join("")}<a href="#">${icon("BookOpenText", { size: 24 })}<span>${L("Knowledge", "المعرفة")}</span></a>
    <div class="foot"><button class="depb" data-deputy aria-label="${deputySaid(drafts)}">${deputyStone(24)}${drafts ? '<i class="waits" aria-hidden="true"></i>' : ""}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face("LH", "you", "small")}</button></div></aside>`;
  }
  function phoneBars({ space: space2, count: count2, early, golive: golive2, band, back, drafts }) {
    const live = golive2 ?? (early ? L(`Go-live ${shortDate(GOLIVE.due)} in the contract`, `التشغيل ${shortDate(GOLIVE.due)} في العقد`) : L(`Go-live <span class="latew">${shortDate(GOLIVE.pace)} at the pace so far</span>`, `التشغيل <span class="latew">${shortDate(GOLIVE.pace)} بالوتيرة الحالية</span>`));
    const large = env.scale >= 1.6 || narrow();
    return `<header class="top"${band ? ' style="--bar-bg:var(--quiet)"' : ""}>${back ? `<${back[2] ? `button data-do="${back[2]}" data-key="${back[2]}"` : `a href="${href(back[0])}"`} class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon("CaretLeftBold", { flip: true })}</${back[2] ? "button" : "a"}>` : ""}<button class="p" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><b>${typed(NAME)}${icon("CaretDownBold", { size: 12 })}</b>${large || !live ? "" : `<small>${live}</small>`}</button><button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face("LH", "you", "small")}</button></header>${large && live ? `<p class="live t-small mute"${band ? ' style="background:var(--quiet)"' : ""}>${live}</p>` : ""}
  <div class="dock"><nav class="tabs" aria-label="${L("Main navigation", "التنقل الرئيسي")}">${SPACES.map((x) => tab(x, space2, count2)).join("")}</nav><button class="depb" data-deputy aria-label="${deputySaid(drafts)}">${deputyStone(28)}${drafts ? '<i class="waits" aria-hidden="true"></i>' : ""}</button></div>`;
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
  function shell(page6, body) {
    const p = { ...page6, drafts: page6.drafts ?? DRAFTS };
    const nav = env.size === "phone" ? phoneBars(p) : env.size === "tablet" || env.rail ? rail(p) : side(p);
    const [bars, dock] = env.size === "phone" ? nav.split('<div class="dock">') : [nav, ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock ? `<div class="dock">${dock}` : ""}${menus()}</div>`;
  }

  // kit/parts/question.mjs
  var RECORDED = () => L("Recorded today, with this answer as its source.", "سُجّلت الإجابة اليوم، وهي المصدر.");
  var question = ({ id, title, by, proof: proof2 = "", options: options2, plain: plain2, stack, chosen: chosen2, note: note2, still, doing = "", size = "t-name" }) => `<section class="q${chosen2 && !still ? " answered" : ""}" aria-labelledby="q-${id}"><div><${size === "t-title" ? "h2" : "h3"} class="${size}" id="q-${id}" style="display:inline">${title}</${size === "t-title" ? "h2" : "h3"}>${by ? ` ${src(by)}` : ""}</div>${proof2}
  ${options2 || plain2 ? `<div style="margin-top:14px">${options2 ? choices(id, options2, chosen2, { label: title }) : answers(id, plain2, chosen2, { label: title, stack })}</div>` : ""}
  ${note2 && (!chosen2 || still) ? `<p class="t-note mute" style="margin-top:12px">${note2}</p>` : ""}${still ? `<p class="t-note" style="margin-top:8px">${still}</p>` : ""}${doing}${chosen2 && !doing && !still ? `<p class="t-note mute" style="margin-top:8px">${RECORDED()}</p>` : ""}</section>`;
  var reportsQuestion = (brief2 = false) => ({
    id: "reports",
    title: L("How often is a report owed?", "كل كم يُرفع التقرير؟"),
    plain: [["weeks", L("Every two weeks", "كل أسبوعين"), !brief2 && L("to the client", "إلى العميل")], ["month", L("Every month", "كل شهر"), !brief2 && L("to the steering committee", "إلى اللجنة التوجيهية")], ["both", L("Both", "كلاهما"), !brief2 && L("one to each", "تقرير لكل جهة")]],
    note: L(`The contract asks for one every two weeks ${src("6.2")} and one every month ${src("B.3")}`, `ينص العقد على تقرير كل أسبوعين ${src("6.2")} وعلى تقرير كل شهر ${src("B.3")}`)
  });

  // kit/parts/matters.mjs
  var strip = (states2) => {
    const n = states2.length;
    return n ? `<span class="mcount"><span class="${env.size === "phone" ? "t-note" : "t-body"} m5">${needs(n)}</span>${stones(states2)}</span>` : "";
  };
  var leaf = ({ title, body, foot: foot2, id }, i, _, at2 = 0) => `<article class="leaf" data-card="${id}"${i === at2 ? "" : ' inert aria-hidden="true"'}><${i ? "h2" : "h1"} class="t-lead" tabindex="-1">${title.map((l) => `<span>${l}</span>`).join(" ")}</${i ? "h2" : "h1"}><div class="card"><div>${body}</div>${foot2 ? `<div class="foot">${foot2}</div>` : ""}</div></article>`;
  var needs = (n) => count(n, ["thing needs you", "things need you"], ["أمر واحد بحاجة إليك", "أمران بحاجة إليك", "أمور بحاجة إليك", "أمرًا بحاجة إليك", "أمر بحاجة إليك"]);
  var deck = (cards, states2, at2 = 0) => `<div class="mcount" style="padding-inline:20px;justify-content:space-between"><span class="t-note m5">${needs(cards.length)}</span>${cards.length > 1 ? `<span class="dots" role="group" aria-label="${L("Which one", "أيها")}">${states2.map((x, i) => `<button data-do="card:${i}" data-key="card:${i}"${i === at2 ? ' aria-current="true"' : ""} aria-label="${L(`${i + 1} of ${cards.length}`, `${i + 1} من ${cards.length}`)}: ${cards[i].title.join(" ").replace(/<[^>]+>/g, "")}"><span>${stones([x], { still: true })}</span></button>`).join("")}</span>` : ""}</div><div class="deck" data-deck role="group" aria-label="${L("What needs you", "ما يحتاج إليك")}" data-at="${at2}">${cards.map((c, i) => leaf(c, i, cards, at2)).join("")}</div>`;
  var quietRow = ([n, words3, to]) => `<li><a class="row" href="${to ? `${to}${location.hash}` : "#"}"><span class="t-name num" style="width:${env.size === "phone" ? 2.25 : 2.75}rem">${n}</span><span class="grow nm" style="font-weight:500">${words3}</span></a></li>`;

  // kit/parts/entries.mjs
  var entries = (groups, open2, name = "open") => groups.map(([h, items]) => `<section class="grp"><h2 class="t-note mute" style="margin:20px 0 8px">${h}${items.length > FOLD ? ` <span class="num">${items.length}</span>` : ""}</h2><ul class="entries">${items.map((e, i) => `<li${i >= FOLD ? " hidden" : ""}><button class="entry${e.id === open2 ? " on" : ""}" data-do="${name}:${e.id}" data-key="${name}:${e.id}"${attrs({ "aria-current": e.id === open2 ? "true" : null })}><span class="st">${stones([e.state], { alt: e.stateWords })}</span><span class="grow"><span class="two t-body m5" data-lines="${nameLines() + (env.wide ? 0 : 1)}"><bdi lang="en">${e.name}</bdi></span><span class="t-note mute" style="display:block">${e.note}</span></span></button></li>`).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("");
  var key = (items) => `<p class="t-small mute key">${items.map(([k, w]) => `<span>${stone(k)}${w}</span>`).join("")}</p>`;
  var beside = (list, entry2) => `<div class="beside"><div class="lst">${list}</div><article class="ent">${entry2}</article></div>`;
  var tries = (name, items, chosen2, plain2 = []) => `<ul class="tries">${items.map(([id, words3, note2]) => `<li><button class="try" aria-pressed="${chosen2 === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span class="mk"></span><span class="grow"><span class="nm" style="display:block">${words3}</span>${note2 ? `<span class="t-note mute" style="display:block">${note2}</span>` : ""}</span></button></li>`).join("")}${plain2.map(([words3, note2, action]) => `<li class="way0"><span class="nm" style="display:block">${words3}</span><span class="t-note mute" style="display:block">${note2}</span><span class="acts">${action}</span></li>`).join("")}</ul>`;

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
  function apartLines(words3, room, { whole: whole2 = false, ...o } = {}) {
    const m = /^(<b .*?<\/b>) (.+)$/s.exec(words3 ?? "");
    if (!m || widthOf(words3, o) <= room || whole2 && widthOf(m[2], o) > room) return [words3];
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
      n.data.split(" · ").forEach((part3, i) => {
        if (i) {
          const s2 = document.createElement("span");
          s2.className = "sep";
          s2.textContent = " · ";
          f2.append(s2);
        }
        if (part3) f2.append(part3);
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
  var few = (rows3, phone2) => {
    if (rows3.length <= most.rows) return [rows3, 0];
    const n = phone2 ? most.phoneRows : most.rows;
    const kept2 = [...rows3.filter((r) => r.drives), ...rows3.filter((r) => !r.drives)].slice(0, n);
    return [rows3.filter((r) => kept2.includes(r)), rows3.length - n];
  };
  var moreRows = (n, list) => `<button class="act sm" data-do="list:${list}" data-key="list:${list}:more" aria-label="${moreSaid(n)}${L(", show as a list", "، عرضها كقائمة")}">${moreSaid(n)}</button>`;
  var moreSaid = (n) => count(n, [L("more task", ""), L("more tasks", "")], ["مهمة أخرى", "مهمتان أخريان", "مهام أخرى", "مهمة أخرى", "مهمة أخرى"]);
  function moves(w, { rows: all, today, from, to, p = 1, list = "moves" }) {
    const k = env.scale;
    const names = w / k >= forms.moves[0];
    const [rows3, rest] = few(all, !names);
    const nameW = names ? Math.min(310 * k, w * 0.5) : 0;
    const lh = names ? 20 * k : 17 * k;
    const rowH = names ? Math.max(30, lh + 10) : lh + 18;
    const top = small() + 8;
    const more3 = rest ? Math.max(36, lh + 12) : 0;
    const X = scale(day(from), day(to), nameW + (names ? 16 : 2), w - 8);
    const base = top + rows3.length * rowH + more3 + 4;
    const labels = [];
    const t = X.at(day(today));
    let svg = axis(X, day(from), day(to), base, labels, { edge: w, lines: names ? top : void 0 });
    let over = "";
    const mid = (i) => top + i * rowH + (names ? rowH / 2 : lh + 6);
    rows3.forEach(([name, a, b, c, d], i) => {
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
    if (rest) labels.push(label(0, top + rows3.length * rowH + more3 / 2, moreRows(rest, list), { w: nameW || w, mid: true }));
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
  function chain(w, { late: all, then, wait: wait2, aside, today, early }) {
    const k = env.scale;
    const late2 = all.slice(0, most.late);
    const rest = all.length - late2.length;
    if (w / k < forms.chain[0]) return tall(w, { late: late2, rest, then, wait: wait2, aside, today, early });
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
    const waits2 = `<span class="nm" style="display:block;${nm()}">${wait2.words[0]}</span><span class="mute t-note" style="display:block">${wait2.words[1]}</span>`;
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
      svg += g("wait", waiting(wait2.n, end2, y2 - 27));
      labels.push(label(end2, wait2.n > most.stones ? y2 - 14 : y2 + 34, waits2, { w: 120 * k, lane: "wait" }));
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
    svg += g("wait", waiting(wait2.n, end, y - 27));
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
  function tall(w, { late: late2, rest, then, wait: wait2, aside, today, early }) {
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
    const beside3 = (room - words3) / most2 >= 3;
    const pitch = Math.min(6, (beside3 ? room - words3 : room) / most2);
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
      labels.push(label(beside3 ? at2 + n * pitch + 8 : at2, beside3 ? y + h + 15 - note() / 2 : y + h + 30, `<b class="b latew t-note nb">${r.lateWords}</b>`, { w: beside3 ? 120 * k : room }));
      y += h + 26 + (beside3 ? 0 : note() + 4) + gap;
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
    const num2 = wait2.n > most.stones;
    const rowOf2 = (w - 4) / wait2.n < 18 ? Math.ceil(wait2.n / 2) : wait2.n;
    const lines = num2 ? 0 : Math.ceil(wait2.n / rowOf2);
    svg += waiting(wait2.n, 2, y + 4, rowOf2, Math.min(20.6, (w - 4) / rowOf2));
    y += lines * 17 + 7;
    const last = `<b class="b">${wait2.words[0]}</b> <span class="mute">${wait2.words[1]}${aside ? L(`, and ${aside.long}`, `، و${aside.long}`) : ""}</span>`;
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

  // kit/draw/reach.mjs
  var TRACE = { line: "var(--planned)", w: 1.5, dash: "1.5 3" };
  var placeOf = (r, tried) => tried && r.tried ? r.tried : r.now;
  var standing2 = (r, tried) => {
    const [, lands] = placeOf(r, tried);
    const moved2 = day(lands) - day(r.to);
    return r.from === r.to ? `<span class="${moved2 > 0 ? "latew" : "mute"} nb">${lateWords(moved2, r.other ? day(lands) - day(r.other) : void 0)}</span>` : `<span class="mute nb">${moved2 > 0 ? L(`${days(moved2)} later`, `أبعد ${byDays(moved2)}`) : L("not moved", "لم يتغيّر")}</span>`;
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
    const [rows3, rest] = few(all, phone2);
    const labels = [];
    const lh = note();
    const nameW = phone2 ? 0 : Math.min(240 * k, w * 0.36);
    const { arrived, show } = wordsAt(t);
    const both2 = [false, true].map((on) => rows3.map((r) => sayings(r, phone2, on)));
    const says = both2[tried && arrived ? 1 : 0];
    const endW = Math.ceil(Math.max(...both2.flat(2).map((x) => widthOf(x, { weight: 600 })))) + 4;
    const top = small() + 10;
    const under3 = phone2 && (w - endW - 12) / k < 130;
    const side2 = under3 ? w : w - endW - 12;
    const X = scale(day(from), day(to), nameW + (phone2 ? 1 : 14), under3 ? w - 10 : w - endW - (phone2 ? 12 : 18));
    const most2 = (f2) => Math.max(...both2.map(f2));
    const nameLinesOf = (r) => Math.min(nameLines(), linesOf(r.name, (phone2 ? side2 : nameW) - 2, { weight: phone2 ? 500 : 400 }));
    const rowH = (r, i) => under3 ? nameLinesOf(r) * lh + 28 + most2((b) => linesOf(b[i].join(" "), w, { weight: 600 })) * lh + 18 : phone2 ? Math.max(nameLinesOf(r) * lh + 24, most2((b) => b[i].length) * lh) + 10 : Math.max(50, 2 * 19 * k + 6, nameLinesOf(r) * lh + 20);
    const tops = [];
    const more3 = rest ? 44 : 0;
    const foot2 = rows3.reduce((a, r, i) => {
      tops.push(a);
      return a + rowH(r, i);
    }, top);
    const base = foot2 + more3 - (phone2 && !more3 ? 8 : 0);
    const mid = (i) => phone2 ? tops[i] + nameLinesOf(rows3[i]) * lh + 14 : tops[i] + rowH(rows3[i], i) / 2;
    let over = "";
    const now = X.at(day(today));
    const svg = axis(X, day(from), day(to), base, labels, { lines: phone2 ? void 0 : top, edge: X.at(day(to)) + 6 });
    rows3.forEach((r, i) => {
      const y = mid(i);
      const x = (a) => X.at(a);
      const a1 = day(r.from);
      const b1 = day(r.to);
      const [a0, b0] = r.now.map(day);
      const [aE, bE] = placeOf(r, tried).map(day);
      const a2 = a0 + (aE - a0) * p;
      const b2 = b0 + (bE - b0) * p;
      const one = r.from === r.to;
      const moved2 = Math.round(b2 - b1);
      const left = b0 - b2 > 1;
      if (left) {
        const end = one ? x(b0) : x(b0 + 1);
        over += path(`M${one ? x(b2) + 7 : x(b2 + 1) + 2} ${y}H${end - (one ? 7 : 0)}`, { line: "var(--planned)", w: 1.25 }) + (one ? milestone("was", end, y, 6, `data-left="${i}"`) : vline(end, y - 5, y + 5, { line: "var(--planned)", w: 1.25 }));
      }
      const pair = r.other ? x(day(r.other)) : 0;
      const small22 = r.other ? Math.min(5, (pair - x(a1)) / 2 + 0.2) : 6;
      over += one ? (moved2 > 2 ? path(`M${(r.other ? pair : x(a1)) + small22 + 2} ${y}H${x(b2) - 9}`, TRACE) : "") + (r.other ? milestone(b2 > day(r.other) ? "was" : "open", pair, y, small22, "data-second") : "") + (moved2 ? milestone("was", x(a1), y, small22) : "") : path(`M${x(a1)} ${y}H${Math.min(x(b1 + 1), x(a2) - 3)}`, TRACE);
      over += `<g data-row="${i}">${one ? milestone(moved2 > 0 ? "late" : "forecast", x(b2), y, 7) : bar(x(a2), x(b2 + 1), y, { kind: "forecast", h: 11 })}</g>`;
      const said2 = says[i].map((l) => `<span style="display:block">${l}</span>`).join("");
      const name = `<bdi lang="en" class="t-note two">${r.name}</bdi>`;
      if (under3) labels.push(label(0, tops[i], name, { w }), label(0, y + 14, `<span class="t-note" style="display:block">${says[i].join(" ")}</span>`, { w, lands: true }));
      else if (phone2) labels.push(label(0, tops[i], name, { w: side2 }), label(w - endW, tops[i], `<span class="t-note" style="display:block">${said2}</span>`, { w: endW, lands: true }));
      else labels.push(label(0, y, name, { w: nameW, mid: true, tag: `data-row="${i}"` }), label(w - endW, y, `<span class="t-note" style="display:block;line-height:${19 * k}px">${said2}</span>`, { w: endW, mid: true, lands: true }));
    });
    if (rest) labels.push(label(0, foot2 + more3 / 2, moreRows(rest, list), { w: nameW || w, mid: true }));
    const line2 = phone2 ? todayTicks(now, top - 2, base, labels) : todayLine(now, top - 4, base - 4, labels);
    return frame({ w, h: base + small(), svg: svg + line2, over, labels, show, step: X.per });
  }
  function wait(w, { rows: rows3, due, dueWords, dueFrom, what, today, from, to, saves }) {
    const k = env.scale;
    const phone2 = w / k < forms.wait[0];
    const s2 = small();
    const n = note();
    const labels = [];
    const X = scale(day(from), day(to), 1, w - 4);
    const at2 = (d) => X.at(day(d));
    const px2 = at2(iso(day(due) + 1));
    const now = at2(today);
    const answered = at2((rows3[0].idle ?? rows3[0].wait)[0]);
    const dueW = Math.min(Math.max(widthOf(dueWords, { weight: 600 }), widthOf(dueFrom, { size: 13 })) + 12, w - now - 10);
    const dueLines = linesOf(dueWords, dueW, { weight: 600 }) + linesOf(dueFrom, dueW, { size: 13 });
    const drop = Math.min(px2, w - dueW / 2) - dueW / 2 < now + widthOf(L("Today", "اليوم"), { size: 13, weight: 600 }) + 10 ? n + 4 : 0;
    const post2 = drop + dueLines * n + 11;
    const top = post2 + 21;
    const dueAt = Math.max(now + 10 + dueW / 2, Math.min(px2, w - dueW / 2));
    labels.push(label(dueAt, drop, `<span${k >= 1.25 ? ' style="text-align:start"' : ""}><span class="t-note b" style="display:block">${dueWords}</span><span class="t-small mute" style="display:block;line-height:${n}px">${dueFrom}</span></span>`, { w: dueW, a: "mid" }));
    let over = "";
    let y = top;
    const lands = [];
    rows3.forEach((r, i) => {
      const land = at2(iso(day(r.lands) + 1));
      const late2 = day(r.lands) - day(due);
      const headH = linesOf(r.words, w - 8 - answered, { weight: 600 }) * n * (phone2 && r.chip ? 2 : 1);
      const half0 = saves && i ? widthOf(saves, { size: 13, weight: 600 }) / 2 : 0;
      const meets = half0 && phone2 && r.chip && answered + widthOf(r.chip.replace(/<[^>]+>/g, ""), { size: 13 }) > Math.min((lands[0][0] + land) / 2, w - half0) - half0 - 8;
      const bar0 = y + headH + 15 + (meets ? s2 * 0.8 : 0);
      const under3 = bar0 + 11;
      labels.push(label(answered, y, `<span class="t-note" style="display:flex;flex-wrap:wrap;gap:0 12px;align-items:center"><b class="b">${r.words}</b> ${r.chip ?? ""}</span>`, { w: phone2 ? (i && k < 1.6 ? land - 30 * k : w) - answered : land - answered - 28 }));
      const starts2 = at2(r.work[0]);
      const texts = [];
      if (r.idle) {
        over += path(`M${at2(r.idle[0])} ${bar0}H${starts2 - 5}`, { line: "var(--planned)", w: 1.5, dash: "1.5 4", cap: "round" });
        texts.push([at2(r.idle[0]), starts2 - at2(r.idle[0]) - 8, r.idle[2], "start"]);
      }
      if (r.wait) {
        over += waited(at2(r.wait[0]), at2(r.wait[1]) - 3, bar0);
        texts.push([(at2(r.wait[0]) + at2(r.wait[1])) / 2, at2(r.wait[1]) - at2(r.wait[0]) - 8, r.wait[2], "mid"]);
      }
      const answer2 = at2((r.idle ?? r.wait)[0]);
      over += vline(answer2, bar0 - 11, bar0 + 11, { line: "var(--ink)", w: 2, cap: "round" });
      over += bar(starts2, px2, bar0, { kind: "forecast", h: 12 }) + bar(px2 + 1, land, bar0, { kind: "forecast", tone: "var(--late)", h: 12 }) + milestone("late", land, bar0, 7, `data-days="${late2}" data-of="due"`);
      const work2 = [(starts2 + land) / 2, widthOf(r.work[2], { size: 13 }) + 8, r.work[2], "mid"];
      texts.push(work2);
      const landW = Math.max(widthOf(date(r.lands), { weight: 600 }), widthOf(L(`${days(late2)} late`, `متأخرة ${daysOf(late2)}`))) + 8;
      const lx = Math.min(land, w - landW / 2);
      const meet = lx - landW / 2 < work2[0] + work2[1] / 2 + 10;
      const ly = under3 + (meet ? s2 : 0);
      texts.forEach(([x, tw, words3, a]) => labels.push(label(x, under3, `<span class="t-small mute bal" style="display:block">${words3}</span>`, { w: tw, a })));
      labels.push(label(lx, ly, `<span class="t-note" style="display:block">${heard(`${what}${L(", ", "، ")}`)}<b class="b nb">${date(r.lands)}</b><span class="latew nb" style="display:block">${L(`${days(late2)} late`, `متأخرة ${daysOf(late2)}`)}</span></span>`, { w: landW, a: "mid" }));
      lands.push([land, bar0]);
      const below = Math.max(ly - under3 + 2 * n, ...texts.map(([, tw, words3]) => linesOf(words3, tw, { size: 13 }) * s2));
      y = under3 + below + (phone2 ? 20 : 18);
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
    const clear = answered + Math.min(widthOf(rows3[0].words, { weight: 600 }), w) < px2 - 6;
    over = rows3.map((_, i) => vline(px2, i || !clear ? lands[i][1] - 16 : post2 + 6, lands[i][1] + 10, { line: "var(--ink)", w: 2, cap: "round" })).join("") + (clear ? "" : vline(px2, post2 + 6, top - 3, { line: "var(--ink)", w: 2, cap: "round" })) + milestone("open", px2, post2, 5.5, 'data-post="due"') + over;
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
  function apart(w, { rows: rows3 }) {
    const k = env.scale;
    const s2 = small();
    const n = note();
    const labels = [];
    let over = "";
    const first = Math.min(...rows3.map((r) => day(r.from)));
    const last = Math.max(...rows3.flatMap((r) => r.lands.map(([d]) => day(d))));
    const pitch = Math.min(24, (w - 16) / (last - first));
    const at2 = (d) => 7 + (day(d) - first) * pitch;
    let y = 0;
    const lateBy = (d) => `<span class="latew nb">${lateWords(d)}</span>`;
    const plain2 = (h) => h.replace(/<[^>]+>/g, "");
    rows3.forEach((r, i) => {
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
        const under3 = [`${own(d1)} ${lateBy(n1)}`, w1];
        const underW = Math.min(x1 + 7, Math.max(widthOf(under3[0], { weight: 600 }), widthOf(w1, { size: 13 })) + 8);
        labels.push(label(x0 - 7, y, `<span class="t-note" style="display:block">${what}<b class="b nb">${date(r.from)}</b><span class="t-small mute" style="display:block">${r.words}</span></span>`, { w: fromW }), label(at2(two[0]) + 7, y, `<span class="t-note" style="display:block">${far[0]}<span class="t-small mute" style="display:block">${far[1]}</span></span>`, { w: Math.min(farW, at2(two[0]) + 7), a: "end" }), label(x1 + 7, lower, `<span class="t-note" style="display:block">${under3[0]}<span class="t-small mute" style="display:block">${w1}</span></span>`, { w: underW, a: "end" }));
        y = lower + linesOf(under3[0], underW, { weight: 600 }) * n + linesOf(w1, underW, { size: 13 }) * s2;
      } else {
        const end = i === rows3.length - 1;
        labels.push(label(x0 - 7, y, `<span class="t-note nb">${what}<b class="b">${date(r.from)}</b> ${r.words}</span>`, { w: Math.min(260 * k, w - x0 + 7) }), label(x0 - 7, lower, `<span class="t-note b">${lateBy(n1)}</span>`, { w: 120 * k }));
        if (end) labels.push(label(x1 + 7, lower, `<span class="t-note" style="display:block">${own(d1)}</span>`, { w: 100 * k, a: "end" }), label(x1 + 7, lower + n, `<span class="t-small mute nb" style="display:block">${w1}</span>`, { w: 170 * k, a: "end" }));
        y = lower + n + (end ? s2 : 18);
      }
    });
    return frame({ w, h: y, svg: "", over, labels, step: pitch });
  }

  // kit/draw/slip.mjs
  var W = marks.line;
  var PACE = (late2) => ({ line: late2 > 0 ? "var(--late)" : "var(--ink)", w: W.pace, cap: "butt", join: "round", dash: "10 5" });
  var PLAN = { line: "var(--ink)", w: W.plan, cap: "round", dash: "0.1 6" };
  var OLD = { line: "var(--planned)", w: 1.5, cap: "round" };
  var STRAND = { line: "var(--control)", w: 1, op: 0.55 };
  var LEADER = { line: "var(--control)", w: 1, cap: "round" };
  var blend = (A, B, p) => A.map((r, i) => r.map((d, k) => day(d) + (day(B[i][k]) - day(d)) * p));
  var paced = (x, y, late2, r, tag) => landing(x, y, { r, tone: late2 > 0 ? "var(--late)" : "var(--ink)", tag });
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
  var brief = (words3) => words3.replace("إذا سار باقي العمل وفق الخطة", "إن سار الباقي حسب الخطة").replace("، وإن", " وإن");
  var TOO_EARLY = () => L("Too early to forecast", "من المبكر توقّع الموعد");
  var byDay = (due, [plan, pace]) => {
    const m = /* @__PURE__ */ new Map([[due, ["due"]]]);
    for (const [d, key2] of [[plan, "plan"], [pace, "pace"]]) if (has(d)) m.set(Math.round(d), [...m.get(Math.round(d)) ?? [], key2]);
    return [...m].sort((a, b) => a[0] - b[0]).map(([d, bases]) => ({ d, key: bases.join(" "), words: BASIS[bases.join(" ")]() }));
  };
  var tone = (d, due) => Math.round(d) > day(due) ? " latew" : "";
  var spokenAll = (due, [plan, pace] = []) => L(`Go-live: ${date(due)} in the contract${has(plan) ? `, ${date(isoOf(plan))} if the rest goes to plan` : ""}${has(pace) ? `, ${date(isoOf(pace))} at the pace so far.` : ". Too early to forecast."}`, `التشغيل: ${date(due)} في العقد${has(plan) ? `، و${date(isoOf(plan))} إذا سار باقي العمل وفق الخطة` : ""}${has(pace) ? `، و${date(isoOf(pace))} بالوتيرة الحالية.` : ". من المبكر توقّع الموعد."}`);
  var and = () => L(", ", "، ");
  var spoken = (open2, T) => open2.length <= most.flags ? open2.map(() => true) : open2.map((m, i) => day(m.due) < T || i === open2.findIndex((x) => day(x.due) >= T) || i === open2.length - 1);
  var parts = (dates, dues, T, from, at2) => {
    const pts = (i) => dates.map((r, j) => at2(r[i], r[i] - day(dues[j])));
    if (!has(dates[0][1])) return [[from, ...pts(0)], null];
    return day(dues[0]) < T ? [[from, ...pts(0)], [pts(0)[0], ...pts(1)]] : [[from, ...pts(0)], [from, ...pts(1)]];
  };
  var reachOf = (open2, sets) => {
    const rows3 = sets.filter(Boolean).flatMap((D) => D.flatMap((r, i) => r.filter(has).map((d) => [d, d - day(open2[i].due)])));
    return { last: Math.max(day(open2.at(-1).due), ...rows3.map(([d]) => d)), late: Math.max(0, ...rows3.map(([, n]) => n)), early: Math.max(0, ...rows3.map(([, n]) => -n)) };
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
  function slip(w, { miles, dates, was, from = dates, to = dates, t = 1, beside: beside3, start, today, all = [dates, from, to, was] }) {
    const k = env.scale;
    const open2 = miles.filter((m) => !m.done);
    const far = reachOf(open2, all);
    if (w / k < forms.slip[0]) return upright(w, { miles, dates, was, from, to, t, today, far });
    const wide2 = w / k >= forms.slip[1];
    const dues = open2.map((m) => m.due);
    const T = day(today);
    const live = open2.length - 1;
    const due = day(dues[live]);
    const said2 = spoken(open2, T);
    const flags = open2.map((m, i) => i).filter((i) => i < live && said2[i]);
    const { arrived, show } = wordsAt(t);
    const told2 = arrived ? to : from;
    const s2 = small();
    const step4 = 25 * k;
    const per = wide2 ? 2.05 : 1.75;
    const flagsEnd = 10 * k + (flags.length - 1) * step4 + note() / 2;
    const top = 22 * k + (flags.length + 1) * step4 + (far.early ? far.early * per + 2 * s2 : 0);
    const Y = (n) => top + n * per;
    const [nameSize, nameLh] = type.name[env.lang][env.size];
    const lineH = nameLh * k;
    const inline = (e) => widthOf(date(isoOf(e.d)), { size: nameSize, weight: 600 }) + widthOf(` ${e.words}`, { weight: 400 }) + 10;
    const crowded = far.late * per < 3 * lineH;
    const needs2 = Math.max(...(crowded ? all.filter(Boolean).flatMap((D) => byDay(due, D[live])) : [{ d: due, words: BASIS.due() }]).map((e) => Math.min(inline(e), w * 0.46))) + (crowded ? 44 * k : 18);
    const right = (wide2 ? 160 : 122) * k;
    const span = far.last + 2 - day(start);
    const fits0 = (room, d) => 3 + (w - room - 3) * span / (d - day(start));
    const x1 = Math.min(w - right, fits0(needs2, due), ...flags.map((i) => fits0(18 + (env.rtl ? 5 : 1) + widthOf(dueOf(open2[i], false), { weight: 600 }) + widthOf(` ${open2[i].name}`, {}), day(open2[i].due))));
    const X = scale(day(start), far.last + 2, 3, x1);
    const labels = [];
    const at2 = (d, n) => [X.at(d), Y(n)];
    const now = at2(T, Math.max(0, between(dues[0], today)));
    const c = X.at(due);
    const endsOf = (D) => {
      const list = byDay(due, D ? D[live] : []).map((e) => {
        const x = X.at(e.d);
        const block = inline(e) > w - x - 15;
        const under3 = block ? linesOf(e.words, w - x - 15, { weight: 400 }) : 0;
        const early = !D && e.key === "due" ? 1 : D && !has(D[live][1]) && e.key.includes("plan") ? 1 : 0;
        return { ...e, x, y: Y(e.d - due), block, early, down: lineH / 2 + (under3 + early) * note() };
      });
      const cy = spread(list.map((e) => e.y), list.slice(1).map((e, i) => list[i].down + lineH / 2 + 4), flagsEnd + lineH / 2 + 2);
      return list.map((e, i) => {
        const y = cy[i];
        const lx = Math.max(e.x + 15, ...list.filter((o) => o !== e && o.y + 8 > y - lineH / 2 + 4 && o.y - 8 < y + e.down - 4).map((o) => o.x + 16));
        return { ...e, cy: y, lx, box: [lx - 4, y - lineH / 2, Math.min(w, lx + (e.block ? w : inline(e))), y + e.down] };
      });
    };
    const ends2 = endsOf(told2);
    const lowest = Math.max(...[to, from, was, ...all].filter((D, i, a) => a.indexOf(D) === i).flatMap((D) => endsOf(D).map((e) => e.box[3])));
    const floor = Math.max(Y(far.late) + 11 + 2 * s2, lowest);
    const lane = floor + 10 + 1.5 * s2;
    const base = beside3 ? lane + 1.5 * s2 + 12 : floor + 12;
    let svg = axis(X, day(start), far.last + 2, base, labels);
    let over = "";
    svg += hline(X.at(Math.min(T, day(dues[0]))), c - 8, Y(0), { line: "var(--ink)", w: W.contract });
    flags.forEach((i, row) => {
      const m = open2[i];
      const x = X.at(day(m.due));
      const y = 10 * k + row * step4;
      svg += vline(x, y - 6, Y(0) - 7, { line: "var(--planned)", w: 1 });
      labels.push(label(x + 8, y - note() / 2, `<span class="t-note nb"><b class="b" style="margin-inline-end:${env.rtl ? 5 : 1}px">${dueOf(m, false)}</b> <bdi class="mute" lang="en">${m.name}</bdi></span>`, { w: Math.min(420 * k, w - x - 8) }));
    });
    const name = (i) => heard(`${open2[i].name}${and()}`);
    const onDue = (d, i) => Math.abs(d - day(dues[i])) < 0.5;
    const second2 = (m) => m.open ? X.at(day(m.open)) : X.at(day(m.due));
    const paceEnd = dates && has(dates[live][1]) ? dates[live][1] - due : null;
    if (dates) {
      dates.forEach((r, i) => {
        const to2 = has(r[1]) ? r[1] : r[0];
        if ((i || day(dues[0]) >= T) && !onDue(to2, i)) svg += path(`M${(X.at(day(dues[i])) + second2(open2[i])) / 2} ${Y(0) + (to2 < day(dues[i]) ? -1 : 1) * (open2[i].open ? 3 : 7)}L${X.at(to2)} ${Y(to2 - day(dues[i]))}`, STRAND);
      });
      const [plan, pace] = parts(dates, dues, T, now, at2);
      if (pace) over += path(curve(pace), PACE(paceEnd));
      over += path(curve(plan), PLAN);
    }
    over += path(`M${X.at(day(start))} ${Y(0)}H${X.at(Math.min(T, day(dues[0])))}L${now[0]} ${now[1]}`, { line: "var(--ink)", w: W.past, cap: "round", join: "round" });
    over += miles.filter((m) => m.done).map((m) => milestone("done", X.at(day(m.due)), Y(0), 6)).join("") + open2.map((m, i) => {
      const r = m.open && second2(m) - X.at(day(m.due)) < 15 ? 5 : 6;
      return (m.open ? milestone("open", second2(m), Y(0), r, `data-second="${i}"`) : "") + milestone("open", X.at(day(m.due)), Y(0), r, `data-post="${i}"`);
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
    const trace = old && old.some((r, i) => Math.abs(r[1] - told2[i][1]) > 0.5) && old.map((r, i) => at2(r[1], r[1] - day(dues[i])));
    const onTrace = (x0, x12, y0, y1) => !!trace && [0, 0.25, 0.5, 0.75, 1].some((f2) => {
      const x = x0 + (x12 - x0) * f2;
      const j = trace.findIndex((q) => q[0] >= x);
      if (j < 1) return false;
      const [a, b] = [trace[j - 1], trace[j]];
      const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      return y > y0 - 5 && y < y1 + 5;
    });
    if (told2) told2.forEach((r, i) => {
      const d = has(r[1]) ? r[1] : r[0];
      const late2 = Math.round(d) - day(dues[i]);
      const x = X.at(d);
      const y = Y(late2);
      const rises = late2 < 0 || i > 0 && has(told2[i - 1][1]) && y < Y(told2[i - 1][1] - day(dues[i - 1])) - 4;
      const words3 = [date(isoOf(d), true), lateOf(open2[i], d)];
      const [h0, h1] = words3.map((v) => widthOf(v, { size: 13, weight: 600 }) / 2 + 4);
      const oneW = widthOf(words3.join(" "), { size: 13, weight: 600 }) + 8;
      const cls = late2 > 0 ? "latew" : "mute";
      const half = Math.max(h0, h1);
      const cx = Math.abs(x - tx) < half + 4 ? tx + (x < tx ? -1 : 1) * (half + 6) : x;
      const py = has(r[0]) && Math.abs(X.at(r[0]) - cx) < half + 10 ? Y(r[0] - day(dues[i])) : y;
      const ty = rises ? (py < y && py > y - 19 - 2 * s2 ? py : y) - 11 - 2 * s2 : (py > y && py < y + 19 + 2 * s2 ? py : y) + 11;
      if (i < live && said2[i]) {
        if (trace && Math.abs(old[i][1] - d) > 0.5 && onTrace(cx - half, cx + half, ty, ty + 2 * s2)) {
          taken.push([cx - oneW / 2, ty, cx + oneW / 2, ty + s2]);
          labels.push(label(cx, ty, `${name(i)}<span class="t-small nb"><b class="b">${words3[0]}</b> <span class="${cls}">${words3[1]}</span></span>`, { w: 220 * k, a: "mid", lands: true }));
        } else if (fits([[cx - h0, ty + 1, cx + h0, ty + s2 - 1], [cx - h1, ty + s2 + 1, cx + h1, ty + 2 * s2 - 1]])) labels.push(label(cx, ty, `${name(i)}<b class="b nb t-small" style="display:block">${words3[0]}</b>`, { w: 70 * k, a: "mid", lands: true }), label(cx, ty + s2, `<span class="t-small nb ${cls}" style="display:block">${words3[1]}</span>`, { w: 150 * k, a: "mid", lands: true }));
      }
      if (i < live && arrived && show === 1 && has(r[0]) && has(r[1])) labels.push(`<button type="button" class="peek" style="inset-inline-start:${(X.at(r[0]) - 22).toFixed(1)}px;top:${(Y(r[0] - day(dues[i])) - 22).toFixed(1)}px" aria-label="${open2[i].name}${and()}${date(isoOf(r[0]))} ${BASIS.plan()}"><span class="tip t-small" aria-hidden="true"><b class="b nb">${date(isoOf(r[0]))}</b> <span class="nb">${BASIS.plan()}</span></span></button>`);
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
    if (beside3) {
      const b0 = X.at(day(beside3.due));
      const x = X.at(beside3.lands);
      const end = arrived ? beside3.to : beside3.from;
      const lx = X.at(Math.max(end, beside3.was ?? 0)) + 15;
      const [gp] = told2[live];
      over += path(`M${b0 + 9} ${lane}H${x - 9}`, { line: "var(--late)", w: 1.75, dash: "5 4" }) + (beside3.was && Math.abs(beside3.was - beside3.to) > 0.5 ? milestone("was", X.at(beside3.was), lane, 5.5) : "") + milestone("open", b0, lane, 5.5, 'data-post="beside"') + landing(x, lane, { r: 6.5, tone: "var(--late)", tag: t < 1 ? "" : `data-days="${Math.round(beside3.lands - day(beside3.due))}" data-of="beside"` });
      labels.push(label(lx, lane, `<span class="t-small" style="display:block"><bdi class="b" lang="en" style="display:block">${beside3.name}</bdi>${besideSays(beside3, end, gp).map((l) => `<span style="display:block">${l}</span>`).join("")}</span>`, { w: w - lx, mid: true, lands: true }));
    }
    return frame({ w, h: base + s2, svg, over, labels, show, step: X.per, alt: spokenAll(dues[live], to?.[live]) });
  }
  var besideSays = (b, end, live, own) => {
    const said2 = [`<b class="b nb">${date(isoOf(end), true)}</b> <span class="${Math.round(end) > day(b.due) ? "latew" : "mute"} nb">${lateWords(Math.round(end) - day(b.due))}</span>`];
    const due = L(`due ${date(b.due, true)}`, `الموعد ${date(b.due, true)}`);
    const room = before(Math.round(live) - Math.round(end));
    return own ? [...said2, `<span class="mute">${due}</span>`, `<span class="mute">${room}</span>`] : [...said2, `<span class="mute"><span class="nb">${due}</span> · <span class="nb">${room}</span></span>`];
  };
  var standingUp = (w, { late: late2, early }) => {
    const k = env.scale;
    const textW = w / k >= 480 ? 300 * k : Math.min(212 * k, w * 0.64);
    const tx = w - textW;
    const px2 = (tx - 24 - 9) / Math.max(45, late2 + early);
    const x0 = 9 + early * px2;
    return { x0, textW, tx, px: px2, X: (n) => x0 + n * px2 };
  };
  function upright(w, { miles, dates, was, from, to, t: clock, today, far }) {
    const k = env.scale;
    const T = day(today);
    const open2 = miles.filter((m) => !m.done);
    const dues = open2.map((m) => m.due);
    const live = open2.length - 1;
    const { x0, textW, tx, px: px2, X } = standingUp(w, far);
    const s2 = small();
    const labels = [];
    const { arrived, show } = wordsAt(clock);
    const missed = open2.map((m, i) => i).filter((i) => day(dues[i]) < T);
    const top = 10 * k;
    const ym = (i) => top + (missed.indexOf(i) + 1) * (s2 + 14);
    const t = (missed.length ? ym(missed.at(-1)) : top) + s2 + 8;
    const nameSet = set(14, 19);
    const row = (told2) => open2.map((m, i) => {
      const [a, b] = told2?.[i] ?? [];
      const last = i === live;
      const entries2 = last ? byDay(day(m.due), [a, b]) : [];
      const own = (d, red2 = tone(d, m.due)) => `<b class="b nb${red2}">${date(isoOf(d), true)}</b>`;
      const late2 = (d) => `<span class="${Math.round(d) > day(m.due) ? "latew" : "mute"} nb">${lateOf(m, d)}</span>`;
      const inContract2 = `<b class="b nb">${dueOf(m)}</b> <span class="mute">${BASIS.due()}</span>`;
      if (last) {
        const rest = entries2.filter((e) => e.key !== "pace" && e.key !== "due").flatMap((e) => apartLines(`${own(e.d)} <span class="mute">${brief(e.words)}</span>`, textW, { size: 13, weight: 600, whole: true }));
        const alone = entries2.some((e) => e.key === "due");
        return [entries2.some((e) => e.key === "pace") && `${own(b)} ${late2(b)}`, ...rest, alone && (has(b) || has(a) ? `<span class="mute">${L(`due ${dueOf(m)}`, `الموعد ${dueOf(m)}`)}</span>` : inContract2), !has(b) && `<span class="mute">${TOO_EARLY()}</span>`].filter(Boolean);
      }
      if (has(b)) return [`${own(b, "")} ${late2(b)}`, !missed.includes(i) && `<span class="mute">${L(`due ${dueOf(m)}`, `الموعد ${dueOf(m)}`)}</span>`].filter(Boolean);
      return [has(a) && `${own(a, "")} <span class="mute">${brief(BASIS.plan())}</span>`, !missed.includes(i) && inContract2].filter(Boolean);
    });
    const settled = row(to);
    const said2 = arrived ? settled : row(from);
    const lines = (x) => x.reduce((a, l) => a + linesOf(l, textW, { size: 13, weight: 600 }) * s2, 0);
    const tallOf2 = (i) => Math.min(nameLines(), linesOf(open2[i].name, textW, { weight: 600 })) * 19 * k + lines(settled[i]);
    const tops = [];
    const foot2 = open2.reduce((at2, m, i) => {
      tops.push(at2);
      return at2 + tallOf2(i) + (env.rtl ? 15 : 17);
    }, t + s2 + 14);
    const y = (i) => tops[i];
    let h = y(live) - 12 * k + tallOf2(live);
    const pts = (D, j) => D.map((r, i) => [X(r[j] - day(dues[i])), y(i)]);
    const start = [X(Math.max(0, between(dues[0], today))), t];
    const P2 = (D) => (!has(D[0][1]) ? [[start, ...pts(D, 0)]] : missed.length ? [[start, ...pts(D, 0)], [pts(D, 0)[0], ...pts(D, 1)]] : [[start, ...pts(D, 0)], [start, ...pts(D, 1)]]).map(curveDown);
    let svg = vline(x0, top, y(live), { line: "var(--ink)", w: W.contract });
    let over = "";
    if (was && was.some((r, i) => Math.abs(r[1] - to[i][1]) > 0.5)) {
      svg += path(P2(was)[1], OLD);
      over += milestone("was", X(was[live][1] - day(dues[live])), y(live), 5.5);
    }
    const second2 = (m) => m.open ? X(day(m.open) - day(m.due)) : x0;
    if (dates) {
      dates.forEach((r, i) => {
        const x = X((has(r[1]) ? r[1] : r[0]) - day(dues[i]));
        if (Math.abs(x - x0) > 8) svg += missed.includes(i) ? path(`M${x0 + 4} ${ym(i) + 5}L${x} ${y(i)}`, STRAND) : hline((x < x0 ? x0 : second2(open2[i])) + (x < x0 ? -7 : 7), x, y(i), STRAND);
      });
      const [plan, pace] = P2(dates);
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
      labels.push(label(x0 + 15, ym(i) - s2 / 2, `<span class="t-small nb">${heard(`${open2[i].name}${and()}`)}<b class="b">${dueOf(open2[i])}</b> <span class="mute">${BASIS.due()}</span></span>`, { w: w - x0 - 15 }));
    });
    labels.push(label(tx, t - note() / 2, `<span class="t-note todayw b">${L("Today", "اليوم")}</span>`, { w: textW }));
    const words3 = (name, list, at2) => label(tx, at2 - 12 * k, `<bdi lang="en" class="b two" style="${nameSet}">${name}</bdi><span class="t-small lands" style="display:block">${list.map((l) => `<span class="bal" style="display:block">${l}</span>`).join("")}</span>`, { w: textW });
    open2.forEach((m, i) => {
      const [a, b] = (dates?.[i] ?? []).map((d) => has(d) ? d - day(dues[i]) : d);
      const tag = (n) => clock < 1 ? "" : `data-days="${Math.round(n)}" data-of="${i}"`;
      const off = (n) => has(n) && Math.abs(n) >= 0.5;
      const near = has(a) && has(b) && Math.abs(b - a) * px2 < 16;
      const two = m.open && second2(m) - x0 < 14;
      over += (missed.includes(i) ? "" : (m.open ? milestone("open", second2(m), y(i), two ? 5 : 5.5, `data-second="${i}"`) : "") + milestone("open", x0, y(i), two ? 5 : 5.5, `data-post="${i}"`)) + (off(a) ? landing(X(a), y(i), { r: near ? 5 : 6, w: 1.75, tag: tag(a) }) : "") + (off(b) ? paced(X(b), y(i), b, near ? 5 : i === live ? 7 : 6, tag(b)) : "");
      labels.push(words3(m.name, said2[i], y(i)));
    });
    return frame({ w, h, svg, over, labels, show, step: px2, alt: spokenAll(dues[live], to?.[live]) });
  }
  function besideRow(w, { miles, to, from = to, all = [to], beside: beside3, t = 1 }) {
    const k = env.scale;
    const open2 = miles.filter((m) => !m.done);
    const { x0, textW, tx, px: px2, X } = standingUp(w, reachOf(open2, all));
    const { arrived, show } = wordsAt(t);
    const s2 = small();
    const due = day(beside3.due);
    const x = X(beside3.lands - due);
    const y = 12 * k;
    const says = (at2, D) => besideSays(beside3, at2, D.at(-1)[0], true);
    const list = arrived ? says(beside3.to, to) : says(beside3.from, from);
    const over = path(`M${x0 + 8} ${y}H${x - 8}`, { line: "var(--late)", w: 1.75, dash: "5 4" }) + (beside3.was && Math.abs(beside3.was - beside3.to) > 0.5 ? milestone("was", X(beside3.was - due), y, 5) : "") + milestone("open", x0, y, 5.5, 'data-post="beside"') + landing(x, y, { r: 6, w: 1.75, tone: "var(--late)", tag: t < 1 ? "" : `data-days="${Math.round(beside3.lands - due)}" data-of="beside"` });
    const words3 = label(tx, 0, `<bdi lang="en" class="b two" style="${set(14, 19)}">${beside3.name}</bdi><span class="t-small lands" style="display:block">${list.map((l) => `<span class="bal" style="display:block">${l}</span>`).join("")}</span>`, { w: textW });
    const moves2 = beside3.was && beside3.was !== beside3.to;
    return frame({ w, h: Math.min(nameLines(), linesOf(beside3.name, textW, { weight: 600 })) * 19 * k + says(beside3.to, to).reduce((a, l) => a + linesOf(l, textW, { size: 13, weight: 600 }) * s2, 0), over, labels: [words3], show, step: px2, alt: L(`${beside3.name}: go-live waits for it, and it has room before go-live.${moves2 ? " It moves too." : ""}`, `${beside3.name}: ينتظره التشغيل، ويسبقه بمدة كافية.${moves2 ? " ويتحرّك هو أيضًا." : ""}`) });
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
    const plan = (told2) => {
      const list = byDay(D, told2);
      const first = list[0];
      const last = list.length > 1 ? list.at(-1) : null;
      const low = list.length > 2 || last && one(first) + one(last) > w && first.key !== "due" ? list.at(-2) : null;
      const head2 = low === first ? null : first;
      return { head: head2, last, low, two: !!head2 && !!last && one(head2) + one(last) > w };
    };
    const now = plan(arrived ? to : from);
    const each = sets.map(plan);
    const rows3 = each.some((p) => p.two) ? 2 : 1;
    const y = rows3 * s2 + 11;
    if (was && was.some((d, i) => Math.abs(d - to[i]) > 0.5)) svg += path(`M${b} ${y}H${X.at(was[1])}`, OLD) + was.map((d) => milestone("was", X.at(d), y, 5)).join("");
    svg += path(`M${c} ${y}H${b}`, { ...PACE(dates[1] - D), w: 3 }) + milestone("open", c, y, 6) + (Math.abs(dates[0] - D) < 0.5 ? "" : landing(a, y, { r: 5.5 })) + (Math.abs(dates[1] - D) < 0.5 ? "" : paced(b, y, dates[1] - D, 6.5));
    const words3 = (e, part3) => `<span class="t-small${part3 ? "" : " nb"}"><b class="b nb${tone(e.d, due)}">${date(isoOf(e.d), true)}</b> <span class="mute">${brief(e.words)}</span></span>`;
    if (now.head) labels.push(label(0, 0, words3(now.head), { w: Math.min(w, one(now.head)), lands: true }));
    if (now.low) {
      const lw = Math.min(w, one(now.low));
      labels.push(label(Math.min(Math.max(0, X.at(now.low.d) - 6), w - lw), y + 10, words3(now.low, wraps(now.low) > 1), { w: lw, lands: true }));
    }
    if (now.last) labels.push(label(w, now.two || now.head && rows3 > 1 ? s2 : 0, words3(now.last), { w: Math.min(w, one(now.last)), a: "end", lands: true }));
    return frame({ w, h: y + 10 + s2 * Math.max(1, ...each.map((p) => p.low ? wraps(p.low) : 1)), svg, labels, show });
  }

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

  // kit/parts/rating.mjs
  var LIKELY = [["Rare", "نادر"], ["Unlikely", "مستبعد"], ["Possible", "ممكن"], ["Likely", "مرجّح"], ["Almost certain", "شبه مؤكد"]];
  var IMPACT = [["Negligible", "ضئيل"], ["Minor", "طفيف"], ["Moderate", "متوسط"], ["Major", "كبير"], ["Severe", "جسيم"]];
  var needsAttention = (l, i) => Math.max(l, i) >= 4 && Math.min(l, i) >= 3;
  var spoken2 = (l, i) => {
    const low = ([en, ar2]) => L(en.toLowerCase(), ar2);
    return `${L(`Likelihood ${low(LIKELY[l - 1])}, impact ${low(IMPACT[i - 1])}`, `الاحتمال ${low(LIKELY[l - 1])}، والأثر ${low(IMPACT[i - 1])}`)}${needsAttention(l, i) ? L(", needs attention", "، بحاجة إلى انتباه") : ""}`;
  };
  var rated = ({ l, i }) => spoken2(l, i);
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
    return frame({ w: 5 * C, h: 5 * C, svg, labels, alt: spoken2(l, i) });
  }
  var stepper = (name, words3, value, scale2) => `<div class="step"><span class="t-note mute">${words3}</span><div style="display:flex;align-items:center;gap:4px"><button class="sq ring" data-do="${name}:-1" data-key="${name}-" aria-label="${L(`${words3}: lower`, `${words3}: خفض`)}"${value === 1 ? ' aria-disabled="true"' : ""}>${icon("MinusBold", { size: 16 })}</button><b class="t-name" style="min-width:${env.rtl ? 5.75 : 6.75}rem;text-align:center">${L(...scale2[value - 1])}</b><button class="sq ring" data-do="${name}:1" data-key="${name}+" aria-label="${L(`${words3}: higher`, `${words3}: رفع`)}"${value === 5 ? ' aria-disabled="true"' : ""}>${icon("PlusBold", { size: 16 })}</button></div></div>`;
  var rating = ({ l, i }) => `<div class="rating"><div style="width:${5 * C}px;flex:none"><p class="t-small mute" style="margin-bottom:6px">${L("Likelihood", "الاحتمال")}</p><div data-draw="square"></div><p class="t-small mute" style="text-align:end;margin-top:6px">${L("Impact", "الأثر")}</p></div><div>${stepper("likely", L("Likelihood", "الاحتمال"), l, LIKELY)}${stepper("impact", L("Impact", "الأثر"), i, IMPACT)}<p class="t-note" style="margin-top:10px;max-width:220px">${needsAttention(l, i) ? `<span class="st2">${stone("risk")}<b class="b">${L("Needs attention", "بحاجة إلى انتباه")}</b></span>` : `<span class="st2 mute">${stone("open")}${L("Below the line", "دون الخط")}</span>`}</p></div></div>`;

  // kit/parts/states.mjs
  var BLOCK = {
    lead: () => '<i class="sk" style="width:min(78%,560px);height:calc(var(--lead-line)*.62)"></i><i class="sk" style="width:min(56%,410px);height:calc(var(--lead-line)*.62)"></i>',
    line: () => '<i class="sk" style="width:44%;height:12px"></i>',
    draw: (h) => `<i class="sk" style="height:${h}px;border-radius:var(--r-choice)"></i>`,
    rows: (n) => Array.from({ length: n }, (_, i) => `<span class="skrow"><i class="sk round"></i><i class="sk" style="width:${[62, 48, 70, 55][i % 4]}%;height:12px"></i></span>`).join("")
  };
  var skeleton = (parts2) => `<div class="skel" role="img" aria-label="${L("Loading", "جارٍ التحميل")}">${parts2.map(([k, n]) => BLOCK[k](n)).join("")}</div>`;
  var failed = () => `<div class="lost" role="alert"><p class="t-body b">${L("This didn’t load", "تعذّر التحميل")}</p><p class="t-note mute">${L("Check your connection and try again.", "يُرجى التحقق من الاتصال والمحاولة مرة أخرى.")}</p><div class="acts">${act(L("Try again", "إعادة المحاولة"), "retry")}</div></div>`;
  var offline = () => `<p class="t-note m5 off">${icon("CloudSlash")}<span>${L("You’re offline. Pages you’ve already opened stay readable.", "أنت غير متصل. تبقى الصفحات التي فتحتها سابقًا متاحة للقراءة.")}</span></p>`;
  var empty = (words3, doing, to) => `<div class="lost"><p class="t-body mute">${words3}</p>${doing ? `<div style="margin-top:14px">${go(doing, to)}</div>` : ""}</div>`;
  var shut = () => `<div class="lost"><p class="t-body b" style="display:flex;gap:10px;align-items:center">${icon("LockSimple")}${L("This isn’t here, or it isn’t shared with you.", "هذا العنصر غير موجود، أو لم يُشارَك معك.")}</p><div class="acts">${act(L("Back to Today", "العودة إلى اليوم"), "today.html")}</div></div>`;

  // kit/forms.mjs
  var EN = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var cap = (s2) => s2[0].toUpperCase() + s2.slice(1);
  var word = (n) => EN[n] ?? String(n);
  var ar = (n, one, two, few2, many2) => n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few2 : many2}`;
  var DAYS = ["", "يوم", "يومين", "ثلاثة أيام", "أربعة أيام", "خمسة أيام", "ستة أيام", "سبعة أيام", "ثمانية أيام", "تسعة أيام", "عشرة أيام"];
  var byDays2 = (n) => n <= 10 ? `ب${DAYS[n]}` : `بـ${n} يومًا`;
  var inDays = (n) => n === 0 ? "اليوم" : `خلال ${ar(n, "يوم واحد", "يومين", "أيام", "يومًا")}`;
  var s = (n, one, many2) => `${n} ${n === 1 ? one : many2}`;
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
  var inBoth = (f2, v = f2.ex) => {
    const was = env.lang;
    const out = ["en", "ar"].map((lang, i) => {
      env.lang = lang;
      return [f2.say(v)[i], f2.under?.(v)[i]];
    });
    env.lang = was;
    return out;
  };
  var lone = (lines) => env.size !== "phone" && lines.length === 2 && lines.join(" ").length <= 23 ? [lines.join(" ")] : lines;
  var say = (page6, key2, values) => {
    const f2 = FORMS[page6].forms[key2];
    return lone(f2.say(values ?? f2.ex)[env.lang === "ar" ? 1 : 0]);
  };
  var under2 = (page6, key2, values) => {
    const f2 = FORMS[page6].forms[key2];
    return f2.under?.(values ?? f2.ex)[env.lang === "ar" ? 1 : 0];
  };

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
  var writeTo = (s2, kind2, o) => message(s2, settledQ(s2) ? "answers" : "questions", WRITE(), kind2, o);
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
    const more3 = `<div class="acts"${phone() ? ' style="margin-top:8px"' : ""}>${act(L("Prepare another meeting", "التحضير لاجتماع آخر"), "#", { sm: true })}${act(L("What changed since you last looked", "ما تغيّر منذ آخر زيارة"), "#", { sm: true })}</div>`;
    return `<div style="margin-top:${phone() ? 20 : 28}px${rule ? ";border-top:1px solid var(--hair)" : ""}">${locked("private", s2.private, `<ul class="rows" style="padding-inline-start:32px">${[L("Prompts about people", "تنبيهات عن الأشخاص"), L("Private reviews", "المراجعات الخاصة")].map((w) => `<li><a class="row" href="#"><span class="grow nm" style="font-weight:500">${w}</span>${caret()}</a></li>`).join("")}</ul>`, phone() ? "" : more3)}</div>${phone() ? more3 : ""}`;
  };
  var mast = (d, st) => `<header class="mast"><span class="t-body b">${L("Good morning, Layla", "صباح الخير")}</span><span class="t-body mute">${weekday(d)} ${date(d)}</span><span class="end">${strip(st)}</span></header>`;
  var FOUR = (s2) => openQ(s2) ? say("matters", "questions", { n: openQ(s2), who: "Salma" }) : say("matters", "answered");
  var EIGHT = () => say("matters", "moves", { n: 8 });
  var LOOK = () => say("matters", "look");
  var silence = (s2, short2) => heard2(s2) ? L("Last recorded today.", "آخر ما سُجّل من العميل كان اليوم.") : short2 ? L("Nothing recorded since 17 February.", "لا شيء مسجّل من العميل منذ 17 فبراير.") : L("Nothing recorded from Qamar Health Cluster since 17 February.", "لا شيء مسجّل من العميل منذ 17 فبراير.");
  function trouble(s2) {
    const st = states(s2);
    const qs = QUESTIONS(s2);
    if (phone()) {
      const q = qs.find((x) => x.id === s2.q);
      const shut2 = (x) => x.chosen && !x.still;
      const cards = [
        !s2.asked && { id: "late", title: say("today", "waits", { held: 19, late: 2 }), body: '<div data-draw="chain"></div>', foot: `${askNow(s2, true)}<div class="acts">${chainWays()}</div>` },
        !settledQ(s2) && { id: "salma", title: FOUR(s2), body: q ? `<button class="act sm" data-do="open:" data-key="open:">${icon("CaretLeftBold", { size: 13, flip: true })}${L("All four", "الأسئلة الأربعة")}</button><div class="qs" style="margin-top:8px">${questionBlock(q, s2)}</div>` : `<div class="who">${face(PEOPLE.salma[0], "client", "small")}<span class="t-note">${env.rtl ? line("Salma Rahman", "b") : ""}<span class="mute">${silence(s2, true)}</span></span></div><ul class="rows" style="margin-top:8px">${qs.map((x) => `<li><button class="row" data-do="open:${x.id}" data-key="open:${x.id}"><span class="grow"><span class="nm${shut2(x) ? " mute" : ""}">${x.title}</span><span class="t-note mute" style="display:block">${shut2(x) ? L("Recorded today", "سُجّلت الإجابة اليوم") : x.still || x.short}</span></span>${shut2(x) ? icon("CheckBold", { size: 16 }) : caret()}</button></li>`).join("")}</ul>`, foot: second(CALL(), "call", { wide: true }) + `<div class="acts">${writeTo(s2)}</div>` },
        !s2.moved && !s2.notNow && { id: "past", title: EIGHT(), body: `<div data-draw="moves"></div><div style="margin-top:8px">${moveWords(s2)}</div>`, foot: moveActs(s2) },
        !s2.looked && { id: "look", title: LOOK(), body: lookBody(), foot: lookAnswer(s2) }
      ].filter(Boolean);
      const settled = [s2.asked && askNow(s2), settledQ(s2) && `${done(L("Four answers recorded", "سُجّلت الإجابات الأربع"), "unanswer")}${writeTo(s2, act, { sm: true })}`, (s2.moved || s2.notNow) && done(s2.moved ? L("24 tasks moved", "نُقلت 24 مهمة") : L("Not this week", "ليس هذا الأسبوع"), "unmove"), s2.looked && done(L(`Turned out: ${outcome(s2).toLowerCase()}`, `النتيجة: ${outcome(s2)}`), "unlook")].filter(Boolean);
      s2.at = Math.min(s2.at, Math.max(0, cards.length - 1));
      return `<div class="desk">${cards.length ? deck(cards, st, s2.at) : `<div style="padding:16px 20px 20px">${lead(say("today", "more"))}</div>`}${settled.length ? `<div class="settled">${settled.map((x) => `<div class="acts">${x}</div>`).join("")}</div>` : ""}</div><section class="wrap sec"><div class="in"><div class="pile">${ahead()}${spare()}</div>${foot(s2)}</div></section>`;
    }
    const wide2 = env.wide;
    const past3 = `<section>${head(EIGHT().join(" "))}<div data-draw="moves" style="margin-top:14px"></div><div class="mv">${moveWords(s2)}${moveActs(s2)}</div></section>`;
    const look = `<section>${head(LOOK().join(" "))}<div style="margin-top:8px">${lookBody()}${lookAnswer(s2)}</div></section>`;
    return `<section class="wrap"><div class="in">${mast(TODAY, st)}${lead(say("today", "waits", { held: 19, late: 2 }))}
    <div data-draw="chain" style="margin-top:${env.rtl ? 24 : 32}px"></div>
    <div class="acts" style="margin-top:24px">${askNow(s2)}${chainWays()}${s2.asked ? "" : `<span class="t-note mute">${L("They get one question: when will it be done?", "يصل كلًّا منهما سؤال واحد: متى ينتهي العمل؟")}</span>`}</div></div></section>
  <section class="wrap band" style="margin-top:${env.rtl ? 40 : 48}px"><div class="in"><header class="asks"><div class="who" style="gap:16px">${face(PEOPLE.salma[0], "client", "large")}<div><h2 class="t-title">${FOUR(s2).join(" ")}</h2><p class="t-note mute">${env.rtl ? `<span class="line m5" dir="ltr">${typed("Salma Rahman")}, ${typed("Qamar Health Cluster")}</span>` : ""}${silence(s2)}</p></div></div><div class="acts">${second(CALL(), "call")}${writeTo(s2)}</div></header>
    <div class="qs" style="margin-top:${wide2 ? 32 : 28}px">${qs.map((q) => questionBlock(q, s2)).join("")}</div></div></section>
  <section class="wrap sec"><div class="in"><div class="cols">${wide2 ? `<div class="c7 pile">${past3}${spare()}</div><div class="c5 pile" style="padding-inline-start:40px">${look}${ahead()}</div>` : `<div class="pile" style="grid-column:1/-1">${past3}${look}${ahead()}${spare()}</div>`}</div>${foot(s2)}</div></section>`;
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
    const shown2 = ["Solution design accepted", "Integration complete", RELEASE.name, "Go-live"];
    const side2 = `<section>${head(WE_OWE(), "", { sub: true })}<ul class="rows${releaseDay(s2) ? "" : " doubt"}" style="margin-top:4px">${OWED(s2).filter(([, n]) => shown2.includes(n)).map(owedRow).join("")}</ul>${act(L("All 7, to the handover on 26 September", "كلها، وعددها 7، حتى التسليم في 26 سبتمبر"), "list:owed", { sm: true })}</section>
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
    return [o.title, o.day, o.with.join(", "), "", ...o.questions.map((q, i) => `${i + 1}. ${q.title} (${q.from})${q.answer ? ` ${q.answer}.` : ""}`), ...o.lists.flatMap(([h, rows3]) => ["", h, ...rows3.map(([d, name, note2]) => `${d}  ${name}. ${note2}`)])].join("\n");
  };
  var paper = (s2) => {
    const o = outside(s2);
    return `<article class="onpaper"><h1>${o.title}</h1><p>${o.day}</p><p dir="ltr">${o.with.map((n) => typed(n)).join(", ")}</p><h2>${L("Questions", "الأسئلة")}</h2><ol>${o.questions.map((q, i) => `<li><span>${i + 1}</span><div><p>${q.title}</p><p>${q.from}</p>${q.answer ? `<p><b class="b" style="color:var(--ink)">${q.answer}</b></p>` : ""}</div></li>`).join("")}</ol>${o.lists.map(([h, rows3]) => `<h2>${h}</h2><ul>${rows3.map(([d, name, note2]) => `<li><b class="b nb">${d}</b><div><p>${typed(name)}</p><p>${note2}</p></div></li>`).join("")}</ul>`).join("")}</article>`;
  };
  var DAYS2 = { good: "2027-02-28", clear: "2027-04-18", new: "2027-01-11" };
  var readyRow = ([who, name, more3]) => `<li><a class="row by" href="#">${face(PEOPLE[who][0], PEOPLE[who][2], "small")}<span class="grow"><span class="two" style="font-weight:500">${typed(name)}</span><span class="t-note mute">${typed(PEOPLE[who][1])}${more3 ? ` · ${more3}` : ""}</span></span></a></li>`;
  var starts = (d) => L(`planned from ${date(d)}`, `مخطط من ${date(d)}`);
  function other(s2) {
    const d = DAYS2[s2.day];
    const wide2 = env.wide;
    const page6 = {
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
    const after = page6.next[1] ? `<ul class="rows" style="margin-top:4px">${page6.next[1].map(readyRow).join("")}</ul>` : `<ul class="rows" style="margin-top:4px">${[[4, L("issues to settle in the contract", "مسائل في العقد للحسم")], [3, L("questions only the client can answer", "أسئلة لا يجيب عنها إلا العميل")], [7, L("plans to draft from what you confirm", "خطط تُصاغ مما تؤكده")]].map(quietRow).join("")}</ul>`;
    const top = `${phone() ? `<p class="named t-note" style="min-height:44px"><span class="mute">${weekday(d)} ${date(d)}</span>${page6.st.length ? strip(page6.st) : ""}</p>` : mast(d, page6.st)}
    ${lead(page6.lead)}<div data-draw="${page6.pic}" style="margin-top:${phone() ? 28 : 40}px"></div>
    ${page6.acts ? `<div class="acts" style="margin-top:${phone() ? 24 : 32}px">${page6.acts}${page6.note ? `<span class="t-note mute">${page6.note}</span>` : ""}</div>` : ""}`;
    return `<section class="wrap"><div class="in">${top}</div></section><section class="wrap band" style="margin-top:${wide2 ? 56 : 40}px"><div class="in cols"><div class="c6">${head(page6.next[0])}${after}</div><div class="c6"${phone() ? ' style="margin-top:36px"' : ""}>${head(L("Coming up", "المواعيد القادمة"))}<ul class="rows${page6.dates ? " doubt" : ""}" style="margin-top:4px">${page6.coming.map(comingRow).join("")}</ul></div></div></section><section class="wrap" style="padding-top:12px"><div class="in">${foot(s2, false)}</div></section>`;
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
  var set2 = (key2, value, words3) => (_, a) => {
    a.state[key2] = value;
    a.render();
    a.tell(words3?.(a.state) ?? "");
  };
  var UNDONE = () => L("Undone", "تُراجع عنه");
  var recorded = (s2, key2) => `${key2 === "hosting" && s2.hosting === "no" ? NOT_YET() : L("Recorded today", "سُجّلت الإجابة اليوم")}. ${FOUR(s2).join(" ")}`;
  var answer = (key2) => (v, a) => {
    a.state[key2] = v;
    a.render();
    a.tell(recorded(a.state, key2));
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
      moves: () => ({ title: L("24 tasks that would move", "24 مهمة ستُنقل"), note: L("Its finish now, and once moved.", "موعد انتهائها الآن، وبعد النقل."), groups: [[L("Planned before today", "مخططة قبل اليوم"), PAST], [L("Follow them", "تليها"), WORK.filter((r) => !PAST.includes(r))]].map(([h, rows3]) => [h, rows3.map(([name, , to, , next, who]) => ({ name: typed(name), plain: name, note: people(who), end: `${shortDate(next)}<span>${L(`now ${shortDate(to)}`, `الآن ${shortDate(to)}`)}</span>` }))]) }),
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

  // pages/src/plan.mjs
  var AT = { on: GOLIVE.pace, late: between(GOLIVE.due, GOLIVE.pace) };
  var basis = (words3) => {
    const [say1, late2] = words3.split(". ");
    return `<span class="mute">${say1}.</span> <b class="b latew nb">${late2}</b>`;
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
  var beside2 = (s2) => day(s2.beside) - day(BASE.beside);
  var fewer = (s2) => BASE.late - s2.late;
  var does = (s2) => beside2(s2) ? [L(`${days(beside2(s2))} later`, `أبعد ${byDays(beside2(s2))}`), L("Production environment ready", "جاهزية بيئة الإنتاج")] : [L(`${fewer(s2)} fewer`, "أقل بالتزام واحد"), L("lands after its due date", "يتجاوز موعده")];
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
  var PAGES2 = () => [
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
  var firstPages = () => PAGES2().map(([h, list], g) => [h, list.map(([to, name], i) => {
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
    <div${phone() ? ' style="margin-top:8px"' : ""}>${lead(say("plan", "pace", at2))}<div class="basis"><p class="t-body">${basis(under2("plan", "pace", at2))}</p>${low ? "" : `<span class="acts">${ways}</span>`}</div></div>
    ${trying(s2)}<div data-draw="slip"></div>${phone() ? `<div style="margin-top:18px">${tryIt}</div>` : ""}${low ? `<div class="acts" style="margin-top:${phone() ? 6 : 14}px${phone() ? ";justify-content:center" : ""}">${ways}</div>` : ""}${s2.sums ? sums() : ""}${phone() ? '<div class="apart"><div data-draw="beside"></div></div>' : ""}</div></section>
  <section class="wrap" style="padding-top:${phone() ? 36 : 28}px"><div class="in"><header class="hd"><h2 class="t-title">${LABEL()}</h2>${phone() ? "" : tryIt}</header>${hint}
    ${inRow ? `<div class="pin"><div data-draw="ends"></div></div>` : ""}${make(s2)}
    ${inRow || !note2 ? "" : `<div class="acts" style="margin-top:14px;justify-content:space-between"><p class="t-note bal" style="flex:1 1 380px;max-width:640px">${note2}</p>${openIt()}</div>`}</div></section>
  ${behind(PAGES2(), `${act(count(12, ["gap", "gaps"], ["فجوة واحدة", "فجوتان", "فجوات", "فجوة", "فجوة"]), "#")}${act(count(3, ["draft to confirm", "drafts to confirm"], ["مسودة للتأكيد", "مسودتان للتأكيد", "مسودات للتأكيد", "مسودة للتأكيد"]), "#")}`)}`;
  }
  var behind = (pages, ways) => `<section class="wrap band" style="margin-top:${env.wide ? 48 : 40}px"><div class="in">${head(L("What the plan rests on", "ما تقوم عليه الخطة"), ways)}
    <div class="idx" style="margin-top:${phone() ? 12 : 20}px">${pages.map(([h, list], i) => `<div${i && phone() ? ' style="margin-top:28px"' : ""}><h3 class="t-note mute m5">${h}</h3><ul class="rows">${list.map(pageRow).join("")}</ul></div>`).join("")}</div></div></section>`;
  function firstDay() {
    return `<section class="wrap"><div class="in">${phone() ? "" : `<header class="mast"><span class="t-body b">${L("Plan", "الخطة")}</span></header>`}
    <div${phone() ? ' style="margin-top:8px"' : ""}>${lead(say("plan", "asked", { on: GOLIVE.due }))}<p class="t-body mute" style="margin-top:8px">${under2("plan", "asked", { on: GOLIVE.due })}</p></div>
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
  var standing3 = (s2) => {
    const p = s2.p ?? 1;
    const t = s2.t ?? 1;
    const a = scene(t < 1 ? s2.last ?? "asis" : s2.pick);
    const b = scene(s2.pick);
    const quiet3 = s2.pick === "asis" && t === 1;
    return { miles: MILESTONES, all: SCENARIOS.map((c) => num(c.dates)), from: num(a.dates), to: num(b.dates), t, dates: p < 1 ? blend(a.dates, b.dates, p) : num(b.dates), was: quiet3 ? null : num(BASE.dates), beside: { ...BESIDE, from: day(a.beside), to: day(b.beside), lands: day(a.beside) + (day(b.beside) - day(a.beside)) * p, was: quiet3 ? null : day(BASE.beside) } };
  };
  var spoken3 = (s2) => {
    const [plan, pace] = ends(scene(s2.pick));
    const met = plan === GOLIVE.due;
    return `${scene(s2.pick).id === "asis" ? nameOf(scene("asis")) : scene(s2.pick).name}. ${L(`Go-live: ${met ? `${date(plan)} in the contract and if the rest goes to plan` : `${date(plan)} if the rest goes to plan`}, ${date(pace)} at the pace so far.`, `التشغيل: ${met ? `${date(plan)} في العقد وإن سار الباقي حسب الخطة` : `${date(plan)} إن سار الباقي حسب الخطة`}، و${date(pace)} بالوتيرة الحالية.`)} ${NOTES[s2.pick]?.() ?? ""}`;
  };
  var CONTRACT = [...MILESTONES.map((m) => ({ ...m, done: false })), { key: BESIDE.key, name: BESIDE.name, due: "2027-05-15", from: BESIDE.from }].sort((a, b) => a.due.localeCompare(b.due));
  var page2 = {
    title: ["Plan", "الخطة"],
    state: (o) => ({ pick: SCENARIOS.some((c) => c.id === o.state) ? o.state : "asis", sums: o.state === "sums", first: o.state === "new", want: o.state }),
    frame: (s2) => s2.first ? { space: "plan", count: 1, early: true, drafts: 0, today: FIRST.today } : { space: "plan", count: 4 },
    render,
    draw: {
      beside: (w, s2) => besideRow(w, standing3(s2)),
      slip: (w, s2) => slip(w, { ...standing3(s2), start: START, today: TODAY }),
      first: (w) => slip(w, { miles: CONTRACT, dates: null, start: START, today: FIRST.today }),
      ends: (w, s2) => {
        const { dates, from, to, was, t, all } = standing3(s2);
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
    opens: (s2) => s2.want === "list" ? () => listPanel(page2.lists.slip(s2)) : s2.want === "try" ? tryPanel : null,
    on: {
      pick: (id, a) => {
        if (id === a.state.pick) return;
        a.state.last = a.state.pick;
        a.state.pick = id;
        a.state.p = 0;
        a.state.t = 0;
        a.render();
        a.tell(spoken3(a.state));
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
  var plan_default = page2;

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
  var rows2 = () => REACH.filter((r) => !phone() || r.from === r.to);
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
  function render2(s2) {
    if (s2.first) return firstDay2();
    const all = WAYS();
    const left = all.filter((w) => !s2.said[w.id]).length;
    const name = L("Rehearsal room", "غرفة التمرين");
    const still = left === all.length ? L("None answered yet", "بلا إجابات بعد") : left ? count(left, ["to answer", "to answer"], ["طريقة واحدة بلا إجابة", "طريقتان بلا إجابة", "طرق بلا إجابة", "طريقة بلا إجابة"]) : L("All answered", "أُجيب عنها كلها");
    const strip2 = left < all.length ? stones(all.map((w) => s2.said[w.id] ? "done" : "open")) : "";
    return `<section class="wrap"><div class="in">${phone() ? pageName(name) : `<header class="mast"><span class="t-body b">${name}</span><span class="end"><span class="mcount"><span class="t-body m5">${still}</span>${strip2}</span></span></header>`}
    ${lead(left ? say("rehearsal", "ways", { n: all.length }) : say("rehearsal", "answered"))}
    ${phone() ? strip2 ? `<p class="named t-note" style="margin-top:4px"><span class="m5">${still}</span>${strip2}</p>` : "" : `<p class="t-note mute" style="margin-top:8px">${HAND()}</p>`}
    <div style="margin-top:${phone() ? 14 : 24}px">${all.map((w) => w.id === s2.open ? open(w, s2) : closed(w, s2)).join("")}</div>
    ${phone() ? `<p class="t-note mute bal" style="margin-top:20px">${HAND()}</p>` : ""}<div class="acts" style="margin-top:${phone() ? 4 : 20}px">${act(L("How they are chosen", "كيف تُختار الطرق"), "#", { sm: true })}${act(L("Rehearse again", "إعادة التمرين"), "#", { sm: true })}${act(L("Earlier rehearsals", "التمارين السابقة"), "#", { sm: true })}</div></div></section>`;
  }
  var READS = () => [["done", L("The contract", "العقد"), L("Read. 33 facts to check", "قُرئ. 33 معلومة بانتظار المراجعة")], ["open", L("The Schedule", "الجدول الزمني"), L("None yet", "لا جدول بعد")], ["open", L("Risks and issues", "المخاطر والمشكلات"), L("Nothing recorded yet", "لا شيء مسجّل بعد")]];
  function firstDay2() {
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
  var page3 = {
    title: ["Rehearsal room", "غرفة التمرين"],
    state: (o) => ({ open: WAYS().some((w) => w.id === o.state) ? o.state : "design", said: o.state === "answered" ? { design: "risk", hosting: "risk", dates: "covered", holidays: "no" } : {}, tried: ["tried", "triedlist"].includes(o.state) ? "build" : null, why: {}, ...o.state === "reason" ? { open: "dates", said: { dates: "covered" } } : {}, p: 1, t: 1, first: o.state === "new", want: o.state }),
    frame: (s2) => ({ space: "plan", sub: "rehearsal", ...s2.first ? { count: 1, early: true, drafts: 0, today: FIRST.today } : { count: 4 }, back: ["plan", L("Plan", "الخطة")] }),
    render: render2,
    draw: {
      reach: (w, s2) => cascade(w, { rows: rows2(), tried: s2.tried === "build", today: TODAY, from: "2027-02-01", to: "2027-10-04", p: s2.p, t: s2.t }),
      hosting: hostingWait,
      dates: (w) => apart(w, { rows: [["2027-06-15", "4.3"], ["2027-06-22", "B.2"]].map(([from, by]) => ({ what: "Release for user acceptance testing", from, words: src(by), live: false, lands: [["2027-07-11", L("if the rest goes to plan", "إن سار الباقي حسب الخطة")]] })) }),
      holidays: (w) => apart(w, { rows: [{ live: true, what: L("Go-live", "التشغيل"), later: L("7 days later", "أبعد بـ7 أيام"), from: GOLIVE.due, words: `<span class="mute">${L("in the contract", "في العقد")}</span>`, lands: [["2027-09-26", L("if the rest goes to plan", "إن سار الباقي حسب الخطة")], ["2027-10-03", L("with 16 to 20 May off", "مع عطلة 16 إلى 20 مايو")]] }] })
    },
    lists: {
      reach: (s2) => ({ title: L("What the slip moves", "ما يتأخر مع القبول"), note: L("Where each lands if the rest goes to plan. A task is measured against the Schedule, a milestone against the contract.", "موعد كل منها إذا سار باقي العمل وفق الخطة. تُقاس المهمة بالجدول الزمني، والمَعلَم بالعقد."), groups: [["", WORK.slice(2).filter((r) => !ALONE.includes(r[0])).map(listRow(s2.tried === "build"))], [L("Wait on the document alone", "التزامان ينتظران الوثيقة وحدها"), WORK.filter((r) => ALONE.includes(r[0])).map(listRow(false))]] })
    },
    mine: (s2) => draftsMade(s2, { review: REVIEW_NOTE, sponsor: OMAR_NOTE }),
    opens: (s2) => ["list", "triedlist"].includes(s2.want) ? () => listPanel(page3.lists.reach(s2)) : null,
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
        const n = rows2().filter((r) => between(r.to, r.now[1]) > 0).length;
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
  var rehearsal_default = page3;

  // pages/src/risks.mjs
  var noOwner = () => L("No owner", "بلا مسؤول");
  var past2 = () => L("Past its date", "تجاوز موعده");
  var flagged = (why) => L(`Needs attention: ${why[0]}`, `بحاجة إلى انتباه: ${why[1]}`);
  var GROUPS = () => [
    [L("Past the date to check", "تجاوزت موعد التحقق"), [
      { id: "A1", name: "The client names its sponsor and single point of contact on time.", note: `${noOwner()} · ${L("to check by 10 January", "للتحقق بحلول 10 يناير")}`, state: "late", stateWords: past2() },
      { id: "A2", name: "Test environments of the hospital information system are available when integration starts.", note: `${noOwner()} · ${L("to check by 1 March", "للتحقق بحلول 1 مارس")}`, state: "late", stateWords: past2() }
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
  var step3 = (by, words3, off) => `<button class="sq ring" data-do="day:${by}" data-key="day:${by}" aria-label="${words3}"${off ? ' aria-disabled="true"' : ""}>${icon(by < 0 ? "CaretLeftBold" : "CaretRightBold", { size: 16, flip: true })}</button>`;
  function reviewDate(s2) {
    const v = s2.review;
    return `<div class="given"><div class="grow"><span class="t-title nb"${v ? "" : ' style="color:var(--mute)"'}>${v ? date(v) : L("No date yet", "بلا موعد")}</span>${v ? ` <span class="t-note mute nb">${L(`in ${days(between(TODAY, v))}`, `بعد ${daysOf(between(TODAY, v))}`)}</span>` : ""}</div>${step3(-1, L("A day back", "يوم إلى الوراء"), !v || between(TODAY, v) <= 1)}${step3(1, L("A day on", "يوم إلى الأمام"))}</div>
    <div data-draw="ruler" class="ruler" tabindex="0" role="slider" aria-label="${L("Review date", "موعد المراجعة")}" aria-valuemin="1" aria-valuemax="${FURTHEST}" aria-valuenow="${v ? between(TODAY, v) : 1}" aria-valuetext="${v ? date(v) : L("No date yet", "بلا موعد")}" data-key="ruler" style="margin-top:10px"></div>
    <div class="acts">${v ? act(L("Clear", "مسح"), "review:none", { sm: true }) : ""}${act(L("Type a date", "كتابة موعد"), "#", { sm: true })}</div>`;
  }
  var FURTHEST = 365;
  var within = (n) => Math.min(day(TODAY) + FURTHEST, Math.max(day(TODAY) + 1, n));
  var NOW = () => ({ still: L("Still likely, said today", "ما زال مرجّحًا، سُجّل اليوم"), happened: L("Happened. It is now an issue", "وقع، وأصبح مشكلة"), closed: L("Closed today", "أُغلق اليوم") });
  var given = (s2) => s2.review ? `${date(s2.review)}, ${L(`in ${days(between(TODAY, s2.review))}`, `بعد ${daysOf(between(TODAY, s2.review))}`)}` : L("No date yet", "بلا موعد");
  var kind = () => L("Risk, raised today", "خطر مُسجّل اليوم");
  var more2 = () => `<button class="sq" aria-label="${L("More", "المزيد")}" style="margin-inline-end:-10px">${icon("DotsThreeBold", { size: 22 })}</button>`;
  var need = (mark = "") => L(`The written approval ${src("B.4")} is needed by 15 March ${srcThen("D1", mark)}`, `الموافقة الكتابية ${src("B.4")} مطلوبة بحلول 15 مارس ${srcThen("D1", mark)}`);
  var ifNot = () => L("If it takes seven weeks again, the environment lands on 13 June, not 30 May. Go-live doesn’t move.", "وإذا استغرقت سبعة أسابيع مجددًا، تجهز البيئة في 13 يونيو بدلًا من 30 مايو، ولا يتغيّر موعد التشغيل.");
  var WRITE2 = () => L("Message to Salma", "رسالة إلى العميل");
  function entry(s2) {
    const small3 = phone();
    return `${small3 ? pageName(kind()) : `<header class="first"><p class="t-note mute">${kind()}</p>${more2()}</header>`}<p class="t-name" style="max-width:560px">${line(TITLE)}</p>
    <div style="margin-top:${small3 ? 10 : 20}px">${lead(say("risks", "left", { n: 5 }))}</div>
    <p class="t-body mute" style="margin-top:6px;max-width:640px">${small3 ? need() : `${need(".")} ${ifNot()}`}</p>
    <div data-draw="hosting" style="margin-top:${small3 ? 16 : 26}px"></div>
    <div class="acts" style="margin-top:${small3 ? 12 : 22}px">${message(s2, "hosting", WRITE2(), go, { wide: small3 })}${s2.drafted?.hosting || s2.sent?.hosting ? "" : `<span class="t-note mute">${L("Deputy drafts it. You read it and send it.", "يصوغها النائب، وعليك قراءتها وإرسالها.")}</span>`}</div>${small3 ? `<p class="t-body" style="margin-top:14px">${ifNot()}</p>` : ""}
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
  var KINDS2 = () => [
    [L("Risks", "المخاطر"), L("what may happen, with its response and early sign", "ما قد يقع، مع الاستجابة والعلامة المبكرة")],
    [L("Issues", "المشكلات"), L("what has happened and needs settling", "ما وقع ويحتاج إلى حل")],
    [L("Assumptions", "الافتراضات"), L("what we take as true until it is checked", "ما نفترض صحته إلى أن يُتحقق منه")],
    [L("Dependencies", "الاعتماديات"), L("what others must give us, and by when", "ما ننتظره من الآخرين، وموعده")]
  ];
  function firstDay3() {
    const name = L("Risks and issues", "المخاطر والمشكلات");
    return `<section class="wrap"><div class="in">${phone() ? pageName(name) : `<header class="mast"><span class="t-body b">${name}</span></header>`}
    ${lead(say("risks", "none"))}<p class="t-body mute" style="margin-top:8px;max-width:640px">${L("Almodeer composes the first entries from the contract and the team list, and Deputy drafts the rest. Nothing counts until you confirm it.", "تُؤلَّف البنود الأولى من العقد وقائمة الفريق، ويصوغ النائب الباقي. ولا يُحتسب شيء قبل تأكيدك له.")}</p>
    <div class="acts" style="margin-top:${phone() ? 24 : 28}px">${go(L("Start the registers", "بدء السجلات"), "none", { wide: phone() })}${act(L("Add one yourself", "إضافة بند يدويًا"), "#", { sm: phone() })}</div></div></section>
  <section class="wrap band" style="margin-top:${phone() ? 40 : 56}px"><div class="in">${head(L("What they will hold", "ما ستضمه السجلات"))}<ul class="rows" style="margin-top:8px;max-width:760px">${KINDS2().map(([w, n]) => `<li><div class="row"><span class="mk18">${stone("open")}</span><span class="grow"><span class="nm" style="display:block">${w}</span><span class="t-note mute">${n}</span></span></div></li>`).join("")}</ul></div></section>`;
  }
  var page4 = {
    title: ["Risks and issues", "المخاطر والمشكلات"],
    state: (o) => ({ l: 3, i: 4, show: "all", review: null, centre: null, list: o.state === "list", first: o.state === "new", drafted: ["drafted", "message"].includes(o.state) ? { hosting: true } : {}, want: o.state }),
    frame: (s2) => ({ space: "plan", sub: "risks", ...s2.first ? { count: 1, early: true, drafts: 0, today: FIRST.today } : { count: 4 }, back: s2.list || s2.first || !phone() ? ["plan", L("Plan", "الخطة")] : ["risks", L("Risks and issues", "المخاطر والمشكلات"), "entries"] }),
    render: (s2) => s2.first ? firstDay3() : phone() ? s2.list ? `<section class="wrap"><div class="in" style="padding-top:8px">${listSide(s2)}</div></section>` : `<section class="wrap"><div class="in">${entry(s2)}</div></section>` : beside(listSide(s2), entry(s2)),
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
      const set3 = (d) => {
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
        set3(f2.moved ? day(s2.centre) : f2.c + at2);
      });
      el.addEventListener("keydown", (e) => {
        const now = day(s2.review ?? TODAY);
        const to = { ArrowRight: now + dir, ArrowLeft: now - dir, ArrowUp: now + 1, ArrowDown: now - 1, PageUp: now + 7, PageDown: now - 7, Home: day(TODAY) + 1, End: day(TODAY) + FURTHEST }[e.key];
        if (!to) return;
        e.preventDefault();
        set3(to);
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
  var risks_default = page4;

  // kit/draw/post.mjs
  var dashes = (a, b, y, o) => {
    const n = Math.floor((b - a + 4) / 12);
    if (n < 1) return "";
    const x = a + (b - a - (n * 12 - 4)) / 2;
    return Array.from({ length: n }, (_, i) => hline(x + i * 12, x + i * 12 + 8, y, o)).join("");
  };
  var ON_POST = 8;
  var basis2 = (words3, room, o) => {
    const all = apartLines(words3, room, o);
    return all.length > 1 ? all.map((v) => `<span style="display:block">${v}</span>`).join("") : words3;
  };
  function post(w, { lanes, grow = 1 }) {
    const k = env.scale;
    const at2 = w / k;
    const wide2 = at2 >= forms.post[1];
    const small3 = at2 < forms.post[0];
    const labels = [];
    let svg = "";
    let over = "";
    const s2 = small();
    const n = note();
    const x0 = small3 ? 0 : (wide2 ? 104 : 72) * k;
    const X1 = small3 ? w : wide2 ? Math.min(w * 0.66, w - 348 * k) : w * 0.56;
    const max = 1.46;
    const X = (v) => x0 + v / max * (X1 - x0);
    const px2 = X(1);
    const top = n + (small3 ? 8 : 18);
    const title = (small3 ? env.rtl ? 36 : 30 : env.rtl ? 42 : 34) * Math.min(k, 1.6);
    const big0 = (small3 ? 24 : env.rtl ? 28 : 28) * Math.min(k, 1.6) / k;
    const room = small3 ? px2 - 12 : w - X1 - 24;
    const bars = [];
    let y = top;
    const up = lanes.some((l) => [l.plan, l.pace].some((v) => v && v < 1 && px2 - X(v) < 76 * k)) ? 6 : 0;
    lanes.forEach((l) => {
      const big = `<span class="t-title${l.pace > 1 ? " latew" : ""}" style="display:block">${l.big}</span>`;
      const words3 = basis2(small3 ? l.sayShort ?? l.say : l.say, room, { size: 14, weight: 600 });
      const say2 = words3 && `<span class="t-note" style="display:block">${words3}</span>`;
      const also = basis2(small3 ? l.alsoShort ?? l.also : l.also, room, { size: small3 ? 13 : 14 });
      const used = small3 ? l.usedShort ?? l.usedWords : l.usedWords;
      const more3 = also ? `<span class="${small3 ? "t-small" : "t-note"}" style="display:block">${also}</span>` : "";
      const tall2 = title * linesOf(l.big, room, { size: big0, weight: 600 }) + (words3 ? heightOf(say2, room) : 0) + (also ? heightOf(more3, room) : 0);
      let b;
      if (small3) {
        const own = widthOf(l.name) + 14;
        const promised = widthOf(l.promise, { size: 13, weight: 600 }) + 10;
        const promise = label(px2 - 8, y, `<b class="t-small b nb">${l.promise}</b>`, { w: promised, a: "end" });
        if (own + promised > px2 - 8) y += s2;
        labels.push(label(0, y, `<span class="t-note mute">${l.name}</span>`, { w: own }), label(0, y + n - 1, big + say2 + more3, { w: room }), promise);
        b = y + n + tall2 + 10;
        labels.push(label(0, b + 9, `<span class="t-small mute">${used}</span>`, { w: room }));
        bars.push(b);
        y = b + 9 + linesOf(used, room, { size: 13 }) * s2 + 11;
      } else {
        b = y + Math.max(s2 + 14, title * 0.6);
        const usedW = px2 - x0 - 12;
        labels.push(label(0, b - 13 * k, `<span class="t-body b">${l.name}</span>`, { w: x0 - 8 }), label(X1 + 24, b - title * 0.56, big + say2 + more3, { w: room }), label(px2 - 10, b - s2 - 7 - up, `<b class="t-note b nb">${l.promise}</b>`, { w: 120 * k, a: "end" }), label(x0, b + 12, `<span class="t-note mute bal" style="display:block">${used}</span>`, { w: usedW }));
        bars.push(b);
        y = b + Math.max(tall2 - title * 0.56, 12 + linesOf(used, usedW) * n) + (wide2 ? 22 : 24);
      }
    });
    const headW = widthOf(L("What we promised", "ما التزمنا به"), { weight: 600 }) + 10;
    labels.unshift(label(Math.min(px2, w - headW / 2), 0, `<span class="t-note b nb">${L("What we promised", "ما التزمنا به")}</span>`, { w: headW, a: "mid" }));
    let from = n + 5;
    const post2 = (to) => {
      svg += vline(px2, from, to, { line: "var(--ink)", w: 2, cap: "round" });
    };
    lanes.forEach((l, i) => {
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
      const red2 = pace?.past;
      if (marks2.some((m) => m.x === px2)) {
        post2(b - 9.5);
        from = b + 9.5;
      }
      const last = marks2.filter((m) => m.x < px2 || !m.past).at(-1);
      let at3 = used + 4;
      for (const m of marks2.filter((m2) => m2.x < px2 || !m2.past)) {
        svg += dashes(at3, m.x - m.r - 4, b, { line: "var(--ink)", w: 2.25 });
        at3 = m.x + m.r + 4;
      }
      if (!last) svg += hline(X(l.used), px2 - (marks2.some((m) => m.x === px2) ? 9 : 0), b, { line: "var(--planned)", w: 1.5 });
      else if (px2 - at3 > 8) svg += hline(at3, px2, b, { line: "var(--planned)", w: 1.5 });
      over += bar(X(0), used, b, { h: 10 });
      if (red2) {
        let a = px2 + (marks2.some((m) => m.x === px2) ? 9 : 4);
        for (const m of marks2.filter((q) => q.x > px2)) {
          over += dashes(a, m.x - m.r - 4, b, { line: "var(--late)", w: 6 });
          a = m.x + m.r + 4;
        }
      }
      over += marks2.map((m) => milestone(m === pace && red2 ? "late" : "forecast", m.x, b, m.r)).join("");
    });
    post2(bars.at(-1) + 22);
    return frame({ w, h: small3 ? y - 11 : Math.max(y - (wide2 ? 22 : 24), bars.at(-1) + 24), svg, over, labels });
  }

  // pages/src/report.mjs
  var seen = (key2 = "sees", state = "risk") => {
    const [who, word2] = FORMS.report.forms[key2].say({ status: "risk" })[env.rtl ? 1 : 0];
    return [who, `<span style="display:flex;align-items:center;gap:.28em">${stone(state, phone() ? 1.7 : 2.7)}${word2}</span>`];
  };
  var small2 = phone;
  var quiet2 = (words3) => `<span class="mute">${words3}</span>`;
  var told = (what, over, by, basis3, short2) => {
    const says = `${over ? lateOn(`${what}${by ? L(`, ${by[0]}`, `، ${by[1]}`) : ""}`) : `<b class="b nb">${what}</b>`}`;
    return `${says} ${quiet2(L(basis3[0], short2 ? "إن سار الباقي حسب الخطة" : basis3[1]))}`;
  };
  var LANES = () => {
    const n = between(GOLIVE.due, GOLIVE.plan);
    const by = [`${days(n)} late`, `متأخر ${daysOf(n)}`];
    const rest = ["if the rest goes to plan", "إذا سار باقي العمل وفق الخطة"];
    return [
      { name: L("Time", "الوقت"), promise: date(GOLIVE.due), used: 59 / 233, usedWords: L(`${percent(25)} used`, `مضى ${percent(25)}`), plan: 259 / 233, pace: 332 / 233, big: date(GOLIVE.pace), say: `${lateOn(L("99 days late", "متأخر 99 يومًا"))} ${L("at the pace so far", "بالوتيرة الحالية")}`, also: told(date(GOLIVE.plan), true, by, rest), alsoShort: told(shortDate(GOLIVE.plan), true, by, rest, true) },
      { name: L("Money", "المال"), promise: L("SAR 3.6M", "3.6 مليون ريال"), used: 406500 / 36e5, usedWords: L(`${percent(11)} · SAR 406,500 spent to 28 February`, `${percent(11)} · صُرف 406,500 ريال حتى 28 فبراير`), usedShort: L("SAR 406,500 spent to 28 February", "صُرف 406,500 ريال حتى 28 فبراير"), plan: 3632100 / 36e5, pace: 390865385e-2 / 36e5, big: million(3.91), say: `${lateOn(L("SAR 308,654 over", "تجاوز 308,654 ريالًا"))} ${L("at the cost so far", "بمعدل الإنفاق الحالي")}`, also: told(million(3.63), true, null, ["if the rest is on budget", "إن جرى الباقي وفق الميزانية"]) },
      { name: L("Work", "العمل"), promise: L("All of it", "كله"), used: 374400 / 36e5, usedWords: L("SAR 374,400 worth", "بقيمة 374,400 ريال"), plan: 0, pace: 0, big: L(`${percent(10)} done`, `اكتمل ${percent(10)}`), sayShort: "", say: quiet2(L("counted at its budget", "محسوبًا بميزانيته")) }
    ];
  };
  var ONTIME = "2027-08-24";
  var TRACK = () => [
    { name: L("Time", "الوقت"), promise: date(GOLIVE.due), used: 59 / 233, usedWords: L(`${percent(25)} used`, `مضى ${percent(25)}`), plan: 224 / 233, pace: 226 / 233, big: date(ONTIME), say: `<b class="b nb">${L("7 days early", "قبل موعده بـ7 أيام")}</b> ${L("at the pace so far", "بالوتيرة الحالية")}`, also: told(date("2027-08-22"), false, null, ["if the rest goes to plan", "إذا سار باقي العمل وفق الخطة"]), alsoShort: told(shortDate("2027-08-22"), false, null, ["if the rest goes to plan", ""], true) },
    { name: L("Money", "المال"), promise: L("SAR 3.6M", "3.6 مليون ريال"), used: 406500 / 36e5, usedWords: L(`${percent(11)} · SAR 406,500 spent to 28 February`, `${percent(11)} · صُرف 406,500 ريال حتى 28 فبراير`), usedShort: L("SAR 406,500 spent to 28 February", "صُرف 406,500 ريال حتى 28 فبراير"), plan: 3593110 / 36e5, pace: 3.54 / 3.6, big: million(3.54), say: `<b class="b nb">${L("SAR 60,000 under", "أقل من الميزانية بـ60,000 ريال")}</b> ${L("at the cost so far", "بمعدل الإنفاق الحالي")}`, also: told(million(3.59), false, null, ["if the rest is on budget", "إن جرى الباقي وفق الميزانية"]) },
    { name: L("Work", "العمل"), promise: L("All of it", "كله"), used: 413390 / 36e5, usedWords: L("SAR 413,390 worth", "بقيمة 413,390 ريالًا"), plan: 0, pace: 0, big: L(`${percent(11)} done`, `اكتمل ${percent(11)}`), sayShort: "", say: quiet2(L("counted at its budget", "محسوبًا بميزانيته")) }
  ];
  var EARLY2 = () => [{ name: L("Time", "الوقت"), promise: date(GOLIVE.due), used: 1 / 233, usedWords: L("1 day used of 233", "مضى يوم واحد من 233"), plan: 0, pace: 0, big: L("No forecast yet", "لا توقّع بعد"), say: quiet2(L("it starts after four weeks of work", "يبدأ بعد أربعة أسابيع عمل")) }];
  var HEALTH = () => [
    [L("Schedule", "الجدول الزمني"), ["late", "late", "risk", "risk", "done", "none"], L("1 contract date missed, 5 more expected to be missed", "فات موعد واحد في العقد، ويُتوقع أن تفوت 5 أخرى")],
    [L("Stakeholders", "أصحاب المصلحة"), ["risk", "risk", "risk", "none", "none"], L("Nothing recorded from Qamar since 17 February", "لا شيء مسجّل من العميل منذ 17 فبراير")],
    [L("Risk", "المخاطر"), ["late", "risk", "done", "none"], L("2 assumptions past the date to check them", "افتراضان تجاوزا موعد التحقق")],
    [L("Finance", "المالية"), ["late", "done", "done", "done"], L("Over the budget at the cost so far", "تجاوز للميزانية بمعدل الإنفاق الحالي")],
    [L("Resources", "الموارد"), ["risk", "done", "none"], L("More work planned than a full week holds", "العمل المخطط أكثر مما يتسع له الأسبوع")],
    [L("Scope", "النطاق"), ["risk", "done", "none"], L("5 deliverables without acceptance criteria", "5 مُخرَجات بلا معايير قبول")],
    [L("Governance", "الحوكمة"), ["done", "done"], L("Fine", "سليمة")]
  ];
  var checks = (st) => {
    const of = { late: [["missed or over", "missed or over"], ["فحص فات موعده", "فحصان فات موعدهما", "فحوص فات موعدها", "فحصًا فات موعدها"]], risk: [["needs attention", "need attention"], ["فحص بحاجة إلى انتباه", "فحصان بحاجة إلى انتباه", "فحوص بحاجة إلى انتباه", "فحصًا بحاجة إلى انتباه"]], done: [["fine", "fine"], ["فحص سليم", "فحصان سليمان", "فحوص سليمة", "فحصًا سليمًا"]], none: [["with no data", "with no data"], ["فحص بلا بيانات", "فحصان بلا بيانات", "فحوص بلا بيانات", "فحصًا بلا بيانات"]] };
    return Object.keys(of).filter((k) => st.includes(k)).map((k) => count(st.filter((x) => x === k).length, ...of[k])).join(L(", ", "، و"));
  };
  var STAGES = () => [[L("Starting up", "الانطلاق"), 2, 5], [L("Planning", "التخطيط"), 0, 6], [L("Delivering", "التسليم"), 2, 4], [L("Closing", "الإغلاق"), 0, 4]];
  var ASKED = () => DECISIONS.map((d) => [d.due, d.name]);
  var KINDS3 = () => [["weekly", L("Weekly status", "تقرير الحالة الأسبوعي")], ["monthly", L("Monthly report", "التقرير الشهري")], ["steering", L("Steering committee pack", "ملف اللجنة التوجيهية")], ["sponsor", L("Sponsor one-page summary", "ملخّص الراعي في صفحة واحدة")], ["client", L("Client progress report", "تقرير التقدّم للعميل")], ["closing", L("Milestone and closure report", "تقرير المَعلَم والإغلاق")]];
  var kindName = (id) => KINDS3().find(([k]) => k === id)[1];
  var NEED = () => L("Choose what it is first", "يلزم اختيار نوعه أولًا");
  var writing = (s2) => () => panel({
    title: L("New report", "تقرير جديد"),
    body: `${tries("kind", KINDS3(), s2.kind)}<h3 class="t-body b" style="margin:28px 0 10px">${L("Language", "اللغة")}</h3>${answers("tongue", [["en", L("English", "الإنجليزية")], ["ar", L("Arabic", "العربية")], ["both", L("Both", "كلتاهما")]], s2.tongue, { label: L("Language", "اللغة") })}`,
    foot: `${s2.need && !s2.kind ? `<p class="t-note latew b" style="margin-bottom:10px">${NEED()}</p>` : ""}${go(L("Prepare the report", "إعداد التقرير"), "prepare", { wide: true })}<p class="t-small mute" style="margin-top:12px">${L("Written from the plan as it stands on 10 March. You read it before anyone else does.", "يُكتب من الخطة كما هي في 10 مارس، ولا يصل إلى أحد قبل قراءتك له.")}</p>`
  });
  function render3(s2) {
    if (s2.first) return firstDay4(s2);
    const wide2 = env.wide;
    const small3 = phone();
    const tall2 = small3 && (env.scale > 1.1 || narrow());
    const side2 = (pad) => wide2 ? ` style="padding-inline-start:${pad}px"` : ` style="grid-column:1/-1;margin-top:44px"`;
    const full = wide2 ? "" : ' style="grid-column:1/-1"';
    return `<section class="wrap"><div class="in">${small3 ? "" : `<header class="mast"><span class="t-body b">${L("Report", "التقارير")}</span><span class="end t-note mute">${L("Updated 10 March, 09:00", "حُدِّث في 10 مارس، 09:00")}</span></header>`}
    <div${small3 ? ' style="margin-top:8px"' : ""}>${lead(s2.track ? seen("track", "done") : seen())}
      <p class="t-body mute" style="margin-top:8px;max-width:760px">${s2.track ? L("Both forecasts for go-live and for money are inside what was promised.", "التوقّعان لموعد التشغيل وللتكلفة ضمن ما التُزم به.") : L("Since 8 March. Off track from 24 March, unless go-live at the pace so far comes back to 31 August.", "منذ 8 مارس. ويصبح خارج المسار من 24 مارس ما لم يرجع موعد التشغيل بالوتيرة الحالية إلى 31 أغسطس.")}</p></div>
    <div data-draw="post" style="margin-top:${small3 ? 8 : 28}px"></div>
    <div class="acts" style="margin-top:${small3 ? 14 : 20}px">${s2.made ? `<span class="acts">${done(L(`${kindName(s2.made)}, being prepared`, `${kindName(s2.made)}، قيد الإعداد`), "stop", "write prepare")}</span>` : go(L("Write a report", "كتابة تقرير"), "write", { wide: small3 })}${act(L("What the sponsor sees", "ما يراه الراعي"), "#", { sm: small3 })}${act(L("How this is worked out", "طريقة الحساب"), "sums", { open: !!s2.sums, opens: "sums", sm: small3 })}</div>${s2.sums ? sums2() : ""}</div></section>${s2.track ? "" : `
  <section class="wrap band" style="margin-top:${wide2 ? 48 : 40}px"><div class="in cols"><div class="c6"${full}><header class="hd"><div class="who">${face(PEOPLE.omar[0], "us", "medium")}<h2 class="t-title">${L("2 decisions wait for Omar", "قراران بانتظار الراعي")}</h2></div></header><ul class="rows" style="margin-top:12px">${ASKED().map(([d, w]) => `<li><a class="row by" href="#"><span class="when nm nb">${shortDate(d)}</span><span class="grow"><span class="two" data-lines="9" style="font-weight:500">${typed(w)}</span></span>${caret()}</a></li>`).join("")}</ul></div>
    <div class="c6 owed"${side2(14)}>${question({ ...reportsQuestion(), stack: small3, chosen: s2.reports, size: "t-title" })}</div></div></section>
  <section class="wrap sec"><div class="in cols"><div class="c7"${full}>${head(L("6 of 7 areas need attention", "6 من 7 مجالات بحاجة إلى انتباه"), act(L("Project health", "صحة المشروع"), "#"))}
      <ul class="rows" style="margin-top:8px">${HEALTH().map(([n, st, w]) => `<li><a class="row hl" href="#"><span class="nm">${n}</span><span class="stn">${stones(st, { alt: checks(st) })}</span><span class="grow t-note mute">${w}</span>${caret()}</a></li>`).join("")}</ul>
      ${key([["late", L("missed or over", "فات أو تجاوز")], ["risk", L("needs attention", "بحاجة إلى انتباه")], ["done", L("fine", "سليم")], ["none", L("no data", "بلا بيانات")]])}</div>
    <div class="c5"${side2(40)}>${head(L("Starting up, first of 4", "الانطلاق، المرحلة الأولى من 4"), act(L("Stages", "المراحل"), "#"))}
      <ul class="rows" style="margin-top:8px">${STAGES().map(([n, a, b], i) => `<li><a class="row" href="#"${i ? "" : ' aria-current="step"'} style="${tall2 ? "flex-wrap:wrap;gap:4px 12px;padding-block:12px" : "gap:16px"}"><span class="grow nm" style="${tall2 ? "flex-basis:100%" : "min-width:min-content"}${i ? ";font-weight:500" : ""}">${n}</span>${stones([...Array(a).fill("done"), ...Array(b - a).fill("open")], { alt: "" })}<span class="t-note mute nb"${tall2 ? "" : ` style="width:${env.rtl ? 6 : 5.25}rem;text-align:end"`}>${L(`${a} of ${b} ready`, `${a} من ${b} جاهزة`)}</span></a></li>`).join("")}</ul></div></div></section>`}`;
  }
  var firstDay4 = (s2) => `<section class="wrap"><div class="in">${phone() ? "" : `<header class="mast"><span class="t-body b">${L("Report", "التقارير")}</span></header>`}
    <div${phone() ? ' style="margin-top:8px"' : ""}>${lead(FORMS.report.forms.none.say({})[env.rtl ? 1 : 0])}<p class="t-body mute" style="margin-top:8px;max-width:640px">${L("The sponsor sees no status yet. Money and work join this line once there is a Schedule and a budget.", "لا يرى الراعي أي حالة بعد. وينضم المال والعمل إلى هذا الخط بعد إعداد الجدول الزمني والميزانية.")}</p></div>
    <div data-draw="early" style="margin-top:${phone() ? 10 : 28}px"></div>
    <div class="acts" style="margin-top:${phone() ? 14 : 20}px">${s2.made ? `<span class="acts">${done(L(`${kindName(s2.made)}, being prepared`, `${kindName(s2.made)}، قيد الإعداد`), "stop", "write prepare")}</span>` : go(L("Write a report", "كتابة تقرير"), "write", { wide: phone() })}</div></div></section>
  <section class="wrap band" style="margin-top:${env.wide ? 56 : 40}px"><div class="in owed" style="max-width:760px;margin-inline:0">${question({ ...reportsQuestion(), stack: phone(), chosen: s2.reports, size: "t-title" })}</div></section>`;
  var sums2 = () => `<div id="sums" class="cols worked">${[
    [L("Time", "الوقت"), sum("142 × 50 ÷ 36.5", "194.5"), L("142 working days of work remain. 36.5 of the 50 planned by today are done. 195 working days from today end on {}.", "بقي 142 يوم عمل، وأُنجز 36.5 من 50 يومًا كانت مخططة حتى اليوم. أي 195 يوم عمل من اليوم، تنتهي في {}.").replace("{}", lateOn(date(GOLIVE.pace)))],
    [L("Money", "المال"), sum("3,600,000 × 406,500 ÷ 374,400", "3,908,654"), L("The budget, times what was spent, over what that work was worth in the budget. Costs are entered up to 28 February.", "الميزانية مضروبة في المصروف، مقسومة على قيمة العمل المنجز في الميزانية. والتكاليف مُدخلة حتى 28 فبراير.")],
    [L("Work", "العمل"), sum("374,400 ÷ 3,600,000", "10.4%"), L("Each task counts as what the budget gives it, for the share of it that is done.", "تُحسب كل مهمة بما خُصّص لها في الميزانية، بقدر ما أُنجز منها.")]
  ].map(([h, f2, w]) => `<div class="c4"><h3 class="t-body b">${h}</h3>${f2}<p class="t-note mute">${w}</p></div>`).join("")}</div>`;
  var report_default = {
    title: ["Report", "التقارير"],
    state: (o) => ({ sums: o.state === "sums", kind: null, tongue: "en", track: o.state === "track", first: o.state === "new", want: o.state }),
    frame: (s2) => ({ space: "report", ...s2.first ? { count: 1, early: true, drafts: 0, today: FIRST.today } : s2.track ? { count: 0, drafts: 0, met: true, golive: small2() ? L(`Go-live ${shortDate(ONTIME)} at the pace so far`, `التشغيل ${shortDate(ONTIME)} بالوتيرة الحالية`) : `<span>${L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`)}</span><span>${L(`${shortDate(ONTIME)} at the pace so far`, `${shortDate(ONTIME)} بالوتيرة الحالية`)}</span>` } : { count: 4 } }),
    render: render3,
    draw: { post: (w, s2) => post(w, { lanes: s2.track ? TRACK() : LANES(), grow: s2.g ?? 1 }), early: (w) => post(w, { lanes: EARLY2() }) },
    opens: (s2) => s2.want === "write" ? writing(s2) : null,
    on: {
      sums: (_, a) => {
        a.state.sums = !a.state.sums;
        a.render();
      },
      reports: (v, a) => {
        a.state.reports = v;
        a.render();
        a.tell(RECORDED());
      },
      write: (_, a, b) => a.open(writing(a.state), b),
      kind: (v, a) => {
        a.state.kind = v;
        a.render();
      },
      tongue: (v, a) => {
        a.state.tongue = v;
        a.render();
      },
      prepare: (_, a) => {
        if (!a.state.kind) {
          a.state.need = true;
          a.render();
          a.tell(NEED());
          return;
        }
        a.state.made = a.state.kind;
        a.close();
        a.render();
        a.land("prepare");
        a.tell(L(`${kindName(a.state.made)}, being prepared`, `${kindName(a.state.made)}، قيد الإعداد`));
      },
      stop: (_, a) => {
        a.state.made = null;
        a.render();
        a.land("write");
        a.tell(L("Undone", "تُراجع عنه"));
      }
    }
  };

  // kit/sheet.mjs
  var panel2 = (html, look, o = {}) => `<div class="spec ${look}" lang="${env.lang}" dir="${env.rtl ? "rtl" : "ltr"}" style="${roles(look)};${o.quiet ? "background:var(--quiet);--paper-here:var(--quiet)" : ""}">${html}</div>`;
  var both = (html, o = {}) => `<div class="both${o.wide ? " wide" : ""}">${panel2(html, "light", o)}${panel2(html, "dark", o)}</div>`;
  var part2 = (name, rule, body) => `<section class="part"><h3 class="t-name">${name}</h3><p class="t-note mute rule">${rule}</p>${body}</section>`;
  var chapter = (id, name, body) => `<section id="${id}"><h2 class="t-lead">${name}</h2>${body}</section>`;
  var rowOf = (items) => `<div class="specrow">${items.join("")}</div>`;
  var named = (html, words3, w) => `<figure${w ? ` style="width:${w}px"` : ""}>${html}<figcaption class="t-small mute">${words3}</figcaption></figure>`;
  var typeTable = () => {
    const words3 = { lead: ["8 December", "8 ديسمبر"], title: ["Changes tried", "تغييرات سبقت تجربتها"], name: ["Which date holds for testing?", "أي الموعدين هو المعتمد للاختبار؟"], body: ["Nothing recorded since 17 February.", "لا شيء مسجّل من العميل منذ 17 فبراير."], note: ["Dana Yassin · 50% done", "اكتمل 50% · والموعد 10 فبراير"], small: ["at the pace so far", "بالوتيرة الحالية"] };
    const sizes = (t, lang) => ["desktop", "tablet", "phone"].map((s2) => `${t[lang][s2][0]}/${t[lang][s2][1]}`).join(" · ");
    return Object.entries(type).map(([k, t]) => `<div class="typerow"><div><b class="b t-note">${k}</b><p class="t-small mute">${t.weight}</p></div>${["en", "ar"].map((lang, i) => {
      const [fs, lh, tr] = t[lang][env.size];
      return `<div lang="${lang}" dir="${i ? "rtl" : "ltr"}" style="text-align:start"><p class="spline" style="font-family:'${families[lang]}';font-size:${fs}px;line-height:${lh}px;letter-spacing:${tr}em;font-weight:${t.weight}">${words3[k][i]}</p><p class="t-small mute" lang="en" dir="ltr" style="text-align:${i ? "right" : "left"}">${sizes(t, lang)}${lang === "en" && t.en.desktop[2] ? ` · ${t.en.desktop[2]}em` : ""}</p></div>`;
    }).join("")}</div>`).join("");
  };
  var ROLE = { paper: "The page", quiet: "A band that changes the subject", raised: "A thing picked up, chosen or answered", fill: "A thing that can’t be pressed yet", ink: "Words and marks", mute: "The second thing said", planned: "Planned lines, dots and old traces", hair: "Lines between rows, months", control: "The edge of a control", late: "Marks past their date or over the budget", lateInk: "The words that go with them", risk: "A stone at risk", riskEdge: "Its edge", riskInk: "Its words", today: "Today", focus: "The keyboard’s place", accent: "The one action", accentHover: "The same, under a pointer", onAccent: "Words on it", accentInk: "Where you are, in the rail and tab bar", faceUs: "A face on our side", faceClient: "A face at the client", faceVendor: "A face at a vendor" };
  var swatches = (look) => panel2(`<ul class="sw">${Object.entries(ROLE).map(([k, w]) => `<li><i style="background:${color[look][k]}"></i><span class="grow"><b class="b">${k}</b><span class="mute" style="display:block">${w}</span></span><code>${color[look][k]}</code></li>`).join("")}</ul>`, look);
  var columnsPic = () => Object.entries(columns).map(([k, c]) => {
    const w = { desktop: 1440, railed: 1440, tablet: 820, phone: 390 }[k];
    const s2 = 0.42;
    const inner = Math.min(w - c.start - c.end, c.max);
    const n = k === "phone" ? 4 : 12;
    const cw = (inner - c.gutter * (n - 1)) / n;
    return `<figure><div class="colpic" style="width:${w * s2}px;height:150px"><i class="bar" style="inset-inline-start:${(k === "phone" ? 0 : 12) * s2}px;width:${k === "desktop" ? 236 * s2 : k === "phone" ? 0 : 84 * s2}px"></i>${Array.from({ length: n }, (_, i) => `<i style="inset-inline-start:${(c.start + i * (cw + c.gutter)) * s2}px;width:${cw * s2}px"></i>`).join("")}</div><figcaption class="t-small mute">${k === "railed" ? "desktop, sidebar folded" : k} ${w}: starts at ${c.start}, ends ${c.end} from the edge, ${c.gutter} between columns, bands ${bandPad[k] ?? bandPad.desktop} above and below</figcaption></figure>`;
  }).join("");
  var tickPic = (kind2, tone2, words3) => named(frame({ w: 130, h: 26, svg: ticks(0, 14, 0, 24, { kind: kind2, tone: tone2 }), labels: [] }), words3, 130);
  var barPic = (kind2, tone2, words3) => named(frame({ w: 130, h: 26, svg: bar(1, 128, 13, { kind: kind2, tone: tone2, h: 10 }), labels: [] }), words3, 130);
  var diaPic = (state, words3) => named(frame({ w: 40, h: 26, svg: milestone(state, 12, 13, 8), labels: [] }), words3, 84);
  var KINDS4 = { trouble: "Trouble", good: "Good news", clear: "Nothing to do", new: "A day old", little: "Too little data" };
  var formRows = () => Object.values(FORMS).map((p) => `<li><h4 class="t-name">${p.name}</h4><ul>${Object.values(p.forms).map((f2) => {
    const [[e, eu], [a, au]] = inBoth(f2);
    return `<li class="formrow"><div class="t-note mute"><b class="b" style="color:var(--ink)">${KINDS4[f2.kind]}</b><br>${f2.when}</div><p class="t-name" lang="en" dir="ltr">${e.join("<br>")}${eu ? `<span class="t-note mute" style="display:block">${eu}</span>` : ""}</p><p class="t-name" lang="ar" dir="rtl">${a.join("<br>")}${au ? `<span class="t-note mute" style="display:block;font-family:inherit">${au}</span>` : ""}</p></li>`;
  }).join("")}</ul></li>`).join("");
  var YES = () => [["yes", L("Yes, in writing", "نعم، كتابيًا")], ["no", L("Not yet", "ليس بعد")]];
  var TWO = () => [["15", `<span class="t-title nb">${date("2027-06-15")}</span><small>${L("Clause 4.3", "البند 4.3")}</small>`, "date"], ["22", `<span class="t-title nb">${date("2027-06-22")}</span><small>${L("Annex B, B.2", "الملحق B، البند B.2")}</small>`, "date"]];
  var draws = (name, o = {}) => both(`<div data-draw="${name}"${o.arg ? ` data-arg="${o.arg}"` : ""}></div>`, { wide: true, quiet: o.quiet });
  var shot = (size, w, h, s2, words3, pageOf = "today", more3 = "") => `<figure><div class="shot" style="width:${w * s2}px;height:${h * s2}px"><img src="../pictures/${pageOf}-${size}-${more3 ? "en" : env.lang}-light${more3}.png" alt="${words3}" width="${w * s2}"></div><figcaption class="t-small mute">${words3}</figcaption></figure>`;
  var countRows = () => `<table class="counts t-note"><tbody>${[(n) => lateWords(n), (n) => lateWords(-n), (n) => late(n), (n) => L(`${days(n)} later`, `أبعد ${byDays(n)}`), (n) => L(`${days(n)} sooner`, `أبكر ${byDays(n)}`), (n) => days(n), (n) => workingDays(n), (n) => before(n * 7)].map((say2) => `<tr>${[1, 2, 3, 11].map((n) => `<td>${say2(n)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  var SOME = (n) => L(`Task ${n}`, `المهمة ${n}`);
  var many = () => listPanel({ title: L("What waits on 12 late tasks", "ما ينتظر 12 مهمة متأخرة"), groups: [[L("Late", "متأخرة"), Array.from({ length: 12 }, (_, i) => ({ name: SOME(i + 1), state: "late", end: `<span class="latew">${late(28 - i)}</span>` }))], [L("Start after them", "تبدأ بعدها"), Array.from({ length: 60 }, (_, i) => ({ name: SOME(i + 13), end: date("2027-04-11", true) }))]] });
  var chainMany = (w) => chain(w, { today: "2027-03-10", late: Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, who: [["YK", "us"], ["DY", "us"]][i % 2], name: SOME(i + 1), plain: SOME(i + 1), note: L("60% done", "اكتمل 60%"), due: i % 2 ? "2027-02-10" : "2027-02-14", lateWords: late(i % 2 ? 28 : 24) })), then: [{ id: "r", who: ["SR", "client"], name: L("Client review", "مراجعة العميل"), lines: [L("10 working days", "10 أيام عمل")], short: L("10 working days", "10 أيام عمل") }], wait: { n: 60, words: [L("60 more", "60 التزامًا"), L("start after it", "تبدأ بعدها")] } });
  var slipMany = (w) => {
    const miles = [{ name: L("Start", "البداية"), due: "2027-01-17", done: true }, ...Array.from({ length: 12 }, (_, i) => ({ name: L(`Milestone ${i + 1}`, `المَعلَم ${i + 1}`), due: iso(day("2027-02-20") + i * 17) }))];
    return slip(w, { miles, dates: miles.slice(1).map((m, i) => [day(m.due) + 24, day(m.due) + 26 + i * 6]), start: "2027-01-10", today: "2027-03-10" });
  };
  var CASES = { early: [-12, -7], onday: [0, 0], five: [2, 5], eighteen: [9, 18], nopace: [4, null], noplan: null };
  var slipCase = (w, s2, { arg }) => {
    const at2 = CASES[arg];
    const met = !at2 || (at2[1] ?? at2[0]) < 8;
    const miles = MILESTONES.map((m, i) => ({ ...m, done: at2 ? m.done || met && i === 1 : false }));
    const open2 = miles.filter((m) => !m.done);
    return slip(w, { miles, start: "2027-01-10", today: at2 ? "2027-03-10" : "2027-01-11", dates: at2 && open2.map((m, i) => at2.map((n) => n === null ? null : day(m.due) + Math.round(n * (i + 1) / open2.length))) });
  };
  var caseWords = { early: "Seven days early at the pace so far: the lines rise, and the pace is ink.", onday: "On its day: three bases, one date, one label.", five: "Five days late: the labels stand apart, and a thin line leads each back to its diamond.", eighteen: "Eighteen days late.", nopace: "A plan and no pace yet, in the first four weeks of work.", noplan: "The first day: only the contract." };
  var thirty = (one) => Array.from({ length: 30 }, (_, i) => one(i, day("2027-02-01") + i * 7 % 40));
  var movesMany = (w) => moves(w, { rows: thirty((i, from) => Object.assign([SOME(i + 1), iso(from), iso(from + 14), iso(Math.max(day("2027-03-10"), from + 36)), iso(Math.max(day("2027-03-10"), from + 36) + 14)], { drives: i % 4 === 0 })), today: "2027-03-10", from: "2027-01-21", to: "2027-05-31" });
  var reachMany = (w) => cascade(w, { rows: thirty((i, from) => ({ name: SOME(i + 1), from: iso(from + 30), to: iso(from + 50), now: [iso(from + 65), iso(from + 85)], tried: null, drives: i % 4 === 0 })), today: "2027-03-10", from: "2027-02-01", to: "2027-07-01" });
  var page5 = {
    title: ["The kit", "العدّة"],
    bare: true,
    state: () => ({ l: 3, i: 4, hosting: void 0 }),
    render: () => `<main class="kit" lang="en" dir="ltr">
    <header><p class="t-body b">Almodeer house style</p><h1 class="t-lead">The kit</h1><p class="t-body mute" style="max-width:640px;margin-top:8px">Everything a page is made of, in light and dark. The rules are in <a href="../house-style.md" style="text-decoration:underline">house-style.md</a>; the values are in tokens.mjs. Add #ar to the address for the Arabic specimens.</p></header>

    ${chapter("type", "Type", part2("Six styles, two alphabets", "Desktop · tablet · phone, size over line height. Latin is Inter, Arabic is IBM Plex Sans Arabic and is never tracked. Nothing is under 13. With larger text the lead grows to 1.3 times and a title to 1.6; the rest grow as far as the reader asks.", typeTable()) + part2("Figures", "A figure takes the style of its place: lead, title or name, always 600, with tabular numerals only in columns. The unit stands with it, in the same colour. Only the large thing is larger than a title.", both(rowOf([named(`<span class="t-lead nb">${date("2027-12-08")}</span>`, "lead, once a page"), named(`<span class="t-title latew nb">${L("SAR 3.91M", "3.91 مليون ريال")}</span>`, "title, over the budget"), named(`<span class="t-title nb">${date("2027-06-15")}</span>`, "title, on a choice"), named('<span class="t-name num">13</span>', "name, in a row")]))) + part2("Counts", "Each phrase at one, two, three and eleven. Arabic says one and two as words and changes the noun after three and after eleven; the kit does it, never a page.", both(countRows())))}

    ${chapter("colour", "Colour", part2("Roles", "A role is a job. A drawing asks for “late”, never for red; every coloured mark also differs in shape or height and has its word.", `<div class="both">${swatches("light")}${swatches("dark")}</div>`) + part2("Height", "Lift is for a thing to pick up, choose or answer. Float is for bars, menus and Deputy. Nothing else has a shadow; in the dark a fine edge does the work.", both(rowOf(["lift", "float"].map((k) => named(`<i class="lifted" style="box-shadow:var(--${k})"></i>`, `${k}: ${elevation.light[k].map((x) => x.slice(1, 3).join("/")).join(", ")}`))))))}

    ${chapter("space", "Space", part2("Columns", "Twelve columns, four on a phone. The content stops at 1,560 and stands in the middle beyond that.", `<div class="specrow end">${columnsPic()}</div>`) + part2("Steps and corners", "A grid of four. Corners by size of thing.", `<div class="specrow end">${Object.values(space).map((n) => named(`<i class="step2" style="width:${n}px;height:${n}px"></i>`, n)).join("")}</div><div class="specrow end" style="margin-top:28px">${Object.entries(radius).filter(([k]) => k !== "pill").map(([k, n]) => named(`<i class="corner" style="border-top-left-radius:${n}px"></i>`, `${k} ${n}`)).join("")}</div>`))}

    ${chapter("marks", "Marks", part2("Faces", "A face is a person. Ours are neutral, you are ink, colour means another company. Sizes 64, 48, 40 on a phone, and 32.", both(rowOf([named(face("LH", "you", "large"), "you"), named(face("DY", "us", "large"), "our side"), named(face("SR", "client", "large"), "client"), named(face("RA", "vendor", "large"), "vendor"), named(face("SO", "us", "medium"), "48"), named(face("TH", "us", "small"), "32"), named(face("?", "none", "medium"), "nobody yet")]))) + part2("Stones", "A stone is a state, always beside its word. It lies when things are fine, sits up when they need attention, stands when they are late.", both(rowOf([["done", "Done, confirmed, on track"], ["open", "Open"], ["forecast", "Forecast"], ["risk", "At risk, needs attention"], ["late", "Late, off track, over"], ["none", "Nothing recorded"]].map(([k, w]) => named(stone(k, 2), w))))) + part2("Ticks and bars", `A tick is a day, up to ${marks.tick.most}; past that a bar with its months marked. Solid has happened, outline is planned, dashed is forecast.`, both(rowOf([tickPic("past", "var(--ink)", "days gone"), tickPic("past", "var(--late)", "days late"), tickPic("plan", "var(--planned)", "days planned"), tickPic("forecast", "var(--ink)", "days forecast"), barPic("past", "var(--ink)", "gone"), barPic("plan", "var(--ink)", "planned"), barPic("forecast", "var(--ink)", "forecast"), barPic("forecast", "var(--late)", "forecast, past the promise")]))) + part2("Diamonds", "A diamond is a milestone, as in the Schedule. Solid has been met, an outline is planned, four corners are a forecast, eight dots are the place it has left.", both(rowOf([diaPic("done", "met"), diaPic("open", "to come"), diaPic("forecast", "forecast"), diaPic("was", "its old place"), diaPic("late", "lands late")]))))}

    ${chapter("forms", "The large thing", part2("Its fixed forms", "For every page that is a brief. The first form that is true is shown. Two lines at most, 21 characters each, 24 in Arabic. On a tablet and a desktop two short lines stand on one.", `<ul class="forms">${formRows()}</ul>`))}

    ${chapter("drawings", "Drawings", part2("The chain of faces", "Who has it, what is late, what stands behind it. Point at a late task and what it holds stays lit. The small words under each drawing on this page are what a screen reader says of it, in its order.", draws("chain")) + part2("The chain with twelve late tasks and sixty waiting", `It names the ${most.late} that hold the most and counts the rest; past ${most.stones} the stones give way to the number. “Show as a list” holds them all.`, draws("chainMany")) + part2("The slip line", "Go-live is one truth, drawn large once, on Plan. The calendar runs across, days behind the contract run down. A contract date go-live waits for, but which doesn’t set its day, has a lane of its own that says how much room it has.", draws("slip")) + part2("The slip line, with a change tried", "Both lines bend. The old pace, the one the page’s large date comes from, stays as a grey trace with its date at the end.", draws("slip", { arg: "early" })) + part2("The slip line on a phone", "Standing up: the contract is the straight edge, lateness runs across, and each milestone has its words beside it.", both('<div data-draw="slip" style="max-width:350px"></div>')) + part2("The slip line on other days", "A day early goes up, a day late goes down. Go-live’s dates are placed together, so none ever lies on another; dates that fall on one day are written once. Red is only past the contract.", `<div class="both wide cases" data-two="1">${Object.keys(CASES).map((id, i) => panel2(`<p class="t-note mute" lang="en" dir="ltr" style="margin-bottom:14px">${caseWords[id]}</p><div data-draw="slipCase" data-arg="${id}"></div>`, i % 2 ? "dark" : "light")).join("")}</div><div class="both" data-two="1" style="margin-top:20px">${["early", "noplan"].map((id, i) => panel2(`<div data-draw="slipCase" data-arg="${id}" style="max-width:350px"></div>`, i ? "dark" : "light")).join("")}</div>`) + part2("The slip line with twelve contract dates", "Past seven it names the ones missed, the next one and the last. The others keep their diamonds and are named in the list.", draws("slipMany")) + part2("Go-live’s small line", "Everywhere else. It opens Plan. On a day the project is on track the pace’s line rises to the contract’s diamond and nothing in it is red.", both(`<div class="rowof" style="display:flex;flex-wrap:wrap;gap:28px 56px"><div style="width:216px">${goLine(196)}</div><div style="width:216px">${goLine(196, { met: true })}</div></div>`)) + part2("The post", "Report’s time, money and work, each as a share of its own promise, against one post. Both landings are drawn wherever they fall: red past the post, ink before it.", draws("post")) + part2("The post, on track", "Dates this project hasn’t had, to show the drawing on a good day.", draws("postTrack")) + part2("The cascade", "What a change of date does to the work behind it: a dotted diamond where a date was, a four-cornered one where it lands. Shown with a change tried: the layout is the same before and after, so only the marks and the dates move.", draws("reach")) + part2("The cascade with thirty tasks", `Eight rows, those that move go-live first, then one line that opens the list. On a phone the line takes the eighth row’s place.`, draws("reachMany") + `<div class="both" data-two="1" style="margin-top:20px">${panel2('<div data-draw="reachMany" style="max-width:350px"></div>', "light")}${panel2('<div data-draw="movesMany" style="max-width:350px"></div>', "dark")}</div>`) + part2("How far from a date", "One tick a day from a date the contract holds to where the work lands: once for each date where the contract holds two, or on past the first landing when something moves it.", `<div class="both" data-two="1">${panel2('<div data-draw="dates"></div>', "light")}${panel2('<div data-draw="holidays"></div>', "dark")}</div>`) + part2("The wait", "What an answer does to a promised date, if it comes in time and if it takes as long as last time. A blank says what it waits for; the bracket is what an answer in time saves.", draws("wait")) + part2("Work that moves", "Unfinished work planned before today, and where it goes. Each row has its name: beside its bar, or over it on a phone.", draws("moves")) + part2("Work that moves, with thirty tasks", "The same cap, and the same line under it.", draws("movesMany")) + part2("Two waits", "The days left and what it took last time, on one scale.", both('<div data-draw="waits" style="max-width:340px"></div>', { quiet: true })) + part2("Days to a date", "For a quiet day: the days to the next milestone, days off lowest.", draws("clear")) + part2("The day ruler", "A date is given by moving the days under one mark, by pressing a day, with the two buttons beside the date, or with the arrow keys. Only dates the app holds stand on it.", both('<div data-draw="ruler" class="ruler"></div>', { wide: true })))}

    ${chapter("controls", "Things to press", part2("Buttons", "One orange a page. Second and plain are ink. 44 high, 50 on a phone.", both(rowOf([named(go(L("Move 24 tasks", "نقل 24 مهمة"), "none"), "the one action"), named(second(L("Brief for the call", "إحاطة المكالمة"), "none"), "second"), named(act(L("Open the tasks", "فتح المهمتين"), "#"), "plain"), named(`<button class="btn" aria-disabled="true">${L("Send", "إرسال")}</button>`, "not yet: the reason stands beside it"), named(`<div class="acts">${done(L("24 tasks moved", "نُقلت 24 مهمة"), "none")}</div>`, "what it leaves behind")]))) + part2("From a button to a sent message", "The button is named by what comes out of it. When the draft is ready, “Read and send” takes its place in the same weight, with the way back beside it.", both(rowOf([named(`<div class="acts">${message({}, "k", L("Message to Salma", "رسالة إلى العميل"), second)}</div>`, "before"), named(`<div class="acts">${message({ drafted: { k: true } }, "k", "", second)}</div>`, "drafted"), named(`<div class="acts">${message({ sent: { k: true } }, "k", "", second)}</div>`, "sent")]))) + part2("Answers of equal weight", "One frame in equal parts, each with what it does. The chosen part turns ink.", both(answers("x", YES(), void 0, { label: "x" }) + `<div style="height:14px"></div>${answers("x", YES(), "yes", { label: "x" })}`)) + part2("Choices", "Things picked up: a date, a file, a reading of the contract. The chosen one has an ink edge and a tick.", both(choices("x", TWO(), "15", { label: "x" }), { quiet: true })) + part2("A choice that changes a drawing", "It stands beside the drawing, says what it does in dates, and lets go when pressed again. Only what moves a date has the ring; the others are plain rows with what a person can really do.", both(tries("x", [["a", L("Start the build work that does not wait on the review", "بدء أعمال البناء التي لا تنتظر المراجعة"), L("Go-live: 31 August if the rest goes to plan", "التشغيل: 31 أغسطس إذا سار باقي العمل وفق الخطة")]], "a", [[L("Raise the milestone with the sponsor now", "إبلاغ الراعي بتأخر المَعلَم الآن"), L("Moves no date", "لا يغيّر أي موعد"), act(L("Note to Omar", "مذكرة إلى الراعي"), "none", { sm: true })]]))) + part2("A question", "The question, the fact that makes it matter, its answers side by side, and where it stands in the document.", both(question({ id: "k", title: L("Which date holds for testing?", "أي الموعدين هو المعتمد للاختبار؟"), options: TWO(), sources: ["8.2"], note: L("30% of the fee rests on this release.", "يُطلق قبول هذا الإصدار 30% من الأتعاب.") }), { quiet: true })) + part2("Likelihood and impact", "A dot is a place it could stand, the stone is where it stands. Inside the stepped line it needs attention. No score and no filled area.", both(rating({ l: 3, i: 4 }))) + part2("Fields", "48 high. The label stands above; help stands below. An error says what to do, in red with its icon.", both(field(L("What we do about it", "ما الذي نفعله"), `<input value="${L("Ask for the written approval now", "طلب الموافقة الكتابية الآن")}">`, { help: L("One line is enough.", "يكفي سطر واحد.") }) + `<div style="height:18px"></div>${field(L("Review it on", "موعد المراجعة"), `<input value="${L("9 March", "9 مارس")}">`, { error: L("Choose a day from today on.", "المطلوب موعد من اليوم فصاعدًا.") })}`)) + part2("Filters", "Words with a line under the one that is on. A kind with nothing in it isn’t offered.", both(`<div class="seg"><button aria-pressed="true"><span>${L("All", "الكل")}</span></button><button aria-pressed="false"><span>${L("Risks", "المخاطر")}</span></button><button aria-pressed="false"><span>${L("Relied on", "ما نعتمد عليه")}</span></button></div>`)))}

    ${chapter("lists", "Lists", part2("Rows", "No box. A line between, 50 high at least, the whole row to press.", both(`<ul class="rows"><li><a class="row" href="#">${face(PEOPLE.sami[0], "us", "small")}<span class="grow"><span class="nm">${typed("Integrate with the hospital information system")}</span><span class="t-note mute">${typed("Sami Odeh")}</span></span>${caret()}</a></li>${[[13, L("contract dates to set", "موعدًا في العقد ينتظر التحديد")], [6, L("plans without a second opinion", "خطط بلا رأي ثانٍ")]].map(quietRow).join("")}</ul>`)) + part2("The open list", `Entries in groups that say when each one bites, on the grey. The open one is the white page itself. A group of more than ${FOLD} says how many it holds and shows the first ${FOLD}. What each stone means stands once, under the list.`, both(entries([[L("Past the date to check", "تجاوزت موعد التحقق"), [{ id: "a", name: "Test environments of the hospital information system are available when integration starts.", note: L("No owner · to check by 1 March", "بلا مسؤول · للتحقق بحلول 1 مارس"), state: "late", stateWords: "" }]], [L("In the next month", "خلال شهر"), [{ id: "b", name: "The production environment is late because hosting is not approved.", note: L("Approval needed by 15 March", "الموافقة مطلوبة بحلول 15 مارس"), state: "risk", stateWords: "" }]]], "b", "x") + key([["late", L("past its date", "تجاوز موعده")], ["risk", L("needs attention", "بحاجة إلى انتباه")], ["open", L("open", "مفتوح")]]), { quiet: true })) + part2("A drawing as a list", `The same names and dates, all of them, in the panel. A group past ${FOLD} folds; past twenty in all there is a field to find a name.`, both(`<div class="hold2 tall">${many()}</div>`, { quiet: true })) + part2("The strip", "One stone a matter. The number is the same on the page, in the sidebar and on the phone; a settled matter takes its stone with it.", both(`${strip(["late", "open", "open", "open"])}${strip(["late"])}`)) + part2("Private to you", "What only the project manager may see, on a page that may be read beside someone else. The row says nothing of what is there, not even how much, and it is closed again each time the page opens.", both(locked("none", false, ""))) + part2("A state, spelt out", "Stones in a row stand for things that can be counted, never for a share.", both(`${stones(["done", "done", "open", "open", "open"], { k: 1.4 })}<p class="t-note" style="margin-top:8px"><b class="b">${L("Starting up", "الانطلاق")}</b> <span class="mute">${L("2 of 5 ready", "2 من 5 جاهزة")}</span></p>`)))}

    ${chapter("states", "When a part can’t show itself", part2("Loading", "Blocks the size of what is coming, after 300 ms, so nothing moves when it arrives. They breathe between 60% and 100%; with reduced motion they stay still.", both(skeleton([["lead"], ["line"], ["draw", 120], ["rows", 2]]))) + part2("Didn’t load", "In the place of the part, and only there. Ink, not red: nothing of the person’s is late or wrong.", both(failed())) + part2("No connection", "One line at the top of the page for as long as it lasts.", both(offline())) + part2("Nothing in a list", "What belongs here, and the one way to start. On a brief the large thing says it instead.", both(empty(L("No changes tried yet. A change shows what it does to go-live, and nothing in the plan moves.", "لم تُجرَّب تغييرات بعد. تعرض التجربة أثر التغيير في موعد التشغيل من دون أي تعديل في الخطة."), L("Try a change", "تجربة تغيير"), "none"))) + part2("Not shared", "The same words whether it doesn’t exist or isn’t theirs.", both(shut())))}

    ${chapter("frame", "The frame", part2("Three frames", "A floating sidebar, a rail with names, and on a phone a page bar, a tab bar and Deputy. On a desktop the sidebar folds to the rail with its button or Ctrl \\. The deck is the phone’s own first screen.", `<div class="specrow attop">${shot("desktop", 1440, 900, 0.44, "Sidebar, 236 wide, from 1100")}${shot("desktop", 1440, 900, 0.44, "The same, folded: the rail, 84 wide", "plan", "-rail")}${shot("tablet", 820, 1180, 0.336, "Rail, 84 wide, from 700 to 1099")}${shot("phone", 390, 844, 0.47, "Page bar, tab bar and the deck, up to 699")}</div>`) + part2("Menus", "Opaque, 44 a row, from the button that asked.", both(`<div class="hold2">${menus().replaceAll(" hidden", "").replaceAll('id="projects"', "").replaceAll('id="account"', "")}</div>`, { quiet: true })) + part2("The words of the document", "A press on a clause opens what it says, with the part that matters marked by weight and a line.", both(`${src("7.1")}<div class="hold2" style="margin-top:14px">${clauseCard("7.1")}</div>`)) + part2("Deputy", "Its button has the brand’s edge of light and nothing else does. A dot says that something waits; how much is said inside. The panel grows from the button.", both(`<div style="max-width:236px;margin-bottom:20px"><button class="dep">${deputyStone(18)}<span>${L("Deputy", "النائب")}<i class="waits"></i></span><kbd dir="ltr">Ctrl J</kbd></button></div><div class="hold2 tall">${deputyPanel()}</div>`, { quiet: true })) + part2("A drafted message", "Deputy writes it, a person reads it, changes any word and sends it from their own email. It is in the contract’s language. While the panel holds the orange action, the page’s own stands back as an outline.", both(`<div class="hold2 tall">${draftPanel(LETTERS.questions())}</div>`, { quiet: true })))}

    ${chapter("movement", "Movement", part2("Times", "With reduced motion everything goes straight to its end; a panel fades in 150.", `<ul class="rows t-note">${[["Press", `${motion.press} ms, to ${motion.pressScale}`], ["A colour, an edge, a lane lighting", `${motion.quick} ms`], ["A menu, a panel, a row leaving", `${motion.standard} ms`], ["A card in the deck", `${motion.deck} ms, or the finger’s own speed`], ["The slip line or the cascade bending", `${motion.bend} ms. Its dates fade out first and fade in at the end`], ["The curve", motion.curve]].map(([a, b]) => `<li><div class="row"><span class="grow m5">${a}</span><span class="mute">${b}</span></div></li>`).join("")}</ul>`))}
    <footer class="t-note mute">${icon("LockSimple")}<span>Figures are the demo project’s, on Wednesday 10 March 2027.</span></footer></main>`,
    /** Under each drawing, what a screen reader says of it, in the order it says it. */
    after: () => {
      for (const box of document.querySelectorAll(".both:not([data-two]),.spec")) {
        if (box.matches(".spec") && box.parentElement.matches(".both") && !box.parentElement.dataset.two) continue;
        box.querySelector(":scope > .said, :scope + .said")?.remove();
        const host = box.querySelector("[data-draw]:not(.ruler) .draw");
        if (!host) continue;
        const words3 = [host.querySelector("svg")?.getAttribute("aria-label"), ...[...host.querySelectorAll(".lb:not([aria-hidden=true])")].map((e) => {
          const c = e.cloneNode(true);
          for (const x of c.querySelectorAll("[aria-hidden=true]")) x.remove();
          for (const b of c.querySelectorAll('span[style*="display:block"],br')) b.before(" ");
          return c.textContent.replace(/\s+/g, " ").trim();
        })].filter(Boolean);
        const p = document.createElement("p");
        p.className = "said t-small mute";
        p.lang = env.lang;
        p.dir = env.rtl ? "rtl" : "ltr";
        p.textContent = words3.join(" | ");
        if (box.matches("[data-two]>.spec")) box.append(p);
        else box.after(p);
      }
    },
    draw: {
      chain: (w) => today_default.draw.chain(w, {}),
      slip: (w, s2, d) => plan_default.draw.slip(w, { pick: d.arg ?? SCENARIOS[0].id }),
      post: (w) => report_default.draw.post(w, {}),
      postTrack: (w) => report_default.draw.post(w, { track: true }),
      slipCase,
      movesMany,
      reachMany,
      reach: (w) => rehearsal_default.draw.reach(w, { tried: "build", p: 1, t: 1 }),
      wait: (w) => hostingWait(w),
      moves: (w) => today_default.draw.moves(w, {}),
      chainMany,
      slipMany,
      dates: (w) => rehearsal_default.draw.dates(w, {}),
      holidays: (w) => rehearsal_default.draw.holidays(w, {}),
      waits: (w) => today_default.draw.waits(w, {}),
      clear: (w) => today_default.draw.clear(w, {}),
      ruler: (w) => risks_default.draw.ruler(w, { review: "2027-04-13" }),
      square: (w) => risks_default.draw.square(w, { l: 3, i: 4 })
    },
    on: { none: () => {
    }, x: () => {
    } }
  };
  var sheet_default = page5;

  // kit/app.mjs
  var options = () => {
    const o = {};
    for (const part3 of decodeURIComponent(location.hash.slice(1)).split(",").filter(Boolean)) {
      const [k, v = true] = part3.split("=");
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
  function run(page6) {
    const o = options();
    const root = document.documentElement;
    const state = { ...page6.state?.(o) ?? {} };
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
        host.innerHTML = page6.draw[host.dataset.draw](host.clientWidth, state, host.dataset);
        cut(host);
        dots2(host);
      }
    };
    function render4() {
      const at2 = options();
      if (at2.text) root.style.fontSize = `${Number(at2.text) * 100}%`;
      env.lang = at2.ar ? "ar" : "en";
      env.rtl = env.lang === "ar";
      env.width = innerWidth;
      env.size = sizeClass(innerWidth);
      env.scale = parseFloat(getComputedStyle(root).fontSize) / 16;
      env.look = at2.dark ? "dark" : "light";
      const choice = at2.rail ? "1" : kept.get();
      const apart2 = !!page6.folds?.(state);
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
      document.title = `${L(...page6.title)} · Qamar patient portal · Almodeer`;
      const p = { ...typeof page6.frame === "function" ? page6.frame(state) : page6.frame };
      p.drafts ??= DRAFTS + (page6.mine?.(state) ? 1 : 0);
      state.clear = !p.drafts;
      const held = document.activeElement;
      const focus = held?.dataset?.key;
      const inPanel = !!held?.closest?.(".panel");
      const y = scrollY;
      const stood = focus && !held.closest(".panel,.dock,.top,.side,.rail,.menu,.leaf") ? held.getBoundingClientRect().top : null;
      for (const el of document.querySelectorAll(".clip")) el.remove();
      place0.innerHTML = page6.bare ? page6.render(state) : shell(p, page6.render(state));
      fitLead(place0);
      kaf(place0);
      cut(place0);
      dots2(place0);
      drawAll();
      page6.after?.(state, api);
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
    function move(ms, step4, done2) {
      if (reduced.matches || o.still) {
        step4(1, 1);
        done2?.();
        return;
      }
      const t0 = performance.now();
      const tick2 = (t) => {
        const p = Math.min(1, (t - t0) / ms);
        step4(1 - (1 - p) ** 3, p);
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
    const api = { state, render: render4, drawAll, move, open: open2, close, land, tell };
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
      render4();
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
        render4();
        document.querySelector("[data-menu=account]")?.focus();
        return;
      }
      if (t.closest("[data-lang]")) {
        setHash({ ar: env.lang !== "ar" });
        render4();
        document.querySelector("[data-menu=account]")?.focus();
        return;
      }
      if (t.closest("[data-fold]")) {
        fold();
        return;
      }
      const dep = t.closest("[data-deputy]");
      if (dep) {
        open2(() => deputyPanel(page6.mine?.(state), state.clear), dep);
        return;
      }
      if (t.closest("[data-close]")) {
        close();
        return;
      }
      const more3 = t.closest("[data-more]");
      if (more3) {
        for (const li of more3.previousElementSibling.children) li.hidden = false;
        more3.previousElementSibling.children[FOLD].querySelector("a").focus();
        more3.remove();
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
          open2(() => listPanel(page6.lists[arg](state)), act2);
          return;
        }
        page6.on?.[name]?.(arg, api, act2);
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
      page6.on?.[name]?.(arg, api, f2);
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
        render4();
      } else page6.hold?.(state);
    });
    for (const [type2, fn] of Object.entries(page6.listen ?? {})) document.addEventListener(type2, (e) => fn(e, api));
    render4();
    Promise.all(["Inter", '"IBM Plex Sans Arabic"'].flatMap((f2) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f2}`, "aع")))).then(render4);
    if (page6.opens) {
      const m = page6.opens(state);
      if (m) {
        state.panel = m;
        render4();
      }
    }
  }

  // <stdin>
  run(sheet_default);
})();
