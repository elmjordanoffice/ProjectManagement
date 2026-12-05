# Darb (درب): brand guidelines, v2

**Darb** is an AI project management tool. Its promise is in the proverb that comes with the name:

> **من سار على الدرب وصل**
> Whoever walks the path arrives.

Open `brand/index.html` in a browser for the full visual brand book.

## The name

**darb** (درب, noun, said "darb", rhymes with "garb"; plural دروب): a trail or path, especially one worn into the ground by the people who walk it.

Why it fits:

- **A path, not a pile of tasks.** Projects are journeys. Darb shows where you are and what lies ahead.
- **Marked with stones.** Desert travellers piled stones, called صُوى, along the darb so caravans could find their way. That is the logo.
- **Easy everywhere.** One syllable for English speakers, and understood across the Arab world.
- **It comes with a proverb.** من سار على الدرب وصل: keep taking the next step and you get there.

### Names considered

| Name | Arabic | Meaning | Feels | Watch out |
|---|---|---|---|---|
| **Darb** (pick) | درب | Trail, path; the proverb | Grounded, warm, moving | Abu Dhabi's road-toll system is also called Darb. Different industry, but check UAE trademarks |
| Manara | منارة | Lighthouse: a stacked tower that guides | Hopeful, bright | Widely used; close to Al-Manar, a political TV channel |
| Mizan | ميزان | Balance, like stones resting on each other, and balanced workloads | Fair, steady | Common in banking, such as Meezan Bank |
| Sanad | سند | Support: each stone holds up the next | Loyal, team-first | Very common in Gulf company names |
| Athar | أثر | Trace, footprint, impact | Thoughtful, lasting | Popular with heritage and culture brands |
| Basira | بصيرة | Foresight, insight | Wise, fits the AI | Least tied to the stones; spelled several ways in English |

**Before launch:** run trademark searches in Nice classes 9 and 42 in each launch market, then check domains such as `darb.app`, `getdarb.com`, `darbhq.com` or `darb.ai`. None of these has been checked yet.

### Product vocabulary

| English | Arabic | What it is |
|---|---|---|
| **Hadi** | هادي | The AI teammate. The name reads as both "guide" (هادٍ) and "calm" (هادئ), the two things it should be |
| **Bidaya** | بداية | Start from a goal. Hadi drafts the plan, milestones and first tasks |
| **Next step** | الخطوة التالية | The orange stone in every view: one recommended action, with the reason |
| **Mirsad** | مرصد | The lookout: risks Hadi sees coming, such as slipping dates, overloaded people or blocked work |

## The logo

The mark is unchanged from the first edition: four river stones stacked into a trail marker. Each stone stands for a layer of a project:

| Stone | Means |
|---|---|
| Base (widest) | **Goals** (الأهداف): why the project exists |
| Second | **Milestones** (المراحل): progress you can stand on |
| Third | **Tasks** (المهام): small, clear pieces of work |
| Top (orange) | **The next step** (الخطوة التالية): placed by Darb's AI |

Turned on its side, the mark is a burndown chart: the work gets smaller as you climb.

There are two wordmarks, both custom-drawn with the same stroke and round ends, never typed:

- **Latin `darb.`**: the full stop is the orange stone.
- **Arabic `درب`**: the dot under the ب is the orange stone.

In both, the orange stone comes at the end of the word. The path ends where you arrive.

### Rules

- **Direction:** Latin layouts put the mark on the left; Arabic layouts put it on the right, where reading starts. Bilingual layouts: Latin on the left, Arabic on the right.
- **Clear space:** keep the height of the orange stone empty on every side.
- **Minimum size:** full logo from 96 px wide; mark from 24 px. Below 24 px, use `darb-mark-small.svg` (three stones).
- **The top stone** is always orange and always on top. On an orange ground it turns chalk.
- **Don't** recolour the stones, tilt the mark, outline it, add stones, or set "darb" or "درب" in a font as the logo.

### Files (`brand/logo/`)

| File | Use |
|---|---|
| `darb-logo-horizontal.svg` / `-reverse` | Latin logo, light / dark grounds |
| `darb-logo-horizontal-ar.svg` / `-reverse` | Arabic logo, mark on the right |
| `darb-logo-bilingual.svg` / `-reverse` | Mark above both names |
| `darb-wordmark.svg`, `darb-wordmark-ar.svg` (+ `-reverse`) | Wordmarks alone |
| `darb-mark.svg`, `-reverse`, `-mono-black`, `-mono-white` | The mark alone |
| `darb-mark-small.svg` | Under 24 px |
| `darb-app-icon.svg`, `-square` (iOS masks), `-blaze` | App icons |
| `favicon.svg` | Browser tab; switches to chalk stones in dark mode |
| `png/` | App icons 1024 / 512 / 192 / 180, favicons 32 / 16, logo PNGs |

Every logo comes from one script. To change the stones or letters, edit the numbers in `brand/tools/build_logo.py`, then run these three commands:

```bash
python3 brand/tools/build_logo.py
```

```bash
node brand/tools/export_png.js
```

```bash
python3 brand/tools/build_book.py
```

## Colour

Everything is stone, apart from one trail-blaze orange. Walkers paint a blaze on rocks to mark the route; Darb uses orange the same way, rarely and only for what the AI wants you to look at. Keep orange under about 5% of a screen.

| Name | Hex | Role | Contrast |
|---|---|---|---|
| Basalt | `#1B1D20` | Text, dark grounds, the stones | 16.9:1 on white |
| Granite | `#4A4F57` | Secondary text, icons | 8.2:1 on white |
| Slate | `#8A9099` | Borders, disabled, hints on dark | 5.3:1 on basalt |
| Limestone | `#EAE7E1` | Main ground | 13.7:1 with basalt |
| Chalk | `#F6F4F0` | Panels, cards, reverse logo | 15.4:1 with basalt |
| Night | `#141517` | Dark-mode ground | 16.6:1 with chalk |
| **Blaze** | `#FF5A1F` | The AI stone, primary buttons | 5.4:1 with basalt; not for text on light |
| Ember | `#B53A0A` | Orange text and links on light | 5.9:1 on white |

Status: **Moss** `#2E7D52` done, **Tarn** `#2B63D9` info, **Ochre** `#B97A0E` at risk (fills only, basalt text on it), **Garnet** `#C42B45` blocked.

**Orange buttons take basalt text.** White on blaze is only 3.1:1 and fails WCAG AA for normal text.

All of this is in `brand/tokens.css` as CSS variables, with light and dark themes.

## Type

- **Figtree** for Latin text: round and open like the wordmark, clear at 13 px.
- **IBM Plex Sans Arabic** for Arabic text: steady and legible at small sizes, with weights that match Figtree.
- **JetBrains Mono** for IDs, durations and figures that must line up: `DRB-142`, `3d 4h`, `68%`.

All three are free on Google Fonts.

| Style | Latin | Arabic |
|---|---|---|
| Display | 52 / 1.05, 800, tracking -0.02em | 42 / 1.4, 700 |
| Heading | 32 / 1.1, 700 | 30 / 1.5, 700 |
| Title | 20 / 1.3, 700 | 20 / 1.6, 700 |
| Body | 16 / 1.55, 400 | 17 / 1.7, 400 |
| Label | 13 / 1.3, 600 | 14 / 1.6, 600 |

Never add letter-spacing to Arabic, and never stretch Arabic words with kashida (ـ).

## Voice

Talk like a good trail guide: calm, plain, always pointing at the next step. Arabic copy is written in clear Modern Standard Arabic, never translated word for word from English.

- **Calm (هادئ).** No alarms, no exclamation marks, no red unless something is truly blocked.
- **Clear (واضح).** Plain words, real numbers, names and dates. "Two days late" beats "timeline impacted".
- **One step ahead (يسبقك بخطوة).** Every message ends with what to do next, and offers to do it. Hadi suggests; people decide.

| Write | Not |
|---|---|
| Design review moved to Thursday. Two tasks now land after launch. Want me to rebalance them? | URGENT!! Your project timeline has been impacted by a change! |
| انتقلت مراجعة التصميم إلى الخميس، وصارت مهمتان تنتهيان بعد الإطلاق. هل أعيد توزيعهما؟ | عاجل!! تم التأثير على الجدول الزمني الخاص بمشروعك بسبب تغيير! |
| Nothing here yet. What is the project's goal? I'll lay out the first milestones. | No data available. Click "Create" to get started on your journey! |
| لا شيء هنا بعد. ما هدف المشروع؟ سأرسم لك المراحل الأولى. | لا توجد بيانات متاحة. قم بالضغط على «إنشاء» لبدء رحلتك! |
| Next step: Layla's sign-off on the pricing page. It unblocks four tasks. | AI-powered insight: leverage synergies to optimise task throughput. |
| الخطوة التالية: اعتماد ليلى لصفحة الأسعار، فهو يفتح الطريق أمام أربع مهام. | رؤية مدعومة بالذكاء الاصطناعي: الاستفادة من أوجه التآزر لتحسين إنتاجية المهام. |

Arabic writing rules for the product:

- Prefer the active voice and a real verb: no «تم + verbal noun», no «قام بـ», no «الخاص بك» (write حسابك, not الحساب الخاص بك).
- Buttons and prompts avoid gendered imperatives where they can: use a verbal noun (مراسلة ليلى) or a question (ما هدف المشروع؟).
- Use Western digits (0–9) and the pan-Arab month names (يناير، فبراير…) unless a market asks otherwise.
- Use Arabic punctuation: ، ؛ ؟ and «…».

### Taglines

| Line | Use |
|---|---|
| **من سار على الدرب وصل** ("Whoever walks the path arrives.") | Primary line, used as written in every market |
| **Know the next step.** / **خطوتك التالية، واضحة دائمًا** | Product line, for the site and app stores |
| **Step by step.** / **خطوة بخطوة** | Onboarding and empty states |

## In the product

- The orange stone marks every Hadi suggestion, so people learn one signal: orange means Hadi has a next step.
- Status markers and avatars are small stones (wide ovals), not circles.
- Arabic is a first-class layout, mirrored from right to left. Use CSS logical properties (`margin-inline-start`, `padding-inline-end`) so one stylesheet serves both directions.
- Task IDs (`DRB-142`), numbers and Latin names stay left-to-right inside Arabic text.
- Loading uses the logo's own motion: stones drop in base first, the orange stone last (750 ms each, 180 ms stagger).
