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
  var month = (m, short = true) => (env.lang === "ar" ? MONTHS.ar : short ? MONTHS.short : MONTHS.en)[m];
  var date = (s2, short = false) => {
    const [y, m, d] = s2.split("-").map(Number);
    return `${d} ${month(m - 1, short)}${y === 2027 ? "" : ` ${y}`}`;
  };
  var shortDate = (s2) => date(s2, true);
  var count = (n, en, ar2) => {
    if (env.lang === "en") return `${n} ${n === 1 ? en[0] : en[1]}`;
    const r = n % 100;
    const [one, two, few, many2, other = many2] = ar2;
    return n === 1 ? one : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few : r >= 11 ? many2 : other}`;
  };
  var group = (n) => Math.round(n).toLocaleString("en-US");
  var money = (n) => env.lang === "ar" ? `${group(n)} ريال` : `SAR ${group(n)}`;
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
  var field = (labelText, input, o = {}) => `<label style="display:block"><span class="t-note b" style="display:block;margin-bottom:6px">${labelText}</span><span class="field${o.error ? " bad" : ""}">${input}${o.end ?? ""}</span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon("WarningCircleFill", { size: 16 })}${o.error}</span>` : ""}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ""}</label>`;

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
  var listPanel = ({ title, note = "", groups }) => {
    const all = groups.reduce((a, [, items]) => a + items.length, 0);
    return panel({ title, body: `${note ? `<p class="t-note mute" style="margin-bottom:12px">${note}</p>` : ""}${all > 20 ? `<label class="field" style="margin-bottom:8px">${icon("MagnifyingGlass")}<input data-find placeholder="${L("Find a name", "البحث عن اسم")}" aria-label="${L("Find a name", "البحث عن اسم")}"></label>` : ""}${groups.map(([h, items, bare2]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare2 ? ` <span class="mute num">${items.length}</span>` : ""}</h3>` : ""}<ul class="rows">${items.map(item).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("")}` });
  };

  // docs/ui/kit/forms.mjs
  var EN = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var cap = (s2) => s2[0].toUpperCase() + s2.slice(1);
  var word = (n) => EN[n] ?? String(n);
  var ar = (n, one, two, few, many2) => n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many2}`;
  var DAYS = ["", "يوم", "يومين", "ثلاثة أيام", "أربعة أيام", "خمسة أيام", "ستة أيام", "سبعة أيام", "ثمانية أيام", "تسعة أيام", "عشرة أيام"];
  var byDays = (n) => n <= 10 ? `ب${DAYS[n]}` : `بـ${n} يومًا`;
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
      over: { kind: "trouble", when: "The final cost at the cost so far is over the budget", ex: { cost: 3908654, by: 308654 }, say: ({ cost: c }) => cost(c), under: ({ by: by2 }) => [`Final cost at the cost so far. SAR ${by2.toLocaleString("en-US")} over the budget`, `التكلفة النهائية بمعدل الإنفاق الحالي. تتجاوز الميزانية بمبلغ ${by2.toLocaleString("en-US")} ريال`] },
      inside: { kind: "good", when: "The final cost is inside the budget; also nothing to do", ex: { cost: 354e4, by: 6e4 }, say: ({ cost: c }) => cost(c), under: ({ by: by2 }) => [`Final cost at the cost so far. SAR ${by2.toLocaleString("en-US")} inside the budget`, `التكلفة النهائية بمعدل الإنفاق الحالي. دون الميزانية بمبلغ ${by2.toLocaleString("en-US")} ريال`] },
      unspent: { kind: "new", when: "A budget and no costs", ex: { cost: 36e5 }, say: ({ cost: c }) => cost(c), under: () => ["The budget. Nothing is spent yet", "الميزانية. لم يُصرف منها شيء بعد"] },
      none: { kind: "little", when: "No budget", ex: {}, say: () => [["No budget yet"], ["لا ميزانية بعد"]] }
    } },
    decisions: { name: "Decisions and lessons", forms: {
      past: { kind: "trouble", when: "A decision is past its date", ex: { n: 3 }, say: ({ n }) => [[`A decision is ${s(n, "day", "days")}`, "past its date"], ["قرار تجاوز موعده", byDays(n)]] },
      due: { kind: "trouble", when: "Decisions due within two weeks; the date is the last of them", ex: { n: 2, by: "2027-03-24" }, say: ({ n, by: by2 }) => [[`${cap(word(n))} ${n === 1 ? "decision" : "decisions"} due`, `by ${date(by2)}`], [n === 1 ? "قرار مطلوب" : n === 2 ? "قراران مطلوبان" : `${ar(n, "", "", "قرارات", "قرارًا")} مطلوبة`, `حتى ${date(by2)}`]] },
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
  var by = (initials, name, side2, note) => `<span class="who">${face(initials, side2, "small")}<span class="t-note"><span class="b">${env.rtl ? `<bdi lang="en" class="line">${name}</bdi>` : typed(name)}</span>${note ? `<span class="mute" style="display:block">${keep(note)}</span>` : ""}</span></span>`;

  // docs/ui/kit/paper/gate.mjs
  var gate = (words2, to, ready, why) => `<div class="acts gate">${ready ? go(words2, to) : `<button class="btn" aria-disabled="true" aria-describedby="why0">${words2}</button><span class="t-note mute" id="why0">${why}</span>`}</div>`;
  var finger = () => matchMedia("(pointer: coarse)").matches || innerWidth < 600;
  var drop = (s2, kinds, name) => s2.file ? `<div class="picked0"><span>${icon("CheckBold", { size: 16 })}</span><bdi lang="en" class="grow m5">${s2.file}</bdi><button class="act sm" data-do="unfile">${L("Change it", "تغييره")}</button></div>` : `<button class="drop" data-do="pickfile:${name}" data-key="pickfile">${icon("PlusBold", { size: 20 })}<span class="m5">${finger() ? L("Choose the file or take its picture", "اختيار الملف أو تصويره") : L("Choose the file, or drop it here", "اختيار الملف أو إفلاته هنا")}</span><span class="t-note mute">${kinds}</span></button>`;

  // docs/ui/kit/paper/covers.mjs
  var A4 = 1.414;
  var page = (w, { src, body: body2, crop = 1, tone = "", shade = false, peek } = {}) => {
    const [x, y, ww, hh] = peek ?? [0, 0, 420, 420 * A4 * crop];
    const k = w / ww;
    const move = `transform:translate(${(-x * k).toFixed(2)}px,${(-y * k).toFixed(2)}px) scale(${k.toFixed(4)})`;
    return `<span class="cov ${tone}${peek ? " peek" : ""}" aria-hidden="true" style="--w:${w.toFixed(2)}px;--h:${(hh * k).toFixed(2)}px">${src ? `<img src="files/${src}" alt="" loading="lazy"${peek ? ` style="position:absolute;top:0;left:0;width:420px;max-width:none;transform-origin:0 0;${move}"` : ""}>` : `<span class="mini" lang="en" dir="ltr" style="${move}">${body2}</span>`}${shade ? '<i class="fadeout"></i>' : ""}</span>`;
  };
  var missing = (w, name) => `<span class="cov none" aria-hidden="true" style="--w:${w}px;--h:${Math.round(w * A4)}px"><span class="t-note b">${name}</span></span>`;

  // docs/ui/kit/paper/sheet.mjs
  var more = (id) => `<button class="sq" data-menu="${id}" aria-haspopup="menu" aria-expanded="false" aria-label="${L("More", "المزيد")}">${icon("DotsThreeBold", { size: 22 })}</button>`;
  var moreMenu = (id, items) => `<div class="menu" id="${id}" role="menu" hidden>${items.map((x) => x ? `<button role="menuitem"${attrs({ "data-do": x[1] })}>${x[2] ? icon(x[2]) : ""}${x[0]}</button>` : "<hr>").join("")}</div>`;

  // docs/ui/pages/paper/content/knowledge.mjs
  var LESSONS = [
    { id: "hosting", kind: "cost", amount: 64e3, title: "Hosting approval took seven weeks, not ten working days.", why: "Qamar’s review starts only once the hosting form reaches its IT security office.", next: "Send the hosting form to Qamar’s IT security office in the first week, and log the approval as a dependency with its date.", how: "Four weeks of the test environment and the team on standby.", fits: () => L("Fits an open risk, and an approval with no owner needed by 15 March", "يناسب خطرًا مفتوحًا وموافقة بلا مسؤول مطلوبة بحلول 15 مارس") },
    { id: "groups", kind: "saved", amount: 18e3, title: "Training clinic staff in groups of eight worked.", why: "Small groups needed fewer repeat sessions.", next: "Plan training in groups of eight.", how: "Six trainer days not needed.", fits: () => L("Fits the training materials you owe", "يناسب مواد التدريب المطلوبة منك") },
    { id: "scripts", kind: null, title: "Arabic test scripts came late.", why: "Writing the Arabic test scripts after the English ones left two weeks of testing for Arabic.", next: "Write both together.", fits: () => L("Fits the risk that integration slips", "يناسب خطر تأخر التكامل") }
  ];
  var G = { title: "Getting a hosting environment approved at Qamar Health Cluster", first: "Send the hosting form to Qamar’s IT security office in the first week of the project, not to the project sponsor.", needs: ["The hosting form, signed by our project manager", "The network diagram of the environment", "The name of the person who will hold the administrator account"], after: ["Log the approval as a dependency with the date clause 4.1 gives", "Ask the IT lead for the review date in writing"] };
  var GUIDE = { title: G.title, body: `<h3>${G.title}</h3><p>${G.first}</p><h4>What the office needs</h4>${G.needs.map((n) => `<p>${n}</p>`).join("")}<h4>After sending</h4>${G.after.map((n) => `<p>${n}</p>`).join("")}`, text: `<h3 class="t-name">${G.title}</h3><p class="t-body">${G.first}</p><h4 class="t-body b">What the office needs</h4><ul class="bul">${G.needs.map((n) => `<li>${n}</li>`).join("")}</ul><h4 class="t-body b">After sending</h4><ul class="bul">${G.after.map((n) => `<li>${n}</li>`).join("")}</ul>` };
  var TAGS = ["hosting", "approvals", "testing", "arabic", "training", "results", "handover"];
  var TERMS = [["Acceptance certificate", "شهادة القبول", "The form the client signs to accept a delivery, which starts the final payment."], ["Go-live", "التشغيل", "The day the app is released to patients, after the client accepts the delivery."]];
  var QUESTION = ["Can patients see results before the doctor reviews them?", "No. Results are released after the doctor reviews them."];
  var HUNDREDS = { guides: 12, terms: 96, people: 34, answers: 28, files: 30, lessons: 42 };

  // docs/ui/pages/paper/content/owner.mjs
  var WHO = { layla: ["LH", "Layla Haddad", "you", () => L("You, project manager", "أنت، مديرة المشروع")], hana: ["HA", "Hana Aziz", "us", () => L("Co-manager", "مديرة مشاركة")], yousef: ["YK", "Yousef Karim", "us", () => L("Technical lead", "القائد التقني")], omar: ["OS", "Omar Saleh", "us", () => L("Sponsor", "الراعي")] };
  var ownerAsk = () => L("Give the approval an owner", "تعيين مسؤول عن الموافقة");
  var ownedWords = (id) => L(`${WHO[id][1]} owns the approval`, `المسؤول عن الموافقة: ${typed(WHO[id][1])}`);
  var lessonActs = (s2, id, o = {}) => {
    const { owned, said, risk } = o;
    const words2 = { yes: L("Marked as useful", "سُجّل أنه مفيد"), no: L("Not for this project", "لا يناسب هذا المشروع"), risk: L("Added to Risks as a draft", "أُضيف إلى المخاطر مسودةً") };
    const first = o.first ? owned ? `<span class="acts tight">${done(ownedWords(owned), "unown")}</span>` : go(ownerAsk(), "owner", { wide: phone() }) : "";
    const rest = said ? `<span class="acts tight">${done(words2[said], `undo:${id}`)}</span>` : `<span class="acts pairs">${act(L("Useful", "مفيد"), `say:${id}=yes`, { sm: true })}${risk ? act(L("Make it a risk", "تحويله إلى خطر"), `say:${id}=risk`, { sm: true }) : ""}${act(L("Not for this project", "لا يناسب هذا المشروع"), `say:${id}=no`, { sm: true })}</span>`;
    return first + rest;
  };
  var ownerPanel = (s2) => () => {
    const first = s2.who && WHO[s2.who][1].split(" ")[0];
    return panel({
      title: ownerAsk(),
      body: `<p class="t-body b">${L("The client’s written approval of the hosting company.", '<bdi lang="en" class="line">The client’s written approval of the hosting company.</bdi>')}</p><p class="t-note mute" style="margin:4px 0 20px">${L("Needed by 15 March. Last time it took seven weeks.", "مطلوبة بحلول 15 مارس. استغرقت آخر مرة 7 أسابيع.")}</p><h3 class="t-note b" style="margin-bottom:8px">${L("Who follows it until it is given?", "من يتابعها حتى تصدر؟")}</h3><div class="eachrow">${choices("who", Object.entries(WHO).map(([id, [i, n, side2, note]]) => [id, by(i, n, side2, note())]), s2.who, { label: L("Owner", "المسؤول") })}</div><p class="t-note mute" style="margin-top:14px">${L("It joins their list on Today. The first thing on it is to send the hosting form to Qamar’s IT security office.", "تُضاف إلى قائمة من يتولاها في صفحة اليوم، وأول ما فيها إرسال نموذج الاستضافة إلى مكتب أمن المعلومات لدى العميل.")}</p>`,
      foot: gate(s2.who ? L(`Give it to ${first}`, `إسنادها إلى ${typed(first)}`) : L("Give it an owner", "إسنادها"), "give", !!s2.who, L("Choose who follows it", "يلزم اختيار من يتابعها"))
    });
  };

  // docs/ui/pages/paper/src/knowledge.mjs
  var eng = (w) => env.rtl ? `<bdi lang="en" class="line">${keep(w)}</bdi>` : keep(w);
  var sm = (w, to) => act(w, to, { sm: true });
  var there = () => `lesson.html${location.hash.replace(/state=\w+,?/, "")}`;
  var worth = (l) => l.kind === "cost" ? L("cost last time", "كلفة آخر مرة") : L("saved last time", "توفير آخر مرة");
  var amount = (l) => `<div class="amt0">${l.amount ? `<p><span class="t-title num">${money(l.amount)}</span></p><i class="amtbar" style="width:${Math.round(l.amount / 64e3 * 100)}%"></i><p class="t-note mute">${worth(l)}</p>` : `<p class="t-note mute">${L("No amount kept", "بلا مبلغ مسجَّل")}</p>`}</div>`;
  var lesson = (s2, l, i) => `<li class="les">${amount(l)}<div class="say0"><a href="${there()}" class="t-name">${eng(l.title)}</a><p class="t-body mute" style="margin-top:4px">${eng(l.why)}</p><p class="t-body" style="margin-top:8px"><b class="b">${L("This time", "هذه المرة")}</b>${env.rtl ? "" : ": "}${eng(i ? l.next : "Send the hosting form to Qamar’s IT security office this week.")}</p><p class="t-note mute" style="margin-top:4px">${l.fits()}</p><div class="acts">${lessonActs(s2, l.id, { first: !i, owned: i ? null : s2.owned, said: s2.said[l.id], risk: !l.kind })}</div></div></li>`;
  var COVER = 64;
  var guide = () => `<button class="guide0" data-do="guide" data-key="guide"><span class="stand">${page(COVER, { body: GUIDE.body })}</span><span class="grow"><span class="nm">${eng(GUIDE.title)}</span><span class="t-note" style="display:block;margin-top:4px"><b class="b">${L("Due for a check", "حان وقت مراجعته")}</b> <span class="mute">${L("since 1 March", "منذ 1 مارس")}</span></span></span></button>`;
  var contact = () => `<div>${by("KM", "Khalid Mansour", "client", L("IT lead, Qamar Health Cluster", "رئيس تقنية المعلومات لدى العميل"))}<p class="t-body" style="margin-top:8px">${eng("Hosting and network access requests.")}</p><div class="acts">${sm(L("Write to Khalid", "مراسلة"), "none")}${sm(L("Copy the address", "نسخ العنوان"), "none")}</div></div>`;
  var terms = () => `<dl class="terms">${TERMS.map(([e, a, d]) => `<dt><span class="nm" lang="${L("en", "ar")}">${L(e, a)}</span> <span class="mute" lang="${L("ar", "en")}" dir="${L("rtl", "ltr")}">${L(a, e)}</span></dt><dd class="t-note">${eng(d)}</dd>`).join("")}</dl>`;
  var question = () => `<div><p class="nm">${eng(QUESTION[0])}</p><p class="t-body" style="margin-top:4px">${eng(QUESTION[1])}</p></div>`;
  var template = () => `<a href="#" class="guide0"><span class="stand">${page(COVER, { body: '<h3>Handover certificate</h3><p>Project</p><p>Delivery</p><p class="sg2"><span>For the client</span><span>For us</span></p>' })}</span><span class="grow"><span class="nm">${typed("Handover certificate")}</span><span class="t-note mute" style="display:block">${L("Word file, filled by hand and signed by both sides at go-live", "ملف Word، يُملأ باليد ويوقّعه الطرفان عند التشغيل")}</span></span></a>`;
  var row = (l) => `<li><a class="row" href="${there()}"><span class="grow"><span class="nm">${eng(l.title)}</span><span class="t-note mute" style="display:block">${eng(l.why)}</span></span>${l.amount ? `<span class="t-note num nb">${L(`${money(l.amount)} ${worth(l)}`, `${worth(l)}: ${money(l.amount)}`)}</span>` : ""}${caret()}</a></li>`;
  var cell = (h, b, n = 3, end = "") => `<section class="kept"><h${n} class="t-note mute">${h}${end}</h${n}>${b}</section>`;
  var above = () => `<p class="t-body">${L("The 3 that fit this project are above.", "الدروس الـ3 المناسبة لهذا المشروع في الأعلى.")}</p><div class="acts">${sm(L("See them as a list", "عرضها قائمة"), "kind:lessons")}</div>`;
  var KINDS = (s2) => {
    const n = s2.at === "many" ? HUNDREDS : { lessons: 3, guides: 1, terms: 2, people: 1, answers: 1, files: 1 };
    return [["all", L("Everything", "الكل")], ["lessons", L("Lessons", "الدروس"), n.lessons], ["guides", L("Guides", "الأدلة"), n.guides], ["terms", L("Terms", "المصطلحات"), n.terms], ["people", L("Contacts", "جهات الاتصال"), n.people], ["answers", L("Client questions", "أسئلة العملاء"), n.answers], ["files", L("Template files", "ملفات القوالب"), n.files]];
  };
  var stand = { lessons: ["Lesson", (n) => `<span class="nm"><bdi>Lesson ${n}</bdi></span>`], guides: ["Guide", (n) => `<span class="guide0"><span class="stand">${page(28, { body: `<h3>Guide ${n}</h3>` })}</span><span class="nm grow"><bdi>Guide ${n}</bdi></span></span>`], terms: ["Term", (n) => `<span class="nm"><bdi>Term ${n}</bdi></span>`], people: ["Contact", (n) => `<span class="nm"><bdi>Contact ${n}</bdi></span>`], answers: ["Question", (n) => `<span class="nm"><bdi>Question ${n}</bdi></span>`], files: ["Template", (n) => `<span class="guide0"><span class="stand">${page(28, { body: `<h3>Template ${n}</h3>` })}</span><span class="nm grow"><bdi>Template ${n}</bdi></span></span>`] };
  var newest = (id, total, n) => `<ul class="rows few">${Array.from({ length: Math.min(n, total) }, (_, i) => `<li><a class="row" href="#"><span class="grow" lang="en">${stand[id][1](total - i)}</span></a></li>`).join("")}</ul>`;
  var many = (s2) => {
    const ks = KINDS(s2).slice(1);
    if (s2.kind !== "all") {
      const [id, w, n] = ks.find((k) => k[0] === s2.kind);
      return `<h3 class="t-name" style="margin-top:28px">${w} <span class="mute num" style="font-weight:400">${n}</span></h3>${newest(id, n, 20)}${n > 20 ? `<div class="acts">${sm(L(`Show ${n - 20} more`, `عرض ${n - 20} أخرى`), "none")}</div>` : ""}`;
    }
    return `<div class="keeps">${ks.map(([id, w, n]) => `<section class="kept"><h3 class="t-name">${w} <span class="mute num" style="font-weight:400">${n}</span><span class="end">${sm(L(`All ${n}`, `عرض الكل، ${n}`), `kind:${id}`)}</span></h3>${newest(id, n, 3)}</section>`).join("")}</div>`;
  };
  var kept = (s2) => {
    if (s2.at === "many") return many(s2);
    const g = cell(L("Guide", "دليل"), guide());
    const f = cell(L("Template file", "ملف قالب"), template());
    const c = cell(L("Contact", "جهة اتصال"), contact());
    const q = cell(L("A client asked", "سؤال من عميل"), question());
    const t = cell(L("Terms", "مصطلحات"), terms());
    if (s2.kind === "lessons") return `<ul class="rows" style="margin-top:16px">${LESSONS.map(row).join("")}</ul>`;
    if (s2.kind !== "all") return `<div class="keeps"><div>${{ guides: g, terms: t, people: c, answers: q, files: f }[s2.kind]}</div></div>`;
    return `<div class="keeps"><div>${g}${f}</div><div>${c}${q}</div><div>${t}${cell(L("Lessons", "الدروس"), above())}</div></div>`;
  };
  var finder = (s2) => `<div class="toolrow"><form class="field" data-form="look" role="search" style="flex:1;max-width:520px;background:var(--raised)">${icon("MagnifyingGlass", { size: 18 })}<input name="q" value="${s2.q}" placeholder="${env.scale >= 1.5 ? L("Search", "بحث") : L("A word, a client or a question", "كلمة أو عميل أو سؤال")}" aria-label="${L("Find in Knowledge", "البحث في المعرفة")}">${s2.q ? `<button type="button" class="sq" style="width:44px;height:44px;margin-inline-end:-12px" data-do="clear" aria-label="${L("Clear", "مسح")}">${icon("XBold", { size: 14 })}</button>` : ""}</form>${s2.at === "many" ? sm(L("Filter", "تصفية"), "filter") : ""}${phone() ? "" : `<span style="margin-inline-start:auto">${act(L("Add to the Library", "إضافة إلى المكتبة"), "add")}</span>`}</div>
  <div class="topics"><span class="t-note mute" id="tags0">${L("Tags", "الوسوم")}</span><div class="seg" role="group" aria-labelledby="tags0">${TAGS.map((t) => `<button data-do="topic:${t}" data-key="topic:${t}" aria-pressed="${s2.q === t}" lang="en"><span>${t}</span></button>`).join("")}</div></div>`;
  var filterPanel = (s2) => () => {
    const n = (w, k) => `${w} <span class="num mute" style="margin-inline-start:4px">${k}</span>`;
    return panel({ title: L("Filter", "تصفية"), body: `<p class="t-note b" style="margin-bottom:8px">${L("How the work ran", "طريقة العمل")}</p>${choices("ran", [["any", n(L("Any way", "أي طريقة"), 42)], ["stages", n(L("In stages", "على مراحل"), 28)], ["sprints", n(L("In sprints", "بالدورات"), 14)]], s2.ran ?? "any", { label: L("How the work ran", "طريقة العمل") })}<p class="t-note b" style="margin:24px 0 8px">${L("Written while", "كُتب أثناء")}</p>${choices("stage", [["any", n(L("Any stage", "أي مرحلة"), 42)], ["delivering", n(L("Delivering", "التنفيذ"), 30)], ["closing", n(L("Closing", "الإغلاق"), 12)]], s2.stage ?? "any", { label: L("Stage", "المرحلة") })}`, foot: `<div class="acts">${second(L("Show the lessons", "عرض الدروس"), "shut")}</div>` });
  };
  var KIND = () => ({ guide: [L("Guide", "دليل"), L("How we do something", "كيف ننجز أمرًا ما")], term: [L("Term", "مصطلح"), L("A word, in both languages", "كلمة باللغتين")], contact: [L("Contact", "جهة اتصال"), L("Who to ask, and about what", "من يُسأل، وعن ماذا")], question: [L("Client question", "سؤال عميل"), L("With our usual answer", "مع جوابنا المعتاد")], file: [L("Template file", "ملف قالب"), L("Filled by hand, outside Almodeer", "يُملأ باليد خارج «المدير»")] });
  var FIELDS = () => ({ guide: [L("Title", "العنوان"), L("How we do it", "كيف نفعل ذلك")], term: [L("In English", "بالإنجليزية"), L("In Arabic", "بالعربية"), L("What it means here", "معناه هنا")], contact: [L("Name", "الاسم"), L("Organisation", "الجهة"), L("Email", "البريد الإلكتروني"), L("Ask them about", "ما يمكن السؤال عنه")], question: [L("Question", "السؤال"), L("Our usual answer", "جوابنا المعتاد")], file: [L("Title", "العنوان")] });
  var addPanel = (s2) => () => {
    const k = s2.add;
    const long = [L("How we do it", "كيف نفعل ذلك"), L("What it means here", "معناه هنا"), L("Ask them about", "ما يمكن السؤال عنه"), L("Our usual answer", "جوابنا المعتاد")];
    const all = KIND();
    return panel({
      title: L("Add to the Library", "إضافة إلى المكتبة"),
      body: k ? `<div class="picked1"><span><b class="b">${all[k][0]}</b><span class="t-note mute" style="display:block">${all[k][1]}</span></span>${sm(L("Change it", "تغييره"), "kindof:")}</div><div style="display:flex;flex-direction:column;gap:16px;margin-top:20px">${k === "file" ? drop(s2, L("Word, Excel or PDF", "ملف Word أو Excel أو PDF"), "Site visit form.docx") : ""}${FIELDS()[k].map((f) => field(f, long.includes(f) ? '<textarea rows="3" data-need></textarea>' : "<input data-need>", f === L("Ask them about", "ما يمكن السؤال عنه") ? { help: L("What they can help with, not what you think of them.", "ما يمكنه المساعدة فيه، لا الرأي فيه.") } : {})).join("")}</div>` : `<div class="eachrow">${choices("kindof", Object.entries(all).map(([id, [w, what]]) => [id, `${w}<small>${what}</small>`]), void 0, { label: L("What it is", "النوع") })}</div>`,
      foot: `<div data-gate>${gate(L("Add it", "إضافته"), "shut", false, k ? L("Fill it in first", "يلزم ملء الحقول أولًا") : L("Choose what it is first", "يلزم اختيار النوع أولًا"))}</div><p class="t-note mute" style="margin-top:8px">${L("Everyone at Sarab Systems can read it. You keep it up to date.", "يقرؤه كل من في الشركة، وتحديثه من مهامك.")}</p>`
    });
  };
  var filled = () => {
    const box = document.querySelector(".panel [data-gate]");
    const need = [...document.querySelectorAll(".panel [data-need]")];
    if (!box || !need.length) return;
    const ready = need.every((x) => x.value.trim());
    const old = box.dataset.ready === "yes";
    if (ready === old) return;
    box.dataset.ready = ready ? "yes" : "";
    box.innerHTML = gate(L("Add it", "إضافته"), "shut", ready, L("Fill it in first", "يلزم ملء الحقول أولًا"));
  };
  var guidePanel = (mine) => () => panel({ title: L("Guide", "دليل"), body: `<div lang="en" dir="ltr" class="gtext">${GUIDE.text}</div><div style="margin-top:28px;padding-top:18px;border-top:1px solid var(--hair)">${mine ? `<div class="acts" style="margin-top:0">${act(L("Hand it on", "تسليمه إلى غيرك"), "shut", { sm: true })}${act(L("Retire it", "سحبه من المكتبة"), "shut", { sm: true })}</div>` : by("HA", "Hana Aziz", "us", L("Keeps it. Due for a check since 1 March", "تتولى تحديثه. حان وقت مراجعته منذ 1 مارس"))}</div>`, foot: mine ? `<p><b class="b">${L("Is it still right?", "ألا يزال صحيحًا؟")}</b><span class="t-note mute" style="display:block">${L("You keep it, and it was due for a check on 1 March.", "تتولى تحديثه، وحان وقت مراجعته في 1 مارس.")}</span></p><div class="acts">${go(L("Still right", "لا يزال صحيحًا"), "shut")}${act(L("Change it", "تعديله"), "shut")}</div>` : `<div class="acts">${second(L("Ask Hana to check it", "طلب مراجعته"), "shut")}${act(L("Copy the text", "نسخ النص"), "shut", { sm: true })}</div>` });
  var top = (s2, end = "") => (phone() ? pageName(L("Knowledge", "المعرفة")) : `<header class="mast"><span class="t-body b">${L("Knowledge", "المعرفة")}</span><span class="end">${more("doc")}</span></header>`) + end;
  var found = (s2) => `<section class="wrap band only"><div class="in">${top(s2)}<div style="margin-top:${phone() ? 10 : 24}px">${finder(s2)}</div><h1 class="t-title" tabindex="-1" style="margin:32px 0 20px">${L("3 things about hosting", '3 عناصر عن <bdi lang="en">hosting</bdi>')}</h1>
  <div class="keeps found0"><div>${cell(L("Lesson", "درس"), `<a href="${there()}" class="lesq"><span class="t-name">${eng(LESSONS[0].title)}</span><span class="t-body" style="display:block;margin-top:4px">${eng(LESSONS[0].next)}</span><span class="t-note mute" style="display:block;margin-top:6px">${L(`${money(64e3)} cost last time`, `كلفة آخر مرة: ${money(64e3)}`)}</span></a>`, 2)}</div><div>${cell(L("Guide", "دليل"), guide(), 2)}</div><div>${cell(L("Contact", "جهة اتصال"), contact(), 2)}</div></div></div></section>`;
  var from = () => L(`From ${typed("Qamar lab results app")}, with the same client.`, `من مشروع سابق مع العميل نفسه.<br>${typed("Qamar lab results app")}`);
  var empty = () => `<ul class="shelf none0">${[[L("Guide", "دليل"), L("How we do something", "كيف ننجز أمرًا ما")], [L("Term", "مصطلح"), L("A word, in both languages", "كلمة باللغتين")], [L("Template file", "ملف قالب"), L("Filled by hand", "يُملأ باليد")]].map(([w, what]) => `<li>${missing(phone() ? 92 : 140, w)}<p class="t-note mute">${what}</p></li>`).join("")}</ul>`;
  var body = (s2) => {
    const small = phone();
    const none = s2.at === "new";
    return `<section class="wrap"><div class="in">${top(s2)}<div${small ? ' style="margin-top:6px"' : ""}>${lead(none ? say("knowledge", "none") : say("knowledge", "fit", { n: 3 }))}<p class="t-body mute" style="margin-top:8px;max-width:640px;text-wrap:balance">${none ? L("A lesson is confirmed in a project, on the day something goes wrong or at its end. It then waits here for the next project with the same client or the same risk.", "يُؤكَّد الدرس في مشروعه، يوم وقوع المشكلة أو عند انتهائه، ثم ينتظر هنا المشروع التالي مع العميل نفسه أو الخطر نفسه.") : from()}</p></div>
    ${none ? `<div class="acts" style="margin-top:24px">${go(L("Write the first lesson", "كتابة أول درس"), "none", { wide: small })}</div>` : `<ol class="lessons">${LESSONS.map((l, i) => lesson(s2, l, i)).join("")}</ol>`}</div></section>
  <section class="wrap band${none ? " tofoot" : ""}" style="margin-top:${small ? 36 : 48}px"><div class="in"><h2 class="t-title" style="margin-bottom:${none ? 4 : 16}px">${L("The Library", "المكتبة")}</h2>${none ? `<p class="t-body" style="max-width:620px">${L("Nothing in it yet. What is kept here once serves every project.", "لا شيء فيها بعد. ما يُحفظ هنا مرة واحدة يخدم كل المشاريع.")}</p>${empty()}<div class="acts" style="margin-top:20px">${act(L("Add to the Library", "إضافة إلى المكتبة"), "add")}</div>` : `${finder(s2)}<div class="seg kinds" role="group" aria-label="${L("What is kept", "المحفوظ")}">${KINDS(s2).map(([id, w, n]) => `<button aria-pressed="${s2.kind === id}" data-do="kind:${id}" data-key="kind:${id}"><span>${w}${n ? ` <span class="mute num" style="font-weight:400">${n}</span>` : ""}</span></button>`).join("")}</div>${kept(s2)}${small ? `<div class="acts" style="margin-top:28px">${act(L("Add to the Library", "إضافة إلى المكتبة"), "add")}</div>` : ""}`}</div></section>`;
  };
  var knowledge_default = {
    title: ["Knowledge", "المعرفة"],
    bare: true,
    state: (o) => {
      const kindof = /^add(\w+)$/.exec(o.state ?? "")?.[1];
      return { at: kindof ? "add" : o.state ?? "", add: kindof, q: o.state === "hosting" ? "hosting" : "", said: {}, owned: null, kind: "all", who: null };
    },
    opens: (s2) => ({ guide: guidePanel(false), keeper: guidePanel(true), add: addPanel(s2), owner: ownerPanel(s2) })[s2.at] ?? null,
    after: () => {
      document.title = L("Knowledge · Sarab Systems", "المعرفة · Sarab Systems");
      document.oninput = filled;
    },
    render: (s2) => frame({ place: "knowledge", space: "", count: 4 }, (s2.q ? found(s2) : body(s2)) + moreMenu("doc", [[L("Lessons by project and stage", "الدروس حسب المشروع والمرحلة"), "kind:lessons", "ListBullets"], [L("Templates that are filled here", "القوالب التي تُملأ في التطبيق"), "none", "SquaresFour"]])),
    on: {
      say: (v, a) => {
        const [id, w] = v.split("=");
        a.state.said[id] = w;
        a.render();
        a.land(`undo:${id}`);
      },
      undo: (id, a) => {
        delete a.state.said[id];
        a.render();
      },
      unown: (_, a) => {
        a.state.owned = null;
        a.state.who = null;
        a.render();
        a.land("owner");
      },
      topic: (t, a) => {
        a.state.q = a.state.q === t ? "" : t;
        a.render();
      },
      look: (_, a) => {
        a.state.q = "hosting";
        a.render();
      },
      clear: (_, a) => {
        a.state.q = "";
        a.render();
      },
      kind: (k, a) => {
        a.state.kind = k;
        a.render();
        a.land(`kind:${k}`);
      },
      owner: (_, a, el) => a.open(ownerPanel(a.state), el),
      who: (v, a) => {
        a.state.who = v;
        a.open(ownerPanel(a.state));
      },
      give: (_, a) => {
        a.close();
        a.state.owned = a.state.who;
        a.render();
        a.land("unown");
      },
      guide: (_, a, el) => a.open(guidePanel(false), el),
      add: (_, a, el) => {
        a.state.add = void 0;
        a.open(addPanel(a.state), el);
      },
      kindof: (k, a) => {
        a.state.add = k || void 0;
        a.open(addPanel(a.state));
        document.querySelector(".panel [data-need],.panel .choice")?.focus();
      },
      pickfile: (n, a) => {
        a.state.file = n;
        a.open(addPanel(a.state));
      },
      unfile: (_, a) => {
        a.state.file = null;
        a.open(addPanel(a.state));
      },
      filter: (_, a, el) => a.open(filterPanel(a.state), el),
      ran: (v, a) => {
        a.state.ran = v;
        a.open(filterPanel(a.state));
      },
      stage: (v, a) => {
        a.state.stage = v;
        a.open(filterPanel(a.state));
      },
      shut: (_, a) => a.close()
    }
  };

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
      n.data.split(" · ").forEach((part, i) => {
        if (i) {
          const s2 = document.createElement("span");
          s2.className = "sep";
          s2.textContent = " · ";
          f.append(s2);
        }
        if (part) f.append(part);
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
          const by2 = Math.max(share, (narrow() ? 0.8 : 1) / env.scale);
          const size = parseFloat(c.fontSize) * by2;
          const line2 = parseFloat(c.lineHeight) * by2;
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

  // docs/ui/kit/app.mjs
  var options = () => {
    const o = {};
    for (const part of decodeURIComponent(location.hash.slice(1)).split(",").filter(Boolean)) {
      const [k, v = true] = part.split("=");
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
    const open = (make, from2) => {
      closeMenus();
      opener = from2?.dataset?.key ?? (from2?.hasAttribute?.("data-deputy") ? "deputy" : opener);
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
  run(knowledge_default);
})();
