# Almodeer: design system

Version 3, 6 December 2026, revised on 7 December 2026. Version 3 adds the four spaces (section 8) and the rules for showing data (section 14), from the owner's additions to the brief of 6 December 2026. The revision brings sections 8 and 14 into line with the other additions documents: three things, then "Show more", on Today at every size; the work bar's and timeline's titles; the timeline's contract line and deadline ticks; the words for amber and red; the meeting visuals; Run for an observer invited to a meeting, from step 3d; the health rings' Arabic name, and who sees them; the lifecycle track on Report → Stages; the Arabic word for a milestone; the caption and date on each request on the sponsor's home, and the "Since", "Updated" and "Why" beside the sponsor's status; the titles of the finish forecast and of the sponsor's milestone block; and the work bar's Arabic summary. It also gives the source of the bundled fonts' licences (section 4.1) and of the icons' licence (section 13), and bases the Word and PowerPoint chart format on the `docx` library's own requirement (section 14.6). A second revision on 7 December 2026 lays the foundations of the interface redesign (`docs/redesign.md` section 1): orange becomes the one accent (decision D13, principle 4 and section 3.2), corners are drawn continuous through the shared components (section 5), the elevation levels are applied strictly (section 6.1), and three moves join the motion tokens (section 7). A third revision on 23 December 2026 brings the settled look of brief pages (section 15): pages of tiles, late in crimson, dark as neutral greys with no light behind it, and the orange action in the brand's exact orange in both appearances. Version 2 (5 December 2026) is the "lit canvas" redesign the owner asked for after Phase 0 (section 2.1). This applies the Almodeer brand (`brand/BRAND.md`, `brand/tokens.css`) to the product. It does not change the brand. Where a brand colour fails contrast in a particular use, section 3.3 says so and proposes the nearest compliant shade for that use only, for the owner to approve.

Tokens live in `packages/tokens` as TypeScript and are the only source of colour, type, space, radius, elevation, material and motion values in the app and the exports. No component hard-codes a value.

## 1. What we take from Apple's guidelines

Read on 5 December 2026: the Human Interface Guidelines (foundations, materials, layout, typography, motion, accessibility, tab bars, sheets, sidebars) and Apple's Liquid Glass documentation, through the HIG pages and Apple's developer articles on adopting the new design.

| Guideline | What Almodeer does |
|---|---|
| Liquid Glass is for the navigation and control layer that floats above content, never for content itself | Glass is only what floats: the sidebar and the rail, a phone's two bars, Deputy's button, menus, cards that open from a mark, panels, sheets and search (section 6.2). Pages, tables, documents and drawings are solid |
| Never stack glass on glass | No pane is drawn inside another. What is lit inside one, the place you are in or a field, is a plain patch of it. A sheet dims the page and the bars beneath it |
| Regular glass is the default; clear glass only over rich media; tint sparingly to signal a primary action | We use the regular variant everywhere. There is no rich media under our controls, so clear glass is not used. No pane is coloured: the main action is solid orange with a lit edge |
| Corners are concentric with their container | One radius scale and a concentric rule (section 5) |
| System type styles with Dynamic Type | A seven-size scale that maps to the iOS styles, and all text scales to 200% (section 4) |
| Tab bars: up to five tabs for navigation; search can sit as a separate trailing item; an accessory can sit above the bar | Four tabs, one per space (section 8). The Deputy button is discussed in section 8.3, because the brief's centre button departs from this guidance |
| Sheets use detents and can be dismissed by dragging | Phone sheets have medium and large detents and a grabber; desktop uses side panels and dialogs instead |
| Honour Reduce Transparency, Increase Contrast and Reduce Motion with designed alternatives | Every material and animation has a designed alternative (sections 6 and 7) |
| Minimum 44 by 44 point hit targets | All touch targets are at least 44 by 44; desktop pointer targets at least 32 high with 44 wide hit areas where space allows, never below WCAG's 24 |
| SF, the system font on Apple platforms, is provided by the system | The system font is used where the system provides it. We ship no Apple fonts on Android or the web |
| App icons are layered for light, dark, clear and tinted appearances | The brand already supplies light, dark and tinted icons (`brand/logo/`). The layered Icon Composer file is produced at the store release gate |

## 2. Principles in practice

1. **One thing per screen.** Every screen passes the review in section 12 before it ships. The one thing is the ink spotlight card where a screen has a next step.
2. **Content is solid, controls float.** If something is not a control, it is not glass. What is read stays solid, and what floats over it is glass.
3. **Light behind, never on.** Colour and light live behind the interface (section 15.2), never behind text that has to be read.
4. **Orange is the one accent.** Almodeer orange marks the one main action and where you are: the current page in the sidebar and the rail, and the current tab. A segmented control stays neutral, its chosen segment raised, as the phone's own control is. Labels on orange are ink, never white. Deputy is recognised by its orange stone, its name and its glow edge, which nothing else carries; on the canvas, orange light sits only where Deputy lives. Links and focus are blue, and status uses small coloured stones always next to a word.
5. **Strong type, quiet chrome.** Hierarchy comes from size, weight and space. Page titles stand in Inter.
6. **Colour tells things apart, never status.** A face carries its side's colour (section 3.5); status keeps its stones and words.
7. **Every state is designed.** Empty, loading, partial, error, offline, success, disabled, long text and right-to-left (section 9).
8. **Answer first, then show why.** A page that holds data opens with one sentence that states the answer and one visual that shows why; the detail follows (section 14).

### 2.1 Why version 2

After Phase 0 the owner found the interface "boring" and pointed to a frosted-glass floating sidebar as the direction. Version 2 follows that direction and was checked against current practice: Linear's 2026 refresh and its liquid-glass work, Apple's Liquid Glass overview, and 2026 dashboard surveys (Muzli, SaaSFrame, Kitbase), which all favour floating translucent navigation, bento grids of solid cards, one strong focal card and restrained colour.

The brief lists glass, blur, gradients and shadow used as decoration, or anywhere they reduce legibility, among the things not to do. Version 2 uses more of all three than version 1, at the owner's request, under these limits:
- Glass is only on the navigation and control layer, never under content.
- Every text colour on glass or on the canvas is measured over the worst that can lie beneath it, and the tests fail below 4.5:1 (section 6.2 for glass, `packages/tokens/src/contrast.test.ts` and `roles.test.ts` for what is solid).
- Under Reduce Transparency or Increase Contrast the glass becomes solid and the light behind it goes, and under Reduce Motion nothing drifts or fades in.

## 3. Colour

### 3.1 Neutrals and roles

| Role | Light | Dark | Use |
|---|---|---|---|
| `paper` | #FFFFFF | #0F0F11 | The page |
| `quiet` | #F1F1F4 | #19191C | A band of a page |
| `raised` | #FFFFFF | #232327 | Cards |
| `fill` | #E8E8ED | #2E2E34 | Pressed and selected rows, segmented control track, input fill |
| `ink` | #1D1D1F | #F5F5F7 | Primary text and icons |
| `ink-muted` | #636366 (proposed, section 3.3) | #A6A6AE | Secondary text on every surface and the canvas; glass has its own (section 6.2) |
| `line` | #D2D2D7 | #34343A | Hairlines (decorative separators only; never the only boundary of a control) |
| `button` | #1D1D1F | #F5F5F7 | The ink fill: the spotlight card, toasts, hover labels and strong badges |
| `on-button` | #FFFFFF | #1D1D1F | Text on the ink fill |
| `on-button-muted` | #A1A1A6 | #636366 | Secondary text on the ink spotlight |
| `canvas` | #F2F2F5 | #0F0F11 | The canvas behind everything (section 6.4) |
| `card` | #FFFFFF | #19191C | Content cards on the canvas |

Dark appearance is neutral greys, and expresses depth with lighter ones: `paper` (#0F0F11), then `quiet` (#19191C), then `raised` (#232327), and `fill` (#2E2E34) on any of them. Muted text (#A6A6AE) stops at `fill`, where it measures 5.58:1. Nothing glows there, and no large area has a colour: section 15.3 says why.

### 3.2 Accent and status

| Token | Value | Use |
|---|---|---|
| `accent` | #FF5F1A | The one accent (decision D13): the fill of the one main action, and the marker of where you are (the current page in the sidebar and the rail, the current tab). Fills only, never text; orange words on glass use `accentInk` (section 6.2) |
| `accentHover` | #F25415 | The accent while hovered or pressed |
| `on-accent` | #1D1D1F in both | The label and icon on the accent. Ink on #FF5F1A measures 5.53:1, and on the hover shade 4.85:1. White on #FF5F1A measures 3.04:1, which fails, so labels on orange are never white |
| Deputy's orange | #FF5F1A | Deputy's mark, and the middle of its glow edge. Never text |
| `deputy-ink` | #C2410C light, #FF7A3D dark | Orange text, only for Deputy's name and links inside Deputy's own messages |
| `deputy-glow` | #FFB23F → #FF5F1A → #F2386B | The edge of a Deputy card and Deputy's button. Nowhere else |
| `link` | see 3.3 | Links and the focus ring |
| `green` | #1E9E4A | On track, done (stone) |
| `amber` | #E8A100 | At risk (stone, fills only) |
| `red` | #DB1F45 | Late, over its budget, blocked, destructive (stone, badge, destructive button fill). In words it is `red-ink`: #B5143A light, #F28C9D dark |

**Late is crimson, never the brand's own red.** #D92D3A stands so near the orange that a late date read as the action beside it. #DB1F45 is a clear step away, and every late mark, word, drawing and export takes it from one place (`crimson` in `packages/tokens/src/color.ts`). In dark both the mark (#E25C74) and the word (#F28C9D) are softer on a brief page, because a strong red on near-black glares.

The accent is the brand's exact orange in both appearances. In light appearance the orange measures 2.5:1 to 3.0:1 against the grounds beside it (2.49:1 on the segmented track, 3.04:1 on white), so the current place is told by more than its colour: its icon is filled or its label semibold, and screen readers hear that it is current or chosen.

Status colour is never the only signal: every stone has a word beside it ("At risk"), and every state that matters has an icon or text change as well.

**One map of status colours** (UX-46), in `apps/app/src/ui/statusColours.ts`, used by every page, so a colour means one thing everywhere:
- **red** (the crimson of section 3.2): late, overdue, will miss, more work than working days, and a high risk or finding;
- **amber**: at risk or behind, and a medium risk or finding, nothing else;
- **green**: done, approved, confirmed, sure and kept;
- **grey or ink**: neutral states, such as Draft, a second-opinion point still open, Waiting, Ready, No check-in yet, Likely, On track, Full, a low risk and a rejected fact.

"Ready" is neutral, not green, and a late task shows no "Ready" at all: its red date says what matters. A plan's Draft is grey, never amber. The task panel opens with one plain sentence of the task's state, "Late: due 10 Feb, 50% done, owner says at risk.", with a dot in its state's colour, in place of a row of coloured labels.

**Plan bars** (UX-21) have their own pairs, a lighter part still to do and a darker part done (in dark appearance the part done is the brighter), each at least 3:1 against a card, checked in `packages/tokens/src/contrast.test.ts`:

| Token | Light | Dark | Use |
|---|---|---|---|
| `bar`, `barDone` | #3D8AE6, #0058B0 | #3477CC, #7DB9FF | The plan as it stands |
| `barCritical`, `barCriticalDone` | #E25A64, #A51E2A | #D92D3A, #FF8A84 | The critical path, only while it is shown |
| `barBehind`, `barBehindDone` | #B57E00, #7A5200 | #9A6700, #E8A100 | Behind on its own work |

A done bar uses `green`. A late bar keeps its colour and ends in `red`, with a red hatched stretch from its finish to today. The outline on a phone or an upright tablet draws its small bars in the same colours; as it never shows the critical path, `barCritical` does not appear there, and a late task says so with its red dot.

**Dates say what they are and whose they are.** The same words are used on every page, in both languages:
- "Due" is only ever the agreed date (a contract deadline, else the baseline's finish). The plan's date is "planned". Where they differ they share one line, "Due 18 Apr · planned 25 Apr" / "مستحقة في 18 أبريل · مخطط لها 25 أبريل", and only the part that is the problem turns red: the planned date when it is later, the due date once it has passed.
- A key date is named for what it is, "Go-live due 31 Aug 2027 (Clause 4.4) · 26 Sep if the rest goes to plan, or 8 Dec at the pace so far", never a bare "Finishes" and never the untouched plan's day. People who do not see the plan get the agreed date alone.
- An estimate says when it was given, "Sure, said on 17 February"; once the due date has passed without the owner's own date it turns grey with "Out of date", and overdue work shows the owner's own date, "Expected 18 Mar".
- Green is only for what is true today: "No contract date missed", never "Every date met".

### 3.3 Contrast findings and proposed shades

Every text pairing was measured (WCAG 2.2 relative luminance). These brand uses fail, and each has a proposed shade for that use only. The owner approved the light red text shade #C42532 and the bar orange #B33C0D on 7 December 2026. The other proposed shades are used until the owner decides, and `docs/status.md` lists them as open.

| Use | Brand value | Measured | Proposed for this use | Measured |
|---|---|---|---|---|
| Link text on `surface` (light) | #0071E3 | 4.31:1 on #F5F5F7 | #0066CC for all blue text on light grounds (fills, focus ring and buttons keep #0071E3) | 5.11:1 on #F5F5F7, 5.57:1 on white |
| Muted text in light appearance (version 2): on the canvas where its light is strongest, and on `fill` | #6E6E73 (graphite) | 3.89:1 on the canvas at its strongest light; 4.15:1 on #E8E8ED | #636366 for all muted text in light appearance (graphite stays the brand's colour everywhere else) | 4.5:1 or more at every measured point; 4.90:1 on #E8E8ED |
| Red text in dark appearance (a date past due, error messages) | #D92D3A | 3.55:1 on #1C1C1E | #F28C9D, crimson in words on dark grounds (the stone and button fill are #DB1F45, section 3.2) | 7.53:1 on #19191C, 5.79:1 on #2E2E34 |
| Red text in light appearance (a date past due, error messages) on `surface` and `fill` | #D92D3A | 4.39:1 on #F5F5F7 | #B5143A, crimson in words on light grounds. It replaces #C42532, which the owner approved on 7 December 2026 | 6.17:1 on #F5F5F7, 5.50:1 on #E8E8ED, 6.72:1 on white |
| Orange words on glass, light appearance | #FF5F1A | under 4.5:1 over glass when something dark passes beneath it | `accentInk`: #8F2F08 in a panel or a menu, #772606 in the thinner bars. The chosen tab's picture keeps #FF5F1A over its name in ink, and the main button's fill keeps it under its ink label | 4.5:1 or more over anything beneath (section 6.2) |
| Green text (rare: "Confirmed") | #1E9E4A | 3.47:1 on white | #167A39 light, #30D158 dark | 5.42:1, 8.42:1 |
| Amber stone as a graphic | #E8A100 | 2.20:1 on white | The stone keeps #E8A100 and gains a 1 px inner edge of #9A6700, so its outline reaches 4.87:1. Amber is never text; the "At risk" label is ink | 4.87:1 |

Pairings that pass and are used as they are: ink on every surface (13.8:1 or more), white on the blue button (4.70:1), muted text on `bg`, `surface` and `raised` in both appearances (4.66:1 or more), `deputy-ink` on its grounds (4.76:1 or more), dark link #409CFF on #2E2E34 (4.77:1).

### 3.4 Increased contrast (unchanged)

When the system asks for more contrast (`prefers-contrast: more` on the web, Increase Contrast on iOS, high-contrast text on Android): `ink-muted` becomes #3A3A3C light and #D1D1D6 dark; `line` becomes #8E8E93 light and #8E8E93 dark and is drawn on every control boundary; glass becomes solid (section 6); the focus ring thickens from 2 to 3 px.

### 3.5 Identity colours

A face says whose side a person is on: the client's is violet (`faceClient`), a vendor's teal (`faceVendor`), and our side's, the sponsor's included, neutral (`faceUs`). Each carries its initials at 4.5:1 or more, checked in `packages/tokens/src/roles.test.ts`, and none is orange or a status colour.

A project has no colour of its own on the pages of the new look: its name tells it apart. It still keeps its place among the six colours that the old look gave projects, #0066CC, #6E4BD8, #0F766E, #B4235A, #5856D6 and #8944AB (`project.identity`, migration 0111): each project made takes the place fewest of its organisation's projects hold, the first on a tie, so should a page draw them again, the first six never share one.

## 4. Type

### 4.1 Faces

| Platform | Latin | Arabic |
|---|---|---|
| iOS, iPadOS, macOS (native) | The system font (SF Pro, provided by the system) | The system Arabic font (SF Arabic) |
| Web | The system font stack: `-apple-system, system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif`, so each platform shows its own face | IBM Plex Sans Arabic, bundled with the app, so Arabic looks the same on every computer |
| Android | The system font (Roboto) | IBM Plex Sans Arabic, bundled |
| Display (page titles, the greeting, the spotlight, card titles, sign-in, about, empty states) | Inter, the brand typeface, bundled | IBM Plex Sans Arabic |

Fonts are bundled with the app, never loaded from a font CDN, so the app works offline and no third party sees usage.

**Licences**, checked on 7 December 2026 in the installed packages. Both bundled faces come from the npm packages in `pnpm-lock.yaml`: `@expo-google-fonts/inter` 0.4.2 (in `apps/app/package.json`) and `@expo-google-fonts/ibm-plex-sans-arabic` 0.4.2 (in `apps/app/package.json` and `apps/server/package.json`). Each package ships a `LICENSE_FONT` file, installed at `apps/app/node_modules/@expo-google-fonts/inter/LICENSE_FONT` and `apps/app/node_modules/@expo-google-fonts/ibm-plex-sans-arabic/LICENSE_FONT`. Both files say the font software is licensed under the SIL Open Font License, Version 1.1. Inter's file names The Inter Project Authors as the copyright holders. IBM Plex Sans Arabic's file names IBM Corp., with "Plex" as a Reserved Font Name. That is why the browser's copy of Inter may be cut to the letters the app writes, and its copy of Plex is only packed smaller (docs/architecture.md section 7.7); both licences are kept beside them in `apps/app/assets/letters`. The packages' own code is under the MIT licence (`LICENSE`, and `"license": "MIT AND OFL-1.1"` in each package's `package.json`).

### 4.2 Scale: five sizes per script

For the parts that are not in the new look yet. A page's title, its text and its figures have the sizes of section 15.5.

| Style | Latin size / line | Arabic size / line | Weight | Use |
|---|---|---|---|---|
| `title2` | 22 / 28 | 22 / 34 | 600 | Section heading, sheet title |
| `headline` | 17 / 22 | 18 / 28 | 600 | Card and row titles; body text on phone uses this size at 400 with line 24 (Arabic 30) |
| `body` | 15 / 22 | 16 / 27 | 400 | Body text on desktop and tablet; secondary text on phone |
| `footnote` | 13 / 18 | 14 / 22 | 400 or 500 | Labels, metadata, sidebar items on desktop |
| `caption` | 12 / 16 | 12 / 19 | 500 | Badges, timestamps, keyboard hints |

Rules:
- Latin tracking: −0.01 em at 22, none below. Arabic is never tracked. Small uppercase eyebrows above titles ("TODAY · SUNDAY, 6 DECEMBER") are tracked +0.08 em in English; Arabic has no case, so its eyebrows are plain.
- Arabic lines are taller (about 1.45 for titles, 1.7 for text) because Arabic letterforms have tall ascenders and deep descenders.
- Numbers use tabular figures wherever they align (IDs such as MDR-142, dates in lists, amounts, durations).
- Digits: Western digits (0–9) by default in both languages, which is the norm in Gulf business documents; a per-user setting for Eastern Arabic digits arrives with the settings screen. Contract quotes always show the digits the contract used.
- Text scales with the system setting up to 200%. Layouts reflow rather than truncate; only fixed chrome (tab labels, badges) caps its scale at 1.3× and moves full labels into accessible names.
- No word is broken in the middle. Where the longest word of a paper's name in a phone's bar, of a title or a heading on its sheet, or of a slide's title has no room at the size the reader asks for, all of that line is set smaller, and never under its usual size (`useGrowth`).

## 5. Space, layout and shape

**Space** follows a 4-point grid: 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Components use 8, 12 and 16 inside; screens use 16 (phone), 24 (tablet) and 32 (desktop) as outer margins.

**Layout** has three designed layouts, not one stretched layout:

| Width | Layout |
|---|---|
| Below 700 | Phone: one column, bottom tab bar with the four spaces and Deputy, sheets |
| 700 to 1099 | Tablet: the sidebar as a labelled rail (96 wide, with search, the four spaces and Deputy, each captioned) that expands over the content, one or two columns, the Deputy panel as a sheet, opened from Deputy in the rail. Held upright (taller than wide) the Project plan opens as the outline, with an Outline and Timeline switch in its header that is remembered for each way of holding it (UX-53) |
| 1100 and above | Desktop: floating sidebar (264, or a 96 icon rail with captions), every list and working page in one column up to 1320 wide, Deputy panel (360) that can be closed |

**Page widths** (UX-61). Titles start at one place as a person moves between pages. A page of tiles is as wide as its window allows, to 1120, and to 1280 in a window wider than 1680; a tool such as the Schedule fills its window; a paper keeps the width of its sheet and stands in the middle where a wide window leaves room beside it. Section 15.4 has the numbers.

**Touch.** Control sizes follow the pointer, not the width (UX-35, UX-53): on a phone, and on any screen whose main pointer is coarse (a tablet, or a touch laptop), buttons, icon buttons, segmented controls, filter buttons, chips, tick boxes and the plan's fold buttons are at least 44 by 44, and the toolbar shows the names of its key buttons (Add task, Undo, Today, Show, More) with the rarer ones in More. With a mouse on the same width they keep their pointer sizes.

**Bento.** Working screens lay out solid cards on a grid that measures its own width: three columns where each gets at least 250 (desktop), two on tablet, and on phone two small tiles side by side or one full-width card. A card can span two columns. Cards are 22-radius with 20 to 32 padding. The Overview's "project at a glance" (the project card, the stage, the team and the documents) is such a grid; a tile that would leave a gap at the end of a row grows to fill it. It has no Deputy tile: what Deputy has ready is in the Deputy panel and its count (sections 8.2 and 8.5). The order of the Overview's sections, for each role, is in `docs/commitments.md` section 6.

**Radius** uses one scale: 6, 10, 16, 22, 28 and pill. The concentric rule: an inner element's radius equals its container's radius minus the padding between them, never below 4. For example, a 22 sheet with 12 padding holds 10-radius controls.

| Radius | Use |
|---|---|
| 6 | Keyboard hints, small tags |
| 10 | Inputs, small buttons, menu items, list rows on desktop |
| 16 | Popovers, rows inside cards, stage buttons |
| 22 | Cards, sheets, the command palette |
| 28 | The floating sidebar, the Deputy panel, phone sheets at the large detent |
| pill | Buttons, segmented controls, the tab bar, status pills |

**Continuous corners.** Corners keep the radii above but are drawn as continuous curves (squircles), where the curve eases into the straight edge instead of meeting it at a sharp change. React Native draws them on iOS with `borderCurve: 'continuous'`. On Android and the web the same radius is drawn as the standard rounded corner. The shared components apply it, so no screen sets it by hand: the pressable that every control is built on (buttons, chips, segments, rows), cards, sheets, glass (section 6.2), badges and tags. The token is `corner` in `packages/tokens`.

## 6. Elevation and material

### 6.1 Elevation levels

Shadows describe elevation and nothing else. Each level is a tight contact shadow plus a wide ambient one, tinted with ink (#1D1D1F) in light appearance, never pure black.

| Level | Use | Light shadow | Dark |
|---|---|---|---|
| 0 | Content on its background | none | none |
| 1 | Cards on the canvas | `0 1px 2px rgba(29,29,31,.04), 0 6px 18px rgba(29,29,31,.06)`; lifted on hover to `0 2px 6px rgba(29,29,31,.06), 0 18px 40px rgba(29,29,31,.12)` | `card` surface with a top highlight `inset 0 1px 0 rgba(255,255,255,.06)` and `0 8px 24px rgba(0,0,0,.35)` |
| 2 | Popovers, menus, toasts | `0 1px 3px rgba(29,29,31,.08), 0 6px 16px rgba(29,29,31,.08)` | `raised` surface, top highlight `inset 0 1px 0 rgba(255,255,255,.06)`, shadow `0 8px 24px rgba(0,0,0,.5)` |
| 3 | Sheets, dialogs, Deputy panel overlay | `0 2px 6px rgba(29,29,31,.08), 0 16px 40px rgba(29,29,31,.14)` | as level 2, highlight .08 |
| 4 | Command palette | `0 4px 12px rgba(29,29,31,.10), 0 28px 72px rgba(29,29,31,.20)` | as level 2, highlight .10, shadow `0 24px 64px rgba(0,0,0,.6)` |

Content sits at level 0 or 1. Controls that float on glass sit at level 2 or 3, and the command palette at 4: the glass of section 6.2 has a shadow of its own. Nothing else casts a shadow, so a chosen segment or a current page is marked by its fill, not by a shadow. Deputy's soft orange halo belongs to its glow edge (section 6.3).

### 6.2 Liquid glass

Whatever floats over a page is liquid glass. One part makes it, `apps/app/src/kit/frame/Glass.tsx`, from one recipe, `packages/tokens/src/glass.ts`; no page and no other part writes a blur of its own. Pages of the old look keep the plainer glass of their own menus and dialogs (`apps/app/src/ui/Surface.tsx`) until each is made again.

| Kind | What it is | Blur | Tint, light | Tint, dark | Bends the page at its edge |
|---|---|---|---|---|---|
| `side` | The sidebar and the rail | 14 | white 70% | #19191C 94% | Yes, its colours together |
| `tabs` | A phone's tab bar and Deputy's button beside it | 9 | white 86% | #202024 90% | Yes, with a trace of colour |
| `top` | The two pieces at the head of a phone | 14 | white 86% | #202024 90% | Yes, with a trace of colour |
| `panel` | Menus, cards that open from a mark, panels, sheets and search | 26 | white 70% | #1E1E22 66% | No: it blurs too widely for a bend to be seen |

**On the web** a pane has six layers, each beside its content and never around it, so what scrolls in a pane leaves its glass where it is:

1. What is behind is blurred, evened out so that words can be read over anything, and its colour strengthened so that it still shows.
2. At the edge it is bent inwards, as a thick pane bends it. An SVG filter does this, drawn once for each size and corner and shared by the panes that have them. A pane that is changing size has no bend until it stands still. Only browsers built on Chromium can do it; Safari and Firefox get everything else.
3. The tint, with a little light over its upper third.
4. Light along its edges, strongest at the head.
5. A rim that is bright where it faces the light. The light stands up and to the left, and follows a pointer.
6. A thin line and a soft shadow. The sidebar and the rail have neither: they are lit from behind.

**On iPhone, iPad and Mac** it is the system's own Liquid Glass, through `expo-glass-effect` (`GlassView`, regular, with `GlassContainer` round the tab bar and Deputy's button, and round the two pieces at the head). A small bar of it turns dark by itself over something dark, and light over light, whatever look it was told, so our own ground lies in it, under the words. A system without it gets the system's blur through `expo-blur` under the same ground and edges.

**On Android** a phone's two bars are the same ground over a blur of the page, from Android 12 on: `expo-blur` there blurs only what it is told to, so the frame wraps the page as its target (`OverThePage`, `BehindGlass`), and a page with a bar of its own does the same (`Paper`, `Workbench`). A menu or a sheet stands in a window of its own, which can't reach the page, and is solid.

**The ground in the apps** (`ground` in the recipe) is as thin as what stands on it allows, over black and over white, with a little to spare: 4.5:1 for words and 3:1 for marks and lines.

| | Light | Dark | What decides it |
|---|---|---|---|
| A phone's tab bar and Deputy's button | 58% | 72% | Only ink stands on it. The marker of the open tab has a ground of its own, and in dark a fine line round it. The number on Today and Deputy's stone have theirs too: the brand's orange can't be told from every grey |
| The two pieces at the head | 72% | 84% | A late date in red |
| Sidebar and rail on a tablet | 78% | 90% | Quiet words on the marked place |
| Menus, sheets, search | 86% | 90% | Blue and orange words, and the edge of a field |

**Words on glass** take their colours from the pane and not from the page: grey, red, blue, amber and orange each go a step stronger in a panel, and another in the bars, which are thinner. The names in a phone's two bars are ink. Any part put in a pane gets them from `useLook()` without being told. A drawing in a pane has no ground of its own behind its labels. `pnpm contrast` in `apps/e2e` measures every word and mark on every kind of glass, in both appearances and both languages, over the page and over solid ink, white, orange and violet: 4.5:1 for words, 3:1 for marks that carry meaning. The brand's orange has 2.99:1 on plain white. It is let off beside a word that says the same, and Deputy's stone, which stands alone, keeps at least 2.5:1.

**Words in a drawing** never lie on each other, and a window pulled quickly to a new width shows what one opened there shows. `pnpm words` in `apps/e2e` reads where every word stands in every drawing of dates, people and work, and in every part of a tile (section 15): from 1240 to 320 wide, in both languages, at the usual text and at twice it, then after quick pulls across the edges between a phone, a tablet and a desktop. `pnpm words --large` reads every page in the sheet, or the stories named, at twice the text: no word may lie on another, run past the window or be cut by the box it stands in.

**A long name** is cut at the end of a word, and tried as it is drawn. It is tried again when its width or its letters change, and never for nothing: each try has the page laid out, which a movement would have to wait for. `pnpm names` in `apps/e2e` changes the window, the text size, the room beside a panel and the letters themselves on an open page, and holds every name to those of a page opened that way.

**What opens and goes** is stepped frame by frame by `pnpm smooth` in `apps/e2e` (section 7).

**By keyboard** the first stop on a page goes past the frame to what the page says, Space does what Enter does on every button, choice and menu row, and what a press takes away leaves the keyboard on what took its place: where "Try again" reads a part again and it is lost once more, that is the words that say so, and the heading over them meanwhile. `pnpm keys` in `apps/e2e` presses the real keys in the sheet's stories, in both languages, and hears what is told when a record opens or an answer comes. It also finds the first action of every page of tiles on a phone whose browser takes the most of its window (section 15.1, rule 7).

**Nothing lies in a pane but plain patches:** the place you are in, a field, and what is under a pointer.

**A phone's top bar** is two pieces, one for what is open and one for search and the account, with the way back before them. The page passes under both and fades and blurs as it goes, further in dark, so that the way back, which stands on no glass of its own, is seen over anything at 3 to 1. In dark their shadow is short, because a wide one would grey the page's title right below. Whatever scrolls starts below them, a heading or a table's head that stays while the page scrolls stops below them, and the focused element is scrolled clear of both bars. With larger text a piece grows with its words and the page starts lower.

**The light in the sidebar**, in light appearance alone, is warm at its foot, where Deputy is, and cool at its head. It stands behind the sidebar or the rail and has gone out before the page's words, mirrored in Arabic. A page of tiles has light of its own in the window's corners (section 15.2), and the sidebar shows that one instead. In dark there is none of either: the sidebar is a grey a step above the page.

**The place you are in** is a dark pill with its words in white, in the sidebar, on the rail and in the tab bar. In dark the pill is a grey a step above the bar. The number of things that wait is on orange beside it.

**The main action** keeps the brand's exact orange. In light it has a lit edge and a warm shadow; in dark it is flat, because it is the only strong colour there. A disabled one has neither.

**When it is plain:**
- Less transparency asked for (`prefers-reduced-transparency`, Reduce Transparency), or a browser that can't blur: a solid ground, #F8F8FA in light and #1D1D20 in dark, with a hairline round it. Nothing shows through, and the layout is the same.
- More contrast asked for: the solid `raised` ground, with a line of 3:1 round it.
- Less motion asked for: the rim's light stands still.

Glass never appears on content, never stacks on glass, and is never used where it lowers legibility.

### 6.3 Deputy's glow edge

Deputy's cards and its item in the sidebar have a 1.5 px edge in Deputy's gradient (#FFB23F → #FF5F1A → #F2386B). On the rail and on a phone its button is round and shows its stone alone, without the edge. In dark the sidebar's item is a plain patch without it, and the stone is the colour there is (section 15.3). It is drawn as two layers, a gradient behind and the solid card inset by 1.5 px, because a single-layer `background-clip` does not survive React Native Web. Nothing else has a gradient edge.

### 6.4 The canvas

Behind every page the window has one plain ground (`canvas`), seen only where no page has drawn its own. The pools of light that lay on it went with the pages of the old look; a page of tiles has its own light (section 15.2).

## 7. Motion

Everything moves like a physical object: spring-based, interruptible, and starting from where it was triggered.

| Token | Spring | Typical duration | Use |
|---|---|---|---|
| `press` | timing, ease-out | 100 ms | Press feedback (scale 0.97, darken). Visible within 100 ms of the touch |
| `quick` | damping ratio 1 | 150 ms | Hover, small state changes, toggles |
| `standard` | damping ratio 1 | 250 ms | Layout changes, rows inserting, panels opening |
| `reveal` | timing, ease-out | 450 ms, staggered 45 ms per item (at most 8) | Cards rising 12 px and fading in when a screen opens |

- Springs are defined by duration and damping ratio (Reanimated 4 supports both on native and web), so they can be interrupted and reversed mid-flight.
- A card opening into its page comes with the native app (`docs/redesign.md` section 6).
- Sheets follow the finger when dragged and settle with the release velocity.
- Things appear from their trigger, and go back the way they came: a menu grows from its button; the search from the top centre; a panel comes 28 points from the side of what was pressed. What was pressed stays lit meanwhile. A box and its words move and fade as one, at the box's final size; it is never seen empty or cut (`docs/architecture.md` section 7.6).

| What opens | In | Out | How |
|---|---|---|---|
| A panel on a computer or a tablet | 380 ms | 300 ms | 28 points and from 97% of its size; all there by 45% of the way, gone by 70% |
| A phone's sheet | 440 ms | 360 ms, or as fast as the finger | From below, whole; what is behind it dims with it |
| A menu, the search, a source's card | 300 ms | 220 ms | From 94% of its size, from its button's corner |
| A message | 360 ms | 280 ms | 16 points up, from under its place |
| The page beside a panel, for the keyboard only | 250 ms | 300 ms, with the panel | Opening a panel moves nothing. When the keyboard comes to a button that the panel covers, what stands on the page slides towards the sidebar, just far enough to show it; the grounds stay in place |
| A fold in a list or a card | 320 ms | 260 ms | What is under it moves out of its way; what opens fades in from 6 points above |
| Today and the Schedule, one in the other's place | 420 ms | 360 ms | The page that goes has gone by a third of the way, the one that comes is seen from a fifth to 70% of it. The ticks of the late tasks leave their rows, close up and lie down as the red ends of the bars, on their own days, and stand up again on the way back. Where the drawing isn't in sight, and on a phone, the pages only fade |
| The dark place in a phone's tab bar | The end ahead 220 ms, the one behind 400 ms | | It flows to the tab that was pressed, longer and a little thinner on its way, and what is written turns light where it stands. A thumb takes it along the bar, 100 and 200 ms behind it, and the tab it is let go over is the one that opens. Pressed again it turns round where it is |
| A milestone is met | 560 ms, then 900 ms | | The line runs to its stone, the stone fills and goes a little past its size once, and one thin line goes out from it. The words are all there from the first frame; the marks that follow are ink as that line passes. The first press brings the end at once |
| A question goes to those it is asked of | 780 ms | 600 ms | The button parts into a drop for each of them, and each becomes the tick on a face. What was done is said as they land. Undo brings them back the same way |
| Deputy's panel | The panel's own way | The panel's own way | Deputy's stone goes from what was pressed to the title of its panel. It crosses by itself and goes up or down with the panel, so its way is a bow, and it goes back the same way. The panel can be used meanwhile and waits for none of it |
| An answer to a question | 200 ms | | What it stands in grows to its size, and the answer comes 8 points up into it. A 2.5 point line in the accent colour is drawn under the words that answer, 1.3 ms for each point, line after line, the way they are read. The line stays |
| The days of a ruler | With the hand; let go, 340 ms and as fast as the hand was | | The days go under one mark, point for point with a finger or the mouse, and less and less past the first and the last that can be given. Let go they run on and stop on a working day, whose date stands over them at once. A day that is pressed comes under the mark in 260 ms, one that a button or a key gives in 220 ms. A hand on them holds them where they are. With reduced motion they go one whole day at a time and don't run on. Every day, a day off too, can be pressed, typed or reached with the buttons and the keys |
| Light turns to dark, and back | 1,000 ms | | The page is dark at once, and is seen to be in a ring that goes out from what was pressed and slows as it goes. An open box turns with it. On a phone it fades, 180 ms. The first press brings the end at once |
| English turns to Arabic, and back | 980 ms | | The sidebar crosses to its new side and leaves the page behind it in the other language. Its old words go in 110 ms, its new ones come after 560 ms. Without a sidebar, and on a phone, it fades, 180 ms |
| The first look at Today on a new day | 880 ms, once | | The page is there, and is read and pressed from the first moment. A clear lens with Deputy's stone in it comes from behind the sidebar, passes over the page the way it is read, and gathers into the field that asks Deputy. On a phone it falls from the top and parts into the tab bar and Deputy's round. The first press, key or scroll ends it and still does what it was for |
| A question answered | 300 ms for the card that leaves, 400 for the one that comes | 360 ms, the same card back | The pressed answer turns green where it stands, and its card leaves whole and upwards. The next card comes from where it waited, its short line giving way to its full words, and can be answered from the first moment. What was recorded is said once the server has it. A card behind that is pressed comes the same way. On a touch screen the front card can also be taken along by a thumb: past the middle it goes to the back, before it it returns. A mouse doesn't drag it |

- Skeletons pulse gently (opacity 0.6 ↔ 1, 1.2 s); with reduced motion they are still.
- Cards that open somewhere lift 2 px on hover with a deeper shadow, and settle to 98.5% while pressed.
- The current stage on Stages breathes with a soft halo (2.4 s); it stops under reduced motion.
- A visual's marks move from the values the person last saw to the current ones when a page opens, and to a new value when it changes while the page is open. Where no earlier value is known, they are drawn in place (section 14.5).
- **Reduced motion:** movement becomes a 150 ms cross-fade, springs lose their overshoot, nothing slides or scales, cards appear without rising, a visual's marks cross-fade to their new values, and skeletons and the stage halo stop moving. A page opened from a card fades in over the page beneath; a ring or a marker fades out and back in at its new value, 150 ms in all. Information conveyed by motion is also conveyed by state.
- The brand's stone-drop animation (800 ms) is used only on the sign-in screen and the about screen, never inside working screens.

## 8. Navigation

The product has four spaces, with Deputy beside them (on a phone, a round button beside the tab bar, section 8.3): Today «اليوم», Plan «الخطة», Run «التنفيذ» and Report «التقارير» (additions to the brief, section 1; the Arabic names are decision E11 in `docs/prd.md`). They are spaces, not stages: all four are always open, and none waits for another to be finished. The project's lifecycle is shown as the path on Report → Stages.

`docs/spaces-and-registers.md` (step 3b) sets which pages exist, their views and routes, and who may use each (its sections 3.3 to 3.6). This section is their visual design, as that note's section 3.7 says. The sub-pages below are the same lists in the same order, and a change to one is made to both.

> **Where the frame now lives.** The sidebar, the rail, the phone's two bars, the menus, search and Deputy's panel are `docs/ui/house-style.md` section 11, built in `apps/app/src/kit/frame` (the parts) and `apps/app/src/shell` (what goes in them). They take the place of what 8.2, 8.3 and the first bullet of 8.4 draw. Who is offered which spaces and pages, where people land and the keyboard shortcuts stand as written below. What changed:
> - The open space lists its pages beneath it in their groups, and the other spaces are closed. Only Today carries a count; a page's own count is on its space's home. The four places and Knowledge always stand: where a window is too low for all of it, the pages scroll between them. Only in one too low even for the places does the whole list scroll, over Deputy and the person.
> - The sub-page row is gone, and a tablet's rail no longer opens over the page: there, as on a phone, a page is its space and then its row on the space's home.
> - The name at the head of the frame opens one menu for a person's projects, their other organisations, New project, Settings of this project and the organisation's own pages.
> - The account menu holds the appearance, the language, Settings and Sign out. The keyboard shortcuts open from "?", from search and from Settings, and About Almodeer from Settings and from "How Deputy works".
> - A phone's page has two pieces of glass at its head, the project or the page's name, and search with the account, and it passes under them (section 6.2).
> - Search shows what was opened lately and the last questions asked before anything is typed, and places once something is.
> - Deputy's panel lists what it drafted in the draft's own words, and one draft opens in the panel itself, where it is recorded or set aside (`docs/spaces-and-registers.md` section 15). This takes the place of the panel's part of 8.4, from "Waiting for you from Deputy" to "Nothing from Deputy right now."

### 8.1 The spaces and their sub-pages

| Space | The question it answers | Its home opens with | Then at most three things |
|---|---|---|---|
| Today «اليوم» | What needs me now? | The Today sentence and the Today ring (section 14.4) | The role's first three cards, in the order `docs/spaces-and-registers.md` section 4 gives; for the managers, the next step, waiting for your decision and commitments at risk. The rest sit under "Show more"; for the managers they are "Your commitments", "Coming up", "Risks and issues", the next meeting from step 3d, the project at a glance and "Prepared for you". This holds on phone, tablet and desktop alike. A wide screen shows the three side by side, not more of them. "Show more" opens the rest in place and becomes "Show less" «عرض أقل», and whether the person left it open is remembered, so a project manager who wants every card on a wide screen opens it once |
| Plan «الخطة» | What did we commit to, and how will we deliver it? | The timeline of milestones and phases, whose title is Plan's sentence (`docs/spaces-and-registers.md` section 3.2): how many commitments owed to the client are still open, and when the key date is due and planned; a muted line under it says how far the key date sits from its contract date (section 14.4). A role that reads no Schedule gets the sentence of how many of the commitments between its side and ours are still open, or the contract's date and the team | For the managers: open gap checks, those with a passed date first; drafts to confirm; contract dates whose reminder has started. With no register started yet, the first thing is "Start the registers" «ابدأ السجلات». For other roles: the next commitments due in What we committed to. With nothing to show, the home goes straight to its sub-pages |
| Run «التنفيذ» | How is the work going, and who needs me? | The work bar, whose title is Run's sentence: how many of the commitments planned to have started by now are late and at risk, and how many people are waiting on the reader (section 14.4). A client's or vendor's Run holds their Commitments alone and opens there | Decisions you may read that are past their "decide by" date; your own late or at-risk commitments that others wait on; the late and at-risk commitments that matter most, ranked as on Today. Who needs you also heads Tasks → Workload |
| Report «التقارير» | What do I tell people, and what do they see? | Until step 3c: the stage and how many of its readiness items are ready, above Stages, with the lifecycle track. From step 3c: the sentence and visual of the home step 3c designs (`docs/reports-and-sponsor.md` section 4), with the stage named in the eyebrow ("Report · Management stage 1 of 4 · Starting up" «التقارير · مرحلة الإدارة 1 من 4 · الانطلاق»), which links to Stages, where the track stays | Until step 3c: readiness items still missing for the current stage, in the stage's order, for those who see readiness. From step 3c: the three things of `docs/reports-and-sponsor.md` section 4.2, by role |

The sentences, their Arabic and how each count is computed are in `docs/spaces-and-registers.md` section 3.2.

Each sub-page opens on its own sentence, visual and detail (section 14.1). Where a sub-page holds several registers or lists, they are its views, chosen among the underlined words under its title, in the one dress every page has (`apps/app/src/kit/parts/Views.tsx`). Views are not pages, so they never count as a tap. Which page took in which, and why the menu has fifteen lines, is in `docs/spaces-and-registers.md` section 3.3.

**Plan's sub-pages**

| Sub-page | Views |
|---|---|
| Schedule «الجدول الزمني» | The grid and timeline; Chains «السلاسل». Its button *What if…* «ماذا لو…» opens What if…, for the managers |
| Backlog «قائمة العمل» | Only while the project works in sprints or continuous flow (`docs/delivery-and-agile.md` section 3) |
| Contract «العقد» | Contract «العقد»; Documents «المستندات», with step 3a's Outgoing and Sent |
| Scope and quality «النطاق والجودة» | Deliverables «المُخرَجات», with delivery and acceptance and the quality checklist; Changes «التغييرات»; Benefits «المنافع» |
| Charter and plans «الميثاق والخطط» | As today. The Phase 1b plan once called "Schedule" is the Schedule baseline «خط الأساس للجدول الزمني» (decision E22), so "Schedule" names only the sub-page above |
| Budget «الميزانية» | Lines «البنود»; Costs «التكاليف» |
| People «الأشخاص» | Team «الفريق»; Responsibilities «المسؤوليات»; Stakeholders «أصحاب المصلحة», with the communication plan |
| Risks «المخاطر» | Risks «المخاطر»; RAID log «السجل الشامل», with the issue, assumption and dependency logs as its filters. Its link *How could it fail?* opens the Rehearsal room, for the managers |

**Run's sub-pages**

| Sub-page | Views |
|---|---|
| Tasks «المهام» | All tasks «كل المهام»; Board «اللوحة»; Workload «عبء العمل». "Mine" «مهامي» is a filter, and a team member's own tasks are their Today |
| Commitments «الالتزامات» | Who waits for whom «من ينتظر مَن»; All commitments «كل الالتزامات» behind one link; Not heard yet «لم يصلنا بعد», for the managers |
| Decisions «القرارات» | Decisions «القرارات», with To look back on «للمراجعة» as a filter; Lessons «الدروس»; From other projects «من مشاريع أخرى», for the managers |
| Meetings «الاجتماعات» | From step 3d, and not offered before then: Coming up «القادمة»; Being arranged «قيد الترتيب»; Past «السابقة»; from step 3e, Glossary «مسرد المصطلحات», for the managers (`docs/meetings-and-minutes.md` section 3). Offered to everyone who may propose a meeting, and to an observer only once they are invited to one (`docs/spaces-and-registers.md` section 3.6) |

**Report's sub-pages**

| Sub-page | From |
|---|---|
| Reports «تقارير المشروع» | Step 3c. For the managers its button *See it as the sponsor* «عرضه كما يراه الراعي» opens the sponsor's home as the sponsor sees it |
| Stages «المراحل» | Step 3b: the lifecycle track with the current stage marked, and readiness; closure work from step 3c, and the closure pack in Phase 5 |
| Health «صحة المشروع» | Step 3c, for the managers: the health rings «حلقات صحة المشروع», the finish forecast and budget against work done |

**Step 3a's pages** end up inside Plan (`docs/prd.md` section 7). Contract dates are Contract → Dates, and About the contract is Contract → About the contract. Payment requests are Contract → Payments, each opening its document page. Delivery and acceptance is Scope and quality → Deliverables and the milestone's task sheet. Outgoing documents, with their approval fingerprints, are Documents → Outgoing and Sent. What Deputy did stays in the Deputy panel, because Deputy is reached from every space and its log covers all of them.

These rules hold on every screen size:
- **Where people land.** Everyone lands on Today: the project manager by decision E1, the other roles by E10. The exception is the sponsor. From step 3c they land on their own home (`/sponsor`, section 14.4), which takes the place of their Today (E10). Someone with no project yet lands on "No projects yet".
- **Every role sees the same spaces, showing only what it may use** (E10). A page the role cannot use is not offered, so nobody follows a link to an empty "not for you" page. A space with no page the role may use is not shown: observers and people without a project role (organisation owners, admins and portfolio leads) have no Run. From step 3d an observer invited to a meeting has Run with one sub-page, Meetings, from their first invitation, because their meetings live there (`docs/spaces-and-registers.md` section 3.6; `docs/meetings-and-minutes.md` section 3). One ordered list per role (`apps/app/src/shell/navOrder.ts`, built in the UX pass and extended for the spaces) drives the sidebar, the rail, the tab bar, the sub-page rows, each space's home and the command palette, so they always agree. What each role sees is the table in `docs/spaces-and-registers.md` section 3.6.
- **One record, two views** (E18). Two subjects show the same records in two spaces: commitments (what was committed in Plan → Contract, how each is going in Run → Commitments) and the team (the list and responsibilities in Plan → People, workload and who needs you in Run → Tasks). Decisions are one page, in Run. The page header names the space it was opened from, and its back button returns there. The old 3b's Decisions item, a page of its own beside the spaces, is not added (`docs/prd.md` section 7).
- **Each space opens the same way** (section 14.1): one sentence that answers its question, one visual, at most three things, then "Show more" «عرض المزيد». "Show more" lists every sub-page with its own plain sentence, so the home reads as a summary of the whole space. The sub-pages are also one tap away without it: in the sidebar on desktop, and in the sub-page row on tablet and phone.
- **The sub-page row** holds the current space's sub-pages, in order, as a row of pills under the page header on tablet, on each of the space's sub-pages; the space's home lists them itself. A phone has no row: its space's home lists the sub-pages as a list to tap into (`docs/redesign.md` section 4, and section 8.3). The current sub-page is a neutral `fill` pill with a bold ink label, and the others are quiet text pills, 44 high on touch. It is not orange: the rail already marks the space in orange and the page's main action is orange, so an orange pill between them would say it a third time (review of step 3h-a). When they do not fit, the row scrolls sideways and the last pill is cut by the edge, so it shows that there is more. It is a list of links (`nav`, with the current one marked for screen readers), not a segmented control, so it never looks like a page's views (section 9). On desktop the row appears only while the sidebar is collapsed to the rail, because the open sidebar lists the sub-pages.
- **The lifecycle path lives on Report → Stages**, with readiness and, from step 3c, closure work. Until step 3c, Report holds only Stages, and its home is Stages with the Report sentence above it. Reports, Health and What the sponsor sees arrive with step 3c (`docs/prd.md` section 7). From then Report's home is the one `docs/reports-and-sponsor.md` section 4 designs, and its eyebrow names the current stage and links to Stages; the track is drawn on Stages, not on the home.
- **Badges only for action.** A page carries a count only when something there needs the person's action, and nothing otherwise, so a badge is never a fixed number people learn to ignore. In the navigation only Today carries one: how many matters need the person on what the frame's head names, as the server counts them (`docs/ui/house-style.md` sections 8 and 11). On the home of its space, Commitments in Run counts the at-risk commitments the person owns; Documents counts facts waiting for review (managers); Team and roles counts invitations waiting to be accepted (those who can invite). A row is named by its page's name alone, so voice control reaches it by what is on screen, and a screen reader reads what the count means after it ("Commitments … 1 of yours at risk").
- **Icons** (Phosphor, section 13): Today SunHorizon, Plan MapTrifold, Run Kanban, Report PresentationChart, with the fill variant when selected. Deputy keeps its orange stone. Sub-pages are text with no icons of their own, in the sidebar and in the sub-page row, so the four space icons stay the only ones to learn.

### 8.2 Desktop and tablet

- **Sidebar**: floating glass, inset from the window edge. From the top:
  1. the organisation tile and switcher (for someone outside the organisation its caption reads "Project team", not their organisation role);
  2. search (⌘K), which opens the command palette;
  3. Today, Plan, Run and Report. The space that holds the current page is open, with its sub-pages listed beneath it, and the others are closed. Selecting a space's name opens its home; its chevron opens or closes the list without leaving the page, and which spaces are open is remembered per person;
  4. Deputy, with the orange stone and Deputy's glow edge (section 6.3), which opens and closes the Deputy panel;
  5. the projects, by name (since the new look they are in the menu the project's name opens at the sidebar's head: each by its name, with its state as a stone with its word and its go-live date; a project has no colour of its own, section 3.5);
  6. a dark appearance switch, the quick way to dark (the language and the full appearance choice are in Settings, section 8.4);
  7. the account card with a presence dot, which opens the account menu (section 8.4).

  When items 3 to 5 do not fit, as with Plan's sub-pages open in a short window, they scroll as one, so the projects never shrink to a cut heading; the appearance switch and the account stay at the foot. One place is orange: the current sub-page, or the space itself on its own home. A space whose address is one of its sub-pages (Report, whose home is Stages until step 3c) leaves the accent to that sub-page and keeps its bold name and filled icon.
- **Rail**: a round button on the sidebar's edge collapses it to a rail, and the choice is remembered. The rail is 96 wide and holds search, the four spaces and Deputy, then the projects, the dark switch and the account. Each shows its name in a caption under its icon, up to two lines, because touch screens cannot hover for a tooltip, and a space shows its badge as a dot. The rail scrolls when its items do not fit.
- **Tablet**: the labelled rail is the default, and it expands over the content to show the full sidebar. The current space's sub-pages sit in the sub-page row under the page header (above), so moving within a space is one tap, and any page is two: its space, then its sub-page. When the row is wider than the screen it scrolls sideways, and each end that still hides pages fades out over 32, so a page cut by the rail or the window's edge reads as more to come.
- **Toolbar** above the content: the current project's name. The name opens a menu when there is something to choose there: another project or organisation to switch to, and Project settings for the project manager and co-manager (UX-59). For anyone else with one project it is the name alone. Deputy lives in the sidebar and the rail, so the toolbar carries no Deputy button (until step 3b it does, section 8.5).
- **Page header**, in one of two styles (UX-62). A reading page (the Overview, Documents, Team, Stages, Charter and plans) has a small eyebrow with context (the space, the date, the stage, counts), the display title and one line of purpose. A working page (the Project plan, Tasks, Commitments) is compact: a smaller title, its line, and a count of what it holds ("34 tasks · 5 late", "11 open · 3 at risk"), so the work starts higher. Either way the page's one main action sits in the top corner at the end, as a primary button ("Add a document"); a page whose adding happens in place, such as Tasks (a task is added at the end of its phase), has none. Rare or destructive actions go in a "⋯" menu beside it, as Delete brief does on a meeting brief, in red, after a confirmation. On a sub-page, the space's name in the eyebrow links back to the space's home. The title keeps at least 360 points beside the corner's buttons, about a dozen characters of its large type, so a name kept whole on one line (section 11) fits it; where the buttons would leave it narrower, as a long Arabic main action does on a tablet, they go under the title.
- **Deputy panel** on the end side, closable. It stays open from page to page, and a new visit starts with it shut, because it covers the end of the page. It opens on "Waiting for you from Deputy" (UX-16): what Deputy has ready for the person or is still doing, composed by `deputyItems` in `apps/app/src/shell/deputyWork.ts` from what the server already lets them read. Each item has a status ("Ready" in ink, "Working" in grey), a title, the reason in at most two short sentences, and one button: open points in a plan's second opinion (managers), the difficult topic Deputy chose or is choosing for the next meeting brief (never one chosen by rule), the first client email until it is marked as sent, and the person's own progress drafts to confirm, which open the task. On the Project plan and the Workload it opens over the page, at the end side, instead of narrowing it, so the timeline and the weeks keep their width; there Escape puts it away (UX-47). On a plan's page or with a task open, the panel shows that page's items first, with "Show 2 more waiting elsewhere" for the rest; when the page has none of its own, it shows everything. When nothing waits: "Nothing from Deputy right now." Phase 3a's "What Deputy did" goes below this list. The explanation of what Deputy is and does, and what it does not yet do, moves under a "How Deputy works" disclosure, and the promise that it sends nothing stays at the foot. Clients and vendors keep the plain explanation, as Deputy does nothing for them.
- **Command palette** (⌘K or Ctrl+K): go to any space, sub-page, view, project, party, person or passage, search the project's memory (`docs/spaces-and-registers.md` section 11), and run actions. Each sub-page is shown with its space ("Schedule · Plan") and each view with its sub-page ("Risks · Risks and issues"). Every action in the product is reachable from it. It also finds the project's tasks (by name or by row number, "12" or "#12"), commitments, plans and their sections, risks and meeting briefs (UX-17). The server searches, inside the row-level security of the person asking, so a result is only ever something they may already open: a client representative finds their own commitments, marked "On your Commitments page", and none of the plan. Results are grouped in one order: Recent, Go to, Actions, Tasks, Commitments, Plans, Risks, Briefs, People, Parties, Documents, Passages, Projects, Organisations. Go to starts with the four spaces and ends with the two views of Settings, found by what they hold as well as by name: Project settings (managers and co-managers; "working days" finds it) and Settings ("dark", "language" or "Arabic" find it). Settings is the palette's one way to the language and appearance, in place of the four actions it had (UX-59). Actions follow the role (add a task or a milestone, prepare for a meeting, add a document, go to today in the plan, My tasks, Board, Workload, Commitments late or at risk, invite someone, Keyboard shortcuts), each offered only to those the server lets do it. A person opens their sheet and a party its page. With the box empty, Recent offers the last six results opened, kept on this device for that person and project and cleared at sign-out. A new kind of result is one more provider in the server's search (`apps/server/src/routers/search.ts`) and one more entry in `HIT_ROWS` (`apps/app/src/shell/paletteGroups.ts`), which TypeScript requires; project memory joins this way in Phase 3b.
- **Keyboard:** every control is reachable in a logical order, with a visible focus ring (2 px `link` blue, 2 px offset, never hidden behind sticky chrome).

  | Keys (Ctrl in place of ⌘ on Windows and Linux) | What they do |
  |---|---|
  | ⌘K | Command palette |
  | ⌘J | Deputy panel |
  | ⌘\ | Sidebar or rail |
  | G, then 1, 2, 3 or 4 | Go to Today, Plan, Run or Report |
  | ? | Keyboard shortcuts |
  | Esc | Closes the top layer |
  | Arrow keys | Move within lists, menus and visuals (section 14.5) |

  - The ⌘ shortcuts also work while the cursor is in a text field, as they do now. G and ? do not, so they never interrupt typing.
  - G and the digit are pressed one after the other, within one second. The digits are fixed to the spaces in both languages, so G then 4 is always Report; for someone with no Run, G then 3 does nothing.
  - **Every shortcut, ⌘ ones included, matches keys the same way.** A letter or symbol is matched by the character typed when the keyboard layout types a Latin character, and by the key's position (as on a US layout) when it types another script, such as Arabic. A digit is matched by its position on the number row or the number pad. So ⌘K, G and ? work with an Arabic layout, and a French or Dvorak layout keeps its own letters.
  - **Single-key shortcuts can be turned off.** The Keyboard shortcuts sheet has a switch, "Single-key shortcuts" «اختصارات بمفتاح واحد», on by default and remembered per person. When it is off, G and ? do nothing, so dictated words and stray key presses never trigger them (WCAG 2.2 success criterion 2.1.4, section 10). The sheet stays reachable from the palette and the account menu.
  - ⌘1 to ⌘4 are not used, because browsers use them to switch between tabs.
  - ? opens the Keyboard shortcuts sheet (UX review item UX-34) when the cursor is not in a field. The sheet is also reachable from the palette's actions, the account menu and Settings. It is grouped as Everywhere, Schedule (the Project plan until step 3b; for those who see it, with the editing keys only for those who may edit), Tables (section 9, "Table"; for our own side) and Lists. Keys are shown as this keyboard writes them (⌘ on a Mac, Ctrl elsewhere), and the outline arrows follow the reading direction, as the plan does.
- **Hover labels** (UX-34): every icon-only button shows its name, and its shortcut when it has one ("Indent · Alt+Shift+→"), on pointer hover and on keyboard focus, in a small ink label drawn above every panel, below the button (above it when there is no room). A resting pointer shows it after a moment, keyboard focus at once; it hides on a key press, a pointer press or scrolling, and lets the pointer pass through. The phone apps have no hover, so they rely on the button's name. The label repeats the button's accessible name and `aria-keyshortcuts`, so what is seen and what is heard are the same.

### 8.3 Phone

The phone follows the phone's own conventions (`docs/redesign.md` section 4, after the owner's look at the phone on 7 December 2026).

- **Tab bar**: Today, Plan, Run, Report, an icon over each name, the chosen one in orange with nothing filled behind it. Deputy is a separate round glass button of the bar's height at the trailing end (tap to open, hold to talk), where the phone puts its own separate search button. In Arabic the order mirrors, so Today sits at the right and Deputy at the left.
- **Fewer spaces.** For someone with no Run (observers and people without a project role), the bar reads Today, Plan, Report, with Deputy's button beside it. From step 3d an observer gains Run, holding Meetings alone, from their first invitation to a meeting, and keeps it while they can read any meeting they were invited to, so the bar changes once, not with each invitation (`docs/spaces-and-registers.md` sections 3.6 and 3.7). On web and Android the tab appears at once; on iOS, the next time the tabs are built (below). Until then the invitation opens from Today.
- **Web and Android:** the same glass bar and Deputy button, drawn by the app. There is no More tab, because every page belongs to a space and each space's home lists its sub-pages.
- **Every page within two taps.** A space's tab opens its home, which lists its sub-pages as an inset grouped list after its answer, so any page is its tab and then one tap. A sub-page is pushed on top of its space's home, with a back button that names the home, and tapping the current tab returns to the home. A space that was left on one of its pages opens there again, where it was scrolled to (`docs/architecture.md` section 7.2), so another of its pages is then one tap more. Views are a segmented control on the page and do not count as taps.
- **Badges:** Today's tab shows Today's count, as the sidebar does.
- **Navigation bar, not a top bar:** each screen has a large title that shrinks into the bar as the person scrolls, with icon buttons at the trailing end and, on a deeper page, the back button at the leading end. The current project's name (the organisation's name when it has no project yet) sits under Today's large title; tapping it opens the sheet to switch project or organisation, where the project manager and co-manager also find Project settings. The account menu is a button in Today's bar; an invitation waiting for the person is its first item, with a dot on the button and on the Today tab, so it is never only on a page they might not open. Search is a button in each space home's bar.
- **iOS (store release gate):** Apple's guidance reserves the tab bar for navigation, and the system tab bar (which carries the real Liquid Glass and its minimise-on-scroll behaviour) cannot hold a centre action button. The four spaces suit the system bar: they are four tabs, within its limit of five.
  - Native tabs are defined when the app is built and cannot be added or removed while it runs (`docs/status.md`, native tabs), but a tab can be marked hidden (Expo's native tabs documentation, read on 6 December 2026). So the bar always defines Today, Plan, Run and Report, and Run is hidden for someone with no Run.
  - The choice is made before the tabs appear, when the person signs in or opens a project, because changing it while the tabs are shown rebuilds them and returns each to its home. That happens when someone moves to a project where they hold a different role, and such a move opens the project on their landing page anyway.
  - From step 3d it can also change within a project: an observer gains Run with their first invitation to a meeting. On iOS the hidden Run tab is shown the next time the tabs are built, when the observer next signs in or opens the project, so the tabs are never rebuilt under them; until then the invitation opens from Today.
  - The two system-native places for Deputy are the bar's bottom accessory (a glass strip just above the tabs) or a separate trailing glass button beside the bar. Decided under the owner's delegation on 7 December 2026 (open decision 1 in `docs/status.md`): the separate trailing button, on every platform, so the phone looks the same everywhere and iOS keeps its true system bar. The cost of the hidden Run tab stands: the tabs are rebuilt if a person's role changes while they are showing, and from step 3d an invited observer's Run tab waits for the next time the tabs are built.

### 8.4 Settings (UX-59)

- **The account menu** (from the account card, the rail's avatar or the phone's account icon) is a menu of choices only, so a screen reader reads it as one: an invitation waiting, Settings, Keyboard shortcuts (where there is a keyboard), About Almodeer, and Sign out. In the rail and on a phone, where the button shows no name, the menu opens with the person's name and email above its items.
- **Settings** is one page with two views, each at its own address: *Yours* (`/settings`) and the open project's, by its name (`/settings/project`), for those who read its plan. It is a calm list: a section's name at the start side, its things beside it, a hairline between (`apps/app/src/settings/Section.tsx`). There is no Save. A thing is kept as it is left, "Saved" and *Undo* stand under it, and Ctrl+Z finds it too (`apps/app/src/settings/useKeeping.tsx`).
- ***Yours*** holds the person's name and the email they sign in with, the language and the appearance as pictures to choose from, the keys used every day with the way to the rest (where there is a keyboard), and what Deputy does and never does. The names on each project's team stay as the project manager entered them. The window's title names no project, because nothing on it belongs to one.
- **The project's** holds its name, client and short code; its dates; its working days and holidays; its way of working; what Deputy may do, stated and not chosen; and *Save as a template*. The project manager changes them, the co-manager changes the working days, and the others read them. Anyone who doesn't read the plan gets the one page that says it isn't open to them.
- **What could move the plan says what it moves first.** A new start, a working day and a holiday each open a quiet card in their own place (`apps/app/src/settings/project/Changing.tsx`), which works the plan out with the change and lists each contract milestone that moves: the contract's date, where it stands now and where it would land. Then comes the one action, and *Leave it as it is*. One card is open at a time.
- **The contract's date is not a field.** What both sides agreed to is recorded: the new date, who agreed for the client, and what was said. It becomes a decision, and the contract's own date and clause stay beside it. *Correct the date* is there for a date that was copied wrongly from the contract.
- **The organisation's pages** (Members, Templates, Settings; Organisation → Projects is the portfolio, section 14) are calm lists, not tiles: nothing on them needs a decision today, so each is a name at the start with its things beside it and a hairline between (`apps/app/src/settings/Section.tsx`). A person, an invitation or a template is a row that opens its panel. What changes who may see something (a role, removing someone) has a button of its own; the organisation's name, who creates projects and how long archived projects are kept take effect as they are left, with "Saved" and *Undo* beside them.

### 8.4.1 A page that stands alone

Starting a project, signing in and an invitation are pages with none of the bars round them (`kit/Alone.tsx`, `Alone` and `AloneHead`), at every size of window. They stand on the ground every page has (section 15.2), and what is done on them is on one raised tile; on a phone that tile is a sheet from edge to edge. Each does one thing:
- **Its own line** stands where the bars would be: a cross or a way back at the start, the steps in the middle where there are steps, and at the end what is kept. It goes with the page as it scrolls.
- **What the words make stands beside them** from 1,000 wide, on a tile of its own, 368 across; on a tablet and a phone the page says it itself, in one line or under its words.
- **The one action is held at the tile's foot**, over a fade so that no line is cut through. It follows the words where the letters are at 200% and while a phone's keys are up, so it never covers what is being written.
- A step more begins at the top of the page, with the keyboard on its large words.

### 8.4.2 Signing in, and what stands in place of a page

- **Sign-in** (`apps/app/src/signIn`) says one thing, "Every project needs a manager", and offers the two ways in under it, of equal weight, so neither is orange. The one last used on this device stands first and says so; a way counts as used only once the sign-in worked (`lib/wayIn.ts`). What went wrong opens under the ways in, so the headline never moves. The words are on one tile, and beside it from a width of 900, or under it on a narrower one, a second tile holds one small drawing of what the app does, marked as an example. The development people stand folded.
- **A link opened by somebody who isn't signed in** leads to its page once they are. After signing out, sign-in keeps no address, since the next person at the device may be another.
- **While the app opens** (`shell/Launch.tsx`) the logo stands alone on the ground every page has. Where it can't be opened, one tile under the logo says why and tries again.
- **An address that is no page** (`shell/Nowhere.tsx`) stays inside the app: "This page doesn't exist", a search for it, and up to three pages the person had open last in this project, from what the navigation offers them now (`shell/lastPages.ts`; kept on the device under the person and forgotten when they sign out). With none kept, one way back to Today.
- **A page that isn't theirs, or is gone**, gets one sentence and one way back, which never says whether it exists.

### 8.5 Until step 3b: pages in each role's order

The spaces arrive with step 3b. Until then the app shows the pages built in the UX pass, in one list per role, as below, in place of the spaces, the sub-page row and the tab bar of sections 8.2 and 8.3.

- **Sidebar**: from the top, the organisation tile and switcher, search (⌘K), the person's pages in their role's order, the projects list, the dark appearance switch, and the account card with a presence dot, which opens the account menu. The rail is 96 wide and shows each page's name in a caption under its icon, up to two lines; it scrolls when the pages do not fit.
- **One list per role (owner decision, 6 December 2026)**: one ordered list for each project role drives the sidebar, the phone tabs, More and the command palette (`apps/app/src/shell/navOrder.ts`), so they always agree. The landing page comes first, and a page the role cannot use is not offered, so nobody follows a link to an empty "not for you" page. There are no group headings, and Stages stays a page of its own.

  | Role | Pages, in order | Lands on |
  |---|---|---|
  | Project manager, co-manager | Project plan, Tasks, Overview, Documents, Charter and plans, Commitments, Team, Stages | Project plan |
  | Team member | Tasks, Commitments, Project plan, Charter and plans, Documents, Team, Overview, Stages | Tasks |
  | Sponsor | Overview, Project plan, Charter and plans, Commitments, Documents, Team, Stages | Overview |
  | Client or vendor representative | Overview, Commitments, Documents, Team, Stages (the strip only) | Overview |
  | Observer | Overview, Team, Documents, Stages | Overview |
  | Organisation owner or admin without a project role | Overview, Team, Documents | Overview |

  Documents is offered to those outside the managers only when at least one document's text is shared with them; while the list loads, roles that normally read documents keep the link, so the list does not jump. Step 3b extends these lists for the spaces (section 8.1).
- **Badges only for action**: a page carries a count only when something there needs the person's action, and nothing otherwise, so a badge is never a fixed number people learn to ignore. The Overview counts the things that need the person today (the same list and count as Today's sentence and ring), in the strong style; Commitments counts the at-risk commitments the person owns; Documents counts facts waiting for review (managers); Team counts invitations waiting to be accepted (those who can invite). A row is named by its page's name alone, so voice control reaches it by what is on screen, and a screen reader reads what the count means after it ("Commitments … 1 of yours at risk"). In the rail a badge is a small dot on the icon.
- **Toolbar** above the content: the current project's name, with its menu as in section 8.2, and the Deputy button.
- **Deputy's count.** The Deputy button in the toolbar, and the Deputy button on the phone's tab bar, carry the number of items ready for the person, in the strong badge style, only when it is above zero. Its meaning is read after the button's name ("2 things waiting from Deputy"). Work Deputy is still doing is not counted.
- **Tabs per role (owner decision, 6 December 2026):** the first two tabs are the role's landing page and its most used page, then Deputy, then one more page and More; More lists the rest in sidebar order. Project manager and co-manager: Project plan, Overview, Deputy, Commitments, More. Team member: Tasks, Commitments, Deputy, Project plan, More. Sponsor: Overview, Project plan, Deputy, Commitments, More. Client or vendor representative: Overview, Commitments, Deputy, Documents, More. Someone without a project role has no More: Overview, Team, Deputy, Documents, or Overview, Deputy, Team when no document's text is shared with them, so Deputy stays the centre button. When a page under More has a badge, More carries a dot and its name says something there needs action; each row in the More sheet shows its own count.

## 9. Components and their states

Every component has these states designed and tested where they apply: default, hover (pointer), pressed, focus-visible, selected, disabled, loading, error, empty, offline, long text (wraps; never clips meaning), right-to-left, light and dark, reduced transparency and reduced motion.

| Component | Variants | Notes |
|---|---|---|
| Button | primary (orange pill with an ink label), secondary (fill pill; in dark appearance a see-through grey, as sheets are the fill's own grey), quiet (text), destructive (red fill), inverse (light pill on the ink spotlight); regular, small and large sizes; optional trailing icon | The primary button is the one main action: one per screen, or one per area where a screen has several, such as one per action card. Secondary and quiet stay neutral, and destructive stays red. Hovered or pressed, the primary turns the deeper orange of `accent-hover` (the brighter one in dark appearance) and presses in to 97%. Loading keeps the width and shows a small spinner in ink in place of the label. Disabled buttons fade to 40% and say why on hover or long-press. In dark appearance a disabled primary or destructive button first takes the secondary's see-through grey, because orange or red faded over black reads as a live brown |
| Icon button | quiet, filled | 44 touch / 32 pointer; always has an accessible name |
| Text field and text area | default, filled, focus, error, disabled, read-only | Label above, help below, error replaces help with an icon and text. A field that may be left empty says so in one word after its label, "Note (optional)" «ملاحظة (اختيارية)», which in Arabic takes the gender of what it names; never "if it helps" or "if you like". "Exceptions, if any" on an acceptance is kept, since whoever has one has to give it (`optionalWords.test.ts`) |
| Select and menu | popover menu, phone action sheet | Glass popover on the control layer; keyboard type-ahead |
| Switch | on, off, disabled; compact in the sidebar | Text label always; the knob slides toward the end side in either language; the whole row is the control, 44 tall on phone and 36 on pointer |
| Avatar | photo, initials, stone; stack with "+n" | Initials on the neutral fill, or white on the party's colour where people are shown by party (section 3.5); never a colour per person |
| Status | stone + word | Green, amber, red and grey stones, by the one map of status colours (section 3.2); the word carries the meaning |
| Confidence choices | none chosen, chosen, chosen and waiting to save | The four levels of a check-in as a radio group, each with its coloured stone and word. On a phone, one full-width row of four large buttons at least 56 tall; on pointer, pills 34 tall. While a changed percent waits, the chosen level also reads "Tap to save" and is named "Likely, tap to save 40%" for screen readers |
| Percent stepper | value, at 0 or 100 (one side disabled), quick value on | − and + icon buttons in steps of ten, the value between them announced politely, then quick values 25%, 50%, 75% and 100% as `aria-pressed` pills, 44 tall on phone and 32 on pointer |
| Count chip | off, on (pressed), hover | A count that is also a filter, such as "3 late tasks" above the plan: a pill with a hairline edge holding a status, ink edge when on, `aria-pressed`, pressed again to switch off; 44 tall on phone, 32 on pointer |
| Status strip | facts as links or plain words | One line of facts under the Overview's greeting (UX-12): the key date due against planned, the stage, late tasks and commitments at risk. A fact that opens a page is a pill link with a hairline edge holding a status; a count of zero is plain words in green and opens nothing, set in the same inset as a pill but without its edge, so plain facts stay apart and line up with the links. A list with a label for screen readers; each fact 44 tall on phone, 32 on pointer; it wraps rather than scrolls |
| Tag | neutral, outline | For kinds (Client, Vendor) and clause references |
| Card | plain, interactive (tile), Deputy, spotlight | Solid on the canvas. Deputy cards have the glow edge (section 6.3). The spotlight is the ink card that holds a screen's next step; one per screen at most |
| Bento | 1 to 3 columns; items span 1 or 2 | Measures its own width (section 5) |
| Stage ring | one segment per stage | Done segments and the current one ink, the rest neutral. The current segment also has a 2 px `link` outline with a 2 px gap, so it is told from the done ones by shape as well as by the words in the middle. This replaces Phase 0's green done segments on purpose, because section 14.2 keeps green out of data marks. "Stage 1 of 4" «المرحلة 1 من 4» in the middle is the readable value (UX-68) |
| List row | leading icon or avatar, title, subtitle, trailing value or chevron | Hover `surface`, selected `fill`, focus ring inset. A list of documents is compact rows in one card: the name with its language, then one line of facts ("Contract · 42 pages · 180 passages · 12 of 15 facts confirmed · Read on 3 Mar 2027") and its state (UX-65) |
| Table | sorted ascending, descending or not; groups with a title row and a footer row | For lists a project manager scans and compares on a desktop with 880 or more for the list (UX-48): All tasks and the Commitments list (`apps/app/src/ui/Table.tsx`). The heading row stays in view while the page scrolls; a sortable heading is a button with a caret that goes ascending, descending, then back to the list's own order, and `aria-sort` says which. Each group is a `rowgroup` with a level-2 title and its count. The row's name cell holds its one keyboard button; the rest of the row opens the same thing on click. Narrower, the same rows show as a list. The full tables of the registers, the responsibilities and the decisions (`apps/app/src/kit/parts/FullTable.tsx`) work from the keyboard: their rows are one Tab stop, Up and Down go from row to row, and along a row the arrows, which follow the reading direction, come to what can be changed there. Enter changes a cell in its place, F2 the row's name; Enter or Tab keeps it, Tab goes on to the next cell and Escape leaves it as it was. Space chooses a row, Shift with an arrow the next ones, Ctrl+A all that are shown, and Escape lets them go. With a pointer the first press comes to a cell and the second changes it. What was changed is said in one bar at the foot, with *Undo* |
| Origin mark | Deputy (the orange stone), contract, plan, team, edited by hand | Where a table row came from, as a mark alone at the start of its line, named for screen readers ("Suggested by Deputy"); a key above the table names each mark once (UX-65), so Deputy's orange is not a line of words repeated on every row |
| Board card | default, hover, menu open | The task's name on up to two lines, then one line of faces, dates and ready or waiting; the card opens the task. A "⋯" icon button in its corner, beside the card rather than inside it, opens a menu of the moves that apply ("Start" or "Mark done", "Move back to Not started") |
| Choosing rows | one chosen row, several chosen rows; choose box hidden, shown on hover or focus, checked | Shift-click picks a range, Ctrl or Cmd-click adds or removes one row, Shift+arrows extend the range, Ctrl+A picks every row shown (UX-60). Chosen rows take the solid `fill` (the selected glass would be white on a white list) and say "chosen" in their names. In lists without a grid, a 32 square checkbox at the row's start appears on hover or keyboard focus and stays shown once anything is chosen, and always on tablet; managers only, and not on phone |
| Selection bar | count, actions, clear | Appears in the Project plan when two or more rows are chosen, and in All tasks once one box is ticked: a floating pill at Material level 2 at the bottom of the page, holding the count (a polite live region) and toolbar buttons (Assign, Shift dates, Set status, Link in sequence, Delete, Clear). Labels show on desktop; icons with names on tablet and phone. It wraps rather than overflows, and the page leaves room under the last row so it never covers one |
| Activity list | All, Comments, Check-ins, Changes; comment box at the foot | One list per task, newest first (UX-55). A segmented filter above it; Check-ins appears only when someone has checked in on the task. Comments show the author and time; changes are one line each. The comment box and the Files row sit below it |
| Mention list | closed, open with matches, option active | Typing "@" at the start of a word in a comment opens a listbox of the people on the project under the field, which is a combobox with `aria-activedescendant`. Up and Down move, Enter or Tab puts the name in, Escape closes it; options are 44 tall on phone and 36 on pointer. In a sent comment the name is semibold in the link colour; nobody is notified |
| File chip | to send (removable), sent (a link) | A small rounded box with a hairline edge: file icon, name and size. Before sending it has a remove button; once sent it is a download link named "Download name, size" that opens a short-lived signed link, and it also appears in the task's Files row. 44 tall on phone, 32 on pointer |
| Sidebar item | space (with its sub-pages beneath it when open) and sub-page; Deputy; default, hover, selected, focus; with count badge or dot; rail with a caption and a badge dot | Selected is an orange pill with an ink label and a filled icon, the same marker as the current tab. Its focus ring sits outside the pill, where the blue can be seen. The space that holds the selected sub-page keeps its filled icon. Deputy's item carries the orange stone and the glow edge (section 6.3) |
| Tab bar (phone) | four spaces and the Deputy button; three spaces for those with no Run (section 8.3); until step 3b, four pages, the Deputy button and More with a dot (section 8.5) | A pill of glass (section 6.2) inset from the edges, with Deputy's round button of the same height beside it; the place you are in is a plain lit patch, its picture filled and orange and its name in ink; labels always shown; a count on Today, and a dot on Deputy when something waits there |
| Sub-page row (tablet and phone) | the current space's sub-pages | Pills in a row that scrolls sideways; the current one a neutral `fill` pill with a bold ink label, the rest quiet; 44 high on touch; a list of links, never a segmented control (section 8.1) |
| Visual | the kinds in section 14.4 | On a solid card under its answer title; labelled directly; three drawings chosen by its width; every mark opens what is behind it; a text equivalent (section 14) |
| Sheet | medium and large detents (phone), side panel (desktop) | Grabber, drag to dismiss, focus trapped while open. On a phone the grabber follows the finger: let go far enough down and the sheet closes, or a tall sheet goes back to half height; dragged up, a half-height sheet grows. A sheet with the medium detent (the task panel, UX-19) opens at about 60% of the screen and its grabber is also a 44-high button, "Show all of the panel" or "Show less of the panel", with `aria-expanded`. A pinned strip, such as the comment box, stays under the scrolling body. A sheet opened over another, such as the calendar over the task panel, hides the one beneath from screen readers until it closes |
| Folding section | open, folded with a one-line summary | In the phone task panel (UX-19), a section with a summary starts folded to one 48-high row: its name and a summary in muted ink ("25 Jan – 14 Feb · no slack", "2 comments · Latest 8 Mar 2027"). The row is a button with `aria-expanded` inside a level-3 heading; elsewhere the section is a heading with its content |
| Date picker | closed field, calendar open, day chosen, day that cannot be chosen | One calendar for every date (UX-54): quick choices Today, Tomorrow, Next Sunday (the first day of the project's working week) and +1 week, then the month with days off in muted ink and marked days (such as a day with a meeting brief) carrying a small dot and saying so in their names. Arrow keys move between days. Picking a day only marks it; the confirm button saves it, under a line that says what the change would do ("Moves 3 later tasks · Go-live stays planned for 22 Aug 2027"), or why the day cannot be chosen. On a touch screen the field is a button showing the date, so no keyboard comes up; with a pointer it is a text field that reads "15 Mar 2027" or "2027-03-15", with a calendar button at its end |
| Number field | value, typing | A whole number on the number keyboard (UX-54), such as a duration or a percent, centred, in tabular figures; Arabic-Indic digits typed are read as the Western digits shown. A duration on a touch screen has − and + buttons beside it and shows what the change would move before Save |
| Dialog | confirm, destructive confirm | Destructive actions name the thing ("Remove Layla from the project?") |
| Popover | anchored to its trigger | Arrow-free; grows from the trigger |
| Command palette | search, results grouped, actions, Recent | Level 4, glass. A combobox over one listbox; groups in the fixed order of section 8.2, each with its heading; a result's name, then its detail (row number, phase, who, due date) in muted ink; Up and Down move, Enter opens, Escape closes |
| Hover label | on hover (after a short delay), on keyboard focus | The name of an icon-only button, then " · " and its shortcut when it has one (UX-34). Footnote semibold on the ink fill, 8 radius, drawn above every panel so nothing clips it, centred under the button and kept 8 from the window's edges; the keys read left to right in Arabic too. `role="tooltip"`, but not announced, since the button's name and `aria-keyshortcuts` already say the same |
| Filter bar | nothing chosen; some chosen (Clear filters, Save view, "Showing 12 of 40"); saved views | One bar for All tasks, the Board and the Commitments list (UX-45). Menu buttons for Person (several, with No one assigned), Party, Phase, Status and Due, each reading its choice ("Person: Yousef Karim"); switches for Late, Critical, Waiting and At risk that combine; on the Board, Group by. A group named "Filters"; on phone it scrolls sideways and each control is 44 tall, 32 on pointer. Saved views are `aria-pressed` pills with a remove button |
| Person panel | loading, person, person gone | Opens from every name and picture of a person (UX-18), beside the page, and over it on a phone. It is named by the person. Facts only: role and party, email with *Copy it* and *Message*, that they can’t sign in yet (never said to a guest, with *Invite* for those who may) or that their invitation waits, what they owe with what they last said of it (theirs and the managers’ to read), what their work waits for, and, for those who plan the work, their next eight weeks. For somebody of another party, *Open their page*. No score, no ranking, no count of what they have done |
| Toast | success with undo, error with retry | Polite live region; stays at least 5 s and pauses on hover |
| Banner | info, success, warning, offline | Offline banner says what still works. A finished piece of work is one line, not a card that pushes the page down: the review of facts, once done, reads "✓ Every fact is reviewed. Confirmed and corrected facts are ready for planning…" on the neutral fill above the list (UX-65) |
| Empty state | teach + next step | An icon tile, a title1 headline, one sentence on what belongs here, one button for the next step |
| Skeleton | shaped like the content it replaces | No layout shift when content arrives |
| Error state | not here, not this person's to read, not reachable, our fault | Says which it is, in plain words (`readErrorText`, `docs/architecture.md` section 7); offers a retry only where asking again could help; technical detail behind "Details" |
| Passage | clause reference, page, text, highlighted quote | Highlight is a soft `fill` band with an ink underline, never colour alone |
| Deputy message | suggestion, question, prepared draft | Every claim links to its source; actions are buttons the PM presses |

## 10. Accessibility (WCAG 2.2 AA)

- Contrast: 4.5:1 for text, 3:1 for large text and for control boundaries and meaningful graphics (section 3.3).
- Focus: visible, never obscured by sticky headers, or by Deputy's panel or any other that is open beside the page (2.4.11): the page slides towards the sidebar for a stop that a panel covers, stays there while the next stops are seen, and slides back for one that would be under the sidebar and when the panel closes (`apps/app/src/kit/frame/useAside.ts`). A pointer never moves it, and what scrolls sideways by itself, as the timeline and the board do, keeps its own way. Logical order, trapped in sheets and dialogs and returned to the trigger on close. Opening a menu or popover moves focus into it: to the checked item, else the first item, else the first control.
- Targets: 44 by 44 for touch; never below 24 by 24 for pointer (2.5.8).
- Dragging always has a non-drag alternative, such as a stepper or a menu (2.5.7).
- Screen readers: every control has a role and a name in both languages; Deputy's updates are announced politely; status stones are announced as their word.
- Text scales to 200% without loss; content reflows at 320 CSS pixels wide.
- Help is in the same place on every screen (3.2.6); information already given is not asked for again (3.3.7); sign-in uses Google or Microsoft with no puzzles (3.3.8).
- Language is set on every text run (`lang="ar"` or `lang="en"`), so screen readers switch voice.
- Every page has its own title in the interface language: the page, the project and the app's name ("Tasks · Qamar patient portal · Almodeer"), so history, open tabs and screen readers tell pages apart (2.4.2). A section's own page is named as the navigation names it; a page inside a section (a document, a meeting brief, a plan) by its heading ("Charter · Qamar patient portal · Almodeer").
- Automated checks (axe) run on every screen in the end-to-end suite; manual VoiceOver and NVDA passes are recorded in the design review.

## 11. Right-to-left

- Layout uses logical sides only (`start` and `end`, `marginStart`, `paddingEnd`, `borderStartWidth`), never left and right. A lint rule rejects `left`/`right` style keys in app code.
- On the web the document direction follows the language. On iOS and Android, switching language must also change the layout direction and reload the app, which the platform requires. That is not built yet: it comes with the native builds at the store release gate, and until then native layouts stay left to right (`status.md`, known gaps).
- Directional icons mirror (back, forward, chevrons, the Deputy panel slide); icons of real objects do not (clock, check mark, document, phone).
- The path, timelines and every visual read in the language's direction: stages, time and progress run right to left in Arabic (section 14.5).
- User content of unknown direction is isolated (`dir="auto"` on the web, Unicode isolates in native text) so an English clause reference inside an Arabic sentence, or an Arabic party name in an English list, stays in order. Isolated text still aligns to the interface's start side, so an English name in an Arabic list sits on the right with the Arabic around it. Long passages in another language (a contract read in Arabic) keep their own alignment.
- On the web, React Native Web resolves `start` and `end` in inline styles from its locale context rather than the document, so the app sets that context from the language as well as the document direction.
- IDs, amounts and dates stay left-to-right inside Arabic text and use tabular figures.
- Mixed-language strings are written as whole sentences in each language, never assembled from fragments.
- Names inside a sentence (UX-49). A task name in an Arabic sentence is wrapped in «…» and isolated (`«⁨name⁩»`): `interpolate` does this for any `«{placeholder}»` in a template, and `taskName`/`taskNames` in `apps/app/src/plan/format.ts` do it for names joined in code. A person's name is isolated only when its script runs against the page (`isolate`), and on an Arabic page its spaces do not break, so "Rami Aoun" never splits across two lines (`personName`, `names`). Party names keep their own spaces.
- Lists join the Arabic way (`joinList`): "أ، ب وج", with "و" attached to the next word unless that word is a bare name in Latin letters ("Design و UX prototype"); a figure takes it joined, "4 مسائل و3 أسئلة". "ب" and "ل" join an Arabic word that comes in, "بيومين", "للوزارة", and keep their stroke before a figure, a quotation or a Latin name, "بـ3 أيام" (`interpolate` does it). The comma, the semicolon, the question mark and the quotation marks are Arabic's own, heard as well as seen. `packages/i18n/src/arabicJoins.test.ts` reads every string of the app, the server and the messages for this. A choice joins with "أم" and the question mark comes after the list: "أيّ المهمتين يُفضَّل تأجيلها أولًا: «A» أم «B»؟".
- An input with nothing typed takes the interface's direction, so an Arabic placeholder ends with its "…" on the left; once typed in, the text's own direction decides (UX-70).

### 11.1 Arabic style

- **Buttons are verbal nouns**, as in Microsoft, Apple and Google Arabic software: "إضافة مهمة", "قراءة العقد", "إعادة الصياغة", "طلب رأي جديد", "تصفية", "المعالجة الآن". Help text, errors and coaching lines are sentences and may say what to do ("اختر ملفًا أولًا."). `packages/i18n/src/glossary.test.ts` flags a label that opens with a command.
- **Lines about a person never guess their gender.** Put the name first, or use the passive or a noun: "اعتُمدت في 6 ديسمبر 2026 · Layla Haddad", "وصلتك دعوة من Layla Haddad", "بلا حساب بعد", "وقت Sami Odeh المخصص لهذه المهمة". An activity line reads "Tariq Habib: تقدير · مرجّح".
- **One word per idea**, from the glossary in [prd.md](prd.md) §5. The same test turns down the words the glossary replaced.
- **Who owes what is named, not described by the contract's role words** (UX-07): "Sarab Systems" for our side, and the client by its name, or "العميل" on an Arabic page when that name is in Latin letters. Where a general word is needed, our side is "مزوّد الخدمة", and "المورّد" is kept for a vendor. The contract's own word stays inside quoted clauses.
- **Counts read as counts.** "10 أيام · المتاح 5", never "10 من 5"; "الأقسام المكتوبة: 1 من 1"; a stage is "المرحلة" over "1 من 4", never "1/4", which reads as a quarter. Out of exactly two, Arabic says "of the two" ("واحد منهما في خطر"), so the wording for two is chosen from the total (`countOf`).
- **Source labels follow the reader.** A plan keeps the labels it was drafted with; a chip reads them back and shows them in the interface's language ("البند 2.1"), the document's title kept apart (`apps/app/src/plans/refLabel.ts`).
- **Dates in the plan grid** leave out the year when it is this year and write it in full otherwise ("10 يناير", "10 يناير 2028"); a milestone's length reads "مَعلَم" / "Milestone", never "0 يوم".

## 12. The screen review

Every screen answers these before it is called done (from the brief, section 8, and the additions to the brief, section 7):

1. What is this screen for, in one sentence?
2. What is the one thing the person should do next, and is it obvious in two seconds?
3. What can be removed?
4. Does it hold up with no data, too much data, slow network, Arabic, dark appearance and a screen reader?
5. Is every pixel aligned to the grid and every transition purposeful?
6. Cover the text with your hand: does the visual alone tell you whether things are fine? If not, the visual is redesigned (section 14).

**Screenshot matrix.** An automated browser captures every screen at phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, in light and dark appearance: twelve images per screen. The Deputy panel is closed, so each size shows the drawing that section 14.3 lists for it. They are saved as `docs/design-review/phase-N/<screen>/<size>-<lang>-<appearance>.png`, with a `before/` folder when a review leads to changes, and a short `review.md` per phase answering the six questions for each screen.

## 13. Icons

One family everywhere: **Phosphor** (MIT licence, as its licence file says: `apps/app/node_modules/phosphor-react-native/LICENSE`, checked on 7 December 2026), regular weight for 15–17 px text and bold weight beside 600-weight titles, at 16, 20 and 24 px optical sizes. Selected tabs use the fill variant. Pages are told apart by shape at icon size: Documents is a stack of files and Charter and plans a clipboard. Apple's SF Symbols are not used, so the product carries no Apple artwork. Native tab icons on iOS are rendered from the same Phosphor glyphs at the store release gate.

## 14. Showing data

The additions to the brief (section 7) ask that every page be easy to read at a glance: lists and text alone are not enough, and wherever a picture answers the question faster than words, the page uses one. This section is the shared visual language they ask for. It applies in the app and in every export, under the access rules of section 14.5.

### 14.1 The page pattern

Every page that holds data, and every space's home, is built in this order:

1. **One sentence that states the answer**, such as "On track: likely to finish by {date}, {n} days before the contract date." It is `title2` in ink, at most two lines on a phone.
2. **One visual that shows why** (section 14.4).
3. **The detail**, as a short list, below the visual or one tap away. A space's home shows at most three things, then "Show more" (additions, section 1), on every screen size, Today included. "Show more" remembers whether the person left it open (section 8.1).

A reader who looks only at the sentence and the visual understands the page. Both are drawn from the same figures, so they never disagree. On a sub-page the sentence is the visual's title. On Plan's and Run's homes nothing is said twice: Plan's title says when go-live lands at the pace so far, its line the contract's date and the plan's, and its dark tile how late that is, with the commitments owed to the client that are still open under the drawing (`docs/spaces-and-registers.md` section 3.1); Run's title says how many of the commitments planned to have started by now are late and at risk, and how many people are waiting on the reader (section 14.4). A role that reads no Schedule gets Plan's sentence alone, with no visual. A page where no picture answers faster than words, such as a document or a form, goes without a visual.

### 14.2 The shared visual language

Every value below joins `packages/tokens`, the only source of values (see the top of this document), so the app and the exports draw from one source. A visual always sits on a solid ground (section 2), with no glass, gradients or shadows inside it. In a panel it is drawn on the pane, and its labels have no ground of their own behind them.

**Strokes**

| Mark | Weight | Colour |
|---|---|---|
| Gridlines and row separators | 0.5 | `line` |
| Baseline | 1 | `line` |
| Actual values (a trend, spending to date) | 2 | `ink` |
| Planned or forecast values | 2, dashed 4 3 | `ink-muted` |
| A fixed reference (the contract date, capacity, the budget) | 1.5 | `ink-muted` |
| Today | 1.5 | `link`, as the Schedule's timeline already draws it |
| Connectors in chains | 1; 1.5 on the longest chain, the weights of the Schedule's links | `ink-muted`; `ink` on the longest chain |
| Rings | the ring's diameter divided by 12, rounded (96 gives 8, as the stage ring draws it now; 64 gives 5) | section 14.4 |
| The selected mark | 2, outline | `link`, as the Schedule's selected bar |
| A cell or step that needs attention | 2, inner edge | `red`, or `amber` with the stone's 1 px #9A6700 line (section 3.3) |

Every visual with a time axis marks today, at every size.

**Shapes and radii.** Bars in a list, one per row, are 8 thick on a phone and 12 elsewhere. A single bar that is a page's main visual (the work bar, budget against work done) is 12 thick on a phone and 16 elsewhere. A path between named steps (the lifecycle track, a deliverable's step track) shows order, not an amount, so it is 8 thick at every size. The Schedule keeps its 18. Bar ends are rounded to half the bar's thickness, at most 6. The segments of a stacked bar are square where they meet, with a 2 px gap in the card's colour, so they are told apart without colour. Grid cells (the responsibility matrix, the risk map, the stakeholder map) are `fill` with radius 6, the smallest step of the radius scale, and a 2 px gap. Milestones are diamonds, as the Schedule draws them (a 13 px square turned 45 degrees); points on a line are 8 px dots; markers never use icons as decoration. The meeting strip (step 3e, section 14.4) adds two marks, so its four kinds of item differ by shape: a decision is a diamond, a commitment an 8 px dot, an open question an 8 px ring (a 1.5 outline) and a risk an 8 px square.

**Sizes from the space available.** The sizes in section 14.4 are targets. Cells and rings are sized from the width the visual is given, up to their target and never below 44, and rings wrap onto more rows rather than shrink further. So every visual fits the 320-pixel reflow width and text at 200% (section 10). When the value in a ring's middle no longer fits at the person's text size, it moves beside the ring, on the end side.

**Spacing**, on the 4-point grid: a visual's card has 20 to 32 padding, as every bento card (section 5). The answer title sits 12 above the visual, and the detail list 16 below it. A label sits 4 from its mark, with 8 between lines of labels.

**Rows and cells follow the input, not the width** (UX-53). A row of bars, a lane or a grid cell is 44 high on a touch screen and 36 with a pointer, as Schedule rows are, so each is a full target. Phones and tablets are touch screens; on the web the device says which it is (`pointer: coarse`), so a laptop with a touch screen also gets 44.

**Labels** use the type scale (section 4.2) and never rotate:

| Text | Style |
|---|---|
| A visual's own title, when it sits in a card under the page's sentence | `headline` |
| Values on marks ("10 of 5 days", "SAR 406,500.00") | `footnote` at 500, tabular figures |
| The value in the middle of a ring | `headline` in rings of 96 or more; `footnote` at 500 in smaller rings |
| Axis labels, dates, annotations ("Today", "Contract date") and words inside cells | `caption` at 500, in `ink-muted`; "Today" in the blue of link text (section 3.3) |

**Colour roles.** Neutral is the default. Semantic colour appears only where something needs attention, and always with a word or a shape (section 14.5). These roles use the existing colour tokens and change none of them (section 3).

| Role | Token | Used for |
|---|---|---|
| What is measured | `ink` | Done work, actual values, the likely date, the current stage |
| What it is measured against | `ink-muted` | Plan, forecast, capacity, budget, the contract date |
| What remains | `fill` | Ring tracks, remaining stages, empty cells |
| Now, and the selection | `link` | The today line and its label; the outline round the current stage on the stage ring (section 9); the selected mark; as a faint wash (`todayWash`, the link blue at 7% over the page in light appearance, 9% in dark), the Schedule's rows under way today or starting today |
| Late | `red` | Not done and past its due date, over capacity, over budget, a date passed with the item still open |
| At risk | `amber` with its 1 px #9A6700 edge (section 3.3) | Not late, and a reason holds: its owner said at risk, will miss or stuck, it lands after its due date, it is held up, or it is behind; as a faint wash (`notStartedWash`, amber at 11% over the page in light appearance, 8% in dark), the Schedule's rows that should have started and have not, and a milestone due today, each with its words in the row |
| Never in data | Deputy's orange and `accent` | Orange marks the main action, where you are and Deputy (section 2), so no data mark is orange, not even a figure Deputy drafted |

**The two attention words.** Amber is "at risk": work that is held up or behind. Red is "late": work that is late or missed. No third colour or word joins them.

**Late and at risk** are the two places of a commitment in trouble (`placeOf`, `docs/architecture.md` section 3.19), and each takes its own colour on a visual: red when it is late, and amber when it is at risk for any reason. So a commitment that is only at risk is amber on every visual, as it is everywhere else in the product (UX-46). For the sponsor only the dated reasons count (late in red; landing late, held up and behind in amber), because no mark from an owner's check-in reaches them (section 14.5). **Stuck** is kept for what a person said blocks them, on today's stand-up; no bar, count or sentence uses it for anything else.

**Green is not used in data marks.** The additions ask for semantic colour only where something needs attention, and done work needs none, so it is ink. Status stones beside words keep UX-46's green for done, approved, confirmed and sure (section 3.2). Identity colours (section 3.5) appear only as the dot beside a project's or party's name, never as the fill of a data mark.

**Contrast.** Every mark that carries meaning reaches 3:1 against what is next to it, in both appearances (section 10). The two washes for today are lighter than a chosen row's fill, and as far from the page as each other: about 1.1:1 in both appearances. Text on them keeps 4.5:1: ink 15.1:1 and `mute` 5.8:1 or better in light appearance, ink 15.1:1 and `mute` 7.0:1 or better in dark, checked in `packages/tokens/src/contrast.test.ts`, where the days past the contract, a row under the pointer and one that has just changed are held to 4.5:1 too. `fill` and `line`, which do not reach 3:1, are used only for tracks, cells, remaining stages and gridlines, whose meaning is also carried by words or position. Words inside a cell are ink or `ink-muted` on the neutral `fill`, never on a colour, because ink on red measures 3.52:1 in light appearance and light ink on amber 2.02:1 in dark. A cell that needs attention shows it with its inner edge, which meets 3:1 against the card around the cell: red 4.79:1 in light and 3.77:1 in dark; the amber edge's #9A6700 line 4.87:1 in light, and amber itself 8.2:1 in dark. Reports and exports use the light appearance.

**The Schedule's timeline from step 3b** follows the same roles (UX-21, UX-46):

| Mark | Today | From step 3b |
|---|---|---|
| Unfinished bar | Pale brand blue, about 1.5:1 against the card (UX-21) | `ink-muted` (5.99:1 on the light card, 7.03:1 on the dark one), with the done part in ink |
| Done bar | Green | Ink |
| Late bar | A small dot beside the row number | A red end, or a hatched part past today, with "Late" in the row |
| Behind bar | The same dot | An amber end with its #9A6700 edge, with "Behind" in the row |
| Critical work, while Critical path is on | Red | A 1.5 ink outline on critical bars and milestones and the 1.5 links between them. Red is kept for late (UX-46); this replaces UX-21's red while Critical path is on |
| Milestone | An ink diamond, red when critical | An ink diamond, red only when late (UX-21), amber while the plan finishes it after its deadline |
| Today, the selected bar | The blue line, the blue outline | Unchanged |
| Work under way today (started, not done, today between its planned start and finish) | Nothing | A faint wash of the today line's blue across its name and its days, or its whole row in the table and on a phone, under every other mark; "Under way today" in the table's State column and in the row's name for screen readers. Work that starts today takes the same wash, with "Starts today" «تبدأ اليوم» |
| Work that should have started (0%, not started, its planned start past and nothing before it holding it up), and a milestone due today | Nothing | A faint amber wash across its row, with "Should have started 1 Mar" «كان بدؤها مقررًا في 1 مارس» or "Due today" «الاستحقاق اليوم» beside its bar and in the row's name. Late work keeps its red alone, and work that waits says what for; neither takes a wash |

### 14.3 One drawing per screen size

Each visual has three drawings, chosen by the width the visual itself is given, not the window: below 600 the phone drawing, 600 to 899 the tablet drawing, 900 and above the desktop drawing. A visual in a two-column card on a tablet therefore uses the phone drawing, and a desktop window with the Deputy panel open gives a full-width visual about 690 (1440 less the 264 sidebar, the 360 panel, the margins and the card's padding), so it uses the tablet drawing. That is intended: the visual is redrawn for the space it has, never shrunk.

**The risk map follows the screen first.** As the additions ask, it is 3 by 3 on a phone and 5 by 5 on tablet and desktop; on a tablet its card spans both columns of the bento, so a 5 by 5 map with cells of at least 44 fits. In a frame too narrow for five cells of 44, such as a small card beside another, it folds to 3 by 3 there too.

**What the screenshots show.** The screenshot matrix (section 12) is taken with the Deputy panel closed, and a full-width visual shows:

| Capture | Width the visual gets | Drawing |
|---|---|---|
| Phone, 390 × 844 | About 318: 390 less 16 margins and 20 padding on each side | Phone |
| Tablet, 820 × 1180 | About 628: 820 less the 96 rail, 24 margins and 24 padding on each side | Tablet |
| Desktop, 1440 × 900 | About 1016: content of 1080 less 32 padding on each side | Desktop |

**Exports** pick a drawing by the same rule: a page of A4 upright (640 px of text at 96 to the inch) gets the tablet drawing; a slide (1144 of its 1280) gets the desktop drawing; one language's half of A4 across or of a slide gets the phone drawing (`CHART_WIDTH` in `apps/server/src/exports/reportCharts.ts`).

A smaller drawing shows fewer things at full size, never the same things smaller: labels never go below `caption`, and touch targets never below 44 by 44.

### 14.4 The visuals

Each entry gives the question it answers (additions, section 7), how it is drawn, where colour appears, and its three drawings. Sizes are targets (section 14.2).

**Today ring** (Today: how much needs me?)
- A ring with one segment per item on Today (`docs/spaces-and-registers.md` section 4). Each segment fills in ink as its item is handled; the rest are `fill`. Past 12 items it draws one continuous arc, the handled share in ink, because segments would be too thin to read. It is the existing segment ring, mirrored in Arabic.
- The middle reads "{handled} of {total}" «{handled} من {total}». Its accessible name is "{handled} of {total} handled today" «أُنجز اليوم {handled} من {total}».
- Neutral only. Overdue items are marked in the list beneath, where their word can be read.
- With no item all day, no ring is drawn, and the sentence says so.
- It belongs to the person alone (section 14.5).
- On Today, where it is the screen's main visual, it is drawn at 136 on every screen size, with the sentence under it on a phone and beside it on wider screens. A ring beside a sentence elsewhere is drawn at 64 on a phone, 80 on a tablet and 96 on a desktop.
- It opens the full list of what it counts, one tap deeper, each row opening what it is about.

**Timeline** (Plan: when does everything happen?)
- Milestones and phases on one time axis, with today marked. Phases are bars in `ink-muted` with the done part in ink, the two parts 2 apart so they are told apart without colour; a phase bar is at least 16 long, so a short phase never reads as a milestone. Milestones are diamonds in ink, named and dated beside them; month gridlines in `line`.
- **The contract date** is a 1.5 `ink-muted` line from the top row to the axis, behind the bars, labelled with its date and clause ("Contract date · 31 Aug 2027 · Clause 4.4" on the demo).
- **Deadline ticks.** Each milestone with a deadline of its own has a thin `ink-muted` line from its diamond to a tick at that deadline, so a milestone planned after its deadline shows the gap without words. The key date has no tick when the contract line is its deadline.
- **The key date is named at every size**, with the next three milestones; the rest are dated.
- **The word for a milestone.** In Arabic a milestone is «مَعلَم», plural «معالم», in every label, title and accessible name, and the words that agree with it are masculine. «المراحل» is kept for the lifecycle's stages (`docs/spaces-and-registers.md` section 6.9).
- Late bars get a red end or a hatched part past today, behind bars an amber end, and only late milestones are red diamonds (UX-21); one the plan finishes after its deadline is amber, "At risk". Each carries its word ("Late", "Behind").
- **Labels.** Milestone labels take up to four rows, so none overlaps another. A milestone's full name always shows: a name too long for one line of about 120 wraps onto a second line, about half as wide, and is never cut short, with its date under it; a row of labels is as tall as its tallest label. A label that crosses the today line or the contract line has the card's colour behind it, and "Today" sits at the top of its line. On a phone a milestone's name takes up to two lines in its row.
- **Title and note.** On the Schedule, the page's sentence is the title. Plan's home draws the contract's line instead (`apps/app/src/drawings/slip`): its dates, and the two lines that leave it. The timeline draws the Schedule's planned bars, and its milestones stand on the dates of `milestoneDates`: the day a done one was done, and an open one's date if the rest goes to plan.
- Phone: vertical, time running down, a spine on the start side and each phase or milestone as a 44-high row with its dates, a milestone's row reading "Planned 25 Apr · due 30 Apr"; a contract-date row follows the key date; today is a horizontal line, and the timeline opens scrolled to it. Tablet: horizontal across the whole project, one row per phase (44 high on touch, 36 with a pointer) plus 40 for the axis, naming the key date and the next three milestones and dating the rest. Desktop: horizontal, rows of 36 with a pointer, naming the key date and every other milestone that fits without overlap.

**Who does what** (Plan: who answers for each deliverable?)
- The deliverables as a list, those to settle first, each with the face and the name of whoever answers for it. Nobody is an outlined circle and *Choose*, never red: nothing is late. A row opens to who does the work, who is asked and who is told.
- The matrix is its full table: deliverables as rows, people as columns under their party's name, and A, R, C or I in a cell, heard with its word. The names stay in place while the people are pulled past, on a phone too, and what the letters mean stands under it.

**Risk map** (Plan: which risks matter most?)
- Likelihood by impact. Likelihood rises upward; impact grows in the reading direction, so the corner where both are highest is at the top, on the end side, found by its position and the axes' words. Each cell shows its number of risks in ink on the neutral `fill` cell. No cell is outlined for its place alone: an edge on a cell always means it needs attention, and says so in words (below).
- A cell that holds a risk with no owner or no response (the gap checks `risk_without_owner` and `risk_without_response`, `docs/spaces-and-registers.md` section 7) gets the amber inner edge and the word "Incomplete" «غير مكتمل» under its count. A cell that holds a risk past its review date (`risk_review_due`) gets the red inner edge and "Overdue" «فات موعده». Red wins in a cell that holds both. In a cell narrower than 64 the word moves to the list below, where that cell's risks come first.
- Phone: 3 by 3, cells up to 88. The five steps of each scale fold into low (the first two), medium (the third) and high (the last two), and the bands are named. Tablet: 5 by 5, cells up to 64, the card spanning both bento columns (section 14.3). Desktop: 5 by 5, cells up to 72, with the top three risks numbered in their cells and named beside the map, or under it when less than 160 of the frame would be left for their names. A numbered risk is an ink dot with its number in the card's colour; so that a count is never read as one of them, the counts on this drawing step back to `caption` at 500 in `ink-muted`, in each cell's top corner on the start side: a cell's number of risks, or, in a cell that holds a numbered risk, "+{n}" for its other risks, shown only when it has any.

**Stakeholder map** (Plan: who must I manage closely?)
- Influence by interest, drawn as four quarters, because each quarter asks for one way of working with the people in it. Influence rises upward and interest grows in the reading direction, so Manage closely is the top quarter on the end side. The dividing lines are `ink-muted` at 1.5, and each quarter carries its name, under the rules of `docs/spaces-and-registers.md` section 6.3:
  - Manage closely «إدارتهم عن كثب»: high influence and high interest;
  - Keep satisfied «الحفاظ على رضاهم»: high influence, interest not high;
  - Keep informed «إبقاؤهم على اطّلاع»: influence not high, high interest;
  - Watch «متابعتهم»: the rest.
- The register records three levels (low, medium, high). Inside a quarter, a person rated medium sits nearer the dividing line than one rated low, so the map still shows the medium ratings.
- People are dots with their initials on the neutral fill and their names beside them. Dots that would overlap stack as "+{n}".
- For the project manager and co-manager only (section 14.5), a person whose engagement now is below the engagement wanted gets an amber edge and the words "Less engaged than needed" «أقل انخراطًا مما يلزم», as the stakeholder register says it.
- Phone: the four quarters, two by two, each with its count, and the names in Manage closely; a quarter opens its list. Tablet: a square up to 400 with every person placed. Desktop: a square up to 480 with the list beside it.

**Chains** (Plan: what depends on what? Run: who is waiting on whom?)
- Items as 10-radius boxes with name, owner and date, joined by connectors in the reading direction. The longest chain to the finish is ink at 1.5; the rest is `ink-muted` at 1. Chains that meet are drawn once, with their starting points on top (UX review item UX-56).
- A link that makes a date late is red. The word "Late" stands on an item past its own date, never on one only expected to finish after it. The reader's own item that earlier work holds up says "Waiting" «ينتظر» instead, as on every list.
- Phone: vertical, items full width, connectors on the start side. Tablet: across, 160-wide items, wrapping to a new row with the connector turning down. Desktop: across the page, 180-wide items.

**Work bar** (Run: how is the work going?)
- One stacked bar of the commitments planned to have started by now: done in ink, on track in `ink-muted`, then red for the late (past their due date) and amber for those at risk (section 14.2), in that order from the start side. Each part is labelled directly with its word and count; the last two share one label, "{late} late, {atRisk} at risk" «فات موعد {late}، في خطر {atRisk}», the word before the number in Arabic, so no plural form is needed. A part too narrow for its label has it beside the bar, in the same order. "{later} start later" sits beside the bar as text, not as a part of it.
- Only the late and at-risk parts are coloured. For the sponsor, only the dated reasons count: overdue in red; landing late, held up and behind in amber.
- **Title.** How many of the commitments planned to have started by now are late and how many at risk. On Run's home it goes on to the people waiting on the reader. With none in trouble it says how many are on track; with all done, "All 5 commitments are done.", or, when some start later, "The 5 that have started are done." One at risk that the plan starts later is said on its own, "1 more, not due to start yet, is at risk.", since it is not among those planned to have started. The cases and their Arabic are in `docs/spaces-and-registers.md` section 3.2.
- On the demo: "Of the 12 commitments planned to have started by now, 5 are late and 3 at risk." «من بين 12 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، و3 في خطر.», with 4 done, none on track, "5 late, 3 at risk" and 16 starting later. Its accessible summary: "Done 4, on track 0, late 5, at risk 3. 16 start later." «أُنجز 4، وفي موعدها 0، وفات موعد 5، وفي خطر 3. و16 تبدأ لاحقًا.»
- Phone: 12 thick, full width, labels beneath. Tablet and desktop: 16 thick, labels above their parts.

**Workload bars** (Run: who has too much?)
- One bar per person for the chosen week: assigned days in ink against a capacity mark in `ink-muted` at 1.5, labelled in one wording on every page, "5 of 5 working days", and "10 days of work in a 5-day week" when there is more work than days. The days a person can work are never called free. A week that is exactly full is neutral with the word "Full"; only the part over capacity is red, with the word "Over capacity" (UX-63). Under a person's ring the word names its week: "Full this week". Team shows this week and the next, as Health counts them: "Full this week, over next week". It shows planned capacity, never a score of a person.
- Above the bars, "Who needs you" «من يحتاج إليك» names the people waiting on your late or at-risk commitments, as Run's home counts them, each opening the commitment they wait on.
- Phone: a row of week buttons above the list of people, most overloaded first (UX-52), 8-thick bars. Tablet: the same list, 12-thick bars. Desktop: bars beside each name for the chosen week; the person-by-week grid stays one tap away in Tasks.

**Confidence trend** (Run: is confidence rising or falling?)
- **Per commitment:** a step line across the four confidence levels (sure, likely, at risk, will miss), one step per check-in, ending in a dot and the latest level in words ("At risk since {date}"). The last step is amber at "at risk" and red at "will miss"; the rest is ink. Beside the commitment's name: 64 by 20 on a phone, 80 by 24 on a tablet, 96 by 24 on desktop. With no check-in the slot says "No check-in yet" «لا تحديث بعد», and with one "One check-in so far" «تحديث واحد حتى الآن»; no line is drawn for either. The commitment's own sheet says it in full: "Not enough check-ins yet to show a trend: {c} check-ins over {w} weeks."
- **For the project** (step 3c, for the project manager and co-manager only, on Run → Commitments; decision E39 in `docs/prd.md`; `docs/reports-and-sponsor.md` section 5.5): a line of how many commitments' latest check-in is at risk or will miss, one point a week, on a count axis that starts at 0 with gridlines at whole numbers, today marked at its end. Counts only, never by person. The line is ink and the title says which way it moves and that the count is what owners say. With check-ins in fewer than three weeks no line is drawn, and the card says "Not enough check-ins yet to show a trend: {c} check-ins over {w} weeks." (on the demo, 5 check-ins over 2 weeks). Full width of its card: 96 high on a phone, 120 on a tablet, 140 on desktop.

**Finish forecast** (Report: will we finish on time?)
- One time axis, with today marked: the contract date as a 1.5 line in `ink-muted`, labelled with its date and clause ("31 August 2027, Clause 4.4" in the demo); the forecast as a band from its earliest to its latest date, with 1 px `ink-muted` edges; the likely date as an ink dot, labelled. The method sits beneath in plain words.
- The part of the band past the contract date is amber; when the likely date itself is past it, the dot and the band beyond the line are red, with "Likely to miss the contract date".
- **Title.** Wherever the forecast is drawn as a card, its title states the answer: the likely finish, and whether it falls before, on or after the contract date, in the words of `docs/reports-and-sponsor.md` section 6.2. The band sits beneath the title, and the forecast's sentence, from the same section, beneath the band.
- Phone: full width by 96, labels above and below the axis. Tablet: by 120. Desktop: by 140.

**Budget against work done** (Report: is spending matching progress?)
- Two measures on one money scale up to the total budget: spent to date in ink and the value of the work done in `ink-muted`, each labelled with its amount, and the forecast to completion as a dashed continuation of spending. Amounts are formatted as everywhere else in the product and never shortened, so they match their source; on the demo, SAR 406,500.00 spent and SAR 374,400.00 of work done, of a budget of SAR 3,600,000.00 (`docs/spaces-and-registers.md` section 18.1).
- The gap where spending runs ahead of the work done is neutral and said in words. It turns amber only when the written status rule (E9, step 3c) counts the budget among its reasons, with the rule's words, so this document sets no threshold of its own. The part of the forecast past the budget is red, with "Over budget by {amount}".
- Phone: two 12-thick bars, labels beneath. Tablet: two 16-thick bars, labels at their ends: spending's amount over the end of its ink bar, the budget's at its line, the forecast's at the end of its dashed continuation with "Over budget by {amount}" in red under it, and the work done's at the end of its bar. Desktop: two lines over time, today marked, with the budget as a reference line and the forecast dashed; until the history holds two days, the tablet's bars.

**Lifecycle track** (Report → Stages: where are we on the path?)
- It lives on Report → Stages, with readiness and, from step 3c, closure work. In step 3b Stages is Report's home, so the track is that home's visual. From step 3c Report's home names the current stage in its eyebrow and links to Stages, and the track is drawn on Stages only.
- The four stages in the reading direction: Starting up «الانطلاق», Planning «التخطيط», Delivering «التسليم» and Closing «الإغلاق». Keeping on course «الحفاظ على المسار» runs as a band beneath Planning and Delivering, because monitoring runs alongside them rather than after (`docs/pmi-alignment.md` section 2.2). Done stages and the current one are ink, and the current stage's name is bold with its halo (section 7); remaining stages are `fill`. It is a path, 8 thick (section 14.2).
- Each stage's name opens the page of its checks; the current one's are on the page already. A stone for each check stands under its stage, solid when it is ready.
- Neutral only. Readiness gaps are listed on Stages in words.
- Its title is the answer: "Stage {i} of 4, with {next} next." «المرحلة {i} من 4، وتليها مرحلة {next}.», under the Report sentence that gives the stage and its readiness (`docs/spaces-and-registers.md` section 12). In Closing, from step 3c, the title counts closure work instead (`docs/reports-and-sponsor.md` section 8). With the text covered, the ink run up to the bold current stage shows where the project is. Its text equivalent lists each stage with its state and readiness count, and it follows every other rule of section 14.5.
- Phone: vertical, each stage with its readiness count beside it, for the roles that see readiness. Tablet and desktop: across, names beneath. Client and vendor representatives see the track alone (section 14.5). The small form on cards is the stage ring (section 9).
- **The Arabic name of Delivering, decided.** Engineering decided this under the owner's delegation of 6 December 2026, as it decided E11. The stage was «التنفيذ», the word E11 chose for the Run space and the one in the task state «قيد التنفيذ». One word for a space and a stage would make Run read as a stage, which the additions rule out. «الإنجاز» was rejected: on its own it reads as completion or achievement, and it is the word of the percent-complete field «نسبة الإنجاز». «التسليم» is chosen. It says what "Delivering" says; this is the stage in which deliveries are made and accepted, which step 3a calls «تسليم»; and the Stages page already says «منذ بدء التسليم» for "from delivery on". Handover stays in Closing as «إتمام التسليم», which reads as the end of that delivery. It is decision E23 in `docs/prd.md` section 2.2. `packages/i18n` changes in the step 3b build, not before: the stage's name, and the Keeping on course band, which ends «والتسليم» (`docs/spaces-and-registers.md` section 1.5).

**Seven health rings** «حلقات صحة المشروع» (Report → Health «صحة المشروع»: is the project healthy?)
- For the project manager and co-manager: on Report → Health, and as the visual of their Report home. Never on the sponsor's home or What the sponsor sees, and in no report or export, because some checks count data only the managers read (decision E30 in `docs/prd.md`; `docs/reports-and-sponsor.md` sections 5 and 19).
- One segmented ring per performance domain, in a fixed order: governance, scope, schedule, finance, stakeholders, resources and risk (`docs/pmi-alignment.md` section 2.1). Each segment is one check that feeds the domain; the checks are those of `docs/reports-and-sponsor.md` section 5.2. Under each ring: the domain's name and its state in words ("All fine", "2 need attention", "Too little data"), with what has no data on a line of its own ("2 without data"). Each ring's words wrap inside a column of their own, with 12 between neighbours; a count is never parted from its word, a name is never broken inside a word, and each row of rings is as tall as its own tallest words.
- A check that is fine is ink; one at risk is amber; one late or over is red. A check without data is drawn as a dashed 1 px `ink-muted` outline (5.99:1 on the light card), so partial data still draws: a ring shows the checks that have data, and only a domain where no check has data reads "Too little data".
- Phone: rings up to 64, as many to a row as fit (four at 390, three at 320). Tablet: rings up to 72 in one row. Desktop: rings up to 96 in one row.

**Reports timeline** (Report: what do I tell people?)
- The timeline above, for reports: sent reports behind today as ink dots, those prepared and waiting for approval as ink rings, scheduled ones as `ink-muted` rings, each named with its report and its audience ("Client progress report · Qamar Health Cluster · 10 Mar"). A report that is due and unsent is red, with "Late". Reports of one kind on the same day share one mark, named "{n} reports", which opens their list, so no two marks carry the same words.
- Its three drawings are the timeline's.

**Sponsor home** (the sponsor: all of the above, at a glance; step 3c)
- The sponsor's own home, `/sponsor`, which takes the place of their Today (section 8.1). The managers open it as Report → What the sponsor sees «ما يراه الراعي». It shows the six blocks of additions section 5, in that order:
  1. **Status.** The status word and its stone, then the status sentence of the written rule (E9), with the likely finish date. Beside the status, in `caption`: "Since {date}" «منذ {date}», "Updated {date}, {time}" «حُدِّث في {date}، {time}» and "Why" «لماذا», as `docs/reports-and-sponsor.md` section 9.6 sets them ("Since 8 March 2027" and "Updated 10 March 2027, 09:00" on the demo, the latter the time of the first status snapshot). "Why" lists the reasons that count, in the reader's words of `docs/reports-and-sponsor.md` section 9.2. The project manager's note sits beside it on tablet and desktop and beneath it on a phone, under the project manager's name and the note's time (E20). Under them, "How this status is set" opens the rule in plain words, the same words the project manager sees.
  2. **Milestones done and next** «ما أُنجز من المعالم وما يليها»: the timeline with milestones only. "Late" «فات موعده» marks a milestone past its date, and "Expected after its due date" «متوقَّع بعد موعده» one the Schedule expects to miss, both masculine to agree with «مَعلَم» (`docs/reports-and-sponsor.md` section 11.1). Its title names the open milestone that matters most and when it is expected, in the words of `docs/reports-and-sponsor.md` section 11.1. On a phone this is the one main visual above the fold.
  3. **Budget spent against work done:** the bars above.
  4. **The top three risks:** three plain sentences beside the risk map, each risk numbered in its cell.
  5. **What {name} needs from you** «ما يحتاجه منك مدير المشروع، {name}», with the project manager's name after the role, so the Arabic agrees with «مدير المشروع» whoever holds it: decisions, approvals and escalations addressed to the sponsor, each a row with its button: Approve for an approval, and Decide for a decision or an escalation, as `docs/architecture.md` lets the person addressed decide. Each row opens with a `caption` in `ink-muted` above its question, naming what is asked, "Decide" «قرار», "Approve" «موافقة» or "Escalated to you" «مُصعَّد إليك», then " · " and the date, "Needed by {date}" «مطلوب بحلول {date}». Once that date has passed, the date reads "Was needed by {date}" «كان مطلوبًا بحلول {date}» in the red text of section 3.3, and what is asked stays `ink-muted`, because a date passed with the question still open is late (section 14.2) and amber is never text (section 3.3). The captions and both dates are worded as in `docs/reports-and-sponsor.md` section 11.1; on the demo the two rows read "Approve · Needed by Monday 15 March 2027" and "Escalated to you · Needed by Wednesday 24 March 2027". The first row's button is the screen's one primary action, an ink pill; the rest are secondary. While something waits, a line under the status, "{name} needs {n} things from you" «ما ينتظره منك مدير المشروع، {name}: {n أمر}», jumps here, so the next step shows within two seconds on a phone.
  6. **Since you last looked:** what changed since the sponsor's last visit, in words, with the marks above moving from where they were then (section 14.5).
- The sponsor approves, decides and comments here; nothing on the page edits the project. It draws only what the sponsor may read (section 14.5), and no health rings.
- **Each block with nothing to show** keeps its heading and says so in words, with its visual not drawn, in the words of `docs/reports-and-sponsor.md` section 11.1. With no note written, the note is absent, and no empty box is drawn in its place.
- **Several projects.** A sponsor with more than one project first sees a short list, worst first: off track, then at risk, then on track (the statuses of `status_snapshot`, `docs/architecture.md`), then the nearest contract finish date, then the name. Each row is led by the project's name, with its status as a stone with its word and the likely finish. A row opens that project's home. Since 24 December 2026 this is Today over all their projects (`docs/one-today.md`): what waits for the sponsor on any of them stands first, and the projects under it.
- Phone: one column in the order above. Tablet: the status and note across the top, then two columns. Desktop: the status and note across the top, the milestone track at full width, budget and risks side by side, then what the project manager needs and what changed.

**Benefit progress** «تقدّم المنافع» (Plan → Scope and quality → Benefits: is the project delivering what it was for? Phase 5b, `docs/closure-and-portfolio.md` section 5.6)
- One row per benefit: its number and title with its state as a tag, a track from its starting value, on the start side, to its target, on the end side, whichever way is better, the run to the latest value inked and the latest value an ink dot labelled "{value} · {period}"; at or past its target, the dot at the track's end and "Reached its target"; once a person says so, "Met" or "Not met". The row's state in words beneath. With no starting value, no target or no value yet, no track: the state in words alone.
- Neutral throughout. A benefit that missed its target date has the track's end red, with "Missed its target date" beside the target's label.
- Phone: the track 8 thick, the value under the dot. Tablet and desktop: 12 thick, with "Before · {value}" and "Target · {value}" at the track's ends.
- Its title answers for the benefit most worth a look: the one that missed its date, else the one with a value due longest, else how many reached their target. Each row opens the benefit. Up to six benefits have a tile each, with its figures in words; more are drawn on one scale, and "Show as a list" lists the same rows in words. Marks are drawn in place, so reduced motion draws the same.

**A benefit's values over time** «قيم المنفعة عبر الزمن» (a benefit: is it landing? Phase 5b)
- One time axis from the first day of the starting value's period to the later of the target date and today; the starting value an ink ring labelled "Before · {value}"; when measuring started, a 1 `ink-muted` line labelled "Measured from {date}"; each value an 8 ink dot, joined by a 2 ink line from three values only, the latest labelled "{value} · {period}"; the target a 1.5 `ink-muted` reference line labelled "Target {target} by {date}", ending at its date; today in the link colour. Upward stays upward; "Lower is better" is written under the answer when it is. Nothing is drawn between or beyond the values a person recorded.
- Full width by 120 on a phone, 140 on a tablet, 160 on a desktop. Each value is a mark that names its value and period; "Show as a list" lists them. With fewer than three values the dots alone; before measuring starts it is not drawn, and the words say when it starts.
- A month's or a quarter's value sits in the middle of its period, over its month's name. The latest value's label, then the starting value's, then the target's each take the first place where they cover no mark and no other label: the latest beside its dot, then over or under it; the starting value's under its ring, then over or beside it; the target's at the line's end, then at its start, over the line, then under it, and "Target {target}" without its date where the whole label has no room.

**Two-week strip** (Run → Meetings: when am I meeting, and how full are the next two weeks? Step 3d)
- Day columns from today, with the hours of the organisation's working day as rows, widened to fit any meeting outside them. Each meeting is a block at its time and length, with its time and purpose in `caption` at 500, cut with an ellipsis. A block is at least 44 high on touch and 36 with a pointer, however short the meeting.
- Blocks are `ink` for meetings the reader attends and `ink-muted` for the others a manager sees. Non-working days are `fill` columns. Today is the 1.5 `link` line at the current time, labelled "Today". Proposals being arranged have no time yet, so they are counted in the sentence and listed, not drawn. No semantic colour.
- Phone: no grid; a list by day, each meeting a 44-high row with its time and purpose. Tablet: seven columns, with a segmented control to switch between the two weeks, each labelled by its dates. Desktop: fourteen columns.
- The details and states are `docs/meetings-and-minutes.md` section 3.1.

**Answer grid** (a meeting proposal: who can make which time? Step 3d)
- Invitees as rows, required people first, then optional ones marked "(optional)"; the round's offered times as columns, numbered as offered. Each cell holds a word in `caption` at 500 on `fill`: "Suits" «يناسب», "Doesn't suit" «لا يناسب» or "No answer" «لم يُجب بعد». A column that suits everyone required gets a 1.5 `ink` outline, so it is found by shape as well as by word. No semantic colour.
- Cells are 44 on touch and 36 with a pointer. Phone: one card per offered time, listing who it suits, who it does not suit and who has not answered. Tablet and desktop: the grid.

**Meeting strip** (minutes review: what was agreed, and when in the meeting? Step 3e)
- The meeting's length as one axis, from 00:00 to its end. Each drafted item is a mark at its first cited moment, by the shapes of section 14.2: a decision a diamond, a commitment a dot, an open question a ring, a risk a square. Ticked items are `ink`, unticked ones `ink-muted`, and the selected item has the 2 `link` outline. The axis is time inside the meeting, not the calendar, so it has no today mark.
- Phone: vertical, time running down, each mark beside its item's first words. Tablet and desktop: horizontal.
- Its text equivalent is the item list, each with "From {mm:ss}". Minutes drafted from notes have no strip, because note lines carry no time.

**Register visuals.** The registers' visuals (`docs/spaces-and-registers.md` section 12) reuse the types above:

| Visual | Drawn as | Colour | Drawings |
|---|---|---|---|
| Lanes: Contract → What we committed to, and the exported communication plan | The timeline with one lane per party or audience; each commitment, obligation or message a dot on its date, named beside it as far as the next dot of its lane, milestones as diamonds, today marked; items with no date listed beside the lanes | Neutral; a commitment past its date is red, with "Late" | Phone: one vertical timeline, each mark named with its party or audience. Tablet and desktop: one lane per party or audience, 44 or 36 high by input |
| Instalment bar: Contract → Payments | One bar of the fee, split into its instalments with 2 px gaps, each labelled with its trigger, amount and state | Neutral: instalments already requested in ink, the rest in `ink-muted`, states in words | Phone: 12 thick, instalments listed beneath. Tablet and desktop: 16 thick, labels at their parts |
| Step track: Scope and quality → Deliverables | The lifecycle track's path, with four steps per deliverable (criteria set, checks done, delivered, accepted): done steps as ink dots joined in ink, the rest `fill` with a 1 px `ink-muted` edge | Neutral; gap checks are listed in words | At every size the four steps' names head their columns once, each centred on its own step, so the dots are never unnamed. Phone: one row per deliverable, its track beneath its name. Tablet and desktop: deliverables as rows, their names beside the tracks with at least 12 to the first step, wrapping onto a second line rather than cut, and the four steps as columns |
| Bars in parts: Scope and quality → Changes, the RAID log and its filters, Documents' facts | One stacked bar per subject, parts with 2 px gaps and direct labels, like the work bar; Changes adds requests still being assessed as dots on their assessment dates | Changes and facts are neutral. On Changes each status takes the role of what it did to the contract, with its word on its part: a signed change in `ink`; a request settled with the contract as it stands (in scope, a change declined or withdrawn) in `ink-muted`; one not settled yet (being assessed, waiting for the client, a change drafted or sent) in `fill`. So in scope and a signed change never share a fill. On the RAID log, the part that needs attention is red where the reason is a passed date and amber otherwise, as stuck is | As the work bar |
| Budget lines: Budget | One bar per line on one money scale: spent in ink, the line's budget as a 1.5 `ink-muted` mark, as capacity is on workload bars, and the work done as a 2 px `ink-muted` tick across the bar; labelled "{spent} of {budget}" | Only the part over the line's budget is red, with "Over" (`line_over_budget`) | Phone: 8 thick. Tablet and desktop: 12 thick |
| Date lines: the assumption filter's verify-by dates, the decision log, Run → Decisions, the change log's requests being assessed | The timeline with a dot on each date: verified or decided filled in ink, open as an ink ring, today marked. Each dot is named beside it, on its end side, with its number or a short name and its date ("A1 · 10 Jan", "CR1 · 24 Mar"), as far as the next dot; items with no date are listed beside the line | A date passed with the item still open is red, with "Late" beside it ("A1 · 10 Jan · Late") | As the timeline |
| Lessons strip: Decisions → Lessons | The lifecycle track with each lesson as a dot at its date | Neutral | As the lifecycle track |
| Plan tiles: Charter and plans | Seven small tiles, each with the plan's name, its state as a word and a Phosphor icon (CheckCircle approved, CircleDashed draft, ArrowsClockwise changed since approval) | Neutral | Phone: a list of seven rows. Tablet: two rows. Desktop: one row |
| Benefit links: Scope and quality → Benefits | Benefits and deliverables in two columns, joined by the chains' connectors | Neutral | Phone: each benefit with its deliverables named beneath. Tablet and desktop: two columns |

**Projects, the portfolio** «المشاريع» (Organisation → Projects: which projects need attention, and when does each finish? `docs/closure-and-portfolio.md` sections 6.2 and 6.3)
- **A page of tiles** in the one order: the projects that need attention (off track, at risk, late work, a contract date they will pass, no project manager), the worst as the dark tile with its days late and the one orange action; then "When each project finishes"; then what stands open.
- **When each project finishes** is the sponsor's calendar of projects: a row a project, its work so far as an ink bar to today, a diamond at its contract date, and where it is heading at the pace so far, dashed in red past that date; one that went live is drawn to that day. Its words say the same: "8 December, 99 days late at the pace so far". On a phone the words stand under each bar. "Show as a list" gives the rows in words.
- **Late work, decisions and risks** are a count each with the projects they are in. Late work says how much of it only waits for earlier work, and draws its commitments as stones: late in red, at risk in amber, done in ink. Counted from dates alone, never from a check-in, and they open no commitment, because the leaders read none of a project they hold no role on. The arrow opens the same counts project by project, as a table.
- **One project** has the same order: how late and whom to ask; where it is heading, its management stage and what of the money leaders read (spent, the worth of the work done, the forecast, which says that it stands without the budget: E126); then registers, decisions, benefits and closure, as counts.

### 14.5 Rules for every visual

- **The title is the answer**, in words ("Of the 12 commitments planned to have started by now, 5 are late and 3 at risk."), never a label ("Work chart"). On a space's home it says something the sentence above it does not (section 14.1).
- **Every part opens what is behind it.** A segment opens its commitments, a cell its risks, a dot its person. On touch the hit area is at least 44 by 44, larger than the mark where needed; with a pointer, hovering shows the value. From the keyboard a visual is one stop: arrow keys move between its marks in reading order, Enter opens one, and the focus ring is drawn around the mark.
- **Colour is never the only signal.** Every coloured mark also has a word, a shape or a position: "Late" beside a red end, an outline on the accountable cell, "Overdue" in a risk cell, the axes' words that place the risk map's highest corner.
- **No pie charts, 3D charts, needle gauges or decoration.** Rings show one measure filling towards a whole, or one segment per step; never shares of a whole in different colours. Bars, lines, rings, grids and timelines only.
- **At most one main visual above the fold on a phone.**
- **Redraw, never shrink** (section 14.3).
- **Label directly.** Values and names sit on or beside their marks, with no legend. Where a label cannot fit, the mark carries a number and the label goes in the list below.
- **Changes move from what the reader last saw.** From step 3c the product knows when the person last looked at a space (`last_seen`) and, through the status snapshots and the check-in history, what the figures were then. On opening, each mark that changed moves from the value the person last saw to the current one (`standard`), and the change is said in words under the title ("{n} more stuck since you last looked, on {date}"). On a first visit, before step 3c, or where no earlier value is known, marks are drawn in place with no movement, because growing from nothing would show a change that did not happen. When a value changes while the page is open, its mark moves to the new value. Under reduced motion, marks appear in place with the 150 ms cross-fade of section 7, and the words still say what changed.
- **A text equivalent.** Each visual's accessible name is its title and a one-sentence summary ("Done 4, on track 0, late 5, at risk 3. 16 start later."), and its figures are a list that screen readers reach and anyone can open with "Show as a list".
- **Right to left.** Time, progress and order run in the reading direction, so timelines and progress run right to left in Arabic. Rings start at the top and run clockwise in English and anticlockwise in Arabic, as the stage ring already does. Upward stays upward. Dates and amounts inside labels stay left to right (section 11).
- **Numerals follow the person's setting**: Western digits by default, Eastern Arabic as a per-person setting (section 4.2).
- **Designed states.** Loading is a skeleton shaped like the visual, still under reduced motion. Empty says what will appear and how. With too little data the visual is not drawn: the sentence says what is missing ("Too early to forecast: {reason}"), and nothing misleading is drawn. A visual made of several measures, such as the health rings, still draws the measures that have data and marks the others (section 14.4). Errors and offline follow section 9.
- **Only what the reader may read.** A visual draws only confirmed entries that the reader may read, under the same access rules as its list and its "Show as a list" (`docs/spaces-and-registers.md` section 16). Drafts are never drawn, in the app or in an export. A visual in an export for a party outside the organisation draws only entries marked safe to share outside. These hold even where the rest of the page is shown:
  - The Today ring is the person's own: never in a report, an export, readiness, health, the portfolio or the sponsor's home.
  - Workload bars are never exported and never on the sponsor's home, and a team member sees only their own row.
  - Stakeholder engagement and attitude, and the "Less engaged than needed" mark, are drawn for the project manager and co-manager only, and the stakeholder map has no export for another party.
  - Readiness is hidden from client and vendor representatives: they see the lifecycle track and the stage ring alone, with no readiness beside the stages (UX-02).
  - The sponsor's home, and What the sponsor sees, draw no one's confidence, no people prompt, nothing of the private review and no health rings (`docs/prd.md` section 3.2). From step 3b, wherever the sponsor reads commitments, a commitment at risk shows them its dated reasons only: overdue, lands late and behind.
  - The health rings are drawn for the project manager and co-manager only, and appear in no report or export (decision E30; `docs/reports-and-sponsor.md` section 19).
- **The same drawing everywhere.** A visual in a report, an export or a slide looks the same as in the app (section 14.6), within the rule above.

### 14.6 One chart set, drawn by our own code

The additions ask for each platform's native charting where it meets this standard. Engineering decided instead, under the owner's delegation of 6 December 2026, on one shared chart set drawn by our own code: `react-native-svg` in the app, and the same drawing code rendered to SVG for PDF, Word and PowerPoint exports (decision E12 in `docs/prd.md`). The reasons:
- The additions' own rule says a chart in a report must look the same as in the app. One drawing, rendered in both places, is the only way to keep that rule across the app, PDF, Word and PowerPoint.
- Our code controls right to left: the direction of time and progress, where labels sit, and how rings run in Arabic.
- Desktop web, the daily reference (decision E2), has no native charting.

**The package.** `packages/charts` (`docs/architecture.md`) draws each visual as SVG from plain data and the tokens, given its width, language and appearance. The app renders that SVG with `react-native-svg`; the server renders the same SVG for exports.

**How each export carries it.**
- **PDF.** The SVG is placed in the page that Chromium prints (`docs/plan-set.md` section 8), with its labels as text in the bundled fonts, which the PDF embeds.
- **Word and PowerPoint.** Each visual without Arabic in it is embedded as SVG with a PNG fallback, because the `docx` library, which writes Word files that have no organisation template, refuses an SVG image without one: its SVG image type requires a `fallback` (`apps/server/node_modules/docx/dist/index.d.ts`, `docx` 9.16.2). Our own code, which fills organisation templates and every PowerPoint file (`docs/architecture.md` section 2), embeds the same pair, so every Word and PowerPoint file carries each visual the same way. The PNG is rendered from the same SVG by the Chromium already used for PDFs, at twice the size at which it is placed.
- **A visual with Arabic in it** goes into Word and PowerPoint as its PNG alone, at three times the size at which it is placed (288 dots to the inch, and a pixel for a pixel on a slide shown in 4K). The program that opens the file sets the SVG's letters itself, from the fonts it has, and not every one joins Arabic letters and runs them from the right: LibreOffice sets them backwards. The PNG is drawn with the bundled faces (Inter and IBM Plex Sans Arabic, the files the app ships).
- **Alternative text.** Every embedded visual carries its text equivalent (section 14.5) as its alternative text, because a picture's labels cannot be read aloud or searched.

## 15. Pages of tiles

The settled look of a **brief page**, one that says how things stand and what to do next: Today, a space's home, Health, a person's own page. It replaces the bands and the lit canvas there. **Every other page wears the same dress:** the same ground, the same edges and the same head, so going from one page to another moves nothing. How much of it is tiles depends on what the page is for (section 15.7). A **workbench** (the Schedule, a table, the Board) and **paper** (a contract, a document) keep their calmer layout, because people work and read there. The parts are in `apps/app/src/kit/tiles`, their colours, sizes and letters in `packages/tokens/src/tiles.ts`, their geometry in `packages/charts/src/draw/tile`. The page they add up to, with the sample project's own figures, is the story `look-today/page` in `apps/e2e/sheet`; each part by itself, with little, with much and with nothing in it, is in `look-parts/`.

### 15.1 Easy to follow comes first

These bind every page, in both appearances, before anything about its looks:

1. **One order:** what needs the person, then how things stand, then what can wait. A plain heading starts each group.
2. **One thing a tile.** One name, one number or one sentence, one drawing. If a tile needs a second explanation, that belongs on its own page behind the round arrow.
3. **At most nine tiles on a page,** fewer when fewer will do. Pace is on Health and the fee is on Contract, not on Today. On a manager's Today where more than four things wait, those that have no tile are one line each in a tenth: more to do never means more tiles.
4. **A drawing explains itself** in the words beside it or in a short key under it. If a person has to work it out, use a simpler drawing.
5. **Words:** 15 points for text, 17 for a tile's name, never under 13 (12 only for tab names, key hints and initials). No light weight under 40 points.
6. **One dark tile and one orange action a page.** On Today it holds the one thing in hand. On a phone its place has one height for all of them, so that the orange button lies under the thumb each time; on anything wider the tile is as high as what it says and what stands beside it, and never dark and empty in the middle. What is answered leaves it, and the next thing grows into it (`docs/one-today.md` section 5.3).
   - No tile is ever drawn empty, and what stays never fades: only what was answered goes. What stays travels to its new place with its words, and what is new comes in where it will stand.
   - Whatever moves is one box in every frame. It has one ground, up to all four of its edges at every size, and turns from light to dark, or back, once and as a whole in the first third of its way. Its words lie inside it: those that both looks have go with it, and those that have no room yet come when it has its size. No word is cut at an edge, stands on two grounds or is read through another.
   - It goes the shortest way. One that would have to cross another comes up in its own place instead, and what goes from over it uncovers it, so no place beside the dark tile is empty meanwhile.
   - What opens in a tile, such as the reason a choice asks for, takes its neighbours along: the tile beside it, the heading under it and every tile below go with its foot, by the same spring, and no ground lies empty between them. Each line, field and button in it comes whole, once there is room for all of it, and goes whole when it shuts.
   - All of it is over within 350 ms and can be interrupted. The next thing can be read at once and takes a press as soon as that can't be the second half of the last one. With less motion the page is at once what it is.
   - `apps/app/src/today/hand/passing.ts` draws it, and `sheet/hands.ts` in `apps/e2e` holds it. `sheet/boxes.ts` looks at every frame for a box, a button, a field or a word that isn't whole, and for what comes away from its neighbour.
7. **On the phone** the page's first action is whole and above the tab bar in Safari's own window (390 by 664, and 375 by 553), in both languages. `pnpm keys` in `apps/e2e` measures it on every page named in `TILE_PAGES` (`sheet/keys.ts`), and a finger's five points on the action must meet nothing else.

### 15.2 Light

The ground is #F1F1F4 with soft light in three corners of the window: blue at the head's start, lilac at its end, peach at the foot's start, mirrored in Arabic. It holds still while the page scrolls, and is gone when less transparency or more contrast is asked for. Tiles are white and hardly stand off it.

**A colour is a meaning, and its word always stands beside it.**

| Tone | Tile | Words of its own | Says |
|---|---|---|---|
| `client` | #E6DFFC, and in a stack #DCD3FB then #CFC3F8 | #4A2FB0 (7.0:1 on the tile, 5.5:1 on the nearest card) | The client's: their questions, their answers |
| `time` | #DCEBFD | #0B5CB8 (5.4:1) | A day that comes, and the wait until it |
| `risk` | #FFEBB3 | #7D5300 | At risk, or waiting for a decision |
| `agreed` | #CDF1DD | #0B6B43 (5.4:1) | Chosen, accepted or paid |
| `late` | #FFE1E7 | #B5143A (5.5:1) | Late, or over its budget |
| `plain` | #FFFFFF | ink | Nothing by its colour. Most tiles are plain |
| `lead` | #101014, lit from its corners in ember, plum and blue | white | The one thing that matters most. One a page |

The second line of a tile is #5D5D66 on every tone, 5.0:1 or more.

### 15.3 Dark

**Dark is calm.** The ground is #0F0F11, a tile #19191C, a card in it #232327 to #2E2E34, a control up to #3C3C44: neutral greys, each a step nearer the reader. There is no light behind the page or in the sidebar, no glow, no gradient and no coloured tile, whatever its tone. Colour stays in small things that carry a meaning: a word, a date, a stone, a pin, a face, each softer than in light. The orange action is the only strong colour, flat and exact. The lead tile is a grey a step lighter than the rest, so it is still what is seen first. Coloured light and coloured tiles were tried in dark and taken out: on black every one of them shouts, and none is then heard.

### 15.4 The grid

A page is as wide as its window allows, to 1120. A window wider than 1680 gives it more, point for point, to 1280: at 1360 what a row says at its two ends no longer read as one. It stands in the middle of its room there, and from 1840 on it starts where the pages start that fill their window, so that going from Plan to the Schedule moves nothing. A paper, a text and a tool that fills its window keep their own widths. A paper starts at the edge its page's name starts at, and stands in the middle of its row, with its outline and its notes, once 200 or more would be left empty beside them. Its tiles stand by the width they really get, not by the window's: twelve columns from 900, six from 560, a phone's two below. The reader's text size counts as width taken away, so at 200% a desktop's page stands as a tablet's does.

| Size | Of twelve | Of six | On a phone |
|---|---|---|---|
| `lead`, then `beside` | 7 and 5 | a row each | a row each |
| `half` | 6 | 3 | a row |
| `third` | 4, at least 246 high | 3, the last one across | a row |
| `small` | 3 | 3 | two to a row, one once letters are 1.3 times their size |
| `full` | 12 | 6 | a row |

They stand in the order they are read, and a row that isn't full is filled by the tiles in it, so there is never a hole. Tiles in a row share a height. A tile is 28 round, 24 inside (the lead one 28) and 14 from the next; on a phone 26, 20 and 10. A card inside one is 22 round.

### 15.5 Letters and numerals

| Style | Latin | Arabic | Use |
|---|---|---|---|
| `lead` | 28 / 33 (phone 24 / 28) | 28 / 39 (23 / 32) | The page's own line, and the sentence beside the lead figure |
| `title` | 21 / 27 (20 / 25) | 21 / 31 (20 / 29) | A group's heading, a question to answer |
| `name` | 17 / 22 | 17 / 26 | A tile's name |
| `body` | 15 / 21 | 15 / 24 | Text |
| `note` | 14 / 20 | 14 / 22 | Quieter text |
| `small` | 13 / 18 | 13 / 21 | The least |

**A figure is large and light:** Inter 300 at 104 points on the lead tile (88 on a phone, 72 in a window under 600 high), 60 for a tile's one number, 44 for a sum. In dark it is 400, because thin white strokes on black are hard to read, and under 40 points it is never lighter than 400. In a sum the last three digits are fainter, 3:1 or more, because the first ones are what is read; with more contrast asked for they are as dark as the second line. The digits always stand in a left-to-right box of their own: inside an Arabic line the browser drops their letter spacing. A figure grows to 1.3 times with the reader's text, and the words beside it grow all the way. It is never wider than its tile: a long sum on a narrow phone with large text is drawn as large as it fits.

### 15.6 The parts

| Part | What it is |
|---|---|
| `TilePage`, `PageHead`, `GroupHeading` | The page, the line at its head (on Today with the day and its month in a round, and the weekday in the line under the title on every size), and the heading that starts a group. The question field at the head opens Deputy; on a phone Deputy's own button is beside the tab bar, so the field isn't there |
| `Tile` | A name, one quieter line, a face where it is somebody's, and the round arrow that opens its page |
| `LeadLine`, `LateRows`, `LeadFoot` | The lead tile: a figure and the sentence it begins (under it where the figure is a sum, with its currency small at its start), one or two late things in plain rows, one line of faces or of words, which may be the way to all of them (`behind.open`: a caret stands at its end, and its words are heard after the line's own), the orange action and a quiet one. What the action did (`done`) has a line of its own over the buttons that are left, and so has whoever it doesn't reach (`apart`), so the buttons stay in their row |
| `CardStack` | Several of the same thing. The front card is answered in place; an answer brings the next one forward, with the keyboard on it and *Undo* beside what was recorded. A press on a card behind brings it to the front, and so does a thumb that takes the front card aside. The answer that was pressed is lit while it is on its way (`chosen`). Three show, however many there are |
| `CountStones` | A stone for each thing, by how it stands, with a key, or with the one sentence they add up to in its place (`tells`): fourteen to a row, twenty once there are more than 56. Past a hundred nobody counts, and they are one bar in parts |
| `TrackBars`, `SumBar` | Bars on a track, two beside each other in a tile of 720 or more, each opening its own sheet where it has one; one sum in its parts, with what is not used hatched |
| `Coming` | The page while what it shows is on its way, in the places its tiles will have, or what went wrong and the way to try again |
| `PinGrid` | Days pinned on a grid of months, the late stretch hatched. Time runs from right to left in Arabic |
| `MoveBars` | Tasks where they stood and where they go, the ones that hold the rest in ink. It is as wide as its tile and takes all the height that is left in it |
| `Sides` | What a tile says, and what there is to do about it under it. In a tile that has a row to itself the two stand side by side, so its end isn't empty and it is as low as its words |
| `DayCards` | What comes next, a card a day: three in a row, a column on a phone |
| `CountList` | When there is time: undated work as a short list of numbers, each with its way in |

Every drawing is one sentence to a screen reader, and that sentence says what the drawing says. Whatever is pressed is 44 or more, the round arrow too, whose round is 36. Each part says in words when it has nothing to show, and keeps its place.

**With more contrast asked for** every tile, card and quiet button has a line of 3:1 round it, fainter digits are not faint and the lights are gone. **With less transparency** the lights are gone and nothing else changes, since nothing on the page is glass.

### 15.7 Every other page

One place works out where a page starts and ends across its window (`kit/tiles/useEdges.ts`), one draws its ground (`kit/PageGround.tsx`) and one says how much room its head has (`useHeadRoom`). No page writes these itself, and no part of a page runs from one side of the window to the other.

| Page | On the ground | On tiles |
|---|---|---|
| `Brief` with `Band`: Contract, Documents, Knowledge, Scope, Reports, Team, Not heard yet, a review | Its large thing, in `lead`; under it one quiet line that begins with the page's name; the ways to look at the page; an action that has nothing else to stand with | `first`: whatever is drawn, listed or asked under the large thing, with its action. Then each `Band` is a tile |
| `Workbench`: Schedule, Tasks, the tables, Settings, the organisation's pages, the conversation | Its line: the name in `lead`, how many, the views and the tools | One solid tile with the whole tool on it. It scrolls inside where the tool is a surface, and grows with it where the page scrolls (`flow`) |
| `OpenList`: Risks and issues | The page's name (`head`), the filter and the list | The open entry |
| `Paper`: a report, a plan, the contract's words, a pack | Its line at the head, the outline and the notes beside the sheet | None. The sheet stays a white page with square corners and the letters of a document |
| `Alone`: a new project, an invitation; sign-in | Its own line | What is done, and beside it what the words make |

- **A fact is said once.** What the large thing says isn't said again in the line under it, nor at the head of the first tile.
- **While a page is on its way, or can't be had,** it already stands on its ground with its name in the head, and the tile holds the shape of what comes, or what went wrong and the way to try again (`waiting` on a `Brief`).
- **What is held at the head while a page scrolls** hides what passes under it. On a paper it is the page's own ground, drawn once more in its place (`GroundBehind`), so it has no edge. A veil that lets letters through is only for a phone's bars, whose words stand on glass.
- **What is held inside a tile** has the tile's own ground. A tile and a pane of glass give the parts in them their colours (`OnTile`, `OnGlass`), and a page reads its look outside the tile it opens, so what it painted in there itself had the page's colour: a black patch on a tile, in dark. It lays a `Ground` instead, or a part of its own that reads the look where it stands. `kit/ownGround.test.ts` finds the colours that are read outside, and `sheet/covered.ts` the patches on the pages as they are drawn.
- **On a phone** a tool, a list and what is done alone are a sheet from edge to edge under the head, so they keep the whole width. The first action stands no lower than it did before the page was dressed.
- **In dark** all of this is the same three greys as section 15.3: ground, tile and card.

### 15.8 Refused

- **Achievements, "involvement", hours worked, or any score of a person.** A page says what work needs, never how good somebody is. A person's face stands beside their work and nothing is counted under it.
- **Coloured tiles, light and glow in dark.** Section 15.3.
- **Glass on a page.** Glass is for what floats over one: bars, menus, panels and search.
- **A tile whose colour is only for looks,** or a colour without its word.
- **Rings, dials and gauges for one number.** The number says it, and a bar compares it better.
- **Stock photographs, and artwork copied from anywhere.**
- **A microphone in the question field** until the app hears speech.
- **A figure nobody recorded.** A tile with nothing to say says so in a sentence.
