/* eslint-disable */ /* Built by docs/ui/kit/workbench/build.mjs; change the modules, not this file. */
(() => {
  // kit/lib/env.mjs
  var env = { lang: "en", rtl: false, size: "desktop", width: 1440, content: 1064, wide: true, look: "light", scale: 1, rail: false };
  var nameLines = () => env.scale >= 1.6 ? 4 : env.scale > 1.15 ? 3 : 2;
  var TOGETHER = /(\d) (?=(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|ريال|(?:or|أو) \d))|(Clause|البند|SAR|(?<=\d[ \u00a0])(?:or|أو)|(?<=Annex )B,|(?<=Annex\u00a0)B,) (?=[\dBM])|(Annex|الملحق) (?=[AB]\b)|(اكتمل|done|Done) (?=\d+%|\u2066)/g;
  var keep = (s) => typeof s === "string" ? s.replace(TOGETHER, (_, a, b, c, d) => `${a ?? b ?? c ?? d} `).replace(/What if…/g, "What if…").replace(/ماذا لو…/g, "ماذا لو…").replace(/Go-live/g, "Go-⁠live").replace(/go-live/g, "go-⁠live") : s;
  var L = (en, ar) => keep(env.lang === "ar" ? ar : en);
  var percent = (n) => env.lang === "ar" ? `⁦${n}%⁩` : `${n}%`;
  var phone = () => env.size === "phone";
  var narrow = () => phone() && env.width < 360;
  var esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  var typed = (s, lang = "en") => `<bdi lang="${lang}">${s}</bdi>`;
  var line = (s, cls = "") => `<bdi lang="en" class="line ${cls}">${s}</bdi>`;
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
  var count = (n, en, ar) => {
    if (env.lang === "en") return `${n} ${n === 1 ? en[0] : en[1]}`;
    const r = n % 100;
    const [one, two, few2, many, other = many] = ar;
    return n === 1 ? one : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few2 : r >= 11 ? many : other}`;
  };
  var days = (n) => count(n, ["day", "days"], ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"]);
  var daysOf = (n) => count(n, ["day", "days"], ["يومًا واحدًا", "يومين", "أيام", "يومًا", "يوم"]);
  var workingDays = (n) => count(n, ["working day", "working days"], ["يوم عمل واحد", "يوما عمل", "أيام عمل", "يوم عمل", "يوم عمل"]);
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
  var go = (words3, act2, o = {}) => `<button class="btn go${o.wide ? " wide" : ""}"${attrs({ "data-do": act2, "data-key": act2, "aria-describedby": o.by })}>${words3}</button>`;
  var second = (words3, act2, o = {}) => `<button class="btn line2${o.wide ? " wide" : ""}"${attrs({ "data-do": act2, "data-key": act2 })}>${words3}</button>`;
  var act = (words3, to, o = {}) => to && !to.startsWith("#") && !to.endsWith(".html") ? `<button class="act${o.sm ? " sm" : ""}"${attrs({ "data-do": to, "data-key": to, "aria-expanded": o.open === void 0 ? null : String(o.open), "aria-controls": o.open ? o.opens : null })}>${words3}${o.icon ?? ""}</button>` : `<a class="act${o.sm ? " sm" : ""}" href="${to ? to === "#" ? "#" : `${to}${location.hash}` : "#"}">${words3}${o.icon ?? ""}</a>`;
  var done = (words3, undo2, took = "") => `<span class="said" tabindex="-1" data-took="${took}">${icon("CheckBold", { size: 16 })}${words3}</span>${undo2 ? act(L("Undo", "تراجع"), undo2, { sm: true }) : ""}`;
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
  var shadow = (list2) => list2.map(([x, y, b, c, s = 0]) => `${x}px ${y}px ${b}px ${s}px ${c}`).join(",");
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
  var vline = (x, a, b, o) => path(`M${f(x)} ${f(a)}V${f(b)}`, o);
  var rect = (x, y, w, h, r, o = {}) => `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(0, w))}" height="${f(h)}" rx="${r}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}/>`;
  var label = (s, y, html, { w = 160, a = "start", cls = "", id, lane: lane2, mid, silent, lands: lands2, tag } = {}) => {
    const left = a === "mid" ? s - w / 2 : a === "end" ? s - w : s;
    const kind = [a !== "start" && `at-${a}`, mid && "midway", lands2 && "lands", cls].filter(Boolean).join(" ");
    return `<div class="lb${kind ? ` ${kind}` : ""}"${id ? ` data-id="${id}"` : ""}${lane2 ? ` data-lane="${lane2}"` : ""}${silent ? ' aria-hidden="true"' : ""}${tag ? ` ${tag}` : ""} style="inset-inline-start:${f(left)}px;top:${f(y)}px;width:${f(w)}px;text-align:${a === "mid" ? "center" : a}"><div class="gr">${html}</div></div>`;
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

  // kit/workbench/icons.mjs
  var more = {
    "FunnelSimple": "M200 136a8 8 0 0 1-8 8H64a8 8 0 0 1 0-16h128a8 8 0 0 1 8 8m32-56H24a8 8 0 0 0 0 16h208a8 8 0 0 0 0-16m-80 96h-48a8 8 0 0 0 0 16h48a8 8 0 0 0 0-16",
    "Stack": "M230.91 172a8 8 0 0 1-2.91 10.91l-96 56a8 8 0 0 1-8.06 0l-96-56A8 8 0 0 1 36 169.09l92 53.65 92-53.65a8 8 0 0 1 10.91 2.91M220 121.09l-92 53.65-92-53.65a8 8 0 0 0-8 13.82l96 56a8 8 0 0 0 8.06 0l96-56a8 8 0 1 0-8.06-13.82M24 80a8 8 0 0 1 4-6.91l96-56a8 8 0 0 1 8.06 0l96 56a8 8 0 0 1 0 13.82l-96 56a8 8 0 0 1-8.06 0l-96-56A8 8 0 0 1 24 80m23.88 0L128 126.74 208.12 80 128 33.26Z",
    "LinkSimple": "M165.66 90.34a8 8 0 0 1 0 11.32l-64 64a8 8 0 0 1-11.32-11.32l64-64a8 8 0 0 1 11.32 0M215.6 40.4a56 56 0 0 0-79.2 0l-30.06 30.05a8 8 0 0 0 11.32 11.32l30.06-30a40 40 0 0 1 56.57 56.56l-30.07 30.06a8 8 0 0 0 11.31 11.32l30.07-30.11a56 56 0 0 0 0-79.2m-77.26 133.82-30.06 30.06a40 40 0 1 1-56.56-56.57l30.05-30.05a8 8 0 0 0-11.32-11.32L40.4 136.4a56 56 0 0 0 79.2 79.2l30.06-30.07a8 8 0 0 0-11.32-11.31",
    "TextIndent": "M224 128a8 8 0 0 1-8 8H112a8 8 0 0 1 0-16h104a8 8 0 0 1 8 8M112 72h104a8 8 0 0 0 0-16H112a8 8 0 0 0 0 16m104 112H40a8 8 0 0 0 0 16h176a8 8 0 0 0 0-16M34.34 141.66a8 8 0 0 0 11.32 0l40-40a8 8 0 0 0 0-11.32l-40-40a8 8 0 0 0-11.32 11.32L68.69 96l-34.35 34.34a8 8 0 0 0 0 11.32",
    "TextOutdent": "M224 128a8 8 0 0 1-8 8H112a8 8 0 0 1 0-16h104a8 8 0 0 1 8 8M112 72h104a8 8 0 0 0 0-16H112a8 8 0 0 0 0 16m104 112H40a8 8 0 0 0 0 16h176a8 8 0 0 0 0-16M72 144a8 8 0 0 0 5.66-13.66L43.31 96l34.35-34.34a8 8 0 0 0-11.32-11.32l-40 40a8 8 0 0 0 0 11.32l40 40A8 8 0 0 0 72 144",
    "ArrowUp": "M205.66 117.66a8 8 0 0 1-11.32 0L136 59.31V216a8 8 0 0 1-16 0V59.31l-58.34 58.35a8 8 0 0 1-11.32-11.32l72-72a8 8 0 0 1 11.32 0l72 72a8 8 0 0 1 0 11.32",
    "ArrowDown": "m205.66 149.66-72 72a8 8 0 0 1-11.32 0l-72-72a8 8 0 0 1 11.32-11.32L120 196.69V40a8 8 0 0 1 16 0v156.69l58.34-58.35a8 8 0 0 1 11.32 11.32",
    "Trash": "M216 48h-40v-8a24 24 0 0 0-24-24h-48a24 24 0 0 0-24 24v8H40a8 8 0 0 0 0 16h8v144a16 16 0 0 0 16 16h128a16 16 0 0 0 16-16V64h8a8 8 0 0 0 0-16M96 40a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8v8H96Zm96 168H64V64h128Zm-80-104v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0m48 0v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0",
    "UserPlus": "M256 136a8 8 0 0 1-8 8h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1 0-16h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 8 8m-57.87 58.85a8 8 0 0 1-12.26 10.3C165.75 181.19 138.09 168 108 168s-57.75 13.19-77.87 37.15a8 8 0 0 1-12.25-10.3c14.94-17.78 33.52-30.41 54.17-37.17a68 68 0 1 1 71.9 0c20.65 6.76 39.23 19.39 54.18 37.17M108 152a52 52 0 1 0-52-52 52.06 52.06 0 0 0 52 52",
    "CalendarDots": "M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-68-76a12 12 0 1 1-12-12 12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12 12 12 0 0 1 12 12m-88 40a12 12 0 1 1-12-12 12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12 12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12 12 12 0 0 1 12 12",
    "ArrowClockwiseBold": "M244 56v48a12 12 0 0 1-12 12h-48a12 12 0 1 1 0-24h17.1l-19-17.38c-.13-.12-.26-.24-.38-.37A76 76 0 1 0 127 204h1a75.53 75.53 0 0 0 52.15-20.72 12 12 0 0 1 16.49 17.45A99.45 99.45 0 0 1 128 228h-1.37a100 100 0 1 1 71.88-170.94L220 76.72V56a12 12 0 0 1 24 0",
    "ArrowUUpRightBold": "M167.51 127.51 195 100H88a44 44 0 0 0 0 88h88a12 12 0 0 1 0 24H88a68 68 0 0 1 0-136h107l-27.49-27.51a12 12 0 1 1 17-17l48 48a12 12 0 0 1 0 17l-48 48a12 12 0 0 1-17-17Z",
    "UploadSimple": "M224 144v64a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8v-64a8 8 0 0 1 16 0v56h160v-56a8 8 0 0 1 16 0M93.66 77.66 120 51.31V144a8 8 0 0 0 16 0V51.31l26.34 26.35a8 8 0 0 0 11.32-11.32l-40-40a8 8 0 0 0-11.32 0l-40 40a8 8 0 0 0 11.32 11.32",
    "Path": "M200 168a32.06 32.06 0 0 0-31 24H72a32 32 0 0 1 0-64h96a40 40 0 0 0 0-80H72a8 8 0 0 0 0 16h96a24 24 0 0 1 0 48H72a48 48 0 0 0 0 96h97a32 32 0 1 0 31-40m0 48a16 16 0 1 1 16-16 16 16 0 0 1-16 16",
    "CheckCircle": "M173.66 98.34a8 8 0 0 1 0 11.32l-56 56a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 0M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88 88.1 88.1 0 0 0 88-88",
    "ArrowsOutLineHorizontal": "M136 40v176a8 8 0 0 1-16 0V40a8 8 0 0 1 16 0m-40 80H35.31l18.35-18.34a8 8 0 0 0-11.32-11.32l-32 32a8 8 0 0 0 0 11.32l32 32a8 8 0 0 0 11.32-11.32L35.31 136H96a8 8 0 0 0 0-16m149.66 2.34-32-32a8 8 0 0 0-11.32 11.32L220.69 120H160a8 8 0 0 0 0 16h60.69l-18.35 18.34a8 8 0 0 0 11.32 11.32l32-32a8 8 0 0 0 0-11.32",
    "ArrowsHorizontalBold": "m240.49 136.49-32 32a12 12 0 0 1-17-17L203 140H53l11.52 11.51a12 12 0 0 1-17 17l-32-32a12 12 0 0 1 0-17l32-32a12 12 0 1 1 17 17L53 116h150l-11.52-11.51a12 12 0 0 1 17-17l32 32a12 12 0 0 1 .01 17",
    "CopySimple": "M184 64H40a8 8 0 0 0-8 8v144a8 8 0 0 0 8 8h144a8 8 0 0 0 8-8V72a8 8 0 0 0-8-8m-8 144H48V80h128Zm48-168v144a8 8 0 0 1-16 0V48H72a8 8 0 0 1 0-16h144a8 8 0 0 1 8 8",
    "CaretUpBold": "M216.49 168.49a12 12 0 0 1-17 0L128 97l-71.51 71.49a12 12 0 0 1-17-17l80-80a12 12 0 0 1 17 0l80 80a12 12 0 0 1 0 17",
    "ListChecks": "M224 128a8 8 0 0 1-8 8h-88a8 8 0 0 1 0-16h88a8 8 0 0 1 8 8m-96-56h88a8 8 0 0 0 0-16h-88a8 8 0 0 0 0 16m88 112h-88a8 8 0 0 0 0 16h88a8 8 0 0 0 0-16M82.34 42.34 56 68.69 45.66 58.34a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32m0 64L56 132.69l-10.34-10.35a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32m0 64L56 196.69l-10.34-10.35a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32",
    "Bug": "M144 92a12 12 0 1 1 12 12 12 12 0 0 1-12-12m-44-12a12 12 0 1 0 12 12 12 12 0 0 0-12-12m116 64a87.8 87.8 0 0 1-3 23l22.24 9.72A8 8 0 0 1 232 192a7.9 7.9 0 0 1-3.2-.67L207.38 182a88 88 0 0 1-158.76 0l-21.42 9.33a7.9 7.9 0 0 1-3.2.67 8 8 0 0 1-3.2-15.33L43 167a87.8 87.8 0 0 1-3-23v-8H16a8 8 0 0 1 0-16h24v-8a87.8 87.8 0 0 1 3-23l-22.2-9.67a8 8 0 1 1 6.4-14.66L48.62 74a88 88 0 0 1 158.76 0l21.42-9.36a8 8 0 0 1 6.4 14.66L213 89.05a87.8 87.8 0 0 1 3 23v8h24a8 8 0 0 1 0 16h-24ZM56 120h144v-8a72 72 0 0 0-144 0Zm64 95.54V136H56v8a72.08 72.08 0 0 0 64 71.54M200 144v-8h-64v79.54A72.08 72.08 0 0 0 200 144",
    "Flag": "M42.76 50A8 8 0 0 0 40 56v168a8 8 0 0 0 16 0v-44.23c26.79-21.16 49.87-9.75 76.45 3.41 16.4 8.11 34.06 16.85 53 16.85 13.93 0 28.54-4.75 43.82-18a8 8 0 0 0 2.76-6V56a8 8 0 0 0-13.27-6c-28 24.23-51.72 12.49-79.21-1.12C111.07 34.76 78.78 18.79 42.76 50M216 172.25c-26.79 21.16-49.87 9.74-76.45-3.41-25-12.35-52.81-26.13-83.55-8.4V59.79c26.79-21.16 49.87-9.75 76.45 3.4 25 12.35 52.82 26.13 83.55 8.4Z",
    "SlidersHorizontal": "M40 88h33a32 32 0 0 0 62 0h81a8 8 0 0 0 0-16h-81a32 32 0 0 0-62 0H40a8 8 0 0 0 0 16m64-24a16 16 0 1 1-16 16 16 16 0 0 1 16-16m112 104h-17a32 32 0 0 0-62 0H40a8 8 0 0 0 0 16h97a32 32 0 0 0 62 0h17a8 8 0 0 0 0-16m-48 24a16 16 0 1 1 16-16 16 16 0 0 1-16 16",
    "SortAscending": "M128 128a8 8 0 0 1-8 8H48a8 8 0 0 1 0-16h72a8 8 0 0 1 8 8M48 72h136a8 8 0 0 0 0-16H48a8 8 0 0 0 0 16m56 112H48a8 8 0 0 0 0 16h56a8 8 0 0 0 0-16m125.66-21.66a8 8 0 0 0-11.32 0L192 188.69V112a8 8 0 0 0-16 0v76.69l-26.34-26.35a8 8 0 0 0-11.32 11.32l40 40a8 8 0 0 0 11.32 0l40-40a8 8 0 0 0 0-11.32"
  };
  Object.assign(icons, more);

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
    const nav = SPACES.map(([k, ic, en, ar]) => {
      const here = k === space;
      const on = here && !sub;
      const subs = here && PAGES[k] ? PAGES[k].map(([id, e, a, gap]) => `<a href="${href(id)}" class="sub${gap ? " gap" : ""}${id === sub ? " on" : ""}"${attrs({ "aria-current": id === sub ? "page" : null })}>${L(e, a)}</a>`).join("") : "";
      return `<a href="${href(k)}" class="${on ? "on" : ""}"${attrs({ "aria-current": on ? "page" : null })}>${icon(here ? `${ic}Fill` : ic)}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar), count2) : `<span>${L(en, ar)}</span>`}</a>${subs}`;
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
  var tab = ([k, ic, en, ar], space, count2) => `<a href="${href(k)}" class="${k === space ? "on" : ""}"${attrs({ "aria-current": k === space ? "page" : null })}>${icon(k === space ? `${ic}Fill` : ic, { size: 24 })}${k === "today" && count2 ? counting(todaySaid(count2), L(en, ar), count2) : `<span>${L(en, ar)}</span>`}</a>`;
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
  var deputyPanel = (mine2, clear) => panel({
    title: L("Deputy", "النائب"),
    mark: deputyStone(22),
    body: `${clear ? "" : `<h3 class="t-note mute">${L("Waiting for you", "ما ينتظرك")} <span class="num">${WAITING().length + (mine2 ? 1 : 0)}</span></h3><ul class="rows">${mine2 ? `<li><button class="row" data-do="${mine2[2]}"><span class="grow"><span class="nm">${mine2[0]}</span><span class="t-note mute">${mine2[1]}</span></span>${icon("CaretRightBold", { size: 14, flip: true, cls: "car" })}</button></li>` : ""}${WAITING().map(([a, b]) => `<li><a class="row" href="#"><span class="grow"><span class="nm">${a}</span><span class="t-note mute">${b}</span></span>${icon("CaretRightBold", { size: 14, flip: true, cls: "car" })}</a></li>`).join("")}</ul>`}
  <h3 class="t-note mute" style="margin-top:${clear ? 0 : 20}px">${L("Ask about this page", "أسئلة عن هذه الصفحة")}</h3><ul class="rows">${[["What does Clause 7.1 give the client?", "ماذا يمنح البند 7.1 للعميل؟"], ["What waits on the design?", "ما الذي ينتظر التصميم؟"]].map(([e, a]) => `<li><button class="row"><span class="grow m5">${L(e, a)}</span></button></li>`).join("")}</ul>`,
    foot: `<label class="field"><span class="sr">${L("Ask Deputy", "سؤال النائب")}</span><input data-ask placeholder="${L("Ask about the project", "سؤال عن المشروع")}"><button class="sq" style="width:32px;height:32px;margin-inline-end:-6px" aria-label="${L("Ask", "سؤال")}">${icon("ArrowUpBold", { size: 18 })}</button></label><p class="t-small mute">${L("Nothing is sent or changed until you approve it.", "لا يُرسل شيء ولا يتغيّر قبل موافقتك.")}</p>`
  });
  function shell(page, body) {
    const p = { ...page, drafts: page.drafts ?? DRAFTS };
    const nav = env.size === "phone" ? phoneBars(p) : env.size === "tablet" || env.rail ? rail(p) : side(p);
    const [bars, dock] = env.size === "phone" ? nav.split('<div class="dock">') : [nav, ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock ? `<div class="dock">${dock}` : ""}${menus()}</div>`;
  }

  // kit/workbench/sprint.mjs
  var NAME2 = "Wadi Ghaim refill app";

  // kit/workbench/bench.mjs
  var SAMPLE = "Sample contracts";
  var NEEDS = 4;
  var RUN = { qamar: [["tasks", "Tasks", "المهام"], ["commitments", "Commitments", "الالتزامات"], ["rundecisions", "Decisions", "القرارات", 1], ["notheard", "Not heard yet", "لم يصلنا بعد"]], wadi: [["sprint", "Sprint", "الدورة"], ["tasks", "Tasks", "المهام"], ["commitments", "Commitments", "الالتزامات"]] };
  var MINE = { Schedule: "schedule", "الجدول الزمني": "schedule", Contract: "register", "العقد": "register", "Risks and issues": "register+log", "المخاطر والمشكلات": "register+log", "What if…": "whatif", "What if…": "whatif", "ماذا لو…": "whatif", "ماذا لو…": "whatif" };
  var FILES = { tasks: "tasks", commitments: "commitments", sprint: "sprint" };
  var wadiLine = (w) => {
    const X = scale(day("2027-01-03"), day("2027-07-29"), 1, w - 7);
    const t = X.at(day("2027-03-10"));
    const p = X.at(day("2027-07-15"));
    return `<svg width="${w}" height="16" viewBox="0 0 ${w} 16" class="${env.rtl ? "turned" : ""}" aria-hidden="true">${path(`M${t.toFixed(1)} 8H${p.toFixed(1)}`, { line: "var(--planned)", w: 1.5, dash: "1.5 3" })}${bar(1, t, 8, { h: 4 })}${path(`M${p.toFixed(1)} 3V13`, { line: "var(--ink)", w: 2 })}<g style="--paper-here:transparent">${milestone("open", w - 6.5, 8, 5)}</g></svg>`;
  };
  var wadiDates = () => `<span>${L(`${shortDate("2027-07-29")} in the contract`, `${shortDate("2027-07-29")} في العقد`)}</span><span>${L(`${shortDate("2027-07-15")} if the rest goes to plan`, `${shortDate("2027-07-15")} إن سار الباقي حسب الخطة`)}</span>`;
  function frame2(given2, body) {
    const wadi = given2.project === "wadi";
    const sample = given2.project === "sample";
    const run2 = given2.space === "run";
    const p = wadi || sample ? given2 : { count: NEEDS, ...given2 };
    let html = shell(sample ? { ...p, drafts: 0, early: true, golive: L("No go-live date yet", "لم يُحدَّد موعد التشغيل بعد") } : wadi ? { ...p, drafts: 0, golive: phone() ? L(`Rollout ${shortDate("2027-07-15")} if the rest goes to plan`, `الإطلاق ${shortDate("2027-07-15")} إن سار الباقي حسب الخطة`) : wadiDates() } : p, "@@page@@");
    if (run2 && p.sub) {
      const subs = RUN[wadi ? "wadi" : "qamar"].map(([id, en, ar, gap]) => `<a href="${FILES[id] ? `${FILES[id]}.html${location.hash}` : "#"}" class="sub${gap ? " gap" : ""}${id === p.sub ? " on" : ""}"${attrs({ "aria-current": id === p.sub ? "page" : null })}>${L(en, ar)}</a>`).join("");
      html = html.replace(new RegExp(`(<nav class="nav">.*?<span>${L("Run", "التنفيذ")}</span></a>)`, "s"), `$1${subs}`);
    }
    if (wadi) html = html.replaceAll(NAME, "@@was@@").replaceAll(NAME2, NAME).replaceAll("@@was@@", NAME2).replace(/<svg width="196".*?<\/svg>/s, wadiLine(196)).replace('aria-label="QP, ', 'aria-label="WG, ').replace(/>QP<\/span><\/button>/, ">WG</span></button>");
    if (sample) html = html.replaceAll(NAME, SAMPLE).replace(/<svg width="196".*?<\/svg>/s, "").replace('aria-label="QP, ', 'aria-label="SC, ').replace(/>QP<\/span><\/button>/, ">SC</span></button>");
    html = html.replace(/href="(today|plan|rehearsal|risks|report)\.html/g, 'href="../$1.html').replace(/<a href="[^"]*"( class="sub[^"]*"[^>]*)>([^<]+)<\/a>/g, (all, rest, name) => {
      const to = MINE[name.replaceAll("&nbsp;", " ")];
      if (!to) return all;
      const [file, state] = to.split("+");
      const kept2 = location.hash.slice(1).split(",").filter((x) => x && !x.startsWith("state="));
      return `<a href="${file}.html#${[...kept2, state && `state=${state}`].filter(Boolean).join(",")}"${rest}>${name}</a>`;
    });
    return html.replace("@@page@@", () => body);
  }
  var words2 = (name, items, on, o = {}) => `<div class="seg${o.cls ? ` ${o.cls}` : ""}" role="group" aria-label="${o.label}">${items.filter(([, , n]) => n !== 0).map(([id, w, n, tone]) => `<button aria-pressed="${on === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}${n === void 0 ? "" : `<i class="n num${tone ? ` ${tone}` : ""}">${n}</i>`}</span></button>`).join("")}</div>`;
  var either = (name, items, on, label2) => `<div class="either" role="group" aria-label="${label2}">${items.map(([id, w]) => `<button aria-pressed="${on === id}" data-do="${name}:${id}" data-key="${name}:${id}">${w}</button>`).join("")}</div>`;
  var tool = (name, ic, said, o = {}) => `<button class="sq tl"${attrs({ "data-do": o.menu ? null : name, "data-menu": o.menu, "aria-haspopup": o.menu ? "menu" : null, "aria-expanded": o.menu ? "false" : null, "data-key": name, "aria-label": said, title: said, "aria-disabled": o.off ? "true" : null, "aria-pressed": o.on === void 0 ? null : String(o.on), "aria-keyshortcuts": o.keys })}>${icon(ic, { flip: o.flip })}</button>`;
  var drop = (id, w, o = {}) => `<button class="drop${o.on ? " on" : ""}" data-menu="${id}" data-key="${id}" aria-haspopup="menu" aria-expanded="false">${o.icon ? icon(o.icon) : ""}<span>${w}</span>${icon("CaretDownBold", { size: 12 })}</button>`;
  var menu = (id, items) => `<div class="menu" id="${id}" role="menu" hidden>${items.map((i) => i ? `<button role="${i.on === void 0 ? "menuitem" : "menuitemradio"}"${attrs({ "data-do": i.to ?? "none", "aria-checked": i.on === void 0 ? null : String(i.on), "aria-disabled": i.off ? "true" : null })}>${i.icon ? icon(i.icon, { flip: i.flip }) : ""}<span class="mw">${i.name}${i.note ? `<small>${i.note}</small>` : ""}</span>${i.on ? icon("CheckBold", { size: 14, cls: "end" }) : ""}</button>` : "<hr>").join("")}</div>`;
  function bench(p, { line: line2, row, body, foot = "", menus: menus2 = "", flow, cls = "" }) {
    const small3 = phone();
    const head = `<header class="wb-line">${line2.before ?? ""}<h1 class="${small3 ? "t-title" : "t-name"}" tabindex="-1">${line2.name}</h1>${line2.count ? `<span class="wb-n t-note mute">${line2.count}</span>` : ""}${line2.views && !small3 ? line2.views : ""}${line2.end ? `<div class="wb-end">${line2.end}</div>` : ""}</header>${line2.views && small3 ? line2.views : ""}`;
    return frame2(p, `<div class="wb${flow ? " flow" : ""}${foot ? " footed" : ""} ${cls}">${head}${row ? `<div class="wb-row">${row}</div>` : ""}<div class="wb-tool" data-tool>${body}</div>${foot ? `<div class="wb-foot" role="region" aria-label="${L("What waits for a decision", "ما ينتظر قرارًا")}">${foot}</div>` : ""}</div>${menus2}`);
  }
  var footBar = ({ said, note: note2 = "", acts }) => `<div class="bar0"><div class="words"><p class="t-body b">${said}</p>${note2 ? `<p class="t-note mute">${note2}</p>` : ""}</div><div class="acts">${acts}</div></div>`;
  var result = (said, note2, more2 = "") => `<div class="result0" data-result><p class="t-body b">${said}</p>${note2 ? `<p class="t-note mute">${note2}</p>` : ""}${more2}</div>`;
  var held = (short, button) => `<div class="held"><p class="held-w t-note" aria-hidden="true">${short}</p>${button}</div>`;
  var watchResult = () => {
    const at2 = document.querySelector("[data-result]");
    const bar2 = document.querySelector(".held");
    if (!at2 || !bar2) return;
    const away = () => bar2.classList.toggle("away", document.documentElement.classList.contains("still") || at2.getBoundingClientRect().bottom < 64);
    away();
    if (watchResult.off) removeEventListener("scroll", watchResult.off);
    watchResult.off = away;
    addEventListener("scroll", away, { passive: true });
  };
  var keepPlace = (state, to) => {
    const el = document.querySelector("[data-tool]");
    if (!el) return;
    const at2 = state.place ?? to?.(el);
    if (at2) {
      el.scrollLeft = at2[0];
      el.scrollTop = at2[1];
    }
    el.addEventListener("scroll", () => {
      state.place = [el.scrollLeft, el.scrollTop];
    }, { passive: true });
  };
  var named = (words22, project) => {
    document.title = `${words22} · ${project === "wadi" ? NAME2 : project === "sample" ? SAMPLE : NAME} · Almodeer`;
  };
  var panel2 = (o) => panel(o).replace(o.quiet ? '<h2 class="t-name"' : "\0", '<h2 class="t-note mute" style="font-weight:400"').replace(`aria-label="${o.title}"`, `aria-label="${o.title.replace(/<[^>]+>/g, "")}"`).replace("<header>", '<header role="none">').replace('class="panel"', o.fit ? 'class="panel fit"' : 'class="panel"');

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
    for (const group of [cards, ...alone.map((el) => [el])]) {
      if (!group.length) continue;
      if (env.scale <= 1.3) {
        const share = Math.min(...group.map((el) => {
          el.style.whiteSpace = "nowrap";
          const wide2 = Math.max(...[...el.children].map((x) => {
            const r = document.createRange();
            r.selectNodeContents(x);
            return r.getBoundingClientRect().width;
          }));
          el.style.whiteSpace = "";
          return (el.clientWidth - 1) / wide2;
        }));
        if (share < 1) for (const el of group) {
          const c = getComputedStyle(el);
          const by = Math.max(share, (narrow() ? 0.8 : 1) / env.scale);
          const size = parseFloat(c.fontSize) * by;
          const line2 = parseFloat(c.lineHeight) * by;
          el.style.fontSize = `${size}px`;
          el.style.lineHeight = `${line2}px`;
        }
      } else for (const el of group) if (!el.querySelector("svg") && [...el.children].some((x) => x.offsetHeight > parseFloat(getComputedStyle(el).lineHeight) * 1.5)) el.classList.add("flow");
      if (group.length > 1) {
        const tall = Math.max(...group.map((el) => el.offsetHeight));
        for (const el of group) el.style.minHeight = `${tall}px`;
      }
    }
  }
  function cut(root) {
    for (const box of root.querySelectorAll(".two")) {
      const el = box.querySelector("bdi") ?? box;
      const whole = el.dataset.whole ?? el.textContent;
      const room2 = Number(box.dataset.lines) || nameLines();
      const lh = parseFloat(getComputedStyle(box).lineHeight);
      el.textContent = whole;
      const over = () => box.scrollHeight > (room2 + 0.5) * lh;
      if (!box.clientWidth || !over()) continue;
      const words3 = whole.split(" ");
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
      el.dataset.whole = whole;
      el.innerHTML = `<span aria-hidden="true">${el.innerHTML}</span><span class="sr">${esc(whole)}</span>`;
    }
  }

  // kit/workbench/schedule.mjs
  var TASKS = [
    { n: 1, wbs: "1", kind: "phase", name: "Start-up", from: "2027-01-10", to: "2027-01-17", days: 6, done: 100, people: [], crit: 1 },
    { n: 2, wbs: "1.1", kind: "task", name: "Confirm the sponsor and single point of contact", from: "2027-01-10", to: "2027-01-14", days: 5, done: 100, people: ["layla"], room: 1, on: "2027-01-14", began: "2027-01-11", ended: "2027-01-14" },
    { n: 3, wbs: "1.2", kind: "task", name: "Mobilise the team and tools", from: "2027-01-10", to: "2027-01-14", days: 5, done: 100, people: ["hana"], room: 1, on: "2027-01-14", began: "2027-01-12", ended: "2027-01-17" },
    { n: 4, wbs: "1.3", kind: "milestone", name: "Project kick-off", from: "2027-01-17", to: "2027-01-17", days: 0, done: 100, people: ["layla"], crit: 1, after: "2, 3", on: "2027-01-17", began: "2027-01-21", ended: "2027-01-21" },
    { n: 5, wbs: "2", kind: "phase", name: "Design", from: "2027-01-18", to: "2027-02-28", days: 30, done: 53, people: [], crit: 1, now: ["2027-01-18", "2027-04-04"] },
    { n: 6, wbs: "2.1", kind: "task", name: "Requirements workshops", from: "2027-01-18", to: "2027-01-31", days: 10, done: 100, people: ["dana", "yousef"], crit: 1, after: "4", on: "2027-01-31", began: "2027-01-24", ended: "2027-02-04" },
    { n: 7, wbs: "2.2", kind: "task", name: "Write the solution design document", from: "2027-01-25", to: "2027-02-14", days: 15, done: 60, people: ["yousef"], crit: 1, after: "6SS+5d", talk: 2, late: 24, behindIt: 19, said: ["likely", "2027-03-02", null], on: "2027-02-14", began: "2027-02-02", now: ["2027-01-25", "2027-03-17"] },
    { n: 8, wbs: "2.3", kind: "task", name: "UX design and clickable prototype", from: "2027-01-21", to: "2027-02-10", days: 15, done: 50, people: ["dana"], room: 2, after: "6SS+3d", late: 28, behindIt: 17, said: ["at_risk", "2027-03-04", "The booking flow needs another round with the clinicians."], on: "2027-02-10", began: "2027-01-31", now: ["2027-01-21", "2027-03-21"] },
    { n: 9, wbs: "2.4", kind: "task", name: "Client review of the design", from: "2027-02-15", to: "2027-02-28", days: 10, done: 0, people: ["salma"], crit: 1, after: "7, 8", late: 10, held: 7, behindIt: 16, said: ["sure", "2027-02-17", null], on: "2027-02-28", now: ["2027-03-22", "2027-04-04"] },
    { n: 10, wbs: "2.5", kind: "milestone", name: "Solution design accepted", from: "2027-02-28", to: "2027-02-28", days: 0, done: 0, people: ["layla"], crit: 1, due: ["2027-03-07", "Annex B, M2"], after: "9", late: 3, held: 7, behindIt: 15, on: "2027-03-07", now: ["2027-04-04", "2027-04-04"] },
    { n: 11, wbs: "3", kind: "phase", name: "Build and integrate", from: "2027-02-08", to: "2027-04-25", days: 55, done: 0, people: [], crit: 1, now: ["2027-03-11", "2027-05-30"] },
    { n: 12, wbs: "3.1", kind: "task", name: "Set up development and test environments", from: "2027-02-08", to: "2027-02-21", days: 10, done: 0, people: ["tariq"], room: 25, after: "7FS-5d", late: 17, held: 7, behindIt: 11, said: ["likely", "2027-03-01", null], on: "2027-02-21", now: ["2027-03-11", "2027-03-24"], latest: "2027-03-15" },
    { n: 13, wbs: "3.2", kind: "task", name: "Build appointment booking", from: "2027-03-01", to: "2027-04-11", days: 30, done: 0, people: ["tariq"], behind: 1, crit: 1, after: "10", held: 7, behindIt: 11, on: "2027-04-11", now: ["2027-04-05", "2027-05-16"] },
    { n: 14, wbs: "3.3", kind: "task", name: "Build test results and prescription renewals", from: "2027-03-15", to: "2027-04-25", days: 30, done: 0, people: ["tariq"], crit: 1, after: "13SS+10d", held: 7, behindIt: 10, on: "2027-04-25", now: ["2027-04-19", "2027-05-30"] },
    { n: 15, wbs: "3.4", kind: "task", name: "Build secure messaging", from: "2027-02-22", to: "2027-03-21", days: 20, done: 0, people: ["sami"], behind: 1, room: 25, after: "12", held: 7, behindIt: 10, on: "2027-03-21", now: ["2027-03-25", "2027-04-21"], latest: "2027-03-29" },
    { n: 16, wbs: "3.5", kind: "task", name: "Integrate with the hospital information system", from: "2027-03-01", to: "2027-04-25", days: 40, done: 0, people: ["sami", "yousef"], behind: 1, room: 4, after: "10", held: 7, behindIt: 5, on: "2027-04-18", now: ["2027-04-05", "2027-05-30"], latest: "2027-03-07" },
    { n: 17, wbs: "3.6", kind: "milestone", name: "Integration complete", from: "2027-04-25", to: "2027-04-25", days: 0, done: 0, people: ["yousef"], room: 4, due: ["2027-04-30", "Annex B, M3"], after: "16", held: 7, on: "2027-04-30", now: ["2027-05-30", "2027-05-30"], latest: "2027-04-29" },
    { n: 18, wbs: "3.7", kind: "task", name: "Production environment ready", from: "2027-03-15", to: "2027-04-25", days: 30, done: 0, people: ["rami"], room: 14, due: ["2027-05-13", "Annex B, B.5"], after: "16SS+10d", held: 7, behindIt: 3, said: ["sure", "2027-03-03", null], on: "2027-05-13", now: ["2027-04-19", "2027-05-30"], latest: "2027-04-04" },
    { n: 19, wbs: "4", kind: "phase", name: "Testing", from: "2027-04-26", to: "2027-07-25", days: 65, done: 0, people: [], crit: 1, now: ["2027-05-26", "2027-08-29"] },
    { n: 20, wbs: "4.1", kind: "task", name: "System testing", from: "2027-04-26", to: "2027-06-06", days: 30, done: 0, people: ["lina"], crit: 1, after: "14, 15, 16FF+5d", held: 7, behindIt: 9, on: "2027-06-06", now: ["2027-05-31", "2027-07-11"] },
    { n: 21, wbs: "4.2", kind: "task", name: "Anonymised test data from the client", from: "2027-05-17", to: "2027-05-23", days: 5, done: 0, people: ["salma"], crit: 1, can: 1, behindIt: 8, on: "2027-05-23", now: ["2027-05-26", "2027-06-01"] },
    { n: 22, wbs: "4.3", kind: "milestone", name: "Release for user acceptance testing", from: "2027-06-06", to: "2027-06-06", days: 0, done: 0, people: ["yousef"], crit: 1, due: ["2027-06-15", "Clause 4.3", "2027-06-22", "Annex B, M4"], after: "20", held: 7, behindIt: 8, on: "2027-06-15", now: ["2027-07-11", "2027-07-11"] },
    { n: 23, wbs: "4.4", kind: "task", name: "User acceptance testing", from: "2027-06-07", to: "2027-07-25", days: 35, done: 0, people: ["lina"], crit: 1, after: "22, 21FS+10d", held: 7, behindIt: 7, on: "2027-07-25", now: ["2027-07-12", "2027-08-29"] },
    { n: 24, wbs: "4.5", kind: "milestone", name: "User acceptance testing complete", from: "2027-07-25", to: "2027-07-25", days: 0, done: 0, people: ["lina"], crit: 1, due: ["2027-08-03", "Annex B, M5"], after: "23", held: 7, behindIt: 4, on: "2027-08-03", now: ["2027-08-29", "2027-08-29"] },
    { n: 25, wbs: "5", kind: "phase", name: "Training and go-live", from: "2027-06-07", to: "2027-08-22", days: 55, done: 0, people: [], crit: 1, now: ["2027-07-12", "2027-09-26"] },
    { n: 26, wbs: "5.1", kind: "task", name: "Prepare the training materials", from: "2027-06-07", to: "2027-07-04", days: 20, done: 0, people: ["dana"], room: 25, after: "23SS", held: 7, behindIt: 4, on: "2027-07-04", now: ["2027-07-12", "2027-08-08"], latest: "2027-07-12" },
    { n: 27, wbs: "5.2", kind: "task", name: "Train forty client staff as trainers", from: "2027-07-05", to: "2027-07-18", days: 10, done: 0, people: ["hana"], room: 25, after: "26", held: 7, behindIt: 3, on: "2027-07-18", now: ["2027-08-09", "2027-08-22"], latest: "2027-08-09" },
    { n: 28, wbs: "5.3", kind: "task", name: "Write the operations handbook", from: "2027-07-12", to: "2027-07-25", days: 10, done: 0, people: ["yousef"], room: 45, after: "23FF", can: 1, on: "2027-07-25", now: ["2027-08-16", "2027-08-29"], latest: "2027-09-13" },
    { n: 29, wbs: "5.4", kind: "task", name: "Migrate data and rehearse go-live", from: "2027-07-26", to: "2027-08-22", days: 20, done: 0, people: ["tariq", "yousef"], crit: 1, after: "24", held: 7, behindIt: 3, on: "2027-08-22", now: ["2027-08-30", "2027-09-26"] },
    { n: 30, wbs: "5.5", kind: "task", name: "Keep the phone booking line running", from: "2027-08-09", to: "2027-08-22", days: 10, done: 0, people: ["hana"], room: 25, after: "31SF", can: 1, on: "2027-08-22", now: ["2027-09-13", "2027-09-26"], latest: "2027-09-13" },
    { n: 31, wbs: "5.6", kind: "milestone", name: "Go-live", from: "2027-08-22", to: "2027-08-22", days: 0, done: 0, people: ["layla"], crit: 1, due: ["2027-08-31", "Clause 4.4"], after: "27, 29, 18", held: 7, behindIt: 2, on: "2027-08-31", now: ["2027-09-26", "2027-09-26"] },
    { n: 32, wbs: "6", kind: "phase", name: "Warranty and handover", from: "2027-08-23", to: "2027-09-26", days: 25, done: 0, people: [], crit: 1, now: ["2027-09-27", "2027-10-31"] },
    { n: 33, wbs: "6.1", kind: "task", name: "Hypercare support", from: "2027-08-23", to: "2027-09-19", days: 20, done: 0, people: ["yousef", "sami"], crit: 1, after: "31", held: 7, behindIt: 1, on: "2027-09-19", now: ["2027-09-27", "2027-10-24"] },
    { n: 34, wbs: "6.2", kind: "task", name: "Hand over and close the project", from: "2027-09-20", to: "2027-09-26", days: 5, done: 0, people: ["layla"], crit: 1, after: "33", held: 7, on: "2027-09-26", now: ["2027-10-25", "2027-10-31"] }
  ];
  var LINKS = [[2, 4, "FS", 0], [3, 4, "FS", 0], [6, 7, "SS", 5], [4, 6, "FS", 0], [7, 9, "FS", 0], [6, 8, "SS", 3], [8, 9, "FS", 0], [7, 12, "FS", -5], [9, 10, "FS", 0], [12, 15, "FS", 0], [13, 14, "SS", 10], [10, 13, "FS", 0], [10, 16, "FS", 0], [16, 17, "FS", 0], [14, 20, "FS", 0], [16, 18, "SS", 10], [15, 20, "FS", 0], [16, 20, "FF", 5], [20, 22, "FS", 0], [22, 23, "FS", 0], [23, 24, "FS", 0], [21, 23, "FS", 10], [23, 28, "FF", 0], [26, 27, "FS", 0], [23, 26, "SS", 0], [31, 30, "SF", 0], [24, 29, "FS", 0], [27, 31, "FS", 0], [29, 31, "FS", 0], [18, 31, "FS", 0], [33, 34, "FS", 0], [31, 33, "FS", 0]];
  var MORE_PEOPLE = { hana: ["HA", "Hana Aziz", "us"], lina: ["LF", "Lina Farouk", "us"], khalid: ["KM", "Khalid Mansour", "client"], reem: ["RK", "Reem Khatib", "client"], bilal: ["BS", "Bilal Saad", "client"] };

  // kit/workbench/people.mjs
  var EVERYONE = { ...PEOPLE, ...MORE_PEOPLE };
  var nameOf = (k) => EVERYONE[k][1];
  var firstOf = (k) => EVERYONE[k][1].split(" ")[0];
  var faceOf = (k, size = "small") => {
    if (k === "nobody") return face("", "none", size);
    const [i, , side2] = EVERYONE[k];
    return face(i, side2, size);
  };
  var nobody = (size = "small") => face("", "none", size);
  var faces = (list2, size) => `<span class="faces">${list2.map((k) => faceOf(k, size)).join("")}</span>`;
  var names = (list2, short) => {
    const j = env.rtl ? "، " : ", ";
    const s = short || list2.length > 1;
    return s ? `<span aria-hidden="true">${list2.map((k) => typed(firstOf(k))).join(j)}</span><span class="sr">${list2.map((k) => typed(nameOf(k))).join(j)}</span>` : list2.map((k) => typed(nameOf(k))).join(j);
  };
  var person = (list2) => list2?.length ? `<span class="who one">${faces(list2)}<span>${names(list2)}</span></span>` : `<span class="who one mute">${nobody()}<span>${L("Nobody yet", "بلا مسؤول")}</span></span>`;

  // kit/workbench/state.mjs
  var lateSaid = (n, masculine) => L(`${days(n)} late`, `${masculine ? "متأخر" : "متأخرة"} ${daysOf(n)}`);
  var ownDue = (t) => t.kind === "task" && !t.due && t.done < 100 && !t.late && t.on < t.to;
  var WHY = { 9: ["waits for our design", "بانتظار تصميمنا"], 10: ["waits for the client’s review", "بانتظار مراجعة العميل"], 12: ["waits for the design document", "بانتظار مستند التصميم"] };
  var because = (t) => t.late && WHY[t.n] ? L(...WHY[t.n]) : "";
  var lateLine = (t, masculine) => `<b class="b latew nb">${lateSaid(t.late, masculine)}</b>${because(t) ? `<span class="mute">${L(", ", "، ")}${because(t)}</span>` : ""}`;
  var pastOwn = (t, masculine) => ownDue(t) ? L(`planned ${days(between(t.on, t.to))} after its date`, `${masculine ? "مخطط بعد موعده" : "مخططة بعد موعدها"} بـ${daysOf(between(t.on, t.to))}`) : "";
  var cell = (kind, words3, why = "") => `<span class="stc"><span class="stc-m${kind === "late" ? "" : " flat"}">${stone(kind, 1)}</span><span class="stc-w">${words3}${why ? `<small>${why}</small>` : ""}</span></span>`;
  var stateCell = (t, { m = false, rest } = {}) => {
    if (t.done === 100) return cell("done", `<span class="mute">${L("Done", m ? "مكتمل" : "مكتملة")}</span>`);
    if (t.late) return cell("late", `<b class="b latew">${lateSaid(t.late, m)}</b>`, because(t));
    if (t.behind) return cell("risk", L(`Should have started ${shortDate(t.from)}`, `كان ${m ? "بدؤه" : "بدؤها"} مقررًا في ${shortDate(t.from)}`), pastOwn(t, m));
    if (rest) return rest(t);
    if (t.can) return cell("open", L("Can start", "يمكن أن تبدأ"));
    return cell("open", `<span class="mute">${t.done ? L("In progress", "قيد التنفيذ") : L("Waiting", "بانتظار غيرها")}</span>`);
  };

  // kit/workbench/gantt.mjs
  var byRow = Object.fromEntries(TASKS.map((t) => [t.n, t]));
  var phaseOf = (t) => TASKS.find((p) => p.kind === "phase" && t.wbs.startsWith(`${p.wbs}.`));
  var inPhase = (p) => TASKS.filter((t) => t.wbs.startsWith(`${p.wbs}.`));
  var work = TASKS.filter((t) => t.kind !== "phase");
  var lateNow = work.filter((t) => t.late);
  var behind = work.filter((t) => t.behind);
  var promised = work.filter((t) => t.due);
  var moved = work.filter((t) => t.now);
  var NOW = day(TODAY);
  var pastDue = (t, on) => [t.due[0], t.due[2]].filter(Boolean).map((d) => between(d, on));
  var pastSaid = (t, on, masculine) => {
    const [a, b] = pastDue(t, on);
    if (a <= 0) return "";
    return b === void 0 ? lateSaid(a, masculine) : L(`${b} or ${days(a)} late`, `${masculine ? "متأخر" : "متأخرة"} ${b} أو ${daysOf(a)}`);
  };
  var dueSaid = (t) => t.due[2] ? L(`${Number(t.due[0].slice(8))} or ${shortDate(t.due[2])}`, `${Number(t.due[0].slice(8))} أو ${shortDate(t.due[2])}`) : shortDate(t.due[0]);
  var owes = (t) => t.due ? dueSaid(t) : ownDue(t) ? shortDate(t.on) : "";
  var realDays = (t) => t.kind === "phase" ? inPhase(t).every((c) => c.done === 100) ? [inPhase(t).map((c) => c.began).sort()[0], inPhase(t).map((c) => c.ended).sort().at(-1)] : [t.from, t.to] : [t.began ?? t.from, t.ended ?? t.to];
  var DOTS = { line: "var(--planned)", w: 1.5, dash: "1.5 3" };
  var outline = (a, b, y, { w = 1.5, tone = "var(--ink)", h = 10 } = {}) => {
    const H = b - a < 14 ? 6 : h;
    return rect(a + w / 2, y - H / 2 + w / 2, Math.max(b - a - w, 1), H - w, (H - w) / 2, { line: tone, w });
  };
  var solid = (a, b, y, h = 10, tone) => bar(a, b, y, { h: b - a < 14 ? 6 : h, ...tone ? { tone } : {} });
  function marksOf(t, X, y, { mode = "plan", path: crit, reach = 9 } = {}) {
    const t0 = X.at(NOW);
    const half = X.per / 2;
    const at2 = (d) => X.at(day(d));
    const [o1, o2] = [at2(t.from), at2(t.to) + X.per];
    const next = mode !== "plan" && t.now;
    const [x1, x2] = next ? [at2(t.now[0]), at2(t.now[1]) + X.per] : [o1, o2];
    const old = mode === "now" && next;
    const heavy = crit && t.crit ? 2.25 : 1.5;
    let under = "";
    let over = "";
    const ends = [x1, x2];
    const trace = (a, b) => {
      if (b - a > 3) under += path(`M${a.toFixed(1)} ${y}H${b.toFixed(1)}`, DOTS);
    };
    const tick2 = (q, r) => {
      over += path(`M${q.toFixed(1)} ${y - r}V${y + r}`, { line: "var(--ink)", w: 1.75, cap: "round" });
      ends.push(q - 1, q + 1);
    };
    if (t.kind === "phase") {
      const over2 = inPhase(t).every((c) => c.done === 100);
      const [a, b] = over2 ? realDays(t).map((d, i) => at2(d) + (i ? X.per : 0)) : [x1, x2];
      if (old && o1 < x1 - 2) trace(o1, x1);
      over += path(`M${(a + 1).toFixed(1)} ${(y + 5).toFixed(1)}V${y.toFixed(1)}H${(b - 1).toFixed(1)}V${(y + 5).toFixed(1)}`, { line: over2 ? "var(--ink)" : "var(--planned)", w: 2, join: "round" });
      return { under, over, from: a, to: b, link: { x1: a, x2: b, y } };
    }
    if (t.kind === "milestone") {
      const x = at2(t.done === 100 ? t.ended : next ? t.now[1] : t.to) + half;
      const o = at2(t.to) + half;
      ends.length = 0;
      ends.push(x - 7, x + 7);
      if (t.done === 100 && t.ended !== t.to) {
        over += path(diamond(o, y, 5), { line: "var(--planned)", w: 1.25 });
        ends.push(o - 6);
      }
      if (old) {
        trace(o + 7, x - 9);
        over += milestone("was", o, y, 5);
        ends.push(o - 6);
      }
      if (t.due) {
        if (mode === "plan" && t.late) {
          over += path(`M${(at2(t.due[0]) + half).toFixed(1)} ${y}H${t0.toFixed(1)}`, { line: "var(--late)", w: 4 });
          ends.push(t0);
        }
        for (const d of [t.due[0], t.due[2]].filter(Boolean)) tick2(at2(d) + half, reach);
      }
      over += milestone(t.done === 100 ? "done" : old ? t.due && pastDue(t, t.now[1])[0] > 0 ? "late" : "forecast" : "open", x, y, 6);
      return { under, over, from: Math.min(...ends), to: Math.max(...ends), link: { x1: x - 7, x2: x + 7, y, stone: true } };
    }
    if (t.done === 100) {
      const [a, b] = [at2(t.began), at2(t.ended) + X.per];
      if (t.began !== t.from || t.ended !== t.to) over += outline(o1, o2, y, { w: 1.25, tone: "var(--planned)" });
      over += solid(a, b, y);
      return { under, over, from: Math.min(a, o1), to: Math.max(b, o2), link: { x1: a, x2: b, y } };
    }
    if (t.done) {
      const a = at2(t.began);
      const b = a + (o2 - o1) * t.done / 100;
      if (next) {
        over += solid(a, b, y);
        trace(b + 3, t0 - 1);
        over += outline(t0, x2, y, { w: heavy });
        ends[0] = a;
      } else {
        over += outline(o1, o2, y, { w: 1.25, tone: "var(--planned)" }) + solid(a, b, y);
        if (t.late) {
          over += bar(Math.max(o2, b) + 1.5, t0 - 1, y, { tone: "var(--late)", h: 10 });
          ends.push(t0);
        }
      }
    } else {
      if (old) {
        trace(o1, x1 - 2);
        ends.push(o1);
      }
      over += outline(x1, x2, y, { w: heavy });
      if (mode === "plan" && t.late) {
        over += bar(o2 + 1.5, t0 - 1, y, { tone: "var(--late)", h: 10 });
        ends.push(t0);
      }
    }
    if (t.due) for (const d of [t.due[0], t.due[2]].filter(Boolean)) tick2(at2(d) + half, reach);
    else if (ownDue(t)) tick2(at2(t.on) + half, reach - 3);
    return { under, over, from: Math.min(...ends), to: Math.max(...ends), link: { x1: mode === "plan" ? o1 : x1, x2, y } };
  }
  function sayings(t, mode, people) {
    if (t.kind === "phase") return [];
    const comma = L(", ", "، ");
    let state = "";
    let brief = "";
    const next = mode !== "plan" && t.now;
    if (next && t.due) {
      const p = pastSaid(t, t.now[1]);
      state = `<b class="b">${shortDate(t.now[1])}</b>${p ? `${comma}<b class="b latew">${p}</b>` : ""}`;
    } else if (next && ownDue(t)) {
      state = `<b class="b">${shortDate(t.now[1])}</b>${comma}<span class="m5">${L(`due ${owes(t)}`, `والاستحقاق ${owes(t)}`)}</span>`;
      brief = `<b class="b m5">${shortDate(t.now[1])}</b>`;
    } else if (t.late && mode !== "now") state = `<b class="b latew">${lateSaid(t.late)}</b>${because(t) ? `<span class="mute">${comma}${because(t)}</span>` : ""}`;
    else if (t.behind && mode === "plan") {
      const due = ownDue(t) ? `${comma}${L(`due ${owes(t)}`, `والاستحقاق ${owes(t)}`)}` : "";
      state = `<span class="m5">${L(`Should have started ${shortDate(t.from)}`, `كان بدؤها مقررًا في ${shortDate(t.from)}`)}${due}</span>`;
      brief = `<span class="m5">${L("Not started", "لم تبدأ")}${due}</span>`;
    } else if (t.due && t.done < 100) {
      state = `<span class="m5">${shortDate(t.to)}${comma}${L(`due ${dueSaid(t)}`, `والاستحقاق ${dueSaid(t)}`)}</span>`;
      brief = `<span class="m5">${L(`due ${dueSaid(t)}`, `الاستحقاق ${dueSaid(t)}`)}</span>`;
    }
    const share = t.late && t.done && mode === "plan" ? `<span class="mute">${L(`${percent(t.done)} done`, `اكتمل ${percent(t.done)}`)}</span>` : "";
    const own = (short) => people && t.people.length ? `<span class="mute">${names(t.people, short)}</span>` : "";
    const join = (...parts) => parts.filter(Boolean).join('<span class="mute"> · </span>');
    const all = [join(state, share, own(false)), join(state, share, own(true)), join(state, own(true)), join(state, share), state, join(brief, own(true)), brief];
    return [...new Set(all.filter(Boolean))];
  }
  var arrow = (x, y, down, tone, w) => path(`M${(x - 3.5).toFixed(1)} ${(y - down * 4).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}L${(x + 3.5).toFixed(1)} ${(y - down * 4).toFixed(1)}`, { line: tone, w, join: "round", cap: "round" });
  var landOn = (b, down) => b.y - down * (b.stone ? 10 : 8);
  var door = (m, end) => m.stone ? m.x1 + 7 : end ? m.x2 - 6 : m.x1 + 6;
  var elbow = (a, b, type2, tone, h, w) => {
    const down = b.y > a.y ? 1 : -1;
    const x0 = door(a, type2[0] === "F");
    const x1 = door(b, type2[1] === "F");
    const edge = b.y - down * (h / 2);
    const land = landOn(b, down);
    return path(`M${x0.toFixed(1)} ${(a.y + down * (a.stone ? 8 : 6)).toFixed(1)}${Math.abs(x0 - x1) < 1 ? "" : `V${edge.toFixed(1)}H${x1.toFixed(1)}`}V${land.toFixed(1)}`, { line: tone, w, join: "round" }) + arrow(x1, land, down, tone, w);
  };
  var RANGE = ["2027-01-03", "2027-12-05"];
  var paneFor = (rows, { pick = true, most: most2 = 420 } = {}) => Math.min(most2, Math.ceil(Math.max(...rows.filter((t) => t.kind !== "phase").map((t) => widthOf(t.name, { size: 14, weight: 500 }) + (t.talk ? 38 : 0))) + (pick ? 28 : 0) + 18));
  function gantt({ rows, room: room2, pane, H, mode = "plan", path: crit, chosen = [], folded = [], zoom, people = true, links, pick = true, above = [] }) {
    const k = env.scale;
    const h = H * k;
    const head = 48 * k;
    const [from, to] = RANGE.map(day);
    const chart = Math.max(room2 - pane, zoom ? zoom * (to - from) : 0);
    const X = scale(from, to, 0, chart);
    const total = rows.length * h;
    const labels = [];
    let under = "";
    const at2 = {};
    const t0 = X.at(NOW);
    const c0 = X.at(day(GOLIVE.due) + 1);
    const heads = [];
    const d = /* @__PURE__ */ new Date(`${RANGE[0].slice(0, 7)}-01T00:00Z`);
    const M = [];
    for (; ; ) {
      d.setUTCMonth(d.getUTCMonth() + 1);
      const n = day(d.toISOString().slice(0, 10));
      if (n > to) break;
      M.push([n, d.getUTCMonth()]);
    }
    if (mode === "now") under += rect(c0, 0, chart - c0, total, 0, { fill: "var(--quiet)" });
    if (zoom >= 9) {
      for (let n = from; n < to; n++) if (new Date(n * 864e5).getUTCDay() === 0) under += vline(X.at(n), 0, total, { line: "var(--hair)", w: 0.5 });
    }
    [[from, new Date(from * 864e5).getUTCMonth()], ...M].forEach(([n, m], i, all) => {
      const x = X.at(n);
      const next = i + 1 < all.length ? X.at(all[i + 1][0]) : chart;
      const name2 = `<span class="t-small mute nb">${month(m)}</span>`;
      const fits = next - x > widthOf(month(m), { size: 13 }) + (i ? 8 : 2);
      if (i) under += vline(x, 0, total, { line: "var(--hair)", w: 1 });
      if (fits) heads.push(label(x + (i ? 5 : 0), head - 21 * k, name2, { w: Math.min(next - x - (i ? 5 : 0) + 2, 60 * k), silent: true }));
    });
    if (zoom >= 9) {
      heads.length = 0;
      for (let n = from; n < to; n++) {
        const u = new Date(n * 864e5);
        if (u.getUTCDay() === 0) heads.push(label(X.at(n) + 5, head - 21 * k, `<span class="t-small mute nb">${u.getUTCDate() <= 7 ? shortDate(iso(n)) : u.getUTCDate()}</span>`, { w: 66 * k, silent: true }));
      }
    }
    let over = vline(c0, 0, total, { line: "var(--ink)", w: 1.5 }) + vline(t0, 0, total, { line: "var(--today)", w: 2 });
    const inHead = (x, html, w) => heads.push(label(x > chart - w / 2 ? chart : x < w / 2 ? 0 : x, 5 * k, html, { w, a: x > chart - w / 2 ? "end" : x < w / 2 ? "start" : "mid" }));
    inHead(t0, `<span class="t-small todayw b">${L("Today", "اليوم")}</span>`, 60 * k);
    const said = L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`);
    inHead(c0, `<span class="t-small b nb">${said}</span>`, widthOf(said, { size: 13, weight: 600 }) + 14);
    rows.forEach((t, i) => {
      const y = i * h + h / 2;
      const dim = crit && !t.crit && t.kind !== "phase";
      const m = marksOf(t, X, y, { mode, path: crit });
      at2[t.n] = m.link;
      const veil = (s2) => dim && s2 ? `<g opacity=".3">${s2}</g>` : s2;
      under += veil(m.under);
      over += veil(m.over);
      const all = sayings(t, mode, people);
      if (!all.length) return;
      const wide2 = (html2) => widthOf(html2, { size: 13, weight: 600 }) + 6;
      const clear = (a2, b) => a2 >= 0 && b <= chart && ![c0, t0].some((q) => a2 - 6 < q && b + 5 > q);
      const tall = h >= 44 * k;
      const pair = (html2) => {
        const words3 = html2.replace(/<[^>]+>/g, "").split(" ");
        const least = Math.max(...words3.map((x) => widthOf(x, { size: 13, weight: 600 })));
        return [Math.max(least, widthOf(html2, { size: 13, weight: 600 }) * 0.58) + 8, least + 5, least + 2].filter((w2) => linesOf(html2, w2 - 1, { size: 13, weight: 600 }) <= 2);
      };
      const spots = (w2) => {
        const a2 = m.to + 9;
        const b = m.from - 9;
        return clear(a2, a2 + w2) ? [a2, "start"] : clear(b - w2, b) ? [b, "end"] : null;
      };
      let put;
      for (const html2 of all) {
        const state = /m5|latew/.test(html2);
        let w2 = wide2(html2);
        let at22 = spots(w2);
        if (at22) {
          put = [html2, at22[0], w2, at22[1]];
          break;
        }
        if (tall && state && (w2 = pair(html2).find(spots))) {
          at22 = spots(w2);
          put = [html2, at22[0], w2, at22[1], true];
          break;
        }
      }
      if (!put && all.some((html2) => /m5|latew/.test(html2))) {
        const html2 = all.filter((x) => /m5|latew/.test(x)).at(-1);
        const w2 = wide2(html2);
        put = m.to + 9 + w2 <= chart ? [html2, m.to + 9, w2, "start"] : [html2, m.from - 9, w2, "end"];
      }
      if (!put) return;
      const [html, s, w, a, two] = put;
      const near = a === "end" ? s - w : s;
      const ground = chosen.includes(t.n) ? "var(--fill)" : mode === "now" && near > c0 ? "var(--quiet)" : "";
      labels.push(label(s, y, `<span class="gp${two ? " two0" : ""}"${ground ? ` style="background:${ground}"` : ""}><span class="t-small${two ? "" : " nb"}">${html}</span></span>`, { w: w + 2, a, mid: true }));
    });
    const shown = LINKS.filter(([a, b]) => at2[a] && at2[b] && (links || crit && byRow[a].crit && byRow[b].crit || chosen.includes(a) || chosen.includes(b)));
    const lit = crit || chosen.length;
    const tone = lit ? "var(--ink)" : "var(--planned)";
    const heavy = crit ? 2 : 1.5;
    const incoming = LINKS.filter(([a, b]) => above.includes(a) && at2[b]).filter(([, b], i, all) => all.findIndex((x) => x[1] === b) === i).map(([, b]) => path(`M${door(at2[b])} 0V${landOn(at2[b], 1).toFixed(1)}`, { line: "var(--planned)", w: 1.5 }) + arrow(door(at2[b]), landOn(at2[b], 1), 1, "var(--planned)", 1.5)).join("");
    const strings = shown.map(([a, b, type2]) => elbow(at2[a], at2[b], type2, tone, h, heavy)).join("") + incoming;
    const svg = (inner, cls = "", alt2) => `<svg class="${env.rtl ? "turned " : ""}${cls}" width="${chart}" height="${total}" viewBox="0 0 ${chart} ${total}"${alt2 ? ` role="img" aria-label="${alt2}"` : ' aria-hidden="true"'}>${inner}</svg>`;
    const ends = mode === "plan" ? "2027-09-26" : "2027-10-31";
    const alt = mode === "now" ? L(`The Schedule with everything unfinished starting today. Go-live lands on ${shortDate(GOLIVE.plan)}, past ${shortDate(GOLIVE.due)} in the contract.`, `الجدول الزمني وكل عمل غير منجز يبدأ اليوم. موعد التشغيل ${shortDate(GOLIVE.plan)}، بعد ${shortDate(GOLIVE.due)} في العقد.`) : L(`The Schedule as planned, from ${shortDate("2027-01-10")} to ${shortDate(ends)}.`, `الجدول الزمني كما خُطط، من ${shortDate("2027-01-10")} إلى ${shortDate(ends)}.`);
    const name = (t) => {
      if (t.kind === "phase") {
        const all = inPhase(t);
        const n = all.filter((c) => c.done === 100).length;
        const shut = folded.includes(t.n);
        return `<button class="g-fold" data-do="fold:${t.n}" data-key="fold:${t.n}" aria-expanded="${!shut}">${icon(shut ? "CaretRightBold" : "CaretDownBold", { size: 12, flip: shut })}<b class="t-note b">${typed(t.name)}</b></button><span class="t-small mute num nb">${n === all.length ? L("Done", "مكتملة") : n ? L(`${n} of ${all.length} done`, `اكتمل ${n} من ${all.length}`) : ""}</span>`;
      }
      return `<button class="g-task t-note" data-do="open:${t.n}" data-key="open:${t.n}"><span class="two" data-lines="${H >= 44 || k > 1 ? 2 : 1}">${typed(t.name)}</span></button>${t.talk ? `<span class="g-talk t-small mute num" title="${L("Comments", "التعليقات")}">${icon("ChatCircle", { size: 14 })}${t.talk}</span>` : ""}`;
    };
    return `<div class="gantt" style="--pane:${pane}px;--h:${h}px;--head:${head}px;width:${pane + chart}px"><div class="g-head"><div class="g-corner t-small mute">${L("Task", "المهمة")}</div><div class="g-axis" style="width:${chart}px">${heads.join("")}</div></div>
    <div class="g-body" style="height:${total}px">${rows.map((t) => `<div class="g-row${t.kind === "phase" ? " ph" : ""}${chosen.includes(t.n) ? " on" : ""}${crit && !t.crit && t.kind !== "phase" ? " faint" : ""}" data-row="${t.n}"><div class="g-name">${t.kind === "phase" || !pick ? "" : `<button class="g-tick" role="checkbox" aria-checked="${chosen.includes(t.n)}" aria-label="${L(`Choose ${t.name}`, `اختيار ${t.name}`)}" data-do="choose:${t.n}" data-key="choose:${t.n}">${icon("CheckBold", { size: 12 })}</button>`}${name(t)}</div></div>`).join("")}
    <div class="g-chart" style="width:${chart}px;height:${total}px">${svg(under + strings, "", alt)}${labels.join("")}${svg(over, "over")}</div></div></div>`;
  }
  var openAt = (rows, zoom) => zoom && Math.max(0, zoom * (NOW - day(RANGE[0])) - 160);

  // kit/workbench/table.mjs
  function table({ label: label2, cols, groups, room: room2, sort, chosen = [], pick, foot = "", tall, touch = env.size !== "desktop" }) {
    const k = env.scale;
    const set = pick ? [{ key: "pick", name: "", w: 40, pin: true, tick: true }, ...cols] : cols;
    const own = set.map((c) => c.w * k);
    let least = own;
    const all = least.reduce((a, w) => a + w, 0);
    const wide2 = all > room2;
    let fit = set.length;
    if (wide2) {
      let x = 0;
      fit = Math.max(1, set.findIndex((c, i) => (x += own[i]) > room2 - 28));
      least = own.map((w, i) => w + (i === fit ? 28 : 0));
    }
    const spare = Math.max(0, (wide2 ? room2 - 28 : room2) - least.slice(0, fit).reduce((a, w) => a + w, 0));
    const weight = (c, i) => i < fit ? Number(c.grow) || 0 : 0;
    const weights = set.reduce((a, c, i) => a + weight(c, i), 0);
    const widths = set.map((c, i) => least[i] + (weights ? spare * weight(c, i) / weights : 0));
    const sum = widths.reduce((a, w) => a + w, 0);
    const width = (c) => widths[set.indexOf(c)];
    let at2 = 0;
    const pins = set.map((c) => {
      const s = at2;
      if (c.pin) at2 += width(c);
      return s;
    });
    const last = set.findLastIndex((c) => c.pin);
    const cell2 = (c, i) => `${c.pin ? " pin" : ""}${i === last && wide2 ? " edge" : ""}${c.end ? " end" : ""}${wide2 && i === fit ? " next" : ""}`;
    const pinned = (c, i) => c.pin ? ` style="inset-inline-start:${pins[i].toFixed(1)}px"` : "";
    const head = set.map((c, i) => `<th scope="col" class="${cell2(c, i)}"${pinned(c, i)}${attrs({ "aria-sort": sort && sort.key === c.key ? sort.down ? "descending" : "ascending" : null })}>${c.tick ? `<span class="sr">${L("Choose", "اختيار")}</span>` : c.plain ? `<span>${c.name}</span>` : `<button data-do="sort:${c.key}" data-key="sort:${c.key}">${c.name}${sort?.key === c.key ? icon("ArrowUp", { size: 14, cls: sort.down ? "up" : "" }) : ""}</button>`}</th>`).join("");
    const line2 = (r) => `<tr data-id="${r.id}"${chosen.includes(r.id) ? ' class="on" aria-selected="true"' : r.open ? ' class="open" aria-current="true"' : ""}>${set.map((c, i) => r.span && i > last ? i === last + 1 ? `<td class="spans" colspan="${set.length - i}"><div style="width:${(room2 - at2 - (wide2 ? 28 : 0)).toFixed(0)}px">${r.span(r)}</div></td>` : "" : c.tick ? `<td class="pin tk0"${pinned(c, i)}>${r.fixed ? "" : `<button class="g-tick" role="checkbox" aria-checked="${chosen.includes(r.id)}" aria-label="${L(`Choose ${r.plain ?? r.name ?? r.id}`, `اختيار ${r.plain ?? r.name ?? r.id}`)}" data-do="choose:${r.id}" data-key="choose:${r.id}">${icon("CheckBold", { size: 12 })}</button>`}</td>` : `<${c.main ? 'th scope="row"' : "td"} class="${cell2(c, i)}${c.cls ? ` ${c.cls}` : ""}"${pinned(c, i)}>${c.html(r) ?? ""}</${c.main ? "th" : "td"}>`).join("")}</tr>`;
    return `<table class="wt${tall ? " tall" : ""}${touch ? " touch" : ""}" aria-label="${label2}" style="width:${Math.max(sum, room2).toFixed(1)}px"><colgroup>${set.map((c) => `<col style="width:${width(c).toFixed(1)}px">`).join("")}</colgroup><thead><tr>${head}</tr></thead>${groups.map((g) => `<tbody>${g.head ? `<tr class="grp"><th scope="rowgroup" colspan="${set.length}"><div class="grph" style="width:${room2}px">${g.head}</div></th></tr>` : ""}${g.rows.map(line2).join("")}${g.tail ? `<tr class="tail"><td colspan="${set.length}"><div class="grph" style="width:${room2}px">${g.tail}</div></td></tr>` : ""}</tbody>`).join("")}</table>${foot ? `<p class="wt-foot t-small mute" style="width:${room2}px">${foot}</p>` : ""}`;
  }
  var edges = () => {
    const t = document.querySelector("[data-tool]");
    if (!t) return;
    const on = () => {
      t.classList.toggle("slid", Math.abs(t.scrollLeft) > 2);
      t.closest(".wb").classList.toggle("ahead", t.scrollWidth - t.clientWidth - Math.abs(t.scrollLeft) > 4);
    };
    on();
    t.addEventListener("scroll", on, { passive: true });
  };

  // kit/draw/bars.mjs
  var small = () => (env.rtl ? 21 : 18) * env.scale;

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

  // kit/workbench/given.mjs
  var told = (v) => `${weekday(v)} ${date(v)}`;
  var givenDay = (s, key, { notes = [], label: label2, under = "", w }) => {
    const v = s[key];
    const typing = s.typing === key;
    return `<div class="given0"><button class="sq ring" data-do="dayby:${key}/-1" data-key="${key}-" aria-label="${L("A day earlier", "قبله بيوم")}">${icon("MinusBold", { size: 18 })}</button><span class="grow">${typing ? `<form data-form="typed:${key}"><span class="field"><input name="day" value="${date(v)}" aria-label="${label2}" data-key="typed:${key}"></span></form>` : `<button class="t-name day0" data-do="typeday:${key}" data-key="typeday:${key}" aria-label="${told(v)}, ${L("press to type a date", "اضغط لكتابة الموعد")}">${told(v)}</button>`}<span class="t-note mute">${under || L(`in ${days(between(TODAY, v))}`, `بعد ${daysOf(between(TODAY, v))}`)}</span></span><button class="sq ring" data-do="dayby:${key}/1" data-key="${key}+" aria-label="${L("A day later", "بعده بيوم")}">${icon("PlusBold", { size: 18 })}</button></div>
  <div class="ruler" data-ruler="${key}" tabindex="0" role="slider" aria-label="${label2}" aria-valuemin="0" aria-valuemax="365" aria-valuenow="${between(TODAY, v)}" aria-valuetext="${told(v)}" data-key="ruler:${key}">${ruler(w, { value: v, centre: v, today: TODAY, notes })}</div>`;
  };
  var read = (words3) => {
    const m = /(\d{1,2})\s*[/\s\u00a0]\s*(\d{1,2}|[^\d\s]+)/.exec(words3.trim());
    if (!m) return null;
    const i = /^\d+$/.test(m[2]) ? Number(m[2]) - 1 : Array.from({ length: 12 }, (_, k) => k).findIndex((k) => month(k, false).toLowerCase().startsWith(m[2].toLowerCase()) || month(k).toLowerCase() === m[2].toLowerCase());
    if (i < 0 || i > 11) return null;
    const v = `${TODAY.slice(0, 4)}-${String(i + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return iso(day(v)) === v ? v : null;
  };
  function giving({ limits, set, notes = () => [] }) {
    let grip = null;
    const within = (key, n) => {
      const [a, b] = limits(key);
      return Math.min(day(b), Math.max(day(a), n));
    };
    const put = (a, key, n, focus) => {
      set(a, key, iso(within(key, n)));
      if (focus) document.querySelector(`[data-ruler="${key}"]`)?.focus({ preventScroll: true });
    };
    return {
      listen: {
        pointerdown: (e, a) => {
          const el = e.target.closest?.("[data-ruler]");
          if (el) grip = { el, key: el.dataset.ruler, x: e.clientX, c: day(a.state[el.dataset.ruler]), moved: false };
        },
        pointermove: (e, a) => {
          if (!grip) return;
          const by = Math.round((grip.x - e.clientX) * (env.rtl ? -1 : 1) / rulerPitch());
          if (!by && !grip.moved) return;
          grip.moved = true;
          const v = iso(within(grip.key, grip.c + by));
          a.state[grip.key] = v;
          grip.el.innerHTML = ruler(grip.el.clientWidth, { value: v, centre: v, today: TODAY, notes: notes(grip.key) });
        },
        pointerup: (e, a) => {
          if (!grip) return;
          const { el, key, c, moved: moved2 } = grip;
          grip = null;
          const r = el.getBoundingClientRect();
          put(a, key, moved2 ? day(a.state[key]) : c + (env.rtl ? -1 : 1) * Math.round((e.clientX - r.left - r.width / 2) / rulerPitch()), true);
        },
        keydown: (e, a) => {
          const el = e.target.closest?.("[data-ruler]");
          if (!el) return;
          const key = el.dataset.ruler;
          const now = day(a.state[key]);
          const dir = env.rtl ? -1 : 1;
          const [from, to] = limits(key).map(day);
          const at2 = { ArrowRight: now + dir, ArrowLeft: now - dir, ArrowUp: now + 1, ArrowDown: now - 1, PageUp: now + 7, PageDown: now - 7, Home: from, End: to }[e.key];
          if (at2 === void 0) return;
          e.preventDefault();
          put(a, key, at2, true);
        }
      },
      on: { typed: (key, a, f2) => {
        const v = read(new FormData(f2).get("day"));
        a.state.typing = null;
        put(a, key, day(v ?? a.state[key]), true);
      }, dayby: (v, a) => {
        const [key, by] = v.split("/");
        put(a, key, day(a.state[key]) + Number(by));
        a.tell(told(a.state[key]));
      }, typeday: (key, a) => {
        a.state.typing = key;
        a.render();
        const i = document.querySelector(".given0 input");
        i?.focus();
        i?.select();
      } }
    };
  }

  // kit/workbench/tries.mjs
  var AT = [
    [50, { live: ["2027-08-31", "2027-11-03"], late: 21, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-15", "2027-07-21"], ["2027-08-03", "2027-09-27"], ["2027-08-31", "2027-11-03"], ["2027-05-30", null]], missed: 3, book: ["2027-03-10", "2027-04-20"], moves: 14 }],
    [83, { live: ["2027-09-01", "2027-11-07"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-16", "2027-07-22"], ["2027-08-04", "2027-09-28"], ["2027-09-01", "2027-11-07"], ["2027-05-30", null]], missed: 6, book: ["2027-03-11", "2027-04-21"], moves: 14 }],
    [84, { live: ["2027-09-01", "2027-11-07"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-16", "2027-07-22"], ["2027-08-04", "2027-09-28"], ["2027-09-01", "2027-11-07"], ["2027-05-30", null]], missed: 6, book: ["2027-03-11", "2027-04-21"], moves: 14 }],
    [85, { live: ["2027-09-02", "2027-11-08"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-17", "2027-07-26"], ["2027-08-05", "2027-09-30"], ["2027-09-02", "2027-11-08"], ["2027-05-30", null]], missed: 6, book: ["2027-03-14", "2027-04-22"], moves: 14 }],
    [86, { live: ["2027-09-02", "2027-11-08"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-17", "2027-07-26"], ["2027-08-05", "2027-09-30"], ["2027-09-02", "2027-11-08"], ["2027-05-30", null]], missed: 6, book: ["2027-03-14", "2027-04-22"], moves: 14 }],
    [87, { live: ["2027-09-05", "2027-11-09"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-20", "2027-07-27"], ["2027-08-08", "2027-10-03"], ["2027-09-05", "2027-11-09"], ["2027-05-30", null]], missed: 6, book: ["2027-03-15", "2027-04-25"], moves: 14 }],
    [88, { live: ["2027-09-05", "2027-11-09"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-20", "2027-07-27"], ["2027-08-08", "2027-10-03"], ["2027-09-05", "2027-11-09"], ["2027-05-30", null]], missed: 6, book: ["2027-03-15", "2027-04-25"], moves: 14 }],
    [89, { live: ["2027-09-05", "2027-11-09"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-20", "2027-07-27"], ["2027-08-08", "2027-10-03"], ["2027-09-05", "2027-11-09"], ["2027-05-30", null]], missed: 6, book: ["2027-03-15", "2027-04-25"], moves: 14 }],
    [90, { live: ["2027-09-06", "2027-11-11"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-21", "2027-07-28"], ["2027-08-09", "2027-10-04"], ["2027-09-06", "2027-11-11"], ["2027-05-30", null]], missed: 6, book: ["2027-03-16", "2027-04-26"], moves: 14 }],
    [91, { live: ["2027-09-06", "2027-11-11"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-21", "2027-07-28"], ["2027-08-09", "2027-10-04"], ["2027-09-06", "2027-11-11"], ["2027-05-30", null]], missed: 6, book: ["2027-03-16", "2027-04-26"], moves: 14 }],
    [92, { live: ["2027-09-07", "2027-11-14"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-22", "2027-08-01"], ["2027-08-10", "2027-10-06"], ["2027-09-07", "2027-11-14"], ["2027-05-30", null]], missed: 6, book: ["2027-03-17", "2027-04-27"], moves: 14 }],
    [93, { live: ["2027-09-07", "2027-11-14"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-22", "2027-08-01"], ["2027-08-10", "2027-10-06"], ["2027-09-07", "2027-11-14"], ["2027-05-30", null]], missed: 6, book: ["2027-03-17", "2027-04-27"], moves: 14 }],
    [94, { live: ["2027-09-07", "2027-11-14"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-22", "2027-08-01"], ["2027-08-10", "2027-10-06"], ["2027-09-07", "2027-11-14"], ["2027-05-30", null]], missed: 6, book: ["2027-03-17", "2027-04-27"], moves: 14 }],
    [95, { live: ["2027-09-08", "2027-11-16"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-23", "2027-08-02"], ["2027-08-11", "2027-10-07"], ["2027-09-08", "2027-11-16"], ["2027-05-30", null]], missed: 6, book: ["2027-03-18", "2027-04-28"], moves: 14 }],
    [96, { live: ["2027-09-08", "2027-11-16"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-23", "2027-08-02"], ["2027-08-11", "2027-10-07"], ["2027-09-08", "2027-11-16"], ["2027-05-30", null]], missed: 6, book: ["2027-03-18", "2027-04-28"], moves: 14 }],
    [97, { live: ["2027-09-09", "2027-11-17"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-24", "2027-08-04"], ["2027-08-12", "2027-10-11"], ["2027-09-09", "2027-11-17"], ["2027-05-30", null]], missed: 6, book: ["2027-03-21", "2027-04-29"], moves: 14 }],
    [98, { live: ["2027-09-09", "2027-11-17"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-24", "2027-08-04"], ["2027-08-12", "2027-10-11"], ["2027-09-09", "2027-11-17"], ["2027-05-30", null]], missed: 6, book: ["2027-03-21", "2027-04-29"], moves: 14 }],
    [99, { live: ["2027-09-12", "2027-11-18"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-27", "2027-08-05"], ["2027-08-15", "2027-10-12"], ["2027-09-12", "2027-11-18"], ["2027-05-30", null]], missed: 6, book: ["2027-03-22", "2027-05-02"], moves: 14 }],
    [100, { live: ["2027-09-12", "2027-11-18"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-27", "2027-08-05"], ["2027-08-15", "2027-10-12"], ["2027-09-12", "2027-11-18"], ["2027-05-30", null]], missed: 6, book: ["2027-03-22", "2027-05-02"], moves: 14 }]
  ];
  var STARTS = [["2027-04-05", "2027-05-16", "2027-09-26", "2027-12-08", 24], ["2027-04-06", "2027-05-17", "2027-09-27", "2027-12-09", 24], ["2027-04-07", "2027-05-18", "2027-09-28", "2027-12-13", 24], ["2027-04-08", "2027-05-19", "2027-09-29", "2027-12-14", 24], ["2027-04-11", "2027-05-20", "2027-09-30", "2027-12-15", 24], ["2027-04-12", "2027-05-23", "2027-10-03", "2027-12-19", 24], ["2027-04-13", "2027-05-24", "2027-10-04", "2027-12-20", 24], ["2027-04-14", "2027-05-25", "2027-10-05", "2027-12-22", 24], ["2027-04-15", "2027-05-26", "2027-10-06", "2027-12-23", 24], ["2027-04-18", "2027-05-27", "2027-10-07", "2027-12-26", 24], ["2027-04-19", "2027-05-30", "2027-10-10", "2027-12-28", 24], ["2027-04-20", "2027-05-31", "2027-10-11", "2027-12-29", 24], ["2027-04-21", "2027-06-01", "2027-10-12", "2027-12-30", 24], ["2027-04-22", "2027-06-02", "2027-10-13", "2028-01-03", 24], ["2027-04-25", "2027-06-03", "2027-10-14", "2028-01-04", 24], ["2027-04-26", "2027-06-06", "2027-10-17", "2028-01-06", 24], ["2027-04-27", "2027-06-07", "2027-10-18", "2028-01-09", 24], ["2027-04-28", "2027-06-08", "2027-10-19", "2028-01-10", 24], ["2027-04-29", "2027-06-09", "2027-10-20", "2028-01-12", 24]];
  var BEGIN = [...new Map(AT.map(([, r]) => [r.book[0], r])).values()];

  // pages/workbench/src/schedule.mjs
  var mine = work.filter((t) => t.people.includes("layla") && t.done < 100);
  var critical = work.filter((t) => t.crit && t.done < 100);
  var KEEP = { all: work, path: critical, late: lateNow, behind, dates: promised.filter((t) => t.done < 100), mine };
  var modeOf = (s) => s.movedIt ? "moved" : s.mode;
  var keeps = (s, k = s.show) => s.movedIt && k === "behind" ? [] : KEEP[k];
  var room = () => env.width - columns[env.size === "desktop" && env.rail ? "railed" : env.size].start - 24;
  var rowsOf = (s) => TASKS.filter((t) => t.kind === "phase" ? inPhase(t).some((c) => keeps(s).includes(c)) : keeps(s).includes(t) && !(s.show === "all" && s.folded.includes(phaseOf(t).n)));
  var FILTERS = (s) => [["all", L("All", "الكل"), work.length], ["late", L("Late", "متأخرة"), lateNow.length, "latew"], ["behind", L("Should have started", "كان مقررًا أن تبدأ"), keeps(s, "behind").length], ["dates", L("Contract dates", "مواعيد العقد"), KEEP.dates.length], ["mine", L("Mine", "مهامي"), mine.length]];
  var filters = (s) => words2("show", FILTERS(s), s.show, { label: L("Show", "العرض") });
  var reading = (s) => either("mode", [["plan", L("As planned", "كما خُطط")], ["now", L("From today", "من اليوم")]], s.mode, L("Which dates", "أي مواعيد"));
  var ZOOM = () => ({ fit: L("Whole project", "المشروع كله"), months: L("Months", "أشهر"), weeks: L("Weeks", "أسابيع") });
  var layersOf = (s) => [
    { name: L("Critical path", "المسار الحرج"), note: L(`${critical.length} tasks left on it`, `بقيت عليه ${critical.length} مهمة`), icon: "Path", to: "layer:path", on: !!s.path },
    { name: L("Links", "الروابط"), note: L("What waits for what", "ما ينتظر ماذا"), icon: "LinkSimple", to: "layer:links", on: !!s.links },
    ...env.size === "desktop" ? [{ name: L("Names", "الأسماء"), note: L("Who has each task", "من يتولى كل مهمة"), icon: "UserPlus", to: "layer:people", on: s.people }] : [],
    { name: L("Baseline", "خط الأساس"), note: L(`Saved on ${shortDate("2026-12-01")}. No date has moved since.`, `حُفظ في ${shortDate("2026-12-01")}، ولم يتحرّك موعد منذ ذلك الحين.`), icon: "Stack", to: "layer:base", on: !!s.base }
  ];
  var folded2 = (s) => env.size === "desktop" ? [] : [{ name: L("Undo", "تراجع"), icon: "ArrowUUpLeftBold", flip: true, off: !s.movedIt, to: "unmove" }, { name: L("Redo", "إعادة"), icon: "ArrowUUpRightBold", flip: true, off: true }, { name: L("Choose several", "اختيار عدة مهام"), icon: "CheckCircle" }, null, ...phone() || s.view === "table" ? [] : [...layersOf(s), null]];
  var menusOf = (s) => menu("zoom", Object.entries(ZOOM()).map(([k, name]) => ({ name, to: `zoom:${k}`, on: s.zoom === k }))) + menu("layers", layersOf(s)) + menu("more", [
    ...folded2(s),
    { name: L("Working days", "أيام العمل"), note: L("Sunday to Thursday, no holidays set", "من الأحد إلى الخميس، بلا عطل محددة"), icon: "CalendarDots" },
    { name: L("Save a baseline", "حفظ خط أساس"), icon: "Stack" },
    null,
    { name: L("Import from Microsoft Project or Excel", "الاستيراد من Microsoft Project أو Excel"), icon: "UploadSimple" },
    { name: L("Export as PDF, Excel or Project", "تصدير بصيغة PDF أو Excel أو Project"), icon: "DownloadSimple" },
    ...phone() ? [] : [null, { name: L("Keyboard shortcuts", "اختصارات لوحة المفاتيح"), icon: "ListBullets" }]
  ]);
  var small2 = (words22, cls = "mute") => `<small class="t-small nb ${cls}">${words22}</small>`;
  var startOf = (t, s) => t.began ? t.began : modeOf(s) !== "plan" && t.now ? t.now[0] : t.from;
  var finishOf = (t, s) => t.ended ? t.ended : modeOf(s) !== "plan" && t.now ? t.now[1] : t.to;
  var finishCell = (t, s) => {
    const v = finishOf(t, s);
    const past = modeOf(s) !== "plan" && t.now && t.due ? pastSaid(t, v) : "";
    return `${past ? `<b class="b">${shortDate(v)}</b>` : shortDate(v)}${past ? small2(past, `latew m5${past.length > 18 ? " wrap" : ""}`) : t.ended && t.ended !== t.to ? small2(L(`planned ${shortDate(t.to)}`, `المخطط ${shortDate(t.to)}`)) : ""}`;
  };
  var asTable = (s) => {
    const rows = rowsOf(s);
    const mid = env.size === "tablet";
    const groups = TASKS.filter((t) => t.kind === "phase" && rows.includes(t)).map((p) => {
      const all = inPhase(p);
      const n = all.filter((c) => c.done === 100).length;
      const shut = s.folded.includes(p.n) && s.show === "all";
      const [a, b] = modeOf(s) !== "plan" && p.now ? p.now : realDays(p);
      return {
        head: `<button class="g-fold" data-do="fold:${p.n}" data-key="fold:${p.n}" aria-expanded="${!shut}">${icon(shut ? "CaretRightBold" : "CaretDownBold", { size: 12, flip: shut })}<b class="t-note b">${typed(p.name)}</b></button><span class="t-note mute">${L(`${shortDate(a)} to ${shortDate(b)}`, `من ${shortDate(a)} إلى ${shortDate(b)}`)}</span><span class="t-note mute">${n === all.length ? L("Done", "مكتملة") : n ? L(`${n} of ${all.length} done`, `اكتمل ${n} من ${all.length}`) : ""}</span>`,
        rows: rows.filter((t) => t.kind !== "phase" && phaseOf(t) === p).map((t) => ({ ...t, id: t.n, plain: t.name }))
      };
    });
    const C = {
      n: { key: "n", name: L("Row", "الصف"), w: mid ? 74 : 56, pin: !mid, end: true, html: (t) => `<span class="mute">${t.n}</span>` },
      name: { key: "name", name: L("Task", "المهمة"), w: mid ? 206 : 268, pin: true, main: true, grow: true, html: (t) => `<button class="rn two" data-do="open:${t.n}" data-key="open:${t.n}">${typed(t.name)}</button>` },
      state: { key: "state", name: L("State", "الحالة"), w: 254, html: (t) => stateCell(s.movedIt && t.behind ? { ...t, behind: 0 } : t) },
      from: { key: "from", name: L("Start", "البداية"), w: env.rtl ? 104 : 74, end: true, html: (t) => shortDate(startOf(t, s)) },
      to: { key: "to", name: L("Finish", "النهاية"), w: 130, end: true, html: (t) => finishCell(t, s) },
      due: { key: "due", name: L("Due", "الاستحقاق"), w: 118, end: true, html: (t) => t.done === 100 ? "" : owes(t) },
      who: { key: "who", name: L("People", "الأشخاص"), w: 186, html: (t) => person(t.people) },
      done: { key: "done", name: L("Done", "المنجز"), w: 70, end: true, html: (t) => t.kind === "milestone" ? "" : t.done ? percent(t.done) : "" },
      days: { key: "days", name: L("Length", "المدة"), w: 140, end: true, html: (t) => t.kind === "milestone" ? L("Milestone", "مَعلَم") : workingDays(t.days) },
      after: { key: "after", name: L("After", "بعد"), w: 140, html: (t) => t.after ? `<bdi dir="ltr" class="num">${t.after}</bdi>` : "" },
      room: { key: "room", name: L("Room", "الفائض الزمني"), w: 140, end: true, html: (t) => t.done === 100 ? "" : t.room ? workingDays(t.room) : `<span class="mute">${L("None", "لا شيء")}</span>` }
    };
    const cols = (mid ? ["name", "state", "to", "from", "due", "who", "done", "days", "n", "after", "room"] : ["n", "name", "state", "from", "to", "due", "who", "done", "days", "after", "room"]).map((k) => C[k]);
    return table({ label: L("The Schedule as a table", "الجدول الزمني قائمةً"), cols, groups, room: room(), chosen: s.chosen, pick: true, foot: L("After: FS finish to start, SS start to start, FF finish to finish, SF start to finish. Room is how long a task can wait before the project’s end moves.", "بعد: FS من نهاية إلى بداية، SS من بداية إلى بداية، FF من نهاية إلى نهاية، SF من بداية إلى نهاية. الفائض الزمني ما تحتمله المهمة من تأجيل قبل أن يتغيّر موعد نهاية المشروع.") });
  };
  var lands = () => L(`Go-live lands on <span class="latew nb">${date(GOLIVE.plan)}</span> <span class="nb">if the rest goes to plan</span>`, `موعد التشغيل <span class="latew nb">${date(GOLIVE.plan)}</span>${phone() ? "<br>" : " "}<span class="nb">إن سار الباقي حسب الخطة</span>`);
  var until = () => env.size === "tablet" ? L("6 contract dates would be missed.", "تفوت 6 مواعيد في العقد.") : L(`${date("2027-08-22")} in the Schedule until the work is moved. <span class="nb">6 contract dates</span> would be missed.`, `${date("2027-08-22")} في الجدول الزمني إلى أن يُنقل العمل. <span class="nb">تفوت 6 مواعيد في العقد.</span>`);
  var moveGo = () => go(L(`Move ${moved.length} tasks`, `نقل ${moved.length} مهمة`), "move");
  var MOVED = () => done(L("24 tasks moved to start from today", "نُقلت 24 مهمة لتبدأ من اليوم"), "", "move");
  var undo = () => act(L("Undo", "تراجع"), "unmove");
  var moveBar = (s) => s.movedIt ? `<div class="bar0"><div class="words"><p>${MOVED()}</p><p class="t-note mute">${L("The baseline and the contract’s dates stay.", "يبقى خط الأساس ومواعيد العقد كما هي.")}</p></div><div class="acts">${undo()}</div></div>` : footBar({ said: lands(), note: until(), acts: `${act(L("Try something else", "تجربة تغيير آخر"), "whatif")}${moveGo()}` });
  var heldBar = (s) => s.movedIt ? `<div class="bar0">${MOVED()}<span style="margin-inline-start:auto">${undo()}</span></div>` : held(L(`<b class="b latew nb">Go-live ${shortDate(GOLIVE.plan)}</b><span class="mute t-small">if the rest goes to plan</span>`, `<b class="b latew nb">التشغيل ${shortDate(GOLIVE.plan)}</b><span class="mute t-small">إن سار الباقي حسب الخطة</span>`), moveGo());
  var pickBar = (s) => {
    const n = s.chosen.length;
    const b = (ic, w, to) => `<button class="pick" data-do="${to}" data-key="${to}">${icon(ic)}${w}</button>`;
    const t = (to, ic, w, o) => tool(to, ic, w, o);
    return `<div class="bar0 tight"><b class="t-note b nb">${L(`${n} chosen`, `اختيرت ${n === 1 ? "مهمة" : n === 2 ? "مهمتان" : count(n, [], ["", "", "مهام", "مهمة", "مهمة"])}`)}</b><i class="hr"></i>${b("UserPlus", L("Assign", "إسناد"), "assign")}${b("CalendarDots", L("Shift dates", "تغيير المواعيد"), "shift")}${b("CheckCircle", L("Set status", "تعيين الحالة"), "status")}${b("LinkSimple", L("Link in order", "ربط بالتتابع"), "link")}<span class="far"><span class="set">${t("outdent", "TextOutdent", L("Outdent", "إزاحة للخارج"), { flip: true, keys: "Alt+Shift+ArrowLeft" })}${t("indent", "TextIndent", L("Indent", "إزاحة للداخل"), { flip: true, keys: "Alt+Shift+ArrowRight" })}${t("up", "ArrowUp", L("Move up", "نقل للأعلى"))}${t("down", "ArrowDown", L("Move down", "نقل للأسفل"))}</span><i class="hr"></i>${t("delete", "Trash", L("Delete", "حذف"))}${t("unchoose", "XBold", L("Choose none", "إلغاء الاختيار"))}</span></div>`;
  };
  var sep = '<span class="mute"> · </span>';
  var who = (t) => `<span class="mute">${names(t.people)}</span>`;
  var dayRow = (t, when, what, note2, { tone = "", mark } = {}) => `<li><button class="d-row" data-do="open:${t.n}" data-key="open:${t.n}"><span class="dt"><span class="t-note b num nb ${tone}">${shortDate(when)}</span>${t.kind === "milestone" ? `<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">${milestone(mark ?? (t.done === 100 ? "done" : "open"), 7, 7, 6)}</svg>` : `<span class="t-small mute">${what}</span>`}</span><span class="grow"><span class="nm two">${env.rtl ? line(t.name) : typed(t.name)}</span><span class="t-note" style="display:block">${note2}</span></span>${faces(t.people.slice(0, 1))}</button></li>`;
  var WHAT = () => ({ due: L("due", "الاستحقاق"), start: L("starts", "البدء"), end: L("ends", "النهاية") });
  var byDate = (s) => {
    const mode = modeOf(s);
    const now = mode !== "plan";
    const list2 = keeps(s);
    const W = WHAT();
    const sec = (title, n, rows, tone) => rows.length ? `<section class="d-sec"><h2 class="t-name">${title}${n ? `<span class="t-note num ${tone ?? "mute"}">${n}</span>` : ""}</h2><ul class="rows">${rows.join("")}</ul></section>` : "";
    const at2 = (t) => now && t.now ? t.now : [t.from, t.to];
    const nextOf = (t) => t.kind === "milestone" ? at2(t)[1] : at2(t)[0];
    const late = mode === "now" ? [] : list2.filter((t) => t.late).sort((a, b) => b.late - a.late);
    const going = mode === "now" ? list2.filter((t) => t.done && t.done < 100) : [];
    const slow = now ? [] : list2.filter((t) => t.behind).sort((a, b) => day(a.from) - day(b.from));
    const rest = list2.filter((t) => t.done < 100 && ![late, slow, going].some((l) => l.includes(t))).sort((a, b) => day(nextOf(a)) - day(nextOf(b)) || a.n - b.n);
    const months = [...new Set(rest.map((t) => nextOf(t).slice(0, 7)))];
    const doneOnes = list2.filter((t) => t.done === 100);
    const past = (t) => now && t.due ? pastSaid(t, at2(t)[1]) : "";
    const due = (t) => owes(t) && t.done < 100 ? L(`due ${owes(t)}`, `الاستحقاق ${owes(t)}`) : "";
    const say = (t) => t.kind === "milestone" ? past(t) ? `<b class="b latew nb">${past(t)}</b><span class="mute">${L(", ", "، ")}${due(t)}</span>` : due(t) ? `<span class="mute">${due(t).replace(/^due/, "Due")}</span>` : who(t) : `${L(`To ${shortDate(at2(t)[1])}`, `حتى ${shortDate(at2(t)[1])}`)}${past(t) ? `${L(", ", "، ")}<b class="b latew nb">${past(t)}</b>` : due(t) ? `<span class="nb">${L(", ", "، ")}${due(t)}</span>` : ""}${sep}${who(t)}`;
    return sec(L("Late", "متأخرة"), late.length, late.map((t) => dayRow(t, t.on, W.due, `${lateLine(t)}${sep}${who(t)}`, { tone: "latew" })), "latew") + sec(L("Should have started", "كان مقررًا أن تبدأ"), slow.length, slow.map((t) => dayRow(t, t.from, W.start, say(t)))) + sec(L("In progress", "قيد التنفيذ"), going.length, going.map((t) => dayRow(t, t.now[1], W.end, `${L(`${percent(t.done)} done`, `اكتمل ${percent(t.done)}`)}${sep}${who(t)}`))) + months.map((m) => {
      const r = rest.filter((t) => nextOf(t).startsWith(m));
      return sec(month(Number(m.slice(5)) - 1, false), 0, r.map((t) => dayRow(t, nextOf(t), W.start, say(t), { mark: mode === "now" ? past(t) ? "late" : "forecast" : "open" })));
    }).join("") + (doneOnes.length ? `<section class="d-sec">${act(L(`${doneOnes.length} done`, `${doneOnes.length} مكتملة`), "donelist", { icon: icon("CaretDownBold", { size: 12 }), open: !!s.donelist })}${s.donelist ? `<ul class="rows">${doneOnes.map((t) => dayRow(t, t.ended ?? t.to, W.end, who(t))).join("")}</ul>` : ""}</section>` : "");
  };
  var lane = (w, t, s) => {
    const X = scale(day(RANGE[0]), day(RANGE[1]), 0, w);
    const m = marksOf(t, X, 9, { mode: modeOf(s), reach: 8 });
    return frame({ w, h: 18, svg: vline(X.at(day(GOLIVE.due) + 1), 0, 18, { line: "var(--ink)", w: 1 }) + vline(X.at(day(TODAY)), 0, 18, { line: "var(--today)", w: 2, cap: "round" }) + m.under, over: m.over });
  };
  var laneWords = (t, s) => {
    const mode = modeOf(s);
    const next = mode !== "plan" && t.now;
    const to = next ? t.now[1] : t.ended ?? t.to;
    const past = next && t.due ? pastSaid(t, to) : "";
    if (past) return ["", `<b class="b">${shortDate(to)}</b>${L(", ", "، ")}<b class="b latew">${past}</b>`];
    if (t.late && mode !== "now") return ["", `${lateLine(t)}${t.done ? `${sep}<span class="mute">${L(`${percent(t.done)} done`, `اكتمل ${percent(t.done)}`)}</span>` : ""}`];
    if (owes(t) && t.done < 100) return ["", `${shortDate(to)}<span class="mute">${L(`, due ${owes(t)}`, `، والاستحقاق ${owes(t)}`)}</span>`];
    return [`<span class="mute">${shortDate(to)}</span>`, ""];
  };
  var byPhase = (s) => TASKS.filter((t) => t.kind === "phase" && inPhase(t).some((c) => keeps(s).includes(c))).map((p) => {
    const all = inPhase(p);
    const n = all.filter((c) => c.done === 100).length;
    const shut = s.folded.includes(p.n);
    const list2 = all.filter((c) => keeps(s).includes(c));
    const [a, b] = modeOf(s) !== "plan" && p.now ? p.now : realDays(p);
    return `<section><h2><button class="p-head" data-do="fold:${p.n}" data-key="fold:${p.n}" aria-expanded="${!shut}"><span class="l1">${icon(shut ? "CaretRightBold" : "CaretDownBold", { size: 12, flip: shut })}<b class="t-body b">${typed(p.name)}</b><span class="t-note mute" style="margin-inline-start:auto;font-weight:400">${n === all.length ? L("Done", "مكتملة") : n ? L(`${n} of ${all.length} done`, `اكتمل ${n} من ${all.length}`) : ""}</span></span><span class="t-note mute" style="display:block;font-weight:400;padding-inline-start:20px">${L(`${shortDate(a)} to ${shortDate(b)}`, `من ${shortDate(a)} إلى ${shortDate(b)}`)}</span></button></h2>${shut ? "" : `<ul class="lanes">${list2.map((t) => {
      const [end, note2] = laneWords(t, s);
      return `<li><button class="p-lane" data-do="open:${t.n}" data-key="open:${t.n}"><span class="l1 t-note"><span class="m5 two">${env.rtl ? line(t.name) : typed(t.name)}</span>${end ? `<span class="nb">${end}</span>` : ""}</span>${note2 ? `<span class="t-note" style="display:block">${note2}</span>` : ""}<span data-draw="lane" data-n="${t.n}" style="display:block;margin-top:6px"></span></button></li>`;
    }).join("")}</ul>`}</section>`;
  }).join("");
  var phoneAxis = (w) => {
    const k = env.scale;
    const X = scale(day(RANGE[0]), day(RANGE[1]), 0, w);
    const t0 = X.at(day(TODAY));
    const c0 = X.at(day(GOLIVE.due) + 1);
    const top = 24 * k;
    const h = 44 * k;
    const of = k > 1.5 ? [6] : [3, 6, 9];
    const first = [[0, 0], ...of.map((i) => [i, X.at(day(`2027-${String(i + 1).padStart(2, "0")}-01`))])];
    const said = shortDate(GOLIVE.due);
    return frame({ w, h, svg: path(first.slice(1).map(([, x]) => `M${x} ${top}V${h}`).join(""), { line: "var(--hair)", w: 1 }) + vline(t0, top, h, { line: "var(--today)", w: 2, cap: "round" }) + vline(c0, top, h, { line: "var(--ink)", w: 1.5 }), labels: [label(t0, L(3, 1) * k, `<span class="t-small b todayw">${L("Today", "اليوم")}</span>`, { w: 70 * k, a: "mid" }), label(c0, L(3, 1) * k, `<span class="t-small b nb">${said}</span>`, { w: 90 * k, a: "mid" }), ...first.map(([i, x]) => label(x + (i ? 5 : 0), 23 * k, `<span class="t-small mute">${month(i)}</span>`, { w: 60 * k, silent: true }))] });
  };
  var onPhone = (s) => s.view === "phase" ? `<div class="p-axis" data-draw="axis"></div>${byPhase(s)}` : byDate(s);
  var FIRST = STARTS[0];
  var LAST = STARTS.at(-1);
  var answer = (v) => STARTS.find(([d]) => d >= v) ?? LAST;
  var GIVE = { limits: () => [FIRST[0], LAST[0]], notes: () => [{ date: FIRST[0], words: L("at the earliest", "أقرب موعد") }] };
  var shiftPanel = (s) => () => {
    const t = byRow[13];
    const [from, to, live, pace] = answer(s.start);
    const after = between(FIRST[0], s.start);
    const arrow2 = icon("ArrowRightBold", { size: 12, flip: true, cls: "mid0" });
    const row = (name, note2, was, is, tone = "") => `<li class="row chg0"><span class="grow"><span class="m5" style="display:block">${name}</span>${note2 ? `<span class="t-note mute" style="display:block">${note2}</span>` : ""}</span><span class="t-body num nb">${was === is ? "" : `<span class="mute"><span class="sr">${L("from", "من")} </span>${shortDate(was)}</span> ${arrow2}<span class="sr"> ${L("to", "إلى")}</span> `}<b class="b ${tone}">${shortDate(is)}</b></span></li>`;
    return panel2({
      fit: true,
      title: L("Move the start", "تغيير البداية"),
      body: `<p class="who">${faceOf(t.people[0])}<span><b class="b" style="display:block">${typed(t.name)}</b><span class="t-note mute">${typed(nameOf(t.people[0]))}</span></span></p>
    <p class="t-note" style="margin:12px 0 14px">${L(`${shortDate(t.from)} to ${shortDate(t.to)} in the Schedule. From today it can start on ${date(FIRST[0])} at the earliest.`, `من ${shortDate(t.from)} إلى ${shortDate(t.to)} في الجدول الزمني. وأقرب موعد لبدئها من اليوم ${date(FIRST[0])}.`)}</p>
    ${givenDay(s, "start", { notes: GIVE.notes(), label: L("The day it starts", "يوم البدء"), w: Math.min(env.width, 420) - 40, under: from !== s.start ? L(`A day off. Work starts on ${date(from)}`, `يوم عطلة، ويبدأ العمل في ${date(from)}`) : after ? L(`${days(after)} after the earliest start`, `بعد أقرب موعد بـ${daysOf(after)}`) : L("The day after the design is accepted", "اليوم التالي لقبول التصميم") })}
    <ul class="rows" style="margin-top:12px">${row(L("It finishes", "تنتهي"), "", FIRST[1], to)}${row(L("Go-live", "التشغيل"), L("if the rest goes to plan", "إن سار الباقي حسب الخطة"), FIRST[2], live, "latew")}${row(L("Go-live", "التشغيل"), L("at the pace so far", "بالوتيرة الحالية"), FIRST[3], pace, "latew")}</ul>`,
      foot: `${go(L(`Start on ${date(from)}`, `البدء في ${date(from)}`), "saveshift", { wide: true })}`
    });
  };
  var given = giving({ ...GIVE, set: (a, key, v) => {
    a.state[key] = v;
    a.state.panel = shiftPanel(a.state);
    a.render();
  } });
  var nothing = () => {
    const w = Math.min(room(), 1104);
    const small3 = phone();
    const W = small3 ? env.width - 40 : w;
    const X = scale(day(RANGE[0]), day(RANGE[1]), 0, W);
    const t0 = X.at(day("2027-01-10"));
    const c0 = X.at(day(GOLIVE.due) + 1);
    const said = env.scale > 1.5 ? shortDate(GOLIVE.due) : L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`);
    const draw = frame({ w: W, h: 188, svg: rect(t0, 96, c0 - t0, 44, 12, { line: "var(--control)", w: 1.5, dash: "4 4" }) + vline(t0, 34, 188, { line: "var(--today)", w: 2 }) + vline(c0, 34, 188, { line: "var(--ink)", w: 1.5 }), over: milestone("open", c0, 118, 7), labels: [label(t0, 10, `<span class="t-small b todayw">${L("Today", "اليوم")}</span>`, { w: 60 * env.scale, a: small3 ? "start" : "mid" }), label(c0, 10, `<span class="t-small b nb">${said}</span>`, { w: 160 * (env.scale > 1.5 ? 1 : env.scale), a: env.scale > 1.5 ? "end" : "mid" }), label((t0 + c0) / 2, 118, `<span class="t-note mute">${L("233 days for the work", "233 يومًا للعمل")}</span>`, { w: 200, a: "mid", mid: true })] });
    return `<div class="none0">${draw}<h2 class="t-name">${L("No tasks yet", "لا مهام بعد")}</h2><p class="t-body mute">${L("Add the first one, or bring a plan you already have. Each task takes its place between today and the contract’s day.", "تبدأ الخطة بأول مهمة أو باستيراد خطة قائمة، وتأخذ كل مهمة مكانها بين اليوم وموعد العقد.")}</p><div class="acts">${act(L("Import from Microsoft Project or Excel", "الاستيراد من Microsoft Project أو Excel"), "import")}</div></div>`;
  };
  var FRAME = { space: "plan", sub: "schedule" };
  var schedule_default = {
    title: ["Schedule", "الجدول الزمني"],
    frame: FRAME,
    bare: true,
    state: (o) => ({ mode: ["now", "nowphase"].includes(o.state) ? "now" : "plan", movedIt: o.state === "moved", empty: o.state === "empty", view: { table: "table", phase: "phase", nowphase: "phase" }[o.state] ?? "time", show: o.state === "late" ? "late" : "all", folded: [1], chosen: o.state === "chosen" ? [13, 14] : [], path: o.state === "path", people: true, zoom: o.state === "weeks" ? "weeks" : "fit", start: "2027-04-12", shifting: o.state === "shift" }),
    render(s) {
      const small3 = phone();
      const mid = env.size === "tablet";
      const views = words2("view", small3 ? [["time", L("By date", "حسب التاريخ")], ["phase", L("By phase", "حسب المرحلة")]] : [["time", L("Timeline", "المخطط الزمني")], ["table", L("Table", "قائمة المهام")]], s.view, { label: L("How to see it", "طريقة العرض") });
      const waits = s.movedIt || s.mode === "now";
      const add = waits && !s.movedIt || s.chosen.length ? second : go;
      const W = room();
      const zoom = { fit: 0, months: 5.2, weeks: 13 }[s.zoom];
      const rows = rowsOf(s);
      const addIt = small3 ? tool("add", "PlusBold", L("Add a task", "إضافة مهمة")) : add(L("Add a task", "إضافة مهمة"), "add");
      if (s.empty) return bench({ ...FRAME, count: 0, early: true }, { line: { name: L("Schedule", "الجدول الزمني"), end: addIt }, body: nothing(), menus: menusOf(s) });
      return bench(this.frame, {
        line: { name: L("Schedule", "الجدول الزمني"), count: count(work.length, ["task", "tasks"], ["", "", "مهام", "مهمة", "مهمة"]), views, end: small3 ? `${tool("more", "DotsThreeBold", L("More", "المزيد"), { menu: "more" })}${addIt}` : `${mid ? "" : `${tool("undo", "ArrowUUpLeftBold", L("Undo", "تراجع"), { flip: true, off: !s.movedIt, keys: "Control+Z" })}${tool("redo", "ArrowUUpRightBold", L("Redo", "إعادة"), { flip: true, off: true, keys: "Control+Shift+Z" })}`}${tool("more", "DotsThreeBold", L("More", "المزيد"), { menu: "more" })}${addIt}` },
        row: small3 ? `${reading(s)}<span class="at-end">${drop("zoom", { all: L("All", "الكل"), late: L("Late", "متأخرة"), behind: L("To start", "لم تبدأ"), dates: L("Contract", "العقد"), path: L("Critical", "الحرج"), mine: L("Mine", "مهامي") }[s.show], { icon: "FunnelSimple" })}</span>` : `${filters(s)}<span class="at-end both">${reading(s)}${s.view === "table" ? "" : `${drop("zoom", ZOOM()[s.zoom])}${mid ? "" : drop("layers", L("Show", "إظهار"))}`}</span>`,
        body: small3 ? `${waits && !s.movedIt ? result(lands(), until(), act(L("Try something else", "تجربة تغيير آخر"), "whatif", { sm: true })) : ""}${onPhone(s)}` : s.view === "table" ? asTable(s) : gantt({ rows, room: W, pane: mid ? 272 : paneFor(work, { most: W * 0.4 }), H: mid ? 48 : 36, mode: modeOf(s), path: s.path, chosen: s.chosen, folded: s.show === "all" ? s.folded : [], zoom, people: s.people && !mid, links: s.links }),
        foot: s.chosen.length ? pickBar(s) : waits ? small3 ? heldBar(s) : moveBar(s) : "",
        menus: small3 ? menu("zoom", [...FILTERS(s).slice(0, 4), ["path", L("On the critical path", "على المسار الحرج"), critical.length], ...FILTERS(s).slice(4)].map(([k, name, n]) => ({ name: `${name} <span class="mute num">${n}</span>`, to: `show:${k}`, on: s.show === k }))) + menusOf(s).replace(/^.*?(?=<div class="menu" id="layers")/s, "") : menusOf(s)
      });
    },
    draw: { axis: (w) => phoneAxis(w), lane: (w, s, d) => lane(w, byRow[d.n], s) },
    after(s) {
      named(L("Schedule", "الجدول الزمني"));
      if (!phone()) {
        keepPlace(s, () => [openAt([], { fit: 0, months: 5.2, weeks: 13 }[s.zoom]) || 0, 0]);
        edges();
      } else watchResult();
    },
    opens: (s) => s.shifting ? shiftPanel(s) : null,
    listen: given.listen,
    on: {
      ...given.on,
      view: (v, a) => {
        a.state.view = v;
        a.state.place = null;
        a.render();
      },
      mode: (v, a) => {
        a.state.mode = v;
        if (v === "now") a.state.movedIt = false;
        a.render();
        a.tell(v === "now" ? L(`Everything unfinished starts today. Go-live lands on ${date(GOLIVE.plan)}.`, `كل عمل غير منجز يبدأ اليوم. موعد التشغيل ${date(GOLIVE.plan)}.`) : L("The dates as planned", "المواعيد كما خُططت"));
      },
      show: (v, a) => {
        a.state.show = v;
        a.render();
        const n = keeps(a.state).length;
        a.tell(L(`${n} shown`, `المعروض ${n}`));
      },
      zoom: (v, a) => {
        a.state.zoom = v;
        a.state.place = null;
        a.render();
      },
      layer: (v, a) => {
        a.state[v] = !a.state[v];
        a.render();
      },
      fold: (n, a) => {
        const f2 = a.state.folded;
        a.state.folded = f2.includes(+n) ? f2.filter((x) => x !== +n) : [...f2, +n];
        a.render();
      },
      choose: (n, a) => {
        const c = a.state.chosen;
        a.state.chosen = c.includes(+n) ? c.filter((x) => x !== +n) : [...c, +n];
        a.render();
      },
      unchoose: (_, a) => {
        a.state.chosen = [];
        a.render();
      },
      donelist: (_, a) => {
        a.state.donelist = !a.state.donelist;
        a.render();
      },
      /* The work moves, the reading goes back to the plan's own dates, which are now these, and the arrow in the line can take it back. */
      move: (_, a) => {
        a.state.movedIt = true;
        a.state.mode = "plan";
        a.render();
        a.land("move");
      },
      unmove: (_, a) => {
        a.state.movedIt = false;
        a.state.mode = "now";
        a.render();
        a.land("move");
      },
      undo: (_, a) => {
        if (!a.state.movedIt) return;
        a.state.movedIt = false;
        a.state.mode = "now";
        a.render();
      },
      whatif: () => {
        location.href = `whatif.html${location.hash.replace(/,?state=[^,]*/, "")}`;
      },
      open: (n, a, el) => {
        if (phone() && +n === 13) a.open(shiftPanel(a.state), el);
      },
      saveshift: (_, a) => a.close()
    }
  };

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
    const drawAll = (names2) => {
      for (const host of document.querySelectorAll("[data-draw]")) if (!names2 || names2.includes(host.dataset.draw)) {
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
      const held2 = document.activeElement;
      const focus = held2?.dataset?.key;
      const inPanel = !!held2?.closest?.(".panel");
      const y = scrollY;
      const stood = focus && !held2.closest(".panel,.dock,.top,.side,.rail,.menu,.leaf") ? held2.getBoundingClientRect().top : null;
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
        fold();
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
      const more2 = t.closest("[data-more]");
      if (more2) {
        for (const li of more2.previousElementSibling.children) li.hidden = false;
        more2.previousElementSibling.children[FOLD].querySelector("a").focus();
        more2.remove();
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
          open(() => listPanel(page.lists[arg](state)), act2);
          return;
        }
        page.on?.[name]?.(arg, api, act2);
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
      page.on?.[name]?.(arg, api, f2);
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
  run(schedule_default);
})();
