/* eslint-disable */ /* Built by docs/ui/kit/paper/build.mjs; change the modules, not this file. */
(() => {
  // docs/ui/kit/lib/env.mjs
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
  var DAY = 864e5;
  var day = (iso) => Math.round(Date.parse(`${iso}T00:00Z`) / DAY);
  var MONTHS = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    short: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
  };
  var month = (m, short = true) => (env.lang === "ar" ? MONTHS.ar : short ? MONTHS.short : MONTHS.en)[m];
  var date = (s, short = false) => {
    const [y, m, d] = s.split("-").map(Number);
    return `${d} ${month(m - 1, short)}${y === 2027 ? "" : ` ${y}`}`;
  };
  var shortDate = (s) => date(s, true);
  var count = (n, en, ar) => {
    if (env.lang === "en") return `${n} ${n === 1 ? en[0] : en[1]}`;
    const r = n % 100;
    const [one, two, few, many, other = many] = ar;
    return n === 1 ? one : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few : r >= 11 ? many : other}`;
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

  // docs/ui/kit/draw/frame.mjs
  var path = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.cap ? ` stroke-linecap="${o.cap}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.join ? ` stroke-linejoin="${o.join}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}${o.id ? ` data-id="${o.id}"` : ""}${o.tag ? ` ${o.tag}` : ""}/>`;
  var scale = (from2, to, a, b) => {
    const per = (b - a) / (to - from2);
    return { per, at: (d) => a + (d - from2) * per };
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
  var bar = (a, b, y, { kind = "past", tone = "var(--ink)", h = marks.bar.height } = {}) => {
    const w = Math.max(b - a, 1.5);
    if (kind === "past") return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone}" data-mark/>`;
    return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone}" stroke-width="1.5"${kind === "forecast" ? ' stroke-dasharray="4 3"' : ""} data-mark/>`;
  };
  var face = (initials, side2 = "us", size = "medium") => `<span class="face f-${side2}" style="--s:${marks.face[size]}px" aria-hidden="true">${initials}</span>`;

  // docs/ui/kit/parts/panel.mjs
  var panel = ({ title, mark = "", body, foot = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>`;
  var FOLD = 10;
  var item = ({ name, note, end, state, plain }, i) => `<li${i >= FOLD ? " hidden" : ""} data-name="${plain ?? name.replace(/<[^>]+>/g, "")}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ""}<span class="grow"><span class="m5" style="display:block">${name}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ""}</span>${end ? `<span class="t-note end">${end}</span>` : ""}</a></li>`;
  var listPanel = ({ title, note = "", groups }) => {
    const all = groups.reduce((a, [, items]) => a + items.length, 0);
    return panel({ title, body: `${note ? `<p class="t-note mute" style="margin-bottom:12px">${note}</p>` : ""}${all > 20 ? `<label class="field" style="margin-bottom:8px">${icon("MagnifyingGlass")}<input data-find placeholder="${L("Find a name", "البحث عن اسم")}" aria-label="${L("Find a name", "البحث عن اسم")}"></label>` : ""}${groups.map(([h, items, bare2]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare2 ? ` <span class="mute num">${items.length}</span>` : ""}</h3>` : ""}<ul class="rows">${items.map(item).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("")}` });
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
    const big2 = env.size === "desktop";
    return `<aside class="rail" aria-label="${L("Main navigation", "التنقل الرئيسي")}"><button class="sq" data-menu="projects" aria-haspopup="menu" aria-expanded="false" aria-label="QP, ${NAME}"><span class="face f-us" style="--s:40px;border-radius:12px" aria-hidden="true">QP</span></button>${big2 ? `<button class="sq" data-fold aria-label="${L("Expand sidebar", "توسيع الشريط الجانبي")}" title="${L("Expand sidebar", "توسيع الشريط الجانبي")} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon("SidebarSimple", { size: 22, flip: true })}</button>` : ""}<button class="sq" aria-label="${L("Search", "بحث")}">${icon("MagnifyingGlass", { size: 22 })}</button>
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
  function shell(page, body) {
    const p = { ...page, drafts: page.drafts ?? DRAFTS };
    const nav = env.size === "phone" ? phoneBars(p) : env.size === "tablet" || env.rail ? rail(p) : side(p);
    const [bars, dock] = env.size === "phone" ? nav.split('<div class="dock">') : [nav, ""];
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock ? `<div class="dock">${dock}` : ""}${menus()}</div>`;
  }

  // docs/ui/kit/paper/frame.mjs
  var swap = (html, pairs) => pairs.reduce((h, [a, b]) => h.split(a).join(b), html);
  var finished = () => `<svg width="196" height="16" viewBox="0 0 196 16" class="${env.rtl ? "turned" : ""}" aria-hidden="true">${bar(1, 188, 8, { h: 4 })}<g style="--paper-here:transparent">${milestone("done", 189, 8, 5)}</g></svg>`;
  var PLACES = () => [[L("Contract", "العقد"), "contract"], [L("Charter and plans", "الميثاق والخطط"), "charter"], [L("Documents", "المستندات"), "documents"], [L("Reports", "التقارير المُعدّة"), "report-approve"], [L("Stages", "المراحل"), "pack"]];
  var wire = (html) => PLACES().reduce((h, [w, f]) => h.replace(new RegExp(`<a href="#" class="(sub[^"]*)"([^>]*)>${w}</a>`), `<a href="${f}.html${location.hash}" class="$1"$2>${w}</a>`), html.replace(/href="(today|plan|rehearsal|risks|report)\.html/g, 'href="../$1.html'));
  function frame(p, body) {
    if (p.nocontract) p = { ...p, golive: `<span>${L("No contract yet", "لم يُضَف العقد بعد")}</span>` };
    let html = shell({ drafts: 0, ...p }, body);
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
  function paperFrame(p, body) {
    if (!phone()) return frame(p, body);
    const { back, name, note, more: more2, bar: bar2, end = "" } = p;
    const dep = `<button class="depb" data-deputy aria-label="${L("Deputy", "النائب")}">${deputyStone(28)}</button>`;
    const top2 = `<header class="top ptop"><a href="#" class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back}`, `العودة إلى ${p.backAr ?? back}`)}">${icon("CaretLeftBold", { flip: true })}</a><div class="p"><b role="heading" aria-level="1">${name}</b>${note ? `<small>${note}</small>` : ""}</div>${end}${more2 ? `<button class="sq" data-menu="${more2}" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button>` : ""}</header>`;
    const dock = bar2 ? `<div class="dock" role="region" aria-label="${L("What to do", "الإجراء")}"><div class="actbar">${bar2}</div>${p.deputy === false ? "" : dep}</div>` : "";
    if (!bar2 && p.space) {
      const h = frame(p, "");
      return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${top2}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${h.slice(h.indexOf('<div class="dock">'), h.indexOf('<div class="menu"'))}${menus()}</div>`;
    }
    return `<a class="sr skip" href="#main">${L("Skip to content", "الانتقال إلى المحتوى")}</a><div class="app">${top2}<main class="page${bar2 ? "" : " nobar"}" id="main" tabindex="-1" style="outline:0">${body}</main>${dock}</div>`;
  }

  // docs/ui/kit/paper/sheet.mjs
  var apart = () => env.size === "desktop" && env.content / env.scale >= 1e3;
  var saying = (words2, acts = "") => `${words2 ? `<div class="nw">${words2}</div>` : ""}${acts ? `<div class="acts">${acts}</div>` : ""}`;
  var line1 = ({ back, name, note = "", steps = "", end = "" }) => `<header class="pline"><a class="sq" href="#" style="margin-inline-start:-12px" aria-label="${back}" title="${back}">${icon("CaretLeftBold", { flip: true, size: 18 })}</a><h1 class="t-name" tabindex="-1">${name}${note ? `<small class="t-note mute">${note}</small>` : ""}</h1>${steps}<span class="end">${end}</span></header>`;
  var more = (id) => `<button class="sq" data-menu="${id}" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button>`;
  var moreMenu = (id, items) => `<div class="menu" id="${id}" role="menu" hidden>${items.map((x) => x ? `<button role="menuitem"${attrs({ "data-do": x[1] })}>${x[2] ? icon(x[2]) : ""}${x[0]}</button>` : "<hr>").join("")}</div>`;
  var notes = () => {
    const all = [];
    const held = {};
    const beside = apart();
    const own = ` lang="${env.lang}" dir="${env.rtl ? "rtl" : "ltr"}"`;
    const strip = (id) => {
      const x = held[id];
      if (!x) return "";
      delete held[id];
      return `<div role="note" class="strip${x[1].card || x[1].over ? " asks" : ""}"${own} id="note-${id}">${x[0]}</div>`;
    };
    const say = (id, html, o) => {
      if (html) {
        if (beside) all.push([id, html, o]);
        else held[id] = [html, o];
      }
    };
    return {
      /** Where the words begin: the line the note stands on. Off the desktop nothing is written here; `under(id)` puts the strip after the words. */
      at: (id, html, o = {}) => {
        say(id, html, o);
        return beside ? `<i class="spot" data-at="${id}"></i>` : "";
      },
      under: strip,
      /** The words themselves, marked: a dotted line where they have a source or a fact, an ink line where they wait for an answer (`open`). The note beside them stands on their line. */
      words: (id, html, o = {}) => `<span class="noted${o.open ? " asked" : ""}" data-at="${id}" aria-details="note-${id}">${html}</span>`,
      say: (id, html, o = {}) => {
        say(id, html, o);
        return "";
      },
      col: (top2 = "") => beside ? `<div class="notes">${top2 ? `<div class="ntop" data-top>${top2}</div>` : ""}${all.map(([id, html, o]) => `<div role="note" class="note${o.card || o.over ? " asks" : ""}${o.over ? " over" : ""}${o.quiet ? " quiet" : ""}${o.line ? " oneline" : ""}" data-by="${id}" id="note-${id}">${html}</div>`).join("")}</div>` : "",
      beside
    };
  };
  function settle() {
    const col = document.querySelector(".notes");
    if (!col) return;
    const y0 = col.getBoundingClientRect().top;
    let y = 0;
    const top2 = col.querySelector("[data-top]");
    if (top2) y = top2.offsetHeight + 28;
    const middle = (id) => {
      const spots = [...document.querySelectorAll(`[data-at="${id}"]`)];
      const at2 = spots.find((s) => s.classList.contains("noted")) ?? spots[0];
      if (!at2) return 0;
      if (at2.classList.contains("noted")) {
        const r = at2.getClientRects()[0];
        return r.top + r.height / 2 - y0;
      }
      let n = at2.nextElementSibling;
      while (n?.firstElementChild && !n.firstChild.data?.trim() && n.matches("section,div,header,ul,li")) n = n.firstElementChild;
      return at2.getBoundingClientRect().top - y0 + (n ? parseFloat(getComputedStyle(n).lineHeight) / 2 || 12 : 12);
    };
    const list = [...col.querySelectorAll("[data-by]")].map((n) => {
      const lh = parseFloat(getComputedStyle(n).lineHeight);
      return [n, middle(n.dataset.by) - lh / 2 - (n.classList.contains("asks") ? 15 : 0)];
    }).sort((a, b) => a[1] - b[1]);
    for (const [n, at2] of list) {
      if (n.classList.contains("over")) {
        n.style.top = `${at2}px`;
        continue;
      }
      const t = Math.max(at2, y);
      const off = t - at2;
      n.style.top = `${t}px`;
      n.style.setProperty("--off", `${Math.max(0, off)}px`);
      n.dataset.off = Math.round(off);
      n.classList.toggle("moved", off > 3);
      y = t + n.offsetHeight + (n.classList.contains("oneline") ? 4 : n.classList.contains("quiet") ? 10 : 22);
    }
    const open2 = col.querySelector(".over");
    if (open2) {
      const o = open2.getBoundingClientRect();
      for (const [n] of list) if (n !== open2) {
        const r = n.getBoundingClientRect();
        n.classList.toggle("under", r.bottom > o.top && r.top < o.bottom);
      }
    }
    col.style.minHeight = `${y}px`;
  }
  var desk = ({ line: line2 = "", outline: outline2 = "", sheet: sheet2, notes: col = "", foot = "", cls = "" }) => `<div class="desk ${cls}${outline2 && !phone() ? " three" : ""}${col ? "" : " alone"}">${phone() ? "" : line2}<div class="lay">${env.size === "desktop" ? outline2 : ""}<div class="mid">${sheet2}${foot}</div>${col}</div></div>`;
  var sheet = (body, o = {}) => `<article class="doc${o.cls ? ` ${o.cls}` : ""}"${attrs({ lang: o.lang, dir: o.dir, "aria-label": o.label })}>${body}</article>`;
  var part = (title, body, o = {}) => `<section class="part"${attrs({ id: o.id })}>${title ? `<header class="ph"><h2 class="t-name">${o.n ? `<span class="nbr num">${o.n}</span>` : ""}${title}</h2>${o.press ? `<button class="sq pen" data-do="${o.press}" data-key="${o.press}" aria-label="${L(`Change ${o.label ?? title}`, `تعديل ${o.label ?? title}`)}">${icon("PencilSimple", { size: 18 })}</button>` : ""}</header>` : ""}${body}</section>`;
  var outline = (items, here, label) => `<nav class="outl" aria-label="${label}"><ol>${items.map(([id, w, said]) => `<li><a href="#" data-do="to:${id}" data-key="to:${id}" class="${id === here ? "on" : ""}"${attrs({ "aria-current": id === here ? "true" : null })}><span>${keep(w)}</span>${said ? `<span class="os">${stone("open", 0.72)}${said}</span>` : ""}</a></li>`).join("")}</ol></nav>`;
  var outlineChip = (id, words2) => `<button class="chip1" data-menu="${id}" aria-haspopup="menu" aria-expanded="false">${words2}${icon("CaretDownBold", { size: 12 })}</button>`;
  var goTo = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const r = el.getBoundingClientRect();
    scrollTo({ top: scrollY + r.top - innerHeight / 3, behavior: "smooth" });
  };

  // docs/ui/kit/lib/measure.mjs
  function kaf(root) {
    if (env.rtl) for (const el of root.querySelectorAll(".t-lead>span,h2:not(.t-lead),h3")) el.style.textIndent = /^ك/.test(el.textContent.trim()) ? ".14em" : "";
  }
  function dots2(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walk.nextNode()) if (walk.currentNode.data.includes(" · ") && !walk.currentNode.parentElement.closest(".sep,.sr")) found.push(walk.currentNode);
    for (const n of found) {
      const f = document.createDocumentFragment();
      n.data.split(" · ").forEach((part2, i) => {
        if (i) {
          const s = document.createElement("span");
          s.className = "sep";
          s.textContent = " · ";
          f.append(s);
        }
        if (part2) f.append(part2);
      });
      n.replaceWith(f);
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
          const wide3 = Math.max(...[...el.children].map((x) => {
            const r = document.createRange();
            r.selectNodeContents(x);
            return r.getBoundingClientRect().width;
          }));
          el.style.whiteSpace = "";
          return (el.clientWidth - 1) / wide3;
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

  // docs/ui/kit/paper/draw.mjs
  var heightOf = (html, width) => {
    const box = document.createElement("div");
    box.className = "trk";
    box.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;width:${width}px`;
    box.innerHTML = html;
    (document.querySelector(".doc") ?? document.body).append(box);
    const h = box.offsetHeight;
    box.remove();
    return h;
  };
  var bareWords = (html) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  var host = (w, tall, svg, labels, said) => `<div class="draw" style="height:${Math.ceil(tall)}px"><svg width="${w}" height="${Math.ceil(tall)}" viewBox="0 0 ${w} ${Math.ceil(tall)}" class="${env.rtl ? "turned" : ""}" role="img" aria-label="${said.replace(/"/g, "&quot;")}">${svg}</svg>${labels.join("")}</div>`;
  var lb = (s, y, w, html, cls = "") => `<div class="lb ${cls}" style="inset-inline-start:${s.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px">${html}</div>`;
  var shares = (w, items) => {
    const k = env.scale;
    const total = items.reduce((a, i) => a + i.share, 0);
    const h = 10;
    const gap = 4;
    const most = Math.max(...items.map((i) => i.share));
    const piece = (x2, ww, met) => met ? `<rect x="${x2.toFixed(2)}" y="0" width="${ww.toFixed(2)}" height="${h}" rx="3" fill="var(--ink)"/>` : `<rect x="${(x2 + 0.75).toFixed(2)}" y=".75" width="${(ww - 1.5).toFixed(2)}" height="${h - 1.5}" rx="2.5" fill="none" stroke="var(--planned)" stroke-width="1.5"/>`;
    if (w / k < 520) {
      const wide3 = k >= 1.5;
      const full = wide3 ? w - 1 : Math.min(112 * k, w * 0.3);
      return `<ol class="shlist${wide3 ? " under" : ""}">${items.map((i) => `<li><span class="b num">${percent(i.share)}</span><span class="grow">${i.words}</span><svg width="${full}" height="${h}" viewBox="0 0 ${full} ${h}" class="${env.rtl ? "turned" : ""}" aria-hidden="true">${piece(0, full * i.share / most, i.met)}</svg></li>`).join("")}</ol>`;
    }
    let x = 0;
    const cells = items.map((i) => {
      const ww = (w + gap) * i.share / total - gap;
      const c = { ...i, x, ww };
      x += ww + gap;
      return c;
    });
    const top2 = h + 10;
    const said1 = (c) => `<p class="t-note"><b class="b num" style="display:block">${percent(c.share)}</b>${c.words}</p>`;
    const last = cells.length - 1;
    const room = cells.map((c, i) => i === last ? Math.max(c.ww, 96 * k) : Math.min(c.ww, i + 1 === last ? w - Math.max(cells[last].ww, 96 * k) - c.x : c.ww) - 6);
    return `<div data-shares>${host(w, top2 + Math.max(...cells.map((c, i) => heightOf(said1(c), room[i]))), cells.map((c) => piece(c.x, c.ww, c.met)).join(""), cells.map((c, i) => i === last ? lb(w - room[i], top2, room[i], said1(c), c.ww < 96 * k ? "at-end" : "") : lb(c.x, top2, room[i], said1(c))), cells.map((c) => `${c.share}% ${bareWords(c.words)}`).join(", "))}</div>`;
  };

  // docs/ui/pages/paper/src/charter.mjs
  var sm = (w, to) => act(w, to, { sm: true });
  var SECTIONS = [["purpose", "Purpose", "الغاية"], ["objectives", "Objectives", "الأهداف"], ["scope", "Scope in brief", "النطاق باختصار"], ["dates", "What is handed over, and when", "ما يُسلَّم وموعده"], ["payments", "Payments", "الدفعات"], ["people", "Who leads and decides", "من يقود ومن يقرر"], ["success", "How success is judged", "كيف يُحكم على النجاح"], ["assumptions", "Assumptions", "الافتراضات"], ["limits", "Constraints", "القيود"], ["risks", "Main risks", "أبرز المخاطر"], ["authority", "The project manager’s authority", "صلاحيات مدير المشروع"]];
  var POINTS = { success: "success", testers: "assumptions", reviews: "risks" };
  var open = (s) => s.at === "ask" ? [] : Object.keys(POINTS).filter((p) => !s.said[p]);
  var wide2 = () => env.size === "desktop";
  var big = () => env.scale >= 1.5;
  var MILESTONE = { M1: "B.1", M2: "B.1", M3: "B.1", M4: "B.2", M5: "B.2", M6: "B.2" };
  var cited = (k) => /^[BM]/.test(k) ? `Annex B, ${k}` : `Clause ${k}`;
  var from = (...keys) => !keys.length ? "" : wide2() ? `<span class="mref">${keys.map((k) => src(MILESTONE[k] ?? k, `<span class="sr">${cited(k).replace(k, "")}</span>${k}`)).join("")}</span>` : keys.map((k) => ` ${src(MILESTONE[k] ?? k, cited(k))}`).join("");
  var ed = (words2) => `<span class="ed" role="textbox" aria-multiline="true" contenteditable="true" tabindex="0" aria-label="${words2.replace(/<[^>]+>/g, "").slice(0, 60)}">${words2}</span>`;
  var lines = (items) => `<ul class="bul">${items.map(([w, ...k]) => `<li>${ed(w)}${from(...k)}</li>`).join("")}</ul>`;
  var MEASURE = (n) => `At least ${n} of appointments booked online within three months of go-live.`;
  var RISK = "Qamar’s reviews take longer than the 10 working days in clause 7.1.";
  var NAMES = { success: () => L("Success doesn’t depend on patients using the portal", "النجاح لا يشترط استخدام المرضى للبوابة"), testers: () => L("Clause 5.3 doesn’t say 12", "البند 5.3 لا يذكر 12"), reviews: () => L("Qamar’s review time isn’t among the risks", "مدة مراجعة العميل ليست بين المخاطر") };
  var card = (s, id) => {
    const said = s.said[id];
    const name = `<p class="b hd0">${deputyStone(14)}<span>${NAMES[id]()}</span></p>`;
    const undo = (w) => `<div class="acts done1">${done(w, `un:${id}`, id)}</div>`;
    if (said) return undo({ success: { add: L("Measure added", "أُضيف المقياس") }, testers: { cut: L("Number taken out", "حُذف الرقم"), keep: L("Kept as our own number", "أُبقي على أنه تقديرنا") }, reviews: { add: L("Risk added", "أُضيف الخطر") } }[id][said] ?? L("Doesn’t apply here", "لا تنطبق هنا"));
    if (s.no === id) return `${name}<form data-form="no:${id}" style="margin-top:10px">${field(L("Why doesn’t it apply?", "لماذا لا تنطبق؟"), `<textarea name="why" rows="2" ${env.rtl ? 'lang="ar" dir="rtl"' : 'lang="en"'}></textarea>`, { help: L("Kept with the charter, so Deputy doesn’t raise it again.", "يُحفظ مع الميثاق، فلا يثيرها النائب مرة أخرى.") })}</form><div class="acts">${second(L("Keep the reason", "حفظ السبب"), `say:${id}=no`)}${sm(L("Go back", "رجوع"), "no:")}</div>`;
    const more1 = (en, ar) => s.why === id ? `<p>${L(en, ar)}</p>` : "";
    const why = sm(s.why === id ? L("Hide why", "إخفاء السبب") : L("Why", "السبب"), `why:${id}`);
    if (id === "testers") return saying(`${name}<p>${L(`It asks Qamar for test data, not for testers. ${src("5.3", "Read clause 5.3")}`, `يطلب من العميل بيانات اختبار، لا مختبِرين. ${src("5.3", "قراءة البند 5.3")}`)}</p>`, `${second(L("Take 12 out", "حذف الرقم"), "say:testers=cut")}${sm(L("Keep it as ours", "إبقاؤه على أنه تقديرنا"), "say:testers=keep")}`);
    if (id === "success") return saying(`${name}${more1("A portal can go live on time and stand unused, and the charter would call that a success.", "قد تعمل البوابة في موعدها ولا يستخدمها أحد، ومع ذلك يعدّها الميثاق ناجحة.")}<p class="plusline" lang="en" dir="ltr"><span>${MEASURE(`<input class="blank0" inputmode="numeric" maxlength="3" data-share value="${s.share ?? ""}" aria-label="${L("The share, in percent", "النسبة المئوية")}">%`)}</span></p>`, `${second(L("Add it", "إضافته"), "say:success=add")}${sm(L("Doesn’t apply", "لا تنطبق"), "no:success")}${why}`) + `<p class="t-small mute" id="share-why">${s.asked ? `<b class="b" style="color:var(--ink)">${L("Give the share first.", "يلزم ذكر النسبة أولًا.")}</b>` : L("No record gives a share, so it is yours to set.", "لا تذكر السجلات نسبة، فتحديدها لك.")}</p>`;
    return saying(`${name}${more1("Five deliverables wait 10 working days each for an answer. The first is already late.", "تنتظر 5 مُخرَجات 10 أيام عمل لكلٍّ منها، وأولها متأخر الآن.")}<p class="plusline" lang="en" dir="ltr"><span>${RISK}</span></p>`, `${second(L("Add it", "إضافته"), "say:reviews=add")}${sm(L("Doesn’t apply", "لا تنطبق"), "no:reviews")}${why}`);
  };
  var top = (s) => {
    const n = open(s).length;
    if (s.at === "ask") return `<p class="t-name" style="display:flex;gap:10px;align-items:center">${deputyStone(20)}<span>${L("No second opinion yet", "لا رأي ثانيًا بعد")}</span></p><p class="t-note" style="margin-top:4px">${L("Deputy reads the charter against the contract and says what it leaves out. You decide on each point.", "يقارن النائب الميثاق بالعقد ويذكر ما ينقصه. والقرار في كل ملاحظة لك.")}</p><div class="acts" style="margin-top:12px">${go(L("Ask for a second opinion", "طلب رأي ثانٍ"), "ask")}</div>`;
    if (!n) return `<p class="t-name" style="display:flex;gap:10px;align-items:center">${deputyStone(20)}<span>${L("All 3 points are settled", "حُسمت الملاحظات الثلاث")}</span></p><div class="acts">${sm(L("Ask again", "طلب رأي جديد"), "ask")}</div>`;
    return "";
  };
  var people = [["Sarab Systems", [["Omar Saleh", "Delivery director, sponsor"], ["Layla Haddad", "Project manager"], ["Hana Aziz", "PMO analyst, co‑manager"]]], ["Qamar Health Cluster", [["Salma Rahman", "Director of digital health, client representative"]]], ["Bayan Hosting", [["Rami Aoun", "Account manager, vendor representative"]]]];
  var dated = [["10 January", "Start", "3.1"], ["17 January", "Project kick-off", "M1"], ["24 February", "Solution design document, 45 days after the start", "4.2"], ["7 March", "Solution design accepted", "M2"], ["30 April", "Integration with the hospital information system complete", "M3"], ["15 or 22 June", "Release for user acceptance testing", "4.3", "M4"], ["3 August", "User acceptance testing complete", "M5"], ["31 August", "Go-live", "4.4"]];
  var doc = (s, N) => {
    const on = s.at !== "ask";
    const pt = (id) => {
      if (on) N.say(id, card(s, id), { card: !s.said[id] || s.no === id });
      return "";
    };
    const pen = (k) => `part:${k}`;
    const sec = (k, body, o = {}) => part(SECTIONS.find((x) => x[0] === k)[1], body, { id: k, press: phone() || env.size === "tablet" ? pen(k) : null, label: L(...SECTIONS.find((x) => x[0] === k).slice(1)), ...o });
    return `<header class="lhead"><b>Sarab Systems</b><span>Qamar patient portal</span></header><h2 class="t-title">Project charter</h2>
    ${sec("purpose", `<p class="lede">${ed("Give Qamar Health Cluster’s patients one secure portal to book appointments, see test results, renew prescriptions and message their care team, live by the go‑live date in the contract.")}${from("2.1", "4.4")}</p>`)}
    ${sec("objectives", lines([["The solution design document is accepted without a second review round.", "4.2"], ["The portal exchanges data with the hospital information system through every interface the contract lists.", "2.2"], ["The release for user acceptance testing passes the agreed tests with no open critical or high-severity defects.", "4.3", "7.2"], ["The client’s trainers are trained and the operations handbook is handed over before go-live.", "2.3", "4.1"]]))}
    ${sec("scope", `<p>${ed("Design, build, test and deploy the patient portal, integrate it with the hospital information system, and train the client’s trainers. Anything the contract and Annex A do not describe is outside the project.")}${from("2.1", "2.2", "2.3")}</p>`)}
    ${sec("dates", `<div class="dated${big() ? " big" : ""}">${dated.map(([d, w, ...k]) => {
      const at2 = k.map((x) => src(MILESTONE[x] ?? x, cited(x)));
      return `<span class="d">${d}</span><span>${w}${wide2() ? "" : big() ? `<span class="ln">${at2.join(" ")}</span>` : at2.map((x) => ` ${x}`).join("")}</span>${wide2() ? `<span class="s">${at2.join("")}</span>` : ""}`;
    }).join("")}</div><p class="mute" style="margin-top:12px">The production release, the training materials and the operations handbook have no date in the contract.${from("4.1")}</p>`)}
    ${sec("payments", `<div data-draw="shares"></div><p style="margin-top:14px">Each valid invoice is paid within 45 days.${from("8.2", "8.3")}</p>`)}
    ${sec("people", `<div class="orgs">${people.map(([org, who]) => `<div><p class="t-note mute">${org}</p><ul>${who.map(([n, r]) => `<li><b class="b">${n}</b><span class="t-note" style="display:block">${r}</span></li>`).join("")}</ul></div>`).join("")}</div>`)}
    ${pt("success")}${sec("success", `<i class="spot" data-at="success"></i>${lines([["Go-live on or before the contract date, with no delay penalty.", "4.4", "9.1"], ["Each deliverable accepted in its first review period.", "7.1"], ["Every payment instalment invoiced in the month it falls due."]])}${s.said.success === "add" ? `<ul class="bul" style="margin-top:8px"><li>${ed(MEASURE(`${s.share}%`))}</li></ul>` : ""}${N.under("success")}`)}
    ${pt("testers")}${sec("assumptions", `<ul class="bul"><li>${ed("The client names its sponsor and single point of contact on time.")}${from("5.1")}</li><li>${ed("Test environments of the hospital information system are available when integration starts.")}${from("5.2")}</li><li>${s.said.testers === "cut" ? `<i class="spot" data-at="testers"></i>${ed("The client provides testers for user acceptance testing.")}` : `${ed(`The client provides ${on && !s.said.testers ? N.words("testers", "at least 12 testers", { open: true }) : "at least 12 testers"} for user acceptance testing.`)}${s.said.testers === "keep" ? "" : from("5.3")}`}</li></ul>${N.under("testers")}`)}
    ${sec("limits", lines([["Go-live is fixed by the contract; each week late costs a penalty on the total fee.", "4.4", "9.1"], ["A personal data breach must be reported to the client within a day of learning of it.", "11.3"]]))}
    ${pt("reviews")}${sec("risks", `<i class="spot" data-at="reviews"></i>${lines([["The two dates for the testing release are not settled, and the 30% instalment depends on that release.", "4.3", "M4"], ["Annex A is missing, so the scope and the interfaces cannot be checked.", "1.1"], ["No date is set for the client to approve the hosting company.", "B.4"]])}${s.said.reviews === "add" ? `<ul class="bul" style="margin-top:8px"><li>${ed(RISK)}${from("7.1")}</li></ul>` : ""}${N.under("reviews")}`)}
    ${sec("authority", `<p>${ed("The project manager runs the plan, the team and the day-to-day contact with the client. Changes to scope, dates or cost, and anything that could trigger a penalty, go to the sponsor before they are agreed.")}</p>`)}`;
  };
  var editPanel = (k) => () => panel({ title: L(...SECTIONS.find((x) => x[0] === k).slice(1)), body: `<div class="edl">${[["The client names its sponsor and single point of contact on time.", "5.1"], ["Test environments of the hospital information system are available when integration starts.", "5.2"], ["The client provides at least 12 testers for user acceptance testing.", "5.3"]].map(([w, c], i) => `<div class="edr"><span class="field"><textarea rows="${w.length > 76 ? 3 : 2}" lang="en" dir="ltr" aria-label="${L(`Line ${i + 1}`, `السطر ${i + 1}`)}">${w}</textarea></span><div class="acts">${src(c)}${sm(L("Move", "نقله"), "none")}${sm(L("Take it out", "حذفه"), "none")}</div></div>`).join("")}</div><div class="acts" style="margin-top:6px">${act(L("Add a line", "إضافة سطر"), "none")}</div>`, foot: `<div class="acts">${second(L("Done", "تم"), "closeit")}<span class="t-note mute">${L("Changes save as you type", "تُحفظ التعديلات أثناء الكتابة")}</span></div>` });
  var sharePanel = (s) => () => panel({ title: L("Download the charter", "تنزيل الميثاق"), body: `<p class="t-note b" style="margin:0 0 8px">${L("As", "الصيغة")}</p>${choices("as", [["word", "Word"], ["pdf", "PDF"]], s.as ?? "word", { label: L("File type", "نوع الملف") })}<p class="t-note b" style="margin:24px 0 8px">${L("Headings in", "لغة العناوين")}</p>${choices("inl", [["en", L("English", "الإنجليزية")], ["ar", L("Arabic", "العربية")]], s.inl ?? "en", { label: L("Language", "اللغة") })}`, foot: `<div class="acts">${second(L("Download", "تنزيل"), "closeit")}</div>` });
  var charter_default = {
    title: ["Charter", "الميثاق"],
    bare: true,
    folds: () => true,
    state: (o) => ({ at: o.state === "ask" ? "ask" : "open", said: o.state === "ready" ? { success: "add", testers: "cut", reviews: "add" } : {}, share: o.state === "ready" ? "30" : "", no: o.state === "no" ? "success" : null, here: "purpose", approved: false }),
    opens: () => location.hash.includes("state=edit") ? editPanel("assumptions") : null,
    draw: { shares: (w) => {
      const was = [env.lang, env.rtl];
      env.lang = "en";
      env.rtl = false;
      try {
        return shares(w, [{ share: 10, words: "Signed", met: true }, { share: 20, words: "Solution design accepted" }, { share: 30, words: "Testing release accepted" }, { share: 30, words: "Go-live" }, { share: 10, words: "Warranty ends" }]);
      } finally {
        [env.lang, env.rtl] = was;
      }
    } },
    after: (s) => {
      settle();
      document.querySelector("[data-share]")?.addEventListener("input", (e) => {
        s.share = e.target.value.replace(/\D/g, "");
      });
    },
    render(s) {
      const N = notes();
      const n = open(s).length;
      const left = open(s).map((p) => POINTS[p]);
      const ready = s.at !== "ask" && !n;
      const body0 = doc(s, N);
      const cards = N.beside ? N.col(top(s)) : "";
      const items = SECTIONS.map(([id, en, ar]) => [id, L(en, ar), left.includes(id) ? L("1 to settle", "ملاحظة للحسم") : ""]);
      const version = `<button class="chip1" data-menu="versions" aria-haspopup="menu" aria-expanded="false">${s.approved ? L("Version 1, approved today", "النسخة 1، اعتُمدت اليوم") : L("Draft, version 1", "مسودة، النسخة 1")}${icon("CaretDownBold", { size: 12 })}</button>`;
      const approve = s.approved ? done(L("Approved", "اعتُمد"), "unapprove") : ready ? go(L("Approve version 1", "اعتماد النسخة 1"), "approve") : s.at === "ask" ? second(L("Approve without it", "اعتماد من دونه"), "approve") : go(L(`Settle ${n === 1 ? "the last point" : `${n} points`}`, n === 1 ? "حسم الملاحظة الأخيرة" : n === 2 ? "حسم الملاحظتين" : `حسم ${n} ملاحظات`), `see:${open(s)[0]}`);
      const line2 = line1({ back: L("Back to Charter and plans", "العودة إلى الميثاق والخطط"), name: L("Charter", "الميثاق"), steps: env.size === "tablet" ? version : `${version}<span class="t-note mute">${L("Changes save as you type", "تُحفظ التعديلات أثناء الكتابة")}</span>`, end: `${more("doc")}${approve}` });
      const jump = env.size === "desktop" ? "" : `<div class="above" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:${phone() ? 4 : 0}px;margin-bottom:${phone() ? 0 : 8}px">${outlineChip("parts", L("11 sections", "الأقسام الـ11"))}${s.at === "ask" ? "" : `<span class="t-note mute">${n ? L(n === 1 ? "1 point left" : `${n} points from Deputy`, n === 1 ? "بقيت ملاحظة واحدة" : n === 2 ? "بقيت ملاحظتان" : `بقيت ${n} ملاحظات`) : L("Every point is settled", "حُسمت الملاحظات كلها")}</span>`}</div>`;
      const menus2 = `${moreMenu("doc", [[L("Download", "تنزيل"), "download", "DownloadSimple"], [L("Comments", "التعليقات"), "none", "ChatCircle"], [L("Draft it again", "إعادة صياغته"), "none"], [L("Ask for a new opinion", "طلب رأي جديد"), "ask"]])}<div class="menu" id="versions" role="menu" hidden><button role="menuitem">${L("Version 1, draft", "النسخة 1، مسودة")}${icon("CheckBold", { size: 14, cls: "end" })}</button><hr><button role="menuitem">${icon("PlusBold")}${L("Start version 2", "بدء النسخة 2")}</button></div><div class="menu" id="parts" role="menu" hidden>${items.map(([id, w]) => `<button role="menuitem" data-do="to:${id}">${w}</button>`).join("")}</div>`;
      const ask = !N.beside && s.at === "ask" ? `<div class="above">${top(s)}</div>` : "";
      return paperFrame({ space: "plan", sub: "plans", count: 4, back: L("Charter and plans", "الميثاق والخطط"), name: L("Charter", "الميثاق"), note: s.approved ? L("Approved today", "اعتُمد اليوم") : L("Draft, version 1", "مسودة، النسخة 1"), more: "doc", bar: approve }, desk({ line: line2, outline: outline(items, s.here, L("Sections of the charter", "أقسام الميثاق")), sheet: `${jump}${ask}${sheet(body0, { lang: "en", dir: "ltr", label: L("The charter", "نص الميثاق") })}`, notes: cards }) + menus2);
    },
    on: {
      to: (id, a) => {
        a.state.here = id;
        a.render();
        goTo(`#${id}`);
      },
      see: (id, a) => {
        a.state.here = POINTS[id];
        a.render();
        goTo(document.querySelector(`#note-${id}`) ? `#note-${id}` : `#${POINTS[id]}`);
      },
      why: (id, a) => {
        a.state.why = a.state.why === id ? null : id;
        a.render();
      },
      say: (v, a) => {
        const [id, how] = v.split("=");
        if (v === "success=add" && !a.state.share) {
          a.state.asked = true;
          a.render();
          document.querySelector("[data-share]")?.focus({ preventScroll: true });
          return;
        }
        a.state.said[id] = how;
        a.state.no = null;
        a.render();
        a.land(id);
      },
      un: (id, a) => {
        delete a.state.said[id];
        a.render();
      },
      no: (id, a) => {
        a.state.no = id || null;
        a.render();
        document.querySelector(".note form textarea, .strip form textarea")?.focus({ preventScroll: true });
      },
      part: (k, a, el) => a.open(editPanel(k), el),
      closeit: (_, a) => a.close(),
      ask: (_, a) => {
        a.state.at = "open";
        a.state.said = {};
        a.render();
        a.tell(L("Deputy has read it: 3 points", "قرأه النائب: 3 ملاحظات"));
      },
      download: (_, a, el) => a.open(sharePanel(a.state), el),
      as: (v, a) => {
        a.state.as = v;
        a.open(sharePanel(a.state));
      },
      inl: (v, a) => {
        a.state.inl = v;
        a.open(sharePanel(a.state));
      },
      approve: (_, a) => {
        a.state.approved = true;
        a.render();
      },
      unapprove: (_, a) => {
        a.state.approved = false;
        a.render();
      }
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
    const finger = matchMedia("(pointer:coarse)");
    let away = false;
    let byHand = null;
    const drawAll = (names) => {
      for (const host2 of document.querySelectorAll("[data-draw]")) if (!names || names.includes(host2.dataset.draw)) {
        host2.innerHTML = page.draw[host2.dataset.draw](host2.clientWidth, state, host2.dataset);
        cut(host2);
        dots2(host2);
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
      const apart2 = !!page.folds?.(state);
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
      document.title = `${L(...page.title)} · Qamar patient portal · Almodeer`;
      const p = { ...typeof page.frame === "function" ? page.frame(state) : page.frame };
      p.drafts ??= DRAFTS + (page.mine?.(state) ? 1 : 0);
      state.clear = !p.drafts;
      const held = document.activeElement;
      const focus = held?.dataset?.key;
      const inPanel = !!held?.closest?.(".panel");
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
    const open2 = (make, from2) => {
      closeMenus();
      opener = from2?.dataset?.key ?? (from2?.hasAttribute?.("data-deputy") ? "deputy" : opener);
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
    const api = { state, render, drawAll, move, open: open2, close, land, tell };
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
        open2(() => deputyPanel(page.mine?.(state), state.clear), dep);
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
          open2(() => listPanel(page.lists[arg](state)), act2);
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
      const f = e.target.closest("[data-form]");
      if (!f) return;
      e.preventDefault();
      const [name, arg] = f.dataset.form.split(":");
      page.on?.[name]?.(arg, api, f);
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
    Promise.all(["Inter", '"IBM Plex Sans Arabic"'].flatMap((f) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f}`, "aع")))).then(render);
    if (page.opens) {
      const m = page.opens(state);
      if (m) {
        state.panel = m;
        render();
      }
    }
  }

  // <stdin>
  run(charter_default);
})();
