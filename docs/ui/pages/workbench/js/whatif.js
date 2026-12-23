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
  var month = (m, short2 = true) => (env.lang === "ar" ? MONTHS.ar : short2 ? MONTHS.short : MONTHS.en)[m];
  var date = (s, short2 = false) => {
    const [y, m, d] = s.split("-").map(Number);
    return `${d} ${month(m - 1, short2)}${y === 2027 ? "" : ` ${y}`}`;
  };
  var shortDate = (s) => date(s, true);
  var count = (n, en, ar) => {
    if (env.lang === "en") return `${n} ${n === 1 ? en[0] : en[1]}`;
    const r = n % 100;
    const [one2, two, few, many2, other = many2] = ar;
    return n === 1 ? one2 : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few : r >= 11 ? many2 : other}`;
  };
  var days = (n) => count(n, ["day", "days"], ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"]);
  var daysOf = (n) => count(n, ["day", "days"], ["يومًا واحدًا", "يومين", "أيام", "يومًا", "يوم"]);
  var byDays = (n) => n === 1 ? "بيوم واحد" : n === 2 ? "بيومين" : `بـ${daysOf(n)}`;
  var lateWords = (n, other) => {
    if (other !== void 0 && other !== n) return n <= 0 ? L("meets both dates", "ضمن الموعدين كليهما") : other <= 0 ? L(`up to ${days(n)} late`, `متأخر حتى ${daysOf(n)}`) : L(`${other} or ${days(n)} late`, `متأخر ${other <= 2 ? daysOf(other) : other} أو ${daysOf(n)}`);
    return n === 0 ? L("on its date", "في موعده") : n < 0 ? L(`${days(-n)} early`, `قبل موعده ${byDays(-n)}`) : L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
  };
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
  var icon = (name2, { size = 20, flip = false, cls = "" } = {}) => `<svg class="ic ${flip ? "flip" : ""} ${cls}" width="${size}" height="${size}" viewBox="0 0 256 256" aria-hidden="true"><path d="${icons[name2]}"/></svg>`;
  var deputyStone = (w = 18) => `<svg width="${w}" height="${(w * 0.61).toFixed(1)}" viewBox="36.5 11.3 35 21.3" aria-hidden="true"><path fill="#FF5F1A" d="M70.94 20.52C70.39 14.34 64.98 11 54.82 11.89C44.66 12.78 36.52 17.31 37.06 23.48C37.67 30.46 42.34 33.06 54.87 31.96C67.4 30.87 71.55 27.49 70.94 20.52Z"/></svg>`;
  var attrs = (o) => Object.entries(o).filter(([, v]) => v !== void 0 && v !== null && v !== false).map(([k, v]) => ` ${k}="${v === true ? "" : v}"`).join("");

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
  var clauseCard = (key) => {
    const [where, text, note] = CLAUSES[key];
    const own = typeof where === "function";
    const place = own ? where() : typed(where);
    const end = key === "lesson" ? `<div class="acts" style="margin-top:6px">${[["Useful", "مفيد"], ["Make it a risk", "تحويله إلى خطر"], ["Not for this project", "لا يناسب هذا المشروع"]].map(([e, a]) => act(L(e, a), "none", { sm: true })).join("")}</div>` : own ? act(L("Open the dependency", "فتح الاعتمادية"), "#", { sm: true }) : act(L("Open the document", "فتح المستند"), "#", { sm: true });
    return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key).replace(/<[^>]+>/g, "")}"><p class="t-small mute">${words(key)} · ${place}</p><p class="quote${env.rtl ? " line" : ""}" lang="en" dir="ltr" style="margin-top:8px">${text}</p>${note ? `<p class="t-note mute" style="margin-top:8px">${note()}</p>` : ""}${end}</div>`;
  };
  var caret = () => icon("CaretRightBold", { size: 14, flip: true, cls: "car" });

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
      for (const [name2, t] of Object.entries(type)) for (const lang of ["en", "ar"]) {
        const [fs, lh, track] = t[lang][size];
        out += `:where(html[data-size=${size}][lang=${lang}]) .t-${name2}{font-size:${rem(fs, t.grow)};line-height:${rem(lh, t.grow)};letter-spacing:${track}em;font-weight:${t.weight}}
`;
      }
    }
    return out;
  }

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
  var f = (n) => Number(n.toFixed(2));
  var path = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.cap ? ` stroke-linecap="${o.cap}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.join ? ` stroke-linejoin="${o.join}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}${o.id ? ` data-id="${o.id}"` : ""}${o.tag ? ` ${o.tag}` : ""}/>`;
  var hline = (a, b, y, o) => path(`M${f(a)} ${f(y)}H${f(b)}`, o);
  var vline = (x, a, b, o) => path(`M${f(x)} ${f(a)}V${f(b)}`, o);
  var rect = (x, y, w, h, r, o = {}) => `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(0, w))}" height="${f(h)}" rx="${r}" fill="${o.fill ?? "none"}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ""}${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}/>`;
  var label = (s, y, html, { w = 160, a = "start", cls = "", id, lane: lane2, mid, silent, lands, tag } = {}) => {
    const left = a === "mid" ? s - w / 2 : a === "end" ? s - w : s;
    const kind = [a !== "start" && `at-${a}`, mid && "midway", lands && "lands", cls].filter(Boolean).join(" ");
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
  var diamond = (x, y, r) => {
    const q = r * 0.26;
    const n = (v) => v.toFixed(2);
    return `M${n(x - q)} ${n(y - r + q)}Q${n(x)} ${n(y - r - q * 0.2)} ${n(x + q)} ${n(y - r + q)}L${n(x + r - q)} ${n(y - q)}Q${n(x + r + q * 0.2)} ${n(y)} ${n(x + r - q)} ${n(y + q)}L${n(x + q)} ${n(y + r - q)}Q${n(x)} ${n(y + r + q * 0.2)} ${n(x - q)} ${n(y + r - q)}L${n(x - r + q)} ${n(y + q)}Q${n(x - r - q * 0.2)} ${n(y)} ${n(x - r + q)} ${n(y - q)}Z`;
  };
  var corners = (x, y, r) => {
    const q = r * 0.13;
    const g = r * 0.27;
    const n = (v) => v.toFixed(2);
    const at3 = (a, b) => `${n(x + a)} ${n(y + b)}`;
    const far = (r - g) / 2;
    const near = r - far;
    return `M${at3(-far, -near)}L${at3(-q, -r + q)}Q${at3(0, -r - q * 0.1)} ${at3(q, -r + q)}L${at3(far, -near)}M${at3(near, -far)}L${at3(r - q, -q)}Q${at3(r + q * 0.1, 0)} ${at3(r - q, q)}L${at3(near, far)}M${at3(far, near)}L${at3(q, r - q)}Q${at3(0, r + q * 0.1)} ${at3(-q, r - q)}L${at3(-far, near)}M${at3(-near, far)}L${at3(-r + q, q)}Q${at3(-r - q * 0.1, 0)} ${at3(-r + q, -q)}L${at3(-near, -far)}`;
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
  var at = (name2) => WORK.find((r) => r[0] === name2);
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
    ...[...HELD.main, ...HELD.after, ...HELD.document].filter(([, on]) => on > TODAY && on <= "2027-03-24").map(([name2, on]) => ({ on, name: name2 }))
  ];

  // kit/parts/panel.mjs
  var panel = ({ title, mark = "", body, foot = "" }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === "desktop" ? "" : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L("Close", "إغلاق")}">${icon("XBold", { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>`;
  var FOLD = 10;
  var item = ({ name: name2, note, end, state, plain }, i) => `<li${i >= FOLD ? " hidden" : ""} data-name="${plain ?? name2.replace(/<[^>]+>/g, "")}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ""}<span class="grow"><span class="m5" style="display:block">${name2}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ""}</span>${end ? `<span class="t-note end">${end}</span>` : ""}</a></li>`;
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
  function frame2(given, body) {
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
    html = html.replace(/href="(today|plan|rehearsal|risks|report)\.html/g, 'href="../$1.html').replace(/<a href="[^"]*"( class="sub[^"]*"[^>]*)>([^<]+)<\/a>/g, (all, rest2, name2) => {
      const to = MINE[name2.replaceAll("&nbsp;", " ")];
      if (!to) return all;
      const [file, state] = to.split("+");
      const kept2 = location.hash.slice(1).split(",").filter((x) => x && !x.startsWith("state="));
      return `<a href="${file}.html#${[...kept2, state && `state=${state}`].filter(Boolean).join(",")}"${rest2}>${name2}</a>`;
    });
    return html.replace("@@page@@", () => body);
  }
  var words2 = (name2, items, on, o = {}) => `<div class="seg${o.cls ? ` ${o.cls}` : ""}" role="group" aria-label="${o.label}">${items.filter(([, , n]) => n !== 0).map(([id, w, n, tone]) => `<button aria-pressed="${on === id}" data-do="${name2}:${id}" data-key="${name2}:${id}"><span>${w}${n === void 0 ? "" : `<i class="n num${tone ? ` ${tone}` : ""}">${n}</i>`}</span></button>`).join("")}</div>`;
  var either = (name2, items, on, label2) => `<div class="either" role="group" aria-label="${label2}">${items.map(([id, w]) => `<button aria-pressed="${on === id}" data-do="${name2}:${id}" data-key="${name2}:${id}">${w}</button>`).join("")}</div>`;
  var tool = (name2, ic, said, o = {}) => `<button class="sq tl"${attrs({ "data-do": o.menu ? null : name2, "data-menu": o.menu, "aria-haspopup": o.menu ? "menu" : null, "aria-expanded": o.menu ? "false" : null, "data-key": name2, "aria-label": said, title: said, "aria-disabled": o.off ? "true" : null, "aria-pressed": o.on === void 0 ? null : String(o.on), "aria-keyshortcuts": o.keys })}>${icon(ic, { flip: o.flip })}</button>`;
  var drop = (id, w, o = {}) => `<button class="drop${o.on ? " on" : ""}" data-menu="${id}" data-key="${id}" aria-haspopup="menu" aria-expanded="false">${o.icon ? icon(o.icon) : ""}<span>${w}</span>${icon("CaretDownBold", { size: 12 })}</button>`;
  var menu = (id, items) => `<div class="menu" id="${id}" role="menu" hidden>${items.map((i) => i ? `<button role="${i.on === void 0 ? "menuitem" : "menuitemradio"}"${attrs({ "data-do": i.to ?? "none", "aria-checked": i.on === void 0 ? null : String(i.on), "aria-disabled": i.off ? "true" : null })}>${i.icon ? icon(i.icon, { flip: i.flip }) : ""}<span class="mw">${i.name}${i.note ? `<small>${i.note}</small>` : ""}</span>${i.on ? icon("CheckBold", { size: 14, cls: "end" }) : ""}</button>` : "<hr>").join("")}</div>`;
  function bench(p, { line: line2, row, body, foot = "", menus: menus2 = "", flow, cls = "" }) {
    const small = phone();
    const head = `<header class="wb-line">${line2.before ?? ""}<h1 class="${small ? "t-title" : "t-name"}" tabindex="-1">${line2.name}</h1>${line2.count ? `<span class="wb-n t-note mute">${line2.count}</span>` : ""}${line2.views && !small ? line2.views : ""}${line2.end ? `<div class="wb-end">${line2.end}</div>` : ""}</header>${line2.views && small ? line2.views : ""}`;
    return frame2(p, `<div class="wb${flow ? " flow" : ""}${foot ? " footed" : ""} ${cls}">${head}${row ? `<div class="wb-row">${row}</div>` : ""}<div class="wb-tool" data-tool>${body}</div>${foot ? `<div class="wb-foot" role="region" aria-label="${L("What waits for a decision", "ما ينتظر قرارًا")}">${foot}</div>` : ""}</div>${menus2}`);
  }
  var footBar = ({ said, note = "", acts }) => `<div class="bar0"><div class="words"><p class="t-body b">${said}</p>${note ? `<p class="t-note mute">${note}</p>` : ""}</div><div class="acts">${acts}</div></div>`;
  var keepPlace = (state, to) => {
    const el = document.querySelector("[data-tool]");
    if (!el) return;
    const at3 = state.place ?? to?.(el);
    if (at3) {
      el.scrollLeft = at3[0];
      el.scrollTop = at3[1];
    }
    el.addEventListener("scroll", () => {
      state.place = [el.scrollLeft, el.scrollTop];
    }, { passive: true });
  };
  var named = (words22, project) => {
    document.title = `${words22} · ${project === "wadi" ? NAME2 : project === "sample" ? SAMPLE : NAME} · Almodeer`;
  };
  var panel2 = (o) => panel(o).replace(o.quiet ? '<h2 class="t-name"' : "\0", '<h2 class="t-note mute" style="font-weight:400"').replace(`aria-label="${o.title}"`, `aria-label="${o.title.replace(/<[^>]+>/g, "")}"`).replace("<header>", '<header role="none">').replace('class="panel"', o.fit ? 'class="panel fit"' : 'class="panel"');

  // kit/workbench/table.mjs
  function table({ label: label2, cols, groups, room, sort, chosen = [], pick, foot = "", tall, touch = env.size !== "desktop" }) {
    const k = env.scale;
    const set = pick ? [{ key: "pick", name: "", w: 40, pin: true, tick: true }, ...cols] : cols;
    const own = set.map((c) => c.w * k);
    let least = own;
    const all = least.reduce((a, w) => a + w, 0);
    const wide2 = all > room;
    let fit = set.length;
    if (wide2) {
      let x = 0;
      fit = Math.max(1, set.findIndex((c, i) => (x += own[i]) > room - 28));
      least = own.map((w, i) => w + (i === fit ? 28 : 0));
    }
    const spare = Math.max(0, (wide2 ? room - 28 : room) - least.slice(0, fit).reduce((a, w) => a + w, 0));
    const weight = (c, i) => i < fit ? Number(c.grow) || 0 : 0;
    const weights = set.reduce((a, c, i) => a + weight(c, i), 0);
    const widths = set.map((c, i) => least[i] + (weights ? spare * weight(c, i) / weights : 0));
    const sum = widths.reduce((a, w) => a + w, 0);
    const width = (c) => widths[set.indexOf(c)];
    let at3 = 0;
    const pins = set.map((c) => {
      const s = at3;
      if (c.pin) at3 += width(c);
      return s;
    });
    const last = set.findLastIndex((c) => c.pin);
    const cell = (c, i) => `${c.pin ? " pin" : ""}${i === last && wide2 ? " edge" : ""}${c.end ? " end" : ""}${wide2 && i === fit ? " next" : ""}`;
    const pinned2 = (c, i) => c.pin ? ` style="inset-inline-start:${pins[i].toFixed(1)}px"` : "";
    const head = set.map((c, i) => `<th scope="col" class="${cell(c, i)}"${pinned2(c, i)}${attrs({ "aria-sort": sort && sort.key === c.key ? sort.down ? "descending" : "ascending" : null })}>${c.tick ? `<span class="sr">${L("Choose", "اختيار")}</span>` : c.plain ? `<span>${c.name}</span>` : `<button data-do="sort:${c.key}" data-key="sort:${c.key}">${c.name}${sort?.key === c.key ? icon("ArrowUp", { size: 14, cls: sort.down ? "up" : "" }) : ""}</button>`}</th>`).join("");
    const line2 = (r) => `<tr data-id="${r.id}"${chosen.includes(r.id) ? ' class="on" aria-selected="true"' : r.open ? ' class="open" aria-current="true"' : ""}>${set.map((c, i) => r.span && i > last ? i === last + 1 ? `<td class="spans" colspan="${set.length - i}"><div style="width:${(room - at3 - (wide2 ? 28 : 0)).toFixed(0)}px">${r.span(r)}</div></td>` : "" : c.tick ? `<td class="pin tk0"${pinned2(c, i)}>${r.fixed ? "" : `<button class="g-tick" role="checkbox" aria-checked="${chosen.includes(r.id)}" aria-label="${L(`Choose ${r.plain ?? r.name ?? r.id}`, `اختيار ${r.plain ?? r.name ?? r.id}`)}" data-do="choose:${r.id}" data-key="choose:${r.id}">${icon("CheckBold", { size: 12 })}</button>`}</td>` : `<${c.main ? 'th scope="row"' : "td"} class="${cell(c, i)}${c.cls ? ` ${c.cls}` : ""}"${pinned2(c, i)}>${c.html(r) ?? ""}</${c.main ? "th" : "td"}>`).join("")}</tr>`;
    return `<table class="wt${tall ? " tall" : ""}${touch ? " touch" : ""}" aria-label="${label2}" style="width:${Math.max(sum, room).toFixed(1)}px"><colgroup>${set.map((c) => `<col style="width:${width(c).toFixed(1)}px">`).join("")}</colgroup><thead><tr>${head}</tr></thead>${groups.map((g) => `<tbody>${g.head ? `<tr class="grp"><th scope="rowgroup" colspan="${set.length}"><div class="grph" style="width:${room}px">${g.head}</div></th></tr>` : ""}${g.rows.map(line2).join("")}${g.tail ? `<tr class="tail"><td colspan="${set.length}"><div class="grph" style="width:${room}px">${g.tail}</div></td></tr>` : ""}</tbody>`).join("")}</table>${foot ? `<p class="wt-foot t-small mute" style="width:${room}px">${foot}</p>` : ""}`;
  }

  // kit/workbench/tries.mjs
  var DATES = [["Solution design accepted", "2027-03-07", "M2"], ["Integration complete", "2027-04-30", "M3"], ["Release for user acceptance testing", "2027-06-15", "4.3"], ["User acceptance testing complete", "2027-08-03", "M5"], ["Go-live", "2027-08-31", "4.4"], ["Production environment ready", "2027-05-13", "B.5"]];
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
  var OPTIONS = [
    { id: "asis", name: null, live: ["2027-09-26", "2027-12-08"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-07-11", "2027-08-25"], ["2027-08-29", "2027-11-01"], ["2027-09-26", "2027-12-08"], ["2027-05-30", null]], missed: 6, book: ["2027-04-05", "2027-05-16"], moves: 0 },
    { id: "early", name: "Start the build while the design is reviewed", short: "Early build", live: ["2027-08-31", "2027-11-03"], late: 21, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-06-15", "2027-07-21"], ["2027-08-03", "2027-09-27"], ["2027-08-31", "2027-11-03"], ["2027-05-30", null]], missed: 3, book: ["2027-03-10", "2027-04-20"], moves: 14 },
    { id: "holidays", name: "Holidays from 16 to 20 May 2027", short: "May holidays", live: ["2027-10-03", "2027-12-15"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-06-06", "2027-07-06"], ["2027-07-18", "2027-09-01"], ["2027-09-05", "2027-11-08"], ["2027-10-03", "2027-12-15"], ["2027-06-06", null]], missed: 6, book: ["2027-04-05", "2027-05-23"], moves: 17 },
    { id: "after", name: "Move Build secure messaging to after go-live", short: "Messaging later", live: ["2027-09-26", "2027-12-08"], late: 23, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-07-11", "2027-08-25"], ["2027-08-29", "2027-11-01"], ["2027-09-26", "2027-12-08"], ["2027-05-30", null]], missed: 6, book: ["2027-04-05", "2027-05-16"], moves: 0 },
    { id: "hosting", name: "Hosting approved seven weeks late", short: "Hosting late", live: ["2027-09-26", "2027-12-08"], late: 24, dates: [["2027-04-04", "2027-04-13"], ["2027-05-30", "2027-06-29"], ["2027-07-11", "2027-08-25"], ["2027-08-29", "2027-11-01"], ["2027-09-26", "2027-12-08"], ["2027-06-13", null]], missed: 6, book: ["2027-04-05", "2027-05-16"], moves: 1 }
  ];
  var COST = 390865385e-2;
  var DONE = 50;
  var BEGIN = [...new Map(AT.map(([, r]) => [r.book[0], r])).values()];
  var whenDone = (share2) => BEGIN[Math.min(BEGIN.length - 1, Math.max(0, Math.ceil((share2 - DONE) * (BEGIN.length - 1) / (100 - DONE))))];

  // kit/workbench/race.mjs
  var T = day(TODAY);
  var first = (n) => {
    const d = new Date(n * 864e5);
    return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (d.getUTCDate() > 1 ? 1 : 0), 1) / 864e5);
  };
  var months = (a, b) => {
    const out = [];
    for (let d = first(a); d < b; d = first(d + 2)) out.push(d);
    return out;
  };
  var monthName = (d) => month(new Date(d * 864e5).getUTCMonth());
  var arrow = (a, b, y, o) => {
    const way = b > a ? 1 : -1;
    return hline(a, b - way * 9, y, o) + path(`M${(b - way * 14).toFixed(1)} ${y - 4}l${way * 5} 4l${-way * 5} 4`, { ...o, dash: void 0, cap: "round", join: "round" });
  };
  var named2 = (X, a, b, w) => {
    const step = X.at(day(a) + 30) - X.at(day(a));
    return months(day(a), day(b)).filter((m, i) => (step > (env.rtl ? 54 : 34) * env.scale || i % 2 === 0) && X.at(m) < w - (env.rtl ? 50 : 32) * env.scale);
  };
  var SPAN = ["2027-01-21", "2027-03-22"];
  var FROM = () => day(env.size === "phone" ? "2027-02-26" : "2027-02-15");
  var TO = day("2027-05-23");
  function overlap(w, { share: share2, now, book, was }) {
    const k = env.scale;
    const X = scale(FROM(), TO, 0, w - 4);
    const t = X.at(T);
    const b = X.at(day(SPAN[1]));
    const p = t + (b - t) * (share2 - now) / (100 - now);
    const y1 = 58 * k;
    const y2 = y1 + 46 * k;
    const s = X.at(day(book[0]));
    const e = X.at(day(book[1]) + 1);
    const g = [X.at(day(was[0])), X.at(day(was[1]) + 1)];
    const H = y2 + (k < 1.6 ? 48 : 12) * k;
    const top = 40 * k;
    const ms = months(FROM(), TO).filter((m) => X.at(m) < w - 26 * k);
    const svg = ms.map((m) => vline(X.at(m), top, H, { line: "var(--hair)", w: 1 })).join("") + rect(g[0], y2 - 5, g[1] - g[0], 10, 5, { line: "var(--planned)", w: 1.5, dash: "1.5 3.5" });
    const over = vline(t, 20 * k, H, { line: "var(--today)", w: 2 }) + rect(t, y1 - 5, b - t, 10, 5, { line: "var(--ink)", w: 1.75, fill: "var(--paper)" }) + rect(0, y1 - 5.5, t, 11, 0, { fill: "var(--ink)" }) + (p > t + 2 ? path(`M${p.toFixed(1)} ${y1}C${p.toFixed(1)} ${y1 + 32} ${(s + 6).toFixed(1)} ${y1 + 22} ${(s + 6).toFixed(1)} ${y2 - 5}`, { line: "var(--ink)", w: 1.5 }) : "") + rect(s, y2 - 5.5, e - s, 11, 5.5, { line: "var(--ink)", w: 1.75, fill: "var(--paper)" });
    const range = (r) => `${shortDate(r[0])} ${L("to", "إلى")} ${shortDate(r[1])}`;
    const wide2 = L(252, 272) * k;
    const said = k < 1.6;
    const x2 = Math.min(s + (s > t + 2 ? 0 : 8), w - wide2);
    const labels = [
      label(t, 0, `<span class="t-small b todayw">${L("Today", "اليوم")}</span>`, { w: 60 * k, a: "mid", silent: true }),
      ...ms.map((m) => label(X.at(m) + 4, 20 * k, `<span class="t-small mute">${monthName(m)}</span>`, { w: 48 * k, silent: true, cls: "clear" })),
      ...!said ? [] : [
        label(b + 22, y1 - 18 * k, `<span class="t-small m5">${typed("UX design and clickable prototype")}</span><br><span class="t-small mute">${L(`${now}% done today`, `أُنجز منه ${percent(now)} حتى اليوم`)}</span>`, { w: Math.min(300 * k, w - b - 22) }),
        label(Math.max(0, x2), y2 + 9 * k, `<span class="t-small m5">${typed("Build appointment booking")}</span><br><span class="t-small nb">${range(book)}<span class="mute">${L(", was ", "، بدلًا من ")}${range(was)}</span></span>`, { w: Math.min(wide2 + 40, w - Math.max(0, x2)) })
      ]
    ];
    return { html: frame({ w, h: H, svg, over, labels, alt: L(`The build runs from ${date(book[0])} to ${date(book[1])}. In the plan as it is it runs from ${date(was[0])} to ${date(was[1])}.`, `يمتد البناء من ${date(book[0])} إلى ${date(book[1])}. وفي الخطة كما هي يمتد من ${date(was[0])} إلى ${date(was[1])}.`) }), at: [t, b], y: y1 };
  }
  function moves(w, { due, now, was, ends: ends2, h = 50, head }) {
    const X = scale(day(ends2[0]), day(ends2[1]), 8, w - 8);
    const y = h / 2;
    const at3 = (d) => X.at(day(d));
    const late = day(now) > day(due[0]);
    const out = [];
    const ms = named2(X, ends2[0], ends2[1], w);
    let svg = ms.map((m) => vline(X.at(m), 0, h, { line: "var(--hair)", w: 1 })).join("");
    if (head) {
      for (const m of ms) out.push(label(X.at(m) + 4, 0, `<span class="t-small mute">${monthName(m)}</span>`, { w: Math.min(48 * env.scale, w - X.at(m) - 4), silent: true, cls: "clear" }));
      return frame({ w, h, svg: "", labels: out, alt: "" });
    }
    svg += vline(X.at(T), 0, h, { line: "var(--today)", w: 2 });
    const over = due.filter((d) => d !== now).map((d) => vline(at3(d), y - 10, y + 10, { line: "var(--ink)", w: 2 })).join("") + (was && was !== now ? arrow(at3(was) + (at3(now) < at3(was) ? -8 : 8), at3(now), y, { line: "var(--planned)", w: 1.5 }) + milestone("was", at3(was), y, 5) : "") + milestone(late ? "late" : "forecast", at3(now), y, 6.5);
    return frame({ w, h, svg, over, labels: out, alt: "" });
  }
  var RACE = ["2027-08-14", "2027-12-30"];
  function lane(w, { live, was, h = 84, head, said }) {
    const X = scale(day(RACE[0]), day(RACE[1]), 0, w - 30);
    const c = X.at(day("2027-08-31"));
    const small = env.size !== "desktop";
    const ms = months(day(RACE[0]), day(RACE[1])).filter((m) => X.at(m) > c + 12 && X.at(m) < w - 26 * env.scale);
    if (head) return frame({ w, h, svg: "", labels: [label(c - 4, 0, `<b class="t-small b">${L("31 Aug in the contract", "31 أغسطس في العقد")}</b>`, { w: Math.min(190 * env.scale, w - c + 4), silent: true }), ...ms.map((m) => label(X.at(m) + 4, 20 * env.scale, `<span class="t-small mute">${monthName(m)}</span>`, { w: Math.min(40 * env.scale, w - X.at(m) - 4), silent: true }))], alt: "" });
    const y = said ? 26 : h / 2 - 11;
    const [p, q] = live.map((d) => X.at(day(d)));
    const met = live[0] <= "2027-08-31";
    const moved = was && was[0] !== live[0];
    const svg = ms.map((m) => vline(X.at(m), 0, h, { line: "var(--hair)", w: 1 })).join("") + hline(p, q, y, { line: "var(--late)", w: 2.5, dash: "6 5" });
    const over = vline(c, 0, h, { line: "var(--ink)", w: 2 }) + (moved ? was.map((d) => milestone("was", X.at(day(d)), y, 5)).join("") : "") + milestone(met ? "forecast" : "late", p, y, 7) + milestone("late", q, y, 7);
    const near = small ? 66 : 74;
    const words3 = (d, basis2, x, end) => label(Math.min(x, w - 40), y + 12, `<b class="t-small b${d > "2027-08-31" ? " latew" : ""}">${shortDate(d)}</b>${said ? `<span class="t-small mute"> ${basis2}</span>` : ""}`, { w: said ? 200 : near, a: end ? "end" : met && !end ? "start" : "mid" });
    const labels = said ? [label(p, y + 12, `<b class="t-small b latew">${shortDate(live[0])}</b><br><span class="t-small mute">${small ? L("if the rest<br>goes to plan", "إن سار الباقي<br>حسب الخطة") : L("if the rest goes to plan", "إن سار الباقي حسب الخطة")}</span>`, { w: small ? 104 : 170, a: "mid" }), label(q, y + 12, `<b class="t-small b latew">${shortDate(live[1])}</b><br><span class="t-small mute">${small ? L("at the pace<br>so far", "بالوتيرة<br>الحالية") : L("at the pace so far", "بالوتيرة الحالية")}</span>`, { w: small ? 92 : 130, a: "mid" })] : [met ? label(p + 6, y + 12, `<b class="t-small b">${shortDate(live[0])}</b>`, { w: near }) : words3(live[0], "", p), words3(live[1], "", q)];
    return frame({ w, h, svg, over, labels, alt: L(`Go-live ${date(live[0])} if the rest goes to plan, ${date(live[1])} at the pace so far`, `التشغيل ${date(live[0])} إن سار الباقي حسب الخطة، و${date(live[1])} بالوتيرة الحالية`) });
  }

  // kit/workbench/schedule.mjs
  var MORE_PEOPLE = { hana: ["HA", "Hana Aziz", "us"], lina: ["LF", "Lina Farouk", "us"], khalid: ["KM", "Khalid Mansour", "client"], reem: ["RK", "Reem Khatib", "client"], bilal: ["BS", "Bilal Saad", "client"] };

  // kit/workbench/people.mjs
  var EVERYONE = { ...PEOPLE, ...MORE_PEOPLE };
  var faceOf = (k, size = "small") => {
    if (k === "nobody") return face("", "none", size);
    const [i, , side2] = EVERYONE[k];
    return face(i, side2, size);
  };

  // kit/workbench/board.mjs
  var nm = (words3) => /[\u0600-\u06ff]/.test(words3) ? `<bdi lang="ar" class="${env.rtl ? "line" : ""}">${words3}</bdi>` : env.rtl ? line(words3) : typed(words3);

  // pages/workbench/src/whatif.mjs
  var ASIS = OPTIONS[0];
  var KEPT = OPTIONS.slice(1);
  var opt = (id) => OPTIONS.find((o) => o.id === id);
  var DUE = DATES.map(([, d], i) => i === 2 ? [d, "2027-06-22"] : [d]);
  var ORDER = [0, 1, 5, 2, 3, 4];
  var OPEN = 24;
  var answer = (s) => s.pick === "early" ? { ...opt("early"), ...whenDone(s.pct) } : opt(s.pick);
  var STEP = 5;
  var hold = (n) => Math.min(100, Math.max(DONE, n));
  var at2 = (d, s) => d[s.base === "pace" && d[1] ? 1 : 0];
  var paced = (s) => s.base === "pace" ? 1 : 0;
  var basis = (b) => b ? L("at the pace so far", "بالوتيرة الحالية") : L("if the rest goes to plan", "إن سار الباقي حسب الخطة");
  var gainOf = (o, b = 0) => {
    const n = between(o.live[b], ASIS.live[b]);
    return n > 0 ? L(`${days(n)} sooner`, `يتقدّم ${daysOf(n)}`) : n < 0 ? L(`${days(-n)} later`, `يتأخر ${daysOf(-n)}`) : L("Go-live doesn’t move", "لا يتغيّر موعد التشغيل");
  };
  var standing2 = (i, d) => {
    const [a, b] = DUE[i];
    const n = between(a, d);
    return `<span class="${n > 0 ? "latew" : "m5"}">${lateWords(n, b && between(b, d))}</span>`;
  };
  var name = (o) => o.id === "asis" ? L("The plan as it is", "الخطة كما هي") : nm(o.name);
  var short = (o) => o.id === "asis" ? name(o) : nm(o.short);
  var many = (n, did) => count(n, ["task", "tasks"], ["مهمة واحدة", did ? "مهمتان" : "مهمتين", "مهام", "مهمة", "مهمة"]);
  var moving = (o) => o.id === "after" ? L("Move it after go-live", "النقل إلى ما بعد التشغيل") : L(`Move ${many(o.moves)}`, `نقل ${many(o.moves)}`);
  var part = (id, w) => `<button class="part" data-menu="${id}" data-key="${id}" aria-haspopup="menu" aria-expanded="false">${w}${icon("CaretDownBold", { size: 12 })}</button>`;
  var thing = (id, w) => part(id, typed(w));
  var inLines = (...parts) => `<span class="chg-p">${parts.map((p) => `<span>${p.map((l) => `<span class="chg-l">${l}</span>`).join("")}</span>`).join("")}</span>`;
  var share = (s) => part("share", `<span class="num" data-pct>${percent(s.pct)}</span>`);
  var SENTENCE = {
    early: (s) => L(`Start ${thing("t1", "Build appointment booking")} once ${thing("t2", "UX design and clickable prototype")} is ${share(s)} done`, inLines(["بدء العمل على", thing("t1", "Build appointment booking")], [`عند إنجاز ${share(s)} من`, thing("t2", "UX design and clickable prototype")])),
    holidays: () => L(`Everyone is off from ${part("d1", date("2027-05-16"))} to ${part("d2", date("2027-05-20"))}`, `عطلة للجميع من ${part("d1", date("2027-05-16"))} إلى ${part("d2", date("2027-05-20"))}`),
    after: () => L(`Move ${thing("t1", "Build secure messaging")} to after go-live`, inLines(["نقل", thing("t1", "Build secure messaging")], ["إلى ما بعد التشغيل"])),
    hosting: () => L(`${thing("t1", "The client’s written approval of the hosting company")} arrives on ${part("d1", date("2027-05-03"))}`, inLines([thing("t1", "The client’s written approval of the hosting company"), `تصل في ${part("d1", date("2027-05-03"))}`]))
  };
  var begins = (n) => {
    const d = whenDone(n).book[0];
    return d === "2027-03-10" ? L("today", "اليوم") : shortDate(d);
  };
  var say = (s) => {
    const d = date(answer(s).book[0]);
    return s.pct <= DONE ? L(`It is ${DONE}% done now, so the build can start today.`, `أُنجز منه ${percent(DONE)} حتى الآن، فيمكن بدء البناء اليوم.`) : s.pct === 100 ? L(`The design is done on 21 March, so the build starts on ${d}.`, `يكتمل التصميم في 21 مارس، فيبدأ البناء في ${d}.`) : L(`It is ${DONE}% done now and reaches ${s.pct}% by ${d}, if the design goes to plan.`, `أُنجز منه ${percent(DONE)} حتى الآن، ويبلغ ${percent(s.pct)} بحلول ${d} إن سار التصميم حسب الخطة.`);
  };
  var ASK = () => L("How much of the design is done when the build starts", "ما أُنجز من التصميم عند بدء البناء");
  var aloud = (s) => L(`${s.pct}%, the build starts ${s.pct <= DONE ? "today" : `on ${date(answer(s).book[0])}`}`, `${percent(s.pct)}، يبدأ البناء ${s.pct <= DONE ? "اليوم" : `في ${date(answer(s).book[0])}`}`);
  var handle = (s) => `<div class="ovl"><div data-draw="overlap"></div><input type="range" min="${DONE}" max="100" step="1" value="${s.pct}" data-key="pct" aria-label="${ASK()}" aria-valuetext="${aloud(s)}"></div>${env.scale < 1.6 ? "" : `<p class="t-small" data-range>${ranged(s)}</p>`}`;
  var ranged = (s) => {
    const b = answer(s).book;
    const r = (x) => L(`${shortDate(x[0])} to ${shortDate(x[1])}`, `${shortDate(x[0])} إلى ${shortDate(x[1])}`);
    return `<b class="b">${nm("Build appointment booking")}</b> ${r(b)}<span class="mute">${L(", was ", "، بدلًا من ")}${r(ASIS.book)}</span>`;
  };
  var steps = (s) => `<div class="given0" style="margin:6px 0 10px"><button class="sq ring" data-do="by:-${STEP}" data-key="by-" ${s.pct <= DONE ? 'aria-disabled="true" ' : ""}aria-label="${L("5 points less", "أقل بخمس نقاط مئوية")}">${icon("MinusBold", { size: 18 })}</button><span class="grow" data-step>${stepped(s)}</span><button class="sq ring" data-do="by:${STEP}" data-key="by+" ${s.pct >= 100 ? 'aria-disabled="true" ' : ""}aria-label="${L("5 points more", "أكثر بخمس نقاط مئوية")}">${icon("PlusBold", { size: 18 })}</button></div>`;
  var stepped = (s) => `<b class="t-body b">${s.pct <= DONE ? L("The build starts today", "يبدأ البناء اليوم") : L(`The build starts ${begins(s.pct)}`, `يبدأ البناء في ${begins(s.pct)}`)}</b><span class="t-note mute">${s.pct <= DONE ? L(`${DONE}% is done now`, `أُنجز ${percent(DONE)} حتى الآن`) : L(`${s.pct}% done by then, now ${DONE}%`, `عندها يكون المنجز ${percent(s.pct)}، والآن ${percent(DONE)}`)}</span>`;
  var lateOf = (o, s) => s.base === "pace" ? ORDER.filter((i) => at2(o.dates[i], s) > DATES[i][1]).length : o.missed;
  var goes = (s) => {
    const live = at2(answer(s).live, s);
    const was = at2(ASIS.live, s);
    return [`${L("Go-live", "التشغيل")} <span class="${live > "2027-08-31" ? "latew" : ""}">${date(live)}</span>`, live === was ? L("as in the plan", "كما في الخطة") : L(`was ${date(was)}`, `بدلًا من ${date(was)}`)];
  };
  var facts = (s) => {
    const o = answer(s);
    const n = lateOf(o, s);
    const w = lateOf(ASIS, s);
    const f2 = (b, x) => `<p><b class="m5">${b}</b>${x ? `<span class="mute">${L(", ", "، ")}${x}</span>` : ""}</p>`;
    const asIs = L("as in the plan", "كما في الخطة");
    return `<div class="facts t-note">${f2(L(`${n} contract dates would be missed`, `${count(n, ["", ""], ["يفوت موعد واحد", "يفوت موعدان", "مواعيد", "موعدًا", "موعد"]).replace(/^(\d+)/, "تفوت $1")} في العقد`), n === w ? asIs : L(`was ${w}`, `بدلًا من ${w}`))}${s.base === "pace" ? "" : f2(o.late === OPEN ? L(`All ${OPEN} commitments land after their dates`, `تقع الالتزامات الـ${OPEN} كلها بعد مواعيد استحقاقها`) : L(`${o.late} of ${OPEN} commitments land after their dates`, `${count(o.late, ["", ""], ["التزام واحد", "التزامان", "التزامات", "التزامًا", "التزام"])} من ${OPEN} تقع بعد مواعيد استحقاقها`), o.late === ASIS.late ? asIs : `<span class="nb">${L(`was all ${OPEN}`, `بدلًا من ${OPEN}`)}</span>`)}</div>`;
  };
  var rowsOf = (s) => {
    const o = answer(s);
    return `<div class="mv-h"><span class="t-small mute">${L("Contract date", "موعد في العقد")}</span><div data-draw="moves" data-i="head"></div></div><ul class="mvs">${ORDER.map((i) => {
      const now = at2(o.dates[i], s);
      const was = at2(ASIS.dates[i], s);
      return `<li class="mv"><div><span class="t-note m5 two" data-lines="1">${nm(DATES[i][0])}</span><span class="t-note" style="display:block"><b class="b num">${shortDate(now)}</b>${L(" ", "، ")}${standing2(i, now)}${s.base === "pace" && !o.dates[i][1] ? `<span class="mute"> · ${L("no pace for it yet", "لا وتيرة لها بعد")}</span>` : ""}${now === was ? "" : `<span class="mute">${L(`, was ${shortDate(was)}`, `، بدلًا من ${shortDate(was)}`)}</span>`}</span></div><div data-draw="moves" data-i="${i}"></div></li>`;
    }).join("")}</ul>`;
  };
  var BACK = [[2, "yousef"], [3, "lina"], [4, "layla"]];
  var rest = (s) => {
    const o = answer(s);
    const pace = s.base === "pace";
    const back = BACK.filter(([i]) => at2(o.dates[i], s) <= DATES[i][1]);
    const asis = ASIS;
    return `<div class="two2">${pace && !back.length ? "" : `<section><h2 class="t-body b">${back.length ? L("Back on their dates", "تعود إلى مواعيدها") : L("Nothing comes back to its date", "لا يعود شيء إلى موعده")}</h2>${back.length ? `<ul class="rows">${back.map(([i, k]) => `<li><button class="stk" data-do="open:${i}" data-key="open:${i}">${faceOf(k)}<span class="grow"><span class="t-note m5 two">${nm(DATES[i][0])}</span><span class="t-note mute" style="display:block">${L(`${shortDate(o.dates[i][0])}, was ${shortDate(asis.dates[i][0])}`, `${shortDate(o.dates[i][0])}، بدلًا من ${shortDate(asis.dates[i][0])}`)}</span></span></button></li>`).join("")}</ul>` : ""}${pace ? "" : act(o.late === OPEN ? L("See all 24", "عرض الالتزامات الـ24") : L(`The ${o.late} that still miss theirs`, `الالتزامات الـ${o.late} التي تبقى بعد مواعيدها`), "late", { sm: true })}</section>`}
    <section><h2 class="t-body b">${L("What else moves", "ما يتغيّر أيضًا")}</h2><ul class="rows">${!pace && s.pick === "early" && o.dates[2][0] < asis.dates[2][0] ? `<li><button class="stk" data-do="open:a3" data-key="open:a3"><span class="grow"><span class="t-note m5 two">${nm("The client supplies anonymised test data")}</span><span class="t-note mute" style="display:block">${L(`Needed by ${shortDate("2027-06-16")}, not ${shortDate("2027-07-12")}`, `مطلوبة في ${shortDate("2027-06-16")} بدلًا من ${shortDate("2027-07-12")}`)}</span></span></button></li>` : ""}<li><span class="stk"><span class="grow"><span class="t-note m5">${L("Money", "المال")}</span><span class="t-note mute" style="display:block">${L("No fee confirmed yet, so no penalty is worked out", "لم تؤكَّد قيمة العقد بعد، فلا تُحسب غرامة")}</span></span>${act(L("Confirm the fee", "تأكيد القيمة"), "fee", { sm: true })}</span></li></ul></section></div>`;
  };
  var pinned = (s) => {
    const [now, was] = goes(s);
    return `<b class="t-name">${now}</b><span class="t-note mute">${was}</span>`;
  };
  var WAY = (s) => either("base", [["plan", L("If the rest goes to plan", "إن سار الباقي حسب الخطة")], ["pace", L("At the pace so far", "بالوتيرة الحالية")]], s.base, L("Dates shown", "المواعيد المعروضة"));
  var STAYS = () => L("The baseline and the contract’s dates stay.", "يبقى خط الأساس ومواعيد العقد كما هي.");
  var NOT = () => L("Not in the plan", "ليس في الخطة");
  var bar2 = (s) => {
    const o = s.view === "side" ? opt(s.pick) : answer(s);
    if (s.applied) return `<div class="bar0">${done(o.id === "after" ? L("Moved in the Schedule", "نُقلت في الجدول الزمني") : L(`${many(o.moves)} moved${phone() ? "" : " in the Schedule"}`, `نُقلت ${many(o.moves, 1)} في الجدول الزمني`), "", "apply")}<span style="margin-inline-start:auto">${act(L("Undo", "تراجع"), "unapply", { sm: true })}</span></div>`;
    if (phone()) return `<div class="held away"><p class="held-w t-note" style="display:block"><b class="b">${NOT()}</b></p>${go(moving(o), "apply")}</div>`;
    return footBar(s.view === "side" ? { said: name(o), note: `${NOT()}${L(". ", ". ")}${STAYS()}`, acts: go(moving(o), "apply") } : { said: NOT(), note: STAYS(), acts: go(moving(o), "apply") });
  };
  var list2 = (s) => `<nav class="kepts" aria-label="${L("Changes kept", "التغييرات المحفوظة")}"><p class="t-small mute">${L("Go-live", "التشغيل")} ${basis(paced(s))}</p><ul>${KEPT.map((o) => `<li><button aria-pressed="${s.pick === o.id}" data-do="pick:${o.id}" data-key="pick:${o.id}"><span class="t-note m5 two">${name(o)}</span><span class="t-small mute">${gainOf(s.pick === o.id ? answer(s) : o, paced(s))}</span></button></li>`).join("")}</ul></nav>`;
  var one = (s) => {
    const small = phone();
    const more2 = act(L("Add another change", "إضافة تغيير آخر"), "try", { sm: true });
    return `<div class="wi">${env.size === "desktop" ? list2(s) : ""}<div class="wi-m"><section><h2 class="chg t-name">${SENTENCE[s.pick](s)}</h2>${s.pick === "early" ? handle(s) : ""}${small ? `${s.pick === "early" ? steps(s) : ""}${more2}` : `<div class="say">${s.pick === "early" ? `<p class="t-note mute" data-say>${say(s)}</p>` : ""}${more2}</div>`}</section><section class="res" data-live>${result(s)}</section>${small ? `<p class="t-note mute" style="margin-top:18px">${STAYS()}</p>` : ""}</div></div>`;
  };
  var result = (s) => `${phone() ? "" : `<div class="res-h"><p class="res-g"><b class="t-name">${goes(s)[0]}</b><span class="t-body mute">${goes(s)[1]}</span></p>${WAY(s)}</div>`}${facts(s)}${rowsOf(s)}${s.base === "pace" ? `<p class="t-small mute" style="margin-top:10px">${L("Too early for chances: they need eight four-week stretches of work, and this project has 5.", "من المبكر حساب الفرص: تحتاج إلى ثماني فترات عمل من أربعة أسابيع، وفي هذا المشروع 5.")}</p>` : ""}${rest(s)}`;
  var same = () => L(`The same with every change: Solution design accepted ${date("2027-04-04")}, forecast cost ${million(COST / 1e6)}.`, `كما هو مع كل تغيير: اعتماد تصميم الحل في ${date("2027-04-04")}، والتكلفة المتوقعة ${million(COST / 1e6)}.`);
  var HEADS = () => env.size === "tablet" ? [L("Dates it would miss, of 6", "مواعيد تفوت من 6"), L("Landing late, of 24", "التزامات بعد مواعيدها من 24")] : [L("Contract dates it would miss, of 6", "مواعيد تفوت في العقد من 6"), L("Commitments landing after their dates, of 24", "التزامات تقع بعد مواعيدها من 24")];
  var lanes = (s) => {
    const O = s.show.map(opt);
    const mid = env.size === "tablet";
    const num = (o, k) => `<span class="ln-n t-body num${o[k] !== ASIS[k] ? " b" : " mute"}">${o[k]}</span>`;
    if (phone()) return byQuestion(O);
    const left = KEPT.filter((o) => !s.show.includes(o.id));
    const [h1, h2] = HEADS();
    const landing2 = (o, i) => {
      const d = o.dates[i][0];
      const met = d <= DATES[i][1];
      const kept2 = o.id !== "asis" && d === ASIS.dates[i][0];
      return kept2 ? `<span class="mute">${shortDate(d)}</span>` : met ? `<span class="st3"><b class="b">${shortDate(d)}</b>${icon("CheckBold", { size: 14 })}</span><small class="mute">${lateWords(0)}</small>` : `<span class="${o.id === "asis" ? "m5" : "b"}">${shortDate(d)}</span><small>${standing2(i, d)}</small>`;
    };
    return `<div class="race${mid ? " mid" : ""}"><div class="rc-h"><span class="t-small mute">${L("Go-live if the rest goes to plan", "التشغيل إن سار الباقي حسب الخطة")}</span><div data-draw="lane" data-i="head"></div><span class="t-small mute">${h1}</span><span class="t-small mute">${h2}</span><span></span></div>${O.map((o) => `<section class="rc${o.id === s.pick ? " on" : ""}" aria-label="${o.id === "asis" ? L("The plan as it is", "الخطة كما هي") : o.name}">${o.id === "asis" ? `<div class="rc-n"><span class="rc-w"><h2 class="t-body b">${name(o)}</h2></span></div>` : `<button class="rc-n" aria-pressed="${o.id === s.pick}" data-do="pick:${o.id}" data-key="pick:${o.id}"><span class="rc-t">${icon("CheckBold", { size: 10 })}</span><span class="rc-w"><span class="t-body b two"${mid ? ' data-lines="3"' : ""}>${name(o)}</span><span class="t-note${o.live[0] === ASIS.live[0] ? " mute" : ""}">${gainOf(o)}</span></span></button>`}<div data-draw="lane" data-i="${o.id}"></div>${num(o, "missed")}${num(o, "late")}<span class="ln-e">${o.id === "asis" ? "" : act(L("Open", "فتح"), `see:${o.id}`, { sm: true })}</span></section>`).join("")}
  ${left.length ? `<div class="t-note mute rc-l"><span>${L("Kept but not shown", "محفوظ وغير معروض")}</span>${left.map((o) => `<span class="m5">${typed(o.name)}</span>`).join("")}${drop("swap", L("Change what is shown", "تغيير المعروض"))}</div>` : ""}</div>
  <div class="landh"><h2 class="t-body b">${L("Where the contract’s dates land", "أين تقع مواعيد العقد")}</h2>${mid ? "" : `<p class="t-small mute">${same()}</p>`}</div>${table({ label: L("Contract dates with each change", "مواعيد العقد مع كل تغيير"), room: env.width - columns[env.size === "desktop" && env.rail ? "railed" : env.size].start - 24, cols: [{ key: "n", name: L("If the rest goes to plan", "إن سار الباقي حسب الخطة"), w: mid ? 158 : 268, pin: true, main: true, grow: true, plain: true, html: (r) => `<span class="m5 two" data-lines="${mid ? 2 : 1}">${nm(DATES[r.i][0])}</span>` }, { key: "d", name: L("Due", "الاستحقاق"), w: mid ? 106 : 116, plain: true, html: (r) => r.i === 2 ? L("15 or 22 Jun", "15 أو 22 يونيو") : shortDate(DATES[r.i][1]) }, ...O.map((o) => ({ key: o.id, name: short(o), w: mid ? 102 : 162, plain: true, html: (r) => landing2(o, r.i) }))], groups: [{ rows: [1, 5, 2, 3].map((i) => ({ id: `d${i}`, i })) }], foot: `${L("A date in grey is the one in the plan as it is.", "الموعد الرمادي هو نفسه في الخطة كما هي.")}${mid ? ` ${same()}` : ""}` })}`;
  };
  var byQuestion = (O) => {
    const q = (h, f2, top = "") => `<section class="d-sec"><h2 class="t-name">${h}</h2>${top}<ul class="rows">${O.map((o) => `<li class="qr">${f2(o)}</li>`).join("")}</ul></section>`;
    const two = (o, end, cls = "") => `<div class="qr-l"><span class="t-note m5 two">${name(o)}</span><b class="t-body b nb num ${cls}">${end}</b></div>`;
    const [h1, h2] = HEADS();
    return q(L("Go-live", "التشغيل"), (o) => `<${o.id === "asis" ? "div" : `button data-do="see:${o.id}" data-key="see:${o.id}"`} class="qr-l"><span class="grow"><span class="t-note m5 two">${name(o)}</span>${o.id === "asis" ? "" : `<span class="t-note${o.live[0] === ASIS.live[0] ? " mute" : ""}" style="display:block">${gainOf(o)}${o.live[0] === ASIS.live[0] ? "" : `<span class="mute"> ${basis(0)}</span>`}</span>`}</span>${o.id === "asis" ? "" : caret()}</${o.id === "asis" ? "div" : "button"}><div data-draw="lane" data-i="${o.id}"></div>`, '<div class="stick1" data-draw="lane" data-i="head"></div>') + q(h1, (o) => two(o, o.missed, o.missed === ASIS.missed ? "mute" : "")) + q(h2, (o) => two(o, o.late, o.late === ASIS.late ? "mute" : "")) + `<p class="t-note mute" style="margin-top:20px">${same()}</p>`;
  };
  var KINDS = () => [[L("The work", "العمل"), [L("Run two tasks side by side", "تنفيذ مهمتين معًا"), L("A task takes longer or shorter", "مهمة تستغرق مدة أطول أو أقصر"), L("A task starts later or earlier", "مهمة تبدأ لاحقًا أو مبكرًا"), L("Move work after go-live", "نقل عمل إلى ما بعد التشغيل"), L("Days off", "أيام عطلة"), L("A working day more or less", "يوم عمل زائد أو ناقص في الأسبوع")]], [L("What it waits for", "ما ينتظره العمل"), [L("A dependency arrives on a date", "اعتمادية تصل في موعد"), L("A client duty arrives late", "التزام على العميل يتأخر"), L("An assumption proves wrong", "افتراض يتبيّن خطؤه")]], [L("Money", "المال"), [L("An extra cost", "تكلفة إضافية")]]];
  var trying = () => panel2({ title: L("Try a change", "تجربة تغيير"), body: KINDS().map(([h, l]) => `<section class="grp"><h3 class="t-note mute">${h}</h3><ul class="rows">${l.map((w) => `<li><button class="row wrow"><span class="grow"><span class="nm">${w}</span></span>${caret()}</button></li>`).join("")}</ul></section>`).join(""), foot: `<p class="t-small mute">${L("Nothing in the plan changes until you move it there.", "لا يتغيّر شيء في الخطة قبل نقله إليها.")}</p>` });
  var ends = (s) => s.base === "pace" ? ["2027-03-01", "2027-12-20"] : ["2027-03-01", "2027-10-12"];
  var follow = (s, a) => {
    const q = (x) => document.querySelector(x);
    const set = (x, html) => {
      const el = q(x);
      if (el) el.innerHTML = html;
    };
    set("[data-pct]", percent(s.pct));
    set("[data-say]", say(s));
    set("[data-step]", stepped(s));
    set("[data-range]", ranged(s));
    set("[data-live]", result(s));
    set("[data-pin]", pinned(s));
    set(".kepts [aria-pressed=true] .t-small", gainOf(answer(s), paced(s)));
    for (const [k, end] of [["by-", s.pct <= DONE], ["by+", s.pct >= 100]]) q(`[data-key="${k}"]`)?.toggleAttribute("aria-disabled", end);
    const r = q(".ovl input");
    if (r) {
      r.value = s.pct;
      r.setAttribute("aria-valuetext", aloud(s));
    }
    a.drawAll();
    r?.place?.();
  };
  var whatif_default = {
    title: ["What if…", "ماذا لو…"],
    frame: { space: "plan", sub: "whatif" },
    bare: true,
    state: (o) => ({ view: o.state === "compare" ? "side" : "one", pick: ["holidays", "after", "hosting"].includes(o.state) ? o.state : "early", pct: o.state === "later" ? 90 : DONE, base: o.state === "pace" ? "pace" : "plan", show: ["asis", "early", "holidays", "after"], applied: o.state === "moved", trying: o.state === "try" }),
    render(s) {
      const small = phone();
      const sm = env.size !== "desktop";
      const o = opt(s.pick);
      return bench(this.frame, {
        cls: s.view === "one" ? "beside" : "",
        line: { name: L("What if…", "ماذا لو…"), count: L("4 changes kept", "4 تغييرات محفوظة"), views: words2("view", [["one", L("One change", "تغيير واحد")], ["side", L("Side by side", "جنبًا إلى جنب")]], s.view, { label: L("How to see it", "طريقة العرض") }), end: `${tool("more", "DotsThreeBold", L("More", "المزيد"), { menu: "more" })}${small ? tool("try", "PlusBold", L("Try a change", "تجربة تغيير")) : second(L("Try a change", "تجربة تغيير"), "try")}` },
        row: sm && s.view === "one" ? `${drop("kept", name(o))}` : "",
        body: s.view === "side" ? `<div class="wi-s">${lanes(s)}</div>` : `${small ? `<p class="pin0" data-pin aria-live="polite">${pinned(s)}</p><div class="way">${WAY(s)}</div>` : ""}${one(s)}`,
        foot: s.view === "one" || !small ? bar2(s) : "",
        menus: menu("more", [{ name: L("Rename", "إعادة التسمية"), icon: "PencilSimple" }, { name: L("Duplicate", "نسخ"), icon: "CopySimple" }, { name: L("Export", "تصدير"), icon: "DownloadSimple" }, null, { name: L("Delete", "حذف"), icon: "Trash" }]) + menu("kept", KEPT.map((k) => ({ name: name(k), note: gainOf(k, paced(s)), on: k.id === s.pick, to: `pick:${k.id}` }))) + menu("swap", KEPT.map((k) => ({ name: name(k), on: s.show.includes(k.id), to: `show:${k.id}` }))) + menu("share", [50, 60, 70, 80, 90, 100].map((n) => ({ name: percent(n), note: L(`the build starts ${begins(n)}`, `يبدأ البناء ${n === DONE ? "" : "في "}${begins(n)}`), on: s.pct === n, to: `share:${n}` }))) + ["t1", "t2", "d1", "d2"].map((id) => menu(id, id[0] === "t" ? ["UX design and clickable prototype", "Write the solution design document", "Build appointment booking", "Build secure messaging"].map((t) => ({ name: typed(t) })) : [{ name: L("A day earlier", "قبله بيوم") }, { name: L("A day later", "بعده بيوم") }, null, { name: L("Choose a date", "اختيار تاريخ"), icon: "CalendarDots" }])).join("")
      });
    },
    opens: (s) => s.trying ? trying : null,
    draw: {
      overlap: (w, s) => {
        const o = answer(s);
        const d = overlap(w, { share: s.pct, now: DONE, book: o.book, was: ASIS.book });
        s.track = d;
        return d.html;
      },
      moves: (w, s, d) => {
        if (d.i === "head") return moves(w, { head: true, ends: ends(s), h: 22 * env.scale, due: [] });
        const i = +d.i;
        return moves(w, { due: DUE[i], now: at2(answer(s).dates[i], s), was: at2(ASIS.dates[i], s), ends: ends(s), h: phone() ? 30 : 50 * env.scale });
      },
      lane: (w, s, d) => d.i === "head" ? lane(w, { head: true, h: 42 * env.scale }) : lane(w, { live: opt(d.i).live, was: d.i === "asis" ? null : ASIS.live, said: d.i === "asis", h: (d.i === "asis" ? env.size === "desktop" ? L(80, 92) : 104 : phone() ? 60 : env.size === "desktop" ? 68 : 77) * env.scale })
    },
    after(s, a) {
      named(L("What if…", "ماذا لو…"));
      if (!phone()) keepPlace(s);
      const r = document.querySelector(".ovl input");
      if (!r) return;
      r.place = () => {
        r.style.insetInlineStart = `${s.track.at[0] - 14}px`;
        r.style.width = `${s.track.at[1] - s.track.at[0] + 28}px`;
        r.style.top = `${s.track.y - 22}px`;
      };
      r.place();
      r.addEventListener("input", () => {
        s.pct = hold(Math.round(+r.value / STEP) * STEP);
        follow(s, a);
      });
      r.addEventListener("keydown", (e) => {
        const way = env.rtl ? -1 : 1;
        const by = { ArrowRight: way, ArrowLeft: -way, ArrowUp: 1, ArrowDown: -1 }[e.key];
        const to = by ? s.pct + by * (e.shiftKey ? 1 : STEP) : { PageUp: s.pct + 2 * STEP, PageDown: s.pct - 2 * STEP, Home: DONE, End: 100 }[e.key];
        if (to === void 0) return;
        e.preventDefault();
        s.pct = hold(to);
        follow(s, a);
      });
    },
    on: { view: (v, a) => {
      a.state.view = v;
      a.state.place = null;
      a.render();
    }, pick: (v, a) => {
      a.state.pick = v;
      if (a.state.view === "one") a.state.place = null;
      a.state.applied = false;
      a.render();
    }, see: (v, a) => {
      a.state.pick = v;
      a.state.view = "one";
      a.state.place = null;
      a.render();
    }, base: (v, a) => {
      a.state.base = v;
      a.render();
    }, share: (v, a) => {
      a.state.pct = +v;
      a.render();
      a.tell(aloud(a.state));
    }, by: (v, a) => {
      a.state.pct = hold(a.state.pct + +v);
      follow(a.state, a);
      a.tell(aloud(a.state));
    }, apply: (_, a) => {
      a.state.applied = true;
      a.render();
      a.land("unapply");
    }, unapply: (_, a) => {
      a.state.applied = false;
      a.render();
      a.land("apply");
    }, try: (_, a, el) => a.open(trying, el), show: (id, a) => {
      const c = a.state.show;
      a.state.show = c.includes(id) ? c.filter((x) => x !== id) : c.length < 4 ? ["asis", ...KEPT.map((k) => k.id).filter((k) => c.includes(k) || k === id)] : c;
      a.render();
    } }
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
      const f2 = document.createDocumentFragment();
      n.data.split(" · ").forEach((part2, i) => {
        if (i) {
          const s = document.createElement("span");
          s.className = "sep";
          s.textContent = " · ";
          f2.append(s);
        }
        if (part2) f2.append(part2);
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
      const at3 = way > 0 ? t.data.search(/\S/) : t.data.trimEnd().length - 1;
      r.setStart(t, at3);
      r.setEnd(t, at3 + 1);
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
        const share2 = Math.min(...group.map((el) => {
          el.style.whiteSpace = "nowrap";
          const wide2 = Math.max(...[...el.children].map((x) => {
            const r = document.createRange();
            r.selectNodeContents(x);
            return r.getBoundingClientRect().width;
          }));
          el.style.whiteSpace = "";
          return (el.clientWidth - 1) / wide2;
        }));
        if (share2 < 1) for (const el of group) {
          const c = getComputedStyle(el);
          const by = Math.max(share2, (narrow() ? 0.8 : 1) / env.scale);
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
      const at3 = options();
      if (at3.text) root.style.fontSize = `${Number(at3.text) * 100}%`;
      env.lang = at3.ar ? "ar" : "en";
      env.rtl = env.lang === "ar";
      env.width = innerWidth;
      env.size = sizeClass(innerWidth);
      env.scale = parseFloat(getComputedStyle(root).fontSize) / 16;
      env.look = at3.dark ? "dark" : "light";
      const choice = at3.rail ? "1" : kept.get();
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
      for (const [name2, on] of Object.entries({ mid: env.size !== "phone" && !env.wide, dark: env.look === "dark", still: !!at3.still, railed: env.rail, big: env.scale >= 1.6, slim: env.scale >= 1.6 || narrow(), more: env.size === "phone" && env.scale >= 1.25 })) root.classList.toggle(name2, on);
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
      follow2();
    }
    const follow2 = () => {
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
        const [name2, arg] = act2.dataset.do.split(":");
        if (name2 === "list") {
          open(() => listPanel(page.lists[arg](state)), act2);
          return;
        }
        page.on?.[name2]?.(arg, api, act2);
        if (lost()) land(act2.dataset.do, name2, name2.replace(/^un/, ""));
        else follow2();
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
      const [name2, arg] = f2.dataset.form.split(":");
      page.on?.[name2]?.(arg, api, f2);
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
  run(whatif_default);
})();
