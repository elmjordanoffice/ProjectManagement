# Almodeer: design system

This is how the app looks and moves now, and why. It was brought in line with the code on 31 December 2026, after every page had taken the new look. It applies the Almodeer brand (`brand/BRAND.md`, `brand/tokens.css`) to the product and does not change the brand. Where a brand colour fails contrast in a particular use, section 3.3 gives the nearest compliant shade for that use only.

Section 15 is the look of a page: its ground, its tiles, its letters. The sections before it say what holds everywhere: colour, type, space, glass, motion, the frame, the parts, access and the drawings. Where it and the code differ, one of the two is mended, so that they never say two things.

Tokens live in `packages/tokens` as TypeScript and are the only source of colour, type, space, radius, elevation, material and motion values in the app and the exports. No component hard-codes a value. A page asks `useLook()` (`apps/app/src/kit/look.tsx`) for them. The older sets in `color.ts`, `type.ts`, `shape.ts` (`radius`) and `elevation.ts` serve only the messages, the hover labels, and the charts of reports and exports.

## 1. What we take from Apple's guidelines

Read on 5 December 2026: the Human Interface Guidelines (foundations, materials, layout, typography, motion, accessibility, tab bars, sheets, sidebars) and Apple's Liquid Glass documentation, through the HIG pages and Apple's developer articles on adopting the new design.

| Guideline | What Almodeer does |
|---|---|
| Liquid Glass is for the navigation and control layer that floats above content, never for content itself | Glass is only what floats: the sidebar and the rail, a phone's two bars, Deputy's button, menus, cards that open from a mark, panels, sheets and search (section 6.2). Pages, tables, documents and drawings are solid |
| Never stack glass on glass | No pane is drawn inside another. What is lit inside one, the place you are in or a field, is a plain patch of it. A sheet dims the page and the bars beneath it |
| Regular glass is the default; clear glass only over rich media; tint sparingly to signal a primary action | We use the regular variant everywhere. There is no rich media under our controls, so clear glass is not used. No pane is coloured: the main action is solid orange with a lit edge |
| Corners are concentric with their container | A tile is 28 round and a card inside it 22; one short scale of corners for the rest (section 5) |
| System type styles with Dynamic Type | Six styles in each script, and all text scales to 200% (section 4) |
| Tab bars: up to five tabs for navigation; search can sit as a separate trailing item; an accessory can sit above the bar | Four tabs at most, one per space. Deputy is a round button of its own at their trailing end, where the phone puts its separate search button (section 8.3) |
| Sheets use detents and can be dismissed by dragging | A phone's sheet has a handle: pulled down it closes, pulled up it takes the whole screen. A desktop opens a panel beside the page, which stays in use, and a tablet one over it |
| Honour Reduce Transparency, Increase Contrast and Reduce Motion with designed alternatives | Every material and animation has a designed alternative (sections 6 and 7) |
| Minimum 44 by 44 point hit targets | All touch targets are at least 44 by 44; with a mouse a page's row in the sidebar is 32 high and a small button 36, never below WCAG's 24 |
| SF, the system font on Apple platforms, is provided by the system | We ship no Apple fonts. The app is set in the brand's own two faces on every platform, so it looks the same on all of them (section 4.1) |
| App icons are layered for light, dark, clear and tinted appearances | The brand already supplies light, dark and tinted icons (`brand/logo/`). The layered Icon Composer file is produced at the store release gate |

## 2. Principles in practice

1. **One thing per screen.** Every screen passes the review in section 12 before it ships. The one thing is the dark tile where a page of tiles has one, with the page's one orange action on it (section 15.1).
2. **Content is solid, controls float.** If something is not a control, it is not glass. What is read stays solid, and what floats over it is glass.
3. **Light behind, never on.** Colour and light live behind the interface (section 15.2), never behind text that has to be read.
4. **Orange is the one accent.** Almodeer orange marks the one main action, the number of things that wait beside Today, and Deputy's stone. Labels on orange are ink, never white. Orange does not mark where you are: the page, the space or the tab you are in is a dark pill with white words, a lighter grey in dark (section 6.2), so the action has the colour to itself. Links are ink with a line under them. Blue is today's line and the focus ring. Status uses small stones, always next to a word.
5. **Strong type, quiet chrome.** Hierarchy comes from size, weight and space.
6. **Colour tells things apart, and says how they stand only beside a word.** A face carries its side's colour (section 3.5); a tile's colour is a meaning (section 15.2); status keeps its stones and words.
7. **Every state is designed.** Empty, loading, partial, error, offline, success, disabled, long text and right-to-left (section 9).
8. **One thing a tile.** A tile holds one figure, or one short line, with its drawing. A page needs no sentence at its head that sums it up: where it has a title in words of its own, that is because the words are its answer. What a drawing says is in the words beside it (sections 14.1 and 15.1).

### 2.1 Why glass, and its limits

After Phase 0 the owner found the interface "boring" and pointed to a frosted-glass floating sidebar as the direction. The look follows that direction, and was checked against current practice: Linear's 2026 refresh and its liquid-glass work, Apple's Liquid Glass overview, and 2026 dashboard surveys (Muzli, SaaSFrame, Kitbase), which all favour floating translucent navigation, solid cards on a grid, one strong focal card and restrained colour.

The brief lists glass, blur, gradients and shadow used as decoration, or anywhere they reduce legibility, among the things not to do. The app uses all three, at the owner's request, under these limits:
- Glass is only on the navigation and control layer, never under content.
- Every text colour on glass is measured over the worst that can lie beneath it, and the tests fail below 4.5:1 (section 6.2 for glass, `packages/tokens/src/contrast.test.ts` and `roles.test.ts` for what is solid).
- Under Reduce Transparency or Increase Contrast the glass becomes solid and the light behind it goes, and under Reduce Motion nothing moves.

## 3. Colour

### 3.1 Neutrals and roles

A role is a job, not a hue. They are in `packages/tokens/src/roles.ts`; the grounds and tiles of a page of tiles have their own in `tiles.ts` (sections 15.2 and 15.3).

| Role | Light | Dark | Use |
|---|---|---|---|
| `paper` | #FFFFFF | #0F0F11 | A sheet of paper, and a page that is one |
| `quiet` | #F1F1F4 | #19191C | A band of a tool, such as days off or a row that has just changed |
| `raised` | #FFFFFF | #232327 | A card to pick up, choose or answer |
| `fill` | #E8E8ED | #2E2E34 | A chosen row, and a button that can't be pressed yet |
| `ink` | #1D1D1F | #F1F1F3 | Words, what has happened, and the plan's outline |
| `mute` | #5D5D66 | #A6A6AE | The second line, and the words along a drawing's edge |
| `planned` | #86868B | #85858B | Connectors, days to come, the trace of an old line. A mark, never words |
| `hair` | #D9D9DE | #34343A | A line between rows, a month. It only separates; it is never the only edge of a control |
| `control` | #86868B | #8E8E93 | The edge of a field, an answer or an outlined button |
| `field` | #FFFFFF | #0F0F11 | Inside a field |
| `glassPlain` | #F8F8FA | #1D1D20 | What floats, where it can't be glass (section 6.2) |

What lies under a pointer (`hover`) and what covers the page behind a sheet (`scrim`) are see-through ink in light; in dark the first is see-through white and the second black.

Dark is neutral greys, and shows depth with lighter ones: `paper`, then `quiet`, then `raised`, and `fill` on any of them. Muted text stops at `fill`, where it measures 5.58:1. Nothing glows there, and no large area has a colour: section 15.3 says why.

The window itself, seen only where no page has drawn its ground, is `canvas` of `color.ts`, #F2F2F5 in light and #0F0F11 in dark (section 6.4). A message and a hover label stand on ink (`button` there), white in dark.

### 3.2 Accent and status

| Token | Light | Dark | Use |
|---|---|---|---|
| `accent` | #FF5F1A | the same | The one accent (decision D13): the fill of the one main action, the round that counts what waits beside Today, and Deputy's stone. Never text |
| `accentHover` | #F25415 | the same | The action while hovered or pressed |
| `onAccent` | #1D1D1F | the same | The label and icon on the accent. Ink on #FF5F1A measures 5.53:1, and on the hover shade 4.85:1. White on #FF5F1A measures 3.04:1, which fails, so labels on orange are never white |
| `accentInk` | #B33C0D | #FF7A3D | Orange in words, where there is any |
| `late` | #DB1F45 | #E25C74 | A mark past its date or over its budget |
| `lateInk` | #B5143A | #F28C9D | The same in words |
| `risk`, edged in `riskEdge` | #E8A100, #9A6700 | #D9A93A, the same | The at-risk stone |
| `riskInk` | #7D5300 | #E3BD62 | At risk in words |
| `today` | #0066CC | #5B9BE0 | Today's line and its word |
| `focus` | #0071E3 | #409CFF | The focus ring |
| `glow` | #FFB23F → #FF5F1A → #F2386B | | The edge of Deputy's row in the sidebar, in light. Nowhere else (section 6.3) |

On glass each of these words and marks is a step stronger (section 6.2).

**Late is crimson, never the brand's own red.** #D92D3A stands so near the orange that a late date read as the action beside it. #DB1F45 is a clear step away, and every late mark, word, drawing and export takes it from one place (`crimson` in `packages/tokens/src/color.ts`). In dark both the mark and the word are softer, because a strong red on near-black glares.

The accent is the brand's exact orange in both appearances. In light it measures 3.04:1 on white, so an orange action always has its words in ink, and the count beside Today its number.

Status colour is never the only signal: every stone has a word beside it ("At risk"), a shape of its own (section 14.2), and every state that matters has an icon or a change of words as well.

**One colour means one thing everywhere** (UX-46):
- **red** (the crimson above): late, overdue, will miss, over budget;
- **amber**: at risk, waiting for a decision, and more work than somebody has days for, which is no date that was missed; nothing else;
- **green**: what was agreed. It is the tone of what is chosen, accepted or paid on a page of tiles (section 15.2), and of an answer as it is recorded. In `apps/app/src/ui/statusColours.ts` it is also an owner's "Sure" and a commitment kept;
- **ink or grey**: everything else. Done is ink: it needs nobody, so it takes no colour. So are Ready, On track, Likely, Draft and Waiting.

A late task shows no "Ready" at all: its red date says what matters.

**Dates say what they are and whose they are.** The same words are used on every page, in both languages:
- "Due" is only ever the agreed date (a contract deadline, else the baseline's finish). The plan's date is "planned". Where they differ both are said, and only the part that is the problem turns red.
- A date that was worked out says what it rests on: "if the rest goes to plan", or "at the pace so far" (`packages/i18n/src/finishWords.ts`). It is never given bare. People who do not see the plan get the agreed date alone.
- What an owner said is told as theirs, with the day they said it ("Tariq Mansour said on 4 March that it is at risk"), never as a fact of the plan.
- Green is only for what is true today: never "Every date met" while some are still to come.

### 3.3 Contrast findings and proposed shades

Every text pairing was measured (WCAG 2.2 relative luminance). These brand uses fail, and each has a shade for that use only.

| Use | Brand value | Measured | The shade for this use | Measured |
|---|---|---|---|---|
| Blue in words, on light grounds | #0071E3 | 4.31:1 on #F5F5F7 | #0066CC. The focus ring keeps #0071E3 | 5.11:1 on #F5F5F7, 5.57:1 on white |
| Muted text in light appearance | #6E6E73 (graphite) | 4.15:1 on #E8E8ED | #5D5D66 on pages; #636366 in reports and exports | 5.0:1 or more on every tile, #5D5D66; 4.90:1 on #E8E8ED, #636366 |
| Late in words, light appearance | #D92D3A | 4.39:1 on #F5F5F7 | #B5143A, crimson in words on light grounds. It replaces #C42532, which the owner approved on 7 December 2026 | 6.17:1 on #F5F5F7, 5.50:1 on #E8E8ED, 6.72:1 on white |
| Late in words, dark appearance | #D92D3A | 3.55:1 on #1C1C1E | #F28C9D, crimson in words on dark grounds | 7.53:1 on #19191C, 5.79:1 on #2E2E34 |
| Orange in words | #FF5F1A | 3.04:1 on white | `accentInk`, and on glass #8F2F08 in a panel or a menu, #772606 in the thinner bars | 4.5:1 or more over anything beneath (section 6.2) |
| Amber as a mark | #E8A100 | 2.20:1 on white | The stone keeps #E8A100 and has an edge of #9A6700, 1.25 wide, so its outline reaches 4.87:1 | 4.87:1 |
| Amber in words | #E8A100 | 2.20:1 on white | #7D5300. A stone's own word may also be ink | 6.75:1 on white, 5.72:1 on the amber tile |

Pairings that pass are held by the tests: `roles.test.ts`, `tiles.test.ts` and `glass.test.ts` for pages and glass, `contrast.test.ts` for the older set. `pnpm contrast` in `apps/e2e` measures the words and marks as they are drawn.

### 3.4 Increased contrast

When the system asks for more contrast (`prefers-contrast: more` on the web, Increase Contrast on iOS, high-contrast text on Android): `mute` becomes #3A3A3C light and #D1D1D6 dark; `hair` becomes as strong as `control`; every tile, card and quiet button gets a line of 3:1 round it (section 15.6); glass becomes solid (section 6.2); the focus ring thickens from 2 to 3.

### 3.5 Identity colours

A face says whose side a person is on: the client's is violet (`faceClient`, #6E4BD8 light, #9A86DE dark), a vendor's teal (`faceVendor`, #0F766E and #4FA79C), and our side's, the sponsor's included, neutral (`faceUs`, #E4E4E9 and #34343A). Each carries its initials at 4.5:1 or more, checked in `packages/tokens/src/roles.test.ts`, and none is orange or a status colour.

A project has no colour of its own on any page: its name tells it apart. It still keeps its place among the six colours that projects once had, #0066CC, #6E4BD8, #0F766E, #B4235A, #5856D6 and #8944AB (`project.identity`, migration 0111): each project made takes the place fewest of its organisation's projects hold, the first on a tie, so should a page draw them again, the first six never share one.

## 4. Type

### 4.1 Faces

**Inter** for Latin letters and **IBM Plex Sans Arabic** for Arabic, on every platform and at every size (`apps/app/src/theme/fonts.ts`). Inter comes in 300, 400, 500 and 600, Plex in 400, 500 and 600: nothing is heavier than 600, and 300 is only for a large figure. Every figure is in Inter, in both languages. The words between them are set in the face of their own script, so an English name in an Arabic line is Inter. Only a message at the foot of the window is still set in the system's own font.

In a browser the letters of a language come when they are needed, and the first page waits behind the logo until its own are there, so no word is seen in one font and then in another. While an address, a name or a note is being typed, letters of the other script fall back to the other face.

Fonts are bundled with the app, never loaded from a font CDN, so the app works offline and no third party sees usage.

**Licences**, checked on 7 December 2026 in the installed packages. Both bundled faces come from the npm packages in `pnpm-lock.yaml`: `@expo-google-fonts/inter` 0.4.2 (in `apps/app/package.json`) and `@expo-google-fonts/ibm-plex-sans-arabic` 0.4.2 (in `apps/app/package.json` and `apps/server/package.json`). Each package ships a `LICENSE_FONT` file, installed at `apps/app/node_modules/@expo-google-fonts/inter/LICENSE_FONT` and `apps/app/node_modules/@expo-google-fonts/ibm-plex-sans-arabic/LICENSE_FONT`. Both files say the font software is licensed under the SIL Open Font License, Version 1.1. Inter's file names The Inter Project Authors as the copyright holders. IBM Plex Sans Arabic's file names IBM Corp., with "Plex" as a Reserved Font Name. That is why the browser's copy of Inter may be cut to the letters the app writes, and its copy of Plex is only packed smaller (`docs/architecture.md` section 7.7); both licences are kept beside them in `apps/app/assets/letters`. The packages' own code is under the MIT licence (`LICENSE`, and `"license": "MIT AND OFL-1.1"` in each package's `package.json`).

### 4.2 Scale: six styles per script

These are the letters of what floats or is read by itself: papers, panels, menus, sheets, search and the bars (`packages/tokens/src/styles.ts`). Everything that stands on a page's ground, its tiles and tools with it, has the letters of section 15.5.

| Style | Weight | Latin: desktop, tablet, phone | Arabic: desktop, tablet, phone | Use |
|---|---|---|---|---|
| `lead` | 600 | 60 / 64, 48 / 52, 34 / 38 | 68 / 96, 52 / 74, 36 / 52 | The one large thing |
| `title` | 600 | 28 / 34, 26 / 32, 24 / 30 | 28 / 42, 26 / 40, 24 / 36 | A panel's title, a section of a paper |
| `name` | 600 | 20 / 27, 19 / 26, 18 / 24 | 20 / 32, 19 / 31, 18 / 29 | A part's name |
| `body` | 400 | 16 / 24, 16 / 24, 16 / 23 | 16 / 28, 16 / 28, 16 / 27 | Text |
| `note` | 400 | 14 / 20 | 14 / 23 | Quieter text |
| `small` | 500 | 13 / 18 | 13 / 21 | The least |

A message keeps the older five sizes of `type.ts`, 12 to 22.

Rules:
- Latin is drawn a little tighter the larger it is: −0.042 em on a desktop's `lead`, −0.022 on its `title`, −0.013 on its `name`, −0.005 on `body`, none below. Arabic is never tracked.
- Arabic lines are taller, about 1.4 for a large thing and 1.75 for text, because Arabic letterforms have tall ascenders and deep descenders.
- Numbers use tabular figures wherever they align (IDs such as MDR-142, dates in lists, amounts, durations).
- Digits are Western (0–9) in both languages, which is the norm in Gulf business documents. Inter draws them on an Arabic page too, in a sentence as in a figure, so that a tile never holds two kinds of them. The time of day is in 24 hours in both languages, "21:40". Eastern Arabic digits that are typed are read as the same number. Contract quotes always show the digits the contract used.
- Text scales with the reader's setting up to 200%. What is already large grows less, so that a headline keeps its lines: `lead` to 1.3 times, `title` to 1.6. The words of the bars stop at 1.3. Layouts reflow rather than truncate.
- A record's name may take two lines before it is cut, three once letters are over 1.15 times their size and four from 1.6. Its whole name is always heard.
- No word is broken in the middle. Where the longest word of a paper's name in a phone's bar, of a title or a heading on its sheet, or of a slide's title has no room at the size the reader asks for, all of that line is set smaller, and never under its usual size (`useGrowth`).

## 5. Space, layout and shape

**Space** follows a 4-point grid. What stands inside a tile, and between two of them, is in section 15.4.

**Layout** has three designed layouts, not one stretched layout:

| Width | Layout |
|---|---|
| Below 700 | Phone: one column, two pieces of glass at the head, a tab bar with the spaces and Deputy beside it, sheets |
| 700 to 1099 | Tablet: the rail, 92 wide. Tiles in six columns or two. A panel opens over the page |
| 1100 and above | Desktop: the sidebar, 236 wide, or the rail when it is folded. Tiles in twelve columns. A panel opens beside the page, which stays in use |

**Where a page starts and ends**, from the window's edges (`columns` and `tilePlace` in the tokens). Titles start at one place as a person moves between pages.

| | Desktop | Desktop, folded | Tablet | Phone |
|---|---|---|---|---|
| A page's words | 312 and 64 | 136 and 64 | 124 and 40 | 20 and 20 |
| Tiles and tools, whose own edges stand further out | 276 and 28 | 124 and 28 | 116 and 20 | 12 and 12 |

A page of tiles is as wide as its window allows, to 1600, which is the whole of a window of 1920 (UX-61; section 15.4). A tool such as the Schedule fills its window; other content is never wider than 1560. A paper keeps the width of its sheet and stands in the middle where a wide window leaves room beside it. A page that stands alone, with no bars round it, is at most 1120 wide.

**Touch.** Control sizes follow the pointer, not the width (UX-35, UX-53): on a phone, and on any screen whose main pointer is coarse (a tablet, or a touch laptop), whatever is pressed is at least 44 by 44. With a mouse on the same width it keeps its pointer size.

**A page's cards are its tiles.** The grid they stand on, their sizes and how many go in a row are section 15.4, which took the place of the bento grid.

**Corners** (`corners` and the tiles' own `space`):

| Corner | What has it |
|---|---|
| 28 | A tile (26 on a phone), a phone's sheet |
| 22 | A card inside a tile, a menu, a panel, the search |
| 16 | A thing to choose, a drawing's own frame |
| 12 | A field, a row that is lit in a bar or a menu |
| Round | A button, a pill, a stone's face, the tab bar |

The sidebar is 30 round, 12 from the window's edge, with its rows 12 from its own. Nothing inside a corner is rounder than what it lies in. A sheet of paper has square corners.

**Continuous corners.** Corners keep the radii above but are drawn as continuous curves (squircles), where the curve eases into the straight edge instead of meeting it at a sharp change. React Native draws them on iOS with `borderCurve: 'continuous'`. On Android and the web the same radius is drawn as the standard rounded corner. The shared parts apply it, so no page sets it by hand. The token is `corner` in `packages/tokens`.

## 6. Elevation and material

### 6.1 Elevation levels

Shadows say how high something stands and nothing else. They are tinted with ink in light, never pure black. There are few of them:

| Height | What has it | Light | Dark |
|---|---|---|---|
| None | What lies on a tile or a paper | | |
| A tile (`tileLift`) | A tile on its ground | `0 1px 2px rgba(23,23,40,.04)`, hardly seen; the front card of a stack `0 16px 36px -22px rgba(60,30,140,.4)` | None: a tile is a step lighter than its ground |
| `lift` | A thing to pick up or choose | `0 1px 2px rgba(29,29,31,.10), 0 6px 18px rgba(29,29,31,.08)` | An edge of white at 11% |
| `float` | What floats where it isn't glass | `0 1px 2px rgba(29,29,31,.06), 0 18px 48px rgba(29,29,31,.14)` | An edge of white at 8%, and `0 20px 50px rgba(0,0,0,.62)` |

Glass casts a shadow of its own (section 6.2), and a message has the older `shadow(2)` of `elevation.ts`. Nothing else casts one, so a chosen row or the current page is marked by its fill. A tile doesn't rise under a pointer: its round arrow lights up.

### 6.2 Liquid glass

Whatever floats over a page is liquid glass. One part makes it, `apps/app/src/kit/frame/Glass.tsx`, from one recipe, `packages/tokens/src/glass.ts`; no page and no other part writes a blur of its own.

| Kind | What it is | Blur | Tint, light | Tint, dark | Bends the page at its edge |
|---|---|---|---|---|---|
| `side` | The sidebar and the rail | 14 | white 70% | #19191C 94% | Yes, its colours together |
| `tabs` | A phone's tab bar and Deputy's button beside it | 9 | white 86% | #202024 90% | Yes, with a trace of colour |
| `top` | The two pieces at the head of a phone | 14 | white 86% | #202024 90% | Yes, with a trace of colour |
| `panel` | Menus, cards that open from a mark, panels, sheets and search | 26 | white 95% | #1E1E22 95% | No: it blurs too widely for a bend to be seen |

A panel is read, so what is behind it leaves no more than a tint of its colour. A phone's bars stand over the tiles themselves, so theirs is nearly whole. In dark, a menu that opens from a panel is a step lighter than the panel, so that it is seen as its own pane.

**On the web** a pane has six layers, each beside its content and never around it, so what scrolls in a pane leaves its glass where it is:

1. What is behind is blurred, evened out so that words can be read over anything, and its colour strengthened so that it still shows.
2. At the edge it is bent inwards, as a thick pane bends it. An SVG filter does this, drawn once for each size and corner and shared by the panes that have them. A pane that is changing size has no bend until it stands still. Only browsers built on Chromium can do it; Safari and Firefox get everything else.
3. The tint, with a little light over its upper third.
4. Light along its edges, strongest at the head.
5. A rim that is bright where it faces the light. The light stands up and to the left, and follows a pointer.
6. A thin line and a soft shadow. The sidebar has neither: it is lit from behind. The rail has neither where the light of a page of tiles falls on it, and both elsewhere.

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

**Words in a drawing** never lie on each other, and a window pulled quickly to a new width shows what one opened there shows. `pnpm words` in `apps/e2e` reads where every word stands in every drawing of dates, people and work, and in every part of a tile (section 15): from 1240 to 320 wide, in both languages, at the usual text and at twice it, then after quick pulls across the edges between a phone, a tablet and a desktop. `pnpm words --large` reads every page in the sheet, or the stories named, at twice the text, and `pnpm words --pages` at the usual text on the narrowest desktop, on a tablet, the narrowest tablet and a phone: no word may lie on another, run past the window or be cut by the box it stands in.

**A long name** is cut at the end of a word, and tried as it is drawn. It is tried again when its width or its letters change, and never for nothing: each try has the page laid out, which a movement would have to wait for. `pnpm names` in `apps/e2e` changes the window, the text size, the room beside a panel and the letters themselves on an open page, and holds every name to those of a page opened that way.

**What opens and goes** is stepped frame by frame by `pnpm smooth` in `apps/e2e` (section 7).

**By keyboard** the first stop on a page goes past the frame to what the page says, Space does what Enter does on every button, choice and menu row, and what a press takes away leaves the keyboard on what took its place: where "Try again" reads a part again and it is lost once more, that is the words that say so, and the heading over them meanwhile. `pnpm keys` in `apps/e2e` presses the real keys in the sheet's stories, in both languages, and hears what is told when a record opens or an answer comes. It also finds the first action of every page of tiles on a phone whose browser takes the most of its window (section 15.1, rule 7).

**Nothing lies in a pane but plain patches:** the place you are in, a field, and what is under a pointer.

**A phone's top bar** is two pieces, one for what is open and one for search and the account, with the way back before them. The page passes under both and fades and blurs as it goes, further in dark, so that the way back, which stands on no glass of its own, is seen over anything at 3 to 1. In dark their shadow is short, because a wide one would grey the page's title right below. Whatever scrolls starts below them, a heading or a table's head that stays while the page scrolls stops below them, and the focused element is scrolled clear of both bars. With larger text a piece grows with its words and the page starts lower.

**The light in the sidebar.** Every page's ground has light of its own in the window's corners, in light appearance alone (section 15.2), and it passes under the sidebar and the rail. Until a page has drawn its ground the sidebar has a light behind it (`SideLight`), warm at its foot and cool at its head, mirrored in Arabic. In dark there is none of either: the sidebar is a grey a step above the page.

**The place you are in** is a dark pill with its words in white, in the sidebar, on the rail and in the tab bar. In dark the pill is a grey a step above the bar (`placeColours`), and with more contrast asked for it is the ink itself in both. The number of things that wait is on orange beside it.

**The main action** keeps the brand's exact orange. In light it has a lit edge and a warm shadow; in dark it is flat, because it is the only strong colour there. A disabled one has neither.

**When it is plain:**
- Less transparency asked for (`prefers-reduced-transparency`, Reduce Transparency), or a browser that can't blur: a solid ground, #F8F8FA in light and #1D1D20 in dark, with a hairline round it. Nothing shows through, and the layout is the same.
- More contrast asked for: the solid `raised` ground, with a line of 3:1 round it.
- Less motion asked for: the rim's light stands still.

Glass never appears on content, never stacks on glass, and is never used where it lowers legibility.

### 6.3 Deputy's glow edge

Deputy's row in the sidebar has a 1.5 px edge in Deputy's gradient (#FFB23F → #FF5F1A → #F2386B), in light alone. On the rail and on a phone its button is round and shows its stone without the edge. In dark the row is a plain patch, and the stone is the colour there is (section 15.3). It is drawn as two layers, a gradient behind and the solid card inset by 1.5 px, because a single-layer `background-clip` does not survive React Native Web. Nothing else has a gradient edge.

### 6.4 The window's own ground

Behind every page the window has one plain ground (`canvas`), seen only where no page has drawn its own, as while the browser stretches past the end of a page. Every page draws its own ground, with its light (section 15.2).

## 7. Motion

Everything moves like a physical object: it can be interrupted, and it starts from where it was triggered. The numbers are `movement` in `packages/tokens/src/page.ts`; what opens and goes has its springs in `apps/app/src/kit/frame/smooth.ts`.

| Token | Duration | Use |
|---|---|---|
| `press` | 100 ms | Press feedback (scale 0.97). Visible within 100 ms of the touch |
| `quick` | 150 ms | Hover, a colour, an edge, small state changes |
| `standard` | 250 ms | A row that leaves or comes, a layout that changes |
| `deck` | 350 ms | A card of the deck, where the finger's own speed doesn't set it |
| `bend` | 480 ms | The marks of a drawing travelling to a change |
| `reducedFade` | 150 ms | What takes the place of any of them when less motion is asked for |

- Those that run for a set time have one curve, `cubic-bezier(0.2, 0.8, 0.2, 1)`. A spring is defined by how soon it answers and stops at its place without going past it, and it can be turned round at any moment, from where it is and with the speed it has.
- A phone's sheet follows the finger when dragged and settles with the speed it was let go with.
- Things appear from their trigger, and go back the way they came: a menu grows from its button; the search from the top centre; a panel comes 28 points from the side of what was pressed. What was pressed stays lit meanwhile. A box and its words move and fade as one, at the box's final size; it is never seen empty or cut (`docs/architecture.md` section 7.6).

| What opens | In | Out | How |
|---|---|---|---|
| A panel on a computer or a tablet | 380 ms | 300 ms | 28 points and from 97% of its size; all there by 36% of the way, gone by 70% of the way out |
| A phone's sheet | 440 ms | 360 ms, or as fast as the finger | From below, whole; what is behind it dims with it |
| A menu, the search, a source's card | 300 ms | 220 ms | From 94% of its size, from its button's corner |
| A message | 360 ms | 280 ms | 16 points up, from under its place |
| The page beside a panel, for the keyboard only | 250 ms | 300 ms, with the panel | Opening a panel moves nothing. When the keyboard comes to a button that the panel covers, what stands on the page slides towards the sidebar, just far enough to show it; the grounds stay in place |
| A fold in a list or a card | 320 ms | 260 ms | What is under it moves out of its way. Each line, field and button in it comes from 6 points above once there is room for all of it, and goes whole when it shuts (section 15.1) |
| Today and the Schedule, one in the other's place | 420 ms | 360 ms | The page that goes has gone by a third of the way, the one that comes is seen from a fifth to 70% of it. The ticks of the late tasks leave their rows, close up and lie down as the red ends of the bars, on their own days, and stand up again on the way back. Where the drawing isn't in sight, and on a phone, the pages only fade |
| The dark place in a phone's tab bar | The end ahead 220 ms, the one behind 400 ms | | It flows to the tab that was pressed, longer and a little thinner on its way, and what is written turns light where it stands. A thumb takes it along the bar, 100 and 200 ms behind it, and the tab it is let go over is the one that opens. Pressed again it turns round where it is |
| A milestone is met | 560 ms, then 900 ms | | The line runs to its stone, the stone fills and goes a little past its size once, and one thin line goes out from it. The words are all there from the first frame; the marks that follow are ink as that line passes. The first press brings the end at once |
| A project begins | 1,300 ms, once | | Today opens with the project's line, drawn from its first day to its last as the sun comes up on today, by 900 ms. Every word stands from the first frame and nothing waits for it. The first press, key or scroll brings its end, and it never plays again |
| A question goes to those it is asked of | 780 ms | 600 ms | The button parts into a drop for each of them, and each becomes the tick on a face. What was done is said as they land. Undo brings them back the same way |
| Deputy's panel | The panel's own way | The panel's own way | Deputy's stone goes from what was pressed to the title of its panel. It crosses by itself and goes up or down with the panel, so its way is a bow, and it goes back the same way. The panel can be used meanwhile and waits for none of it |
| An answer to a question | 200 ms | | What it stands in grows to its size, and the answer comes 8 points up into it. A 2.5 point line in the accent colour is drawn under the words that answer, 1.3 ms for each point, line after line, the way they are read. The line stays |
| The days of a ruler | With the hand; let go, 340 ms and as fast as the hand was | | The days go under one mark, point for point with a finger or the mouse, and less and less past the first and the last that can be given. Let go they run on and stop on a working day, whose date stands over them at once. A day that is pressed comes under the mark in 260 ms, one that a button or a key gives in 220 ms. A hand on them holds them where they are. With reduced motion they go one whole day at a time and don't run on. Every day, a day off too, can be pressed, typed or reached with the buttons and the keys |
| Light turns to dark, and back | 1,000 ms | | The page is dark at once, and is seen to be in a ring that goes out from what was pressed and slows as it goes. An open box turns with it. On a phone it fades, 180 ms. The first press brings the end at once |
| English turns to Arabic, and back | 980 ms | | The sidebar crosses to its new side and leaves the page behind it in the other language. Its old words go in 110 ms, its new ones come after 560 ms. Without a sidebar, and on a phone, it fades, 180 ms |
| The first look at Today on a new day | 880 ms, once | | The page is there, and is read and pressed from the first moment. A clear lens with Deputy's stone in it comes from behind the sidebar, passes over the page the way it is read, and gathers into the field that asks Deputy. On a phone it falls from the top and parts into the tab bar and Deputy's round. The first press, key or scroll ends it and still does what it was for |
| A question answered | 300 ms for the card that leaves, 400 for the one that comes | 360 ms, the same card back | The pressed answer turns green where it stands, and its card leaves whole and upwards. The next card comes from where it waited, its short line giving way to its full words, and can be answered from the first moment. What was recorded is said once the server has it. A card behind that is pressed comes the same way. On a touch screen the front card can also be taken along by a thumb: past the middle it goes to the back, before it it returns. A mouse doesn't drag it |

- Skeletons pulse gently (opacity 0.6 ↔ 1, 1.2 s); with reduced motion they are still.
- A button gives way under a press (0.97). A tile that opens its page doesn't move: its round arrow lights up under a pointer.
- A drawing's marks are drawn in place when a page opens. When a value changes while the page is open, as in *What if…*, they travel to it in 480 ms, and the change is said once they have settled (section 14.5).
- **Reduced motion:** nothing slides, scales or springs. What opens fades in 150 ms, a drawing's marks stand at their new values at once, and skeletons and the rim's light are still. Information conveyed by motion is also conveyed by state.

## 8. Navigation

The product has four spaces, with Deputy beside them: Today «اليوم», Plan «الخطة», Run «التنفيذ» and Report «التقارير» (additions to the brief, section 1; the Arabic names are decision E11 in `docs/prd.md`). They are spaces, not stages: all four are always open, and none waits for another to be finished. The project's lifecycle is shown as the path on Report → Stages. Knowledge «المعرفة», what the organisation has learned from its projects, is a place of its own under them.

The parts of the frame are in `apps/app/src/kit/frame`, and what goes in them in `apps/app/src/shell`. One ordered list, `apps/app/src/shell/navOrder.ts`, says which pages each role is offered and where each has its address. The sidebar, the rail, the tab bar, a space's home and search all read it, so they never disagree. `docs/spaces-and-registers.md` sections 3.3 to 3.6 give the reasons for the list and what each role may use.

### 8.1 The spaces and their sub-pages

| Space | The question it answers | Its home |
|---|---|---|
| Today «اليوم» | What needs me now? | The one thing in hand, then how things stand, then what can wait, by role (`docs/one-today.md`). For one project, or for all of a person's projects at once |
| Plan «الخطة» | What did we commit to, and how will we deliver it? | When go-live lands against the contract's date, drawn on one line; the one thing to do next; then what there is to know about each of Plan's pages |
| Run «التنفيذ» | How is the work going, and who needs me? | What is late and who waits for the reader, the work by month, then Run's pages. A client's or vendor's Run holds their Commitments alone and opens there |
| Report «التقارير» | What do I tell people, and what do they see? | What to send next and to whom, and how the finish stands against the contract. Someone who only sees Stages opens there |

Each home is a page of tiles (section 15.1). What they show is in `docs/spaces-and-registers.md` sections 3.1 and 3.2.

**The pages, as a project manager has them.** Fifteen lines with Today: seven under Plan, four under Run, three under Report. While the project works in sprints or in a continuous flow there are two more, Backlog under Plan and Sprint or Flow under Run. A page's views are the underlined words under its title (`apps/app/src/kit/parts/Views.tsx`). They are not pages, so they never count as a tap.

| Plan | Views, and what opens from it |
|---|---|
| Schedule «الجدول الزمني» | Timeline and Table on a desktop and a tablet; By date and By phase on a phone. *What if…* «ماذا لو…» opens from it, for the managers |
| Backlog «قائمة العمل» | Only in sprints or flow (`docs/delivery-and-agile.md` section 3) |
| Contract «العقد» | Contract; Documents «المستندات» |
| Scope and quality «النطاق والجودة» | Deliverables «المُخرَجات»; Changes «التغييرات», for the managers; Benefits «المنافع» |
| Charter and plans «الميثاق والخطط» | None. One of the plans is the Schedule baseline «خط الأساس للجدول الزمني» (decision E22), so "Schedule" names only the page above |
| Budget «الميزانية» | None. Its tiles open the costs, the final cost and the table of lines |
| People «الأشخاص» | Team «الفريق»; Responsibilities «المسؤوليات»; Stakeholders «أصحاب المصلحة» |
| Risks «المخاطر» | Risks; RAID log «السجل الشامل», with issues, assumptions and dependencies as its filters. *How could it fail?* opens the Rehearsal room, for the managers |

| Run | Views, and what opens from it |
|---|---|
| Sprint or Flow | Only in sprints or flow |
| Tasks «المهام» | My tasks «مهامي», the list, Board «اللوحة», Workload «عبء العمل» |
| Commitments «الالتزامات» | Who waits for whom «من ينتظر مَن»; Not heard yet «لم يصلنا بعد», for the managers; all of them behind one link |
| Conversation «المحادثة» | None. Never offered to a guest of the organisation |
| Decisions «القرارات» | Decisions, with To look back on «للمراجعة» as a filter; Lessons «الدروس»; From other projects «من مشاريع أخرى», for the managers |

| Report | Views, and what opens from it |
|---|---|
| Reports «تقارير المشروع» | *See it as the sponsor* «عرضه كما يراه الراعي» opens the sponsor's home as the sponsor sees it, for the managers |
| Stages «المراحل» | None. The path, with each stage's checks, and closure work |
| Health «صحة المشروع» | None, for the managers. Each area opens to its checks |

**Which page took in which.** Documents, Stakeholders, Lessons, Not heard yet, *What if…*, the Rehearsal room and *See it as the sponsor* keep addresses of their own and have no line in the menu: each is reached from the page that holds it (`HELD`). Whoever isn't offered the page that holds one gets the line itself, so a client has Documents and a team member may have Lessons. Search still finds every page, by the names it once had too ("Team and roles", "Risks and issues").

These rules hold on every screen size:
- **Where people land.** Everyone lands on Today: the project manager by decision E1, the other roles by E10. The sponsor lands on their own home (`/sponsor`), which takes the place of their Today. Someone with roles on more than one project may choose to land on Today over all of them. The organisation's leaders, who hold no role on a project, land on the organisation's projects (E125). Someone with no project yet is told so, with the way to start one.
- **Every role sees the same spaces, showing only what it may use** (E10). A page the role cannot use is not offered, so nobody follows a link to an empty "not for you" page. A space with no page the role may use is not shown: observers and people without a project role have no Run.

  | Role | Its pages |
  |---|---|
  | Project manager, co-manager | All of the above. Contract, Changes, Budget, Health, *What if…*, the Rehearsal room and Not heard yet are theirs alone |
  | Team member | Today, Schedule, Charter and plans, People, Documents, Tasks, Commitments, Conversation and Stages |
  | Sponsor | Their own home in place of Today, Schedule, Charter and plans, People, Documents, Commitments and Stages. No Tasks, because they are assigned no work |
  | Client or vendor representative | Today, People, Documents, Commitments and Stages |
  | Observer, and an owner, admin or portfolio lead without a project role | Today, People, Documents and Stages |

  Documents is offered where there is one they may open, and Reports once one has been sent or shared to them, for everyone but the leaders without a role. A team member and the sponsor also get Scope and quality, Risks, Stakeholders, Decisions and Lessons while there is something in them they may read, and each of them, and a client or a vendor, gets the sprint pages their part of the project has.

- **One record, two views** (E18). Commitments show in two places: what was agreed in Plan → Contract, how each is going in Run → Commitments. So does the team: the list and the responsibilities in Plan → People, their work in Run → Tasks. Decisions are one page, in Run.
- **Badges only for action.** In the navigation only Today carries a count: how many matters need the person on what the frame's head names, as the server counts them. It is told after the name, so voice control still reaches the row by what is on screen. What waits on another page is said on its space's home.
- **Meetings** are not in the app yet, and no page is offered for them (`docs/meetings-and-minutes.md`).
- **Icons** (Phosphor, section 13): Today SunHorizon, Plan MapTrifold, Run Kanban, Report PresentationChart, with the fill variant where the person is. Deputy keeps its orange stone. Pages are text with no icons of their own, so the four space icons stay the only ones to learn.

### 8.2 Desktop and tablet

- **Sidebar**: floating glass, 236 wide, 12 from the window's edge, and as tall as the window up to 1,200. From the top:
  1. **the name at its head**, the project's with its go-live drawn small under it: a line from today with the contract's date and where it is heading. It opens the project menu. While Today shows all of a person's projects it says how many; in the organisation's own pages it is the organisation's name;
  2. **search**, with its keys, and beside it the button that folds the sidebar;
  3. **Today, Plan, Run and Report**, each 44 high. The space that holds the current page has its pages listed beneath it, 32 high (44 by touch), and the others are closed. A space's name opens its home;
  4. **Knowledge**;
  5. at the foot, **Deputy** with its stone (section 6.3), which opens and closes Deputy's panel, and **the person**, which opens the account menu (section 8.4).

  The place you are in is the dark pill (section 6.2): the page, or the space itself on its own home. The four places, Knowledge and the foot always stand: where a window is too low for all of it, the pages scroll between them. Only in one too low even for the places does the whole list scroll.
- **Rail**: 92 wide. It holds the project's initials, which open the project menu, then search, the four spaces and Knowledge, each an icon over its name, and at the foot Deputy's round button and the person's face. A tablet has only the rail: a page there is its space and then its tile or row on the space's home. On a desktop the sidebar folds to it by its button or `⌘\`, and the choice is kept on the device. Until somebody has chosen, it stands folded where the screen is worked by a finger or text is 1.6 times its size or more. On a page that needs the whole width or is shown to others it is folded whatever was chosen, and a press there holds for that visit.
- **The project menu** opens from the name: every running project with its state as a stone and its word and its go-live on one calendar, a field to find one from eight on, the finished ones folded, the person's other organisations, *All my projects*, *New project*, the project's settings and the organisation's own pages.
- **Page head.** A page's title and what stands beside it are the head of section 15.6. The page's one main action is where its lead tile or its words are, not in a toolbar; there is no toolbar. A rare action is behind a "⋯" menu, and one that takes something away asks first.
- **Deputy's panel** on the end side. On a desktop it stands beside the page, stays open from page to page, and a new visit starts with it shut. Over the Schedule and the Workload it lies on the page's end, so that the days and the weeks keep their width, and there Escape puts it away (UX-47). On a tablet it lies over the page. From the top it holds:
  - what Deputy drafted and has ready for the person, in the draft's own words and with its count, ten first and the rest behind one press. One draft opens in the panel itself, where it is recorded or set aside (`docs/spaces-and-registers.md` section 15);
  - what it is still working on;
  - a few questions about the page or the project that is open;
  - *What Deputy did* and *How Deputy works*, folded, with the promise that it sends nothing;
  - at the foot, a field to ask it something. The question goes to search, which answers from the project's memory.

  What is listed is composed in `apps/app/src/shell/deputyWork.ts` from what the server already lets the person read. Its button carries a dot when something waits; the number is heard, and stands in the panel. Clients and vendors have no Deputy in the frame, as it does nothing for them.
- **Search** (⌘K or Ctrl+K) is one field for a name and for a question, over a dimmed page; on a phone it has the whole screen. It looks in this project or, if the person chooses, in all of theirs, and finds pages by their name, their old name and what they hold ("working days" finds the project's settings). Its groups stand in one order: what was opened lately, questions, places, actions, tasks, commitments, plans, risks, other entries, decisions, stakeholders, change requests, comments, what was sent, briefs, people, parties, documents, passages, files, lessons, projects and organisations (`apps/app/src/shell/paletteGroups.ts`). The server searches inside the row-level security of the person asking, so a result is only ever something they may already open. Actions follow the role, each offered only to those the server lets do it. With the field empty it offers the last six things opened and the last questions asked, kept on this device for that person and forgotten when they sign out. A question is answered from the project's memory with its sources (`docs/spaces-and-registers.md` section 11). A new kind of result is one more provider in the server's search (`apps/server/src/routers/search.ts`) and one more entry in `HIT_ROWS`, which TypeScript requires.
- **Keyboard:** every control is reachable in a logical order, with a visible focus ring (section 10). The first Tab stop goes past the bars to what the page says.

  | Keys (Ctrl in place of ⌘ on Windows and Linux) | What they do |
  |---|---|
  | ⌘K | Search |
  | ⌘J | Deputy's panel |
  | `⌘\` | Sidebar or rail, on a desktop |
  | ? | Keyboard shortcuts |
  | Esc | Closes the top layer |
  | Arrow keys | Move within lists, menus and tables |

  - The ⌘ shortcuts also work while the cursor is in a text field. "?" does not, so it never interrupts typing.
  - **Every shortcut matches keys the same way.** A letter or symbol is matched by the character typed when the keyboard layout types a Latin character, and by the key's position (as on a US layout) when it types another script, such as Arabic. So ⌘K and "?" work with an Arabic layout, and a French or Dvorak layout keeps its own letters.
  - **Single-key shortcuts can be turned off.** Settings has a switch, "Single-key shortcuts" «اختصارات بمفتاح واحد», on by default and remembered per person. When it is off, "?" and the Schedule's single keys do nothing, so dictated words and stray key presses never trigger them (WCAG 2.2 success criterion 2.1.4, section 10).
  - The shortcuts panel opens from "?", from search and from Settings. It is grouped as Everywhere, Schedule, Tables and Lists, with the editing keys only for those who may edit. Keys are shown as this keyboard writes them, and arrows follow the reading direction.
- **Hover labels** (UX-34): every button that is only a shape shows its name, and its shortcut when it has one, on pointer hover and on keyboard focus, in a small ink label drawn above every panel, below the button (above it when there is no room). A resting pointer shows it after a moment, keyboard focus at once; it hides on a key press, a pointer press or scrolling, and lets the pointer pass through. The phone apps have no hover, so they rely on the button's name. The label repeats the button's accessible name and `aria-keyshortcuts`, so what is seen and what is heard are the same.

### 8.3 Phone

The phone follows the phone's own conventions (`docs/redesign.md` section 4, after the owner's look at the phone on 7 December 2026).

- **Tab bar**: Today, Plan, Run and Report, an icon over each name, on one bar of glass 64 high. The place you are in is the dark pill (section 6.2). Deputy is a round glass button of the bar's height beside its trailing end, where the phone puts its own separate search button. The owner's other choice was a strip above the tabs; the button won, so that the phone looks the same everywhere (open decision 1 in `docs/status.md`). In Arabic the order mirrors, so Today sits at the right and Deputy at the left.
- **It makes way.** While the page scrolls down the bar folds to one round with the open tab's icon, and a press brings it back. It hides while the keys are up. A page that is done alone, such as a paper with its decision, has a bar of its own in its place.
- **Fewer spaces.** For someone with no Run (observers and people without a project role), the bar reads Today, Plan, Report, with Deputy's button beside it.
- **Every page within two taps.** A space's tab opens its home, which shows its pages as tiles, two to a row (`PageTiles`), each with the one fact that matters about it. A tab that was left on one of its pages opens there again, where it was scrolled to (`docs/architecture.md` section 7.2), and pressing the current tab goes to the space's home, or to the top of it. Views do not count as taps.
- **Badges:** Today's tab shows Today's count, as the sidebar does, and Deputy's button a dot when something waits there.
- **At the head** are two pieces of glass, with no bar across the page (section 6.2): the project's name with its go-live under it, or the page's name on a deeper page, and search with the account. A deeper page has the way back before them, named by where it leads. In a narrow window, and with large text, the first piece holds the name alone. The name opens the project menu. An invitation waiting for the person is the first thing in the account menu, with a dot on its button.
- **Panels are sheets** (section 9).

### 8.4 Settings (UX-59)

- **The account menu** opens from the person at the foot of the sidebar or the rail, or from the face at a phone's head. It holds their name and email, an invitation that waits, the appearance (the device's, light or dark), the language, Settings and Sign out, which says first what would be lost where something is still unsent. The keyboard shortcuts open from "?", from search and from Settings, and *About Almodeer* from Settings and from *How Deputy works*.
- **Settings** is one page with two views, each at its own address: *Yours* (`/settings`) and the open project's, by its name (`/settings/project`), for those who read its plan. It is a calm list: a section's name at the start side, its things beside it, a hairline between (`apps/app/src/settings/Section.tsx`). There is no Save. A thing is kept as it is left, "Saved" and *Undo* stand under it, and Ctrl+Z finds it too (`apps/app/src/settings/useKeeping.tsx`).
- ***Yours*** holds the person's name and the email they sign in with, how many other devices or browsers they are signed in on with the way to sign out there, the language and the appearance as pictures to choose from, the keys used every day with the way to the rest (where there is a keyboard), and what Deputy does and never does. The names on each project's team stay as the project manager entered them. The window's title names no project, because nothing on it belongs to one.
- **The project's** holds its name, client and short code; its dates; its working days and holidays; its way of working; what Deputy may do, stated and not chosen; and *Save as a template*. The project manager changes them, the co-manager changes the working days, and the others read them. Anyone who doesn't read the plan gets the one page that says it isn't open to them.
- **What could move the plan says what it moves first.** A new start, a working day and a holiday each open a quiet card in their own place (`apps/app/src/settings/project/Changing.tsx`), which works the plan out with the change and lists each contract milestone that moves: the contract's date, where it stands now and where it would land. Then comes the one action, and *Leave it as it is*. One card is open at a time.
- **The contract's date is not a field.** What both sides agreed to is recorded: the new date, who agreed for the client, and what was said. It becomes a decision, and the contract's own date and clause stay beside it. *Correct the date* is there for a date that was copied wrongly from the contract.
- **The organisation's pages** (Members, Templates, Settings; Organisation → Projects is the portfolio, section 14) are calm lists, not tiles: nothing on them needs a decision today, so each is a name at the start with its things beside it and a hairline between (`apps/app/src/settings/Section.tsx`). A person, an invitation or a template is a row that opens its panel. What changes who may see something (a role, removing someone) has a button of its own; the organisation's name, who creates projects and how long archived projects are kept take effect as they are left, with "Saved" and *Undo* beside them.

### 8.4.1 A page that stands alone

Starting a project, signing in and an invitation are pages with none of the bars round them (`kit/Alone.tsx`, `Alone` and `AloneHead`), at every size of window. They stand on the ground every page has (section 15.2), and what is done on them is on one raised tile; on a phone that tile is a sheet from edge to edge. Each does one thing:
- **Its own line** stands where the bars would be: a cross or a way back at the start, the steps in the middle where there are steps, and at the end what is kept. It goes with the page as it scrolls.
- **What the words make stands beside them** where the page has 900 to itself, on a tile of its own, 368 across; in a narrower window and with large text the page says it itself, in one line or under its words.
- **The one action is held at the tile's foot**, over a fade so that no line is cut through. It follows the words where the letters are at 200% and while a phone's keys are up, so it never covers what is being written.
- A step more begins at the top of the page, with the keyboard on its large words.

### 8.4.2 Signing in, and what stands in place of a page

- **Sign-in** (`apps/app/src/signIn`) says one thing, "Every project needs a manager", and offers the two ways in under it, of equal weight, so neither is orange. The one last used on this device stands first and says so; a way counts as used only once the sign-in worked (`lib/wayIn.ts`). What went wrong opens under the ways in, so the headline never moves. The words are on one tile, and beside it from a width of 900, or under it on a narrower one, a second tile holds one small drawing of what the app does, marked as an example. The development people stand folded.
- **A link opened by somebody who isn't signed in** leads to its page once they are. After signing out, sign-in keeps no address, since the next person at the device may be another.
- **While the app opens** (`shell/Launch.tsx`) the logo stands alone on the ground every page has. Where it can't be opened, one tile under the logo says why and tries again.
- **An address that is no page** (`shell/Nowhere.tsx`) stays inside the app: "This page doesn't exist", a search for it, and up to three pages the person had open last in this project, from what the navigation offers them now (`shell/lastPages.ts`; kept on the device under the person and forgotten when they sign out). With none kept, one way back to Today.
- **A page that isn't theirs, or is gone**, gets one sentence and one way back, which never says whether it exists.

### 8.5 Until step 3b: pages in each role's order

This was the order of the pages before the four spaces. It is gone; section 8.1 has what each role is offered now.

## 9. Components and their states

Every part has these states designed and tested where they apply: default, hover (pointer), pressed, focus-visible, chosen, not possible yet, waiting, error, empty, offline, long text (wraps; never clips meaning), right-to-left, light and dark, more contrast, less transparency and less motion.

The parts are in `apps/app/src/kit/parts`; `contract.ts` there says what each is for in a line. Those of a tile are section 15.6, those of the frame section 8. A page uses these and draws none of its own.

**Actions**

| Part | What it is |
|---|---|
| `Go` | The one action: orange, round at its ends, its words in ink. Never more than one on a screen: while an open panel has an orange action, the page's own stands back as an outline. A page with no clear next step has none. On a lead tile it may end in a dark round with an arrow |
| `Second` | The same size, for the other way: an outline on a paper or a panel, a soft patch on a tile |
| `Act` | A plain action: ink words, 600, with a line under them. Links are the same: no words are blue because they can be pressed |
| `Done` | What a press did, in the place of its button, with *Undo* |
| `Menu`, `Tool`, `Drop` | Small ways out of a button; a button that is one shape, whose name is heard and shows under a pointer; words that open a menu |
| `MessageButton`, `MessagePanel` | A drafted message: its title says whom it is written to, and every word is open to change. The button is named by what comes out of it. Almodeer sends nothing by itself |

- An action is 44 high on a desktop and a tablet, 50 on a phone, 52 on a lead tile; a small one 36 with a mouse. On a phone's lead tile the actions are as wide as the tile, one under the other.
- **Not possible yet** is `fill` with muted words, never a faded orange. It can still be reached, and says beside itself what is missing.
- **While it is answered** a button keeps its words, its width and its place. A small spinner turns at its side once that has taken half a second, and a second press does nothing.
- **What takes something away** says in its words what goes ("Remove Layla from the project?") and asks first where it can't be undone. It is ink, not red: red is for what is late.

**Choosing and writing**

| Part | What it is |
|---|---|
| `Answers` | Two to four answers of equal weight: in one frame where each says what it does, and in a panel; on a tile, answers that are only a word are soft patches of one size |
| `Choices`, `DayChoice` | Things to choose one from, each on a card of its own; one day of the next weeks |
| `Tries` | Changes that a drawing beside them bends to. Pressed again, one lets go |
| `Views`, `Filter`, `Either`, `Showing`, `Pills` | The ways to look at a page, as underlined words; the kinds of one list, with their counts, and none that holds nothing; two readings of one drawing; a phone's one control for all of these; in a panel, what a list can be narrowed by |
| `Toggle` | On or off, at once. The whole line is pressed, and the place of the knob says which it is |
| `Stepper` | Two rings, and the word between them |
| `Field`, `Reason` | A label over it, help or what is wrong under it, 48 high. The edge is `control`, `focus` while it is written in, and `late` where something is wrong, with a sign and words. What was typed always stays. A field that may be left empty says so in one word after its label, "Note (optional)" «ملاحظة (اختيارية)», which in Arabic takes the gender of what it names; never "if it helps" or "if you like". "Exceptions, if any" on an acceptance is kept, since whoever has one has to give it (`optionalWords.test.ts`) |
| `DayField` | A day typed as a person writes it, "24/3/2027" or "24 March 2027", in either script's digits. While it is typed the line under it says which day was read. The days of a ruler (`DayRuler`, section 14.4) are the other way to give one |
| `PickField` | One of many, where `Answers` and `Choices` have no room for all of them |
| `Writing` | A comment or a message. "@" offers the people of the project and "#" its records, in a list the arrows move through; Enter or Tab puts one in, and Escape closes the list |

**Records and tables**

| Part | What it is |
|---|---|
| `Rows`, `Row`, `DatedRow`, `CountRow` | One record a row, a line of 1 between them. The whole row is pressed; a source in its note keeps its own press. In a dated row the date stands first, in a column of its own |
| `Facts`, `Fact` | What is said about a thing, with a dot between two facts only while they share a line |
| `StonesKey` | What the stones mean, in the same stones, said once under a list or a tile's own, or at the end of a group's heading |
| `SourceLink`, `SourceCard`, `Quote` | Where the words before it stand, as a clause and a page. It opens the document's own words beside itself |
| `Unfolds`, `Locked` | What opens under its line; what only this person may see, folded each time its page opens, which never says what or how much is in it |
| `OpenList` | A list with one entry open beside it, or in its place on a phone |
| `FullTable` | The full table of a register, the budget, the responsibilities, the decisions. Its heading stays, and so does its first column while the rest slides under it. On a phone it is a list |
| `FootBar` | What waits for a decision at a tool's foot: what was changed or chosen, and the one action |
| A message of the conversation (`apps/app/src/conversation/Saying.tsx`) | What somebody wrote, in its own language and direction: the people it names set apart, the records it names as cards under it, its files, and what it became |
| `Question` | One question to another company, with the fact that makes it matter and its answers. An answered one stays where it is until the page is left |

- **A full table works from the keyboard.** Its rows are one Tab stop. Up and Down go from row to row, and along a row the arrows, which follow the reading direction, come to what can be changed there. Enter changes a cell in its place, F2 the row's name; Enter or Tab keeps it, Tab goes on to the next cell and Escape leaves it as it was. Space chooses a row, Shift with an arrow the next ones, Ctrl+A all that are shown, and Escape lets them go. With a pointer the first press comes to a cell and the second changes it. What was changed is said in one bar at the foot, with *Undo*.
- **A card of the Board** opens its task. It is moved by its menu, or pulled to a column.
- **A record's name is never lost:** it may take two lines before it is cut (section 4.2), and is heard whole.
- **Where a record came from** is a mark at the start of its line, Deputy's stone among them, named for screen readers and explained once by a key.

**What opens**

| Part | What it is |
|---|---|
| `Panel` | One at a time, at the end of the window: 420 wide on a desktop, beside the page, which stays in use; 460 on a tablet, over it. On a phone it is a sheet that can be pulled down to close it and up to the whole screen. It opens on its title, or on a desktop in the field it was opened to write in, and gives the keyboard back to what opened it. Its action stays in sight at its foot, over a fade |
| `ListPanel` | A drawing as a list: the same names and dates, all of them, in the drawing's order |
| The task, a person, a party, an entry | Panels or pages of these parts. A person's holds facts only: role and party, email with *Copy it* and *Message*, whether they can sign in, what they owe with what they last said of it, and, for those who plan the work, their next weeks. No score, no ranking, no count of what they have done |

**What is said**

| Part | What it is |
|---|---|
| A message at the window's foot (`apps/app/src/ui/Toast.tsx`) | A short confirmation, or what went wrong, three at most, with *Undo* where there is one. It stays at least 5 seconds, and as long as a pointer or the keyboard is on it. It is for what has no place of its own on the page: where a button is still there, `Done` stands in its place instead |
| `Loading` | Blocks the size of what is coming, after 300 ms, so nothing moves when it is there |
| `Coming`, `PageShape` | A page before it can be drawn. A press stays on the page it was made on until the next one can be drawn, for up to 300 ms; after that the grey has the page's own shape on the page's own ground, with its dark tile where it has one |
| `NotLoaded`, `NotSaved`, `NoConnection` | What went wrong, in the place of that part only and in ink, since nothing of the person's is late. It says which it is in plain words (`readErrorText`, `docs/architecture.md` section 7), and offers *Try again* only where that could help. Without a connection one line stands over every page for as long as it lasts |
| `ChangedMeanwhile` | Somebody else changed what was being edited: both values, as two choices, neither offered first |
| `NotShared` | The same words whether it doesn't exist or isn't theirs, so nothing leaks |
| `Empty`, `Nothing` | A page with nothing in it: what is missing, one line on what belongs there, and the one way to begin. A list with nothing in it: one line |
| Hover label | Section 8.2 |

**Deputy's work is told by its stone.** Whatever Deputy drafted has the stone before it, says that Deputy drafted it, and gives the source of each claim. The person records it in their own name.

**Gone with the old look:** the ink spotlight card and the bento grid (now the lead tile and the grid of sections 15.1 and 15.4), the status strip and the count chip (now the words and the views of a page), the stage ring (the path on Stages says it, section 14.4), and the sub-page row (section 8.1).

## 10. Accessibility (WCAG 2.2 AA)

- Contrast: 4.5:1 for text, 3:1 for large text and for control boundaries and meaningful graphics (section 3.3).
- Focus: a ring of 2 in `focus`, 3 where more contrast is asked for, visible and never obscured by sticky headers, or by Deputy's panel or any other that is open beside the page (2.4.11): the page slides towards the sidebar for a stop that a panel covers, stays there while the next stops are seen, and slides back for one that would be under the sidebar and when the panel closes (`apps/app/src/kit/frame/useAside.ts`). A pointer never moves it, and what scrolls sideways by itself, as the timeline and the board do, keeps its own way. Logical order, held in a sheet and returned to what opened it on close. Opening a menu moves focus into it: to the chosen item, else the first.
- Targets: 44 by 44 for touch; never below 24 by 24 for pointer (2.5.8).
- Dragging always has another way, such as a field, the keys or a menu (2.5.7).
- Screen readers: every control has a role and a name in both languages; Deputy's updates are announced politely; status stones are announced as their word.
- Text scales to 200% without loss; content reflows at 320 CSS pixels wide.
- Help is in the same place on every screen (3.2.6); information already given is not asked for again (3.3.7); sign-in uses Google or Microsoft with no puzzles (3.3.8).
- Language is set on every text run (`lang="ar"` or `lang="en"`), so screen readers switch voice.
- Every page has its own title in the interface language: the page, the project and the app's name ("Tasks · Qamar patient portal · Almodeer"), so history, open tabs and screen readers tell pages apart (2.4.2). A section's own page is named as the navigation names it; a page inside a section (a document, a meeting brief, a plan) by its heading ("Charter · Qamar patient portal · Almodeer").
- Automated checks (axe) run on every screen in the end-to-end suite; passes by hand with VoiceOver and NVDA are still to come (`status.md`).

## 11. Right-to-left

- Layout uses logical sides only (`start` and `end`, `marginStart`, `paddingEnd`, `borderStartWidth`), never left and right. A lint rule rejects `left`/`right` style keys in app code.
- On the web the document direction follows the language. On iOS and Android, switching language must also change the layout direction and reload the app, which the platform requires. That is not built yet: it comes with the native builds at the store release gate, and until then native layouts stay left to right (`status.md`, known gaps).
- Directional icons mirror (back, forward, carets, the sidebar); icons of real objects do not (clock, check mark, document, phone).
- The path, timelines and every drawing read in the language's direction: stages, time and progress run right to left in Arabic (section 14.5).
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
- **Counts read as counts.** "10 أيام · المتاح 5", never "10 من 5"; "الأقسام المكتوبة: 1 من 1"; a stage is "المرحلة" over "1 من 4", never "1/4", which reads as a quarter. Out of exactly two, Arabic says "of the two" ("واحد منهما في خطر"), so the wording for two is chosen from the total.
- **Source labels follow the reader.** A plan keeps the labels it was drafted with; a chip reads them back and shows them in the interface's language ("البند 2.1"), the document's title kept apart (`apps/app/src/plans/refLabel.ts`).
- **Dates in the plan grid** leave out the year when it is this year and write it in full otherwise ("10 يناير", "10 يناير 2028"); a milestone's length reads "مَعلَم" / "Milestone", never "0 يوم".

## 12. The screen review

Every screen answers these before it is called done (from the brief, section 8, and the additions to the brief, section 7):

1. What is this screen for, in one sentence?
2. What is the one thing the person should do next, and is it obvious in two seconds?
3. What can be removed?
4. Does it hold up with no data, too much data, slow network, Arabic, dark appearance and a screen reader?
5. Is every pixel aligned to the grid and every transition purposeful?
6. Cover the text with your hand: does the drawing alone tell you whether things are fine? If not, the drawing is made again (section 14).
7. On a page of tiles, do the rules of section 15.1 hold?

**Screenshot matrix.** An automated browser captures every screen at phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, in light and dark appearance: twelve images per screen (`apps/e2e/tests/screenshots.spec.ts`). Deputy's panel is closed. They are written to `docs/design-review/new-look/after/<screen>/<size>-<lang>-<appearance>.png`, or to `SHOTS_DIR`. `[pictures]` in a commit's message takes each screen on a desktop in English and light and on a phone in Arabic and dark, `[all pictures]` the whole matrix (`.github/workflows/pictures.yml`), and the pictures are kept with the run.

## 13. Icons

One family everywhere: **Phosphor** (MIT licence, as its licence file says: `apps/app/node_modules/phosphor-react-native/LICENSE`, checked on 7 December 2026), regular weight in the bars and the menus, and bold for the small arrows and carets beside words. They are drawn at 14 to 24 points and grow with the reader's text to 1.6 times. The space the person is in has the fill variant. In search, pages are told apart by shape: Documents is a stack of files and Charter and plans a clipboard. Apple's SF Symbols are not used, so the product carries no Apple artwork. `apps/app/src/ui/icons.ts` is the one list of those in use.

## 14. Showing data

The additions to the brief (section 7) ask that every page be easy to read at a glance: lists and text alone are not enough, and wherever a picture answers the question faster than words, the page uses one. This section is the visual language for it, under the access rules of section 14.5.

There are two sets of drawings now:
- **The app's own**, made with the new look: `apps/app/src/drawings`, from the marks and the geometry in `packages/charts/src/draw`. Every page draws with these.
- **The charts of reports and exports**, older: `packages/charts/src/*.ts` outside `draw`. A report, a register's export and the budget's export are drawn with these, and so is a report on its page in the app. The plan's PDF draws its own timeline (`apps/server/src/transfer/planExport.ts`). They share the colours' meaning and the reading direction with the first set, and not its marks.

### 14.1 The page pattern

The order of a page is section 15.1: what needs the person, then how things stand, then what can wait, with one thing a tile. It took the place of the older pattern of one sentence, one visual and at most three things under it.

What is left of that pattern is what still holds. A tile's words and its drawing come from the same figures, so they never disagree. Nothing is said twice: what a page's title says isn't said again in a tile, and a drawing never repeats the words beside it. A page where no picture answers faster than words, such as a document or a form, goes without one.

### 14.2 The shared visual language

Every value is in `packages/tokens`. A drawing sits on a solid ground: a tile, a paper, or a pane of glass that a panel is, where its labels have no ground of their own behind them.

**Four marks** (`marks` in `packages/tokens/src/page.ts`, `packages/charts/src/draw/marks.ts`). A drawing never makes a mark of its own.

| Mark | It is | How it says how things stand |
|---|---|---|
| Stone | How one thing stands | By its stance as well as its colour. Done lies flat and solid in ink; open lies flat in outline; at risk sits up, amber with its darker edge; late stands upright, red; a forecast is dashed; nothing known is a short line |
| Tick | A day | 6 from the next, 22 tall; a day to come shorter and grey, a day off shorter still. At most 45 in a row |
| Diamond | A milestone | Solid is met; an outline is promised or planned; four corners are a forecast; eight dots are the place it has left |
| Face | A person | In their side's colour (section 3.5), with their initials |

Beside them there are bars, 6 thick or 10, and lines: 5 for what is past its date, 4 for the pace so far, 2.25 for the plan, 1.5 for the contract, 1 for a month.

**Solid has happened, an outline is planned, dashed is a forecast.** This holds for every mark, bar and line. The contract's date is an upright line in ink.

**A drawing holds only so much** before it turns to words: twenty stones, eight rows (seven on a phone), seven of the contract's dates on one line. In a tile, `CountStones` counts up to a hundred (section 15.6).

**Words in a drawing.** Labels stand at their marks, with no legend unless a short key says it better. No line runs through a word and no word lies on another; `pnpm words` holds this (section 6.2). Months are named evenly. A label never turns on its side.

**Colour roles.** Neutral is the default. Colour appears only where something needs attention, and always with a word or a shape.

| Role | Token | Used for |
|---|---|---|
| What has happened, and the plan | `ink` | Done work, actual values, planned outlines, the contract's date |
| What stands back | `planned`, `mute` | Connectors, days to come, the trace of an old place; the words along an edge |
| Now | `today` | Today's line and its word. As a faint wash (`todayWash`: blue at 7% over the page in light, 9% in dark), the Schedule's rows under way today or starting today |
| Late | `late`, `lateInk` | Not done and past its due date, over its budget, a date passed with the item still open |
| At risk | `risk` with `riskEdge`, `riskInk` | Not late, and a reason holds: its owner said at risk, will miss or stuck, it lands after its due date, it is held up, or it is behind. In a person's weeks, the work over the days they have. As a faint wash (`notStartedWash`: amber at 11% in light, 8% in dark), the Schedule's rows that should have started and have not, and a milestone due today, each with its words in the row |
| Never in data | `accent` | Orange marks the main action and Deputy (section 2), so no data mark is orange, not even a figure Deputy drafted |

**The two attention words.** Amber is "at risk": work that is held up or behind. Red is "late": work that is late or missed. No third colour or word joins them. They are the two places of a commitment in trouble (`placeOf`, `docs/architecture.md` section 3.19), and each takes its own colour on every drawing (UX-46). For the sponsor only the dated reasons count (late in red; landing late, held up and behind in amber), because no mark from an owner's check-in reaches them (section 14.5). **Stuck** is kept for what a person said blocks them, on today's stand-up; no bar, count or sentence uses it for anything else.

**Green is not used in data marks.** Colour is for where something needs attention, and done work needs none, so it is ink. Green is the tone of what was agreed (section 15.2), never a bar or a stone. A side's colour (section 3.5) is on its faces, never the fill of a data mark.

**Contrast.** Every mark that carries meaning reaches 3:1 against what is next to it, in both appearances. The two washes for today are lighter than a chosen row's fill, and as far from the page as each other: about 1.1:1 in both appearances. Text on them keeps 4.5:1, checked in `packages/tokens/src/contrast.test.ts`, where the days past the contract, a row under the pointer and one that has just changed are held to it too. `fill` and `hair`, which do not reach 3:1, are used only for tracks and separating lines, whose meaning is also carried by words or position.

**The Schedule's timeline** (`packages/charts/src/draw/bench/gantt.ts`, UX-21, UX-46). One piece of work is one row, drawn the same on a desktop and on a phone:

| Mark | How it is drawn |
|---|---|
| A task to come | An outline in ink, 10 high; 6 where it is under 14 long, so it never reads as a ring |
| A task under way | The done part solid in ink, on the days it was done, in a grey outline of the planned days |
| A done task | Solid in ink on the days it really ran, with the planned days as a grey outline where they differ |
| A late task | Red from the end of its planned days to today, with "Late" in the row. The bar itself stays ink |
| A phase | A bracket, 2 thick: grey, and ink once it is done |
| A milestone | A diamond: solid once met, an outline until then |
| The contract's date for it | An upright line in ink; a date that only the plan gives it stands lower, in grey |
| *From today* | The same work with everything unfinished starting today, with dots from the place it has left |
| The saved baseline, when it is shown | A grey line under the bar |
| Links | Grey at 1.5, in ink for a chosen task. They run between rows and never through a word |
| Critical work, while the critical path is on | The outline heavier, and its links in ink at 2. Red is kept for late, on a phone too; this replaces UX-21's red |
| Today | A blue line |
| Work under way today | A faint wash of the today line's blue across its name and its days, or its whole row in the table and on a phone; it is said in words too. Work that starts today takes the same wash, with "Starts today" «تبدأ اليوم» |
| Work that should have started (0%, not started, its planned start past and nothing before it holding it up), and a milestone due today | A faint amber wash across its row, with "Should have started 1 Mar" «كان بدؤها مقررًا في 1 مارس» or "Due today" «الاستحقاق اليوم». Late work keeps its red alone, and work that waits says what for; neither takes a wash |

**In reports and exports** the older set keeps its own weights (`packages/charts/src/sizes.ts`), drawn in the light appearance's colours of `color.ts`:

| Mark | Weight | Colour |
|---|---|---|
| Gridlines | 0.5 | `line` |
| Baseline | 1 | `line` |
| Planned or forecast values | 2, dashed 4 3 | `inkMuted` |
| A fixed reference (the contract date, the budget) | 1.5 | `inkMuted` |
| Today | 1.5 | `link` |
| Connectors | 1; 1.5 on the longest chain | `inkMuted`; `ink` on the longest chain |
| A cell that needs attention | 2, inner edge | `red`, or `amber` with its #9A6700 line |

There a stacked bar's parts are square where they meet, with a 2 gap, and its ends are rounded to half its thickness, at most 6. A path between named steps is 8 thick, because it shows order and not an amount. Grid cells are `fill` with corners of 6. Milestones are 13 squares turned 45 degrees, points on a line are 8 dots. A label sits 4 from its mark, with 8 between lines of labels. What is measured is `ink`, what it is measured against `inkMuted`, and what remains `fill`. In the plan's PDF what remains is muted ink and what is done ink, critical work has an outline in ink where it is asked for, and red is what is past its due date.

### 14.3 One drawing per screen size

**A drawing changes its form by the width it is given itself**, not by the window: below its first step its narrowest form, from its last its widest. The reader's text size counts as width taken away, so at 200% a wide drawing takes a narrower form. A smaller form shows fewer things at full size, never the same things smaller.

The steps are each drawing's own (`forms` in `packages/tokens/src/page.ts`): go-live's line and the post at 600 and 960; the cascade and the wait at 480; the countdown at 600; two things compared at 600 and 1,000. A drawing in a tile follows the tile, whose size follows section 15.4.

**In exports** each chart has three drawings: under 600 the phone's, 600 to 899 the tablet's, 900 and above the desktop's (`drawingFor`). A page of A4 upright (640 of text at 96 to the inch) gets the tablet drawing; a slide (1144 of its 1280) gets the desktop drawing; one language's half of A4 across or of a slide gets the phone drawing (`CHART_WIDTH` in `apps/server/src/exports/reportCharts.ts`). The risk map there is 5 by 5, and 3 by 3 where five cells of 44 don't fit.

### 14.4 The visuals

**The app's own drawings.** Each is one sentence to a screen reader. The words for each are in `packages/i18n` (`chainWords.ts`, `slipWords.ts` and each page's own).

| Question | Drawing | Where |
|---|---|---|
| Will we go live on time? | `SlipLine`: one line from the start to today, which parts there. Solid ink is what has happened; dotted is the plan if the rest goes to plan; dashed is the pace so far, red past the contract. The contract's dates stand on it as diamonds | Plan's home. `GoLiveLine`, the same made small, in the sidebar, at a phone's head and in the project menu |
| How do time, money and work stand to what we promised? | `Post`: the promise is one upright line, and each is a lane measured as a share of its own. Solid is what is used; where it lands is drawn wherever it falls, red only past the line | Report's home |
| Which of the contract's dates slip? | `Slips`: each promised day, the day it lands and the red between them, on one calendar | Health's *Schedule* area |
| When does each project finish? | `Finishes`: a row a project on one calendar | Projects, Today over all projects |
| What holds up what? | `Chain`: who has it, what is late, and what stands behind it, in the order of what each holds up | Tasks, *Mine* |
| What does an answer do to a promised date? | `Wait`: if it comes in time, and if it takes as long as last time | Commitments, an entry |
| What would a change move? | `Cascade` and `HowFar`: the work behind a date and the contract's dates, now and then; trying another moves the marks and nothing else. `Changes`, `Offers`, `RoomLine`, `ShortSlip`: the same for what could be tried | The Rehearsal room, *What if…* |
| How long is there? | `Countdown`: a tick a day from today to a date, days off lowest. `TwoWaits`: the days left over what it took last time | Decisions, Stakeholders, an entry, Today |
| How long has it been quiet? | `Silence` and `LastWord`: a tick a day. A wait is red only past the day it was needed; nobody is late by not writing | Not heard yet, a task, Stakeholders |
| When did the first sign come? | `Signs`, against the date each time | A review |
| What is due when? | `Months`: every commitment as a stone in its month, with today between what was due and what is to come | Run's home; the costs of the budget |
| What does each side owe? | `Sides`: both on one line of time | A party's page and their Today |
| What does it go through? | `Steps`: side by side along one line, or under each other | A task, a request, a party's Today |
| Which day? | `DayRuler`: a date given by pulling, a press, the keys, its two buttons or by typing it; no day before tomorrow. `Given`: a day somebody just gave, counted from today, in ink because it is their estimate | Wherever a date is given |
| How bad is a risk? | `RatingSquare`, `RatingPick`: five by five places, and the words beside them | An entry |
| Which risks matter most? | The map of the full table: likelihood rises, impact grows in the reading direction, and a dashed line goes round the places where a risk needs attention. Each risk stands in its place by its name; where a place is too narrow for names it holds numbers, named under it | Risks and issues, full table |
| Who must I manage closely? | `Standing`: everybody by influence and interest, each part of it one way to deal with someone: *Manage closely* «إدارتهم عن كثب», *Keep satisfied* «الحفاظ على رضاهم», *Keep informed* «إبقاؤهم على اطّلاع», *Watch* «متابعتهم» (`docs/spaces-and-registers.md` section 6.3) | Stakeholders |
| Who has too much? | A person's weeks: a block a week, as tall as its days of planned work, under a line at the days they have. What is over the line is amber, heavier and hatched, and never red: how much work somebody has isn't a date that was missed. The words are "5 of 5 working days"; the days a person can work are never called free, and it never scores a person | Tasks, *Workload* |
| Is confidence falling? | A count a week of the commitments their owners say are at risk or will miss, never by person. With check-ins in fewer than three weeks nothing is drawn, and the words say so | Commitments, for the managers |
| Where are we on the path? | Below | Stages |
| Is the project healthy? | A tile an area, the worst first: governance, scope, schedule, finance, stakeholders, resources and risk, with a stone for each of its checks and one line for how they stand | Health |
| Where does the money stand? | `TrackBars` and `SumBar` (section 15.6), `BudgetBar` for the forecast, `LineBar` and `OverBar` for a line and what is over it, in red, `WorthBars` for what was spent against the worth of the work done | Budget, Health, Run's home |
| What was signed, and when is it paid? | `Terms`: the contract's dates over one line and the fee under it, each share joined to the date that releases it. A date carries the short name of what is due, in at most two rows over the line, and no word crosses another date's stem: one without that room keeps its day alone, and its whole name is in the list. `DatesLine` while its dates are being written, `PayTerm` for the days to pay | Contract, a new project, a payment's paper |
| Is it delivering what it was for? | `Tracks`: several benefits on one scale, the share of the way from where each stood to its target, an upright line. `Values`: one benefit period by period from zero, with its target across it. Nothing is drawn that nobody recorded | Benefits |
| How does a sprint or the flow go? | A brick a point, solid once done; a bar a day in flow; what a sprint can hold; a release at the pace so far (`packages/charts/src/draw/bench`, `docs/delivery-and-agile.md`) | Sprint, Flow, Backlog, releases |
| When does everything happen? | The Schedule's timeline (section 14.2) | Schedule |
| Who answers for what? | The deliverables as a list, those to settle first, each with the face and the name of whoever answers for it; nobody is an outlined circle and *Choose*, never red, since nothing is late. The matrix, A, R, C or I in a cell, is its full table | People, *Who does what* |

The tiles' own small drawings, such as `CountStones`, `PinGrid` and `MoveBars`, are section 15.6.

**The path on Stages.** The four stages in the reading direction, Starting up «الانطلاق», Planning «التخطيط», Delivering «التسليم» and Closing «الإغلاق», in four equal lengths, because it shows order and not time. *Keeping on course* «الحفاظ على المسار» runs under the middle two, because monitoring runs alongside them rather than after (`docs/pmi-alignment.md` section 2.2). A stone for each check stands under its stage, solid once it is ready. Where it is narrow the path stands up. It took the place of the stage ring everywhere.

**The Arabic name of Delivering, decided.** Engineering decided this under the owner's delegation of 6 December 2026, as it decided E11. The stage was «التنفيذ», the word E11 chose for the Run space and the one in the task state «قيد التنفيذ». One word for a space and a stage would make Run read as a stage, which the additions rule out. «الإنجاز» was rejected: on its own it reads as completion or achievement, and it is the word of the percent-complete field «نسبة الإنجاز». «التسليم» is chosen. It says what "Delivering" says; this is the stage in which deliveries are made and accepted, which step 3a calls «تسليم»; and the Stages page already says «منذ بدء التسليم» for "from delivery on". Handover stays in Closing as «إتمام التسليم», which reads as the end of that delivery. It is decision E23 in `docs/prd.md` section 2.2.

**The sponsor's home** is a page of tiles: what waits for their decision, one in hand at a time; how the project stands against what was promised, which is its status and why, when it goes live and what it costs; then the contract's other dates, the three risks that matter most, and what changed since they last looked. The managers read the same page as Report → *What the sponsor sees*, where the one thing they change is the note beside the status. A sponsor of several projects has Today over all of them (`docs/one-today.md`, `docs/reports-and-sponsor.md`).

**Projects, the portfolio** «المشاريع» (Organisation → Projects: which projects need attention, and when does each finish? `docs/closure-and-portfolio.md` sections 6.2 and 6.3)
- **A page of tiles** in the one order: the projects that need attention (off track, at risk, late work, a contract date they will pass, no project manager), the worst as the dark tile with its days late and the one orange action; then "When each project finishes"; then what stands open.
- **When each project finishes** is the sponsor's calendar of projects: a row a project, its work so far as an ink bar to today, a diamond at its contract date, and where it is heading at the pace so far, dashed in red past that date; one that went live is drawn to that day. Its words say the same: "8 December, 99 days late at the pace so far". On a phone the words stand under each bar. "Show as a list" gives the rows in words.
- **Late work, decisions and risks** are a count each with the projects they are in. Late work says how much of it only waits for earlier work, and draws its commitments as stones: late in red, at risk in amber, done in ink. Counted from dates alone, never from a check-in, and they open no commitment, because the leaders read none of a project they hold no role on. The arrow opens the same counts project by project, as a table.
- **One project** has the same order: how late and whom to ask; where it is heading, its management stage and what of the money leaders read (spent, the worth of the work done, the forecast, which says that it stands without the budget: E126); then registers, decisions, benefits and closure, as counts.

**In reports and exports** (section 14.2 has their weights). Each answers one question for one page or file:

| Chart | How it is drawn | Where |
|---|---|---|
| Finish forecast | One time axis: the contract's date as a line, the forecast as a band from its earliest to its latest date, the likely date as a dot. The part past the contract is amber, or red with the dot when the likely date itself is past it | Reports |
| Milestones | Diamonds on one time axis with today and the contract's date. Labels take up to four rows; a name wraps, and is never cut | Reports |
| Budget against work done | What was spent in ink and the worth of the work done in muted ink, on one scale to the budget, with the forecast dashed; what is over the budget red | Reports, the budget's export |
| Budget lines | A bar a line: spent in ink, its budget a mark, the work done a tick, the part over it red | The budget's export |
| Risk map | Likelihood by impact, each cell with its count. An edge on a cell means it needs attention and says why: "Incomplete" «غير مكتمل» in amber for a risk with no owner or no response, "Overdue" «فات موعده» in red for one past its review | Reports, the risk register |
| Stakeholder map | Influence by interest in four quarters, people as dots with initials; for the project's own managers only | The stakeholder register |
| Lanes | One row an audience, each message a dot on its date | The communication plan |
| Step tracks | Four steps a deliverable, done ones as ink dots joined in ink | The quality register |
| Bars in parts | One bar a subject, its parts 2 apart and labelled. On the change log a signed change is `ink`, a request settled with the contract as it stands `inkMuted`, and one not settled yet `fill` | The RAID log and its parts, the change log |
| Date lines | A dot on each date, filled once it is settled and an open ring until then, red with "Late" once it has passed | Assumptions, lessons, the decision log |
| Benefit links | Benefits and the deliverables they rest on in two columns, joined | The benefits register |
| Burndown, done per sprint, a release's progress | `docs/delivery-and-agile.md` section 12 | Reports |

The drawings of meetings, which are not built, are in `docs/meetings-and-minutes.md`.

**Gone with the old look:** the Today ring, the health rings, the stage ring, the work bar, the register visuals over each page and the reports' timeline. The questions they answered are answered by the tiles and the drawings above.

### 14.5 Rules for every visual

- **The words beside it are the answer** ("8 December, 99 days late at the pace so far"), never a label ("Work chart"). On a page of tiles they are the tile's own figure or line; a chart in a report has them as its title. A drawing adds what the words don't say (section 14.1).
- **What is drawn can be opened.** A part that stands for a record opens it, and the whole can be had as a list where it holds more than the page says. On touch the hit area is at least 44 by 44, larger than the mark where needed; where two marks stand closer than that, each answers half way to the other.
- **Colour is never the only signal.** Every coloured mark also has a word, a shape or a position: a late stone stands up, a wait past its day says so, the corner of the risk map is found by its axes' words.
- **No pie charts, rings, 3D charts, needle gauges or decoration** (section 15.8). Stones, ticks, diamonds, bars and lines only.
- **Redraw, never shrink** (section 14.3).
- **Label directly.** Values and names sit on or beside their marks. A short key stands under a drawing whose stones mean more than one thing. Where a label cannot fit, the mark carries a number and the name goes in the list below.
- **Marks are drawn in place.** Nothing grows from nothing as a page opens, because that would show a change that did not happen. When a value changes while the page is open, its mark goes from where it was to where it is, by the spring of section 7, while its words change; the change is said once it has settled (`drawings/told.ts`). With less motion it is at once what it is. What changed since the reader last looked is said in words.
- **A text equivalent.** To a screen reader a drawing is one sentence that says what it shows. A drawing with more in it than its sentence says opens as a list with the same names and dates, all of them, in the drawing's order ("Show as a list" «عرضها كقائمة», `ListPanel`).
- **Right to left.** Time, progress and order run in the reading direction, so timelines and progress run right to left in Arabic. Upward stays upward. Dates and amounts inside labels stay left to right (section 11).
- **Numerals follow the person's setting**: Western digits by default, Eastern Arabic as a per-person setting (section 4.2).
- **Designed states.** Loading holds the shape of what comes. Empty says in words what will be there and how. With too little data the drawing is not made: the sentence says what is missing ("Too early to forecast: {reason}"), and nothing misleading is drawn. Errors and offline follow section 9.
- **Only what the reader may read.** A drawing shows only confirmed entries that the reader may read, under the same access rules as its list (`docs/spaces-and-registers.md` section 16). Drafts are never drawn, in the app or in an export. A drawing in an export for a party outside the organisation has only entries marked safe to share outside. These hold even where the rest of the page is shown:
  - What waits for a person on Today is their own: never in a report, an export, readiness, health, the portfolio or the sponsor's home.
  - The workload is never exported and never on the sponsor's home, and a team member sees only their own row.
  - Stakeholder engagement and attitude are for the project manager and co-manager only, and the stakeholder map has no export for another party.
  - Readiness is hidden from client and vendor representatives: they see the path alone, with no readiness beside the stages (UX-02).
  - The sponsor's home, and What the sponsor sees, draw no one's confidence, no people prompt, nothing of the private review and nothing of Health (`docs/prd.md` section 3.2). Wherever the sponsor reads commitments, a commitment at risk shows them its dated reasons only: overdue, lands late and behind.
  - Health is for the project manager and co-manager only, and is in no report or export, because some checks count data only the managers read (decision E30; `docs/reports-and-sponsor.md` sections 5 and 19). So is the count of what owners say (E39).

### 14.6 One chart set, drawn by our own code

The additions ask for each platform's native charting where it meets this standard. Engineering decided instead, under the owner's delegation of 6 December 2026, that our own code draws every chart: `react-native-svg` in the app, and SVG made by the server for PDF, Word and PowerPoint (decision E12 in `docs/prd.md`). The reasons still hold:
- Our code controls right to left: the direction of time and progress, and where labels sit.
- Desktop web, the daily reference (decision E2), has no native charting.
- A chart can look the same in the app, PDF, Word and PowerPoint only when one piece of code draws it.

**What is one, and what is not.** A report's charts are one drawing: its page in the app and its files are made by the same code from the same data, in the colours of the sheet they stand on. The app's pages draw with the newer set (section 14), so a register's or the budget's export doesn't look like the page it was made from, though its figures and its words are the same.

**The package.** `packages/charts` (`docs/architecture.md`) lays out each drawing from plain data and the tokens, given its width, language and the reader's text size. It takes nothing from the app, and every figure comes to it worked out.

**How each export carries it.**
- **PDF.** The SVG is placed in the page that Chromium prints (`docs/plan-set.md` section 8), with its labels as text in the bundled fonts, which the PDF embeds.
- **Word and PowerPoint.** Each visual without Arabic in it is embedded as SVG with a PNG fallback, because the `docx` library, which writes Word files that have no organisation template, refuses an SVG image without one: its SVG image type requires a `fallback` (`apps/server/node_modules/docx/dist/index.d.ts`, `docx` 9.16.2). Our own code, which fills organisation templates and every PowerPoint file (`docs/architecture.md` section 2), embeds the same pair, so every Word and PowerPoint file carries each visual the same way. The PNG is rendered from the same SVG by the Chromium already used for PDFs, at twice the size at which it is placed.
- **A visual with Arabic in it** goes into Word and PowerPoint as its PNG alone, at three times the size at which it is placed (288 dots to the inch, and a pixel for a pixel on a slide shown in 4K). The program that opens the file sets the SVG's letters itself, from the fonts it has, and not every one joins Arabic letters and runs them from the right: LibreOffice sets them backwards. The PNG is drawn with the bundled faces (Inter and IBM Plex Sans Arabic, the files the app ships).
- **Alternative text.** Every embedded visual carries its text equivalent (section 14.5) as its alternative text, because a picture's labels cannot be read aloud or searched.

## 15. Pages of tiles

The settled look of a **brief page**, one that says how things stand and what to do next: Today, a space's home, Health, Commitments, the budget. **Every other page wears the same dress:** the same ground, the same edges and the same head, so going from one page to another moves nothing. How much of it is tiles depends on what the page is for (section 15.7). A **workbench** (the Schedule, a table, the Board) and **paper** (a contract, a document) keep their calmer layout, because people work and read there. The parts are in `apps/app/src/kit/tiles`, their colours, sizes and letters in `packages/tokens/src/tiles.ts`, their geometry in `packages/charts/src/draw/tile`. The page they add up to, with the sample project's own figures, is the story `look-today/page` in `apps/e2e/sheet`; each part by itself, with little, with much and with nothing in it, is in `look-parts/`.

### 15.1 Easy to follow comes first

These bind every page, in both appearances, before anything about its looks:

1. **One order:** what needs the person, then how things stand, then what can wait. A plain heading starts each group.
2. **One thing a tile.** One name, one number or one sentence, one drawing. If a tile needs a second explanation, that belongs on its own page behind the round arrow.
3. **At most nine tiles on a page,** fewer when fewer will do. Pace is on Health and the fee is on Contract, not on Today. On a manager's Today where more than four things wait, those that have no tile are one line each in a tenth: more to do never means more tiles.
4. **A drawing explains itself** in the words beside it or in a short key under it. If a person has to work it out, use a simpler drawing.
5. **Words:** 15 points for text, 17 for a tile's name, never under 13 (12 only for tab names, key hints and initials). No light weight under 40 points.
6. **One dark tile and one orange action a page.** On Today it holds the one thing in hand. On a phone, where it stands first, its place has one height for all of them, so that the orange button lies under the thumb each time; under something else, such as an announcement, and on anything wider the tile is as high as what it says and what stands beside it, and never dark and empty in the middle. What is answered leaves it, and the next thing grows into it (`docs/one-today.md` section 5.3).
   - No tile is ever drawn empty, and what stays never fades: only what was answered goes. What stays travels to its new place with its words, and what is new comes in where it will stand.
   - Whatever moves is one box in every frame. It has one ground, up to all four of its edges at every size, and turns from light to dark, or back, once and as a whole in the first third of its way. Its words lie inside it: those that both looks have go with it, and those that have no room yet come when it has its size. No word is cut at an edge, stands on two grounds or is read through another.
   - It goes the shortest way: straight, or round the corner of the dark tile, first along the one side and then along the other. One that would still have to cross another comes up in its own place instead, and what goes from over it uncovers it, with an edge to be told by. What leaves stays until what comes lies over it. So something always stands round the dark tile, and never all of it goes at once.
   - A box and its words are moved by one clock, in the same frame (`kit/frame/inStep.ts`). A browser moves some things by itself and others with the page, and on a page that is busy the two drift apart: words would then stand outside their box. One slow frame counts for 50 ms at most, so a busy page shows a shorter film and never a jump.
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

A page is as wide as its window allows, to 1600, which fills a window of 1920. It starts where the pages start that fill their window, so that going from Plan to the Schedule moves nothing. Tiles and drawings take that room and lines of words don't: a sentence ends at 720. A row goes to its tile's edge, where its figure, its face or its caret stands, and its hairline leads the eye there. A paper, a text and a tool that fills its window keep their own widths. A paper starts at the edge its page's name starts at, and stands in the middle of its row, with its outline and its notes, once 200 or more would be left empty beside them. Its tiles stand by the width they really get, not by the window's: twelve columns from 900, six from 560, a phone's two below. The reader's text size counts as width taken away, so at 200% a desktop's page stands as a tablet's does.

| Size | Of twelve | Of six | On a phone |
|---|---|---|---|
| `lead`, then `beside` | 7 and 5 | a row each | a row each |
| `half` | 6 | 3 | a row |
| `third` | 4, at least 246 high | 3, the last one across | a row |
| `small` | 3 | 3 | two to a row, one once letters are 1.3 times their size |
| `full` | 12 | 6 | a row |

They stand in the order they are read, and a row that isn't full is filled by the tiles in it, so there is never a hole. Tiles in a row share a height. On Today the first thing that is as high as the one in hand stands beside it, or the first two that take little room, one over the other; the rest stand under both, in their order. A tile is 28 round, 24 inside, whichever it is, and 14 from the next; on a phone 26, 20 and 10. A card inside one is 22 round.

### 15.5 Letters and numerals

| Style | Latin | Arabic | Use |
|---|---|---|---|
| `lead` | 28 / 33 (phone 24 / 28) | 28 / 39 (23 / 32) | The page's own line, and the sentence beside the lead figure |
| `title` | 21 / 27 (20 / 25) | 21 / 31 (20 / 29) | A group's heading, a question to answer |
| `name` | 17 / 22 | 17 / 26 | A tile's name |
| `body` | 15 / 21 | 15 / 24 | Text |
| `note` | 14 / 20 | 14 / 22 | Quieter text |
| `small` | 13 / 18 | 13 / 21 | The least |

**A figure is large and light:** Inter 300 at 104 points on the lead tile (88 on a phone, 72 in a window under 600 high), 60 for a tile's one number, 44 for a sum. In dark it is 400, because thin white strokes on black are hard to read, and under 40 points it is never lighter than 400. A sum is in full ink to its last digit, with its currency small beside it, on the side the language says it: "SAR 960,000", «960,000 ريال». The digits always stand in a left-to-right box of their own: inside an Arabic line the browser drops their letter spacing. A figure grows to 1.3 times with the reader's text, and the words beside it grow all the way. It is never wider than its tile: a long sum on a narrow phone with large text is drawn as large as it fits.

### 15.6 The parts

| Part | What it is |
|---|---|
| `TilePage`, `PageHead`, `GroupHeading` | The page, the line at its head (on Today with the day and its month in a round, and the weekday in the line under the title on every size), and the heading that starts a group. The question field at the head opens Deputy; on a phone Deputy's own button is beside the tab bar, so the field isn't there |
| `Tile`, `TileStack` | A name, one quieter line, a face where it is somebody's, and the round arrow that opens its page. `TileStack` puts tiles one under the other beside a taller one |
| `LeadLine`, `LateRows`, `LeadFoot` | The lead tile: a figure and the sentence it begins (under it where the figure is a sum), one or two late things in plain rows, one line of faces or of words, which may be the way to all of them (`behind.open`: a caret stands at its end, and its words are heard after the line's own), the orange action and a quiet one. What the action did (`done`) has a line of its own over the buttons that are left, and so has whoever it doesn't reach (`apart`), so the buttons stay in their row |
| `Figure`, `FigureLine` | A tile's one number, and what it counts beside it with one quieter line (section 15.5) |
| `CardStack` | Several of the same thing. The front card is answered in place; an answer brings the next one forward, with the keyboard on it and *Undo* beside what was recorded. A press on a card behind brings it to the front, and so does a thumb that takes the front card aside. The answer that was pressed is lit while it is on its way (`chosen`). Three show, however many there are |
| `CountStones` | A stone for each thing, by how it stands, the same stones as in a list, with a key in them, or with the one sentence they add up to in its place (`tells`): fourteen to a row, twenty once there are more than 56, and twice as many in a wide tile. Past a hundred nobody counts, and they are one bar in parts |
| `TrackBars`, `SumBar` | Bars on a track, two beside each other in a tile of 720 or more, each opening its own sheet where it has one; one sum in its parts, with what is not used hatched |
| `Coming` | The page while what it shows is on its way, in the places its tiles will have, or what went wrong and the way to try again |
| `PinGrid` | Days pinned on a grid of months, the late stretch hatched. Time runs from right to left in Arabic |
| `MoveBars` | Tasks where they stood and where they go, the ones that hold the rest in ink. It is as wide as its tile and takes all the height that is left in it |
| `Sides` | What a tile says, and what there is to do about it under it. In a tile that has a row to itself the two stand side by side, so its end isn't empty and it is as low as its words |
| `DayCards` | What comes next, a card a day: three in a row on a wide tile, a row each with its day before its name on a narrower one, a column on a phone |
| `CountList` | When there is time: undated work as a short list of numbers, each with its way in |
| `AnswerPills`, `TileActs`, `ChosenChip` | One question answered on its own tile; a tile's own actions, at its foot; what was chosen or accepted, in green with a tick |
| `WithDrawing` | Words with a small drawing beside them, or under them where the tile is narrow |
| `PageTiles`, `FootLinks` | A space's pages on a phone, on its home (section 8.3); the quiet ways on at a page's foot |
| `BeginTile` | The one tile of a page with nothing on it yet: what is missing, what belongs there, and the way to begin |

Every drawing is one sentence to a screen reader, and that sentence says what the drawing says. Whatever is pressed is 44 or more, the round arrow too, whose round is 36. Each part says in words when it has nothing to show, and keeps its place.

**With more contrast asked for** every tile, card and quiet button has a line of 3:1 round it and the lights are gone. **With less transparency** the lights are gone and nothing else changes, since nothing on the page is glass.

### 15.7 Every other page

One place works out where a page starts and ends across its window (`kit/tiles/useEdges.ts`), one draws its ground (`kit/PageGround.tsx`) and one says how much room its head has (`useHeadRoom`). No page writes these itself, and no part of a page runs from one side of the window to the other.

| Page | On the ground | On tiles |
|---|---|---|
| `TilePage`: Today, the homes of Plan, Run and Report, Stages, Scope and quality, a benefit, Commitments, Budget, Health and its areas, the list of reports, Projects and a project there | The line at its head (`PageHead`) and the groups' headings | Everything else (sections 15.1 to 15.6) |
| `Brief` with `Band`: Contract and its facts, Charter and plans, People, Stakeholders, Documents, a change request, Decisions and a decision, the Rehearsal room, Not heard yet, the brief for a call, a review, Knowledge and a lesson, a party, the closure packs, the archive | Its large thing, in `lead`; under it one quiet line that begins with the page's name; the ways to look at the page; an action that has nothing else to stand with | `first`: whatever is drawn, listed or asked under the large thing, with its action. Then each `Band` is a tile |
| `Workbench`: Schedule, Tasks, the sprint pages, Flow, *What if…*, every full table, Settings, the organisation's pages, Conversation | Its line: the name in `lead`, how many, the views and the tools | One solid tile with the whole tool on it. It scrolls inside where the tool is a surface, and grows with it where the page scrolls (`flow`) |
| `OpenList`: Risks and issues | The page's name (`head`), the filter and the list | The open entry |
| `Paper`: a report, a plan, the contract's words, a pack, a file, what goes to somebody outside | Its line at the head, the outline and the notes beside the sheet | None. The sheet has square corners and the letters of a document |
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
