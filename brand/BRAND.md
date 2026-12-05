# Almodeer (المدير): brand guidelines, v4

**Almodeer** is an AI project management tool. The name is المدير, "the manager", written in English letters. The AI is the manager itself: people ask almodeer, and almodeer answers, plans and follows up.

> **كل مشروع يحتاج مديرًا**
> Every project needs a manager.

Open `brand/index.html` in a browser for the full visual brand book.

## The name

**almodeer** (المُدير, noun, said "al-mo-deer" with the stress on "deer"): the manager, the person who runs things, keeps the plan on track and makes the call. From the root د و ر, to turn: the one who keeps things moving.

Why it fits:

- **Says what it does.** Arabic speakers know what it is before they open it.
- **The AI is the manager.** No separate assistant name to learn.
- **The same stones.** A good manager stacks the work into something that stands, so the logo stays as it was.

### Names considered

| Name | Arabic | Meaning | Feels | Watch out |
|---|---|---|---|---|
| **Almodeer** (pick) | المدير | The manager | Clear, confident, instantly understood | An everyday word: hard to trademark on its own and hard to find in search. Protect the logo and the spellings |
| Modeer | مدير | A manager, without "the" | Shorter, more like a brand | Same trademark problem, and it loses the confident "the" |
| Manara | منارة | Lighthouse: a stacked tower that guides | Hopeful, bright | Widely used; close to Al-Manar, a political TV channel |
| Mizan | ميزان | Balance, like stones resting on each other, and balanced workloads | Fair, steady | Common in banking, such as Meezan Bank |
| Sanad | سند | Support: each stone holds up the next | Loyal, team-first | Very common in Gulf company names |
| Basira | بصيرة | Foresight, insight | Wise, fits the AI | Least tied to the stones; spelled several ways in English |

**Before launch:**

- People will also type `almudeer`, `almudir` and `al-modeer`. Register those domains and social handles too, and point them at the main one.
- Run trademark searches in Nice classes 9 and 42 in each launch market. Because المدير is an everyday word, the registrable asset is mostly the logo and the exact spelling.
- Check domains such as `almodeer.com`, `almodeer.app` or `almodeer.ai`. None of these has been checked yet.

### Writing the name

- In running English text: **Almodeer** at the start of a sentence, otherwise **almodeer** when it speaks as the AI ("almodeer moved the review") or **Almodeer** as the company. Pick one per product and keep it.
- In Arabic: **المدير**. Never mix scripts inside one word.

### Product vocabulary

| English | Arabic | What it is |
|---|---|---|
| **Almodeer** | المدير | The AI manager itself. It reads the whole project, plans, follows up and looks ahead |
| **Bidaya** | بداية | Start from a goal. Almodeer drafts the plan, milestones and first tasks |
| **Next step** | الخطوة التالية | The orange stone in every view: one recommended action, with the reason |
| **Mirsad** | مرصد | The lookout: risks almodeer sees coming, such as slipping dates, overloaded people or blocked work |

## The logo

The mark is unchanged from the first edition: four river stones stacked into a trail marker. Each stone stands for a layer of a project:

| Stone | Means |
|---|---|
| Base (widest) | **Goals** (الأهداف): why the project exists |
| Second | **Milestones** (المراحل): progress you can stand on |
| Third | **Tasks** (المهام): small, clear pieces of work |
| Top (orange) | **The next step** (الخطوة التالية): placed by almodeer, the AI manager |

Turned on its side, the mark is a burndown chart: the work gets smaller as you climb.

There are two wordmarks, both custom-drawn with the same stroke and round ends, never typed:

- **Latin `almodeer.`**: the full stop is the orange stone.
- **Arabic `المدير`**: the two dots under the ي are orange stones.

In both, the orange stones come at the end of the word. A manager's last word is the next step.

The logo is always flat. Depth is kept for two places: the **app icon** and the **dimensional mark** for large digital uses such as a site hero or a keynote slide. There, the stones are lit from above with a soft shadow on the stone below, and the orange stone wears the Glow gradient.

### App icon

One icon in the three iOS home screen modes:

- **Light:** dark stones on a white-to-cloud ground.
- **Dark:** silver stones on black.
- **Tinted:** grey stones with a white top stone, so the system tint lands on the AI stone.

Ship the `-square` versions to app stores and asset catalogs; the platform applies its own corner mask.

### Rules

- **Direction:** Latin layouts put the mark on the left; Arabic layouts put it on the right, where reading starts. Bilingual layouts: Latin on the left, Arabic on the right.
- **Clear space:** keep the height of the orange stone empty on every side.
- **Minimum size:** full logo from 120 px wide; mark from 24 px. Below 24 px, use `almodeer-mark-small.svg` (three stones).
- **The top stone** is always orange and always on top. On an orange ground it turns white.
- **Don't** recolour the stones, tilt the mark, outline it, add stones, or set "almodeer" or "المدير" in a font as the logo.

### Files (`brand/logo/`)

| File | Use |
|---|---|
| `almodeer-logo-horizontal.svg` / `-reverse` | Latin logo, light / dark grounds |
| `almodeer-logo-horizontal-ar.svg` / `-reverse` | Arabic logo, mark on the right |
| `almodeer-logo-bilingual.svg` / `-reverse` | Mark above both names |
| `almodeer-wordmark.svg`, `almodeer-wordmark-ar.svg` (+ `-reverse`) | Wordmarks alone |
| `almodeer-mark.svg`, `-reverse`, `-mono-black`, `-mono-white` | The mark alone |
| `almodeer-mark-small.svg` | Under 24 px |
| `almodeer-app-icon.svg`, `-dark`, `-tinted` (+ `-square` for iOS masks) | App icon in the three home screen modes |
| `almodeer-mark-dimensional.svg` / `-reverse` | The mark with depth, for heroes and slides |
| `favicon.svg` | Browser tab; switches to light stones in dark mode |
| `png/` | App icons 1024 in all three modes, 512 / 192 / 180, favicons 32 / 16, dimensional marks, logo PNGs |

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

Almost no colour, which is why the orange works. White, cloud grey and near-black carry everything, so the work stays in front. Orange has one job: almodeer, the AI. Keep it near 3% of a screen.

| Name | Hex | Role | Contrast |
|---|---|---|---|
| White | `#FFFFFF` | Main ground, cards | 16.8:1 with ink |
| Cloud | `#F5F5F7` | Section grounds, the reverse logo | 15.5:1 with ink |
| Hairline | `#D2D2D7` | Dividers and borders | Never for text |
| Silver | `#86868B` | Placeholders; second lines on black | 5.8:1 on black |
| Graphite | `#6E6E73` | Second lines and icons | 5.1:1 on white |
| Ink | `#1D1D1F` | Text, the stones, primary buttons | 16.8:1 on white |
| Night | `#1C1C1E` | Dark-mode cards and panels | 15.6:1 with cloud |
| Black | `#000000` | Dark-mode ground | 19.3:1 with cloud |

**Orange, for almodeer only**

| Name | Hex | Role | Contrast |
|---|---|---|---|
| **Orange** | `#FF5F1A` | The AI stone. Fills and marks, never body text | 3.0:1 on white, 6.9:1 on black |
| Deep orange | `#C2410C` | Orange text and links on light grounds | 5.2:1 on white |
| Bright orange | `#FF7A3D` | Orange text and links on dark grounds | 8.1:1 on black |
| **Glow** | `#FFB23F` → `#FF5F1A` → `#F2386B`, 120° | The orange stone in the app icon and dimensional mark; a thin edge on AI cards while almodeer speaks | Never behind text |

Status colours are small stones, always next to a text label: **Green** `#1E9E4A` done, **Blue** `#0071E3` links and selection, **Amber** `#E8A100` at risk (fills only), **Red** `#D92D3A` blocked.

**Buttons are black pills with white text** (white with ink text in dark mode). Orange is never a button colour: white on orange is only 3.0:1, and orange buttons would dilute the AI signal.

All of this is in `brand/tokens.css` as CSS variables, with light and dark themes.

## Type

- **Inter** for Latin text: neutral, precise, very clear at small sizes. Headlines are bold and tracked tight.
- **IBM Plex Sans Arabic** for Arabic text: steady and legible at small sizes, with weights that match Inter.
- **Figures** (`MDR-142`, `3d 4h`, `68%`) use Inter's tabular numbers, so there is no third typeface.
- **Native apps** use the platform's system font instead, so they feel at home on each platform.

Both web fonts are free on Google Fonts.

| Style | Latin | Arabic |
|---|---|---|
| Display | 56 / 1.05, 700, tracking -0.035em | 46 / 1.35, 700 |
| Heading | 34 / 1.1, 700, tracking -0.025em | 30 / 1.5, 700 |
| Title | 21 / 1.3, 600 | 20 / 1.6, 600 |
| Body | 17 / 1.5, 400 | 18 / 1.75, 400 |
| Label | 13 / 1.35, 500 | 14 / 1.6, 500 |

Headlines can run in two tones: a short statement in ink, then a second sentence in graphite ("Almost no colour. That is why the orange works."). Never add letter-spacing to Arabic, and never stretch Arabic words with kashida (ـ).

## Voice

Talk like the best manager you ever had: calm, plain, always pointing at the next step. Arabic copy is written in clear Modern Standard Arabic, never translated word for word from English.

- **Calm (هادئ).** No alarms, no exclamation marks, no red unless something is truly blocked.
- **Clear (واضح).** Plain words, real numbers, names and dates. "Two days late" beats "timeline impacted".
- **One step ahead (يسبقك بخطوة).** Every message ends with what to do next, and offers to do it. Almodeer suggests; people decide.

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
| **كل مشروع يحتاج مديرًا** / **Every project needs a manager.** | Primary line |
| **Know the next step.** / **خطوتك التالية، واضحة دائمًا** | Product line, for the site and app stores |
| **Step by step.** / **خطوة بخطوة** | Onboarding and empty states |

## In the product

- The interface is white, grey and black. Primary buttons are black pills; secondary buttons are grey pills.
- The glowing stone and a thin Glow edge mark every suggestion from almodeer, so people learn one signal: orange means almodeer has a next step.
- Status markers and avatars are small stones (wide ovals), not circles. Avatars are grey monograms.
- Light and dark modes are equal: dark mode is pure black with silver stones.
- Arabic is a first-class layout, mirrored from right to left. Use CSS logical properties (`margin-inline-start`, `padding-inline-end`) so one stylesheet serves both directions.
- Task IDs (`MDR-142`), numbers and Latin names stay left-to-right inside Arabic text.
- Loading uses the logo's own motion: stones drop in base first, the orange stone last (800 ms each, 160 ms stagger, easing `cubic-bezier(.32, .72, 0, 1)`).
