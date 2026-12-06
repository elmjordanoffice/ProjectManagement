# Almodeer: design system

Version 2, 5 December 2026. Version 2 is the "lit canvas" redesign the owner asked for after Phase 0 (section 2.1). This applies the Almodeer brand (`brand/BRAND.md`, `brand/tokens.css`) to the product. It does not change the brand. Where a brand colour fails contrast in a particular use, section 3.3 says so and proposes the nearest compliant shade for that use only, for the owner to approve.

Tokens live in `packages/tokens` as TypeScript and are the only source of colour, type, space, radius, elevation, material and motion values in the app and the exports. No component hard-codes a value.

## 1. What we take from Apple's guidelines

Read on 5 December 2026: the Human Interface Guidelines (foundations, materials, layout, typography, motion, accessibility, tab bars, sheets, sidebars) and Apple's Liquid Glass documentation, through the HIG pages and Apple's developer articles on adopting the new design.

| Guideline | What Almodeer does |
|---|---|
| Liquid Glass is for the navigation and control layer that floats above content, never for content itself | Glass appears only on the floating sidebar, the tab bar, popovers, menus, the command palette and the Deputy panel. Lists, cards, plans and passages are solid cards |
| Never stack glass on glass | A sheet over a glass toolbar dims the content beneath and the toolbar becomes solid while the sheet is up. A menu inside a sheet uses a solid elevated surface |
| Regular glass is the default; clear glass only over rich media; tint sparingly to signal a primary action | We use the regular variant everywhere. There is no rich media under our controls, so clear glass is not used. Tint is reserved for Deputy's own button |
| Corners are concentric with their container | One radius scale and a concentric rule (section 5) |
| System type styles with Dynamic Type | A seven-size scale that maps to the iOS styles, and all text scales to 200% (section 4) |
| Tab bars: up to five tabs for navigation; search can sit as a separate trailing item; an accessory can sit above the bar | Four tabs. The Deputy button is discussed in section 8.2, because the brief's centre button departs from this guidance |
| Sheets use detents and can be dismissed by dragging | Phone sheets have medium and large detents and a grabber; desktop uses side panels and dialogs instead |
| Honour Reduce Transparency, Increase Contrast and Reduce Motion with designed alternatives | Every material and animation has a designed alternative (sections 6 and 7) |
| Minimum 44 by 44 point hit targets | All touch targets are at least 44 by 44; desktop pointer targets at least 32 high with 44 wide hit areas where space allows, never below WCAG's 24 |
| SF fonts are licensed for Apple platforms only | The system font is used where the system provides it. We ship no Apple fonts on Android or the web |
| App icons are layered for light, dark, clear and tinted appearances | The brand already supplies light, dark and tinted icons (`brand/logo/`). The layered Icon Composer file is produced at the store release gate |

## 2. Principles in practice

1. **One thing per screen.** Every screen passes the review in section 12 before it ships. The one thing is the ink spotlight card where a screen has a next step.
2. **Content is solid, controls float.** If something is not a control, it is not glass. Content sits on solid cards; navigation floats on glass above a softly lit canvas.
3. **Light behind, never on.** Colour and light live in the canvas behind the interface (section 6.4), never behind text that has to be read.
4. **Orange means Deputy.** The brand orange marks the AI and nothing else, including the canvas: its orange light sits only where Deputy lives. Primary actions are ink pills, links and focus are blue, status uses small coloured stones always next to a word.
5. **Strong type, quiet chrome.** Hierarchy comes from size, weight and space. Page titles use the display style in Inter.
6. **Colour tells things apart, never status.** Projects and parties carry identity colours (section 3.5); status keeps its stones and words.
7. **Every state is designed.** Empty, loading, partial, error, offline, success, disabled, long text and right-to-left (section 9).

### 2.1 Why version 2

After Phase 0 the owner found the interface "boring" and pointed to a frosted-glass floating sidebar as the direction. Version 2 follows that direction and was checked against current practice: Linear's 2026 refresh and its liquid-glass work, Apple's Liquid Glass overview, and 2026 dashboard surveys (Muzli, SaaSFrame, Kitbase), which all favour floating translucent navigation, bento grids of solid cards, one strong focal card and restrained colour.

The brief lists glass, blur, gradients and shadow used as decoration, or anywhere they reduce legibility, among the things not to do. Version 2 uses more of all three than version 1, at the owner's request, under these limits:
- Glass is only on the navigation and control layer, never under content.
- Every text colour on glass or on the canvas is measured over the worst point beneath it, and the build fails below 4.5:1 (`packages/tokens/src/contrast.test.ts`).
- Under Reduce Transparency or Increase Contrast the glass and the canvas light become solid, and under Reduce Motion nothing drifts or fades in.

## 3. Colour

### 3.1 Neutrals and roles

| Role | Light | Dark | Use |
|---|---|---|---|
| `bg` | #FFFFFF | #000000 | Window background |
| `surface` | #F5F5F7 | #1C1C1E | Grouped background, sidebar, panels |
| `raised` | #FFFFFF | #2C2C2E | Cards and rows on `surface` |
| `fill` | #E8E8ED | #2C2C2E | Pressed and selected rows, segmented control track, input fill |
| `ink` | #1D1D1F | #F5F5F7 | Primary text and icons |
| `ink-muted` | #636366 (proposed, section 3.3) | #A1A1A6 | Secondary text on every surface, the canvas and glass |
| `line` | #D2D2D7 | #38383A | Hairlines (decorative separators only; never the only boundary of a control) |
| `button` | #1D1D1F | #F5F5F7 | Primary button fill (the ink pill) |
| `on-button` | #FFFFFF | #1D1D1F | Primary button label |
| `on-button-muted` | #A1A1A6 | #636366 | Secondary text on the ink spotlight |
| `canvas` | #F2F2F5 | #0A0A0C | The lit canvas behind everything (section 6.4) |
| `card` | #FFFFFF | #161618 | Content cards on the canvas |
| `card-edge` | rgba(29,29,31,.07) | rgba(255,255,255,.07) | The hairline that separates a card from the canvas |
| `glass-hover`, `glass-selected` | rgba(29,29,31,.05), rgba(255,255,255,.92) | rgba(255,255,255,.06), rgba(255,255,255,.11) | Rows on floating glass |

Dark appearance expresses depth with lighter surfaces: `bg` (#000000), then `surface` (#1C1C1E), then `raised` (#2C2C2E). Text-bearing surfaces stop at #2C2C2E, because muted text loses contrast above it (#A1A1A6 on #3A3A3C is 4.41:1).

### 3.2 Accent and status

| Token | Value | Use |
|---|---|---|
| `deputy` | #FF5F1A | Deputy's mark, button fill and glow edge. Fills only, never text |
| `deputy-ink` | #C2410C light, #FF7A3D dark | Orange text, only for Deputy's name and links inside Deputy's own messages |
| `deputy-glow` | #FFB23F → #FF5F1A → #F2386B | The edge of a Deputy card and Deputy's button. Nowhere else |
| `link` | see 3.3 | Links and the focus ring |
| `green` | #1E9E4A | On track, done (stone) |
| `amber` | #E8A100 | At risk (stone, fills only) |
| `red` | #D92D3A | Blocked, destructive (stone, destructive button fill) |

Status colour is never the only signal: every stone has a word beside it ("At risk"), and every state that matters has an icon or text change as well.

### 3.3 Contrast findings and proposed shades (for owner approval)

Every text pairing was measured (WCAG 2.2 relative luminance). These brand uses fail, and each has a proposed shade for that use only. Until the owner decides, the product uses the proposed shade, and `docs/status.md` lists the decision as open.

| Use | Brand value | Measured | Proposed for this use | Measured |
|---|---|---|---|---|
| Link text on `surface` (light) | #0071E3 | 4.31:1 on #F5F5F7 | #0066CC for all blue text on light grounds (fills, focus ring and buttons keep #0071E3) | 5.11:1 on #F5F5F7, 5.57:1 on white |
| Muted text in light appearance (version 2): on the canvas where its light is strongest, on floating glass, and on `fill` | #6E6E73 (graphite) | 3.89:1 on the canvas at its strongest light; 4.15:1 on #E8E8ED | #636366 for all muted text in light appearance (graphite stays the brand's colour everywhere else) | 4.5:1 or more at every measured point; 4.90:1 on #E8E8ED |
| Red text in dark appearance (error messages) | #D92D3A | 3.55:1 on #1C1C1E | #FF6961 for red text on dark grounds (the stone and button fill keep #D92D3A) | 6.03:1 |
| Red text in light appearance (a date past due, error messages) on `surface` and `fill` | #D92D3A | 4.39:1 on #F5F5F7 | #C42532 for red text on light grounds (the stone and button fill keep #D92D3A) | 5.27:1 on #F5F5F7, 4.70:1 on #E8E8ED, 5.74:1 on white |
| Green text (rare: "Confirmed") | #1E9E4A | 3.47:1 on white | #167A39 light, #30D158 dark | 5.42:1, 8.42:1 |
| Amber stone as a graphic | #E8A100 | 2.20:1 on white | The stone keeps #E8A100 and gains a 1 px inner edge of #9A6700, so its outline reaches 4.87:1. Amber is never text; the "At risk" label is ink | 4.87:1 |

Pairings that pass and are used as they are: ink on every surface (13.8:1 or more), white on the blue button (4.70:1), muted text on `bg`, `surface` and `raised` in both appearances (4.66:1 or more), `deputy-ink` on its grounds (4.76:1 or more), dark link #409CFF on #2C2C2E (4.92:1).

### 3.4 Increased contrast (unchanged)

When the system asks for more contrast (`prefers-contrast: more` on the web, Increase Contrast on iOS, high-contrast text on Android): `ink-muted` becomes #3A3A3C light and #D1D1D6 dark; `line` becomes #8E8E93 light and #8E8E93 dark and is drawn on every control boundary; glass becomes solid (section 6); the focus ring thickens from 2 to 3 px.

### 3.5 Identity colours

Six colours tell projects and parties apart: #0066CC, #6E4BD8, #0F766E, #B4235A, #5856D6 and #8944AB. Each carries white initials at 4.5:1 or more; none is orange or a status colour.
- Parties use fixed colours by kind: our team blue, the client violet, a vendor teal, a sponsor indigo, a partner purple. The organisation tile in the sidebar uses our team's blue, so it matches its party on People.
- Projects take a stable colour from their id: a dot beside the project's name everywhere it appears.
- People take their party's colour where they are shown by party (People, Today's people tile with its legend). Elsewhere, such as the account card and sign-in, their initials sit on the neutral fill, so a person never appears in two colours.

## 4. Type

### 4.1 Faces

| Platform | Latin | Arabic |
|---|---|---|
| iOS, iPadOS, macOS (native) | The system font (SF Pro, provided by the system) | The system Arabic font (SF Arabic) |
| Web | The system font stack: `-apple-system, system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif`, so each platform shows its own face | IBM Plex Sans Arabic, bundled with the app (OFL licence), so Arabic looks the same on every computer |
| Android | The system font (Roboto) | IBM Plex Sans Arabic, bundled |
| Display (page titles, the greeting, the spotlight, card titles, sign-in, about, empty states) | Inter, the brand typeface, bundled (OFL) | IBM Plex Sans Arabic |

Fonts are bundled with the app, never loaded from a font CDN, so the app works offline and no third party sees usage.

### 4.2 Scale: eight sizes per script

| Style | Latin size / line | Arabic size / line | Weight | Use |
|---|---|---|---|---|
| `display` | 44 / 50, tracking −0.03 em | 40 / 60 | 700 | Page title and greeting on desktop and tablet; in Inter |
| `largeTitle` | 34 / 41 | 34 / 50 | 700 (Arabic 600) | Page title on phone |
| `title1` | 28 / 34 | 28 / 42 | 700 (Arabic 600) | The project's name, the readiness heading, empty-state titles |
| `title2` | 22 / 28 | 22 / 34 | 600 | Section heading, sheet title |
| `headline` | 17 / 22 | 18 / 28 | 600 | Card and row titles; body text on phone uses this size at 400 with line 24 (Arabic 30) |
| `body` | 15 / 22 | 16 / 27 | 400 | Body text on desktop and tablet; secondary text on phone |
| `footnote` | 13 / 18 | 14 / 22 | 400 or 500 | Labels, metadata, sidebar items on desktop |
| `caption` | 12 / 16 | 12 / 19 | 500 | Badges, timestamps, keyboard hints |

Rules:
- Latin tracking: −0.03 em at 44, −0.02 em at 34 and 28, −0.01 em at 22, none below. Arabic is never tracked. Small uppercase eyebrows above titles ("TODAY · SUNDAY, 6 DECEMBER") are tracked +0.08 em in English; Arabic has no case, so its eyebrows are plain.
- Arabic lines are taller (about 1.45 for titles, 1.7 for text) because Arabic letterforms have tall ascenders and deep descenders.
- Numbers use tabular figures wherever they align (IDs such as MDR-142, dates in lists, amounts, durations).
- Digits: Western digits (0–9) by default in both languages, which is the norm in Gulf business documents; a per-user setting for Eastern Arabic digits arrives with the settings screen. Contract quotes always show the digits the contract used.
- Text scales with the system setting up to 200%. Layouts reflow rather than truncate; only fixed chrome (tab labels, badges) caps its scale at 1.3× and moves full labels into accessible names.

## 5. Space, layout and shape

**Space** follows a 4-point grid: 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Components use 8, 12 and 16 inside; screens use 16 (phone), 24 (tablet) and 32 (desktop) as outer margins.

**Layout** has three designed layouts, not one stretched layout:

| Width | Layout |
|---|---|
| Below 700 | Phone: one column, bottom tab bar, sheets |
| 700 to 1099 | Tablet: the sidebar as an icon rail that expands over the content, one or two columns, Deputy as a sheet |
| 1100 and above | Desktop: floating sidebar (264, or a 76 icon rail), content up to 1080 wide, Deputy panel (360) that can be closed |

**Bento.** Working screens lay out solid cards on a grid that measures its own width: three columns where each gets at least 250 (desktop), two on tablet, and on phone two small tiles side by side or one full-width card. A card can span two columns. Cards are 22-radius with 20 to 32 padding.

**Radius** uses one scale: 6, 10, 16, 22, 28 and pill. The concentric rule: an inner element's radius equals its container's radius minus the padding between them, never below 4. `packages/tokens` exports `concentric(outer, inset)` and components use it; for example a 22 sheet with 12 padding holds 10-radius controls.

| Radius | Use |
|---|---|
| 6 | Keyboard hints, small tags |
| 10 | Inputs, small buttons, menu items, list rows on desktop |
| 16 | Popovers, rows inside cards, stage buttons |
| 22 | Cards, sheets, the command palette |
| 28 | The floating sidebar, the Deputy panel, phone sheets at the large detent |
| pill | Buttons, segmented controls, the tab bar, status pills |

Corners are drawn as continuous curves (`borderCurve: 'continuous'`) on iOS; elsewhere the standard rounded corner is used.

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

### 6.2 Glass, by platform

| Platform | Material |
|---|---|
| iOS 26 and later | The system's Liquid Glass through Expo's `expo-glass-effect` (`GlassView`, regular style, `GlassContainer` where shapes should merge) and system components that adopt it on their own: native tabs, native stack headers and the system bottom sheet. Morphing between shapes uses Expo UI's SwiftUI modifiers (`glassEffect`, `glassEffectId` with a shared namespace). Checked against Expo SDK 58 documentation; see `docs/status.md` |
| iOS before 26 | The system blur material (`expo-blur`, system chrome material) |
| Web | Our own material, below |
| Android | Our own material through `expo-blur` where the device performs well; otherwise the solid fallback. Confirmed on devices at the store release gate |

**Almodeer glass (web and Android)** has the same role as the system glass:

- **Two thicknesses.**
  - *Floating glass* (the sidebar, the Deputy panel, the tab bar): `backdrop-filter: blur(40px) saturate(180%)` over `rgba(255,255,255,.62)` light or `rgba(28,28,30,.62)` dark. On desktop nothing but the canvas passes beneath it, so the canvas light shows through.
  - *Menu glass* (menus, popovers, the command palette): `blur(24px) saturate(180%)` over `rgba(255,255,255,.88)` light or `rgba(30,30,32,.93)` dark. These open over the page, the ink spotlight included, so the tint is thick enough for muted text to pass over the darkest (light) or brightest (dark) thing beneath.
  - The saturation boost carries a subtle tint from what is beneath, which is the "adaptive" quality without imitating Apple's refraction.
- **Edge highlight:** a half-pixel inner highlight on the top edge (`inset 0 .5px 0 rgba(255,255,255,.7)` light, `rgba(255,255,255,.12)` dark) and a half-pixel outer edge (`rgba(29,29,31,.08)` light, `rgba(0,0,0,.4)` dark), with the elevation shadow of its level.
- **Legibility, tested:** every text colour on glass is measured over the worst point beneath it, and the build fails below 4.5:1. Muted text on floating glass is measured over the canvas at its strongest light, because only the canvas passes beneath the sidebar and the Deputy panel. The tab bar, which content scrolls under, carries ink labels only, measured over the ink spotlight. Muted text on menu glass is measured over the spotlight.
- **Fallbacks:**
  - No `backdrop-filter` support, or a low-power device: solid `raised` surface at level 2 elevation.
  - Reduced transparency (`prefers-reduced-transparency: reduce`, Reduce Transparency on iOS): solid `raised` surface with a 1 px `line` border. The layout does not change.
  - Increased contrast: solid surface with a 1 px #8E8E93 border.

Glass never appears on content, never stacks on glass, and is never used where it lowers legibility.

### 6.3 Deputy's glow edge

Deputy's cards, its toolbar button and its tab-bar button have a 1.5 px edge in Deputy's gradient (#FFB23F → #FF5F1A → #F2386B). It is drawn as two layers, a gradient behind and the solid card inset by 1.5 px, because a single-layer `background-clip` does not survive React Native Web. Nothing else has a gradient edge.

### 6.4 The lit canvas

Behind the whole interface is a canvas (`canvas`) lit by soft pools of light:
- blue at the top start, behind navigation;
- Deputy's orange and pink at the bottom end, where Deputy's button and panel live.

The pools are radial gradients at low strength (light appearance: blue 11%, orange 9%, pink 5%; dark: 22%, 18%, 10%). They drift slowly (28 to 34 seconds a cycle) and mirror in Arabic.

Rules:
- No text sits directly on a pool except page headers, and every text colour used there is measured at the strongest point of each pool.
- Under Reduce Transparency or Increase Contrast the canvas is a plain fill.
- Under Reduce Motion the pools stand still.

Native uses `react-native-svg` radial gradients; the web uses CSS radial gradients.

## 7. Motion

Everything moves like a physical object: spring-based, interruptible, and starting from where it was triggered.

| Token | Spring | Typical duration | Use |
|---|---|---|---|
| `press` | timing, ease-out | 100 ms | Press feedback (scale 0.97, darken). Visible within 100 ms of the touch |
| `quick` | damping ratio 1 | 150 ms | Hover, small state changes, toggles |
| `standard` | damping ratio 1 | 250 ms | Layout changes, rows inserting, panels opening |
| `emphasised` | damping ratio 0.85 | 350 ms | Sheets and the command palette arriving; Deputy's panel |
| `reveal` | timing, ease-out | 450 ms, staggered 45 ms per item (at most 8) | Cards rising 12 px and fading in when a screen opens |

- Springs are defined by duration and damping ratio (Reanimated 4 supports both on native and web), so they can be interrupted and reversed mid-flight.
- Sheets follow the finger when dragged and settle with the release velocity.
- Things appear from their trigger: a menu grows from its button; the command palette drops from the top centre; Deputy's panel slides from the end edge (right in English, left in Arabic).
- Skeletons pulse gently (opacity 0.6 ↔ 1, 1.2 s); with reduced motion they are still.
- Cards that open somewhere lift 2 px on hover with a deeper shadow, and settle to 98.5% while pressed.
- The current stage on Path breathes with a soft halo (2.4 s); the canvas pools drift (section 6.4). Both stop under reduced motion.
- **Reduced motion:** movement becomes a 150 ms cross-fade, springs lose their overshoot, nothing slides or scales, cards appear without rising, and skeletons, the stage halo and the canvas stop moving. Information conveyed by motion is also conveyed by state.
- The brand's stone-drop animation (800 ms) is used only on the sign-in screen and the about screen, never inside working screens.

## 8. Navigation

### 8.1 Desktop and tablet

- **Sidebar**: floating glass, inset from the window edge. From the top: the organisation tile and switcher, search (⌘K), the project's sections with counts (people, documents, pending invitations), the projects list with their colour dots, a dark appearance switch, and the account card with a presence dot. A round button on its edge collapses it to a 76-wide icon rail; rail items keep their names as tooltips and accessible names, and the choice is remembered. On tablet the rail is the default and expands over the content.
- **Toolbar** above the content: the current project with its dot, and the Deputy button.
- **Page header**: a small eyebrow with context (the date, the stage, counts), the display title, one line of purpose and the screen's one primary action.
- **Deputy panel** on the end side, closable, remembered per person.
- **Command palette** (⌘K or Ctrl+K): go to any screen, project, party, person or passage, and run actions. Every action in the product is reachable from it.
- **Keyboard:** every control is reachable in a logical order, with a visible focus ring (2 px `link` blue, 2 px offset, never hidden behind sticky chrome). Shortcuts: ⌘K palette, ⌘J Deputy panel, ⌘\ sidebar, Esc closes the top layer, arrow keys move within lists and menus.

### 8.2 Phone

The brief asks for four tabs (Today, Path, Promises, People) with Deputy as a centre button: tap to open, hold to talk.

- **Web and Android (Phase 0):** built as asked: a glass tab bar with two tabs on each side of a raised Deputy button carrying the orange stone.
- **Top bar:** the current project with its dot (the organisation's name when it has no project yet), search and the account panel. Someone with more than one project or organisation opens a menu from the project's name to switch, as the sidebar lets them on wider screens.
- **iOS (store release gate), raised for decision:** Apple's guidance reserves the tab bar for navigation, and the system tab bar (which carries the real Liquid Glass and its minimise-on-scroll behaviour) cannot hold a centre action button. The two system-native places for Deputy are the bar's bottom accessory (a glass strip just above the tabs, "Ask Deputy", tap to open, hold to talk) or a separate trailing glass button beside the bar. I recommend the bottom accessory: it keeps the true system bar, is always reachable with the thumb and has room for a one-line Deputy prompt. A custom-drawn tab bar with a centre button is possible but would lose the system glass and behaviour. Recorded in `docs/status.md` as an open decision.

## 9. Components and their states

Every component has these states designed and tested where they apply: default, hover (pointer), pressed, focus-visible, selected, disabled, loading, error, empty, offline, long text (wraps; never clips meaning), right-to-left, light and dark, reduced transparency and reduced motion.

| Component | Variants | Notes |
|---|---|---|
| Button | primary (ink pill), secondary (fill pill), quiet (text), destructive (red fill), inverse (light pill on the ink spotlight); regular, small and large sizes; optional trailing icon | One primary per screen. Loading keeps the width and shows a small spinner in place of the label. Disabled buttons say why on hover or long-press |
| Icon button | quiet, filled | 44 touch / 32 pointer; always has an accessible name |
| Text field and text area | default, filled, focus, error, disabled, read-only | Label above, help below, error replaces help with an icon and text |
| Select and menu | popover menu, phone action sheet | Glass popover on the control layer; keyboard type-ahead |
| Segmented control | 2 to 4 segments | Language and appearance switches |
| Switch | on, off, disabled; compact in the sidebar | Text label always; the knob slides toward the end side in either language |
| Avatar | photo, initials, stone; stack with "+n" | Initials on the neutral fill, or white on the party's colour where people are shown by party (section 3.5); never a colour per person |
| Status | stone + word | Green, amber, red and grey stones; the word carries the meaning |
| Tag | neutral, outline | For kinds (Client, Vendor) and clause references |
| Card | plain, interactive (tile), Deputy, spotlight | Solid on the canvas. Deputy cards have the glow edge (section 6.3). The spotlight is the ink card that holds a screen's next step; one per screen at most |
| Bento | 1 to 3 columns; items span 1 or 2 | Measures its own width (section 5) |
| Stage ring | one segment per stage | Done segments green, the current one ink, the rest neutral; the "1/4" in the middle is the readable value |
| List row | leading icon or avatar, title, subtitle, trailing value or chevron | Hover `surface`, selected `fill`, focus ring inset |
| Sidebar item | default, hover, selected, focus; with count badge; rail | Selected is a white (dark: lighter) pill with a hairline edge and a filled icon, not a colour |
| Tab bar (phone) | four tabs and Deputy button | Floating glass pill inset from the edges; the selected tab is an ink pill; labels always shown |
| Sheet | medium and large detents (phone), side panel (desktop) | Grabber, drag to dismiss, focus trapped while open |
| Dialog | confirm, destructive confirm | Destructive actions name the thing ("Remove Layla from the project?") |
| Popover | anchored to its trigger | Arrow-free; grows from the trigger |
| Command palette | search, results grouped, actions | Level 4, glass |
| Toast | success with undo, error with retry | Polite live region; stays at least 5 s and pauses on hover |
| Banner | info, warning, offline | Offline banner says what still works |
| Empty state | teach + next step | An icon tile, a title1 headline, one sentence on what belongs here, one button for the next step |
| Skeleton | shaped like the content it replaces | No layout shift when content arrives |
| Error state | what happened, what to do, retry | Plain words; technical detail behind "Details" |
| Passage | clause reference, page, text, highlighted quote | Highlight is a soft `fill` band with an ink underline, never colour alone |
| Deputy message | suggestion, question, prepared draft | Every claim links to its source; actions are buttons the PM presses |

## 10. Accessibility (WCAG 2.2 AA)

- Contrast: 4.5:1 for text, 3:1 for large text and for control boundaries and meaningful graphics (section 3.3).
- Focus: visible, never obscured by sticky headers or the Deputy panel (2.4.11), logical order, trapped in sheets and dialogs and returned to the trigger on close. Opening a menu or popover moves focus into it: to the checked item, else the first item, else the first control.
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
- The path and timelines read in the language's direction: stages run right to left in Arabic.
- User content of unknown direction is isolated (`dir="auto"` on the web, Unicode isolates in native text) so an English clause reference inside an Arabic sentence, or an Arabic party name in an English list, stays in order. Isolated text still aligns to the interface's start side, so an English name in an Arabic list sits on the right with the Arabic around it. Long passages in another language (a contract read in Arabic) keep their own alignment.
- On the web, React Native Web resolves `start` and `end` in inline styles from its locale context rather than the document, so the app sets that context from the language as well as the document direction.
- IDs, amounts and dates stay left-to-right inside Arabic text and use tabular figures.
- Mixed-language strings are written as whole sentences in each language, never assembled from fragments.

## 12. The screen review

Every screen answers these before it is called done (from the brief, section 8):

1. What is this screen for, in one sentence?
2. What is the one thing the person should do next, and is it obvious in two seconds?
3. What can be removed?
4. Does it hold up with no data, too much data, slow network, Arabic, dark appearance and a screen reader?
5. Is every pixel aligned to the grid and every transition purposeful?

**Screenshot matrix.** An automated browser captures every screen at phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, in light and dark appearance: twelve images per screen. They are saved as `docs/design-review/phase-N/<screen>/<size>-<lang>-<appearance>.png`, with a `before/` folder when a review leads to changes, and a short `review.md` per phase answering the five questions for each screen.

## 13. Icons

One family everywhere: **Phosphor** (MIT licence), regular weight for 15–17 px text and bold weight beside 600-weight titles, at 16, 20 and 24 px optical sizes. Selected tabs use the fill variant. Apple's SF Symbols are not used, so the product carries no Apple artwork. Native tab icons on iOS are rendered from the same Phosphor glyphs at the store release gate.
