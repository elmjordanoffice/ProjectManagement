# Almodeer: design system

Version 1, 5 December 2026. This applies the Almodeer brand (`brand/BRAND.md`, `brand/tokens.css`) to the product. It does not change the brand. Where a brand colour fails contrast in a particular use, section 3.3 says so and proposes the nearest compliant shade for that use only, for the owner to approve.

Tokens live in `packages/tokens` as TypeScript and are the only source of colour, type, space, radius, elevation, material and motion values in the app and the exports. No component hard-codes a value.

## 1. What we take from Apple's guidelines

Read on 5 December 2026: the Human Interface Guidelines (foundations, materials, layout, typography, motion, accessibility, tab bars, sheets, sidebars) and Apple's Liquid Glass documentation, through the HIG pages and Apple's developer articles on adopting the new design.

| Guideline | What Almodeer does |
|---|---|
| Liquid Glass is for the navigation and control layer that floats above content, never for content itself | Glass appears only on the tab bar, toolbars, sidebar overlay on narrow screens, sheets, popovers, menus, the command palette, floating buttons and the Deputy panel. Lists, cards, plans and passages are solid |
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

1. **One thing per screen.** Every screen passes the review in section 12 before it ships.
2. **Content is solid, controls float.** If something is not a control, it is not glass.
3. **Orange means Deputy.** The brand orange marks the AI and nothing else. Primary actions are ink pills, links and focus are blue, status uses small coloured stones always next to a word.
4. **Quiet surfaces, strong type.** Hierarchy comes from size, weight and space, not from boxes, borders or colour.
5. **Every state is designed.** Empty, loading, partial, error, offline, success, disabled, long text and right-to-left (section 9).

## 3. Colour

### 3.1 Neutrals and roles

| Role | Light | Dark | Use |
|---|---|---|---|
| `bg` | #FFFFFF | #000000 | Window background |
| `surface` | #F5F5F7 | #1C1C1E | Grouped background, sidebar, panels |
| `raised` | #FFFFFF | #2C2C2E | Cards and rows on `surface` |
| `fill` | #E8E8ED | #2C2C2E | Pressed and selected rows, segmented control track, input fill |
| `ink` | #1D1D1F | #F5F5F7 | Primary text and icons |
| `ink-muted` | #6E6E73 | #A1A1A6 | Secondary text on `bg`, `surface` and `raised` |
| `line` | #D2D2D7 | #38383A | Hairlines (decorative separators only; never the only boundary of a control) |
| `button` | #1D1D1F | #F5F5F7 | Primary button fill (the ink pill) |
| `on-button` | #FFFFFF | #1D1D1F | Primary button label |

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
| Muted text on `fill` (light), e.g. a selected row's subtitle | #6E6E73 | 4.15:1 on #E8E8ED | #636366 when muted text sits on `fill` | 4.90:1 |
| Red text in dark appearance (error messages) | #D92D3A | 3.55:1 on #1C1C1E | #FF6961 for red text on dark grounds (the stone and button fill keep #D92D3A) | 6.03:1 |
| Green text (rare: "Confirmed") | #1E9E4A | 3.47:1 on white | #167A39 light, #30D158 dark | 5.42:1, 8.42:1 |
| Amber stone as a graphic | #E8A100 | 2.20:1 on white | The stone keeps #E8A100 and gains a 1 px inner edge of #9A6700, so its outline reaches 4.87:1. Amber is never text; the "At risk" label is ink | 4.87:1 |

Pairings that pass and are used as they are: ink on every surface (13.8:1 or more), white on the blue button (4.70:1), muted text on `bg`, `surface` and `raised` in both appearances (4.66:1 or more), `deputy-ink` on its grounds (4.76:1 or more), dark link #409CFF on #2C2C2E (4.92:1).

### 3.4 Increased contrast

When the system asks for more contrast (`prefers-contrast: more` on the web, Increase Contrast on iOS, high-contrast text on Android): `ink-muted` becomes #3A3A3C light and #D1D1D6 dark; `line` becomes #8E8E93 light and #8E8E93 dark and is drawn on every control boundary; glass becomes solid (section 6); the focus ring thickens from 2 to 3 px.

## 4. Type

### 4.1 Faces

| Platform | Latin | Arabic |
|---|---|---|
| iOS, iPadOS, macOS (native) | The system font (SF Pro, provided by the system) | The system Arabic font (SF Arabic) |
| Web | The system font stack: `-apple-system, system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif`, so each platform shows its own face | IBM Plex Sans Arabic, bundled with the app (OFL licence), so Arabic looks the same on every computer |
| Android | The system font (Roboto) | IBM Plex Sans Arabic, bundled |
| Display (sign-in, about, empty-state headlines) | Inter, the brand typeface, bundled (OFL) | IBM Plex Sans Arabic |

Fonts are bundled with the app, never loaded from a font CDN, so the app works offline and no third party sees usage.

### 4.2 Scale: seven sizes per script

| Style | Latin size / line | Arabic size / line | Weight | Use |
|---|---|---|---|---|
| `largeTitle` | 34 / 41 | 34 / 50 | 700 (Arabic 600) | Page title on phone; sign-in headline |
| `title1` | 28 / 34 | 28 / 42 | 700 (Arabic 600) | Page title on desktop and tablet |
| `title2` | 22 / 28 | 22 / 34 | 600 | Section heading, sheet title |
| `headline` | 17 / 22 | 18 / 28 | 600 | Card and row titles; body text on phone uses this size at 400 with line 24 (Arabic 30) |
| `body` | 15 / 22 | 16 / 27 | 400 | Body text on desktop and tablet; secondary text on phone |
| `footnote` | 13 / 18 | 14 / 22 | 400 or 500 | Labels, metadata, sidebar items on desktop |
| `caption` | 12 / 16 | 12 / 19 | 500 | Badges, timestamps, keyboard hints |

Rules:
- Latin tracking: −0.02 em at 34 and 28, −0.01 em at 22, none below. Arabic is never tracked.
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
| 700 to 1099 | Tablet: collapsible sidebar, one or two columns, Deputy as a sheet |
| 1100 and above | Desktop: sidebar (260), content (readable measure up to 760 for prose, wider for boards), Deputy panel (360) that can be closed |

**Radius** uses one scale: 6, 10, 16, 22, 28 and pill. The concentric rule: an inner element's radius equals its container's radius minus the padding between them, never below 4. `packages/tokens` exports `concentric(outer, inset)` and components use it; for example a 22 sheet with 12 padding holds 10-radius controls.

| Radius | Use |
|---|---|
| 6 | Keyboard hints, small tags |
| 10 | Inputs, small buttons, menu items, list rows on desktop |
| 16 | Cards, popovers |
| 22 | Sheets, panels, the command palette |
| 28 | Phone sheets at the large detent |
| pill | Buttons, segmented controls, the tab bar, status pills |

Corners are drawn as continuous curves (`borderCurve: 'continuous'`) on iOS; elsewhere the standard rounded corner is used.

## 6. Elevation and material

### 6.1 Elevation levels

Shadows describe elevation and nothing else. Each level is a tight contact shadow plus a wide ambient one, tinted with ink (#1D1D1F) in light appearance, never pure black.

| Level | Use | Light shadow | Dark |
|---|---|---|---|
| 0 | Content on its background | none | none |
| 1 | Cards on `surface` | `0 1px 2px rgba(29,29,31,.06), 0 1px 1px rgba(29,29,31,.04)` | No shadow; `raised` surface (#2C2C2E) |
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

- **Blur and tint:** `backdrop-filter: blur(24px) saturate(180%)` (with the `-webkit-` prefix) over a tint of `rgba(255,255,255,.72)` light or `rgba(30,30,32,.72)` dark. The saturation boost carries a subtle tint from the content beneath, which is the "adaptive" quality without imitating Apple's refraction.
- **Edge highlight:** a half-pixel inner highlight on the top edge (`inset 0 .5px 0 rgba(255,255,255,.7)` light, `rgba(255,255,255,.12)` dark) and a half-pixel outer edge (`rgba(29,29,31,.08)` light, `rgba(0,0,0,.4)` dark), with the elevation shadow of its level.
- **Legibility:** only primary ink text and icons sit on glass. Measured over the worst content beneath (black under light glass, white under dark glass), ink on glass is at least 6.0:1. Muted grey and blue text are not used on glass (they fall to about 2.5:1 in that worst case); selected states on glass use an ink pill with light text.
- **Fallbacks:**
  - No `backdrop-filter` support, or a low-power device: solid `raised` surface at level 2 elevation.
  - Reduced transparency (`prefers-reduced-transparency: reduce`, Reduce Transparency on iOS): solid `raised` surface with a 1 px `line` border. The layout does not change.
  - Increased contrast: solid surface with a 1 px #8E8E93 border.

Glass never appears on content, never stacks on glass, and is never used where it lowers legibility.

## 7. Motion

Everything moves like a physical object: spring-based, interruptible, and starting from where it was triggered.

| Token | Spring | Typical duration | Use |
|---|---|---|---|
| `press` | timing, ease-out | 100 ms | Press feedback (scale 0.97, darken). Visible within 100 ms of the touch |
| `quick` | damping ratio 1 | 150 ms | Hover, small state changes, toggles |
| `standard` | damping ratio 1 | 250 ms | Layout changes, rows inserting, panels opening |
| `emphasised` | damping ratio 0.85 | 350 ms | Sheets and the command palette arriving; Deputy's panel |

- Springs are defined by duration and damping ratio (Reanimated 4 supports both on native and web), so they can be interrupted and reversed mid-flight.
- Sheets follow the finger when dragged and settle with the release velocity.
- Things appear from their trigger: a menu grows from its button; the command palette drops from the top centre; Deputy's panel slides from the end edge (right in English, left in Arabic).
- Skeletons pulse gently (opacity 0.6 ↔ 1, 1.2 s); with reduced motion they are still.
- **Reduced motion:** movement becomes a 150 ms cross-fade, springs lose their overshoot, nothing slides or scales, and skeletons stop pulsing. Information conveyed by motion is also conveyed by state.
- The brand's stone-drop animation (800 ms) is used only on the sign-in screen and the about screen, never inside working screens.

## 8. Navigation

### 8.1 Desktop and tablet

- **Sidebar** (solid `surface`, not glass, because on desktop it is part of the window structure and sits beside content rather than over it): organisation switcher, project switcher, then the project's sections. On tablet it collapses to an overlay that is glass.
- **Toolbar** at the top of the content: page title, one primary action, overflow menu.
- **Deputy panel** on the end side, closable, remembered per person.
- **Command palette** (⌘K or Ctrl+K): go to any screen, project, party, person or passage, and run actions. Every action in the product is reachable from it.
- **Keyboard:** every control is reachable in a logical order, with a visible focus ring (2 px `link` blue, 2 px offset, never hidden behind sticky chrome). Shortcuts: ⌘K palette, ⌘J Deputy panel, ⌘\ sidebar, Esc closes the top layer, arrow keys move within lists and menus.

### 8.2 Phone

The brief asks for four tabs (Today, Path, Promises, People) with Deputy as a centre button: tap to open, hold to talk.

- **Web and Android (Phase 0):** built as asked: a glass tab bar with two tabs on each side of a raised Deputy button carrying the orange stone.
- **iOS (store release gate), raised for decision:** Apple's guidance reserves the tab bar for navigation, and the system tab bar (which carries the real Liquid Glass and its minimise-on-scroll behaviour) cannot hold a centre action button. The two system-native places for Deputy are the bar's bottom accessory (a glass strip just above the tabs, "Ask Deputy", tap to open, hold to talk) or a separate trailing glass button beside the bar. I recommend the bottom accessory: it keeps the true system bar, is always reachable with the thumb and has room for a one-line Deputy prompt. A custom-drawn tab bar with a centre button is possible but would lose the system glass and behaviour. Recorded in `docs/status.md` as an open decision.

## 9. Components and their states

Every component has these states designed and tested where they apply: default, hover (pointer), pressed, focus-visible, selected, disabled, loading, error, empty, offline, long text (wraps; never clips meaning), right-to-left, light and dark, reduced transparency and reduced motion.

| Component | Variants | Notes |
|---|---|---|
| Button | primary (ink pill), secondary (fill pill), quiet (text), destructive (red fill), Deputy (glow-edged) | One primary per screen. Loading keeps the width and shows a small spinner in place of the label. Disabled buttons say why on hover or long-press |
| Icon button | quiet, filled | 44 touch / 32 pointer; always has an accessible name |
| Text field and text area | default, filled, focus, error, disabled, read-only | Label above, help below, error replaces help with an icon and text |
| Select and menu | popover menu, phone action sheet | Glass popover on the control layer; keyboard type-ahead |
| Segmented control | 2 to 4 segments | Language and appearance switches |
| Switch | on, off, disabled | Text label always |
| Avatar | photo, initials, stone | Initials on a neutral stone; never colour-coded by person |
| Status | stone + word | Green, amber, red and grey stones; the word carries the meaning |
| Tag | neutral, outline | For kinds (Client, Vendor) and clause references |
| Card | plain, interactive, Deputy | Deputy cards have the glow edge; nothing else has a gradient |
| List row | leading icon or avatar, title, subtitle, trailing value or chevron | Hover `surface`, selected `fill`, focus ring inset |
| Sidebar item | default, hover, selected, focus | Selected is an ink-weight label on `fill`, not a colour |
| Tab bar (phone) | four tabs and Deputy button | Glass; labels always shown |
| Sheet | medium and large detents (phone), side panel (desktop) | Grabber, drag to dismiss, focus trapped while open |
| Dialog | confirm, destructive confirm | Destructive actions name the thing ("Remove Layla from the project?") |
| Popover | anchored to its trigger | Arrow-free; grows from the trigger |
| Command palette | search, results grouped, actions | Level 4, glass |
| Toast | success with undo, error with retry | Polite live region; stays at least 5 s and pauses on hover |
| Banner | info, warning, offline | Offline banner says what still works |
| Empty state | teach + next step | One sentence on what belongs here, one button for the next step |
| Skeleton | shaped like the content it replaces | No layout shift when content arrives |
| Error state | what happened, what to do, retry | Plain words; technical detail behind "Details" |
| Passage | clause reference, page, text, highlighted quote | Highlight is a soft `fill` band with an ink underline, never colour alone |
| Deputy message | suggestion, question, prepared draft | Every claim links to its source; actions are buttons the PM presses |

## 10. Accessibility (WCAG 2.2 AA)

- Contrast: 4.5:1 for text, 3:1 for large text and for control boundaries and meaningful graphics (section 3.3).
- Focus: visible, never obscured by sticky headers or the Deputy panel (2.4.11), logical order, trapped in sheets and dialogs and returned to the trigger on close.
- Targets: 44 by 44 for touch; never below 24 by 24 for pointer (2.5.8).
- Dragging always has a non-drag alternative, such as a stepper or a menu (2.5.7).
- Screen readers: every control has a role and a name in both languages; Deputy's updates are announced politely; status stones are announced as their word.
- Text scales to 200% without loss; content reflows at 320 CSS pixels wide.
- Help is in the same place on every screen (3.2.6); information already given is not asked for again (3.3.7); sign-in uses Google or Microsoft with no puzzles (3.3.8).
- Language is set on every text run (`lang="ar"` or `lang="en"`), so screen readers switch voice.
- Automated checks (axe) run on every screen in the end-to-end suite; manual VoiceOver and NVDA passes are recorded in the design review.

## 11. Right-to-left

- Layout uses logical sides only (`start` and `end`, `marginStart`, `paddingEnd`, `borderStartWidth`), never left and right. A lint rule rejects `left`/`right` style keys in app code.
- On the web the document direction follows the language. On iOS and Android, switching language changes the layout direction and reloads the app, which the platform requires.
- Directional icons mirror (back, forward, chevrons, the Deputy panel slide); icons of real objects do not (clock, check mark, document, phone).
- The path and timelines read in the language's direction: stages run right to left in Arabic.
- User content of unknown direction is isolated (`dir="auto"` on the web, Unicode isolates in native text) so an English clause reference inside an Arabic sentence, or an Arabic party name in an English list, stays in order.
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
