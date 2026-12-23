/* eslint-disable */ /* Built by docs/ui/kit/paper/build.mjs; change the modules, not this file. */
(() => {
  // docs/ui/kit/lib/env.mjs
  var env = { lang: "en", rtl: false, size: "desktop", width: 1440, content: 1064, wide: true, look: "light", scale: 1, rail: false };
  var nameLines = () => env.scale >= 1.6 ? 4 : env.scale > 1.15 ? 3 : 2;
  var TOGETHER = /(\d) (?=(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|ريال|(?:or|أو) \d))|(Clause|البند|SAR|(?<=\d[ \u00a0])(?:or|أو)|(?<=Annex )B,|(?<=Annex\u00a0)B,) (?=[\dBM])|(Annex|الملحق) (?=[AB]\b)|(اكتمل|done|Done) (?=\d+%|\u2066)/g;
  var keep = (s2) => typeof s2 === "string" ? s2.replace(TOGETHER, (_, a, b, c, d) => `${a ?? b ?? c ?? d} `).replace(/What if…/g, "What if…").replace(/ماذا لو…/g, "ماذا لو…").replace(/Go-live/g, "Go-⁠live").replace(/go-live/g, "go-⁠live") : s2;
  var L = (en, ar2) => keep(env.lang === "ar" ? ar2 : en);
  var phone = () => env.size === "phone";
  var narrow = () => phone() && env.width < 360;
  var esc = (s2) => String(s2).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  var typed = (s2, lang = "en") => `<bdi lang="${lang}">${s2}</bdi>`;
  var DAY = 864e5;
  var day = (iso) => Math.round(Date.parse(`${iso}T00:00Z`) / DAY);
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
    const [one2, two, few, many, other = many] = ar2;
    return n === 1 ? one2 : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few : r >= 11 ? many : other}`;
  };
  var clause = (n) => L(`Clause ${n}`, `البند ${n}`);
  var annex = (n) => L(`Annex B, ${n}`, `الملحق B، البند ${n}`);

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
    const [where, text, note] = CLAUSES[key];
    const own = typeof where === "function";
    const place = own ? where() : typed(where);
    const end = key === "lesson" ? `<div class="acts" style="margin-top:6px">${[["Useful", "مفيد"], ["Make it a risk", "تحويله إلى خطر"], ["Not for this project", "لا يناسب هذا المشروع"]].map(([e, a]) => act(L(e, a), "none", { sm: true })).join("")}</div>` : own ? act(L("Open the dependency", "فتح الاعتمادية"), "#", { sm: true }) : act(L("Open the document", "فتح المستند"), "#", { sm: true });
    return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key).replace(/<[^>]+>/g, "")}"><p class="t-small mute">${words(key)} · ${place}</p><p class="quote${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:8px">${text}</p>${note ? `<p class="t-note mute" style="margin-top:8px">${note()}</p>` : ""}${end}</div>`;
  };
  var choices = (name, items, chosen, o = {}) => `<div class="choices" role="radiogroup" aria-label="${o.label}">${items.map(([id, html, cls = ""], i) => `<button class="choice ${cls}" role="radio" aria-checked="${chosen === id}" tabindex="${chosen === id || chosen === void 0 && i === 0 ? 0 : -1}" data-do="${name}:${id}" data-key="${name}:${id}">${html}<span class="tk">${icon("CheckBold", { size: 14 })}</span></button>`).join("")}</div>`;
  var caret = () => icon("CaretRightBold", { size: 14, flip: true, cls: "car" });
  var lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(" ")}</h1>`;
  var pageName = (name, end = "") => phone() ? `<p class="named t-note"><span class="m5">${name}</span>${end ? `<span class="mute">${end}</span>` : ""}</p>` : "";
  var head = (words2, way = "", o = {}) => `<header class="hd${o.tall ? " tall" : ""}${o.sub ? " sub" : ""}"><h2 class="${o.sub ? "t-name" : "t-title"}">${words2}</h2>${way ? `<span class="acts">${way}</span>` : ""}</header>`;
  var field = (labelText, input, o = {}) => `<label style="display:block"><span class="t-note b" style="display:block;margin-bottom:6px">${labelText}</span><span class="field${o.error ? " bad" : ""}">${input}${o.end ?? ""}</span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;

  // docs/ui/kit/paper/clauses.mjs
  Object.assign(CLAUSES, {
    2.1: ["Services agreement, page 1", "The Supplier shall <mark>design, build, test and deploy the Portal</mark>, including appointment booking, test results, prescription renewal requests and secure messaging with care teams."],
    2.2: ["Services agreement, page 1", "The Supplier shall <mark>integrate the Portal with the Client’s hospital information system</mark> through the interfaces listed in Annex A."],
    2.3: ["Services agreement, page 1", "The Supplier shall <mark>train up to forty (40) Client staff</mark> as trainers before Go-live."],
    3.1: ["Services agreement, page 2", "This Agreement <mark>starts on 10 January 2027</mark> (“the Start Date”) and ends twelve (12) months after Go-live, at the end of the warranty period."],
    4.1: ["Services agreement, page 2", "The Supplier shall deliver: (a) the solution design document; (b) the Portal release for user acceptance testing; (c) <mark>the production release</mark>; (d) <mark>the training materials</mark>; and (e) <mark>the operations handbook</mark>."],
    4.2: ["Services agreement, page 2", "The solution design document is <mark>due forty-five (45) days after the Start Date</mark>."],
    5.1: ["Services agreement, page 2", "The Client shall name a project sponsor and a single point of contact <mark>within five (5) working days</mark> of the Start Date."],
    5.2: ["Services agreement, page 2", "The Client shall provide access to test environments of the hospital information system <mark>within twenty (20) working days</mark> of the Start Date."],
    5.3: ["Services agreement, page 2", "The Client shall provide <mark>anonymised test data</mark> for user acceptance testing at least ten (10) working days before testing starts."],
    7.2: ["Services agreement, page 3", "The Portal release is accepted when it passes the acceptance tests agreed in the solution design document with <mark>no open critical or high-severity defects</mark>."],
    8.3: ["Services agreement, page 3", "The Client shall pay each valid invoice <mark>within forty-five (45) days</mark> of receipt."],
    9.1: ["Services agreement, page 3", "If Go-live is delayed beyond the date in clause 4.4 for reasons attributable to the Supplier, the Supplier shall pay <mark>a penalty of 0.5% of the total fee for each week of delay</mark>."],
    11.3: ["Services agreement, page 4", "The Supplier shall notify the Client of any personal data breach <mark>within twenty-four (24) hours</mark> of becoming aware of it."]
  });

  // docs/ui/kit/tokens.mjs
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
  var rem = (n, most) => most ? `min(${n / 16}rem,${Number((n * most).toFixed(2))}px)` : `${n / 16}rem`;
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
  var path = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.cap ? ` stroke-linecap="${o.cap}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.join ? ` stroke-linejoin="${o.join}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}${o.id ? ` data-id="${o.id}"` : ""}${o.tag ? ` ${o.tag}` : ""}/>`;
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
  var bar = (a, b, y, { kind = "past", tone = "var(--ink)", h = marks.bar.height } = {}) => {
    const w = Math.max(b - a, 1.5);
    if (kind === "past") return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone}" data-mark/>`;
    return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone}" stroke-width="1.5"${kind === "forecast" ? ' stroke-dasharray="4 3"' : ""} data-mark/>`;
  };
  var face = (initials, side2 = "us", size = "medium") => `<span class="face f-${side2}" style="--s:${marks.face[size]}px" aria-hidden="true">${initials}</span>`;

  // docs/ui/kit/parts/panel.mjs
  var panel = ({ title, mark = "", body: body2, foot = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body2}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>`;
  var FOLD = 10;
  var item = ({ name, note, end, state, plain }, i) => `<li${i >= FOLD ? " hidden" : ""} data-name="${plain ?? name.replace(/<[^>]+>/g, "")}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ""}<span class="grow"><span class="m5" style="display:block">${name}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ""}</span>${end ? `<span class="t-note end">${end}</span>` : ""}</a></li>`;
  var listPanel = ({ title, note = "", groups: groups2 }) => {
    const all2 = groups2.reduce((a, [, items]) => a + items.length, 0);
    return panel({ title, body: `${note ? `<p class="t-note mute" style="margin-bottom:12px">${note}</p>` : ""}${all2 > 20 ? `<label class="field" style="margin-bottom:8px">${icon("MagnifyingGlass")}<input data-find placeholder="${L("Find a name", "البحث عن اسم")}" aria-label="${L("Find a name", "البحث عن اسم")}"></label>` : ""}${groups2.map(([h, items, bare2]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare2 ? ` <span class="mute num">${items.length}</span>` : ""}</h3>` : ""}<ul class="rows">${items.map(item).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("")}` });
  };

  // docs/ui/kit/forms.mjs
  var EN = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var cap = (s2) => s2[0].toUpperCase() + s2.slice(1);
  var word = (n) => EN[n] ?? String(n);
  var ar = (n, one2, two, few, many) => n === 1 ? one2 : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
  var DAYS = ["", "يوم", "يومين", "ثلاثة أيام", "أربعة أيام", "خمسة أيام", "ستة أيام", "سبعة أيام", "ثمانية أيام", "تسعة أيام", "عشرة أيام"];
  var byDays = (n) => n <= 10 ? `ب${DAYS[n]}` : `بـ${n} يومًا`;
  var inDays = (n) => n === 0 ? "اليوم" : `خلال ${ar(n, "يوم واحد", "يومين", "أيام", "يومًا")}`;
  var s = (n, one2, many) => `${n} ${n === 1 ? one2 : many}`;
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
      met: { kind: "good", when: "A contract date was met in the last three days", ex: { early: 7 }, say: ({ early }) => [["A contract date met,", early ? `${s(early, "day", "days")} early` : "on its day"], ["مَعلَم في العقد تحقّق", early ? `قبل موعده ${byDays(early)}` : "في يومه"]] },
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
      early: { kind: "good", when: "The pace so far lands before the contract", ex: { on: "2027-08-24", early: 7 }, say: ({ on }) => [[date(on)], [date(on)]], under: ({ early }) => [`Go-live at the pace so far. ${s(early, "day", "days")} early`, `موعد التشغيل بالوتيرة الحالية. قبل موعده ${byDays(early)}`] },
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
      past: { kind: "trouble", when: "A decision is past its date", ex: { n: 3 }, say: ({ n }) => [[`A decision is ${s(n, "day", "days")}`, "past its date"], ["قرار تجاوز موعده", byDays(n)]] },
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
    const f = FORMS[page2].forms[key];
    return lone(f.say(values ?? f.ex)[env.lang === "ar" ? 1 : 0]);
  };

  // docs/ui/kit/paper/icons.mjs
  Object.assign(icons, {
    SquaresFour: "M104 40H56a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 64H56V56h48zm96-64h-48a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 64h-48V56h48zm-96 32H56a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16m0 64H56v-48h48zm96-64h-48a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16m0 64h-48v-48h48z",
    LinkSimple: "M165.66 90.34a8 8 0 0 1 0 11.32l-64 64a8 8 0 0 1-11.32-11.32l64-64a8 8 0 0 1 11.32 0M215.6 40.4a56 56 0 0 0-79.2 0l-30.06 30.05a8 8 0 0 0 11.32 11.32l30.06-30a40 40 0 0 1 56.57 56.56l-30.07 30.06a8 8 0 0 0 11.31 11.32l30.07-30.11a56 56 0 0 0 0-79.2m-77.26 133.82-30.06 30.06a40 40 0 1 1-56.56-56.57l30.05-30.05a8 8 0 0 0-11.32-11.32L40.4 136.4a56 56 0 0 0 79.2 79.2l30.06-30.07a8 8 0 0 0-11.32-11.31",
    EnvelopeSimple: "M224 48H32a8 8 0 0 0-8 8v136a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a8 8 0 0 0-8-8m-20.57 16L128 133.15 52.57 64ZM216 192H40V74.19l82.59 75.71a8 8 0 0 0 10.82 0L216 74.19z",
    ArrowsOutSimple: "M216 48v48a8 8 0 0 1-16 0V67.31l-50.34 50.35a8 8 0 0 1-11.32-11.32L188.69 56H160a8 8 0 0 1 0-16h48a8 8 0 0 1 8 8m-109.66 90.34L56 188.69V160a8 8 0 0 0-16 0v48a8 8 0 0 0 8 8h48a8 8 0 0 0 0-16H67.31l50.35-50.34a8 8 0 0 0-11.32-11.32",
    CaretUpBold: "M216.49 168.49a12 12 0 0 1-17 0L128 97l-71.51 71.49a12 12 0 0 1-17-17l80-80a12 12 0 0 1 17 0l80 80a12 12 0 0 1 0 17"
  });

  // docs/ui/kit/lib/project.mjs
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
  var counting = (said, word2, n) => `<span class="sr">${said}</span><span aria-hidden="true">${word2}</span><span class="n num" data-count aria-hidden="true">${n}</span>`;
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
  function shell(page2, body2) {
    const p = { ...page2, drafts: page2.drafts ?? DRAFTS };
    const nav = env.size === "phone" ? phoneBars(p) : env.size === "tablet" || env.rail ? rail(p) : side(p);
    const [bars, dock] = env.size === "phone" ? nav.split('<div class="dock">') : [nav, ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body2}</main>${dock ? `<div class="dock">${dock}` : ""}${menus()}</div>`;
  }

  // docs/ui/kit/paper/frame.mjs
  var swap = (html, pairs) => pairs.reduce((h, [a, b]) => h.split(a).join(b), html);
  var finished = () => `<svg width="196" height="16" viewBox="0 0 196 16" class="${env.rtl ? "turned" : ""}" aria-hidden="true">${bar(1, 188, 8, { h: 4 })}<g style="--paper-here:transparent">${milestone("done", 189, 8, 5)}</g></svg>`;
  var PLACES = () => [[L("Contract", "العقد"), "contract"], [L("Charter and plans", "الميثاق والخطط"), "charter"], [L("Documents", "المستندات"), "documents"], [L("Reports", "التقارير المُعدّة"), "report-approve"], [L("Stages", "المراحل"), "pack"]];
  var wire = (html) => PLACES().reduce((h, [w, f]) => h.replace(new RegExp(`<a href="#" class="(sub[^"]*)"([^>]*)>${w}</a>`), `<a href="${f}.html${location.hash}" class="$1"$2>${w}</a>`), html.replace(/href="(today|plan|rehearsal|risks|report)\.html/g, 'href="../$1.html'));
  function frame(p, body2) {
    if (p.nocontract) p = { ...p, golive: `<span>${L("No contract yet", "لم يُضَف العقد بعد")}</span>` };
    let html = shell({ drafts: 0, ...p }, body2);
    if (p.nocontract) html = html.replace(/(<\/span>)<svg width="196"[\s\S]*?<\/svg>(<span class="g">)/, "$1$2");
    if (p.project) html = swap(html, [["Qamar patient portal", p.project[0]], ['aria-label="QP, ', `aria-label="${p.project[1]}, `], ['aria-hidden="true">QP</span>', `aria-hidden="true">${p.project[1]}</span>`]]);
    if (p.me) html = swap(html, [["Layla Haddad", p.me[1]], ["LH", p.me[0]]]);
    if (html.includes('class="gap" style="margin-top:12px"')) html = html.replace('<a href="#" class="gap" style="margin-top:12px">', `<a href="knowledge.html${location.hash.replace(/&?state=\w+/, "")}" class="gap" style="margin-top:12px">`);
    if (p.place === "knowledge") {
      const w = L("Knowledge", "المعرفة");
      html = html.replace(/(<a href="[^"]*") class="gap" style="margin-top:12px">/, '$1 class="gap on" aria-current="page" style="margin-top:12px">').replace(`<a href="#">${icon("BookOpenText", { size: 24 })}<span>${w}`, `<a href="#" class="on" aria-current="page">${icon("BookOpenTextFill", { size: 24 })}<span>${w}`).replace(`${icon("BookOpenText")}<span>${w}`, `${icon("BookOpenTextFill")}<span>${w}`);
    }
    if (p.finished) html = html.replace(/(<\/span>)<svg width="196"[\s\S]*?<\/svg>(<span class="g">)/, `$1${finished()}$2`);
    return wire(html);
  }

  // docs/ui/kit/paper/covers.mjs
  var A4 = 1.414;
  var fit = (total, want, gap = 20) => {
    const n = Math.max(1, Math.floor((total + gap) / (want + gap)));
    return { n, gap, w: (total - (n - 1) * gap) / n };
  };
  var page = (w, { src: src2, body: body2, crop = 1, tone = "", shade = false, peek } = {}) => {
    const [x, y, ww, hh] = peek ?? [0, 0, 420, 420 * A4 * crop];
    const k = w / ww;
    const move = `transform:translate(${(-x * k).toFixed(2)}px,${(-y * k).toFixed(2)}px) scale(${k.toFixed(4)})`;
    return `<span class="cov ${tone}${peek ? " peek" : ""}" aria-hidden="true" style="--w:${w.toFixed(2)}px;--h:${(hh * k).toFixed(2)}px">${src2 ? `<img src="files/${src2}" alt="" loading="lazy"${peek ? ` style="position:absolute;top:0;left:0;width:420px;max-width:none;transform-origin:0 0;${move}"` : ""}>` : `<span class="mini" lang="en" dir="ltr" style="${move}">${body2}</span>`}${shade ? '<i class="fadeout"></i>' : ""}</span>`;
  };
  var missing = (w, name) => `<span class="cov none" aria-hidden="true" style="--w:${w}px;--h:${Math.round(w * A4)}px"><span class="t-note b">${name}</span></span>`;
  var head2 = (kind) => `<p class="lh"><b>Sarab Systems</b><span>${kind}</span></p>`;
  var LAB = "Qamar lab results app";
  var letter = {
    request: (n, amount, what, on) => `${head2("Payment request")}<h3>Payment request ${n}</h3><p>${on}</p><p class="big">${amount}</p><p>${what}, under clause 8.1 of the agreement of 1 March 2026.</p><p>To Qamar Health Cluster, for the ${LAB}. Payable within thirty days, clause 8.2.</p><p class="sg">Hana Aziz<br>Sarab Systems</p>`,
    change: (n, what, on) => `${head2("Change request")}<h3>CR-${n}</h3><p>${on}</p><p class="mid0">${what}</p><h4>Dates</h4><p>None.</p><h4>Fee</h4><p>None.</p><p>Clause 5.1: a change binds both parties once both have signed it.</p><p class="sg2"><span>For Qamar Health Cluster</span><span>For Sarab Systems</span></p>`,
    /** The five parts the app composes, and nothing of ours: what we learned is never in a paper the client holds. */
    report: (title, on) => `${head2("Report")}<h3>${title}</h3><p>${on}</p><h4>About</h4><p>${LAB}, for Qamar Health Cluster.</p><h4>Summary</h4><p>Go-live was delivered on 28 October 2026 and accepted on 3 November 2026.</p><h4>The milestone</h4><p>Go-live, due 30 September 2026 under clause 4.3.</p><h4>Deliveries and acceptances</h4><p>Go-live, accepted by Salma Rahman.</p><h4>Payments</h4><p>Payment request 1, SAR 360,000, 15 March 2026.<br>Payment request 2, SAR 840,000, 10 November 2026.</p>`,
    plan: (title, lines, project = "Qamar patient portal") => `${head2(project)}<h3>${title}</h3>${lines.map((l) => l.startsWith("#") ? `<h4>${l.slice(1)}</h4>` : `<p>${l}</p>`).join("")}`
  };
  var labAgreement = () => {
    const c = (n, t) => `<p>${n}&ensp;${t}</p>`;
    const h = (t) => `<h4>${t}</h4>`;
    return `<h3>Services agreement:<br>${LAB}</h3>${h("Parties")}${c("1.1", "This Agreement is made between Sarab Systems (“the Supplier”) and Qamar Health Cluster (“the Customer”) for the Qamar lab results app.")}${h("Term")}${c("2.1", "The Agreement starts on 1 March 2026.")}${h("Scope")}${c("3.1", "The Supplier shall deliver a lab results app through which Qamar’s patients see their results.")}${h("Delivery")}${c("4.1", "The Customer shall approve the hosting environment within ten working days of the Supplier’s request.")}${c("4.2", "The Supplier shall train the clinic staff who release results before the app goes live.")}${c("4.3", "The Supplier shall deliver the lab results app to Qamar’s patients by 30 September 2026.")}${h("Changes")}${c("5.1", "Either party may ask for a change in writing; a change binds both parties once both have signed it.")}`;
  };
  var testSheet = () => `<table class="xls"><thead><tr><th>Test</th><th>Clinic</th><th>Result</th><th>Notes</th></tr></thead><tbody>${[["Sign in with a phone number", "Clinic 1", "Passed", ""], ["Read a released result", "Clinic 1", "Passed", ""], ["Results shown in Arabic first", "Clinic 2", "Passed", "After CR-1"], ["Hold a result back with a note", "Clinic 2", "Passed", ""]].map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  var contractPage = () => `<h3>Services agreement</h3><p>This Services Agreement is made on 1 December 2026 between Qamar Health Cluster (“the Client”) and Sarab Systems (“the Supplier”) for the Qamar patient portal.</p><h4>1&ensp;Definitions</h4><p>1.1&ensp;“Portal” means the web and mobile patient portal described in Annex A.</p><p>1.2&ensp;“Go-live” means the date on which the Portal is available to patients in production after acceptance under clause 7.</p><p>1.3&ensp;“Working day” means Sunday to Thursday, excluding public holidays in the Kingdom of Saudi Arabia.</p><h4>2&ensp;Scope of services</h4><p>2.1&ensp;The Supplier shall design, build, test and deploy the Portal, including appointment booking, test results, prescription renewal requests and secure messaging with care teams.</p><p>2.2&ensp;The Supplier shall integrate the Portal with the Client’s hospital information system through the interfaces listed in Annex A.</p><p>2.3&ensp;The Supplier shall train up to forty (40) Client staff as trainers before Go-live.</p>`;
  var annexPage = () => `<h3>Annex B: delivery schedule</h3><h4>Milestones</h4><p>B.1&ensp;M1 Project kick-off: 17 January 2027. M2 Solution design document accepted: 7 March 2027. M3 Integration with the hospital information system complete: 30 April 2027.</p><p>B.2&ensp;M4 Release for user acceptance testing: 22 June 2027. M5 User acceptance testing complete: 3 August 2027. M6 Go-live: 31 August 2027.</p><h4>Reporting</h4><p>B.3&ensp;The Supplier reports progress to the steering committee monthly.</p><h4>Hosting</h4><p>B.4&ensp;The production environment will be hosted by Bayan Hosting in its Riyadh data centre, subject to the Client’s written approval under clause 11.2.</p><p>B.5&ensp;The hosting subcontractor shall have the production environment ready by 15 May 2027.</p>`;
  var when = (words2, on) => `${env.rtl ? `<span class="st0">${words2}</span>` : words2} <span class="nb">${date(on)}</span>`;
  var short = (note, w) => w > 64 && w < 132 ? note.replace(/(\d+\s)([A-Z][a-z]{2})[a-z]*(?=\s\d{4})/g, "$1$2") : note;
  var file = ({ cover: cover2, name, note = "", to = "#", pick, picked, label, plain, on, at: at2 = "" }) => {
    const words2 = `<span class="fw">${at2}<span class="nm">${plain ? name : `<bdi lang="en">${name}</bdi>`}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ""}</span>`;
    if (pick) return `<button class="file pickable" role="checkbox" aria-checked="${!!picked}" data-do="${pick}" data-key="${pick}"${attrs({ "aria-label": label })}><span class="stand">${cover2}<span class="tk0">${icon("CheckBold", { size: 14 })}</span></span>${words2}</button>`;
    return on ? `<button class="file" data-do="${on}" data-key="${on}"><span class="stand">${cover2}</span>${words2}</button>` : `<a class="file" href="${to}"><span class="stand">${cover2}</span>${words2}</a>`;
  };
  var shelf = (items, o = {}) => `<ul class="shelf${o.rows ? " asrows" : ""}" style="--n:${o.n ?? 4};--gap:${o.gap ?? 20}px">${items.map((i) => i.startsWith("<li") ? i : `<li>${i}</li>`).join("")}</ul>`;

  // docs/ui/kit/paper/gate.mjs
  var gate = (words2, to, ready, why) => `<div class="acts gate">${ready ? go(words2, to) : `<button class="btn" aria-disabled="true" aria-describedby="why0">${words2}</button><span class="t-note mute" id="why0">${why}</span>`}</div>`;
  var finger = () => matchMedia("(pointer: coarse)").matches || innerWidth < 600;
  var drop = (s2, kinds, name) => s2.file ? `<div class="picked0"><span>${icon("CheckBold", { size: 16 })}</span><bdi lang="en" class="grow m5">${s2.file}</bdi><button class="act sm" data-do="unfile">${L("Change it", "تغييره")}</button></div>` : `<button class="drop" data-do="pickfile:${name}" data-key="pickfile">${icon("PlusBold", { size: 20 })}<span class="m5">${finger() ? L("Choose the file or take its picture", "اختيار الملف أو تصويره") : L("Choose the file, or drop it here", "اختيار الملف أو إفلاته هنا")}</span><span class="t-note mute">${kinds}</span></button>`;

  // docs/ui/kit/paper/sheet.mjs
  var more = (id) => `<button class="sq" data-menu="${id}" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button>`;
  var moreMenu = (id, items) => `<div class="menu" id="${id}" role="menu" hidden>${items.map((x) => x ? `<button role="menuitem"${attrs({ "data-do": x[1] })}>${x[2] ? icon(x[2]) : ""}${x[0]}</button>` : "<hr>").join("")}</div>`;
  var seg = (name, items, chosen, label) => `<span class="seg" role="group" aria-label="${label}">${items.map(([id, w, lang]) => `<button aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"${attrs({ lang })}><span>${w}</span></button>`).join("")}</span>`;

  // docs/ui/pages/paper/content/files.mjs
  var plan = (t, l) => ({ body: letter.plan(t, l) });
  var CONTRACT = { name: "Services agreement", cover: { body: contractPage() }, note: () => L('4 pages, <span class="nb">1 December 2026</span>', '4 صفحات، <span class="nb">1 ديسمبر 2026</span>') };
  var ANNEX = { name: "Annex B: delivery schedule", cover: { body: annexPage() }, note: () => L("1 page", "صفحة واحدة") };
  var PLANS = [
    ["charter", "Project charter", "ميثاق المشروع", L, plan("Project charter", ["#Purpose", "Give Qamar Health Cluster’s patients one secure portal to book appointments, see test results, renew prescriptions and message their care team.", "#Objectives", "The solution design document is accepted without a second review round.", "The portal exchanges data with the hospital information system through every interface the contract lists.", "#Scope in brief", "Design, build, test and deploy the patient portal, integrate it with the hospital information system, and train the client’s trainers."])],
    ["scope", "Scope statement", "بيان النطاق", L, plan("Scope statement", ["#In scope", "Design, build, test and deploy the patient portal, with appointment booking, test results, prescription renewal and secure messaging.", "Integration with the hospital information system.", "Training for up to 40 trainers.", "#Out of scope", "Anything not described in clause 2 or in Annex A."])],
    ["baseline", "Schedule baseline", "خط أساس الجدول", L, plan("Schedule baseline", ["#Milestones", "Project kick-off, 17 January 2027", "Solution design accepted, 7 March 2027", "Integration complete, 30 April 2027", "User acceptance testing complete, 3 August 2027", "Go-live, 31 August 2027"])],
    ["stakeholders", "Stakeholder register", "سجل أصحاب المصلحة", L, plan("Stakeholder register", ["#Qamar Health Cluster", "Salma Rahman, director of digital health", "#Sarab Systems", "Omar Saleh, delivery director", "#Bayan Hosting", "Rami Aoun, account manager"])],
    ["raci", "Responsibility matrix", "مصفوفة المسؤوليات", L, plan("Responsibility matrix", ["#Solution design", "Yousef Karim does it. Layla Haddad answers for it.", "#Integration", "Yousef Karim does it. Layla Haddad answers for it.", "#Hosting", "Rami Aoun does it. Layla Haddad answers for it."])],
    ["risks", "Risk register", "سجل المخاطر", L, plan("Risk register", ["The production environment is late because hosting is not approved.", "Integration slips while test environments are unavailable."])],
    ["comms", "Communications plan", "خطة التواصل", L, plan("Communications plan", ["#Every two weeks", "A written progress report to Qamar Health Cluster.", "#Monthly", "The steering committee meets."])]
  ];

  // docs/ui/kit/lib/measure.mjs
  function kaf(root) {
    if (env.rtl) for (const el of root.querySelectorAll(".t-lead>span,h2:not(.t-lead),h3")) el.style.textIndent = /^ك/.test(el.textContent.trim()) ? ".14em" : "";
  }
  function dots2(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found2 = [];
    while (walk.nextNode()) if (walk.currentNode.data.includes(" · ") && !walk.currentNode.parentElement.closest(".sep,.sr")) found2.push(walk.currentNode);
    for (const n of found2) {
      const f = document.createDocumentFragment();
      n.data.split(" · ").forEach((part2, i) => {
        if (i) {
          const s2 = document.createElement("span");
          s2.className = "sep";
          s2.textContent = " · ";
          f.append(s2);
        }
        if (part2) f.append(part2);
      });
      n.replaceWith(f);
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
    const all2 = [...root.querySelectorAll(".t-lead")];
    for (const el of all2) {
      el.style.fontSize = el.style.lineHeight = el.style.minHeight = "";
      el.classList.remove("flow");
    }
    if (env.size !== "phone" || env.scale <= 1 && !narrow()) return;
    const cards = all2.filter((el) => el.closest(".leaf"));
    const alone = all2.filter((el) => !cards.includes(el));
    for (const group2 of [cards, ...alone.map((el) => [el])]) {
      if (!group2.length) continue;
      if (env.scale <= 1.3) {
        const share = Math.min(...group2.map((el) => {
          el.style.whiteSpace = "nowrap";
          const wide3 = Math.max(...[...el.children].map((x) => {
            const r = document.createRange();
            r.selectNodeContents(x);
            return r.getBoundingClientRect().width;
          }));
          el.style.whiteSpace = "";
          return (el.clientWidth - 1) / wide3;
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

  // docs/ui/pages/paper/content/pack.mjs
  var LAB2 = "Qamar lab results app";
  var W = { signed: (d) => when(L("Signed", "موقَّع"), d), approved: (d) => when(L("Approved", "اعتُمد"), d), sent: (d) => when(L("Sent", "أُرسل"), d), received: (d) => when(L("Received", "استُلم"), d), copy: (d) => when(L("Signed copy", "النسخة الموقَّعة"), d), added: (d) => when(L("Added", "أُضيف"), d), replaced: (d) => when(L("Replaced", "استُبدل"), d) };
  var LETTER = [24, 74, 226, 158];
  var SCAN = [20, 18, 190, 133];
  var FILES = {
    pr1: ["Payment request 1", () => W.sent("2026-03-15"), { body: letter.request(1, "SAR 360,000", "30% on signing", "15 March 2026"), peek: LETTER }],
    cr1: ["CR-1: Show results in Arabic first", () => W.signed("2026-06-09"), { body: letter.change(1, "Show results in Arabic first.", "9 June 2026"), peek: LETTER }],
    cr1s: ["CR-1, signed by both", () => W.copy("2026-06-09"), { src: "cr-1-signed.png", peek: SCAN }],
    cr2: ["CR-2: Add a results history screen", () => W.signed("2026-10-22"), { body: letter.change(2, "Add a results history screen.", "22 October 2026"), peek: LETTER }],
    cert: ["Acceptance certificate", () => W.signed("2026-11-03"), { src: "acceptance-certificate.png", peek: SCAN }],
    guide: ["User guide", () => W.approved("2026-11-03"), { src: "user-guide-1.png", peek: [30, 22, 226, 158] }],
    pr2: ["Payment request 2", () => W.sent("2026-11-10"), { body: letter.request(2, "SAR 840,000", "70% on acceptance of the delivery", "10 November 2026"), peek: LETTER }],
    report: ["Milestone and closure report", () => W.sent("2026-11-26"), { body: letter.report("Milestone and closure<br>report: Go-live", "26 November 2026"), peek: LETTER }]
  };
  var MORE = [
    ["letter", "Hosting approval letter", () => W.received("2026-05-24"), { src: "hosting-approval-letter.png", peek: [20, 66, 226, 158] }],
    ["agreement", "Services agreement", () => W.received("2026-03-01"), { body: labAgreement(), peek: [30, 30, 260, 182] }],
    ["photo", "Go-live day", () => W.added("2026-11-03"), { src: "go-live-day.jpg", pic: true, peek: [0, 0, 420, 280] }],
    ["charter", "Project charter", () => W.approved("2026-03-01"), { body: letter.plan("Project charter", ["1 March 2026", "#Purpose", "Patients of Qamar Health Cluster see their results in one app.", "#Go-live", "30 September 2026, clause 4.3"], LAB2), peek: LETTER }],
    ["scope", "Scope statement", () => W.approved("2026-03-01"), { body: letter.plan("Scope statement", ["1 March 2026", "#In scope", "A lab results app through which Qamar’s patients see their results, clause 3.1."], LAB2), peek: LETTER }],
    ["base2", "Schedule baseline 2", () => W.approved("2026-09-14"), { body: letter.plan("Schedule baseline", ["Version 2, 14 September 2026", "#Go-live", "28 October 2026", "#Reason", "The hosting environment was approved seven weeks late."], LAB2), peek: LETTER }]
  ];
  var TASKS = [["test", "Test report.xlsx", "Test with clinic staff", { body: testSheet(), peek: [30, 34, 250, 176] }], ["shot", "Results screen.png", "Design the results screen", { src: "results-screen.png", peek: [80, 34, 260, 182] }]];
  var cover = (c, w, whole = false) => page(w, whole && !c.pic ? { ...c, peek: void 0 } : c);

  // docs/ui/pages/paper/content/kept.mjs
  var NAMES = { ...FILES, ...Object.fromEntries(MORE.map(([id, ...x]) => [id, x])), base1: ["Schedule baseline 1", () => W.replaced("2026-09-14"), { body: letter.plan("Schedule baseline", ["Version 1, 1 March 2026", "#Go-live", "30 September 2026"], "Qamar lab results app"), peek: MORE.find((x) => x[0] === "base2")[3].peek }], ...Object.fromEntries(TASKS.map(([id, n, , c]) => [id, [n, () => L("On a task", "على مهمة"), c]])) };
  var WHAT = { contract: () => L("Contract", "عقد"), change: () => L("Change request", "طلب تغيير"), letter: () => L("Letter", "خطاب"), pay: () => L("Payment request", "طلب دفع"), plan: () => L("Plan", "خطة"), cert: () => L("Certificate", "شهادة"), out: () => L("Deliverable", "مُخرَج"), report: () => L("Report", "تقرير"), photo: () => L("Photo", "صورة"), task: () => L("Task file", "ملف مهمة") };
  var STATE = { signed: () => L("Signed", "موقَّع"), approved: () => L("Approved", "معتمد"), sent: () => L("Sent", "مُرسَل"), received: () => L("Received", "مُستلَم"), replaced: () => L("Replaced", "مستبدَل"), task: () => L("On a task", "على مهمة") };
  var RECORD = {
    agreement: ["contract", "received", "2026-03-01", "start"],
    charter: ["plan", "approved", "2026-03-01", "start"],
    scope: ["plan", "approved", "2026-03-01", "planning"],
    base1: ["plan", "replaced", "2026-09-14", "planning"],
    pr1: ["pay", "sent", "2026-03-15"],
    letter: ["letter", "received", "2026-05-24"],
    cr1: ["change", "signed", "2026-06-09"],
    cr1s: ["change", "signed", "2026-06-09"],
    base2: ["plan", "approved", "2026-09-14"],
    cr2: ["change", "signed", "2026-10-22"],
    cert: ["cert", "signed", "2026-11-03"],
    guide: ["out", "approved", "2026-11-03"],
    photo: ["photo", "received", "2026-11-03"],
    shot: ["task", "task", "2026-11-03"],
    test: ["task", "task", "2026-11-03"],
    pr2: ["pay", "sent", "2026-11-10"],
    report: ["report", "sent", "2026-11-26"]
  };
  var FULL = Object.entries(RECORD).map(([id, [what, state, on, stage = "delivering"]]) => ({ id, name: NAMES[id][0], note: NAMES[id][1], c: NAMES[id][2], what, state, on, stage }));
  var HUNDREDS = () => {
    const day2 = (n) => new Date(Date.UTC(2026, 10, 26) - n * 864e5).toISOString().slice(0, 10);
    const list = (n, step, make) => Array.from({ length: n }, (_, i) => make(n - i, day2(i * step + 2)));
    const peek = [24, 74, 226, 158];
    return [...list(52, 14, (n, on) => ({ id: `r${n}`, name: `Progress report ${n}`, c: { body: letter.plan(`Progress report ${n}`, []), peek }, what: "report", state: "sent", on })), ...list(48, 15, (n, on) => ({ id: `c${n}`, name: `CR-${n}`, c: { body: letter.plan(`CR-${n}`, []), peek }, what: "change", state: "signed", on })), ...list(48, 15, (n, on) => ({ id: `s${n}`, name: `CR-${n}, signed by both`, c: { body: letter.plan(`CR-${n}, signed`, []), peek }, what: "change", state: "signed", on })), ...list(26, 28, (n, on) => ({ id: `p${n}`, name: `Payment request ${n}`, c: { body: letter.plan(`Payment request ${n}`, []), peek }, what: "pay", state: "sent", on })), ...list(26, 28, (n, on) => ({ id: `a${n}`, name: `Acceptance certificate ${n}`, c: { body: letter.plan(`Acceptance certificate ${n}`, []), peek }, what: "cert", state: "signed", on }))].map((f) => ({ ...f, note: () => W[f.state](f.on), stage: "delivering" }));
  };
  var all = (s2) => (s2.at === "many" ? HUNDREDS() : FULL).slice().sort((a, b) => a.on < b.on ? 1 : a.on > b.on ? -1 : 0);
  var KINDS = () => {
    const k = { agreed: [L("Contract and changes", "العقد والتغييرات"), ["contract", "letter", "change"]], paid: [L("Payments", "الدفعات"), ["pay"]], plans: [L("Plans", "الخطط"), ["plan"]], out: [L("Delivery", "التسليم"), ["cert", "out", "report"]], live: [L("Go-live and tasks", "التشغيل والمهام"), ["photo", "task"]] };
    return (env.size === "tablet" ? ["agreed", "paid", "out", "plans", "live"] : ["agreed", "paid", "plans", "out", "live"]).map((id) => [id, ...k[id]]);
  };
  var STAGES = () => [["start", L("Starting up", "الانطلاق")], ["planning", L("Planning", "التخطيط")], ["delivering", L("Delivering", "التسليم")], ["closing", L("Closing", "الإغلاق")]];
  var WAYS = () => [["kind", L("By kind", "حسب النوع")], ["stage", L("By stage", "حسب المرحلة")], ["new", L("Newest first", "الأحدث أولًا")]];
  var asRows = () => phone() || env.scale >= 1.5;
  var wide2 = () => Math.min(1560, env.content);
  var plan2 = () => asRows() ? { n: 1, w: 64 } : fit(wide2(), env.size === "tablet" ? 112 : 158);
  var one = (f, w) => file({ cover: cover(f.c, w), name: f.name, note: short(f.note(), w), to: f.id === "cert" ? "file.html" : "#" });
  var FEW = 6;
  var group = ([id, name, files], { n, w }) => {
    const top = files.length > FEW ? files.slice(0, asRows() ? 3 : n) : files;
    const span = Math.min(top.length || 1, n);
    return `<section class="fgroup" style="grid-column:span ${files.length ? span : n}"><header class="fh"><h2 class="t-name">${name}<span class="num mute">${files.length || ""}</span></h2>${files.length > FEW ? act(L(`All ${files.length}`, `كلها، ${files.length}`), `only:${id}`, { sm: true }) : ""}</header>${files.length ? shelf(top.map((f) => one(f, w)), { n: span, rows: asRows() }) : `<p class="mute">${L("Nothing yet", "لا شيء بعد")}</p>`}</section>`;
  };
  var groups = (s2, way) => (way === "stage" ? STAGES().map(([id, name]) => [id, name, all(s2).filter((f) => f.stage === id)]) : KINDS().map(([id, name, what]) => [id, name, all(s2).filter((f) => what.includes(f.what))])).filter(([, , f]) => way === "stage" || f.length);
  var table = (rows2, s2 = {}) => {
    const byName = s2.sort === "name";
    const cell = (l, x, v = "") => `<td${v}><span class="th0">${l}</span>${x}</td>`;
    const list = byName ? rows2.slice().sort((a, b) => a[0].localeCompare(b[0])) : rows2;
    const head3 = (k, w, on) => `<th${on ? ` aria-sort="${k === "date" ? "descending" : "ascending"}"` : ""}><button data-do="sort:${k}" data-key="sort:${k}" class="act sm">${w}${on ? icon(k === "date" ? "CaretDownBold" : "CaretUpBold", { size: 11 }) : ""}</button></th>`;
    return `<table class="ftab"><thead><tr>${head3("name", L("Name", "الاسم"), byName)}<th>${L("What it is", "النوع")}</th><th>${L("State", "الحالة")}</th>${head3("date", L("Date", "التاريخ"), !byName)}</tr></thead><tbody>${list.map(([n, k, st, d, c, to = "#", own]) => `<tr>${`<td><${to.startsWith("do:") ? `button data-do="${to.slice(3)}"` : `a href="${to}"`} class="fr"><span class="stand">${c}</span><span class="nm">${own || !env.rtl ? n : `<bdi lang="en">${n}</bdi>`}</span></${to.startsWith("do:") ? "button" : "a"}></td>`}${cell("", k)}${cell("", st)}${cell("", d ? `<span class="nb">${d}</span>` : "")}</tr>`).join("")}</tbody></table>`;
  };
  var listed = (s2) => {
    const only = s2.only && KINDS().find((k) => k[0] === s2.only);
    const files = all(s2).filter((f) => (!only || only[2].includes(f.what)) && (!s2.fstate || s2.fstate === "any" || f.state === s2.fstate));
    const show = files.slice(0, 40);
    return `${only ? `<p class="fh" style="margin-top:28px"><span class="t-name">${only[1]}<span class="num mute" style="margin-inline-start:8px">${files.length}</span></span>${act(L("Show every kind", "عرض كل الأنواع"), "only:", { sm: true })}</p>` : ""}${asRows() ? `<div style="margin-top:12px">${shelf(show.map((f) => one(f, 64)), { rows: true })}</div>` : table(show.map((f) => [f.name, WHAT[f.what](), STATE[f.state](), date(f.on), page(28, { ...f.c, peek: void 0, pic: false }), f.id === "cert" ? "file.html" : "#"]), s2)}${files.length > show.length ? `<div class="acts" style="margin-top:12px">${act(L(`Show the other ${files.length - show.length}`, `عرض البقية، ${files.length - show.length}`), "none", { sm: true })}</div>` : ""}`;
  };
  var pair = (s2) => {
    const [a, b] = phone() ? [132, 92] : env.size === "tablet" ? [212, 150] : [232, 168];
    const { c } = FULL.find((f) => f.id === "cr2");
    return `<ul class="three" style="--tall:${Math.round(a * 1.4142)}px"><li><a href="#" class="file"><span class="stand">${cover(c, a, true)}</span><span class="fw"><span class="nm"><bdi lang="en">CR-2</bdi></span><span class="t-note mute" style="display:block">${W.signed("2026-10-22")}</span></span></a></li>
  <li>${s2.signed ? `<span class="file"><span class="stand">${page(b, { body: "<h3>CR-2, signed by both</h3><p>Scan, 1 page.</p>" })}</span><span class="fw"><span class="nm">${L("Signed copy", "النسخة الموقَّعة")}</span><span class="t-note mute" style="display:block">${L("Added just now", "أُضيفت الآن")}</span></span></span>` : `<button class="file" data-do="sign" data-key="signpage"><span class="stand">${missing(b, L("Signed copy", "النسخة الموقَّعة"))}</span><span class="fw"><span class="nm">${L("Not received", "لم تصل")}</span><span class="t-note mute" style="display:block">${L("Needed before archiving", "مطلوبة قبل الأرشفة")}</span></span></button>`}</li>
  ${env.wide ? readout(L("Before the project is archived", "قبل أرشفة المشروع"), checks(s2)) : ""}</ul>`;
  };
  var checks = (s2) => [[s2.signed ? 10 : 9, L("of 10 checks in place", "من 10 فحوص مكتملة"), "#"], [8, L("files in the closure pack", "ملفات في ملف الإغلاق"), "pack.html"]];
  var readout = (title, items, under) => `<${under ? "div" : "li"} class="readout${under ? " under0" : ""}"><h2 class="t-name">${title}</h2><ul class="rows">${items.map(([n, w, to]) => `<li><a class="row" href="${to}"><span class="t-name num" style="width:2.25rem">${n}</span><span class="grow">${w}</span>${caret()}</a></li>`).join("")}</ul></${under ? "div" : "li"}>`;
  var narrowFiles = (s2) => () => {
    const count2 = (k) => all(s2).filter((f) => f.state === k).length;
    const n = s2.fstate && s2.fstate !== "any" ? count2(s2.fstate) : all(s2).length;
    const items = Object.keys(STATE).filter(count2).map((k) => [k, `${STATE[k]()} <span class="num mute" style="margin-inline-start:4px">${count2(k)}</span>`]);
    return panel({ title: L("Filter", "تصفية"), body: `<p class="t-note b" style="margin-bottom:8px">${L("State", "الحالة")}</p>${choices("fstate", [["any", `${L("Any", "الكل")} <span class="num mute" style="margin-inline-start:4px">${all(s2).length}</span>`], ...items], s2.fstate ?? "any", { label: L("State", "الحالة") })}${s2.at === "many" ? "" : `<p class="t-note mute" style="margin-top:24px">${L("One person added them all and none has a tag, so there is nothing else to filter by.", "أُضيفت كلها من شخص واحد ولا وسم على أيٍّ منها، فلا تصفية غير هذه.")}</p>`}`, foot: `<div class="acts">${second(L(n === 1 ? "Show 1 file" : `Show ${n} files`, n === 1 ? "عرض ملف واحد" : n === 2 ? "عرض ملفين" : n < 11 ? `عرض ${n} ملفات` : `عرض ${n} ملفًا`), "filtered")}</div>` });
  };
  var signPanel = (s2) => () => panel({ title: L("Add the signed copy", "إضافة النسخة الموقَّعة"), body: `<p style="margin-bottom:16px">${L("It is kept beside CR-2, which never changes.", "تُحفظ بجانب طلب التغيير الذي لا يتغيّر.")}</p>${drop(s2, L("PDF, a picture or a scan, up to 50 MB", "ملف PDF أو صورة أو نسخة ممسوحة، حتى 50 ميغابايت"), "CR-2 signed.pdf")}`, foot: gate(L("Add it", "إضافتها"), "signed", s2.file, L("Choose the file first", "يلزم اختيار الملف أولًا")) });
  var whyPanel = () => panel({ title: L("Why isn’t it here?", "لماذا ليست هنا؟"), body: field(L("In a sentence", "في جملة"), `<textarea rows="3" ${env.rtl ? 'lang="ar" dir="rtl"' : 'lang="en"'}></textarea>`, { help: L("Kept with the project. The check counts it as answered.", "يُحفظ مع المشروع، ويُعدّ الفحص مُجابًا.") }), foot: `<div class="acts">${second(L("Keep the reason", "حفظ السبب"), "closeit")}</div>` });
  var inOrder = (pages, acts) => phone() && env.scale >= 1.5 ? acts + pages : pages + acts;
  var kept = (s2) => {
    const small = phone();
    const many = s2.at === "many";
    const way = s2.way ?? "kind";
    const as = s2.as === "list" || s2.fstate && s2.fstate !== "any" ? "list" : "pages";
    const p = plan2();
    const shown = as === "list" ? listed(s2) : way === "new" ? `<div style="margin-top:32px">${shelf(all(s2).slice(0, many ? p.n * 5 : 99).map((f) => one(f, p.w)), { n: p.n, rows: asRows() })}</div>` : `<div class="fgroups" style="--n:${p.n}">${groups(s2, way).map((g) => group(g, p)).join("")}</div>`;
    const finder = `<form class="field" data-form="look" role="search" style="flex:1;max-width:${small ? "none" : "420px"};background:var(--raised)">${icon("MagnifyingGlass", { size: 18 })}<input name="q" placeholder="${env.scale >= 1.4 ? L("Find", "بحث") : L("Find by name or by its words", "البحث بالاسم أو بالكلمات")}" aria-label="${L("Find a file", "البحث عن ملف")}"></form>`;
    const bar2 = `<div class="toolrow">${finder}${act(L("Filter", "تصفية"), "narrow", { sm: true })}${small ? "" : `<span style="margin-inline-start:auto">${act(L("Add a file", "إضافة ملف"), "add")}</span>`}</div><div class="ways">${as === "list" ? "<span></span>" : seg("way", WAYS(), way, L("Order", "الترتيب"))}${small ? "" : seg("as", [["pages", L("Pages", "صفحات")], ["list", L("List", "قائمة")]], as, L("Show as", "طريقة العرض"))}</div>${shown}`;
    const title = small ? pageName(L("Documents", "المستندات")) : `<header class="mast"><span class="t-body b">${L("Documents", "المستندات")}</span><span class="end">${more("doc")}</span></header>`;
    if (many) return `<section class="wrap"><div class="in">${title}<div${small ? ' style="margin-top:6px"' : ""}>${lead(L(["200 files,", "and none missing"], ["200 ملف،", "ولا شيء ناقص"]))}<p class="t-body mute" style="margin-top:8px;max-width:640px">${L("Every file a record asks for is here.", "كل ملف يطلبه سجلٌّ موجود هنا.")}</p></div></div></section><section class="wrap band" style="margin-top:${small ? 32 : 44}px"><div class="in">${bar2}</div></section>`;
    return `<section class="wrap"><div class="in">${title}
    <div${small ? ' style="margin-top:6px"' : ""}>${lead(s2.signed ? L(["17 files,", "and none missing"], ["17 ملفًا،", "ولا شيء ناقص"]) : L(["A signed copy", "is missing"], ["نسخة موقَّعة", "غير موجودة هنا"]))}<p class="t-body mute" style="margin-top:8px;max-width:640px">${s2.signed ? L("Every file a record asks for is here.", "كل ملف يطلبه سجلٌّ موجود هنا.") : L("CR-2 adds a results history screen. Both sides signed it; only our own copy is kept.", "وقّع الطرفان طلب التغيير الثاني، والمحفوظ هنا نسختنا فقط.")}</p></div>
    ${inOrder(pair(s2), `<div class="acts" style="margin-top:${small ? 18 : 24}px">${s2.signed ? done(L("Signed copy added", "أُضيفت النسخة الموقَّعة"), "unsign") : `${go(L("Add the signed copy", "إضافة النسخة الموقَّعة"), "sign", { wide: small })}${act(L("Say why it isn’t here", "ذكر سبب غيابها"), "why", { sm: small })}`}</div>`)}${env.wide ? "" : readout(L("Before the project is archived", "قبل أرشفة المشروع"), checks(s2), true)}</div></section>
  <section class="wrap band" style="margin-top:${small ? 40 : 56}px"><div class="in">${bar2}${small ? `<div class="acts" style="margin-top:20px">${act(L("Add a file", "إضافة ملف"), "add", { sm: true })}${act(L("Download every file", "تنزيل كل الملفات"), "export", { sm: true })}</div>` : ""}</div></section>`;
  };

  // docs/ui/pages/paper/src/documents.mjs
  var READ = () => [L("Read from these files", "ما قُرئ منها"), [[33, L("facts confirmed", "معلومة مؤكدة"), "contract.html"], [5, L("things to settle", "أمور للحسم"), "contract.html"]]];
  var nm = (n) => env.rtl ? `<bdi lang="en">${n}</bdi>` : n;
  var sm = (w, to) => act(w, to, { sm: true });
  var three = (s2) => {
    const [a, b] = phone() ? [132, 92] : env.size === "tablet" ? [212, 150] : [232, 168];
    return `<ul class="three" style="--tall:${Math.round(a * 1.4142)}px"><li><a href="contract.html${location.hash.replace(/state=\w+,?/, "")}" class="file"><span class="stand">${page(a, { ...CONTRACT.cover })}</span><span class="fw"><span class="nm">${nm(CONTRACT.name)}</span><span class="t-note mute" style="display:block">${CONTRACT.note()}</span></span></a></li>
    <li><a href="#" class="file"><span class="stand">${page(b, { ...ANNEX.cover })}</span><span class="fw"><span class="nm">${nm("Annex B")}</span><span class="t-note mute" style="display:block">${ANNEX.note()}</span></span></a></li>
    <li>${s2.annex ? `<span class="file"><span class="stand">${page(b, { body: "<h3>Annex A: scope and interfaces</h3><p>Being read.</p>" })}</span><span class="fw"><span class="nm">${nm("Annex A")}</span><span class="t-note mute" style="display:block">${L("Added just now", "أُضيف الآن")}</span></span></span>` : `<button class="file" data-do="annex" data-key="annexpage"><span class="stand">${missing(b, nm("Annex A"))}</span><span class="fw"><span class="nm">${L("Not received", "لم يصل")}</span><span class="t-note mute" style="display:block">${L("Asked for by the contract", "يذكره العقد")}</span></span></button>`}</li>${env.wide ? readout(...READ()) : ""}</ul>`;
  };
  var KINDS_OK = () => L("PDF, Word, a picture or a scan, up to 50 MB", "ملف PDF أو Word أو صورة أو نسخة ممسوحة، حتى 50 ميغابايت");
  var addPanel = (s2) => () => {
    const what = s2.at === "new" && s2.adding !== "other" ? "contract" : s2.adding === "annex" ? "annex" : "";
    return panel({ title: { annex: L("Add Annex A", "إضافة الملحق A"), contract: L("Add the contract", "إضافة العقد") }[what] ?? L("Add a file", "إضافة ملف"), body: `${drop(s2, KINDS_OK(), { annex: "Annex A.pdf", contract: "Services agreement.pdf" }[what] ?? "Letter.pdf")}
  ${what ? "" : `<div style="margin-top:20px">${field(L("Its name", "الاسم"), `<input value="${s2.file ? "Letter" : ""}">`)}</div>`}${what === "contract" ? `<p class="t-note mute" style="margin-top:20px">${L("Deputy reads its dates, money and promises. You confirm each one.", "يقرأ النائب مواعيده ومبالغه والتزاماته، والتأكيد لك.")}</p>` : `<h3 class="t-name" style="margin:24px 0 4px">${L("Should Deputy read it?", "هل يقرؤه النائب؟")}</h3><p class="t-note mute" style="margin-bottom:12px">${what ? L("It reads the scope and the interfaces out of it, for you to confirm.", "يستخرج منه النطاق والواجهات لتأكيدها.") : L("A contract, an annex or a letter with dates is worth reading. A photo isn’t.", "يفيد ذلك مع عقد أو ملحق أو خطاب فيه مواعيد، لا مع صورة.")}</p>${choices("read", [["yes", L("Read it", "قراءته")], ["no", L("Only keep it", "حفظه فقط")]], s2.read ?? "yes", { label: L("Should Deputy read it?", "هل يقرؤه النائب؟") })}`}`, foot: gate(L("Add it", "إضافته"), "added", s2.file, L("Choose the file first", "يلزم اختيار الملف أولًا")) });
  };
  var exportPanel = (s2) => () => panel({ title: L("Download every file", "تنزيل كل الملفات"), body: `<p>${L("One file with every document, its versions and a list of them all.", "ملف واحد يضم كل المستندات ونسخها وقائمة بها.")}</p><p class="t-note b" style="margin:24px 0 8px">${L("The list in", "لغة القائمة")}</p>${choices("exl", [["en", L("English", "الإنجليزية")], ["ar", L("Arabic", "العربية")], ["both", L("Both", "اللغتان")]], s2.exl ?? "en", { label: L("Language", "اللغة") })}<h3 class="t-name" style="margin:28px 0 4px">${L("Earlier copies", "نسخ سابقة")}</h3><p class="t-note mute">${L("None yet. Each one stays here for 7 days.", "لا نسخ بعد. تبقى كل نسخة هنا 7 أيام.")}</p>`, foot: `<div class="acts">${second(L("Prepare it", "إعداده"), "exported")}</div>` });
  var thumb = (c) => page(28, { ...c });
  var rows = (s2) => table([[nm("Annex A"), L("Annex", "ملحق"), `<b class="b">${L("Not received", "لم يصل")}</b>`, "", missing(28, ""), "do:annex", 1], ...PLANS.map(([id, n, a, , c]) => [L(n, a), L("Plan", "خطة"), L("Draft", "مسودة"), L("Drafted 10 March", "مسودة 10 مارس"), thumb(c), id === "charter" ? "charter.html" : "#", 1]), [CONTRACT.name, L("Contract", "عقد"), L("Read, 5 things to settle", "مقروء، 5 أمور للحسم"), L("Received 1 December 2026", "وصل في 1 ديسمبر 2026"), thumb(CONTRACT.cover), "contract.html"], ["Annex B: delivery schedule", L("Annex", "ملحق"), L("Read", "مقروء"), L("Received 1 December 2026", "وصل في 1 ديسمبر 2026"), thumb(ANNEX.cover), "#"]].filter((r) => !(s2.annex && r[0] === nm("Annex A"))), s2);
  var HITS = () => [[CONTRACT, L("Clause 11.2", "البند 11.2"), "The Supplier may use a <mark>hosting</mark> subcontractor approved in writing by the Client.", "contract.html"], [ANNEX, L("Annex B, B.5", "الملحق B، B.5"), "The <mark>hosting</mark> subcontractor shall have the production environment ready by 15 May 2027.", "#"], [ANNEX, L("Annex B, B.4", "الملحق B، B.4"), "The production environment will be hosted by Bayan <mark>Hosting</mark> in its Riyadh data centre, subject to the Client’s written approval under clause 11.2.", "#"]];
  var found = () => `<p class="t-name" style="margin:28px 0 2px">${L("2 contract files say “hosting”, in 3 places", 'كلمة <bdi lang="en">hosting</bdi> في ملفين من ملفات العقد، في 3 مواضع')}</p><ul class="rows">${HITS().map(([f, where, w, to]) => `<li><a class="row fnd" href="${to}"><span class="stand">${page(56, f.cover)}</span><span class="grow"><span class="nm">${nm(f.name)}</span><span class="t-body" style="display:block" lang="en" dir="ltr">${keep(w)}</span><span class="t-note mute">${where}</span></span></a></li>`).join("")}</ul><div class="acts" style="margin-top:14px">${act(L("Search every project", "البحث في كل المشاريع"), "none")}${act(L("Clear", "مسح"), "clear")}</div>`;
  var plans = () => `<ul class="planrows">${PLANS.map(([id, n, a, , c]) => `<li>${file({ cover: page(40, { ...c }), name: L(n, a), plain: true, note: L("Drafted 10 March", "مسودة 10 مارس"), to: id === "charter" ? "charter.html" : "#" })}</li>`).join("")}</ul>`;
  var body = (s2) => {
    const small = phone();
    const finder = `<form class="field" data-form="look" role="search" style="flex:1;max-width:${small ? "none" : "420px"};background:var(--raised)">${icon("MagnifyingGlass", { size: 18 })}<input name="q" value="${s2.q}" placeholder="${env.scale >= 1.4 ? L("Find", "بحث") : L("Find by name or by its words", "البحث بالاسم أو بالكلمات")}" aria-label="${L("Find a file", "البحث عن ملف")}">${s2.q ? `<button type="button" class="sq" style="width:44px;height:44px;margin-inline-end:-12px" data-do="clear" aria-label="${L("Clear", "مسح")}">${icon("XBold", { size: 14 })}</button>` : ""}</form>`;
    return `<section class="wrap"><div class="in">${small ? pageName(L("Documents", "المستندات")) : `<header class="mast"><span class="t-body b">${L("Documents", "المستندات")}</span><span class="end">${more("doc")}</span></header>`}
    <div${small ? ' style="margin-top:6px"' : ""}>${lead(s2.annex ? say("documents", "here") : say("documents", "missing"))}<p class="t-body mute" style="margin-top:8px;max-width:640px">${s2.annex ? L("Deputy is reading Annex A. What it finds waits for you in Contract.", "يقرأ النائب الملحق A، وينتظرك ما يجده في صفحة العقد.") : L(`Annex A holds the scope and the interfaces. ${src("1.1", "Clause 1.1")}`, `في الملحق A وصف النطاق والواجهات. ${src("1.1", "البند 1.1")}`)}</p></div>
    ${inOrder(three(s2), `<div class="acts" style="margin-top:${small ? 18 : 24}px">${s2.annex ? done(L("Annex A added", "أُضيف الملحق A"), "unannex") : go(L("Add Annex A", "إضافة الملحق A"), "annex", { wide: small })}${s2.annex ? "" : act(L("Ask Salma for it", "طلبه من العميل"), "ask", { sm: small })}</div>`)}${env.wide ? "" : readout(...READ(), true)}</div></section>
  <section class="wrap band" style="margin-top:${small ? 40 : 56}px"><div class="in"><div class="toolrow">${finder}${s2.q || small ? "" : seg("as", [["pages", L("Pages", "صفحات")], ["list", L("List", "قائمة")]], s2.as, L("Show as", "طريقة العرض"))}${small ? "" : `<span style="margin-inline-start:auto">${act(L("Add a file", "إضافة ملف"), "add")}</span>`}</div>
    ${s2.q ? found() : s2.as === "list" ? rows(s2) : `<div style="margin-top:${small ? 28 : 36}px"><div class="plansh">${head(L("Our plans", "خططنا"), act(L("Charter and plans", "الميثاق والخطط"), "charter.html", { sm: true }))}<p class="t-note mute">${L("7 drafts, none approved yet", "7 مسودات، لم يُعتمد أيٌّ منها بعد")}</p></div>${plans()}</div>
    <div style="margin-top:${small ? 36 : 44}px">${head(L("Sent and signed", "المُرسَل والموقَّع"))}<p class="mute">${L("Nothing has gone out yet. Reports, change requests and payment requests stand here once they do.", "لم يُرسل شيء بعد. تُحفظ هنا التقارير وطلبات التغيير وطلبات الدفع عند إرسالها.")}</p></div>
    ${small ? `<div class="acts" style="margin-top:28px">${sm(L("Add a file", "إضافة ملف"), "add")}${sm(L("Download every file", "تنزيل كل الملفات"), "export")}</div>` : ""}`}</div></section>${moreMenu("doc", [[L("Add a file", "إضافة ملف"), "add", "PlusBold"], [L("Download every file", "تنزيل كل الملفات"), "export", "DownloadSimple"]])}`;
  };
  var first = () => {
    const small = phone() || env.size === "tablet";
    return `<section class="wrap"><div class="in">${phone() ? pageName(L("Documents", "المستندات")) : `<header class="mast"><span class="t-body b">${L("Documents", "المستندات")}</span></header>`}<div${phone() ? ' style="margin-top:6px"' : ""}>${lead(say("documents", "none"))}<p class="t-body mute" style="margin-top:8px;max-width:600px">${L("Start with the contract. Deputy reads its dates, money and promises, and you confirm each one.", "البداية بالعقد. يقرأ النائب مواعيده ومبالغه والتزاماته، والتأكيد لك.")}</p></div>
  <button class="dropsheet" data-do="add" data-key="dropsheet"><span class="btn go">${small ? L("Choose or scan the contract", "اختيار ملف العقد أو تصويره") : L("Choose the contract", "اختيار ملف العقد")}</span>${small ? "" : `<span class="m5">${L("or drop it here", "أو إفلاته هنا")}</span>`}<span class="t-note mute">${L("PDF, Word or a scan", "ملف PDF أو Word أو نسخة ممسوحة")}</span></button><div class="acts" style="margin-top:20px">${act(L("Add another file", "إضافة ملف آخر"), "another", { sm: true })}</div></div></section>`;
  };
  var again = (a) => {
    a.open(a.state.on === "sign" ? signPanel(a.state) : addPanel(a.state));
    document.querySelector(".panel footer .btn")?.focus({ preventScroll: true });
  };
  var documents_default = {
    title: ["Documents", "المستندات"],
    bare: true,
    state: (o) => {
      const [, at2 = "", as = ""] = /^(finished|many)?(.*)$/.exec(o.state ?? "");
      return { at: at2 || as, as: as === "list" ? "list" : "pages", way: as === "stage" ? "stage" : "kind", only: at2 === "many" && as === "list" ? "agreed" : "", q: o.state === "found" ? "hosting" : "" };
    },
    opens: (s2) => s2.at === "add" ? (s2.adding = "annex", addPanel(s2)) : s2.at === "narrow" ? narrowFiles(s2) : null,
    after: () => {
      if (location.hash.includes("state=found") && !window.found) {
        window.found = true;
        setTimeout(() => {
          const r = document.querySelector(".band").getBoundingClientRect();
          scrollTo(0, scrollY + r.top - 40);
        }, 60);
      }
    },
    render: (s2) => ["finished", "narrow", "many"].includes(s2.at) ? frame({ space: "plan", sub: "documents", project: ["Qamar lab results app", "QL"], me: ["HA", "Hana Aziz"], finished: true, golive: `<span>${L("Accepted 3 November 2026", "قُبل في 3 نوفمبر 2026")}</span>`, early: true, count: 0, back: ["plan", L("Plan", "الخطة")] }, kept(s2) + moreMenu("doc", [[L("Add a file", "إضافة ملف"), "add", "PlusBold"], [L("Download every file", "تنزيل كل الملفات"), "export", "DownloadSimple"]])) : frame({ space: "plan", sub: "documents", count: s2.at === "new" ? 1 : 4, drafts: s2.at === "new" ? 0 : 4, early: s2.at === "new", nocontract: s2.at === "new", back: ["plan", L("Plan", "الخطة")] }, s2.at === "new" ? first() : body(s2)),
    on: {
      sign: (_, a, el) => {
        a.state.file = null;
        a.state.on = "sign";
        a.open(signPanel(a.state), el);
      },
      signed: (_, a) => {
        a.close();
        a.state.signed = true;
        a.render();
      },
      unsign: (_, a) => {
        a.state.signed = false;
        a.render();
      },
      why: (_, a, el) => a.open(whyPanel, el),
      way: (v, a) => {
        a.state.way = v;
        a.render();
      },
      narrow: (_, a, el) => a.open(narrowFiles(a.state), el),
      closeit: (_, a) => a.close(),
      filtered: (_, a) => {
        a.close();
        a.render();
      },
      only: (k, a) => {
        a.state.only = k;
        a.state.as = k ? "list" : "pages";
        a.render();
        document.querySelector(".band").scrollIntoView();
      },
      sort: (k, a) => {
        a.state.sort = k;
        a.render();
      },
      pickfile: (name, a) => {
        a.state.file = name;
        again(a);
      },
      unfile: (_, a) => {
        a.state.file = null;
        again(a);
      },
      another: (_, a, el) => {
        a.state.adding = "other";
        a.state.file = null;
        a.open(addPanel(a.state), el);
      },
      fstate: (v, a) => {
        a.state.fstate = v;
        a.open(narrowFiles(a.state));
      },
      annex: (_, a, el) => {
        a.state.adding = "annex";
        a.state.file = null;
        a.state.on = "add";
        a.open(addPanel(a.state), el);
      },
      add: (_, a, el) => {
        a.state.adding = "";
        a.state.file = null;
        a.state.on = "add";
        a.open(addPanel(a.state), el);
      },
      read: (v, a) => {
        a.state.read = v;
        a.open(addPanel(a.state));
      },
      added: (_, a) => {
        a.close();
        if (a.state.adding === "annex") a.state.annex = true;
        a.render();
      },
      unannex: (_, a) => {
        a.state.annex = false;
        a.render();
      },
      as: (v, a) => {
        a.state.as = v;
        a.render();
      },
      look: (f, a) => {
        a.state.q = "hosting";
        a.render();
      },
      clear: (_, a) => {
        a.state.q = "";
        a.render();
      },
      export: (_, a, el) => a.open(exportPanel(a.state), el),
      exl: (v, a) => {
        a.state.exl = v;
        a.open(exportPanel(a.state));
      },
      exported: (_, a) => {
        a.close();
        a.tell(L("It is being prepared", "يجري إعداده"));
      },
      ask: (_, a) => a.tell(L("Deputy is drafting a message to Salma", "يصوغ النائب رسالة"))
    }
  };

  // docs/ui/kit/app.mjs
  var options = () => {
    const o = {};
    for (const part2 of decodeURIComponent(location.hash.slice(1)).split(",").filter(Boolean)) {
      const [k, v = true] = part2.split("=");
      o[k] = v;
    }
    return o;
  };
  var KEY = "almodeer.rail";
  var kept2 = { get: () => {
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
      const plain = String(words2).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (plain) telling = setTimeout(() => {
        ear.textContent = plain;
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
    const finger2 = matchMedia("(pointer:coarse)");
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
      const choice = at2.rail ? "1" : kept2.get();
      const apart = !!page2.folds?.(state);
      if (apart !== away) {
        away = apart;
        byHand = null;
      }
      env.rail = env.size === "desktop" && (away ? byHand ?? true : choice ? choice === "1" : finger2.matches);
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
      const again2 = focus && document.querySelector(`[data-key="${focus}"]`);
      if (again2) {
        again2.focus({ preventScroll: true });
        if (stood !== null && stood > 0 && stood < innerHeight) scrollBy(0, again2.getBoundingClientRect().top - stood);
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
      ((finger2.matches ? null : document.querySelector(".panel [data-find],.panel [data-ask]")) ?? document.querySelector(".panel h2")).focus({ preventScroll: true });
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
        kept2.set(env.rail ? "0" : "1");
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
      const f = e.target.closest("[data-form]");
      if (!f) return;
      e.preventDefault();
      const [name, arg] = f.dataset.form.split(":");
      page2.on?.[name]?.(arg, api, f);
      if (lost()) land(f.dataset.form);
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
        const all2 = [...g.querySelectorAll("[role=radio]")];
        const fwd = e.key === "ArrowDown" || e.key === (env.rtl ? "ArrowLeft" : "ArrowRight");
        const n = all2[(all2.indexOf(e.target) + (fwd ? 1 : -1) + all2.length) % all2.length];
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
    Promise.all(["Inter", '"IBM Plex Sans Arabic"'].flatMap((f) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f}`, "aع")))).then(render);
    if (page2.opens) {
      const m = page2.opens(state);
      if (m) {
        state.panel = m;
        render();
      }
    }
  }

  // <stdin>
  run(documents_default);
})();
