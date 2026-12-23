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
  var day = (iso) => Math.round(Date.parse(`${iso}T00:00Z`) / DAY);
  var between = (a, b) => day(b) - day(a);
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
  var days = (n) => count(n, ["day", "days"], ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"]);
  var daysOf = (n) => count(n, ["day", "days"], ["يومًا واحدًا", "يومين", "أيام", "يومًا", "يوم"]);
  var group = (n) => Math.round(n).toLocaleString("en-US");
  var money = (n) => env.lang === "ar" ? `${group(n)} ريال` : `SAR ${group(n)}`;
  var clause = (n) => L(`Clause ${n}`, `البند ${n}`);
  var annex = (n) => L(`Annex B, ${n}`, `الملحق B، البند ${n}`);
  var list = (a) => a.length < 2 ? a.join("") : L(`${a.slice(0, -1).join(", ")} and ${a.at(-1)}`, `${a.slice(0, -1).join("، ")} و${a.at(-1)}`);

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
    const [where, text2, note] = CLAUSES[key];
    const own2 = typeof where === "function";
    const place2 = own2 ? where() : typed(where);
    const end = key === "lesson" ? `<div class="acts" style="margin-top:6px">${[["Useful", "مفيد"], ["Make it a risk", "تحويله إلى خطر"], ["Not for this project", "لا يناسب هذا المشروع"]].map(([e, a]) => act(L(e, a), "none", { sm: true })).join("")}</div>` : own2 ? act(L("Open the dependency", "فتح الاعتمادية"), "#", { sm: true }) : act(L("Open the document", "فتح المستند"), "#", { sm: true });
    return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key).replace(/<[^>]+>/g, "")}"><p class="t-small mute">${words(key)} · ${place2}</p><p class="quote${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:8px">${text2}</p>${note ? `<p class="t-note mute" style="margin-top:8px">${note()}</p>` : ""}${end}</div>`;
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
  var rem = (n, most) => most ? `min(${n / 16}rem,${Number((n * most).toFixed(2))}px)` : `${n / 16}rem`;
  var shadow = (list3) => list3.map(([x, y, b, c, s = 0]) => `${x}px ${y}px ${b}px ${s}px ${c}`).join(",");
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

  // kit/draw/frame.mjs
  var path = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.cap ? ` stroke-linecap="${o.cap}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.join ? ` stroke-linejoin="${o.join}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}${o.id ? ` data-id="${o.id}"` : ""}${o.tag ? ` ${o.tag}` : ""}/>`;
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
  var bar = (a, b, y, { kind = "past", tone = "var(--ink)", h = marks.bar.height } = {}) => {
    const w = Math.max(b - a, 1.5);
    if (kind === "past") return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone}" data-mark/>`;
    return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone}" stroke-width="1.5"${kind === "forecast" ? ' stroke-dasharray="4 3"' : ""} data-mark/>`;
  };
  var face = (initials, side2 = "us", size = "medium") => `<span class="face f-${side2}" style="--s:${marks.face[size]}px" aria-hidden="true">${initials}</span>`;

  // kit/parts/panel.mjs
  var panel = ({ title, mark = "", body, foot = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>`;
  var FOLD = 10;
  var item = ({ name, note, end, state, plain }, i) => `<li${i >= FOLD ? " hidden" : ""} data-name="${plain ?? name.replace(/<[^>]+>/g, "")}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ""}<span class="grow"><span class="m5" style="display:block">${name}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ""}</span>${end ? `<span class="t-note end">${end}</span>` : ""}</a></li>`;
  var listPanel = ({ title, note = "", groups }) => {
    const all = groups.reduce((a, [, items]) => a + items.length, 0);
    return panel({ title, body: `${note ? `<p class="t-note mute" style="margin-bottom:12px">${note}</p>` : ""}${all > 20 ? `<label class="field" style="margin-bottom:8px">${icon("MagnifyingGlass")}<input data-find placeholder="${L("Find a name", "البحث عن اسم")}" aria-label="${L("Find a name", "البحث عن اسم")}"></label>` : ""}${groups.map(([h, items, bare2]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare2 ? ` <span class="mute num">${items.length}</span>` : ""}</h3>` : ""}<ul class="rows">${items.map(item).join("")}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ""}</section>`).join("")}` });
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
  function frame(given, body) {
    const wadi = given.project === "wadi";
    const sample = given.project === "sample";
    const run2 = given.space === "run";
    const p = wadi || sample ? given : { count: NEEDS, ...given };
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
      const kept3 = location.hash.slice(1).split(",").filter((x) => x && !x.startsWith("state="));
      return `<a href="${file}.html#${[...kept3, state && `state=${state}`].filter(Boolean).join(",")}"${rest}>${name}</a>`;
    });
    return html.replace("@@page@@", () => body);
  }
  var words2 = (name, items, on, o = {}) => `<div class="seg${o.cls ? ` ${o.cls}` : ""}" role="group" aria-label="${o.label}">${items.filter(([, , n]) => n !== 0).map(([id, w, n, tone]) => `<button aria-pressed="${on === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}${n === void 0 ? "" : `<i class="n num${tone ? ` ${tone}` : ""}">${n}</i>`}</span></button>`).join("")}</div>`;
  var tool = (name, ic, said, o = {}) => `<button class="sq tl"${attrs({ "data-do": o.menu ? null : name, "data-menu": o.menu, "aria-haspopup": o.menu ? "menu" : null, "aria-expanded": o.menu ? "false" : null, "data-key": name, "aria-label": said, title: said, "aria-disabled": o.off ? "true" : null, "aria-pressed": o.on === void 0 ? null : String(o.on), "aria-keyshortcuts": o.keys })}>${icon(ic, { flip: o.flip })}</button>`;
  var drop = (id, w, o = {}) => `<button class="drop${o.on ? " on" : ""}" data-menu="${id}" data-key="${id}" aria-haspopup="menu" aria-expanded="false">${o.icon ? icon(o.icon) : ""}<span>${w}</span>${icon("CaretDownBold", { size: 12 })}</button>`;
  var menu = (id, items) => `<div class="menu" id="${id}" role="menu" hidden>${items.map((i) => i ? `<button role="${i.on === void 0 ? "menuitem" : "menuitemradio"}"${attrs({ "data-do": i.to ?? "none", "aria-checked": i.on === void 0 ? null : String(i.on), "aria-disabled": i.off ? "true" : null })}>${i.icon ? icon(i.icon, { flip: i.flip }) : ""}<span class="mw">${i.name}${i.note ? `<small>${i.note}</small>` : ""}</span>${i.on ? icon("CheckBold", { size: 14, cls: "end" }) : ""}</button>` : "<hr>").join("")}</div>`;
  function bench(p, { line: line2, row, body, foot = "", menus: menus2 = "", flow, cls = "" }) {
    const small = phone();
    const head = `<header class="wb-line">${line2.before ?? ""}<h1 class="${small ? "t-title" : "t-name"}" tabindex="-1">${line2.name}</h1>${line2.count ? `<span class="wb-n t-note mute">${line2.count}</span>` : ""}${line2.views && !small ? line2.views : ""}${line2.end ? `<div class="wb-end">${line2.end}</div>` : ""}</header>${line2.views && small ? line2.views : ""}`;
    return frame(p, `<div class="wb${flow ? " flow" : ""}${foot ? " footed" : ""} ${cls}">${head}${row ? `<div class="wb-row">${row}</div>` : ""}<div class="wb-tool" data-tool>${body}</div>${foot ? `<div class="wb-foot" role="region" aria-label="${L("What waits for a decision", "ما ينتظر قرارًا")}">${foot}</div>` : ""}</div>${menus2}`);
  }
  var footBar = ({ said, note = "", acts }) => `<div class="bar0"><div class="words"><p class="t-body b">${said}</p>${note ? `<p class="t-note mute">${note}</p>` : ""}</div><div class="acts">${acts}</div></div>`;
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
  var slides = () => {
    for (const el of document.querySelectorAll(".wb .slide")) {
      const on = el.querySelector("[aria-pressed=true]");
      if (on) {
        const a = on.getBoundingClientRect();
        const b = el.getBoundingClientRect();
        if (a.right > b.right - 28) el.scrollLeft += a.right - b.right + 40;
        else if (a.left < b.left + 28) el.scrollLeft -= b.left + 40 - a.left;
      }
      const see = () => {
        const at2 = Math.abs(el.scrollLeft);
        el.classList.toggle("before", at2 > 2);
        el.classList.toggle("after", el.scrollWidth - el.clientWidth - at2 > 2);
      };
      see();
      el.addEventListener("scroll", see, { passive: true });
    }
  };
  var named = (words22, project) => {
    document.title = `${words22} · ${project === "wadi" ? NAME2 : project === "sample" ? SAMPLE : NAME} · Almodeer`;
  };
  var panel2 = (o) => panel(o).replace(o.quiet ? '<h2 class="t-name"' : "\0", '<h2 class="t-note mute" style="font-weight:400"').replace(`aria-label="${o.title}"`, `aria-label="${o.title.replace(/<[^>]+>/g, "")}"`).replace("<header>", '<header role="none">').replace('class="panel"', o.fit ? 'class="panel fit"' : 'class="panel"');

  // kit/workbench/table.mjs
  function table({ label, cols, groups, room: room2, sort, chosen = [], pick: pick2, foot = "", tall, touch = env.size !== "desktop" }) {
    const k = env.scale;
    const set = pick2 ? [{ key: "pick", name: "", w: 40, pin: true, tick: true }, ...cols] : cols;
    const own2 = set.map((c) => c.w * k);
    let least = own2;
    const all = least.reduce((a, w) => a + w, 0);
    const wide2 = all > room2;
    let fit = set.length;
    if (wide2) {
      let x = 0;
      fit = Math.max(1, set.findIndex((c, i) => (x += own2[i]) > room2 - 28));
      least = own2.map((w, i) => w + (i === fit ? 28 : 0));
    }
    const spare = Math.max(0, (wide2 ? room2 - 28 : room2) - least.slice(0, fit).reduce((a, w) => a + w, 0));
    const weight = (c, i) => i < fit ? Number(c.grow) || 0 : 0;
    const weights = set.reduce((a, c, i) => a + weight(c, i), 0);
    const widths = set.map((c, i) => least[i] + (weights ? spare * weight(c, i) / weights : 0));
    const sum2 = widths.reduce((a, w) => a + w, 0);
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
    return `<table class="wt${tall ? " tall" : ""}${touch ? " touch" : ""}" aria-label="${label}" style="width:${Math.max(sum2, room2).toFixed(1)}px"><colgroup>${set.map((c) => `<col style="width:${width(c).toFixed(1)}px">`).join("")}</colgroup><thead><tr>${head}</tr></thead>${groups.map((g) => `<tbody>${g.head ? `<tr class="grp"><th scope="rowgroup" colspan="${set.length}"><div class="grph" style="width:${room2}px">${g.head}</div></th></tr>` : ""}${g.rows.map(line2).join("")}${g.tail ? `<tr class="tail"><td colspan="${set.length}"><div class="grph" style="width:${room2}px">${g.tail}</div></td></tr>` : ""}</tbody>`).join("")}</table>${foot ? `<p class="wt-foot t-small mute" style="width:${room2}px">${foot}</p>` : ""}`;
  }
  var emptyColumns = (names2) => names2.length ? L(`Nothing yet in ${list(names2)}, so ${names2.length === 1 ? "that column isn’t" : "those columns aren’t"} shown.`, `لا شيء بعد في ${list(names2)}، ولذلك لا ${names2.length === 1 ? "يظهر هذا العمود" : names2.length === 2 ? "يظهر هذان العمودان" : "تظهر هذه الأعمدة"}.`) : "";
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

  // kit/workbench/state.mjs
  var cell = (kind, words3, why = "") => `<span class="stc"><span class="stc-m${kind === "late" ? "" : " flat"}">${stone(kind, 1)}</span><span class="stc-w">${words3}${why ? `<small>${why}</small>` : ""}</span></span>`;

  // kit/workbench/schedule.mjs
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
  var faces = (list3, size) => `<span class="faces">${list3.map((k) => faceOf(k, size)).join("")}</span>`;
  var names = (list3, short) => {
    const j = env.rtl ? "، " : ", ";
    const s = short || list3.length > 1;
    return s ? `<span aria-hidden="true">${list3.map((k) => typed(firstOf(k))).join(j)}</span><span class="sr">${list3.map((k) => typed(nameOf(k))).join(j)}</span>` : list3.map((k) => typed(nameOf(k))).join(j);
  };
  var person = (list3) => list3?.length ? `<span class="who one">${faces(list3)}<span>${names(list3)}</span></span>` : `<span class="who one mute">${nobody()}<span>${L("Nobody yet", "بلا مسؤول")}</span></span>`;

  // kit/workbench/board.mjs
  var nm = (words3) => /[\u0600-\u06ff]/.test(words3) ? `<bdi lang="ar" class="${env.rtl ? "line" : ""}">${words3}</bdi>` : env.rtl ? line(words3) : typed(words3);

  // kit/workbench/register.mjs
  var ENTRIES = [
    { id: "R1", kind: "risk", name: "The production environment is late because hosting is not approved.", by: "yousef", raised: "2027-03-10", date: null, likely: 3, impact: 4, answer: "Ask for the written approval now and agree a date for it with the client.", sign: "No approval a month before the environment is due." },
    { id: "R2", kind: "risk", name: "Integration slips while test environments are unavailable.", by: "sami", raised: "2027-03-10", date: null, likely: 3, impact: 3, answer: "Build against the documented interfaces with stubs, and escalate access after a week.", sign: "Access not granted by the date the contract gives the client." },
    { id: "A1", kind: "assumption", name: "The client names its sponsor and single point of contact on time.", by: null, raised: "2027-03-10", date: "2027-01-10", past: 1, rests: "Every review and decision with the client.", asks: "layla" },
    { id: "A2", kind: "assumption", name: "Test environments of the hospital information system are available when integration starts.", by: null, raised: "2027-03-10", date: "2027-03-01", past: 1, rests: "The integration work.", asks: "sami" },
    { id: "A3", kind: "assumption", name: "The client supplies anonymised test data before testing starts.", by: null, raised: "2027-03-10", date: "2027-06-07", rests: "User acceptance testing.", asks: "lina" },
    { id: "D1", kind: "dependency", name: "The client’s written approval of the hosting company.", by: null, raised: "2027-03-10", date: "2027-03-15", waits: "Qamar Health Cluster" }
  ];
  var DRAFTED = { id: null, kind: "issue", name: "The booking flow needs a further design round with the clinicians.", by: "dana", raised: "2027-03-10", date: null, answer: "Hold the extra round with the clinicians and settle the flow.", effect: "The design of the booking flow is not settled yet." };
  var QAMAR = [
    { name: "Design, build, test and deploy the patient portal, with appointment booking, test results, prescription renewals and secure messaging", kind: "scope", ref: "2.1", words: "The Supplier shall design, build, test and deploy the Portal, including appointment booking, test results, prescription renewal requests and secure messaging with care teams.", of: "Services agreement: Qamar patient portal" },
    { name: "Integrate the portal with the hospital information system through the interfaces in Annex A", kind: "scope", ref: "2.2", words: "The Supplier shall integrate the Portal with the Client's hospital information system through the interfaces listed in Annex A.", of: "Services agreement: Qamar patient portal" },
    { name: "Train up to forty Client staff as trainers before go-live", kind: "scope", ref: "2.3", words: "The Supplier shall train up to forty (40) Client staff as trainers before Go-live.", of: "Services agreement: Qamar patient portal" },
    { name: "Anything not described in clause 2 or in Annex A", kind: "scope", ref: "2.4", words: "Anything not described in this clause or in Annex A is outside the scope of this Agreement and may be added only through clause 10.", out: 1, of: "Services agreement: Qamar patient portal" },
    { name: "Start Date", kind: "milestone", ref: "3.1", words: 'This Agreement starts on 10 January 2027 ("the Start Date") and ends twelve (12) months after Go-live, at the end of the warranty period.', on: "2027-01-10", of: "Services agreement: Qamar patient portal" },
    { name: "Production release", kind: "deliverable", ref: "4.1", words: "The Supplier shall deliver: (a) the solution design document; (b) the Portal release for user acceptance testing; (c) the production release; (d) the training materials; and (e) the operations handbook.", of: "Services agreement: Qamar patient portal" },
    { name: "Training materials", kind: "deliverable", ref: "4.1", words: "The Supplier shall deliver: (a) the solution design document; (b) the Portal release for user acceptance testing; (c) the production release; (d) the training materials; and (e) the operations handbook.", of: "Services agreement: Qamar patient portal" },
    { name: "Operations handbook", kind: "deliverable", ref: "4.1", words: "The Supplier shall deliver: (a) the solution design document; (b) the Portal release for user acceptance testing; (c) the production release; (d) the training materials; and (e) the operations handbook.", of: "Services agreement: Qamar patient portal" },
    { name: "Solution design document", kind: "deliverable", ref: "4.2", words: "The solution design document is due forty-five (45) days after the Start Date.", when: "45 days after the Start Date", of: "Services agreement: Qamar patient portal" },
    { name: "Release for user acceptance testing", kind: "deliverable", ref: "4.3", words: "The release for user acceptance testing is due on 15 June 2027.", on: "2027-06-15", of: "Services agreement: Qamar patient portal" },
    { name: "Go-live", kind: "milestone", ref: "4.4", words: "Go-live shall take place no later than 31 August 2027.", on: "2027-08-31", of: "Services agreement: Qamar patient portal" },
    { name: "Name a project sponsor and a single point of contact", kind: "obligation", ref: "5.1", words: "The Client shall name a project sponsor and a single point of contact within five (5) working days of the Start Date.", by: "client", when: "Within five working days of the Start Date", of: "Services agreement: Qamar patient portal" },
    { name: "Give access to test environments of the hospital information system", kind: "obligation", ref: "5.2", words: "The Client shall provide access to test environments of the hospital information system within twenty (20) working days of the Start Date.", by: "client", when: "Within twenty working days of the Start Date", of: "Services agreement: Qamar patient portal" },
    { name: "Provide anonymised test data for user acceptance testing", kind: "obligation", ref: "5.3", words: "The Client shall provide anonymised test data for user acceptance testing at least ten (10) working days before testing starts.", by: "client", when: "At least ten working days before testing starts", of: "Services agreement: Qamar patient portal" },
    { name: "Send the Client a written progress report", kind: "obligation", ref: "6.2", words: "The Supplier shall send the Client a written progress report every two weeks.", by: "supplier", when: "Every two weeks", of: "Services agreement: Qamar patient portal" },
    { name: "Review each deliverable and accept it or list its defects in writing", kind: "obligation", ref: "7.1", words: "The Client shall review each deliverable and either accept it or list its defects in writing within ten (10) working days of receipt.", by: "client", when: "Within ten working days of receipt", of: "Services agreement: Qamar patient portal" },
    { name: "Passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects", kind: "acceptance_criterion", ref: "7.2", words: "The Portal release is accepted when it passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects.", of: "Services agreement: Qamar patient portal" },
    { name: "A deliverable is deemed accepted if the Client does not respond within the review period", kind: "acceptance_criterion", ref: "7.3", words: "If the Client does not respond within the period in clause 7.1, the deliverable is deemed accepted.", of: "Services agreement: Qamar patient portal" },
    { name: "Signature", kind: "payment_term", ref: "8.2", words: "The fee is payable in instalments: 10% on signature; 20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live; and 10% at the end of the warranty period.", share: 10, of: "Services agreement: Qamar patient portal" },
    { name: "Acceptance of the solution design document", kind: "payment_term", ref: "8.2", words: "The fee is payable in instalments: 10% on signature; 20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live; and 10% at the end of the warranty period.", share: 20, of: "Services agreement: Qamar patient portal" },
    { name: "Acceptance of the release for user acceptance testing", kind: "payment_term", ref: "8.2", words: "The fee is payable in instalments: 10% on signature; 20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live; and 10% at the end of the warranty period.", share: 30, of: "Services agreement: Qamar patient portal" },
    { name: "Go-live", kind: "payment_term", ref: "8.2", words: "The fee is payable in instalments: 10% on signature; 20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live; and 10% at the end of the warranty period.", share: 30, of: "Services agreement: Qamar patient portal" },
    { name: "End of the warranty period", kind: "payment_term", ref: "8.2", words: "The fee is payable in instalments: 10% on signature; 20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live; and 10% at the end of the warranty period.", share: 10, of: "Services agreement: Qamar patient portal" },
    { name: "Each valid invoice", kind: "payment_term", ref: "8.3", words: "The Client shall pay each valid invoice within forty-five (45) days of receipt.", when: "Within 45 days of receipt", of: "Services agreement: Qamar patient portal" },
    { name: "Go-live is late for reasons attributable to the Supplier", kind: "penalty", ref: "9.1", words: "If Go-live is delayed beyond the date in clause 4.4 for reasons attributable to the Supplier, the Supplier shall pay a penalty of 0.5% of the total fee for each week of delay.", of: "Services agreement: Qamar patient portal" },
    { name: "Notify the Client of any personal data breach", kind: "obligation", ref: "11.3", words: "The Supplier shall notify the Client of any personal data breach within twenty-four (24) hours of becoming aware of it.", by: "supplier", when: "Within 24 hours of becoming aware of it", of: "Services agreement: Qamar patient portal" },
    { name: "Keep the other party's confidential information secret", kind: "obligation", ref: "13.1", words: "Each party shall keep the other's confidential information secret and use it only for this Agreement, during its term and for five (5) years after.", by: "both", when: "During the agreement and for five years after", of: "Services agreement: Qamar patient portal" },
    { name: "M1 Project kick-off", kind: "milestone", ref: "B.1", words: "M1 Project kick-off: 17 January 2027. M2 Solution design document accepted: 7 March 2027. M3 Integration with the hospital information system complete: 30 April 2027.", on: "2027-01-17", of: "Annex B: delivery schedule" },
    { name: "M2 Solution design document accepted", kind: "milestone", ref: "B.1", words: "M1 Project kick-off: 17 January 2027. M2 Solution design document accepted: 7 March 2027. M3 Integration with the hospital information system complete: 30 April 2027.", on: "2027-03-07", of: "Annex B: delivery schedule" },
    { name: "M3 Integration with the hospital information system complete", kind: "milestone", ref: "B.1", words: "M1 Project kick-off: 17 January 2027. M2 Solution design document accepted: 7 March 2027. M3 Integration with the hospital information system complete: 30 April 2027.", on: "2027-04-30", of: "Annex B: delivery schedule" },
    { name: "M4 Release for user acceptance testing", kind: "milestone", ref: "B.2", words: "M4 Release for user acceptance testing: 22 June 2027. M5 User acceptance testing complete: 3 August 2027. M6 Go-live: 31 August 2027.", on: "2027-06-22", of: "Annex B: delivery schedule" },
    { name: "M5 User acceptance testing complete", kind: "milestone", ref: "B.2", words: "M4 Release for user acceptance testing: 22 June 2027. M5 User acceptance testing complete: 3 August 2027. M6 Go-live: 31 August 2027.", on: "2027-08-03", of: "Annex B: delivery schedule" },
    { name: "Report progress to the steering committee", kind: "obligation", ref: "B.3", words: "The Supplier reports progress to the steering committee monthly.", by: "supplier", when: "Monthly", of: "Annex B: delivery schedule" }
  ];
  var TERMS = {
    en: [
      { name: "Host the warehouse management system on dedicated servers in the Dammam data centre", kind: "scope", ref: "1.1", words: "The Provider shall host the Customer's warehouse management system on dedicated servers in the Provider's Dammam data centre.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Migrate the existing system and data to the hosted environment", kind: "scope", ref: "1.2", words: "The Provider shall migrate the Customer's existing system and data from the Customer's premises to the hosted environment.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Back up all Customer data daily, keeping each backup thirty days", kind: "scope", ref: "1.3", words: "The Provider shall back up all Customer data daily and keep each backup for thirty (30) days.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Support for the warehouse management software itself", kind: "scope", out: 1, ref: "1.4", words: "Support for the warehouse management software itself is not part of the Services and remains with the software's vendor.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Migration plan", kind: "deliverable", ref: "2.2", words: "The Provider shall deliver a migration plan within ten (10) business days of the start date.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Migration complete", kind: "deliverable", on: "2027-06-30", ref: "2.3", words: "The migration shall be complete by 30 June 2027.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Monthly service report", kind: "deliverable", ref: "4.3", words: "The Provider shall send the Customer a service report every month.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Services start", kind: "milestone", on: "2027-04-01", ref: "2.1", words: "The Services start on 1 April 2027 and continue for thirty-six (36) months.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Migration complete", kind: "milestone", on: "2027-06-30", ref: "2.3", words: "The migration shall be complete by 30 June 2027.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Availability of 99.9% of each calendar month", kind: "acceptance_criterion", ref: "4.1", words: "The hosted environment shall be available 99.9% of each calendar month, measured as set out in Annex A.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Completion of the migration", kind: "payment_term", amount: 12e4, ref: "5.1", words: "The one-time migration fee is SAR 120,000, payable on completion of the migration.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Monthly hosting fee, invoiced monthly in advance", kind: "payment_term", amount: 38500, ref: "5.2", words: "The monthly hosting fee is SAR 38,500, invoiced monthly in advance.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Each invoice", kind: "payment_term", ref: "5.3", words: "The Customer shall pay each invoice within thirty (30) days of the invoice date.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Notify the Customer of any security incident affecting Customer data", kind: "obligation", by: "supplier", ref: "7.1", words: "The Provider shall notify the Customer of any security incident affecting Customer data within twelve (12) hours of detecting it.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Give remote access to the existing servers", kind: "obligation", by: "client", ref: "3.1", words: "The Customer shall give the Provider remote access to the existing servers within five (5) business days of the start date.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Approve or comment on the migration plan", kind: "obligation", by: "client", ref: "3.2", words: "The Customer shall approve or comment on the migration plan within five (5) business days of receiving it.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Return all Customer data in an agreed format", kind: "obligation", by: "supplier", ref: "8.2", words: "On ending, the Provider shall return all Customer data in an agreed format within fifteen (15) business days.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Give notice of planned maintenance", kind: "obligation", by: "supplier", ref: "A.2", words: "Planned maintenance takes place on Fridays between 01:00 and 05:00, with at least five (5) days' notice to the Customer.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Apply security patches promptly", kind: "obligation", by: "supplier", ref: "4.2", words: "The Provider shall apply security patches promptly.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Respond to priority 1 incidents", kind: "obligation", by: "supplier", ref: "A.3", words: "Priority 1 incidents are responded to within thirty (30) minutes, at any hour.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Respond to priority 2 incidents", kind: "obligation", by: "supplier", ref: "A.4", words: "Priority 2 incidents are responded to within four (4) hours during business hours.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Fit-out of Levels 21 and 22 of Sadaf Tower", kind: "scope", ref: "1.1", words: 'The Contractor shall carry out and complete the fit-out of Levels 21 and 22 of Sadaf Tower ("the Premises"), including the strip-out of existing finishes and new partitions, ceilings, flooring and decoration, in accordance with the Drawings and the Specification.', of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Mechanical, electrical and plumbing works within the Premises", kind: "scope", ref: "1.2", words: "The Works include the mechanical, electrical and plumbing works within the Premises, including the modification of the base-build air-conditioning, lighting, power and fire alarm systems to suit the new layout.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Reception desk, meeting room joinery and pantry fittings", kind: "scope", ref: "1.3", words: "The Works include the supply and installation of the reception desk, the meeting room joinery and the pantry fittings described in the Specification.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Obtaining the fit-out permit and civil defence approvals", kind: "scope", ref: "1.4", words: "The Works include obtaining the fit-out permit from the building management and the civil defence approvals required for the Works.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Loose furniture, audio-visual and IT network equipment", kind: "scope", out: 1, ref: "1.5", words: "Loose furniture, audio-visual equipment and IT network equipment are not part of the Works and will be supplied and installed by the Client's separate suppliers.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Commencement Date", kind: "milestone", on: "2027-02-01", ref: "2.1", words: "The Commencement Date is 1 February 2027. On that date the Client shall give the Contractor possession of the Premises.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Possession of the Premises and mobilisation", kind: "milestone", on: "2027-02-01", ref: "A.1", words: "Possession of the Premises and mobilisation: 1 February 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Practical Completion", kind: "milestone", on: "2027-05-31", ref: "2.2", words: 'The Contractor shall achieve Practical Completion of the Works by 31 May 2027 ("the Completion Date").', of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Partitions and ceiling framing complete", kind: "milestone", on: "2027-03-31", ref: "A.2", words: "Strip-out, partitions and ceiling framing complete: 31 March 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Mechanical, electrical and plumbing first fix complete", kind: "milestone", on: "2027-04-15", ref: "A.3", words: "Mechanical, electrical and plumbing first fix complete: 15 April 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Flooring, joinery and decoration complete", kind: "milestone", on: "2027-05-20", ref: "A.4", words: "Flooring, joinery and decoration complete: 20 May 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Testing and commissioning of all systems", kind: "milestone", ref: "A.5", words: "Testing and commissioning of all systems: 24 May 2027 to 7 June 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Practical Completion", kind: "milestone", on: "2027-06-14", ref: "A.6", words: "Practical Completion: 14 June 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Installation of the Client's furniture and IT equipment", kind: "milestone", ref: "A.7", words: "Installation of the Client's furniture and IT equipment by its separate suppliers: 15 June 2027 to 30 June 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "End of the Defects Liability Period", kind: "milestone", ref: "5.5", words: "The Defects Liability Period is twelve (12) months from the date of the Certificate of Practical Completion. The Contractor shall make good any defect notified during that period within fourteen (14) days of the notice.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Detailed construction programme", kind: "deliverable", ref: "2.3", words: "The Contractor shall submit a detailed construction programme, consistent with the Programme in Annex A, within fourteen (14) days of the Commencement Date.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Progress report", kind: "deliverable", ref: "2.4", words: "The Contractor shall submit a progress report every two weeks showing progress against the programme, the labour on site and any delays.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Shop drawings and material samples", kind: "deliverable", ref: "4.1", words: "The Contractor shall submit shop drawings and material samples for the Client's approval at least twenty-one (21) days before the related work is due to start.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Signed test certificates", kind: "deliverable", ref: "5.1", words: "Before Practical Completion, the Contractor shall test and commission the mechanical, electrical and fire alarm systems in the presence of the Client's Representative and hand over the signed test certificates.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "As-built drawings", kind: "deliverable", ref: "5.4", words: "The Contractor shall deliver the as-built drawings and the operation and maintenance manuals within twenty-eight (28) days after Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Operation and maintenance manuals", kind: "deliverable", ref: "5.4", words: "The Contractor shall deliver the as-built drawings and the operation and maintenance manuals within twenty-eight (28) days after Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Practical Completion of the Works", kind: "deliverable", on: "2027-05-31", ref: "2.2", words: 'The Contractor shall achieve Practical Completion of the Works by 31 May 2027 ("the Completion Date").', of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Practical Completion", kind: "deliverable", on: "2027-06-14", ref: "A.6", words: "Practical Completion: 14 June 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Works complete except for minor defects that do not prevent occupation", kind: "acceptance_criterion", ref: "5.2", words: "Practical Completion is achieved when the Works are complete except for minor defects that do not prevent occupation, all systems have been tested and commissioned, and the civil defence completion certificate has been issued.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "All systems tested and commissioned", kind: "acceptance_criterion", ref: "5.2", words: "Practical Completion is achieved when the Works are complete except for minor defects that do not prevent occupation, all systems have been tested and commissioned, and the civil defence completion certificate has been issued.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Civil defence completion certificate issued", kind: "acceptance_criterion", ref: "5.2", words: "Practical Completion is achieved when the Works are complete except for minor defects that do not prevent occupation, all systems have been tested and commissioned, and the civil defence completion certificate has been issued.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Materials new and of the brands and grades named in the Specification", kind: "acceptance_criterion", ref: "4.3", words: "All materials shall be new and of the brands and grades named in the Specification. Any substitute requires the Client's prior written approval.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Contract Sum", kind: "payment_term", amount: 648e4, ref: "7.1", words: "The Contract Sum is AED 6,480,000 (six million four hundred and eighty thousand UAE dirhams), exclusive of value added tax. It is a fixed lump sum, adjusted only for instructed variations.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Advance payment against an advance payment guarantee", kind: "payment_term", ref: "7.2", words: "The Client shall pay an advance payment of ten per cent (10%) of the Contract Sum within fourteen (14) days after the Contractor provides an advance payment guarantee for the same amount.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Advance payment recovered from each interim payment", kind: "payment_term", ref: "7.3", words: "The advance payment shall be recovered by deducting ten per cent (10%) from each interim payment until it has been repaid in full.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Monthly application for interim payment", kind: "payment_term", ref: "7.4", words: "At the end of each month the Contractor shall submit an application for interim payment valuing the work completed and the materials delivered to the Premises.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Interim payment certificate", kind: "payment_term", ref: "7.6", words: "The Client shall pay the amount certified within thirty (30) days of the date of each interim payment certificate.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Retention from each interim payment", kind: "payment_term", ref: "7.7", words: "The Client shall retain five per cent (5%) of each interim payment as retention.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Half of the retention after the Certificate of Practical Completion", kind: "payment_term", ref: "7.8", words: "One half of the retention shall be released with the first payment after the Certificate of Practical Completion, and the balance at the end of the Defects Liability Period.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Balance of retention at end of Defects Liability Period", kind: "payment_term", ref: "7.8", words: "One half of the retention shall be released with the first payment after the Certificate of Practical Completion, and the balance at the end of the Defects Liability Period.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Give possession of the Premises", kind: "obligation", by: "client", ref: "2.1", words: "The Commencement Date is 1 February 2027. On that date the Client shall give the Contractor possession of the Premises.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Notice of any event that may delay Practical Completion", kind: "obligation", by: "supplier", ref: "2.5", words: "The Contractor shall give the Client written notice within seven (7) days of becoming aware of any event that may delay Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Respond to request for extension of the Completion Date", kind: "obligation", by: "client", ref: "2.6", words: "The Client's Representative shall respond to any request for an extension of the Completion Date within fourteen (14) days of receiving it.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Noisy works only between 18:00 and 06:00", kind: "obligation", by: "supplier", ref: "3.1", words: "Noisy works, including drilling and cutting, shall be carried out only between 18:00 and 06:00 on weekdays or at any time on Saturdays and Sundays, as the building management rules require.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Appoint a full-time site manager and health and safety officer", kind: "obligation", by: "supplier", ref: "3.2", words: "The Contractor shall appoint a full-time site manager and a health and safety officer for the duration of the Works, both subject to the Client's approval.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Keep the Premises clean and remove waste every day", kind: "obligation", by: "supplier", ref: "3.3", words: "The Contractor shall keep the Premises and the common areas it uses clean and shall remove waste from the building every day.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Temporary electricity and water at the Premises", kind: "obligation", by: "client", ref: "3.4", words: "The Client shall provide temporary electricity and water at the Premises free of charge from the Commencement Date until Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Approve or reject each submission", kind: "obligation", by: "client", ref: "4.2", words: "The Client shall approve or reject each submission within ten (10) days of receiving it, giving reasons for any rejection.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Materials new and of the brands and grades named in the Specification", kind: "obligation", by: "supplier", ref: "4.3", words: "All materials shall be new and of the brands and grades named in the Specification. Any substitute requires the Client's prior written approval.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Test and commission the systems in the presence of the Client's Representative", kind: "obligation", by: "supplier", ref: "5.1", words: "Before Practical Completion, the Contractor shall test and commission the mechanical, electrical and fire alarm systems in the presence of the Client's Representative and hand over the signed test certificates.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Inspect the Works and issue the Certificate of Practical Completion", kind: "obligation", by: "client", ref: "5.3", words: "Within five (5) days of the Contractor's notice that the Works are complete, the Client's Representative shall inspect the Works and either issue the Certificate of Practical Completion or list the work outstanding.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Make good any defect notified during the Defects Liability Period", kind: "obligation", by: "supplier", ref: "5.5", words: "The Defects Liability Period is twelve (12) months from the date of the Certificate of Practical Completion. The Contractor shall make good any defect notified during that period within fourteen (14) days of the notice.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "No variation without a written instruction", kind: "obligation", by: "supplier", ref: "6.1", words: "The Contractor shall not carry out any variation without a written instruction from the Client's Representative.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Submit a priced quotation for each instructed variation", kind: "obligation", by: "supplier", ref: "6.2", words: "The Contractor shall submit a priced quotation for each instructed variation within seven (7) days of the instruction, using the rates in the priced bill of quantities where they apply.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Advance payment guarantee", kind: "obligation", by: "supplier", ref: "7.2", words: "The Client shall pay an advance payment of ten per cent (10%) of the Contract Sum within fourteen (14) days after the Contractor provides an advance payment guarantee for the same amount.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Submit an application for interim payment each month", kind: "obligation", by: "supplier", ref: "7.4", words: "At the end of each month the Contractor shall submit an application for interim payment valuing the work completed and the materials delivered to the Premises.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Issue an interim payment certificate", kind: "obligation", by: "client", ref: "7.5", words: "The Client's Representative shall issue an interim payment certificate within fourteen (14) days of receiving each application.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Provide a performance bond", kind: "obligation", by: "supplier", ref: "9.1", words: "Within fourteen (14) days of the date of this Contract, the Contractor shall provide a performance bond of ten per cent (10%) of the Contract Sum, issued by a bank licensed in the UAE and valid until the end of the Defects Liability Period.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Maintain all risks and third-party liability insurance", kind: "obligation", by: "supplier", ref: "9.2", words: "The Contractor shall maintain contractor's all risks insurance for the full value of the Works, and third-party liability insurance of not less than AED 5,000,000, until Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Cleaning of all clinical and non-clinical areas of the Campus", kind: "scope", ref: "1.1", words: "The Service Provider shall provide cleaning services for all clinical and non-clinical areas of the Campus, including operating theatres, wards, outpatient clinics and public areas.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Planned preventive and reactive maintenance of the building fabric and systems", kind: "scope", ref: "1.2", words: "The Service Provider shall provide planned preventive maintenance and reactive maintenance of the building fabric and of the mechanical, electrical and plumbing systems of the Campus.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Security guarding, access control and a staffed security control room", kind: "scope", ref: "1.3", words: "The Service Provider shall provide security guarding twenty-four (24) hours a day, seven (7) days a week, including access control at all entrances and a staffed security control room.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Maintenance of medical equipment", kind: "scope", out: 1, ref: "1.4", words: "Maintenance of medical equipment, including imaging and laboratory equipment, is excluded from the Services and remains with the equipment suppliers.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Collection of clinical waste within the Campus", kind: "scope", ref: "1.5", words: "The collection of clinical waste within the Campus is included in the Services. The transport and disposal of clinical waste off the Campus are excluded and remain with the Client's licensed waste contractor.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Transport and disposal of clinical waste off the Campus", kind: "scope", out: 1, ref: "1.5", words: "The collection of clinical waste within the Campus is included in the Services. The transport and disposal of clinical waste off the Campus are excluded and remain with the Client's licensed waste contractor.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Supply of cleaning materials, equipment and consumables", kind: "scope", ref: "3.4", words: "The Service Provider shall supply all cleaning materials, equipment and consumables needed for the Services, including hand soap, paper towels and waste bags.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Mobilisation period starts", kind: "milestone", on: "2027-03-01", ref: "2.1", words: "The mobilisation period starts on 1 March 2027.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Mobilisation complete", kind: "milestone", on: "2027-04-30", ref: "2.2", words: "The Service Provider shall complete mobilisation by 30 April 2027.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Service Commencement Date", kind: "milestone", on: "2027-05-01", ref: "2.3", words: 'The Services start in full on 1 May 2027 ("the Service Commencement Date") and continue for three (3) years.', of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Mobilisation plan", kind: "deliverable", ref: "2.4", words: "Within ten (10) days of the date of this Agreement, the Service Provider shall deliver a mobilisation plan covering recruitment, training, equipment, the help desk and the transfer of services from the outgoing contractors.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Monthly performance report", kind: "deliverable", ref: "4.8", words: "Within five (5) working days after the end of each month, the Service Provider shall submit a monthly performance report showing the results against each KPI, the service credits due, staffing levels and any incidents.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Average cleaning audit score of at least 90%", kind: "acceptance_criterion", ref: "4.2", words: "KPI 1 (Cleaning): an average score of at least ninety per cent (90%) in the monthly joint cleaning audits.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Urgent maintenance requests attended within one hour", kind: "acceptance_criterion", ref: "4.3", words: "KPI 2 (Reactive maintenance): urgent maintenance requests attended within one (1) hour and resolved within four (4) hours in at least ninety-five per cent (95%) of cases.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Planned preventive maintenance tasks completed in the month scheduled", kind: "acceptance_criterion", ref: "4.4", words: "KPI 3 (Planned maintenance): at least ninety-five per cent (95%) of planned preventive maintenance tasks completed in the month in which they are scheduled.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Scheduled security patrols completed and recorded", kind: "acceptance_criterion", ref: "4.5", words: "KPI 4 (Security): at least ninety-eight per cent (98%) of scheduled security patrols completed and recorded.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Monthly Service Fee, invoiced monthly in arrears", kind: "payment_term", amount: 235e4, ref: "5.1", words: "The Monthly Service Fee is SAR 2,350,000 (two million three hundred and fifty thousand Saudi riyals), exclusive of value added tax, invoiced monthly in arrears from the Service Commencement Date.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Completion of mobilisation", kind: "payment_term", amount: 12e5, ref: "5.2", words: "A one-time mobilisation fee of SAR 1,200,000 (one million two hundred thousand Saudi riyals) is payable on completion of mobilisation.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Each correct invoice", kind: "payment_term", ref: "5.3", words: "The Client shall pay each correct invoice within forty-five (45) days of receiving it.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Give access to the Campus", kind: "obligation", by: "client", ref: "2.5", words: "From the start of mobilisation, the Client shall give the Service Provider access to the Campus and copies of the asset register and maintenance records held by the outgoing contractors.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Copies of the asset register and maintenance records", kind: "obligation", by: "client", ref: "2.5", words: "From the start of mobilisation, the Client shall give the Service Provider access to the Campus and copies of the asset register and maintenance records held by the outgoing contractors.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Employ cleaning staff, maintenance technicians and security guards", kind: "obligation", by: "supplier", ref: "3.1", words: "The Service Provider shall employ on the Campus not fewer than one hundred and eighty (180) cleaning staff, forty (40) maintenance technicians and sixty (60) security guards.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Appoint a full-time Contract Manager based on the Campus", kind: "obligation", by: "supplier", ref: "3.2", words: "The Service Provider shall appoint a full-time Contract Manager based on the Campus. The appointment and any replacement require the Client's approval.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Staff in clinical areas complete infection control training", kind: "obligation", by: "supplier", ref: "3.3", words: "All staff working in clinical areas shall complete the Client's infection control training before starting work.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Supply cleaning materials, equipment and consumables", kind: "obligation", by: "supplier", ref: "3.4", words: "The Service Provider shall supply all cleaning materials, equipment and consumables needed for the Services, including hand soap, paper towels and waste bags.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Urgent maintenance requests attended within one hour", kind: "obligation", by: "supplier", ref: "4.3", words: "KPI 2 (Reactive maintenance): urgent maintenance requests attended within one (1) hour and resolved within four (4) hours in at least ninety-five per cent (95%) of cases.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Planned preventive maintenance tasks completed in the month scheduled", kind: "obligation", by: "supplier", ref: "4.4", words: "KPI 3 (Planned maintenance): at least ninety-five per cent (95%) of planned preventive maintenance tasks completed in the month in which they are scheduled.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Scheduled security patrols completed and recorded", kind: "obligation", by: "supplier", ref: "4.5", words: "KPI 4 (Security): at least ninety-eight per cent (98%) of scheduled security patrols completed and recorded.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Hold a performance review meeting each month", kind: "obligation", by: "both", ref: "4.9", words: "The Client and the Service Provider shall hold a performance review meeting each month to discuss the monthly performance report.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Report any security incident, fire or injury", kind: "obligation", by: "supplier", ref: "4.10", words: "The Service Provider shall report any security incident, fire or injury on the Campus to the Client's duty manager within one (1) hour, and confirm it in writing within twenty-four (24) hours.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Office space, staff changing rooms and storage", kind: "obligation", by: "client", ref: "6.1", words: "The Client shall provide the Service Provider, free of charge, with office space, staff changing rooms and storage on the Campus.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Notify changes to clinical areas or opening hours", kind: "obligation", by: "client", ref: "6.2", words: "The Client shall notify the Service Provider of any change to clinical areas or opening hours at least thirty (30) days in advance.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Keep patient information confidential", kind: "obligation", by: "supplier", ref: "7.1", words: "The Service Provider and its staff shall keep confidential all patient information and any other information they see on the Campus, and shall comply with the Client's data protection policy.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Comply with the Client's data protection policy", kind: "obligation", by: "supplier", ref: "7.1", words: "The Service Provider and its staff shall keep confidential all patient information and any other information they see on the Campus, and shall comply with the Client's data protection policy.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Cooperate with any incoming contractor during handover", kind: "obligation", by: "supplier", ref: "7.3", words: "When this Agreement ends, the Service Provider shall cooperate with any incoming contractor during a handover period of thirty (30) days.", of: "Integrated facilities management agreement", sector: "Facilities management: hospital campus" },
      { name: "Creative concept and launch campaign for Thamra Gold", kind: "scope", ref: "1.1", words: `The Agency shall develop the creative concept for, and produce, the launch campaign for the Client's new date syrup, "Thamra Gold", in Kuwait.`, of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Manage paid social media advertising for eight weeks", kind: "scope", ref: "1.2", words: "The Agency shall manage the paid social media advertising for the campaign for eight (8) weeks from the Launch Date.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Outdoor media buying and all media spend", kind: "scope", out: 1, ref: "1.3", words: "Outdoor media buying and all media spend are not part of the Services and remain with the Client.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Two creative concepts", kind: "deliverable", on: "2027-07-05", ref: "2.1", words: "The Agency shall present two (2) creative concepts to the Client by 5 July 2027.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Thirty-second video", kind: "deliverable", on: "2027-08-16", ref: "2.2", words: "Following the Client's choice of concept, the Agency shall deliver one thirty-second (30-second) video, twelve (12) social media posts and artwork for six (6) billboard sites by 16 August 2027.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Twelve social media posts", kind: "deliverable", on: "2027-08-16", ref: "2.2", words: "Following the Client's choice of concept, the Agency shall deliver one thirty-second (30-second) video, twelve (12) social media posts and artwork for six (6) billboard sites by 16 August 2027.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Artwork for six billboard sites", kind: "deliverable", on: "2027-08-16", ref: "2.2", words: "Following the Client's choice of concept, the Agency shall deliver one thirty-second (30-second) video, twelve (12) social media posts and artwork for six (6) billboard sites by 16 August 2027.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Campaign performance report", kind: "deliverable", ref: "2.4", words: "Within ten (10) working days after the end of the paid social media period, the Agency shall deliver a campaign performance report showing reach, engagement and cost per result.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Launch Date", kind: "milestone", on: "2027-09-01", ref: "2.3", words: 'The campaign shall launch on 1 September 2027 ("the Launch Date"), provided that the Client has supplied its brand assets under clause 3.1.', of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "End of the paid social media period", kind: "milestone", ref: "1.2", words: "The Agency shall manage the paid social media advertising for the campaign for eight (8) weeks from the Launch Date.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Client's representative approves it in writing", kind: "acceptance_criterion", ref: "4.2", words: "A deliverable is accepted when the Client's representative approves it in writing, or if the Client gives no comments within the period in clause 3.2.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Client gives no comments within the period", kind: "acceptance_criterion", ref: "4.2", words: "A deliverable is accepted when the Client's representative approves it in writing, or if the Client gives no comments within the period in clause 3.2.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Total fee", kind: "payment_term", amount: 38e3, ref: "5.1", words: "The total fee is KWD 38,000 (thirty-eight thousand Kuwaiti dinars), payable as follows: forty per cent (40%) on signing of this Agreement, forty per cent (40%) on acceptance of the deliverables in clause 2.2, and twenty per cent (20%) on delivery of the campaign performance report.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Signing of this Agreement", kind: "payment_term", ref: "5.1", words: "The total fee is KWD 38,000 (thirty-eight thousand Kuwaiti dinars), payable as follows: forty per cent (40%) on signing of this Agreement, forty per cent (40%) on acceptance of the deliverables in clause 2.2, and twenty per cent (20%) on delivery of the campaign performance report.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Acceptance of the deliverables", kind: "payment_term", ref: "5.1", words: "The total fee is KWD 38,000 (thirty-eight thousand Kuwaiti dinars), payable as follows: forty per cent (40%) on signing of this Agreement, forty per cent (40%) on acceptance of the deliverables in clause 2.2, and twenty per cent (20%) on delivery of the campaign performance report.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Delivery of the campaign performance report", kind: "payment_term", ref: "5.1", words: "The total fee is KWD 38,000 (thirty-eight thousand Kuwaiti dinars), payable as follows: forty per cent (40%) on signing of this Agreement, forty per cent (40%) on acceptance of the deliverables in clause 2.2, and twenty per cent (20%) on delivery of the campaign performance report.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Each invoice", kind: "payment_term", ref: "5.2", words: "The Client shall pay each invoice within thirty (30) days of receiving it.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Work done up to the date of ending", kind: "payment_term", ref: "6.2", words: "Either party may end this Agreement by giving fourteen (14) days' written notice. The Client shall then pay for the work done up to the date of ending.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Supply its brand assets", kind: "obligation", by: "client", ref: "3.1", words: "The Client shall supply its brand assets to the Agency, namely its brand guidelines, logo files, product photographs and approved product claims.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Approve or comment on each concept and deliverable", kind: "obligation", by: "client", ref: "3.2", words: "The Client shall approve or comment on each concept and each deliverable within five (5) working days of receiving it.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Nominate one representative authorised to give approvals", kind: "obligation", by: "client", ref: "3.3", words: "The Client shall nominate one representative who is authorised to give approvals on its behalf.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Make a reasonable number of revisions", kind: "obligation", by: "supplier", ref: "4.1", words: "The Agency shall make a reasonable number of revisions to each deliverable to address the Client's comments.", of: "Campaign services agreement", sector: "Marketing: product launch campaign" },
      { name: "Supply of MRI system and digital radiography systems", kind: "scope", ref: "1.1", words: 'The Supplier shall supply one (1) 1.5 Tesla magnetic resonance imaging (MRI) system and two (2) digital radiography systems, all new and unused ("the Equipment").', of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Supply of one 1.5 Tesla MRI system", kind: "scope", ref: "1.1", words: 'The Supplier shall supply one (1) 1.5 Tesla magnetic resonance imaging (MRI) system and two (2) digital radiography systems, all new and unused ("the Equipment").', of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Supply of two digital radiography systems", kind: "scope", ref: "1.1", words: 'The Supplier shall supply one (1) 1.5 Tesla magnetic resonance imaging (MRI) system and two (2) digital radiography systems, all new and unused ("the Equipment").', of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Delivery, installation, testing and commissioning of the Equipment", kind: "scope", ref: "1.2", words: "The Supplier shall deliver, install, test and commission the Equipment in the radiology department of Rawdah Medical City.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Training of the Client's staff in use and routine care", kind: "scope", ref: "1.3", words: "The Supplier shall train the Client's staff in the use and routine care of the Equipment as set out in section 4.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Civil, electrical and shielding works to prepare the MRI room", kind: "scope", out: 1, ref: "1.4", words: "Civil, electrical and radio-frequency shielding works to prepare the MRI room are not part of this Contract and remain with the Client.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Site planning drawings for the MRI room", kind: "deliverable", ref: "2.1", words: "The Supplier shall provide site planning drawings for the MRI room within three (3) weeks of the date of this Contract.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Delivery of the Equipment", kind: "deliverable", ref: "2.3", words: "The Supplier shall deliver the Equipment to the radiology department within sixteen (16) weeks of the date of this Contract.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Delivery of the Equipment", kind: "deliverable", ref: "7.1", words: "If the Supplier fails to deliver the Equipment within the delivery period of twelve (12) weeks from the date of this Contract, the Supplier shall pay liquidated damages of one per cent (1%) of the Contract Price for each week of delay.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Installation and commissioning", kind: "deliverable", ref: "2.5", words: "The Supplier shall complete the installation and commissioning of the Equipment within four (4) weeks of delivery.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Registration certificates", kind: "deliverable", ref: "3.3", words: "Before delivery, the Supplier shall register the Equipment with the national medical device authority and give the Client a copy of each registration certificate.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Applications training", kind: "deliverable", ref: "4.1", words: "After acceptance, the Supplier shall provide on-site applications training for twelve (12) radiographers and four (4) radiologists over at least ten (10) working days.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "First-line maintenance training", kind: "deliverable", ref: "4.2", words: "The Supplier shall train six (6) biomedical engineers in first-line maintenance of the Equipment at the manufacturer's training centre, including their travel and accommodation.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Operator manuals and service manuals", kind: "deliverable", ref: "4.3", words: "On delivery, the Supplier shall provide the operator manuals and the service manuals in English, in two (2) printed copies and one (1) electronic copy.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Service manuals", kind: "deliverable", ref: "4.3", words: "On delivery, the Supplier shall provide the operator manuals and the service manuals in English, in two (2) printed copies and one (1) electronic copy.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Installation and commissioning complete", kind: "milestone", ref: "2.5", words: "The Supplier shall complete the installation and commissioning of the Equipment within four (4) weeks of delivery.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Delivery of the Equipment", kind: "milestone", ref: "2.3", words: "The Supplier shall deliver the Equipment to the radiology department within sixteen (16) weeks of the date of this Contract.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Passes the acceptance tests in the manufacturer's test protocol", kind: "acceptance_criterion", ref: "3.1", words: "The Equipment is accepted when it passes the acceptance tests in the manufacturer's test protocol, carried out by the Supplier in the presence of the Client's biomedical engineering team.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Contract Price", kind: "payment_term", amount: 742e3, ref: "6.1", words: "The Contract Price is OMR 742,000 (seven hundred and forty-two thousand Omani rials), including delivery, installation, training and the warranty.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Advance on signing against an advance payment guarantee", kind: "payment_term", ref: "6.2", words: "Twenty per cent (20%) of the Contract Price is payable as an advance on signing of this Contract, against an advance payment guarantee for the same amount.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Delivery of the Equipment", kind: "payment_term", ref: "6.3", words: "Fifty per cent (50%) of the Contract Price is payable on delivery of the Equipment.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Signature of the acceptance certificate", kind: "payment_term", ref: "6.4", words: "Twenty per cent (20%) of the Contract Price is payable on signature of the acceptance certificate.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Completion of all training", kind: "payment_term", ref: "6.5", words: "The remaining ten per cent (10%) of the Contract Price is payable on completion of all training under section 4.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Each instalment invoice", kind: "payment_term", ref: "6.6", words: "The Client shall pay each instalment within thirty (30) days of receiving the Supplier's invoice.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Complete preparation of the MRI room before delivery", kind: "obligation", by: "client", ref: "2.2", words: "The Client shall complete the preparation of the MRI room, including radio-frequency shielding, at least two (2) weeks before the delivery date.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Notice of the delivery date", kind: "obligation", by: "supplier", ref: "2.4", words: "The Supplier shall give the Client at least ten (10) days' notice of the delivery date.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Access to the radiology department, electricity and water", kind: "obligation", by: "client", ref: "2.6", words: "The Client shall give the Supplier access to the radiology department during working hours and shall provide electricity and water for the installation.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Electricity and water for the installation", kind: "obligation", by: "client", ref: "2.6", words: "The Client shall give the Supplier access to the radiology department during working hours and shall provide electricity and water for the installation.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Sign the acceptance certificate or give reasons", kind: "obligation", by: "client", ref: "3.2", words: "The Client shall sign the acceptance certificate, or give written reasons for refusing it, within seven (7) days of the successful acceptance tests.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Register the Equipment with the medical device authority", kind: "obligation", by: "supplier", ref: "3.3", words: "Before delivery, the Supplier shall register the Equipment with the national medical device authority and give the Client a copy of each registration certificate.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Applications training for twelve radiographers and four radiologists", kind: "obligation", by: "supplier", ref: "4.1", words: "After acceptance, the Supplier shall provide on-site applications training for twelve (12) radiographers and four (4) radiologists over at least ten (10) working days.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Train six biomedical engineers in first-line maintenance", kind: "obligation", by: "supplier", ref: "4.2", words: "The Supplier shall train six (6) biomedical engineers in first-line maintenance of the Equipment at the manufacturer's training centre, including their travel and accommodation.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Warranty of the Equipment for 24 months", kind: "obligation", by: "supplier", ref: "5.1", words: "The Supplier warrants the Equipment for twenty-four (24) months from the date of the acceptance certificate.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Respond to faults within four hours and restore within 48 hours", kind: "obligation", by: "supplier", ref: "5.2", words: "During the warranty period the Supplier shall respond to a fault reported by the Client within four (4) hours and restore the Equipment to working order within forty-eight (48) hours.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Planned preventive maintenance four times a year", kind: "obligation", by: "supplier", ref: "5.3", words: "During the warranty period the Supplier shall carry out planned preventive maintenance of the Equipment four (4) times a year, following the manufacturer's schedule.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Spare parts available for at least ten years", kind: "obligation", by: "supplier", ref: "5.4", words: "The Supplier shall make spare parts for the Equipment available for at least ten (10) years from acceptance.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Advance payment guarantee", kind: "obligation", by: "supplier", ref: "6.2", words: "Twenty per cent (20%) of the Contract Price is payable as an advance on signing of this Contract, against an advance payment guarantee for the same amount.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Provide a performance guarantee", kind: "obligation", by: "supplier", ref: "8.1", words: "Within fourteen (14) days of signing, the Supplier shall provide a performance guarantee of ten per cent (10%) of the Contract Price, valid until the end of the warranty period.", of: "Medical imaging equipment contract", sector: "Healthcare: medical equipment supply" },
      { name: "Design and carry out a household survey on living conditions", kind: "scope", ref: "1.1", words: "The Consultant shall design and carry out a household survey on living conditions, income and access to services, covering two thousand four hundred (2,400) households in the four regions named by the Client.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Qualitative research, focus groups and interviews with officials", kind: "scope", out: 1, ref: "1.2", words: "Qualitative research, including focus groups and interviews with officials, is not part of the Services and may be procured by the Client separately.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Inception report", kind: "deliverable", ref: "2.1", words: "The Consultant shall submit an inception report within fifteen (15) working days after the date of this Agreement, setting out the sampling design, the draft questionnaire, the fieldwork plan and the data management plan.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Pilot report", kind: "deliverable", ref: "2.2", words: "Within ten (10) working days after the Client approves the inception report, the Consultant shall pilot the questionnaire with at least fifty (50) households and submit a pilot report.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Cleaned dataset", kind: "deliverable", ref: "2.4", words: "The Consultant shall deliver the cleaned dataset, with a codebook, within twenty (20) working days after the end of fieldwork.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Codebook", kind: "deliverable", ref: "2.4", words: "The Consultant shall deliver the cleaned dataset, with a codebook, within twenty (20) working days after the end of fieldwork.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Draft final report", kind: "deliverable", ref: "2.5", words: "The Consultant shall deliver a draft final report within twenty (20) working days after the Client accepts the cleaned dataset, and the final report within ten (10) working days after receiving the Client's comments on the draft.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Final report", kind: "deliverable", ref: "2.5", words: "The Consultant shall deliver a draft final report within twenty (20) working days after the Client accepts the cleaned dataset, and the final report within ten (10) working days after receiving the Client's comments on the draft.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Fieldwork progress report", kind: "deliverable", ref: "7.2", words: "During fieldwork, the Consultant shall send the Client a progress report every two weeks showing the interviews completed in each region.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Fieldwork starts", kind: "milestone", on: "2027-08-01", ref: "2.3", words: "Fieldwork shall start by 1 August 2027 and shall be completed by 30 September 2027.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Fieldwork completed", kind: "milestone", on: "2027-09-30", ref: "2.3", words: "Fieldwork shall start by 1 August 2027 and shall be completed by 30 September 2027.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Completed interviews for at least 2,160 households", kind: "acceptance_criterion", ref: "4.1", words: "The cleaned dataset shall be accepted when it contains completed interviews for at least two thousand one hundred and sixty (2,160) households and passes the Client's consistency checks.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Passes the Client's consistency checks", kind: "acceptance_criterion", ref: "4.1", words: "The cleaned dataset shall be accepted when it contains completed interviews for at least two thousand one hundred and sixty (2,160) households and passes the Client's consistency checks.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Client confirms in writing that its comments have been addressed", kind: "acceptance_criterion", ref: "4.3", words: "The final report shall be accepted when the Client confirms in writing, within ten (10) working days of receiving it, that its comments on the draft have been addressed.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Reports in English with an executive summary in Arabic", kind: "acceptance_criterion", ref: "2.6", words: "All reports shall be written in English, with an executive summary in Arabic.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Total fee", kind: "payment_term", amount: 486e3, ref: "5.1", words: "The total fee is USD 486,000 (four hundred and eighty-six thousand United States dollars), covering all staff, fieldwork and travel costs.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Approval of the inception report", kind: "payment_term", ref: "5.2", words: "The fee is payable in instalments as follows:", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Substantial completion of fieldwork", kind: "payment_term", ref: "5.2", words: "The fee is payable in instalments as follows:", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Acceptance of the cleaned dataset", kind: "payment_term", ref: "5.2", words: "The fee is payable in instalments as follows:", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Acceptance of the final report", kind: "payment_term", ref: "5.2", words: "The fee is payable in instalments as follows:", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Each invoice", kind: "payment_term", ref: "5.3", words: "The Client shall pay each invoice within twenty-one (21) days of receiving it.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Work accepted up to the date of termination", kind: "payment_term", ref: "7.3", words: "Either party may terminate this Agreement by giving thirty (30) days' written notice. The Client shall then pay for the work accepted up to the date of termination.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Provide the latest household listing", kind: "obligation", by: "client", ref: "3.1", words: "Within ten (10) working days after the date of this Agreement, the Client shall name the four survey regions and provide the latest household listing for them.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Name the four survey regions", kind: "obligation", by: "client", ref: "3.1", words: "Within ten (10) working days after the date of this Agreement, the Client shall name the four survey regions and provide the latest household listing for them.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Review and approve the inception report", kind: "obligation", by: "client", ref: "3.2", words: "The Client shall review the inception report and notify the Consultant of its approval or of the changes it requires.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Official letter introducing the survey teams", kind: "obligation", by: "client", ref: "3.3", words: "Before fieldwork starts, the Client shall provide an official letter introducing the survey teams to the local authorities.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Complete consistency checks on the cleaned dataset", kind: "obligation", by: "client", ref: "3.4", words: "The Client shall complete its consistency checks on the cleaned dataset within ten (10) working days of receiving it.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Comment on the draft final report", kind: "obligation", by: "client", ref: "3.5", words: "The Client shall comment on the draft final report within fifteen (15) working days of receiving it.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Confirm in writing that comments on the draft have been addressed", kind: "obligation", by: "client", ref: "4.3", words: "The final report shall be accepted when the Client confirms in writing, within ten (10) working days of receiving it, that its comments on the draft have been addressed.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" },
      { name: "Pilot the questionnaire with at least fifty households", kind: "obligation", by: "supplier", ref: "2.2", words: "Within ten (10) working days after the Client approves the inception report, the Consultant shall pilot the questionnaire with at least fifty (50) households and submit a pilot report.", of: "Household survey consultancy agreement", sector: "Research: household survey consultancy" }
    ],
    ar: [
      { name: "تشغيل أنظمة التكييف المركزية في مجمع المباني الحكومية", kind: "scope", ref: "١-١", words: "يتولى المقاول تشغيل أنظمة التكييف والتبريد المركزية في مجمع المباني الحكومية بمدينة الواحة، المكوّن من ستة مبانٍ إدارية ومبنى للخدمات، وصيانتها صيانة وقائية وتصحيحية.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "توريد قطع الغيار، المواد الاستهلاكية", kind: "scope", ref: "١-٣", words: "يورّد المقاول قطع الغيار والمواد الاستهلاكية اللازمة للصيانة الوقائية، كالمرشحات والسيور ومواد التشحيم وغاز التبريد، وتُعدّ تكلفتها مشمولة في قيمة العقد.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "استبدال المبردات المركزية أو ضواغطها الرئيسية", kind: "scope", out: 1, ref: "١-٤", words: "لا يشمل نطاق العمل استبدال المبردات المركزية أو ضواغطها الرئيسية، ويُنفّذ ذلك عند الحاجة بأمر تغيير مستقل يتفق عليه الطرفان كتابةً.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "الصيانة الوقائية للمبردات وأبراج التبريد شهرياً", kind: "scope", ref: "٣-٣", words: "يُجري المقاول الصيانة الوقائية للمبردات وأبراج التبريد شهرياً، ولوحدات مناولة الهواء ووحدات الملف والمروحة كل ثلاثة أشهر، وفق الجدول المعتمد.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "تقرير حصر المعدات", kind: "deliverable", ref: "٢-٣", words: "يقدّم المقاول إلى الجهة خلال خمسة عشر (١٥) يوماً من تاريخ استلام الموقع تقريراً بحصر المعدات وحالتها الفنية والأعطال القائمة فيها.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "جدول الصيانة الوقائية السنوي", kind: "deliverable", ref: "٣-١", words: "يقدّم المقاول جدول الصيانة الوقائية السنوي خلال ثلاثين (٣٠) يوماً من تاريخ استلام الموقع، ويحدّد فيه مواعيد الصيانة لكل معدة.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "تقرير شهري", kind: "deliverable", ref: "٥-١", words: "يرفع المقاول إلى الجهة تقريراً شهرياً خلال الأيام الخمسة الأولى من كل شهر ميلادي، يبيّن أعمال الصيانة المنفذة والبلاغات الواردة وأزمنة الاستجابة لها وقطع الغيار المستخدمة.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "تقرير فني عن كل عطل طارئ", kind: "deliverable", ref: "٥-٢", words: "يقدّم المقاول تقريراً فنياً عن كل عطل طارئ خلال ثمانٍ وأربعين (٤٨) ساعة من إصلاحه، يبيّن سببه والإجراءات المتخذة لمنع تكراره.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "سجلات الصيانة، كتيبات التشغيل", kind: "deliverable", ref: "١٠-٢", words: "يسلّم المقاول إلى الجهة عند انتهاء العقد سجلات الصيانة وكتيبات التشغيل وكلمات مرور نظام إدارة المباني.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "بدء العقد، استلام الموقع", kind: "milestone", on: "2027-03-01", ref: "٢-١", words: "تبدأ مدة هذا العقد في ١ مارس ٢٠٢٧، وهو تاريخ استلام الموقع، وتستمر سنتين ميلاديتين.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "اعتماد الجهة للتقرير الشهري", kind: "payment_term", amount: 1e5, ref: "٦-٢", words: "تُدفع قيمة العقد على أربع وعشرين (٢٤) دفعة شهرية متساوية، قيمة كل منها مئة ألف (١٠٠٬٠٠٠) ريال سعودي، بعد اعتماد الجهة للتقرير الشهري عن الشهر المعني.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "تقديم المستخلص مستوفياً", kind: "payment_term", ref: "٦-٣", words: "تصرف الجهة كل دفعة خلال ثلاثين (٣٠) يوماً من تاريخ تقديم المستخلص مستوفياً.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "انتهاء مدة العقد، تسليم الموقع", kind: "payment_term", ref: "٦-٤", words: "تحتجز الجهة خمسة في المئة (٥٪) من قيمة كل دفعة ضماناً لحسن التنفيذ، وتصرفها للمقاول بعد انتهاء مدة العقد وتسليم الموقع بحالة تشغيلية سليمة.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "طاقم فني مقيم", kind: "obligation", by: "supplier", ref: "١-٥", words: "يوفّر المقاول في الموقع طاقماً فنياً مقيماً لا يقل عن ثمانية (٨) فنيين ومهندس مشرف واحد طوال ساعات الدوام الرسمي من الأحد إلى الخميس، ويستجيب الطاقم لبلاغات الأعطال الطارئة خلال أربع (٤) ساعات من تلقيها.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "استجابة الأعطال الطارئة أربع ساعات", kind: "obligation", by: "supplier", ref: "١-٥", words: "يوفّر المقاول في الموقع طاقماً فنياً مقيماً لا يقل عن ثمانية (٨) فنيين ومهندس مشرف واحد طوال ساعات الدوام الرسمي من الأحد إلى الخميس، ويستجيب الطاقم لبلاغات الأعطال الطارئة خلال أربع (٤) ساعات من تلقيها.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "استجابة الأعطال الطارئة ساعتين", kind: "obligation", by: "supplier", ref: "٤-١", words: "يستجيب المقاول لبلاغات الأعطال الطارئة خلال ساعتين من تلقيها، على مدار الساعة وطوال أيام الأسبوع. ويُقصد بالعطل الطارئ كل عطل يوقف التبريد عن مبنى كامل أو عن غرفة الخوادم.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "البلاغات غير الطارئة", kind: "obligation", by: "supplier", ref: "٤-٢", words: "يستجيب المقاول للبلاغات غير الطارئة خلال أربع وعشرين (٢٤) ساعة، ويُنهي إصلاحها خلال ثلاثة (٣) أيام من تلقيها. أما الأعطال التي تتطلب قطع غيار غير متوفرة محلياً فيُنهي إصلاحها في أقرب وقت ممكن.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "الصيانة الوقائية للمبردات وأبراج التبريد", kind: "obligation", by: "supplier", ref: "٣-٣", words: "يُجري المقاول الصيانة الوقائية للمبردات وأبراج التبريد شهرياً، ولوحدات مناولة الهواء ووحدات الملف والمروحة كل ثلاثة أشهر، وفق الجدول المعتمد.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "دخول غرف المعدات", kind: "obligation", by: "client", ref: "٢-٢", words: "تسلّم الجهة الموقع إلى المقاول بموجب محضر يوقّعه الطرفان، وتمكّن فنييه من دخول غرف المعدات وأسطح المباني على مدار الساعة.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "اعتماد الجدول، إبداء الملاحظات", kind: "obligation", by: "client", ref: "٣-٢", words: "تعتمد الجهة الجدول أو تبدي ملاحظاتها عليه خلال عشرة (١٠) أيام من استلامه، ولا يُعمل به قبل اعتماده.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "تقرير شهري", kind: "obligation", by: "supplier", ref: "٥-١", words: "يرفع المقاول إلى الجهة تقريراً شهرياً خلال الأيام الخمسة الأولى من كل شهر ميلادي، يبيّن أعمال الصيانة المنفذة والبلاغات الواردة وأزمنة الاستجابة لها وقطع الغيار المستخدمة.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "تقرير فني عن كل عطل طارئ", kind: "obligation", by: "supplier", ref: "٥-٢", words: "يقدّم المقاول تقريراً فنياً عن كل عطل طارئ خلال ثمانٍ وأربعين (٤٨) ساعة من إصلاحه، يبيّن سببه والإجراءات المتخذة لمنع تكراره.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "غرفة تخزين قطع الغيار", kind: "obligation", by: "client", ref: "٨-١", words: "توفّر الجهة للمقاول في الموقع غرفة لتخزين قطع الغيار والأدوات، ومكتباً للمهندس المشرف.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "تكاليف الكهرباء والمياه", kind: "obligation", by: "client", ref: "٨-٢", words: "تتحمّل الجهة تكاليف الكهرباء والمياه اللازمة لتشغيل الأنظمة.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "مشرف لمتابعة تنفيذ العقد", kind: "obligation", by: "client", ref: "٨-٤", words: "تعيّن الجهة مشرفاً من منسوبيها لمتابعة تنفيذ العقد واعتماد التقارير الشهرية، وتُبلغ المقاول باسمه كتابياً.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "حادث يقع في الموقع", kind: "obligation", by: "supplier", ref: "٩-١", words: "يلتزم المقاول بتعليمات السلامة المعتمدة لدى الجهة، ويبلغها بأي حادث يقع في الموقع خلال أربع وعشرين (٢٤) ساعة من وقوعه.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "سجلات الصيانة، كتيبات التشغيل، كلمات مرور", kind: "obligation", by: "supplier", ref: "١٠-٢", words: "يسلّم المقاول إلى الجهة عند انتهاء العقد سجلات الصيانة وكتيبات التشغيل وكلمات مرور نظام إدارة المباني.", of: "عقد صيانة وتشغيل أنظمة التكييف والتبريد", sector: "HVAC operation and maintenance" },
      { name: "برنامج تدريبي حضوري في إدارة المشاريع", kind: "scope", ref: "١-١", words: "يقدّم الطرف الثاني برنامجاً تدريبياً حضورياً في إدارة المشاريع لستين (٦٠) موظفاً من موظفي الطرف الأول في مدينة الواحة، على ثلاث مجموعات، مدة كل منها خمسة (٥) أيام تدريبية بواقع ست (٦) ساعات يومياً.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "اختبار تجريبي في نهاية كل مجموعة", kind: "scope", ref: "١-٢", words: "يشمل البرنامج اختباراً تجريبياً في نهاية كل مجموعة، ولا يشمل رسوم التسجيل في أي اختبار مهني خارجي.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "رسوم التسجيل في أي اختبار مهني خارجي", kind: "scope", out: 1, ref: "١-٢", words: "يشمل البرنامج اختباراً تجريبياً في نهاية كل مجموعة، ولا يشمل رسوم التسجيل في أي اختبار مهني خارجي.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "الخطة التدريبية التفصيلية", kind: "deliverable", on: "2027-01-31", ref: "٢-١", words: "يقدّم الطرف الثاني الخطة التدريبية التفصيلية في موعد أقصاه ٣١ يناير ٢٠٢٧، متضمنةً محاور البرنامج وجدوله الزمني وأسماء المدربين وسيرهم الذاتية.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "المادة التدريبية", kind: "deliverable", ref: "٢-٣", words: "يسلّم الطرف الثاني كل متدرب نسخة مطبوعة وأخرى إلكترونية من المادة التدريبية في اليوم الأول من مجموعته.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "تقرير حضور عن كل مجموعة", kind: "deliverable", ref: "٢-٤", words: "يسلّم الطرف الثاني تقرير حضور عن كل مجموعة خلال سبعة (٧) أيام من انتهائها، يبيّن نسب الحضور ونتائج الاختبار التجريبي وتقييم المتدربين للبرنامج.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "شهادة إتمام", kind: "deliverable", ref: "٢-٥", words: "يُصدر الطرف الثاني شهادة إتمام لكل متدرب حضر ما لا يقل عن ٨٠٪ من ساعات البرنامج.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "بدء المجموعة الأولى", kind: "milestone", on: "2027-03-07", ref: "٢-٢", words: "تبدأ المجموعة الأولى في ٧ مارس ٢٠٢٧، وتُنفّذ المجموعتان الثانية والثالثة وفق الجدول الوارد في الخطة التدريبية، على أن تنتهي جميع المجموعات في موعد أقصاه ٣٠ مايو ٢٠٢٧.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "انتهاء جميع المجموعات", kind: "milestone", on: "2027-05-30", ref: "٢-٢", words: "تبدأ المجموعة الأولى في ٧ مارس ٢٠٢٧، وتُنفّذ المجموعتان الثانية والثالثة وفق الجدول الوارد في الخطة التدريبية، على أن تنتهي جميع المجموعات في موعد أقصاه ٣٠ مايو ٢٠٢٧.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "حضور ما لا يقل عن ٨٠٪ من ساعات البرنامج", kind: "acceptance_criterion", ref: "٢-٥", words: "يُصدر الطرف الثاني شهادة إتمام لكل متدرب حضر ما لا يقل عن ٨٠٪ من ساعات البرنامج.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "اعتماد الخطة التدريبية", kind: "payment_term", ref: "٤-٢", words: "يصرف الطرف الأول ٤٠٪ من قيمة العقد بعد اعتماده الخطة التدريبية.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "انتهاء المجموعات الثلاث، تقارير الحضور، شهادات الإتمام", kind: "payment_term", ref: "٤-٣", words: "يصرف الطرف الأول ٦٠٪ من قيمة العقد بعد انتهاء المجموعات الثلاث وتسلّمه تقارير الحضور وشهادات الإتمام.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "استلام الفاتورة", kind: "payment_term", ref: "٤-٤", words: "تُصرف كل دفعة خلال ثلاثين (٣٠) يوماً من تاريخ استلام الطرف الأول الفاتورة.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "إنهاء العقد، قيمة المجموعات المنفذة", kind: "payment_term", ref: "٥-٤", words: "يجوز لأي من الطرفين إنهاء العقد بإشعار كتابي قبل ثلاثين (٣٠) يوماً، ويستحق الطرف الثاني في هذه الحالة قيمة المجموعات المنفذة فعلاً.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "ترشيح المتدربين، قوائم بأسمائهم", kind: "obligation", by: "client", ref: "٣-١", words: "يرشّح الطرف الأول المتدربين، ويرسل قوائم بأسمائهم إلى الطرف الثاني قبل بدء كل مجموعة بعشرة (١٠) أيام على الأقل.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "اعتماد الخطة التدريبية", kind: "obligation", by: "client", ref: "٤-٢", words: "يصرف الطرف الأول ٤٠٪ من قيمة العقد بعد اعتماده الخطة التدريبية.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "تقرير حضور عن كل مجموعة", kind: "obligation", by: "supplier", ref: "٢-٤", words: "يسلّم الطرف الثاني تقرير حضور عن كل مجموعة خلال سبعة (٧) أيام من انتهائها، يبيّن نسب الحضور ونتائج الاختبار التجريبي وتقييم المتدربين للبرنامج.", of: "عقد تقديم برنامج تدريبي في إدارة المشاريع", sector: "Staff training" },
      { name: "تنظيم مؤتمر الواحة السنوي للاستثمار وإدارته", kind: "scope", ref: "1-1", words: "يتولى المتعهد تنظيم مؤتمر الواحة السنوي للاستثمار وإدارته، ويُعقد المؤتمر في مدينة الواحة على مدى يومين ابتداءً من 18 نوفمبر 2027، بمشاركة لا تقل عن ثمانمئة (800) مشارك.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "حجز قاعة رئيسية، ثلاث قاعات للجلسات المصاحبة", kind: "scope", ref: "2-1", words: "يحجز المتعهد في أحد فنادق مدينة الواحة قاعة رئيسية تتسع لألف (1,000) شخص على الأقل، وثلاث قاعات للجلسات المصاحبة، بعد أن يعرض على الجهة خيارين على الأقل لتختار أحدهما.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "تجهيز القاعات بأنظمة الصوت", kind: "scope", ref: "2-3", words: "يجهّز المتعهد القاعات بأنظمة الصوت والإضاءة والشاشات، ويوفّر الترجمة الفورية بين العربية والإنجليزية في جميع الجلسات.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "الترجمة الفورية بين العربية والإنجليزية", kind: "scope", ref: "2-3", words: "يجهّز المتعهد القاعات بأنظمة الصوت والإضاءة والشاشات، ويوفّر الترجمة الفورية بين العربية والإنجليزية في جميع الجلسات.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "خدمات الضيافة طوال يومي المؤتمر", kind: "scope", ref: "3-3", words: "يقدّم المتعهد خدمات الضيافة طوال يومي المؤتمر بمستوى يليق بمكانته، وتشمل استراحتين وغداءً لجميع المشاركين في كل يوم.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "تكاليف سفر المتحدثين وإقامتهم", kind: "scope", out: 1, ref: "3-4", words: "تتحمّل الجهة تكاليف سفر المتحدثين وإقامتهم، ولا تدخل هذه التكاليف ضمن نطاق عمل المتعهد.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "تأكيد كتابي بحجز القاعات", kind: "deliverable", on: "2027-04-15", ref: "2-2", words: "يقدّم المتعهد إلى الجهة تأكيداً كتابياً من الفندق بحجز القاعات في موعد أقصاه 15 أبريل 2027.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "منصة إلكترونية لتسجيل المشاركين", kind: "deliverable", on: "2027-07-01", ref: "3-1", words: "يطوّر المتعهد منصة إلكترونية لتسجيل المشاركين باللغتين العربية والإنجليزية، ويطلقها في موعد أقصاه 1 يوليو 2027، على أن تتيح إصدار بطاقات الدخول إلكترونياً.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "التقرير الختامي", kind: "deliverable", ref: "5-1", words: "يسلّم المتعهد إلى الجهة تقريراً ختامياً خلال ثلاثين (30) يوماً من انتهاء المؤتمر، يتضمن أعداد الحضور الفعلية ونتائج استبانات الرضا وصور المؤتمر وتسجيلات الجلسات.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "بيانات المسجلين، تسجيلات الجلسات", kind: "deliverable", ref: "5-3", words: "تؤول إلى الجهة ملكية بيانات المسجلين وتسجيلات الجلسات، ويسلّمها المتعهد كاملة مع التقرير الختامي.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "استوفى جميع العناصر الواردة", kind: "acceptance_criterion", ref: "5-2", words: "تعتمد الجهة التقرير الختامي متى استوفى جميع العناصر الواردة في البند 5-1.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "انعقاد المؤتمر", kind: "milestone", on: "2027-11-18", ref: "1-1", words: "يتولى المتعهد تنظيم مؤتمر الواحة السنوي للاستثمار وإدارته، ويُعقد المؤتمر في مدينة الواحة على مدى يومين ابتداءً من 18 نوفمبر 2027، بمشاركة لا تقل عن ثمانمئة (800) مشارك.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "انعقاد المؤتمر", kind: "milestone", on: "2027-11-25", ref: "6-3", words: "تُصرف الدفعة الثانية، وقدرها 50% من قيمة العقد، بعد إطلاق منصة التسجيل، وذلك قبل موعد انعقاد المؤتمر في 25 نوفمبر 2027 بثلاثين (30) يوماً على الأقل.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "إطلاق منصة التسجيل", kind: "milestone", on: "2027-07-01", ref: "3-1", words: "يطوّر المتعهد منصة إلكترونية لتسجيل المشاركين باللغتين العربية والإنجليزية، ويطلقها في موعد أقصاه 1 يوليو 2027، على أن تتيح إصدار بطاقات الدخول إلكترونياً.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "تقديم تأكيد حجز القاعات", kind: "payment_term", ref: "6-2", words: "تُصرف الدفعة الأولى، وقدرها 20% من قيمة العقد، عند تقديم تأكيد حجز القاعات.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "إطلاق منصة التسجيل", kind: "payment_term", ref: "6-3", words: "تُصرف الدفعة الثانية، وقدرها 50% من قيمة العقد، بعد إطلاق منصة التسجيل، وذلك قبل موعد انعقاد المؤتمر في 25 نوفمبر 2027 بثلاثين (30) يوماً على الأقل.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "اعتماد الجهة للتقرير الختامي", kind: "payment_term", ref: "6-4", words: "تُصرف الدفعة الثالثة، وقدرها 30% من قيمة العقد، بعد اعتماد الجهة للتقرير الختامي.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "استلام الفاتورة", kind: "payment_term", ref: "6-5", words: "تصرف الجهة كل دفعة خلال خمسة وأربعين (45) يوماً من تاريخ استلام الفاتورة.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "إلغاء الجهة المؤتمر، التكاليف الفعلية", kind: "payment_term", ref: "7-3", words: "إذا ألغت الجهة المؤتمر قبل موعده بأقل من ستين (60) يوماً، تعوّض المتعهد عن التكاليف الفعلية التي تكبّدها ولا يمكن استردادها، بعد تقديم ما يثبتها.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "تقرير أسبوعي بأعداد المسجلين", kind: "obligation", by: "supplier", ref: "3-2", words: "يرفع المتعهد إلى الجهة تقريراً أسبوعياً بأعداد المسجلين، من تاريخ إطلاق المنصة حتى انعقاد المؤتمر.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "قائمة المتحدثين، برنامج الجلسات المعتمد", kind: "obligation", by: "client", ref: "4-1", words: "تزوّد الجهة المتعهد بقائمة المتحدثين وبرنامج الجلسات المعتمد في موعد أقصاه 31 مايو 2027.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "اعتماد التصاميم، المواد المطبوعة", kind: "obligation", by: "client", ref: "4-2", words: "تعتمد الجهة التصاميم والمواد المطبوعة أو تبدي ملاحظاتها عليها خلال خمسة (5) أيام عمل من استلامها.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "اختيار أحد الخيارين", kind: "obligation", by: "client", ref: "2-1", words: "يحجز المتعهد في أحد فنادق مدينة الواحة قاعة رئيسية تتسع لألف (1,000) شخص على الأقل، وثلاث قاعات للجلسات المصاحبة، بعد أن يعرض على الجهة خيارين على الأقل لتختار أحدهما.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "تعيين ممثل للتنسيق مع المتعهد", kind: "obligation", by: "client", ref: "4-3", words: "تعيّن الجهة ممثلاً عنها يتولى التنسيق مع المتعهد واتخاذ القرارات التشغيلية أثناء المؤتمر.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "تسليم بيانات المسجلين، تسجيلات الجلسات", kind: "obligation", by: "supplier", ref: "5-3", words: "تؤول إلى الجهة ملكية بيانات المسجلين وتسجيلات الجلسات، ويسلّمها المتعهد كاملة مع التقرير الختامي.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "ردّ جميع ما تسلّمه من دفعات", kind: "obligation", by: "supplier", ref: "7-2", words: "إذا ألغى المتعهد المؤتمر أو تعذّر انعقاده لسبب يعود إليه، يردّ إلى الجهة جميع ما تسلّمه من دفعات، وتُفرض عليه غرامة قدرها 15% من قيمة العقد.", of: "عقد تنظيم مؤتمر الواحة السنوي للاستثمار", sector: "Conference and events" },
      { name: "تطوير تطبيق جوال للهواتف الذكية", kind: "scope", ref: "١-١", words: "يطوّر مقدّم الخدمة تطبيقاً جوالاً للهواتف الذكية والأجهزة اللوحية، يتيح لمستفيدي الجهة تقديم الطلبات ومتابعتها وتحديث بياناتهم واستلام الإشعارات.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "لوحة تحكم إلكترونية لموظفي الجهة", kind: "scope", ref: "١-٢", words: "يطوّر مقدّم الخدمة لوحة تحكم إلكترونية يستخدمها موظفو الجهة لإدارة الطلبات والمحتوى واستخراج التقارير.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "ربط التطبيق بنظام إدارة المستفيدين", kind: "scope", ref: "١-٣", words: "يربط مقدّم الخدمة التطبيق بنظام إدارة المستفيدين القائم لدى الجهة عبر واجهات برمجية، تزوّده الجهة بمواصفاتها خلال خمسة عشر (١٥) يوماً من تاريخ بدء الأعمال.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "تطوير خدمات الدفع الإلكتروني", kind: "scope", out: 1, ref: "١-٤", words: "لا يشمل نطاق العمل تطوير خدمات الدفع الإلكتروني، وتُضاف عند الحاجة بأمر تغيير يتفق عليه الطرفان.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "استضافة التطبيق في مراكز بيانات داخل المملكة", kind: "scope", ref: "٣-١", words: "يستضيف مقدّم الخدمة التطبيق وقواعد بياناته في مراكز بيانات داخل المملكة العربية السعودية، ولا يجوز نقل بيانات المستفيدين أو معالجتها خارج المملكة.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "وثيقة المتطلبات والتصاميم الأولية", kind: "deliverable", ref: "٢-٢", words: "يسلّم مقدّم الخدمة وثيقة المتطلبات والتصاميم الأولية للواجهات خلال ثلاثين (٣٠) يوماً من تاريخ بدء الأعمال.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "وثيقة المتطلبات والتصاميم الأولية", kind: "deliverable", on: "2027-03-03", ref: "أ-٢", words: "يسلّم مقدّم الخدمة وثيقة المتطلبات والتصاميم الأولية في موعد أقصاه ٣ مارس ٢٠٢٧.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "النسخة التجريبية", kind: "deliverable", on: "2027-06-15", ref: "٢-٣", words: "يسلّم مقدّم الخدمة النسخة التجريبية من التطبيق ولوحة التحكم في موعد أقصاه ١٥ يونيو ٢٠٢٧.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "النسخة التجريبية", kind: "deliverable", on: "2027-06-30", ref: "أ-٣", words: "يسلّم مقدّم الخدمة النسخة التجريبية من التطبيق ولوحة التحكم في موعد أقصاه ٣٠ يونيو ٢٠٢٧.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "تقرير اختبار الاختراق", kind: "deliverable", ref: "٣-٢", words: "يُجري مقدّم الخدمة اختبار اختراق للتطبيق ولوحة التحكم قبل الإطلاق الرسمي، ويسلّم الجهة تقريراً بنتائجه وبمعالجة الثغرات المكتشفة.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "الشفرة المصدرية كاملة", kind: "deliverable", ref: "٥-٤", words: "يسلّم مقدّم الخدمة الشفرة المصدرية كاملة مع وثائق البناء والنشر عند الإطلاق الرسمي، ويسلّم شفرة كل تحديث لاحق خلال فترة الضمان.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "بدء الأعمال", kind: "milestone", on: "2027-02-01", ref: "٢-١", words: "تبدأ مدة التنفيذ في ١ فبراير ٢٠٢٧ بتوقيع محضر بدء الأعمال، ويُنفّذ المشروع وفق الجدول الزمني الوارد في الملحق (أ).", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "الإطلاق الرسمي", kind: "milestone", on: "2027-08-31", ref: "٢-٤", words: "يُطلق التطبيق رسمياً على متاجر التطبيقات في موعد أقصاه ٣١ أغسطس ٢٠٢٧.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "اختبارات القبول", kind: "milestone", on: "2027-07-01", ref: "أ-٤", words: "تُجري الجهة اختبارات القبول في الفترة من ١ يوليو ٢٠٢٧ إلى ٢٠ يوليو ٢٠٢٧.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "انتهاء فترة الضمان", kind: "milestone", on: "2028-08-31", ref: "أ-٦", words: "تنتهي فترة الضمان في ٣١ أغسطس ٢٠٢٨.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "اجتياز جميع حالات الاختبار دون ملاحظة من الفئة الحرجة أو العالية", kind: "acceptance_criterion", ref: "٤-٢", words: "يُعدّ التطبيق مقبولاً عند اجتيازه جميع حالات الاختبار الواردة في خطة الاختبار المعتمدة، دون أي ملاحظة من الفئة الحرجة أو العالية.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "اعتماد وثيقة المتطلبات", kind: "payment_term", ref: "٦-٢", words: "تُصرف قيمة العقد على ثلاث دفعات: ٢٠٪ عند اعتماد وثيقة المتطلبات، و٥٠٪ عند قبول النسخة التجريبية، و٣٠٪ عند الإطلاق الرسمي للتطبيق.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "قبول النسخة التجريبية", kind: "payment_term", ref: "٦-٢", words: "تُصرف قيمة العقد على ثلاث دفعات: ٢٠٪ عند اعتماد وثيقة المتطلبات، و٥٠٪ عند قبول النسخة التجريبية، و٣٠٪ عند الإطلاق الرسمي للتطبيق.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "الإطلاق الرسمي للتطبيق", kind: "payment_term", ref: "٦-٢", words: "تُصرف قيمة العقد على ثلاث دفعات: ٢٠٪ عند اعتماد وثيقة المتطلبات، و٥٠٪ عند قبول النسخة التجريبية، و٣٠٪ عند الإطلاق الرسمي للتطبيق.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "استلام الفاتورة", kind: "payment_term", ref: "٦-٣", words: "تصرف الجهة كل دفعة خلال ثلاثين (٣٠) يوماً من تاريخ استلام الفاتورة.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "مواصفات الواجهات البرمجية", kind: "obligation", by: "client", ref: "١-٣", words: "يربط مقدّم الخدمة التطبيق بنظام إدارة المستفيدين القائم لدى الجهة عبر واجهات برمجية، تزوّده الجهة بمواصفاتها خلال خمسة عشر (١٥) يوماً من تاريخ بدء الأعمال.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "استضافة التطبيق داخل المملكة، عدم نقل بيانات المستفيدين خارجها", kind: "obligation", by: "supplier", ref: "٣-١", words: "يستضيف مقدّم الخدمة التطبيق وقواعد بياناته في مراكز بيانات داخل المملكة العربية السعودية، ولا يجوز نقل بيانات المستفيدين أو معالجتها خارج المملكة.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "إجراء اختبار اختراق قبل الإطلاق الرسمي", kind: "obligation", by: "supplier", ref: "٣-٢", words: "يُجري مقدّم الخدمة اختبار اختراق للتطبيق ولوحة التحكم قبل الإطلاق الرسمي، ويسلّم الجهة تقريراً بنتائجه وبمعالجة الثغرات المكتشفة.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "حادث أمني يمس بيانات المستفيدين", kind: "obligation", by: "supplier", ref: "٣-٣", words: "يُخطر مقدّم الخدمة الجهة بأي حادث أمني يمس بيانات المستفيدين خلال أربع وعشرين (٢٤) ساعة من اكتشافه.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "اختبارات القبول على النسخة التجريبية", kind: "obligation", by: "client", ref: "٤-١", words: "تُجري الجهة اختبارات القبول على النسخة التجريبية خلال عشرين (٢٠) يوماً من استلامها، وتبلغ مقدّم الخدمة كتابياً بملاحظاتها.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "معالجة ملاحظات اختبارات القبول", kind: "obligation", by: "supplier", ref: "٤-٣", words: "يعالج مقدّم الخدمة ملاحظات اختبارات القبول خلال عشرة (١٠) أيام من إبلاغه بها.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "ضمان التطبيق، إصلاح أي عيب دون مقابل", kind: "obligation", by: "supplier", ref: "٥-١", words: "يضمن مقدّم الخدمة التطبيق ولوحة التحكم مدة اثني عشر (١٢) شهراً من تاريخ الإطلاق الرسمي، ويصلح خلالها أي عيب دون مقابل.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "بلاغات الأعطال الحرجة خلال فترة الضمان", kind: "obligation", by: "supplier", ref: "٥-٢", words: "يستجيب مقدّم الخدمة خلال فترة الضمان لبلاغات الأعطال الحرجة خلال أربع (٤) ساعات من تلقيها.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "تسليم الشفرة المصدرية", kind: "obligation", by: "supplier", ref: "٥-٤", words: "يسلّم مقدّم الخدمة الشفرة المصدرية كاملة مع وثائق البناء والنشر عند الإطلاق الرسمي، ويسلّم شفرة كل تحديث لاحق خلال فترة الضمان.", of: "عقد تطوير تطبيق جوال لخدمات المستفيدين", sector: "Mobile app development" },
      { name: "خدمات النظافة اليومية لجميع مرافق المستشفى", kind: "scope", ref: "1-1", words: "يقدّم المقاول خدمات النظافة اليومية لجميع مرافق المستشفى، وتشمل غرف التنويم والعيادات الخارجية وأقسام الطوارئ والعمليات والعناية المركزة والممرات ودورات المياه والساحات الخارجية.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "خدمات الإعاشة للمرضى المنومين", kind: "scope", ref: "1-2", words: "يقدّم المقاول خدمات الإعاشة للمرضى المنوّمين، وتشمل ثلاث وجبات رئيسية ووجبتين خفيفتين يومياً، وفق الحميات الغذائية التي يحددها أخصائيو التغذية في المستشفى.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "جمع النفايات الطبية من الأقسام", kind: "scope", ref: "1-3", words: "يجمع المقاول النفايات الطبية من الأقسام وينقلها إلى غرفة التخزين المؤقت داخل المستشفى، وفق إجراءات مكافحة العدوى المعتمدة.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "نقل النفايات الطبية إلى خارج المستشفى أو معالجتها", kind: "scope", out: 1, ref: "1-4", words: "لا يشمل نطاق الخدمات نقل النفايات الطبية إلى خارج المستشفى أو معالجتها.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "إعاشة موظفي المستشفى وزواره", kind: "scope", out: 1, ref: "1-5", words: "لا يشمل نطاق الخدمات إعاشة موظفي المستشفى وزواره.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "خطة التعبئة والتشغيل", kind: "deliverable", ref: "2-2", words: "يقدّم المقاول خطة التعبئة والتشغيل قبل تاريخ بدء الخدمات بثلاثين (30) يوماً على الأقل، متضمنةً قوائم العاملين وجداول المناوبات وخطة التدريب.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "تقرير الأداء الشهري", kind: "deliverable", ref: "9-1", words: "يقدّم المقاول تقرير الأداء الشهري خلال الأيام السبعة (7) الأولى من الشهر التالي، متضمناً نتائج مؤشرات الأداء وسجل الحضور والغياب والبلاغات وطريقة معالجتها.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "نتائج الفحوص المخبرية", kind: "deliverable", ref: "7-3", words: "يُجري المقاول شهرياً فحوصاً مخبرية لعينات من الطعام في مختبر معتمد، ويسلّم المستشفى نتائجها.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "بدء الخدمات، بدء مدة العقد", kind: "milestone", on: "2027-03-01", ref: "2-1", words: "مدة العقد ثلاث (3) سنوات ميلادية، تبدأ من تاريخ بدء الخدمات في 1 مارس 2027.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "نسبة الالتزام بجداول النظافة", kind: "acceptance_criterion", ref: "4-2", words: "لا تقل نسبة الالتزام بجداول النظافة في جولات التفتيش عن 95%.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "تنظيف المواقع الملوثة بالدم خلال ثلاثين دقيقة", kind: "acceptance_criterion", ref: "4-3", words: "تُنظّف المواقع الملوثة بالدم أو سوائل الجسم خلال ثلاثين (30) دقيقة من الإبلاغ.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "نسبة الوجبات المقدمة في مواعيدها المحددة", kind: "acceptance_criterion", ref: "4-4", words: "لا تقل نسبة الوجبات المقدّمة في مواعيدها المحددة عن 98% من إجمالي الوجبات.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "نتيجة استبانة رضا المرضى الشهرية", kind: "acceptance_criterion", ref: "4-5", words: "لا تقل نتيجة استبانة رضا المرضى الشهرية عن 85%.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "فاتورة شهرية مرفق بها تقرير الأداء الشهري", kind: "payment_term", amount: 115e4, ref: "8-1", words: "القيمة الإجمالية للعقد واحد وأربعون مليوناً وأربعمئة ألف (41,400,000) ريال سعودي، بواقع مليون ومئة وخمسين ألف (1,150,000) ريال شهرياً، شاملة ضريبة القيمة المضافة.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "استلام الفاتورة مستوفية", kind: "payment_term", ref: "8-3", words: "يصرف المستشفى قيمة الفاتورة خلال ستين (60) يوماً من تاريخ استلامها مستوفية.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "اعتماد خطة التعبئة والتشغيل", kind: "obligation", by: "client", ref: "2-3", words: "يعتمد المستشفى خطة التعبئة والتشغيل أو يبدي ملاحظاته عليها خلال عشرة (10) أيام من استلامها.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "عامل نظافة، ثلاث مناوبات", kind: "obligation", by: "supplier", ref: "3-1", words: "يوفّر المقاول ما لا يقل عن مئة وعشرين (120) عامل نظافة، موزعين على ثلاث مناوبات على مدار الساعة.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "طاقم إعاشة", kind: "obligation", by: "supplier", ref: "3-2", words: "يوفّر المقاول طاقم إعاشة لا يقل عن خمسة وعشرين (25) طاهياً ومساعداً، يشرف عليهم أخصائي تغذية مؤهل.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "مدير عقد متفرغ", kind: "obligation", by: "supplier", ref: "3-3", words: "يعيّن المقاول مدير عقد متفرغاً يقيم في مدينة الواحة، ومشرفاً لكل مناوبة.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "شهادات صحية سارية", kind: "obligation", by: "supplier", ref: "3-4", words: "يلتزم المقاول بأن يحمل جميع عامليه شهادات صحية سارية، وأن يجتازوا برنامج مكافحة العدوى المعتمد في المستشفى قبل مباشرة العمل.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "استبدال العامل المستبعد", kind: "obligation", by: "supplier", ref: "3-5", words: "يحق للمستشفى أن يطلب استبعاد أي عامل يخالف التعليمات أو تثبت عدم كفاءته، وعلى المقاول استبداله خلال ثلاثة (3) أيام من تاريخ الطلب.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "قياس أداء المقاول شهرياً", kind: "obligation", by: "client", ref: "4-1", words: "يقيس المستشفى أداء المقاول شهرياً وفق مؤشرات الأداء الرئيسية الواردة في هذه المادة، ويُعدّ بذلك تقرير تقييم يوقّعه ممثلا الطرفين.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "معدات النظافة وموادها", kind: "obligation", by: "supplier", ref: "6-1", words: "يوفّر المقاول على نفقته جميع معدات النظافة وموادها، على أن تكون المطهرات من الأنواع المعتمدة لدى إدارة مكافحة العدوى في المستشفى.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "مستودع لتخزين المواد", kind: "obligation", by: "client", ref: "6-2", words: "يخصّص المستشفى للمقاول مستودعاً داخل المستشفى لتخزين المواد والمعدات.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "استخدام المطبخ الرئيسي", kind: "obligation", by: "client", ref: "6-3", words: "يتيح المستشفى للمقاول استخدام المطبخ الرئيسي في المستشفى وتجهيزاته لإعداد الوجبات، ويتحمّل تكاليف الكهرباء والمياه والغاز.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "تكاليف الكهرباء والمياه والغاز", kind: "obligation", by: "client", ref: "6-3", words: "يتيح المستشفى للمقاول استخدام المطبخ الرئيسي في المستشفى وتجهيزاته لإعداد الوجبات، ويتحمّل تكاليف الكهرباء والمياه والغاز.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "صيانة معدات المطبخ", kind: "obligation", by: "supplier", ref: "6-4", words: "يتولى المقاول صيانة معدات المطبخ وأدواته طوال مدة العقد، ويستبدل ما يتلف منها خلال مدة معقولة.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "قائمة الطعام الدورية", kind: "obligation", by: "supplier", ref: "7-1", words: "يلتزم المقاول بقائمة الطعام الدورية الواردة في الملحق رقم (2)، ولا يجوز له تعديلها إلا بموافقة كتابية من قسم التغذية في المستشفى.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "مواعيد تقديم الوجبات", kind: "obligation", by: "supplier", ref: "7-2", words: "يقدّم المقاول الوجبات في المواعيد الآتية: الإفطار من الساعة 7:00 إلى 8:00 صباحاً، والغداء من 12:30 إلى 1:30 ظهراً، والعشاء من 6:30 إلى 7:30 مساءً.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "فحوص مخبرية لعينات من الطعام", kind: "obligation", by: "supplier", ref: "7-3", words: "يُجري المقاول شهرياً فحوصاً مخبرية لعينات من الطعام في مختبر معتمد، ويسلّم المستشفى نتائجها.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "تقرير الأداء الشهري", kind: "obligation", by: "supplier", ref: "9-1", words: "يقدّم المقاول تقرير الأداء الشهري خلال الأيام السبعة (7) الأولى من الشهر التالي، متضمناً نتائج مؤشرات الأداء وسجل الحضور والغياب والبلاغات وطريقة معالجتها.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "حادث يمس سلامة المرضى", kind: "obligation", by: "supplier", ref: "9-2", words: "يبلّغ المقاول المستشفى فوراً، وفي مدة لا تتجاوز ساعة واحدة، بأي حادث يمس سلامة المرضى أو العاملين.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "نسخ تعهدات السرية", kind: "obligation", by: "supplier", ref: "10-2", words: "يوقّع كل عامل قبل مباشرة العمل تعهداً بالمحافظة على السرية، ويسلّم المقاول نسخاً من هذه التعهدات إلى المستشفى.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "ضمان نهائي", kind: "obligation", by: "supplier", ref: "11-1", words: "يقدّم المقاول ضماناً نهائياً بنسبة 5% من القيمة الإجمالية للعقد خلال عشرة (10) أيام من تاريخ توقيعه، ويبقى سارياً حتى انتهاء العقد.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "الاستمرار في تقديم الخدمات بعد انتهاء العقد", kind: "obligation", by: "supplier", ref: "12-3", words: "يستمر المقاول، إذا طلب المستشفى ذلك، في تقديم الخدمات بعد انتهاء العقد أو إنهائه مدة لا تتجاوز ستين (60) يوماً بالأسعار نفسها، إلى حين تسلّم المتعاقد الجديد.", of: "عقد تقديم خدمات النظافة والإعاشة", sector: "Hospital cleaning and catering" },
      { name: "Host the warehouse management system on dedicated servers in the Dammam data centre", kind: "scope", ref: "1.1", words: "The Provider shall host the Customer's warehouse management system on dedicated servers in the Provider's Dammam data centre.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Migrate the existing system and data to the hosted environment", kind: "scope", ref: "1.2", words: "The Provider shall migrate the Customer's existing system and data from the Customer's premises to the hosted environment.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Back up all Customer data daily, keeping each backup thirty days", kind: "scope", ref: "1.3", words: "The Provider shall back up all Customer data daily and keep each backup for thirty (30) days.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Support for the warehouse management software itself", kind: "scope", out: 1, ref: "1.4", words: "Support for the warehouse management software itself is not part of the Services and remains with the software's vendor.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Migration plan", kind: "deliverable", ref: "2.2", words: "The Provider shall deliver a migration plan within ten (10) business days of the start date.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Migration complete", kind: "deliverable", on: "2027-06-30", ref: "2.3", words: "The migration shall be complete by 30 June 2027.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Monthly service report", kind: "deliverable", ref: "4.3", words: "The Provider shall send the Customer a service report every month.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Services start", kind: "milestone", on: "2027-04-01", ref: "2.1", words: "The Services start on 1 April 2027 and continue for thirty-six (36) months.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Migration complete", kind: "milestone", on: "2027-06-30", ref: "2.3", words: "The migration shall be complete by 30 June 2027.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Availability of 99.9% of each calendar month", kind: "acceptance_criterion", ref: "4.1", words: "The hosted environment shall be available 99.9% of each calendar month, measured as set out in Annex A.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Completion of the migration", kind: "payment_term", amount: 12e4, ref: "5.1", words: "The one-time migration fee is SAR 120,000, payable on completion of the migration.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Monthly hosting fee, invoiced monthly in advance", kind: "payment_term", amount: 38500, ref: "5.2", words: "The monthly hosting fee is SAR 38,500, invoiced monthly in advance.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Each invoice", kind: "payment_term", ref: "5.3", words: "The Customer shall pay each invoice within thirty (30) days of the invoice date.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Notify the Customer of any security incident affecting Customer data", kind: "obligation", by: "supplier", ref: "7.1", words: "The Provider shall notify the Customer of any security incident affecting Customer data within twelve (12) hours of detecting it.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Give remote access to the existing servers", kind: "obligation", by: "client", ref: "3.1", words: "The Customer shall give the Provider remote access to the existing servers within five (5) business days of the start date.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Approve or comment on the migration plan", kind: "obligation", by: "client", ref: "3.2", words: "The Customer shall approve or comment on the migration plan within five (5) business days of receiving it.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Return all Customer data in an agreed format", kind: "obligation", by: "supplier", ref: "8.2", words: "On ending, the Provider shall return all Customer data in an agreed format within fifteen (15) business days.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Give notice of planned maintenance", kind: "obligation", by: "supplier", ref: "A.2", words: "Planned maintenance takes place on Fridays between 01:00 and 05:00, with at least five (5) days' notice to the Customer.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Apply security patches promptly", kind: "obligation", by: "supplier", ref: "4.2", words: "The Provider shall apply security patches promptly.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Respond to priority 1 incidents", kind: "obligation", by: "supplier", ref: "A.3", words: "Priority 1 incidents are responded to within thirty (30) minutes, at any hour.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Respond to priority 2 incidents", kind: "obligation", by: "supplier", ref: "A.4", words: "Priority 2 incidents are responded to within four (4) hours during business hours.", of: "Managed hosting agreement", sector: "IT managed hosting" },
      { name: "Fit-out of Levels 21 and 22 of Sadaf Tower", kind: "scope", ref: "1.1", words: 'The Contractor shall carry out and complete the fit-out of Levels 21 and 22 of Sadaf Tower ("the Premises"), including the strip-out of existing finishes and new partitions, ceilings, flooring and decoration, in accordance with the Drawings and the Specification.', of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Mechanical, electrical and plumbing works within the Premises", kind: "scope", ref: "1.2", words: "The Works include the mechanical, electrical and plumbing works within the Premises, including the modification of the base-build air-conditioning, lighting, power and fire alarm systems to suit the new layout.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Reception desk, meeting room joinery and pantry fittings", kind: "scope", ref: "1.3", words: "The Works include the supply and installation of the reception desk, the meeting room joinery and the pantry fittings described in the Specification.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Obtaining the fit-out permit and civil defence approvals", kind: "scope", ref: "1.4", words: "The Works include obtaining the fit-out permit from the building management and the civil defence approvals required for the Works.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Loose furniture, audio-visual and IT network equipment", kind: "scope", out: 1, ref: "1.5", words: "Loose furniture, audio-visual equipment and IT network equipment are not part of the Works and will be supplied and installed by the Client's separate suppliers.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Commencement Date", kind: "milestone", on: "2027-02-01", ref: "2.1", words: "The Commencement Date is 1 February 2027. On that date the Client shall give the Contractor possession of the Premises.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Possession of the Premises and mobilisation", kind: "milestone", on: "2027-02-01", ref: "A.1", words: "Possession of the Premises and mobilisation: 1 February 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Practical Completion", kind: "milestone", on: "2027-05-31", ref: "2.2", words: 'The Contractor shall achieve Practical Completion of the Works by 31 May 2027 ("the Completion Date").', of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Partitions and ceiling framing complete", kind: "milestone", on: "2027-03-31", ref: "A.2", words: "Strip-out, partitions and ceiling framing complete: 31 March 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Mechanical, electrical and plumbing first fix complete", kind: "milestone", on: "2027-04-15", ref: "A.3", words: "Mechanical, electrical and plumbing first fix complete: 15 April 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Flooring, joinery and decoration complete", kind: "milestone", on: "2027-05-20", ref: "A.4", words: "Flooring, joinery and decoration complete: 20 May 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Testing and commissioning of all systems", kind: "milestone", ref: "A.5", words: "Testing and commissioning of all systems: 24 May 2027 to 7 June 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Practical Completion", kind: "milestone", on: "2027-06-14", ref: "A.6", words: "Practical Completion: 14 June 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Installation of the Client's furniture and IT equipment", kind: "milestone", ref: "A.7", words: "Installation of the Client's furniture and IT equipment by its separate suppliers: 15 June 2027 to 30 June 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "End of the Defects Liability Period", kind: "milestone", ref: "5.5", words: "The Defects Liability Period is twelve (12) months from the date of the Certificate of Practical Completion. The Contractor shall make good any defect notified during that period within fourteen (14) days of the notice.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Detailed construction programme", kind: "deliverable", ref: "2.3", words: "The Contractor shall submit a detailed construction programme, consistent with the Programme in Annex A, within fourteen (14) days of the Commencement Date.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Progress report", kind: "deliverable", ref: "2.4", words: "The Contractor shall submit a progress report every two weeks showing progress against the programme, the labour on site and any delays.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Shop drawings and material samples", kind: "deliverable", ref: "4.1", words: "The Contractor shall submit shop drawings and material samples for the Client's approval at least twenty-one (21) days before the related work is due to start.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Signed test certificates", kind: "deliverable", ref: "5.1", words: "Before Practical Completion, the Contractor shall test and commission the mechanical, electrical and fire alarm systems in the presence of the Client's Representative and hand over the signed test certificates.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "As-built drawings", kind: "deliverable", ref: "5.4", words: "The Contractor shall deliver the as-built drawings and the operation and maintenance manuals within twenty-eight (28) days after Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Operation and maintenance manuals", kind: "deliverable", ref: "5.4", words: "The Contractor shall deliver the as-built drawings and the operation and maintenance manuals within twenty-eight (28) days after Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Practical Completion of the Works", kind: "deliverable", on: "2027-05-31", ref: "2.2", words: 'The Contractor shall achieve Practical Completion of the Works by 31 May 2027 ("the Completion Date").', of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Practical Completion", kind: "deliverable", on: "2027-06-14", ref: "A.6", words: "Practical Completion: 14 June 2027.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Works complete except for minor defects that do not prevent occupation", kind: "acceptance_criterion", ref: "5.2", words: "Practical Completion is achieved when the Works are complete except for minor defects that do not prevent occupation, all systems have been tested and commissioned, and the civil defence completion certificate has been issued.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "All systems tested and commissioned", kind: "acceptance_criterion", ref: "5.2", words: "Practical Completion is achieved when the Works are complete except for minor defects that do not prevent occupation, all systems have been tested and commissioned, and the civil defence completion certificate has been issued.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Civil defence completion certificate issued", kind: "acceptance_criterion", ref: "5.2", words: "Practical Completion is achieved when the Works are complete except for minor defects that do not prevent occupation, all systems have been tested and commissioned, and the civil defence completion certificate has been issued.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Materials new and of the brands and grades named in the Specification", kind: "acceptance_criterion", ref: "4.3", words: "All materials shall be new and of the brands and grades named in the Specification. Any substitute requires the Client's prior written approval.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Contract Sum", kind: "payment_term", amount: 648e4, ref: "7.1", words: "The Contract Sum is AED 6,480,000 (six million four hundred and eighty thousand UAE dirhams), exclusive of value added tax. It is a fixed lump sum, adjusted only for instructed variations.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Advance payment against an advance payment guarantee", kind: "payment_term", ref: "7.2", words: "The Client shall pay an advance payment of ten per cent (10%) of the Contract Sum within fourteen (14) days after the Contractor provides an advance payment guarantee for the same amount.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Advance payment recovered from each interim payment", kind: "payment_term", ref: "7.3", words: "The advance payment shall be recovered by deducting ten per cent (10%) from each interim payment until it has been repaid in full.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Monthly application for interim payment", kind: "payment_term", ref: "7.4", words: "At the end of each month the Contractor shall submit an application for interim payment valuing the work completed and the materials delivered to the Premises.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Interim payment certificate", kind: "payment_term", ref: "7.6", words: "The Client shall pay the amount certified within thirty (30) days of the date of each interim payment certificate.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Retention from each interim payment", kind: "payment_term", ref: "7.7", words: "The Client shall retain five per cent (5%) of each interim payment as retention.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Half of the retention after the Certificate of Practical Completion", kind: "payment_term", ref: "7.8", words: "One half of the retention shall be released with the first payment after the Certificate of Practical Completion, and the balance at the end of the Defects Liability Period.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Balance of retention at end of Defects Liability Period", kind: "payment_term", ref: "7.8", words: "One half of the retention shall be released with the first payment after the Certificate of Practical Completion, and the balance at the end of the Defects Liability Period.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Give possession of the Premises", kind: "obligation", by: "client", ref: "2.1", words: "The Commencement Date is 1 February 2027. On that date the Client shall give the Contractor possession of the Premises.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Notice of any event that may delay Practical Completion", kind: "obligation", by: "supplier", ref: "2.5", words: "The Contractor shall give the Client written notice within seven (7) days of becoming aware of any event that may delay Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Respond to request for extension of the Completion Date", kind: "obligation", by: "client", ref: "2.6", words: "The Client's Representative shall respond to any request for an extension of the Completion Date within fourteen (14) days of receiving it.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Noisy works only between 18:00 and 06:00", kind: "obligation", by: "supplier", ref: "3.1", words: "Noisy works, including drilling and cutting, shall be carried out only between 18:00 and 06:00 on weekdays or at any time on Saturdays and Sundays, as the building management rules require.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Appoint a full-time site manager and health and safety officer", kind: "obligation", by: "supplier", ref: "3.2", words: "The Contractor shall appoint a full-time site manager and a health and safety officer for the duration of the Works, both subject to the Client's approval.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Keep the Premises clean and remove waste every day", kind: "obligation", by: "supplier", ref: "3.3", words: "The Contractor shall keep the Premises and the common areas it uses clean and shall remove waste from the building every day.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Temporary electricity and water at the Premises", kind: "obligation", by: "client", ref: "3.4", words: "The Client shall provide temporary electricity and water at the Premises free of charge from the Commencement Date until Practical Completion.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Approve or reject each submission", kind: "obligation", by: "client", ref: "4.2", words: "The Client shall approve or reject each submission within ten (10) days of receiving it, giving reasons for any rejection.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Materials new and of the brands and grades named in the Specification", kind: "obligation", by: "supplier", ref: "4.3", words: "All materials shall be new and of the brands and grades named in the Specification. Any substitute requires the Client's prior written approval.", of: "Office fit-out works contract", sector: "Construction: office fit-out" },
      { name: "Test and commission the systems in the presence of the Client's Representative", kind: "obligation", by: "supplier", ref: "5.1", words: "Before Practical Completion, the Contractor shall test and commission the mechanical, electrical and fire alarm systems in the presence of the Client's Representative and hand over the signed test certificates.", of: "Office fit-out works contract", sector: "Construction: office fit-out" }
    ]
  };

  // pages/workbench/src/register.mjs
  var PANEL = 432;
  var beside = (s) => env.size === "desktop" && s.record;
  var room = (s) => env.width - columns[env.size === "desktop" && env.rail ? "railed" : env.size].start - (beside(s) ? PANEL : 0) - 24;
  var open = (id, name) => `<button class="rn two" data-do="open:${id}" data-key="open:${id}">${nm(name)}</button>`;
  var text = (t) => t ? `<span class="two t-note">${nm(t)}</span>` : "";
  var KINDS = { scope: ["Scope", "النطاق", "Scope", "نطاق"], milestone: ["Milestones", "المعالم", "Milestone", "مَعلَم"], deliverable: ["Deliverables", "المُخرَجات", "Deliverable", "مُخرَج"], obligation: ["Duties", "الواجبات", "Duty", "واجب"], acceptance_criterion: ["Acceptance", "القبول", "Acceptance", "معيار قبول"], payment_term: ["Payments", "الدفعات", "Payment", "دفعة"], penalty: ["Penalties", "الغرامات", "Penalty", "غرامة"] };
  var kindOf = (t) => t.out ? L("Out of scope", "خارج النطاق") : L(KINDS[t.kind][2], KINDS[t.kind][3]);
  var western = (t) => t.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/٪/g, "%");
  var place = (ref) => {
    const p = western(ref).split(/[.-]/);
    return [/^\d/.test(p[0]) ? 0 : 1, /^\d/.test(p[0]) ? +p[0] : p[0].charCodeAt(0), parseFloat(p[1]) || 0];
  };
  var byClause = (a, b) => {
    const x = place(a.ref);
    const y = place(b.ref);
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  };
  var own = QAMAR.map((t, i) => ({ ...t, id: i + 1 }));
  var rows = (s) => s.many ? TERMS[env.lang].map((t, i) => ({ ...t, name: western(t.name), id: i + 1 })) : own;
  var SIDE = { client: () => L("Client", "العميل"), supplier: () => L("Supplier", "مزوّد الخدمة"), both: () => L("Both", "الطرفان") };
  var within = (s) => rows(s).filter((t) => (!s.side || t.by === s.side) && (!s.find || `${t.name} ${t.words}`.toLowerCase().includes(s.find.toLowerCase())));
  var kept = (s) => within(s).filter((t) => s.show === "all" || t.kind === s.show);
  var COIN = { SAR: "ريال", AED: "درهم إماراتي", KWD: "دينار كويتي", OMR: "ريال عُماني", USD: "دولار أمريكي" };
  var coin = (t) => t.words.match(/AED|KWD|OMR|USD/)?.[0] ?? "SAR";
  var sum = (t) => t.share ? L(`${percent(t.share)} of the fee`, `${percent(t.share)} من الأتعاب`) : coin(t) === "SAR" ? money(t.amount) : L(`${coin(t)} ${t.amount.toLocaleString("en-US")}`, `${t.amount.toLocaleString("en-US")} ${COIN[coin(t)]}`);
  var worth = (t) => t.amount ?? t.share;
  var val = { name: (t) => t.name, words: (t) => t.words, ref: null, kind: (t) => kindOf(t), by: (t) => t.by, on: (t) => t.on ?? (t.when ? "9" + t.when : void 0), amount: worth, of: (t) => t.of };
  var inOrder = (sort) => (a, b) => {
    const turn = sort.down ? -1 : 1;
    if (sort.key === "ref") return byClause(a, b) * turn;
    const x = val[sort.key](a);
    const y = val[sort.key](b);
    return (x === void 0) - (y === void 0) || (x < y ? -1 : x > y ? 1 : 0) * turn || byClause(a, b);
  };
  var groupsOf = (list3, key) => {
    const m = /* @__PURE__ */ new Map();
    for (const t of list3) m.set(t[key], [...m.get(t[key]) ?? [], t]);
    return [...m];
  };
  var purses = (list3) => {
    const paid = list3.filter((t) => t.amount);
    const m = /* @__PURE__ */ new Map();
    for (const t of paid) m.set(coin(t), [...m.get(coin(t)) ?? [], t]);
    const rest = list3.filter((t) => !worth(t));
    const shares = list3.filter((t) => t.share);
    return [...[...m].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).map(([k, l]) => ({ name: L(k, COIN[k]), rows: l })), ...shares.length ? [{ name: L("Shares of the fee", "حصص من الأتعاب"), rows: shares }] : [], ...rest.length ? [{ name: L("No amount stated", "بلا مبلغ مذكور"), rows: rest }] : []];
  };
  var terms = (s) => {
    const list3 = kept(s).sort(s.sort ? inOrder(s.sort) : byClause);
    if (!list3.length) return nothing(s);
    const mid = env.size === "tablet";
    const slim = beside(s);
    const pays = s.show === "payment_term";
    const bare2 = [!list3.some((t) => t.on || t.when) && "on", !list3.some((t) => t.by) && "by"].filter(Boolean);
    const gone = [...bare2, ...new Set(list3.map(kindOf)).size > 1 ? [] : ["kind"], ...s.side ? ["by"] : [], ...pays && list3.some(worth) && !slim ? [] : ["amount"], ...slim ? ["by", "on", "kind", "of"] : []];
    const cols = [{ key: "name", name: L("Term", "الشرط"), w: slim ? 226 : mid ? 236 : 264, grow: 0.7, pin: true, main: true, html: (t) => open(t.id, t.name) }, { key: "words", name: L("In the contract", "في نص العقد"), w: slim ? 280 : mid ? 260 : 340, grow: 1, html: (t) => text(t.words) }, { key: "ref", name: L("Clause", "البند"), w: 68, html: (t) => `<span class="num">${typed(western(t.ref))}</span>` }, { key: "kind", name: L("Kind", "النوع"), w: 106, html: kindOf }, { key: "by", name: L("Owed by", "على مَن"), w: L(90, 108), html: (t) => t.by ? SIDE[t.by]() : "" }, { key: "on", name: L("When", "الموعد"), w: s.many ? L(112, 132) : 176, grow: s.many ? 0 : 0.2, html: (t) => t.on ? `<span class="num">${date(t.on, true)}</span>` : t.when ? text(t.when) : "" }, { key: "amount", name: L("Amount", "المبلغ"), w: L(128, 164), end: true, html: (t) => worth(t) ? sum(t) : "" }, ...s.many && s.sort ? [{ key: "of", name: L("Contract", "العقد"), w: 236, html: (t) => text(t.of) }] : []].filter((c) => !gone.includes(c.key));
    const head = (name, n, key) => {
      const shut = s.shut?.includes(name);
      return `<button class="g-fold" data-do="fold:${name}" data-key="fold:${name}" aria-expanded="${!shut}">${icon(shut ? "CaretRightBold" : "CaretDownBold", { size: 12, flip: shut })}<b class="t-body b">${key ? name : nm(name)}</b></button><span class="t-note mute num">${n}</span>`;
    };
    const lit = (t) => ({ ...t, open: t.id === s.record });
    const some = (l, name) => s.shut?.includes(name) ? [] : l.map(lit);
    const groups = s.sort?.key === "amount" ? purses(list3).map((g) => ({ head: head(g.name, g.rows.length, 1), rows: some(g.rows, g.name) })) : s.sort || !s.many ? [{ rows: list3.map(lit) }] : groupsOf(list3, "of").map(([name, l]) => ({ head: head(name, l.length), rows: some(l, name) }));
    const foot = [emptyColumns(bare2.filter((k) => !(k === "by" && s.show !== "obligation")).map((k) => ({ on: L("dates", "المواعيد"), by: L("who owes it", "على مَن") })[k])), s.show === "all" && list3.some(worth) ? `${L("Amounts are shown with", "المبالغ ظاهرة مع")} ${act(L("Payments", "الدفعات"), "show:payment_term", { sm: true }).replace('data-key="show:payment_term"', 'data-key="foot:pay"')}` : ""].filter(Boolean).join(" ");
    return table({ label: L("Contract terms", "شروط العقد"), room: room(s), cols, pick: true, chosen: s.chosen, sort: s.sort, groups, foot });
  };
  var nothing = (s) => {
    const kind = s.show === "all" ? null : KINDS[s.show];
    const said = s.find ? L(`No term says <bdi>“${esc(s.find)}”</bdi>`, `لا يرد <bdi>«${esc(s.find)}»</bdi> في أي شرط`) : L(`No ${(kind?.[0] ?? "terms").toLowerCase()} are owed by the ${s.side}`, `لا ${s.side === "client" ? "شيء من هذا على العميل" : "شيء من هذا على مزوّد الخدمة"}`);
    return `<div class="none1"><p class="t-name">${said}</p>${s.find && s.show !== "all" ? `<p class="t-body mute">${L(`Looked in ${kind[0]} only`, `البحث في ${kind[1]} وحدها`)}</p>` : ""}<div class="acts" style="margin-top:8px">${s.find ? act(L("Clear the search", "مسح البحث"), "unfind") : act(L("Clear the filter", "إزالة التصفية"), "unside")}</div></div>`;
  };
  var RATE = { 3: ["possible", "محتمل"], 4: ["likely", "مرجّح"] };
  var HIT = { 3: ["moderate", "متوسط"], 4: ["major", "كبير"] };
  var past = (e) => e.past ? between(e.date, TODAY) : 0;
  var GROUPS = [["risk", "Risks", "المخاطر"], ["assumption", "Assumptions", "الافتراضات"], ["dependency", "Dependencies", "الاعتماديات"]];
  var FLAG = () => L("Needs attention", "بحاجة إلى انتباه");
  var rate = (e) => L(`${RATE[e.likely][0]}, ${HIT[e.impact][0]}`.replace(/^./, (c) => c.toUpperCase()), `${RATE[e.likely][1]}، ${HIT[e.impact][1]}`);
  var stateOf = (e) => e.past ? cell("late", `<b class="b latew">${L("Past its date", "فات موعده")}</b>`, L(`${days(past(e))} late`, `متأخر ${daysOf(past(e))}`)) : e.id === "R2" ? cell("open", L("Open", "مفتوح"), rate(e)) : cell("risk", FLAG(), e.likely ? rate(e) : L("No owner", "بلا مسؤول"));
  var SHOW = { all: () => true, late: (e) => e.past, owner: (e) => !e.by };
  var entries = (s) => s.show === "issue" ? [] : ENTRIES.filter((e) => (s.show === "all" || e.kind === s.show) && (!s.only || SHOW[s.only](e)));
  var drafted = (s) => ["all", "issue"].includes(s.show) && !s.only && !s.settled;
  var confirms = () => `<span class="cfm"><span class="t-note"><b class="b">${L("Issue", "مشكلة")}</b><span class="mute">${L(", drafted from Dana’s check-in", `، مسودة من متابعة · ${typed("Dana")}`)}</span></span><span class="acts">${act(L("Confirm", "تأكيد"), "confirm:1", { sm: true })}${act(L("Not this", "استبعاد"), "refuse:1", { sm: true })}</span></span>`;
  var log = (s) => {
    const mid = env.size === "tablet";
    const l = entries(s);
    const alone = l.every((e) => !e.by);
    const C = { name: { key: "name", name: L("Entry", "العنصر"), w: mid ? 270 : 330, grow: 1, pin: true, main: true, html: (e) => `<span class="lgn"><span class="t-small mute num">${e.id ?? deputyStone(16)}</span><button class="rn two" data-lines="3" data-do="open:${e.id ?? "draft"}" data-key="open:${e.id ?? "draft"}">${nm(e.name)}</button></span>` }, state: { key: "state", name: L("State", "الحالة"), w: 186, html: stateOf }, by: { key: "by", name: L("Owner", "المسؤول"), w: mid || alone ? 72 : 168, html: (e) => e.by ? mid ? faceOf(e.by) : person([e.by]) : `<span class="who one" role="img" aria-label="${L("Nobody yet", "بلا مسؤول")}">${nobody()}</span>` }, date: { key: "date", name: L("Date", "التاريخ"), w: 84, end: true, html: (e) => e.date ? shortDate(e.date) : "" } };
    const more2 = [["answer", L("Response", "الاستجابة"), 300], ["rests", L("What rests on it", "ما يعتمد عليه"), 220], ["sign", L("Early sign", "العلامة المبكرة"), 280], ["waits", L("Waiting for", "بانتظار"), 170]].filter(([k]) => l.some((e) => e[k])).map(([k, name, w]) => ({ key: k, name, w, grow: k === "answer" ? 0.9 : k === "rests" && !l.some((e) => e.answer) ? 0.9 : 0, plain: true, html: (e) => text(e[k]) }));
    const cols = [C.name, C.state, C.by, C.date, ...more2, ...l.some((e) => e.asks) ? [{ key: "asks", name: L("Who confirms", "من يؤكد"), w: 150, html: (e) => e.asks ? person([e.asks]) : "" }] : [], { key: "raised", name: L("Raised", "تاريخ الطرح"), w: 96, end: true, html: (e) => shortDate(e.raised) }];
    const groups = [...drafted(s) ? [{ head: `<b class="t-body b">${L("To confirm", "بانتظار التأكيد")}</b><span class="t-note mute num">1</span>`, rows: [{ ...DRAFTED, id: "draft", plain: DRAFTED.name, span: () => confirms() }].map((r) => ({ ...r, id: null })) }] : [], ...GROUPS.map(([k, en, ar]) => [L(en, ar), l.filter((e) => e.kind === k)]).filter(([, g]) => g.length).map(([name, g]) => ({ head: `<b class="t-body b">${name}</b><span class="t-note mute num">${g.length}</span>`, rows: g.map((e) => ({ ...e, plain: e.name })) }))];
    if (!groups.length) return `<div class="none1"><p class="t-name">${s.show === "issue" ? L("Nothing to confirm", "لا شيء بانتظار التأكيد") : L("No entry fits both filters", "لا عنصر يطابق التصفيتين")}</p><div class="acts" style="margin-top:8px">${act(L("Show the whole log", "عرض السجل كاملًا"), "whole")}</div></div>`;
    return table({ label: L("Risks, assumptions and dependencies", "المخاطر والافتراضات والاعتماديات"), room: room(s), cols, groups, tall: true, foot: s.show === "all" ? emptyColumns(L([["causes"], ["effects"], ["review dates"]], [["الأسباب"], ["الآثار"], ["مواعيد المراجعة"]]).map((c) => c[0])) : "" });
  };
  var list2 = (s) => {
    const l = kept(s).sort(byClause);
    if (!l.length) return nothing(s);
    const item2 = (t) => {
      const end = worth(t) ? sum(t) : t.on ? shortDate(t.on) : "";
      return `<li><button class="stk" data-do="open:${t.id}" data-key="open:${t.id}"><span class="grow"><span class="two t-body m5" data-lines="3">${nm(t.name)}</span><span class="t-note mute" style="display:block">${[`${L("Clause", "البند")} ${typed(western(t.ref))}`, s.show === "all" ? kindOf(t) : "", t.by && !s.side ? SIDE[t.by]() : "", !end && t.when && env.lang === "en" ? t.when.toLowerCase() : ""].filter(Boolean).join(" · ")}</span></span>${end ? `<span class="t-note m5 num nb">${end}</span>` : ""}</button></li>`;
    };
    return s.many ? groupsOf(l, "of").map(([name, g]) => `<section class="d-sec"><h2 class="t-name stick0">${nm(name)} <span class="t-note mute num">${g.length}</span></h2><ul class="rows">${g.map(item2).join("")}</ul></section>`).join("") : `<ul class="rows" style="padding-top:6px">${l.map(item2).join("")}</ul>`;
  };
  var logList = (s) => [...drafted(s) ? [["draft", L("To confirm", "بانتظار التأكيد"), [DRAFTED]]] : [], ...GROUPS.map(([k, en, ar]) => [k, L(en, ar), entries(s).filter((e) => e.kind === k)])].filter(([, , g]) => g.length).map(([k, name, g]) => `<section class="d-sec"><h2 class="t-name">${name} <span class="t-note mute num">${g.length}</span></h2><ul class="rows">${g.map((e) => `<li><button class="stk log1" data-do="open:${e.id ?? "draft"}" data-key="open:${e.id ?? "draft"}"><span class="grow"><span class="two t-body m5" data-lines="4">${nm(e.name)}</span>${k === "draft" ? `<span class="t-note" style="display:block"><b class="b">${L("Issue", "مشكلة")}</b><span class="mute">${L(", drafted from Dana’s check-in", `، مسودة من متابعة · ${typed("Dana")}`)}</span></span>` : `<span class="t-note log2">${stateOf(e)}${e.date ? `<span class="mute num nb">${shortDate(e.date)}</span>` : ""}</span>`}</span>${e.by ? faceOf(e.by) : `<span role="img" aria-label="${L("Nobody yet", "بلا مسؤول")}">${nobody()}</span>`}</button></li>`).join("")}</ul>${k === "draft" ? `<div class="acts" style="margin-top:6px">${act(L("Confirm", "تأكيد"), "confirm:1")}${act(L("Not this", "استبعاد"), "refuse:1")}</div>` : ""}</section>`).join("");
  var record = (s) => () => {
    const t = rows(s)[s.record - 1];
    const f = (k, v) => v ? `<div class="fld"><dt class="t-note mute">${k}</dt><dd class="t-body">${v}</dd></div>` : "";
    return panel2({ quiet: true, title: `${kindOf(t)}${L(", clause ", "، البند ")}${typed(western(t.ref))}`, body: `<h3 class="t-name">${nm(t.name)}</h3><blockquote class="quote0 t-body">${line(typed(`“${t.words}”`))}</blockquote><dl>${f(L("Owed by", "على مَن"), t.by && SIDE[t.by]())}${f(L("When", "الموعد"), t.on ? date(t.on, true) : t.when && nm(t.when))}${f(L("Amount", "المبلغ"), worth(t) && sum(t))}${f(L("Contract", "العقد"), nm(t.of))}</dl>`, foot: `<div class="acts">${act(L("Edit", "تعديل"), "edit")}${act(L("Open the contract at this clause", "فتح العقد عند هذا البند"), "clause")}</div>` });
  };
  var pick = (ic, w, to) => `<button class="pick" data-do="${to}" data-key="${to}">${icon(ic)}${w}</button>`;
  var bar2 = (s) => {
    const n = s.chosen.length;
    return footBar({ said: L(`${n} chosen`, `اختير ${count(n, [], ["شرط واحد", "شرطان", "شروط", "شرطًا", "شرط"])}`), acts: `${pick("LockSimple", L("Who can see them", "من يراها"), "sharing")}${pick("DownloadSimple", L("Export these", "تصدير المختار"), "export")}${tool("clear", "XBold", L("Let go", "إلغاء الاختيار"))}` });
  };
  var finder = (s) => `<label class="field find1">${icon("MagnifyingGlass")}<input name="find" data-key="findbox" value="${esc(s.find)}" autocomplete="off" aria-label="${L("Find in this table", "البحث في هذا الجدول")}" placeholder="${L("Find in this table", "البحث في هذا الجدول")}"><button class="sq tl" type="button" data-do="unfind" data-key="unfind" aria-label="${L("Close the search", "إغلاق البحث")}">${icon("XBold", { size: 14 })}</button></label>`;
  var register_default = {
    title: ["Contract terms", "شروط العقد"],
    frame: (s) => s.many ? { space: "plan", sub: "contract", project: "sample" } : { space: "plan", sub: s.log ? "risks" : "contract" },
    bare: true,
    state: (o) => {
      const many = ["many", "manyowed", "chosen"].includes(o.state);
      return { many, log: o.state === "log", show: { owed: "obligation", chosen: "payment_term", record: "obligation", pay: "payment_term" }[o.state] ?? "all", side: ["owed", "manyowed"].includes(o.state) ? "client" : null, sort: ["chosen", "pay"].includes(o.state) ? { key: "amount", down: true } : null, find: o.state === "none" ? "insurance" : "", finding: o.state === "none", chosen: [], record: o.state === "record" ? 14 : null, only: null, settled: false, want: o.state };
    },
    render(s) {
      if (s.want === "chosen") {
        const l = purses(kept(s).sort(inOrder(s.sort)))[0].rows;
        s.chosen = l.slice(0, 3).map((t) => t.id);
      }
      s.want = null;
      if (s.record && !s.panel && s.opened) s.record = null;
      s.opened = !!s.record;
      const all = rows(s);
      const now = within(s);
      const small = phone();
      const tally = (k) => now.filter((t) => t.kind === k).length;
      const kinds = s.log ? [["all", L("All", "الكل"), 6], ...GROUPS.map(([k, en, ar]) => [k, L(en, ar), ENTRIES.filter((e) => e.kind === k).length])] : [["all", L("All", "الكل"), now.length || "0"], ...Object.entries(KINDS).map(([k, [en, ar]]) => [k, L(en, ar), tally(k) || (s.show === k ? "0" : 0)])];
      const filters = s.log ? [{ name: L("Past their date", "ما فات موعده"), to: "only:late", on: s.only === "late" }, { name: L("No owner", "بلا مسؤول"), to: "only:owner", on: s.only === "owner" }] : [{ name: L("Owed by the client", "على العميل"), to: "side:client", on: s.side === "client" }, { name: L("Owed by the supplier", "على مزوّد الخدمة"), to: "side:supplier", on: s.side === "supplier" }, null, { name: L("Has a date", "له تاريخ") }, { name: L("Out of scope", "خارج النطاق") }];
      const using = filters.find((f) => f?.on);
      const chip = using ? `<span class="chip"><button data-menu="${small ? "more" : "filter"}" data-key="filter" aria-haspopup="menu" aria-expanded="false">${icon("FunnelSimple")}${using.name}</button><button data-do="unside" data-key="unside" aria-label="${L(`Remove the filter: ${using.name}`, `إزالة التصفية: ${using.name}`)}">${icon("XBold", { size: 14 })}</button></span>` : "";
      const back = tool("back", "CaretLeftBold", s.log ? L("Back to Risks and issues", "العودة إلى المخاطر والمشكلات") : L("Back to the contract", "العودة إلى العقد"), { flip: true });
      const slim = beside(s);
      const waits = s.log && !s.settled;
      const confirmTab = waits && !small ? `<span class="apart">${words2("show", [["issue", L("To confirm", "بانتظار التأكيد"), 1]], s.show, { label: L("Drafted", "مسودات") })}</span>` : "";
      return bench(this.frame(s), {
        cls: slim ? "paned" : small ? "tall1" : "",
        line: { before: back, name: s.log ? L("Risks and issues", "المخاطر والمشكلات") : L("Contract terms", "شروط العقد"), count: slim ? "" : s.log ? L(`6 in the log${waits ? ", 1 to confirm" : ""}`, `6 في السجل${waits ? "، وواحدة بانتظار التأكيد" : ""}`) : now.length === all.length ? s.many ? L(`${all.length} from six contracts`, `${all.length} شرط من 7 عقود`) : L("33 from the signed contract", "33 شرطًا من العقد الموقّع") : L(`${now.length} of ${all.length}`, `${now.length} من ${all.length}`), end: `${small && !s.log ? tool("finding", "MagnifyingGlass", L("Find in this table", "البحث في هذا الجدول")) : ""}${tool("more", "DotsThreeBold", L("More", "المزيد"), { menu: "more" })}${small ? tool("add", "PlusBold", s.log ? L("Add to the log", "إضافة إلى السجل") : L("Add a term", "إضافة شرط")) : slim ? "" : (s.chosen.length ? second : go)(s.log ? L("Add", "إضافة") : L("Add a term", "إضافة شرط"), "add")}` },
        row: `${small && s.finding ? finder(s) : ""}${words2("show", kinds, s.show, { label: L("Kind", "النوع"), cls: env.size === "desktop" && !slim ? "" : "slide" })}${confirmTab}${small ? chip : slim ? "" : `<span class="at-end${env.size === "tablet" ? " both" : ""}">${s.finding ? finder(s) : s.log ? "" : tool("finding", "MagnifyingGlass", L("Find in this table", "البحث في هذا الجدول"), { keys: "Control+F" })}${chip || drop("filter", L("Filter", "تصفية"), { icon: "FunnelSimple" })}${drop("cols", L("Columns", "الأعمدة"), { icon: "SlidersHorizontal" })}</span>`}`,
        body: small ? s.log ? logList(s) : list2(s) : s.log ? log(s) : terms(s),
        foot: s.chosen.length && !small && !slim ? bar2(s) : "",
        menus: menu("more", [...small ? [...filters, null] : [], { name: L("Export", "تصدير"), icon: "DownloadSimple", note: L("Excel, Word or PDF", "Excel أو Word أو PDF") }]) + menu("filter", filters) + menu("cols", (s.log ? [L("State", "الحالة"), L("Owner", "المسؤول"), L("Date", "التاريخ"), L("Response", "الاستجابة"), L("What rests on it", "ما يعتمد عليه"), L("Early sign", "العلامة المبكرة"), L("Who confirms", "من يؤكد")] : [L("In the contract", "في نص العقد"), L("Clause", "البند"), L("Kind", "النوع"), L("Owed by", "على مَن"), L("When", "الموعد")]).map((name) => ({ name, on: true })))
      });
    },
    opens: (s) => s.record ? record(s) : null,
    after(s) {
      const name = s.log ? L("Risks and issues, full table", "المخاطر والمشكلات، الجدول الكامل") : L("Contract terms", "شروط العقد");
      named(name, s.many ? "sample" : void 0);
      slides();
      if (phone()) return;
      keepPlace(s, s.record ? (el) => {
        const r = el.querySelector("tr.open");
        return r && r.offsetTop + r.offsetHeight > el.clientHeight ? [0, r.offsetTop - 120] : null;
      } : void 0);
      edges();
    },
    listen: { input: (e, a) => {
      if (e.target.name !== "find") return;
      a.state.find = e.target.value;
      a.state.place = null;
      a.render();
      const i = document.querySelector("[name=find]");
      i?.focus({ preventScroll: true });
      i?.setSelectionRange(i.value.length, i.value.length);
      a.tell(L(`${kept(a.state).length} shown`, `المعروض ${kept(a.state).length}`));
    } },
    on: {
      show: (v, a) => {
        a.state.show = v;
        a.state.place = null;
        if (v !== "payment_term" && a.state.sort?.key === "amount") a.state.sort = null;
        a.render();
        const n = a.state.log ? entries(a.state).length + (drafted(a.state) ? 1 : 0) : kept(a.state).length;
        a.tell(L(`${n} shown`, `المعروض ${n}`));
      },
      side: (v, a) => {
        a.state.side = v;
        a.state.place = null;
        a.render();
        a.tell(L(`${kept(a.state).length} shown`, `المعروض ${kept(a.state).length}`));
      },
      only: (v, a) => {
        a.state.only = v;
        a.render();
        a.tell(L(`${entries(a.state).length} shown`, `المعروض ${entries(a.state).length}`));
      },
      unside: (_, a) => {
        a.state.side = null;
        a.state.only = null;
        a.render();
        a.land("filter");
      },
      whole: (_, a) => {
        a.state.show = "all";
        a.state.only = null;
        a.render();
        a.land("show:all");
      },
      finding: (_, a) => {
        a.state.finding = true;
        a.render();
        document.querySelector("[name=find]")?.focus();
      },
      unfind: (_, a) => {
        a.state.find = "";
        a.state.finding = false;
        a.render();
        a.land("finding");
      },
      confirm: (_, a) => {
        a.state.settled = true;
        if (a.state.show === "issue") a.state.show = "all";
        a.render();
        a.land("show:all");
        a.tell(L("Added to the log as an issue", "أُضيف إلى السجل كمشكلة"));
      },
      refuse: (_, a) => {
        a.state.settled = true;
        if (a.state.show === "issue") a.state.show = "all";
        a.render();
        a.land("show:all");
        a.tell(L("Set aside", "استُبعد"));
      },
      sort: (k, a) => {
        const o = a.state.sort;
        a.state.sort = o?.key !== k ? { key: k, down: k === "amount" } : o.down === (k === "amount") ? { key: k, down: !o.down } : null;
        a.render();
      },
      choose: (id, a) => {
        const c = a.state.chosen;
        a.state.chosen = c.includes(+id) ? c.filter((x) => x !== +id) : [...c, +id];
        a.render();
      },
      clear: (_, a) => {
        a.state.chosen = [];
        a.render();
      },
      fold: (n, a) => {
        const c = a.state.shut ?? [];
        a.state.shut = c.includes(n) ? c.filter((x) => x !== n) : [...c, n];
        a.render();
      },
      open: (id, a, el) => {
        if (a.state.log) return;
        a.state.record = +id;
        a.state.opened = true;
        a.state.panel = record(a.state);
        a.render();
        a.open(a.state.panel, el);
      }
    }
  };

  // kit/lib/measure.mjs
  function kaf(root) {
    if (env.rtl) for (const el of root.querySelectorAll(".t-lead>span,h2:not(.t-lead),h3")) el.style.textIndent = /^ك/.test(el.textContent.trim()) ? ".14em" : "";
  }
  function dots2(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walk.nextNode()) if (walk.currentNode.data.includes(" · ") && !walk.currentNode.parentElement.closest(".sep,.sr")) found.push(walk.currentNode);
    for (const n of found) {
      const f = document.createDocumentFragment();
      n.data.split(" · ").forEach((part, i) => {
        if (i) {
          const s = document.createElement("span");
          s.className = "sep";
          s.textContent = " · ";
          f.append(s);
        }
        if (part) f.append(part);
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
      const plain = String(words3).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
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
      const choice = at2.rail ? "1" : kept2.get();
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
      const src = t.closest("[data-src]");
      if (src) {
        closeMenus();
        pressed = src;
        document.body.insertAdjacentHTML("beforeend", clauseCard(src.dataset.src));
        const c = document.querySelector(".clip");
        place2(c, src);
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
  run(register_default);
})();
