/* eslint-disable */ /* Built by docs/ui/kit/sheets-states/build.mjs; change the modules, not this file. */
(() => {
  // kit/lib/env.mjs
  var env = { lang: "en", rtl: false, size: "desktop", width: 1440, content: 1064, wide: true, look: "light", scale: 1, rail: false };
  var nameLines = () => env.scale >= 1.6 ? 4 : env.scale > 1.15 ? 3 : 2;
  var TOGETHER = /(\d) (?=(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|ريال|(?:or|أو) \d))|(Clause|البند|SAR|(?<=\d[ \u00a0])(?:or|أو)|(?<=Annex )B,|(?<=Annex\u00a0)B,) (?=[\dBM])|(Annex|الملحق) (?=[AB]\b)|(اكتمل|done|Done) (?=\d+%|\u2066)/g;
  var keep = (s) => typeof s === "string" ? s.replace(TOGETHER, (_, a, b, c, d) => `${a ?? b ?? c ?? d} `).replace(/What if…/g, "What if…").replace(/ماذا لو…/g, "ماذا لو…").replace(/Go-live/g, "Go-⁠live").replace(/go-live/g, "go-⁠live") : s;
  var L = (en, ar2) => keep(env.lang === "ar" ? ar2 : en);
  var phone = () => env.size === "phone";
  var narrow = () => phone() && env.width < 360;
  var esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  var typed = (s, lang = "en") => `<bdi lang="${lang}">${s}</bdi>`;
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
  var date = (s, short = false) => {
    const [y, m, d] = s.split("-").map(Number);
    return `${d} ${month(m - 1, short)}${y === 2027 ? "" : ` ${y}`}`;
  };
  var shortDate = (s) => date(s, true);
  var weekday = (s) => WEEK[env.lang][(/* @__PURE__ */ new Date(`${s}T00:00Z`)).getUTCDay()];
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
  var late = (n) => env.lang === "ar" ? `متأخرة ${daysOf(n)}` : `${days(n)} late`;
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
  var words = (key) => key === "lesson" ? L("Qamar lab results app", typed("Qamar lab results app")) : key === "D1" ? L("Dependency D1", "الاعتمادية <bdi>D1</bdi>") : /^M/.test(key) ? L(`Annex B, ${key}`, `الملحق B، <bdi>${key}</bdi>`) : /^B/.test(key) ? annex(key) : clause(key);
  var src = (key, text) => `<button class="src" data-src="${key}" aria-haspopup="dialog">${text ?? words(key)}</button>`;
  var clauseCard = (key) => {
    const [where, text, note2] = CLAUSES[key];
    const own2 = typeof where === "function";
    const place = own2 ? where() : typed(where);
    const end = key === "lesson" ? `<div class="acts" style="margin-top:6px">${[["Useful", "مفيد"], ["Make it a risk", "تحويله إلى خطر"], ["Not for this project", "لا يناسب هذا المشروع"]].map(([e, a]) => act(L(e, a), "none", { sm: true })).join("")}</div>` : own2 ? act(L("Open the dependency", "فتح الاعتمادية"), "#", { sm: true }) : act(L("Open the document", "فتح المستند"), "#", { sm: true });
    return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key).replace(/<[^>]+>/g, "")}"><p class="t-small mute">${words(key)} · ${place}</p><p class="quote${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:8px">${text}</p>${note2 ? `<p class="t-note mute" style="margin-top:8px">${note2()}</p>` : ""}${end}</div>`;
  };
  var answers = (name, items, chosen, o = {}) => `<div class="answers${o.stack ? " stack" : ""}${o.four ? " four" : ""}" role="group" aria-label="${o.label}">${items.map(([id, w, what]) => `<button aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}</span>${what ? `<small>${what}</small>` : ""}</button>`).join("")}</div>`;
  var lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(" ")}</h1>`;
  var pageName = (name, end = "") => phone() ? `<p class="named t-note"><span class="m5">${name}</span>${end ? `<span class="mute">${end}</span>` : ""}</p>` : "";
  var field = (labelText, input2, o = {}) => `<label style="display:block"><span class="t-note b" style="display:block;margin-bottom:6px">${labelText}</span><span class="field${o.error ? " bad" : ""}">${input2}${o.end ?? ""}</span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;

  // kit/tokens.mjs
  var layout = { phoneMax: 699, tabletMax: 1099 };
  var sizeClass = (width) => width <= layout.phoneMax ? "phone" : width <= layout.tabletMax ? "tablet" : "desktop";
  var wide = 900;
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
  var px = (n) => `${n}px`;
  var rem = (n, most2) => most2 ? `min(${n / 16}rem,${Number((n * most2).toFixed(2))}px)` : `${n / 16}rem`;
  var shadow = (list) => list.map(([x, y, b, c, s = 0]) => `${x}px ${y}px ${b}px ${s}px ${c}`).join(",");
  var kebab = (s) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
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
  var label = (s, y, html, { w = 160, a = "start", cls = "", id, lane, mid, silent, lands, tag } = {}) => {
    const left2 = a === "mid" ? s - w / 2 : a === "end" ? s - w : s;
    const kind = [a !== "start" && `at-${a}`, mid && "midway", lands && "lands", cls].filter(Boolean).join(" ");
    return `<div class="lb${kind ? ` ${kind}` : ""}"${id ? ` data-id="${id}"` : ""}${lane ? ` data-lane="${lane}"` : ""}${silent ? ' aria-hidden="true"' : ""}${tag ? ` ${tag}` : ""} style="inset-inline-start:${f(left2)}px;top:${f(y)}px;width:${f(w)}px;text-align:${a === "mid" ? "center" : a}"><div class="gr">${html}</div></div>`;
  };
  var layer = (w, h, inner, cls, said) => `<svg width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}"${[env.rtl && "turned", cls].some(Boolean) ? ` class="${[env.rtl && "turned", cls].filter(Boolean).join(" ")}"` : ""}${said ? ` role="img" aria-label="${said.replace(/"/g, "&quot;")}"` : ' aria-hidden="true"'}>${inner}</svg>`;
  var frame = ({ w, h, svg, over = "", labels = [], alt, step, down, show = 1 }) => `<div class="draw"${step ? ` data-step="${step.toFixed(4)}"` : ""}${down ? " data-down" : ""} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ""}">${layer(w, h, svg, "", alt)}${labels.join("")}${over ? layer(w, h, over, "over", "") : ""}</div>`;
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
    const parts = states.map((s) => {
      const w2 = stoneWidth(s) * k;
      const out = stoneAt(s, x + w2 / 2, foot, k);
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

  // kit/parts/panel.mjs
  var panel = ({ title, mark = "", body, foot = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>`;
  var FOLD = 10;
  var item = ({ name, note: note2, end, state, plain: plain2 }, i) => `<li${i >= FOLD ? " hidden" : ""} data-name="${plain2 ?? name.replace(/<[^>]+>/g, "")}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ""}<span class="grow"><span class="m5" style="display:block">${name}</span>${note2 ? `<span class="t-note mute" style="display:block">${note2}</span>` : ""}</span>${end ? `<span class="t-note end">${end}</span>` : ""}</a></li>`;
  var listPanel = ({ title, note: note2 = "", groups }) => {
    const all = groups.reduce((a, [, items]) => a + items.length, 0);
    return panel({ title, body: `${note2 ? `<p class="t-note mute" style="margin-bottom:12px">${note2}</p>` : ""}${all > 20 ? `<label class="field" style="margin-bottom:8px">${icon("MagnifyingGlass")}<input data-find placeholder="${L("Find a name", "البحث عن اسم")}" aria-label="${L("Find a name", "البحث عن اسم")}"></label>` : ""}${groups.map(([h, items, bare2]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare2 ? ` <span class="mute num">${items.length}</span>` : ""}</h3>` : ""}<ul class="rows">${items.map(item).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("")}` });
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
  var counting = (said, word, n) => `<span class="sr">${said}</span><span aria-hidden="true">${word}</span><span class="n num" data-count aria-hidden="true">${n}</span>`;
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
  function phoneBars({ space, count: count2, early, golive, band, back: back2, drafts }) {
    const live = golive ?? (early ? L(`Go-live ${shortDate(GOLIVE.due)} in the contract`, `التشغيل ${shortDate(GOLIVE.due)} في العقد`) : L(`Go-live <span class="latew">${shortDate(GOLIVE.pace)} at the pace so far</span>`, `التشغيل <span class="latew">${shortDate(GOLIVE.pace)} بالوتيرة الحالية</span>`));
    const large = env.scale >= 1.6 || narrow();
    return `<header class="top"${band ? ' style="--bar-bg:var(--quiet)"' : ""}>${back2 ? `<${back2[2] ? `button data-do="${back2[2]}" data-key="${back2[2]}"` : `a href="${href(back2[0])}"`} class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back2[1]}`, `العودة إلى ${back2[1]}`)}">${icon("CaretLeftBold", { flip: true })}</${back2[2] ? "button" : "a"}>` : ""}<button class="p" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><b>${typed(NAME)}${icon("CaretDownBold", { size: 12 })}</b>${large || !live ? "" : `<small>${live}</small>`}</button><button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face("LH", "you", "small")}</button></header>${large && live ? `<p class="live t-small mute"${band ? ' style="background:var(--quiet)"' : ""}>${live}</p>` : ""}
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
  function shell(page, body) {
    const p = { ...page, drafts: page.drafts ?? DRAFTS };
    const nav = env.size === "phone" ? phoneBars(p) : env.size === "tablet" || env.rail ? rail(p) : side(p);
    const [bars, dock] = env.size === "phone" ? nav.split('<div class="dock">') : [nav, ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock ? `<div class="dock">${dock}` : ""}${menus()}</div>`;
  }

  // kit/lib/measure.mjs
  var pen = () => pen.c ??= document.createElement("canvas").getContext("2d");
  var plain = (html) => html.replace(/<button class="src"[^>]*>(.*?)<\/button>/g, (_, w) => w.replace(/ /g, " ")).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
  var font = (size, weight, words2) => {
    const c = pen();
    c.font = `${weight} ${size * env.scale}px ${env.rtl && /[\u0600-\u06ff]/.test(words2) ? '"IBM Plex Sans Arabic",' : ""}Inter,sans-serif`;
    return c;
  };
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
      n.data.split(" · ").forEach((part, i) => {
        if (i) {
          const s = document.createElement("span");
          s.className = "sep";
          s.textContent = " · ";
          f2.append(s);
        }
        if (part) f2.append(part);
      });
      n.replaceWith(f2);
    }
    const near = (s, way) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      w.currentNode = s;
      if (way > 0) {
        w.nextNode();
        while (w.currentNode && !w.currentNode.data?.trim()) if (!w.nextNode()) return null;
      } else if (!w.previousNode()) return null;
      const n = w.currentNode;
      if (s.contains(n) && way > 0) {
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
    for (const s of root.querySelectorAll(".sep")) {
      const a = near(s, -1);
      const b = near(s, 1);
      if (a && b && b.top > a.bottom - 4) s.replaceWith(document.createElement("br"));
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

  // kit/draw/reach.mjs
  var rulerPitch = () => 12 * Math.max(1, env.scale * 0.8);
  var rulerRest = (w, today) => day(today) + Math.floor((w / 2 - 2) / rulerPitch());
  function ruler(w, { value, centre, today, notes = [] }) {
    const k = env.scale;
    const pitch = rulerPitch();
    const s = small();
    const y = s + 8 + 34;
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
        if (x + nw <= w) labels.push(label(x, y + 9 + s, `<span class="t-small mute nb">${name}</span>`, { w: nw }));
      }
      if (!isToday && new Date(d * 864e5).getUTCDay() === 0 && x < w - 9 * k && x > 11 * k) labels.push(label(x, y + 7, `<span class="t-small mute num">${Number(at2.slice(8))}</span>`, { w: 22 * k, a: "mid" }));
      if (note2) {
        const nw = widthOf(`${date(at2, true)} ${note2.words}`, { size: 13, weight: 600 }) + 10;
        labels.push(label(Math.max(0, Math.min(x, w - nw)), 0, `<span class="t-small nb"><b class="b">${date(at2, true)}</b> <span class="mute">${note2.words}</span></span>`, { w: Math.min(nw, w) }));
      }
      if (isToday) labels.push(label(x, 0, `<span class="t-small todayw b">${L("Today", "اليوم")}</span>`, { w: 60 * k, a: "start" }));
    }
    if (next - firstX > 60 * k) labels.push(label(Math.max(0, firstX), y + 9 + s, `<span class="t-small mute nb">${date(iso(first), true).split(" ")[1]}</span>`, { w: 60 * k }));
    if (value) svg += vline(mid, y - 34, y + 2, { line: "var(--ink)", w: 4, cap: "round" });
    return frame({ w, h: y + 9 + 2 * s, svg, labels });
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
  var sheet = ({ title, plain: plain2, mark = "", back: back2, sub = "", more, body, foot = "", cls = "" }) => `<div class="scrim" data-close></div><section class="panel ${cls}" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${(plain2 ?? title).replace(/<[^>]+>/g, "").replace(/"/g, "&quot;")}" tabindex="-1">${phone() ? '<i class="grab" aria-hidden="true"></i>' : ""}<header class="phd">${back2 ? `<button class="sq" style="margin:-10px;margin-inline-end:-4px" data-do="${back2[0]}" data-key="${back2[0]}" aria-label="${L(`Back to ${back2[1]}`, `العودة إلى ${back2[1]}`)}">${icon("CaretLeftBold", { flip: true })}</button>` : mark ? `<span class="pmk">${mark}</span>` : ""}<span class="grow"><h2 class="t-name" tabindex="-1">${title}</h2>${sub ? `<span class="t-note mute" style="display:block;margin-top:2px">${sub}</span>` : ""}</span>${more ? `<button class="sq" data-menu="more" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button>` : ""}<button class="sq x" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>${more ? `<div class="menu" id="more" role="menu" hidden>${more}</div>` : ""}`;
  var menuItem = (words2, to, ic2, cls = "") => `<button role="menuitem" class="${cls}" data-do="${to}" data-key="${to}">${ic2 ? icon(ic2) : ""}${words2}</button>`;
  var fold = (key, name, value, open, body = "") => `<div class="fold1"><button class="foldrow" data-do="fold:${key}" data-key="fold:${key}" aria-expanded="${!!open}"${open ? ` aria-controls="f-${key}"` : ""}><span class="m5">${name}</span><span class="t-note mute val">${open ? "" : value}</span>${icon("CaretDownBold", { size: 14, cls: open ? "up" : "" })}</button>${open ? `<div class="foldin" id="f-${key}">${body}</div>` : ""}</div>`;
  var seats = (name, all, chosen, label2, other) => `<div class="seats"><div role="radiogroup" aria-label="${label2}" style="display:contents">${all.map(([id, ini, who, side2 = "us"], i) => `<button role="radio" aria-checked="${chosen === id}" tabindex="${chosen === id || !chosen && i === 0 ? 0 : -1}" data-do="${name}:${id}" data-key="${name}:${id}" class="seat"><span class="ring1">${face(ini, side2 === "you" ? "us" : side2, "medium")}<span class="tk">${icon("CheckBold", { size: 11 })}</span></span><span class="t-small">${typed(who)}</span></button>`).join("")}</div>${other ? `<button class="seat" data-do="none"><span class="ring1"><span class="face more1" style="--s:48px">${icon("PlusBold", { size: 18 })}</span></span><span class="t-small">${other}</span></button>` : ""}</div>`;
  var several = (name, all, chosen, label2, other) => seats(name, all, null, label2, other).replace(/role="radiogroup"/, 'role="group"').replace(/role="radio" aria-checked="false" tabindex="-?\d" data-do="([^"]+):(\w+)"/g, (_, n, id) => `aria-pressed="${chosen.includes(id)}" data-do="${n}:${id}"`);
  var writing = ({ label: label2, hint, send, to = "none", ask, attach, name = "say" }) => `<label class="field wbox"><span class="sr">${label2}</span><textarea rows="1" data-write data-field="${name}" placeholder="${hint ?? label2}"${ask ? " data-ask" : ""}></textarea>${attach ? `<button class="sq" data-do="none" aria-label="${L("Attach a file or a photo", "إرفاق ملف أو صورة")}">${icon("Paperclip")}</button>` : ""}<button class="sq send" data-do="${to}" aria-label="${send}" aria-disabled="true">${icon("ArrowUpBold", { size: 18 })}</button></label>`;
  var notYet = (words2, why, o = {}) => `<button class="btn${o.wide ? " wide" : ""}" aria-disabled="true"${why ? ' aria-describedby="why"' : ""} data-do="${o.to ?? "none"}" data-key="${o.to ?? "notyet"}">${words2}</button>${why ? `<span class="t-note mute" id="why">${why}</span>` : ""}`;
  var area = (label2, value, o = {}) => `<label style="display:block">${label2 ? `<span class="t-note b" style="display:block;margin-bottom:6px">${label2}</span>` : ""}<span class="field area${o.error ? " bad" : ""}"><textarea rows="${o.rows ?? 2}" style="--rows:${o.rows ?? 2}"${attrs({ placeholder: o.hint, "data-field": o.name, "aria-label": label2 ? null : o.hint, "data-ask": o.first, lang: value ? "en" : null, dir: value ? "ltr" : null })}>${value ?? ""}</textarea></span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;
  var grows = (o) => env.scale >= 1.6 && o.value && !o.type && !o.own;
  var input = (o = {}) => grows(o) ? `<textarea rows="1" class="in1"${attrs({ placeholder: o.hint, "data-field": o.name, "aria-invalid": o.bad ? "true" : null, "aria-label": o.label, lang: "en", dir: "ltr", readonly: o.fixed })}>${o.value}</textarea>` : `<input${attrs({ value: o.value, placeholder: o.hint, "data-field": o.name, type: o.type, inputmode: o.mode, "aria-invalid": o.bad ? "true" : null, "aria-label": o.label, "data-ask": o.first, lang: o.value && !o.own ? "en" : null, dir: o.value && !o.own ? "ltr" : null, readonly: o.fixed, autocomplete: "off" })}>`;
  var FAR = 365;
  var FIRST = day(TODAY) + 1;
  var within = (n) => Math.min(day(TODAY) + FAR, Math.max(FIRST, n));
  var typedDay = (words2) => {
    const m = /(\d{1,2})\s+(\S+?)(?:\s+(\d{4}))?\s*$/.exec(words2.trim().replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    if (!m) return null;
    const at2 = Array.from({ length: 12 }, (_, i) => date(`2027-${String(i + 1).padStart(2, "0")}-01`).replace(/^\D*1\s*/, "").trim().toLowerCase()).findIndex((n) => n.startsWith(m[2].toLowerCase().slice(0, 9)) && m[2].length > 2);
    return at2 < 0 ? null : `${m[3] ?? TODAY.slice(0, 4)}-${String(at2 + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  };
  var saidDay = (v, first) => v ? `${weekday(v)} ${date(v)}` : first ?? L("No day yet", "بلا موعد");
  var givenDay = (s, key, { notes = [], w = inPanel(), label: label2, first } = {}) => {
    const typing2 = s[`${key}Typed`];
    const error = s[`${key}Wrong`] ? L("Give tomorrow or a later day", "يُختار الغد أو يوم بعده") : "";
    const v = s[key];
    const step = (by, words2, ic2, off) => `<button class="sq ring" data-do="dayby:${key}/${by}" data-key="${key}${by}" aria-label="${words2}"${off ? ' aria-disabled="true"' : ""}>${icon(ic2, { size: 16, flip: true })}</button>`;
    const under = error ? `<span class="latew" role="alert"><b class="b">${error}</b></span>` : v ? `${weekday(v)}${L(", ", "، ")}${L(`in ${days(between(TODAY, v))}`, `بعد ${daysOf(between(TODAY, v))}`)}` : L("Drag the days, or press one", "يُختار اليوم بالسحب أو بالضغط عليه");
    return `<div class="given"><div class="grow">${typing2 ? `<span class="field dayf${error ? " bad" : ""}">${input({ value: s.typed?.[key] ?? date(v ?? iso(FIRST)), name: key, label: label2, own: true, bad: !!error })}</span>` : `<button class="dayin t-title nb" data-do="typeday:${key}" data-key="typeday:${key}" aria-label="${saidDay(v, first)}. ${L("Type a date", "كتابة الموعد")}"${v ? "" : ' style="color:var(--mute)"'}>${v ? date(v) : first ?? L("No day yet", "بلا موعد")}</button>`}<p class="t-note mute">${under}</p></div>${step(-1, L("A day back", "يوم إلى الوراء"), "CaretLeftBold", !v || day(v) <= FIRST)}${step(1, L("A day on", "يوم إلى الأمام"), "CaretRightBold")}</div>
  <div class="ruler" data-ruler="${key}" tabindex="0" role="slider" aria-label="${label2}" aria-valuemin="1" aria-valuemax="${FAR}" aria-valuenow="${v ? between(TODAY, v) : 1}" aria-valuetext="${saidDay(v, first)}" data-key="ruler:${key}">${ruler(w, { value: v, centre: v ?? s[`${key}At`], today: TODAY, notes })}</div>
  <div class="acts">${act(typing2 ? L("Choose on the days", "الاختيار من الأيام") : L("Type a date", "كتابة الموعد"), typing2 ? `untype:${key}` : `typeday:${key}`, { sm: true })}</div>`;
  };
  var dayFrame = (s, key, label2, items) => {
    const v = s[key];
    const other = s[`${key}Other`] || v && !items.some(([d]) => d === v);
    return `${answers("dayis", [...items.map(([d, w]) => [`${key}/${d}`, w, d ? shortDate(d) : L("Nothing asks later", "بلا تذكير لاحق")]), [`${key}/other`, L("Another day", "يوم آخر"), other && v ? shortDate(v) : L("On the days", "من الأيام")]], other ? `${key}/other` : `${key}/${v ?? "-"}`, { four: true, label: label2 })}${other ? `<div style="margin-top:18px">${givenDay(s, key, { label: label2 })}</div>` : ""}`;
  };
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
  function left(w, { until, today = TODAY }) {
    const n = between(today, until);
    const s = small();
    const y = s + 34;
    const X = scale(day(today), day(until), 2, w - 10);
    let svg = "";
    const labels = [];
    for (let i = 1; i < n; i++) svg += vline(X.at(day(today) + i), y - (isOff(day(today) + i) ? 8 : 14), y, { line: "var(--ink)", w: 2 });
    const over = vline(2, y - 28, y + 2, { line: "var(--today)", w: 2.5, cap: "round" }) + vline(w - 10, y - 12, y, { line: "var(--planned)", w: 1.5 }) + milestone("open", w - 10, y - 20, 8);
    labels.push(label(0, 0, `<b class="t-small b todayw">${L("Today", "اليوم")}</b>`, { w: 70 * env.scale }), label(w, y + 8, `<b class="t-note b nb">${weekday(until)} ${date(until)}</b>`, { w: 190 * env.scale, a: "end" }));
    return frame({ w, h: y + 10 + note(), svg: hline(2, w - 10, y, { line: "var(--hair)", w: 1 }) + svg, over, labels, alt: L(`${days(n)} left, until ${weekday(until)} ${date(until)}`, `بقي ${daysOf(n)} حتى ${weekday(until)} ${date(until)}`) });
  }
  function lengths(w, { a, b, aWords, bWords, more }) {
    const room = widthOf(more, { size: 13, weight: 600 }) + 14;
    const p = Math.min(10, (w - room - 4) / b);
    const s = note();
    const labels = [];
    let svg = "";
    let y = s + 20;
    labels.push(label(0, 0, `<span class="t-note"><b class="b num">${a}</b> ${aWords}</span>`, { w }));
    svg += ticks(0, a, 1, y, { pitch: p, kind: "plan" });
    y += 16;
    labels.push(label(0, y, `<span class="t-note"><b class="b num">${b}</b> ${bWords}</span>`, { w }));
    y += s + 20;
    svg += ticks(0, a, 1, y, { pitch: p, kind: "plan" }) + ticks(0, b - a, 1 + a * p, y, { pitch: p, kind: "day" });
    labels.push(label(1 + b * p + 4, y - 7, `<b class="t-small b nb">${more}</b>`, { w: room, mid: true }));
    return frame({ w, h: y + 4, svg, labels });
  }
  function since(w, { made, aim, aimWords, today = TODAY }) {
    const X = scale(day(made), day(today), 8, w - 3);
    const n = note();
    const y = n + 26;
    const labels = [];
    let svg = "";
    let over = "";
    const xm = 8;
    const xa = X.at(day(aim));
    const xt = X.at(day(today));
    svg += path(`M${xm + 9} ${y - 4}H${xa - 10}`, { line: "var(--planned)", w: 1.5 }) + lost(xa + 6, xt, between(aim, today), y);
    over += milestone("done", xm, y - 4, 7) + milestone("open", xa, y - 4, 7.5) + vline(xt, y - 24, y + 6, { line: "var(--today)", w: 2.5, cap: "round" });
    const aw = Math.max(widthOf(aimWords, { size: 14 }), 60) + 12;
    const tight = xa - aw / 2 < 96 * env.scale;
    const at2 = tight ? Math.max(92 * env.scale, xa - 24) : xa;
    const ax = tight ? "start" : "mid";
    labels.push(label(0, y + 14, `<b class="t-note b">${shortDate(made)}</b><br><span class="t-note mute">${L("Decided", "يوم القرار")}</span>`, { w: 84 * env.scale }), label(at2, y + 14, `<b class="t-note b">${shortDate(aim)}</b><br><span class="t-note mute">${aimWords}</span>`, { w: Math.min(aw, tight ? w - at2 : aw), a: ax }), label(w, 0, `<b class="t-note b todayw">${L("Today", "اليوم")}</b>`, { w: 90, a: "end" }));
    return frame({ w, h: y + 16 + 2 * n + (w < 420 ? n : 0), svg, over, labels, alt: L(`Decided ${date(made)}. ${days(between(aim, today))} have passed since ${date(aim)}`, `تقرّر في ${date(made)}، ومضى ${daysOf(between(aim, today))} على ${date(aim)}`) });
  }
  function projectLine(w, { start, due, likely, cal, today = TODAY }) {
    const X = scale(day(cal[0]), day(cal[1]), 1, w - 8);
    const c = X.at(day(due));
    const l = X.at(day(likely));
    const xt = X.at(day(today));
    const over = l > c;
    const y = 11;
    const g = path(`M${xt} ${y}H${over ? c - 6 : l - 7}`, { line: "var(--planned)", w: 1.5 }) + (over ? path(`M${c + 8} ${y}H${l - 8}`, { line: "var(--late)", w: 2.5, dash: "5 4" }) : path(`M${l + 7} ${y}H${c - 7}`, { line: "var(--planned)", w: 1.5 })) + bar(X.at(day(start)), xt, y, { h: 5 }) + landing(l, y, { r: 5.5, w: 1.75, tone: over ? "var(--late)" : "var(--ink)" }) + milestone("open", c, y, 5.5) + vline(xt, 1, 21, { line: "var(--today)", w: 2.5, cap: "round" });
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
    const row = (on, words2, attr, lang) => `<button role="menuitemradio" aria-checked="${on}" ${on ? 'data-do="none"' : attr}${lang ? ` lang="${lang}"` : ""}><span class="grow">${words2}</span>${on ? icon("CheckBold", { size: 14 }) : ""}</button>`;
    const part = (label2, rows) => `<div role="group" aria-label="${label2}"><p class="t-small mute mhead">${label2}</p>${rows.join("")}</div>`;
    return `<div class="menu" id="account" role="menu" aria-label="${name}" hidden><div class="mwho"><b class="b">${typed(name)}</b><span class="t-small mute">${typed(mail)}</span></div><hr>
  ${part(L("Appearance", "المظهر"), looks().map(([k, words2]) => row(env.look === k, words2, k === "auto" ? 'data-do="none"' : "data-look")))}<hr>${part(L("Language", "اللغة"), [row(env.lang === "en", "English", "data-lang", "en"), row(env.lang === "ar", "العربية", "data-lang", "ar")])}<hr>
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
  function deputy(s) {
    const drafts = WAIT();
    const open = drafts.find((d) => d.id === s.draft);
    const settled2 = s.settled ?? {};
    if (open) {
      const was = settled2[open.id];
      return sheet({
        title: open.kind,
        cls: "dp",
        back: ["draft", L("Deputy", "النائب")],
        body: `${s.editing ? area("", open.words, { rows: 4, hint: L("The words", "النص"), name: "draftwords" }) : `<button class="dwords" data-do="edit" data-key="edit"><span class="sr">${L("Change the words", "تعديل النص")}: </span><span class="t-name" lang="en" dir="ltr">${keep(open.words)}</span>${icon("PencilSimple", { size: 18, cls: "mute" })}</button>`}
      <div class="proof"><p class="t-note mute">${L("From", "من")} ${open.by}</p>${open.quote ? `<p class="quote said1" lang="en" dir="ltr">${open.quote}</p>` : ""}</div>${open.facts().map(([a, b]) => `<div class="fact1"><span class="t-note mute">${a}</span><button class="val1" data-do="none"><span class="m5">${b}</span>${icon("CaretDownBold", { size: 12, cls: "mute" })}</button></div>`).join("")}`,
        foot: was ? `<div class="acts">${done(was === "yes" ? L(`Recorded as ${open.as}`, `سُجّلت بوصفها ${open.as}`) : L("Set aside", "استُبعدت"), `unsettle:${open.id}`, `settle:${open.id}/yes settle:${open.id}/no`)}</div>${nextOf(drafts, settled2, open)}` : `<div class="acts">${go(L(`Record as ${open.as}`, `تسجيلها ${open.as}`), `settle:${open.id}/yes`)}${act(L("Set aside", "استبعادها"), `settle:${open.id}/no`)}</div><p class="t-small mute">${L("Deputy drafted this. You record it in your own name.", "صاغها النائب، وتُسجَّل باسمك.")}</p>`
      });
    }
    const left2 = drafts.filter((d) => !settled2[d.id]);
    const none = s.nothing || !left2.length;
    const n = none ? 0 : left2.length + 1;
    const car = icon("CaretRightBold", { size: 14, flip: true, cls: "car" });
    const most2 = 10;
    const list = none ? `<div class="calm">${stone("done")}<p class="t-body m5">${L("Nothing waits for you", "لا شيء ينتظرك")}</p></div>` : `<h3 class="t-note b">${L("Drafted for you", "ما أعدّه النائب لك")} <span class="num">${n}</span></h3><ul class="rows">${left2.slice(0, most2).map((d) => `<li><button class="row" data-do="draft:${d.id}" data-key="draft:${d.id}"><span class="grow"><span class="t-small mute" style="display:block">${d.kind}</span><span class="m5 dl" lang="en" dir="ltr">${keep(d.words)}</span></span>${car}</button></li>`).join("")}${left2.length > most2 ? `<li>${act(L(`${left2.length - most2} more`, `${left2.length - most2} غيرها`), "none", { sm: true })}</li>` : ""}<li><a class="row" href="#"><span class="grow"><span class="t-small mute" style="display:block">${L("Second opinion on the charter", "رأي ثانٍ في الميثاق")}</span><span class="m5" style="display:block">${L("3 points to answer", "3 ملاحظات بانتظار الرد")}</span></span>${car}</a></li></ul>`;
    const ask = `<section style="margin-top:26px"><h3 class="t-note b">${asks ? L("Ask about this page", "أسئلة عن هذه الصفحة") : L("Ask about the project", "أسئلة عن المشروع")}</h3><ul class="rows">${(asks ?? PROJECT_ASKS).map(([e, a]) => `<li><button class="row" data-do="find:ask"><span class="grow m5">${L(e, a)}</span>${car}</button></li>`).join("")}</ul></section>`;
    return sheet({ title: L("Deputy", "النائب"), cls: "dp", mark: deputyStone(22), body: `${list}${ask}
    <div style="margin-top:18px">${fold("log", L("What Deputy did", "ما أنجزه النائب"), L("Last today", "آخره اليوم"), s.fold?.log, `${LOG().map(([d, rows]) => `<h4 class="t-small mute">${d}</h4><ul class="rows log">${rows.map(([w, k]) => `<li class="t-note"><span class="grow">${w}</span>${k ? `<span class="mute" style="text-align:end">${k}</span>` : ""}</li>`).join("")}</ul>`).join("")}${act(L("All of it", "السجل كاملًا"), "#", { sm: true })}`)}</div>`, foot: askFoot() });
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
  var group = (h, items) => items.length ? `<section role="group" aria-label="${h}"><p class="t-note b hh" aria-hidden="true">${h}</p><ul role="none">${items.join("")}</ul></section>` : "";
  var ASKED = { en: "How long did Qamar take to approve hosting?", ar: "كم استغرق اعتماد Qamar لبيئة الاستضافة؟" };
  var REFUSED = { en: "Who on the team is the slowest?", ar: "من الأبطأ في الفريق؟" };
  var QUESTIONS = { ask: ASKED, refused: REFUSED };
  var isQuestion = (q) => /[?؟]\s*$/.test(q) || /^(who|what|when|which|how|why|كم|من|ما|متى|أي|كيف|لماذا|هل)\s/i.test(q);
  var askRow = (q, on) => hit(deputyStone(18), L(`Ask Deputy: ${typed(q, env.lang)}`, `سؤال النائب: ${typed(q, env.lang)}`), null, { on, do: "ask", end: phone() ? icon("CaretRightBold", { size: 14, flip: true, cls: "car" }) : `<kbd dir="ltr" class="keys">↵</kbd>` });
  var lateSaid = (n) => `<b class="b latew">${late(n)}</b>`;
  var needs = () => `<b class="b">${L("Needs attention", "بحاجة إلى انتباه")}</b>`;
  function results(s) {
    const q = (s.q ?? "").trim();
    if (s.answer) return `<section aria-label="${L("The answer", "الإجابة")}">${answer(s)}</section>`;
    const list = (html) => `<div role="listbox" id="found" aria-label="${L("Results", "النتائج")}">${html}</div>`;
    const kind = { risk: L("Risk <bdi>R1</bdi>", "خطر <bdi>R1</bdi>"), task: L("Task", "مهمة"), decision: L("Decision", "قرار") };
    if (!q) return list(`${group(L("Opened lately", "فُتح مؤخرًا"), [hit(stone("risk"), lit("The production environment is late because hosting is not approved."), [needs(), typed("Yousef Karim"), kind.risk], { on: true }), hit(stone("late"), lit("Write the solution design document"), [lateSaid(24), typed("Yousef Karim"), kind.task]), hit(ic("Scales"), lit("How do we run the client’s design review?"), [L("To look back on today", "للمراجعة اليوم"), kind.decision])])}
    ${group(L("Your last questions", "أسئلتك الأخيرة"), [hit(deputyStone(18), L("When is go-live due?", "ما موعد التشغيل في العقد؟"), [L("Asked today", "سؤال اليوم")], { do: "ask" })])}
    ${group(L("Do", "إجراءات"), [hit(ic("Warning"), L("Add a risk", "إضافة خطر"), null, { to: "add-risk.html" }), hit(ic("Scales"), L("Add a question to decide", "إضافة سؤال للبتّ فيه"), null, { to: "decision.html#state=add" }), hit(ic("UserPlus"), L("Invite someone", "دعوة شخص"), null, { to: "invite.html" }), hit(ic("ListBullets"), L("Every action", "كل الإجراءات"), [L("Add a task, a milestone or a document, prepare a meeting, and 8 more", "إضافة مهمة أو معلَم أو مستند، والتحضير لاجتماع، و8 إجراءات أخرى")])])}`);
    if (/^hosting/i.test(q)) return list(`${group(L("Records", "السجلات"), [hit(stone("risk"), lit("The production environment is late because hosting is not approved.", q), [needs(), typed("Yousef Karim"), kind.risk], { on: true, quiet: true }), hit(stone("risk"), lit("The client’s written approval of the hosting company.", q), [`${needs()}${L(", no owner", "، بلا مسؤول")}`, L(`needed by ${date("2027-03-15")}`, `مطلوبة بحلول ${date("2027-03-15")}`), L("Dependency <bdi>D1</bdi>", "اعتمادية <bdi>D1</bdi>")], { quiet: true }), hit(face("RA", "vendor", "small"), lit("Rami Aoun"), [L(`Account manager, ${lit("Bayan Hosting", q)}`, `مدير الحساب، ${lit("Bayan Hosting", q)}`)]), hit(ic("Buildings"), lit("Bayan Hosting", q), [L("Company", "شركة")], { quiet: true })])}
    ${group(L("In the documents", "في المستندات"), [hit(ic("FileText"), `<span lang="en" dir="ltr">“${lit("The production environment will be hosted by Bayan Hosting in its Riyadh data centre", "hosted|hosting")}”</span>`, [L("Annex B, B.4", "الملحق B، البند B.4")], { quiet: true }), hit(ic("FileText"), `<span lang="en" dir="ltr">“${lit("The Supplier may use a hosting subcontractor approved in writing by the Client.", q)}”</span>`, [L("Clause 11.2", "البند 11.2")], { quiet: true }), hit(ic("ListBullets"), L("3 more passages", "3 مقاطع أخرى"))])}
    <ul role="none" style="margin-top:8px">${askRow(q)}</ul>`);
    return `<p class="t-body b" style="padding:14px 12px 4px">${isQuestion(q) ? "" : L(`Nothing here mentions “${typed(q, env.lang)}”`, `لا نتائج عن «${typed(q, env.lang)}»`)}</p>${list(`<ul role="none">${askRow(q, true)}</ul>`)}${isQuestion(q) || s.scope === "all" ? "" : `<div class="acts" style="padding:4px 12px">${act(L("Search all my projects", "البحث في كل مشاريعي"), "scope:all", { sm: true })}</div>`}`;
  }
  function answer(s) {
    if (s.answer === "wait") return `<div class="ans"><p class="t-note mute" style="display:flex;gap:10px;align-items:center"><i class="spin ink"></i>${L("Reading 2 sources", "تجري قراءة مصدرين")}</p></div>`;
    if (s.answer === "no") return `<div class="ans"><p class="t-title">${L("Almodeer doesn’t compare people", "لا يقارن التطبيق بين الأشخاص")}</p><p class="t-body mute" style="margin-top:8px">${L("It can say what is late and what waits on it.", "ويمكنه بيان ما تأخّر وما ينتظره.")}</p><div class="acts" style="margin-top:14px">${second(L("Ask what is late", "السؤال عمّا تأخّر"), "ask")}</div></div>`;
    const cite = (n, k, t) => `<li><button class="cite" data-src="${k}" aria-haspopup="dialog"><b class="num">${n}</b><span class="grow"><span class="quote" lang="en" dir="ltr" style="display:block">“${t[0]}”</span><span class="t-note mute" style="display:block;margin-top:2px">${t[1]}</span></span>${icon("CaretRightBold", { size: 14, flip: true, cls: "car" })}</button></li>`;
    return `<div class="ans"><p class="anstext">${L("The agreement gave Qamar <b>ten working days</b>, about two weeks, to approve the hosting.<sup>1</sup> The approval came <b>seven weeks</b> after the request.<sup>2</sup>", "منحت الاتفاقية العميل <b>عشرة أيام عمل</b>، أي نحو أسبوعين، لاعتماد الاستضافة.<sup>1</sup> وجاء الاعتماد بعد <b>سبعة أسابيع</b> من الطلب.<sup>2</sup>")}</p>
    <ol class="cites">${cite(1, "lesson", ["approve the hosting environment within ten working days", L(`Clause 4.1, ${typed("Qamar lab results app")}`, `البند 4.1، ${typed("Qamar lab results app")}`)])}${cite(2, "lesson", ["approved the hosting environment seven weeks after our request", L(`Lesson, 23 November 2026, ${typed("Qamar lab results app")}`, `درس، 23 نوفمبر 2026، ${typed("Qamar lab results app")}`)])}</ol>
    <div class="acts" style="margin-top:12px">${s.rated ? done(L("Thank you, noted", "سُجّل رأيك"), "unrate", "rate1:yes rate1:no") : `${act(L("It helped", "إجابة مفيدة"), "rate1:yes", { sm: true })}${act(L("Something is wrong", "فيها خطأ"), "rate1:no", { sm: true })}`}${act(L("Remove the question", "إزالة السؤال"), "clearq", { sm: true })}</div></div>`;
  }
  var finder = (s) => {
    const all = s.scope === "all";
    const placeholder = L("Search, or ask a question", "بحث، أو سؤال");
    const q = (s.q ?? "").replace(/"/g, "&quot;");
    const common1 = `data-ask data-q dir="auto" aria-label="${placeholder}" placeholder="${placeholder}" enterkeyhint="search"`;
    return `<div class="scrim show" data-close></div><section class="panel finder" role="dialog" aria-modal="true" aria-label="${L("Search", "بحث")}" tabindex="-1"><h2 class="sr" tabindex="-1">${L("Search", "بحث")}</h2>
    <div class="fhead">${icon("MagnifyingGlass", { size: 22, cls: "mute" })}${s.answer ? `<textarea rows="1" ${common1}>${q}</textarea>` : `<input ${common1} role="combobox" aria-expanded="true" aria-controls="found" value="${q}" autocomplete="off">`}${s.q ? `<button class="sq x1" data-do="clearq" aria-label="${L("Clear", "مسح")}">${icon("XBold", { size: 16 })}</button>` : ""}<button class="act sm" data-close>${L("Close", "إغلاق")}</button></div>
    <div class="fscope seg" role="group" aria-label="${L("Where to look", "نطاق البحث")}">${[["project", L("This project", "هذا المشروع")], ["all", L("All my projects", "كل مشاريعي")]].map(([k, w]) => `<button aria-pressed="${k === "all" === all}" data-do="scope:${k}" data-key="scope:${k}"><span>${w}</span></button>`).join("")}</div>
    <div class="inner" id="hits">${results(s)}</div>
    <footer class="t-small mute">${s.answer ? `<span>${s.answer === "no" ? L("Answers come from the project’s records only.", "الإجابات من سجلات المشروع فقط.") : L("2 sources you can read. Deputy can be wrong.", "من مصدرين يمكنك قراءتهما. وقد يخطئ النائب.")}</span>` : `<span class="keys"><kbd dir="ltr">↑ ↓</kbd> ${L("to move", "للتنقل")}</span><span class="keys"><kbd dir="ltr">↵</kbd> ${L("to open", "للفتح")}</span><span class="keys"><kbd dir="ltr">esc</kbd> ${L("to close", "للإغلاق")}</span>`}</footer></section>`;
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
  var reveal = (s, box) => {
    const el = document.querySelector(`[data-key="fold:${s.reveal}"]`)?.closest(".fold1");
    s.reveal = null;
    if (!el || !box) return;
    const e = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const by = e.bottom + 30 - b.bottom;
    if (by > 0) box.scrollTop += Math.min(by, e.top - b.top - 8);
  };
  var refoot = (a, page) => {
    const at2 = (root) => [...root.querySelectorAll(".panel>footer,[data-foot]")];
    const here = at2(document);
    if (!here.length) return;
    const t = document.createElement("template");
    t.innerHTML = `${page.render(a.state)}${a.state.panel?.() ?? ""}`;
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
  var moment = (page) => ({
    ...page,
    bare: true,
    draw: page.draw ?? {},
    on: Object.fromEntries(Object.entries({ ...common, ...page.on }).map(([k, fn]) => [k, (arg, a, el) => fn(arg, wrapApi(a), el)])),
    render: (s) => page.alone?.(s) ? up(page.render(s)) : frame2({ ...typeof page.frame === "function" ? page.frame(s) : page.frame, ...s.settled ? { drafts: DRAFTS - Object.values(s.settled).filter(Boolean).length } : {} }, page.render(s)),
    after: (s, a) => {
      if (page.alone?.(s)) document.title = `${L(...page.title)} · Almodeer`;
      page.after?.(s, a);
      guard();
      for (const m of document.querySelectorAll("body>.menu")) m.remove();
      const at2 = document.querySelector(".panel .inner")?.scrollTop ?? 0;
      const root = document.documentElement;
      queueMicrotask(() => {
        const box = document.querySelector(".panel .inner");
        if (box && at2) box.scrollTop = at2;
        if (s.reveal) reveal(s, box);
        for (const el of document.querySelectorAll("[data-field]")) if (s.typed?.[el.dataset.field] !== void 0 && el.value !== s.typed[el.dataset.field]) el.value = s.typed[el.dataset.field];
        for (const el of document.querySelectorAll("[data-write]")) ready(el);
        behind(!!cover());
        if (s.panel && document.activeElement === document.body) document.querySelector(".panel h2")?.focus({ preventScroll: true });
        page.settle?.(s, a);
      });
      if (!s.panel) root.classList.remove("opened");
      else setTimeout(() => root.classList.toggle("opened", !!s.panel), 300);
    },
    listen: {
      ...page.listen,
      ...Object.fromEntries(Object.entries(rulerListen).map(([k, fn]) => [k, (e, a) => {
        fn(e, a);
        page.listen?.[k]?.(e, a);
      }])),
      input: (e, a) => {
        typing(e, a);
        if (e.target.matches?.("[data-write]")) ready(e.target);
        const f2 = e.target.dataset?.field;
        if (f2) {
          a.state.typed = { ...a.state.typed, [f2]: e.target.value };
          refoot(a, page);
          typeAlong(e, a);
        }
        page.listen?.input?.(e, a);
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
        page.listen?.keydown?.(e, a);
      }
    }
  });
  var ready = (el) => el.parentElement.querySelector(".send")?.setAttribute("aria-disabled", String(!el.value.trim()));

  // kit/sheets-states/forms.mjs
  var ar = (n, one, two, few2, many) => n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few2 : many}`;
  var OUTCOME = { expected: ["as expected", "كما كان متوقعًا"], better: ["better than expected", "أفضل من المتوقع"], worse: ["worse than expected", "أسوأ من المتوقع"], mixed: ["mixed", "متفاوتة"] };
  var FORMS = {
    decision: { name: "A decision", forms: {
      waits: { when: "Asked of someone, not answered yet", ex: { n: 5 }, say: ({ n }) => [[n === 1 ? "One day left" : `${n} days left`, "for an answer"], [n === 1 ? "بقي يوم واحد" : n === 2 ? "بقي يومان" : `${n <= 10 ? "بقيت" : "بقي"} ${ar(n, "", "", "أيام", "يومًا")}`, "على موعد الإجابة"]] },
      today: { when: "The answer is due today", ex: {}, say: () => [["An answer", "is due today"], ["موعد الإجابة", "اليوم"]] },
      past: { when: "The day for the answer has passed", ex: { n: 3 }, say: ({ n }) => [["The answer is", `${n} ${n === 1 ? "day" : "days"} late`], ["تأخرت الإجابة", ar(n, "يومًا واحدًا", "يومين", "أيام", "يومًا")]] },
      yours: { when: "The one who reads it is the one who decides", ex: { by: "2027-03-15" }, say: ({ by }) => [["Your answer", `by ${date(by)}`], ["إجابتك مطلوبة", `بحلول ${date(by)}`]] },
      unrecorded: { when: "Decided in words, with nothing recorded yet", ex: {}, say: () => [["Decided yesterday,", "not recorded yet"], ["قرار اتُّخذ أمس", "ولم يُسجَّل بعد"]] },
      decided: { when: "Recorded by the one who decided", ex: { on: "2027-03-09" }, say: ({ on }) => [["Decided", `on ${date(on)}`], ["سُجّل القرار", `بتاريخ ${date(on)}`]] },
      approved: { when: "Approved", ex: { on: "2027-03-10" }, say: ({ on }) => [["Approved", `on ${date(on)}`], ["اعتُمد الطلب", `في ${date(on)}`]] },
      declined: { when: "Declined", ex: { on: "2027-03-10" }, say: ({ on }) => [["Declined", `on ${date(on)}`], ["رُفض الطلب", `في ${date(on)}`]] },
      back: { when: "Its day to be looked back on has come", ex: {}, say: () => [["How did it", "turn out?"], ["كيف كانت", "النتيجة؟"]] },
      turned: { when: "Looked back on", ex: { how: "better" }, say: ({ how }) => [["It turned out", OUTCOME[how][0]], [how === "mixed" ? "كانت النتيجة" : "جاءت النتيجة", OUTCOME[how][1]]] }
    } },
    review: { name: "A private review", forms: {
      passed: { when: "The milestone passed its date without being reached", ex: {}, say: () => [["This milestone", "passed its date"], ["تجاوز المعلَم", "موعده"]] },
      late: { when: "Reached after its date", ex: { n: 6 }, say: ({ n }) => [["This milestone", `came ${n} ${n === 1 ? "day" : "days"} late`], ["جاء المعلَم", `متأخرًا ${ar(n, "يومًا واحدًا", "يومين", "أيام", "يومًا")}`]] },
      met: { when: "Reached by its date", ex: {}, say: () => [["This milestone", "was met on its date"], ["أُنجز المعلَم", "في موعده"]] },
      none: { when: "No milestone has come yet", ex: {}, say: () => [["Your first review", "is still to come"], ["مراجعتك الأولى", "لم يحن موعدها"]] }
    } },
    newProject: { name: "Starting a project", forms: {
      start: { when: "Nothing is added yet", ex: {}, say: () => [["Start with", "the contract"], ["البداية", "من العقد"]] },
      reading: { when: "The contract is being read", ex: {}, say: () => [["Reading", "the contract"], ["تجري قراءة", "العقد"]] },
      about: { when: "The project’s own facts", ex: {}, say: () => [["Check the name", "and the dates"], ["مراجعة الاسم", "والموعدين"]] },
      blank: { when: "The same, without a contract", ex: {}, say: () => [["Name the project", "and its dates"], ["اسم المشروع", "وموعداه"]] },
      people: { when: "Who is on it", ex: {}, say: () => [["Who is on it?"], ["فريق المشروع", "من الجهتين"]] },
      ready: { when: "Created", ex: {}, say: () => [["Your project", "is ready"], ["المشروع", "جاهز"]] }
    } },
    invitation: { name: "An invitation, opened", forms: {
      open: { when: "It is for this account and can be accepted", ex: {}, say: () => [["You’re invited", "to a project"], ["وصلتك دعوة", "إلى مشروع"]] },
      shut: { when: "Expired, withdrawn, or for another account", ex: {}, say: () => [["This invitation", "can’t be opened"], ["لا يمكن فتح", "هذه الدعوة"]] }
    } },
    signIn: { name: "Sign-in", forms: { always: { when: "Always", ex: {}, say: () => [["Every project", "needs a manager"], ["كل مشروع", "يحتاج مديرًا"]] } } },
    states: { name: "In place of a page", forms: {
      nowhere: { when: "The address leads to no page", ex: {}, say: () => [["This page", "doesn’t exist"], ["هذه الصفحة", "غير موجودة"]] },
      missing: { when: "The entry isn’t there, or isn’t this person’s to see", ex: {}, say: () => [["This isn’t here,", "or isn’t shared"], ["هذا غير موجود", "أو لم يُشارَك معك"]] },
      gone: { when: "A link to a task that was deleted, for someone who could see it", ex: {}, say: () => [["This task", "was deleted"], ["حُذفت", "هذه المهمة"]] },
      refused: { when: "A page kept for another role", ex: {}, say: () => [["The budget isn’t", "shared with you"], ["لم تُشارَك", "الميزانية معك"]] },
      little: { when: "Too little recorded to say anything", ex: {}, say: () => [["Too early to say", "how it is going"], ["من المبكر الحكم", "على سير المشروع"]] }
    } }
  };
  var lone = (lines) => env.size !== "phone" && lines.length === 2 && lines.join(" ").length <= 23 ? [lines.join(" ")] : lines;
  var say = (page, key, values, two) => {
    const f2 = FORMS[page].forms[key];
    const l = f2.say(values ?? f2.ex)[env.lang === "ar" ? 1 : 0];
    return two ? l : lone(l);
  };

  // pages/sheets-states/src/decision.mjs
  var Q = "Add a second developer to the integration with the hospital information system for eight weeks.";
  var BY = "2027-03-15";
  var BACK = () => ["decisions", L("Decisions and lessons", "القرارات والدروس"), null, "#"];
  var crumb = (to) => `<a class="crumb t-note" href="${to ? "../today.html" : "#"}">${icon("CaretLeftBold", { size: 14, flip: true })}${to ?? L("Decisions and lessons", "القرارات والدروس")}</a>`;
  var mast = (more, to) => phone() ? "" : `<div class="mast">${crumb(to)}<span class="end">${more ? `<button class="sq" data-menu="dmore" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button>` : ""}</span></div>`;
  var menu = (items) => `<div class="menu" id="dmore" role="menu" hidden>${items}</div>`;
  var named = (words2) => phone() ? `<div class="named t-note"><span class="m5">${words2}</span><button class="sq" style="margin-block:-6px;margin-inline-end:-11px" data-menu="dmore" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button></div>` : "";
  var top = (lines, more, answered) => `${(more ? named : pageName)(answered ? L("A decision", "قرار") : L("A question to decide", "سؤال للبتّ فيه"))}${lead(lines)}`;
  var asked = (words2) => `<h2 class="t-title qline" lang="en" dir="ltr" style="${env.rtl ? "text-align:right" : ""}">${words2}</h2>`;
  var rests = (wide2) => `<section class="part"><h3 class="t-note b">${L("What it rests on", "ما يستند إليه السؤال")}</h3><p class="t-body m5" style="margin-top:4px">${typed("Integrate with the hospital information system")}</p><div data-draw="lengths" style="margin-top:14px;max-width:${wide2 ? 460 : 400}px"></div>
  <p class="t-body m5" style="margin-top:22px">${typed("Integration complete")}</p><p class="t-note bal">${L(`Due 30 April. <b class="b latew">Lands 30 May</b> if the rest goes to plan, <b class="b latew">30 days late</b>.`, `الموعد 30 أبريل، و<b class="b latew">الإنجاز 30 مايو</b> إن سار الباقي حسب الخطة، <b class="b latew">متأخرًا 30 يومًا</b>.`)}</p></section>`;
  var IF = () => ({ yes: L("Layla then adds the developer, with your answer as the reason", "يُضاف المطوّر بعدها، وتُسجَّل إجابتك سببًا لذلك"), no: L(`${typed("Integration complete")} stays at 30 May, 30 days past its date`, `${typed("Integration complete")}<br>يبقى في 30 مايو، بعد موعده بـ30 يومًا`) });
  var OPTIONS = () => [["approve", L("Approve", "الموافقة"), IF().yes], ["decline", L("Decline", "الرفض"), IF().no]];
  function waits(s) {
    const omar = `<div class="who" style="gap:14px">${face("OS", "us", "large")}<div><h2 class="t-name">${L(`With ${typed("Omar Saleh")}`, `لدى ${typed("Omar Saleh")}`)}</h2><p class="t-note mute">${L("Your question, since 9 March", "السؤال منك، منذ 9 مارس")}</p></div></div><div class="acts" style="margin-top:14px">${s.reminded ? done(L("Reminded today", "أُرسل التذكير اليوم"), "unremind", "remind") : second(L("Remind Omar", "إرسال تذكير"), "remind")}${act(L("Take the question back", "سحب السؤال"), "none")}</div>`;
    const cost = s.cost === "edit" ? `<div style="margin-top:12px;max-width:320px">${field(L("Cost of eight weeks, in SAR", "كلفة ثمانية أسابيع، بالريال"), input({ name: "cost", mode: "numeric", own: true }))}<div class="acts" style="margin-top:10px">${second(L("Save the cost", "حفظ الكلفة"), "costed")}${act(L("Not now", "ليس الآن"), "uncost", { sm: true })}</div></div>` : s.cost ? `<div class="acts">${done(L(`Cost entered: SAR ${s.cost}`, `أُدخلت الكلفة: ${s.cost} ريال`), "uncost", "cost")}</div>` : `<p class="t-body mute" style="margin-top:6px">${L("Not known yet: the cost, and the days it would save.", "غير معروف بعد: الكلفة، والأيام التي توفّرها.")}</p><div class="acts">${act(L("Enter the cost", "إدخال الكلفة"), "cost", { sm: true })}${act(L("Work out the days", "حساب الأيام"), "to:../rehearsal.html", { sm: true })}</div>`;
    const ifs = `<ul class="rows">${[[L("If approved", "عند الموافقة"), `<span class="mute t-body">${L("You add the developer, with the approval as its reason.", "يُضاف المطوّر، وتُسجَّل الموافقة سببًا لذلك.")}</span>${cost}`], [L("If declined", "عند الرفض"), `<span class="mute t-body">${IF().no}.</span>`]].map(([a, b]) => `<li style="padding:14px 0"><b class="b" style="display:block">${a}</b>${b}</li>`).join("")}</ul>${fold("said", L("Comments", "التعليقات"), L("None", "لا يوجد"), s.fold?.said, `<p class="t-note mute">${L("Nothing yet", "لا شيء بعد")}</p>`)}`;
    return `<section class="wrap"><div class="in">${mast(true)}<div class="cols"><div class="c12">${top(say("decision", "waits", { n: between(TODAY, BY) }), true)}</div></div>
    <div class="cols" style="margin-top:${phone() ? 18 : 32}px"><div class="c7"><div data-draw="left" style="max-width:560px"></div>${phone() ? `<div style="margin-top:22px">${omar}</div>` : ""}<div class="part">${asked(Q)}</div>${rests(true)}</div>
    <div class="c5">${phone() ? "" : omar}<section class="part">${ifs}</section></div></div></div></section>${menu(`${menuItem(L("Ask someone else", "عرضه على شخص آخر"), "none", "ArrowBendUpLeft")}${menuItem(L("Raise a risk from it", "تسجيل خطر منه"), "to:add-risk.html", "Warning")}${menuItem(L("Delete the question", "حذف السؤال"), "none", "Trash")}`)}`;
  }
  function decides(s) {
    const pick = s.pick;
    const sent = s.sent;
    const yes = sent === "approve";
    const box = sent ? `<div class="acts"><span class="said" tabindex="-1" data-took="send">${icon("CheckBold", { size: 16 })}${yes ? L("Your approval is with Layla", "وصلت موافقتك إلى مدير المشروع") : L("Your answer is with Layla", "وصلت إجابتك إلى مدير المشروع")}</span></div><p class="quote said1" lang="en" dir="ltr" style="margin-top:4px">The integration cannot wait for the design to catch up.</p><section class="part"><h3 class="t-note b">${L("What happens now", "ما يلي ذلك")}</h3><p class="t-body" style="margin-top:4px">${yes ? L("Layla adds the developer, with your answer as the reason.", "يُضاف المطوّر، وتُسجَّل إجابتك سببًا لذلك.") : `${IF().no}.`}</p><div class="acts" style="margin-top:14px">${second(L("Back to Today", "العودة إلى «اليوم»"), "to:../today.html")}</div></section>` : `${answers("pick", OPTIONS(), pick, { label: L("Your answer", "إجابتك"), stack: true })}${pick ? `<div style="margin-top:20px">${area(L("Why?", "ما السبب؟"), s.why ? "The integration cannot wait for the design to catch up." : "", { rows: 1, name: "why", help: L("It is kept with the decision, and Layla reads it.", "يُحفظ مع القرار، ويطّلع عليه مدير المشروع.") })}</div><div class="acts" data-foot="send" style="margin-top:18px">${s.typed?.why?.trim() ?? s.why ? go(pick === "approve" ? L("Send the approval", "إرسال الموافقة") : L("Send the refusal", "إرسال الرفض"), "send") : notYet(pick === "approve" ? L("Send the approval", "إرسال الموافقة") : L("Send the refusal", "إرسال الرفض"), L("Write why first.", "يلزم كتابة السبب أولًا."), { to: "missing:why" })}</div><p class="t-note mute" style="margin-top:8px">${L("Once it is sent it stays as it is.", "لا يمكن تغيير الإجابة بعد إرسالها.")}</p>` : `<p class="t-note" style="margin-top:14px"><b class="b">${L("Not known yet:", "غير معروف بعد:")}</b> ${L("the cost, and how many days a second developer saves.", "الكلفة، وعدد الأيام التي يوفّرها مطوّر ثانٍ.")}</p><div class="acts">${s.askedCost ? done(L("Asked Layla today", "طُلبت المعلومتان اليوم"), "unaskcost", "askcost") : act(L("Ask Layla for both", "طلب المعلومتين من مدير المشروع"), "askcost", { sm: true })}</div>`}`;
    return `<section class="wrap"><div class="in">${mast(false, L("Today", "اليوم"))}${top(sent ? say("decision", yes ? "approved" : "declined", { on: TODAY }) : say("decision", "yours", { by: BY }), false, !!sent)}
    <div class="cols" style="margin-top:${phone() ? 20 : 36}px"><div class="c6">${asked(Q)}<div class="who t-note mute" style="margin-top:14px">${face("LH", "us", "small")}<span>${sent ? L(`Asked by ${typed("Layla Haddad")} on 9 March`, `السؤال من ${typed("Layla Haddad")}، في 9 مارس`) : L(`${typed("Layla Haddad")} asks you, since 9 March`, `السؤال من ${typed("Layla Haddad")}، منذ 9 مارس`)}</span></div>${phone() ? "" : rests(true)}</div><div class="c6"${phone() ? ' style="margin-top:24px"' : ""}>${box}</div>${phone() ? `<div>${rests(false)}</div>` : ""}</div></div></section>`;
  }
  var FLOW = "When do the clinicians see the booking flow?";
  var LOOK = () => [["", L("No day", "بلا موعد")], ["2027-03-17", L("In a week", "بعد أسبوع")], ["2027-03-24", L("In two weeks", "بعد أسبوعين")]];
  function own(s) {
    const o = s.own;
    const at2 = ' style="margin-top:24px"';
    const lab = (w) => `<span class="t-note b lab">${w}</span>`;
    const said1 = `<section class="part"><h3 class="t-note b">${L("Said yesterday in the conversation", "ما قيل أمس في المحادثة")}</h3><div class="msg" style="margin-top:6px">${face("LH", "you", "small")}<div><b class="b t-note">${typed("Layla Haddad")}</b><p class="tx" lang="en" dir="ltr">Decided: the clinicians see the booking flow before the design review, not after it.</p></div></div><div style="margin-inline-start:46px">${act(L("Open the conversation", "فتح المحادثة"), "to:conversation.html", { sm: true })}</div></section>`;
    const opts = [["before", L("Before the design review", "قبل مراجعة التصميم"), L("They can see it on Thursday", "يمكنهم الاطلاع عليه يوم الخميس")], ["after", L("After the design review", "بعد مراجعة التصميم"), L("Once Qamar has answered", "بعد إجابة العميل")]];
    const box = o.done ? `<div class="acts">${done(L("Recorded", "سُجّل القرار"), "unown", "own1")}</div><b class="t-body b" style="display:block;margin-top:8px">${L("Before the design review", "قبل مراجعة التصميم")}</b><p class="t-note mute">${s.look ? L(`Look back on ${date(s.look)}`, `موعد مراجعته ${date(s.look)}`) : L("No day to look back on it", "بلا موعد لمراجعته")}</p>` : `${answers("opt", opts, o.pick, { label: L("What was decided?", "ما القرار؟"), stack: true })}<div class="acts" style="margin-top:4px;gap:6px 20px">${act(L("Another option", "خيار آخر"), "none", { sm: true })}${act(L("Ask Deputy to weigh them", "طلب مقارنة من النائب"), "none", { sm: true })}</div>
      <div${at2}>${area(L("Why?", "ما السبب؟"), "", { rows: 2, name: "why1", help: L("Kept with the decision", "يُحفظ مع القرار") })}</div>
      <div${at2}>${lab(L("Agreed with", "بالاتفاق مع"))}${several("with", [["ha", "HA", "Hana Aziz"], ["yk", "YK", "Yousef Karim"], ["dy", "DY", "Dana Yassin"]], Object.keys(o).filter((k) => o[k] === true), L("Agreed with", "بالاتفاق مع"), L("Someone else", "اختيار شخص آخر"))}</div>
      <div${at2}>${lab(L("Look back on it", "مراجعته لاحقًا"))}${dayFrame(s, "look", L("Look back on it", "مراجعته لاحقًا"), LOOK())}</div>
      <div class="acts" data-foot="own1" style="margin-top:24px">${s.typed?.why1?.trim() ? go(L("Record the decision", "تسجيل القرار"), "own1") : notYet(L("Record the decision", "تسجيل القرار"), L("Write why first.", "يلزم كتابة السبب أولًا."), { to: "missing:why1" })}</div>`;
    return `<section class="wrap"><div class="in">${mast(true)}${named(L("A decision", "قرار"))}${lead(o.done ? say("decision", "decided", { on: "2027-03-09" }) : say("decision", "unrecorded"))}
    <div class="cols" style="margin-top:${phone() ? 20 : 36}px"><div class="c6">${asked(FLOW)}${phone() ? "" : said1}</div><div class="c6"${phone() ? ' style="margin-top:20px"' : ""}>${box}</div>${phone() ? `<div>${said1}</div>` : ""}</div></div></section>${menu(`${menuItem(L("Ask the sponsor instead", "عرضه على الراعي"), "none", "ArrowBendUpLeft")}${menuItem(L("Change the question", "تعديل السؤال"), "none", "PencilSimple")}${menuItem(L("Raise a risk from it", "تسجيل خطر منه"), "to:add-risk.html", "Warning")}<hr>${menuItem(L("Delete the question", "حذف السؤال"), "none", "Trash")}`)}`;
  }
  var TURNED = () => [["expected", L("As expected", "كما كان متوقعًا")], ["better", L("Better", "أفضل من المتوقع")], ["worse", L("Worse", "أسوأ من المتوقع")], ["mixed", L("Mixed", "متفاوتة")]];
  function back(s) {
    const t = s.turned;
    const ask = `<section>${t ? `<div class="acts">${done(L("Recorded today", "سُجّلت اليوم"), "unturn", TURNED().map(([k]) => `turn:${k}`).join(" "))}</div>${t === "expected" ? "" : `<div style="margin-top:8px">${area(L("What happened?", "ما الذي حدث؟"), s.note ?? "", { rows: 3, name: "note", hint: L("Optional", "اختياري"), help: L("A lesson is drafted from this for you to confirm.", "يُصاغ درس من ذلك، ويبقى التأكيد لك.") })}</div><div class="acts" style="margin-top:14px">${go(L("Draft the lesson", "صياغة الدرس"), "none")}</div>`}` : `${answers("turn", TURNED(), null, { four: true, label: L("How did it turn out?", "كيف كانت النتيجة؟") })}<p class="t-note mute" style="margin-top:10px">${L("Anything but “As expected” drafts a lesson for you to confirm.", "كل نتيجة غير «كما كان متوقعًا» يُصاغ منها درس، ويبقى التأكيد لك.")}</p><div class="acts">${act(L("Look back on another day", "تأجيل المراجعة"), "none", { sm: true })}</div>`}</section>`;
    return `<section class="wrap"><div class="in">${mast(true)}${named(L("A decision, looked back on", "مراجعة قرار"))}${lead(t ? say("decision", "turned", { how: t }) : say("decision", "back", void 0, true))}
    <div class="cols" style="margin-top:${phone() ? 20 : 36}px">${phone() ? `<div style="margin-bottom:32px">${asked("How do we run the client’s design review?")}</div><div>${ask}</div>` : ""}<div class="c7"${phone() ? ' style="margin-top:36px"' : ""}>${phone() ? "" : asked("How do we run the client’s design review?")}
      <div class="opt2 took" style="margin-top:20px"><span class="t-note mute" style="display:flex;gap:8px;align-items:center">${icon("CheckBold", { size: 14 })}${L("Chosen on 24 February", "اختير في 24 فبراير")}</span><b class="nm t-body" style="display:block;margin-top:6px">${typed("One review workshop with the client")}</b><p class="t-note" lang="en" dir="ltr" style="margin-top:6px;${env.rtl ? "text-align:right" : ""}">A workshop gathers all comments in one sitting, inside the ten working days clause 7.1 allows.</p></div><p class="t-note mute" style="margin-top:12px">${L("Not chosen", "الخيار الآخر")}<br>${typed("Written comments on each section")}</p>
      <section class="part"><h3 class="t-note b">${L("Since then", "منذ ذلك الحين")}</h3><p class="t-body m5" style="margin-top:4px">${typed("Client review of the design")}</p><div data-draw="since" style="margin-top:12px"></div><p class="t-body bal" style="margin-top:16px"><b class="b latew">${L("10 days late", "متأخرة 10 أيام")}</b>${L(", not started. It waits for the solution design document and the prototype.", "، ولم تبدأ بعد، بانتظار وثيقة تصميم الحل والنموذج الأولي.")}</p></section>
      <p class="t-note mute" style="margin-top:28px">${L(`Decided by ${typed("Layla Haddad")}, agreed with ${typed("Yousef Karim")}`, `القرار من ${typed("Layla Haddad")}، بالاتفاق مع ${typed("Yousef Karim")}`)}</p></div>${phone() ? "" : `<div class="c5">${ask}</div>`}</div></div></section>${menu(`${menuItem(L("Record a change to it", "تسجيل تغيير عليه"), "none", "PencilSimple")}${menuItem(L("Raise a risk from it", "تسجيل خطر منه"), "to:add-risk.html", "Warning")}${menuItem(L("Delete the decision", "حذف القرار"), "none", "Trash")}`)}`;
  }
  var add = (s) => sheet({
    title: L("A question to decide", "سؤال للبتّ فيه"),
    cls: "form",
    body: `<div class="stack1">${area(L("What has to be decided?", "ما السؤال المطلوب البتّ فيه؟"), "", { rows: phone() ? 1 : 2, name: "q", first: true })}
    ${field(L("The first option", "الخيار الأول"), input({ name: "o1" }))}<div>${field(L("The second option", "الخيار الثاني"), input({ name: "o2" }))}<div class="acts">${act(L("Another option", "خيار آخر"), "none", { sm: true })}</div></div>
    <div><span class="t-note b lab">${L("Who decides?", "لمن القرار؟")}</span>${seats("who", [["layla", "LH", "Layla Haddad"], ["omar", "OS", "Omar Saleh"]], s.by, L("Who decides?", "لمن القرار؟"), L("Someone else", "اختيار شخص آخر"))}</div>
    <div><span class="t-note b lab">${L("By when?", "بحلول متى؟")}</span>${dayFrame(s, "when", L("By when?", "بحلول متى؟"), [["2027-03-14", L("Sunday", "الأحد")], ["2027-03-17", L("In a week", "بعد أسبوع")], ["2027-03-24", L("In two weeks", "بعد أسبوعين")]])}</div>
    <div>${fold("about", L("What it is about", "ما يتعلق به"), L("Optional", "اختياري"), s.fold?.about, field(L("A task or a milestone", "مهمة أو مَعلَم"), input({ name: "about", hint: L("Find by name", "البحث بالاسم") }), { end: icon("MagnifyingGlass", { cls: "mute" }) }))}
    ${fold("ctx", L("Background, and who to ask", "الخلفية، ومن يُستشار"), L("Optional", "اختياري"), s.fold?.ctx, `${area(L("Background", "الخلفية"), "", { rows: 3, name: "ctx" })}<div style="margin-top:16px"><span class="t-note b lab">${L("Who to ask", "من يُستشار")}</span>${several("consult", [["yk", "YK", "Yousef Karim"], ["dy", "DY", "Dana Yassin"], ["sr", "SR", "Salma Rahman", "client"]], Object.keys(s.consult ?? {}).filter((k) => s.consult[k]), L("Who to ask", "من يُستشار"), L("Someone else", "اختيار شخص آخر"))}</div>`)}</div></div>`,
    foot: s.typed?.q?.trim() ? go(s.by === "omar" ? L("Add it and ask Omar", "إضافته وعرضه على الراعي") : L("Add the question", "إضافة السؤال"), "added", { wide: true }) : notYet(L("Add the question", "إضافة السؤال"), L("Write the question first.", "يلزم كتابة السؤال أولًا."), { wide: true, to: "missing:q" })
  });
  var decision_default = moment({
    title: ["A decision", "قرار"],
    state: (o) => ({ view: ["omar", "chosen", "approved"].includes(o.state) ? "omar" : ["back", "turned"].includes(o.state) ? "back" : o.state === "record" ? "own" : "asked", own: { pick: "before" }, pick: ["chosen", "approved"].includes(o.state) ? "approve" : null, why: ["chosen", "approved"].includes(o.state), sent: o.state === "approved" ? "approve" : null, turned: o.state === "turned" ? "worse" : null, note: o.state === "turned" ? "The review could not start: the two designs it reads were not ready on the day it was planned." : "", by: "layla", reminded: o.state === "reminded", want: o.state }),
    frame: (s) => s.view === "omar" ? { who: "omar", space: "today", count: s.sent ? 1 : 2, drafts: 0, back: ["today", L("Today", "اليوم")] } : { space: "plan", sub: "decisions", count: 4, back: BACK() },
    render: (s) => s.view === "omar" ? decides(s) : s.view === "back" ? back(s) : s.view === "own" ? own(s) : waits(s),
    after: (s) => {
      if (s.focus) {
        document.querySelector(`[data-field=${s.focus}]`)?.focus();
        s.focus = null;
      }
    },
    draw: { left: (w) => left(w, { until: BY }), lengths: (w) => lengths(w, { a: 35, b: 40, aWords: L("working days in the first plan", "يوم عمل في الخطة الأولى"), bWords: L("working days in the plan now", "يوم عمل في الخطة الآن"), more: L("5 more", "5 إضافية") }), since: (w) => since(w, { made: "2027-02-24", aim: "2027-02-28", aimWords: L("The review was to end", "نهاية المراجعة المخططة") }) },
    opens: (s) => s.want === "add" ? () => add(s) : null,
    on: {
      to: (h) => {
        location.href = h;
      },
      opt: (v, a) => {
        a.state.own.pick = v;
        a.render();
      },
      with: (k, a) => {
        a.state.own[k] = !a.state.own[k];
        a.render();
      },
      consult: (k, a) => {
        a.state.consult = { ...a.state.consult, [k]: !a.state.consult?.[k] };
        a.render();
      },
      remind: (_, a) => {
        a.state.reminded = true;
        a.render();
        a.land("remind");
        a.tell(L("Reminded today", "أُرسل التذكير اليوم"));
      },
      unremind: (_, a) => {
        a.state.reminded = false;
        a.render();
        a.land("remind");
        a.tell(L("Undone", "تُراجع عنه"));
      },
      cost: (_, a) => {
        a.state.cost = "edit";
        a.state.focus = "cost";
        a.render();
      },
      uncost: (_, a) => {
        a.state.cost = null;
        a.render();
        a.land("cost");
      },
      costed: (_, a) => {
        const v = a.state.typed?.cost?.trim();
        if (!v) {
          document.querySelector("[data-field=cost]")?.focus();
          return;
        }
        a.state.cost = v.replace(/[<>&]/g, "");
        a.render();
        a.land("cost");
      },
      askcost: (_, a) => {
        a.state.askedCost = true;
        a.render();
        a.land("askcost");
      },
      unaskcost: (_, a) => {
        a.state.askedCost = false;
        a.render();
        a.land("askcost");
      },
      own1: (_, a) => {
        a.state.own.done = true;
        a.render();
        a.land("own1");
        a.tell(L("Recorded", "سُجّل القرار"));
      },
      unown: (_, a) => {
        a.state.own.done = false;
        a.render();
        a.land("own1");
        a.tell(L("Undone", "تُراجع عنه"));
      },
      pick: (v, a) => {
        a.state.pick = v;
        a.render();
        if (!a.state.why) document.querySelector("[data-field=why]")?.focus();
      },
      send: (_, a) => {
        a.state.sent = a.state.pick;
        a.render();
        a.land("send");
        a.tell(L("Sent", "أُرسلت"));
      },
      turn: (v, a) => {
        a.state.turned = v;
        a.state.note = "";
        a.render();
        a.land(`turn:${v}`);
        a.tell(L("Recorded", "سُجّلت النتيجة"));
      },
      unturn: (_, a) => {
        const was = a.state.turned;
        a.state.turned = null;
        a.render();
        a.land(`turn:${was}`);
        a.tell(L("Undone", "تُراجع عنه"));
      },
      who: (v, a) => {
        a.state.by = v;
        a.render();
      },
      added: (_, a) => a.close()
    }
  });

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
  function run(page) {
    const o = options();
    const root = document.documentElement;
    const state = { ...page.state?.(o) ?? {} };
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
        host.innerHTML = page.draw[host.dataset.draw](host.clientWidth, state, host.dataset);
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
      const apart = !!page.folds?.(state);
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
      document.title = `${L(...page.title)} · Qamar patient portal · Almodeer`;
      const p = { ...typeof page.frame === "function" ? page.frame(state) : page.frame };
      p.drafts ??= DRAFTS + (page.mine?.(state) ? 1 : 0);
      state.clear = !p.drafts;
      const held = document.activeElement;
      const focus = held?.dataset?.key;
      const inPanel2 = !!held?.closest?.(".panel");
      const y = scrollY;
      const stood = focus && !held.closest(".panel,.dock,.top,.side,.rail,.menu,.leaf") ? held.getBoundingClientRect().top : null;
      for (const el of document.querySelectorAll(".clip")) el.remove();
      place0.innerHTML = page.bare ? page.render(state) : shell(p, page.render(state));
      fitLead(place0);
      kaf(place0);
      cut(place0);
      dots2(place0);
      drawAll();
      page.after?.(state, api);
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
      if (lost2()) land();
    };
    const api = { state, render, drawAll, move, open, close, land, tell };
    let pressed = null;
    const closeMenus = (back2) => {
      for (const m of document.querySelectorAll(".menu:not([hidden])")) m.hidden = true;
      for (const b of document.querySelectorAll("[data-menu][aria-expanded=true]")) {
        b.setAttribute("aria-expanded", "false");
        if (back2) b.focus();
      }
      const c = document.querySelector(".clip");
      if (c) {
        c.remove();
        if (back2) pressed?.focus({ preventScroll: true });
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
      const menu2 = t.closest("[data-menu]");
      if (menu2) {
        openMenu(menu2);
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
        open(() => deputyPanel(page.mine?.(state), state.clear), dep);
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
          open(() => listPanel(page.lists[arg](state)), act2);
          return;
        }
        page.on?.[name]?.(arg, api, act2);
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
      page.on?.[name]?.(arg, api, f2);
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
      } else page.hold?.(state);
    });
    for (const [type2, fn] of Object.entries(page.listen ?? {})) document.addEventListener(type2, (e) => fn(e, api));
    render();
    Promise.all(["Inter", '"IBM Plex Sans Arabic"'].flatMap((f2) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f2}`, "aع")))).then(render);
    if (page.opens) {
      const m = page.opens(state);
      if (m) {
        state.panel = m;
        render();
      }
    }
  }

  // <stdin>
  run(decision_default);
})();
