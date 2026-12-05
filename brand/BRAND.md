# Cairn: brand guidelines, v1

**Cairn** is an AI project management tool. Its promise is in the tagline: **Know the next step.**

Open `brand/index.html` in a browser for the full visual brand book.

## The name

**cairn** (noun, said "kern"): a pile of stones raised as a landmark, marking a trail across open ground. Walkers add a stone as they pass.

Why it fits:

- **Progress you can see.** Each stone is visible work, and the stack shows how far you have come.
- **Built together.** Walkers add stones as they pass. Teams add work the same way.
- **A guide for what comes next.** A cairn shows the way ahead. So does the AI.

### Names considered

| Name | Meaning | Feels | Watch out |
|---|---|---|---|
| **Cairn** (pick) | Stones that mark the trail | Calm, human, guiding | Some existing companies use it; search trademarks in software classes |
| Kairo | From *kairos*, Greek for "the right moment" | Sharp, techy, modern | Crowded: many apps and firms use Kairo or Kairos |
| Ordo | Latin for "order" | Quiet, enterprise, serious | Generic; short domains hard to get |
| Tessel | From *tessellate*: pieces that fit together | Precise, crafted | Was the name of a developer hardware board |
| Waymark | A sign that marks a route | Clear, outdoorsy | Says the idea plainly, so less ownable |

**Before launch:** run a trademark search in Nice classes 9 and 42, then check domains such as `cairn.app`, `getcairn.com`, `cairnhq.com` or `usecairn.ai`. None of these has been checked yet.

### Product vocabulary

- **Scout**: the AI teammate inside Cairn. It reads the whole project and looks ahead.
- **Trailhead**: start from a goal. Scout drafts the plan, milestones and first tasks.
- **Next step**: the orange stone in every view. One recommended action, with the reason.
- **Lookout**: risks Scout sees coming, such as slipping dates, overloaded people or blocked work.

## The logo

The mark is four river stones stacked into a cairn. Each stone stands for a layer of a project:

| Stone | Means |
|---|---|
| Base (widest) | **Goals**: why the project exists |
| Second | **Milestones**: progress you can stand on |
| Third | **Tasks**: small, clear pieces of work |
| Top (orange) | **The next step**: placed by Cairn's AI |

Turned on its side, the mark is a burndown chart: the work gets smaller as you climb.

The wordmark is custom-drawn, never typed: a monoline with round ends, and the dot of the *i* is the same orange stone.

### Rules

- **Clear space:** keep the height of the orange stone empty on every side.
- **Minimum size:** full logo from 96 px wide; mark from 24 px. Below 24 px, use `cairn-mark-small.svg` (three stones).
- **The top stone** is always orange and always on top. On an orange ground it turns chalk.
- **Don't** recolour the stones, tilt the mark, outline it, add stones or set "cairn" in a font as the logo.

### Files (`brand/logo/`)

| File | Use |
|---|---|
| `cairn-logo-horizontal.svg` / `-reverse` | Primary logo, light / dark grounds |
| `cairn-logo-stacked.svg` / `-reverse` | Square-ish spaces |
| `cairn-mark.svg`, `-reverse`, `-mono-black`, `-mono-white` | The mark alone |
| `cairn-mark-small.svg` | Under 24 px |
| `cairn-wordmark.svg` / `-reverse` | Wordmark alone |
| `cairn-app-icon.svg`, `-square` (iOS masks), `-blaze` | App icons |
| `favicon.svg` | Browser tab; switches to chalk stones in dark mode |
| `png/` | App icons 1024 / 512 / 192 / 180, favicons 32 / 16, logo PNGs |

Every logo comes from one script. To change the stones, edit the numbers in `brand/tools/build_logo.py`, then run:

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

Everything is stone, apart from one trail-blaze orange. Walkers paint a blaze on rocks to mark the route; Cairn uses orange the same way, rarely and only for what the AI wants you to look at. Keep orange under about 5% of a screen.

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

- **Figtree** (Google Fonts) for all words: round and open like the wordmark, clear at 13 px.
- **JetBrains Mono** for IDs, durations and figures that must line up: `CRN-142`, `3d 4h`, `68%`.

| Style | Size / line height, weight |
|---|---|
| Display | 52 / 1.05, 800, tracking -0.02em |
| Heading | 32 / 1.1, 700 |
| Title | 20 / 1.3, 700 |
| Body | 16 / 1.55, 400 |
| Label | 13 / 1.3, 600, sentence case |

## Voice

Talk like a good trail guide: calm, plain, always pointing at the next step.

- **Calm.** No alarms, no exclamation marks, no red unless something is truly blocked.
- **Clear.** Plain words, real numbers, names and dates. "Two days late" beats "timeline impacted".
- **One step ahead.** Every message ends with what to do next, and offers to do it. Scout suggests; people decide.

| Write | Not |
|---|---|
| Design review moved to Thursday. Two tasks now land after launch. Want me to rebalance them? | URGENT!! Your project timeline has been impacted by a change! |
| Nothing here yet. Tell me the goal and I'll lay out the first milestones. | No data available. Click "Create" to get started on your journey! |
| Next step: get Lena's sign-off on pricing. It unblocks four tasks. | AI-powered insight: leverage synergies to optimise task throughput. |

**Taglines:** *Know the next step.* (primary) · *Projects that find their way.* (launch, ads) · *One stone at a time.* (onboarding, empty states)

## In the product

- The orange stone marks every AI suggestion, so people learn one signal: orange means Scout has a next step.
- Status markers and avatars are small stones (wide ovals), not circles.
- Loading uses the logo's own motion: stones drop in base first, the orange stone last (750 ms each, 180 ms stagger).
