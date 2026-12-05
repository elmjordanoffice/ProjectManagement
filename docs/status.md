# Almodeer: status

Updated 5 December 2026.

## Where we are

The plan is written (`prd.md`, `architecture.md`, `design-system.md`, `pmi-alignment.md`, this file). The brief asks me to stop for review here; the owner's answer to question 17 was "keep working until done", so Phase 0 (foundation) starts now. The owner can still redirect anything below, and the open decisions are listed so they can be answered at any point.

## Done

- Brand: name, logo, palette, type, app icons and brand book (`brand/`).
- Plan documents.
- Research, with sources: PMBOK Guide Eighth Edition structure (`pmi-alignment.md`), Apple's guidelines and Liquid Glass (`design-system.md`), the Expo, Better Auth and Anthropic platform facts below.

## In progress

- Phase 0: foundation.

## Open decisions for the owner

| # | Question | My recommendation | Until decided |
|---|---|---|---|
| 1 | On iPhone, the brief puts Deputy as a centre button in the tab bar. Apple's system tab bar (the one with real Liquid Glass) cannot hold a centre action | Put Deputy in the tab bar's bottom accessory: a glass strip above the tabs, tap to open, hold to talk (`design-system.md` 8.2) | Web and Android are built with the centre button as asked; iOS is decided before the store release gate |
| 2 | Five brand colour uses fail contrast (`design-system.md` 3.3) | Use the proposed shade for each failing use only: link text #0066CC on light grounds, muted text #636366 on fills, red text #FF6961 in dark, green text #167A39 / #30D158, an amber stone edge #9A6700 | The proposed shades are used |

## Decisions made, and why

| Decision | Why |
|---|---|
| **One Expo app** (SDK 58) for web, iOS and Android | The owner asked for one app. SDK 58 gives the real system glass on iOS (native tabs, glass headers, `GlassView`, the system sheet) and SwiftUI glass morphing through Expo UI, so the brief's iOS standard is reachable without a separate SwiftUI app. This is confirmed on a device at the store release gate; if morphing or gestures fall short there, I will say so and recommend a native SwiftUI iOS app, as the brief asks |
| **Desktop web first** | Owner decision 11. Phone layouts are designed in Phase 0 for the web; native-only features (scan, share-in, voice, widgets, actionable notifications) come at the store release gate after Phase 2 |
| **Web build as a single-page app** served by our own server, not Expo's server rendering or API routes | Almodeer is a signed-in tool, so server rendering brings little; Expo API routes are still beta and bundle into one file that cannot use native packages. Our API is a separate Hono service the app and the phones share |
| **Our own offline layer** (persisted query cache plus an outbox), not PowerSync or Zero | Expo's own guide calls local-first tooling early. PowerSync's web support is beta; Zero brings its own permission model, which would duplicate the database's row-level security. An outbox with idempotency keys and version checks is small, testable and keeps the database as the one place permissions live |
| **Better Auth for sign-in only**; organisations, memberships, invitations and project roles in our own tables | Our roles are organisation-level and project-level, guests represent a party, and every one of these rows must be under our row-level security policies. Better Auth's organisation plugin models only organisation roles in its own tables |
| **Development sign-in** works only when `NODE_ENV` is not `production` and `ALMODEER_DEV_SIGNIN=1`; the server refuses to start in production with it set | Lets tests and local work sign in without real Google or Microsoft accounts, with no way to switch it on in production |
| **Phase 1 split** into 1a (contract to facts) and 1b (facts to plan) | Extraction with provable citations is the riskiest part; it is gated on its own before any plan is drafted from it |
| **First plan set in 1b**: charter, scope statement, schedule, stakeholder register, responsibility matrix, risk register, communication plan | These carry the most value from the contract. The other plans are added only when they can be made as good |
| **Citations verified by code**, not Claude's citation feature | The citation feature cannot be combined with structured outputs; our verifier checks every quote word for word (`architecture.md` 5.2) |
| **Icons: Phosphor everywhere**, including native tab icons | One family, MIT licence, no Apple artwork in the product |
| **Type:** system font for Latin text on every platform; IBM Plex Sans Arabic on web and Android, SF Arabic on Apple platforms; Inter for display moments | The brief asks for each platform's native face; the owner asked to keep the brand fonts, which are used for Arabic and display. Fonts are bundled, not loaded from a CDN |
| **Hosting recommendation:** one container on AWS in the region nearest the first customer, PostgreSQL on RDS, S3 with KMS | Portable pieces only (`architecture.md` 10). Owner answer 12 asked me to recommend |

## Known gaps and what they need

| Gap | Needed from | When |
|---|---|---|
| Anthropic API key for live AI calls and recording the evaluation set | Owner (added as a network secret for `api.anthropic.com`; I will ask through the secure form when Phase 1a needs it) | Phase 1a |
| Google and Microsoft OAuth client IDs and secrets to test real sign-in | Owner (Google Cloud console, Microsoft Entra) | Before the first deployment; development sign-in covers tests until then |
| Apple Developer Program and Google Play accounts | Owner | Store release gate |
| An iPhone or iOS simulator to verify glass, morphing and gestures | Expo cloud builds plus the owner's device | Store release gate |
| Exact wording of the six PMBOK principles | A copy of the guide | Before any principle is quoted (none is quoted today) |

## Verified platform facts

Checked on 5 December 2026 against current documentation and the npm registry.

| Fact | Detail | Source | Confidence |
|---|---|---|---|
| Expo SDK | SDK 58 (October 2026), `expo@58.1.1`; React Native 0.88, React 19.3, react-native-web 0.21, Reanimated 4.7; built against the iOS 27 SDK; New Architecture only | expo.dev/changelog/sdk-58, npm | High |
| System glass on iOS 26+ | `expo-glass-effect`: `GlassView` (regular, clear, none; tint; interactive) and `GlassContainer` (shapes merge within a spacing); falls back to a plain view on other platforms | docs.expo.dev/versions/latest/sdk/glass-effect | High |
| Glass morphing | Expo UI SwiftUI modifiers `glassEffect` and `glassEffectId` with a shared namespace | docs.expo.dev/versions/latest/sdk/ui/swift-ui/modifiers | High |
| Native tabs | Stable in SDK 58 (`expo-router/native-tabs`): the system tab bar with Liquid Glass, minimise on scroll, a search-role tab and a bottom accessory. Limits: tabs fixed at build time, at most five on Android, a basic fallback on the web (we draw our own web tab bar) | docs.expo.dev/router/advanced/native-tabs | High |
| Glass headers and sheets | Native stack headers adopt glass on iOS 26; Expo UI's bottom sheet uses the system material with detents | docs.expo.dev/router/advanced/stack, …/swift-ui/bottomsheet | High (sheet glass for router form sheets: medium) |
| Web output | `single`, `static` or `server`; set explicitly because the docs disagree on the default. API routes still beta | docs.expo.dev/guides/publishing-websites | High |
| react-native-web styles | `boxShadow` strings, `filter` and `backdropFilter` strings are passed to CSS (prefixed); no pseudo-classes or media queries, so hover, focus and breakpoints are handled in code; `role` and `aria-*` map to HTML | react-native-web docs and source | High |
| Cloud iOS builds | EAS Build runs iOS builds on macOS in the cloud; no Mac needed. Store builds need the Apple Developer Program | docs.expo.dev/build-reference/ios-builds | High |
| Better Auth | 1.7.29 with `@better-auth/expo`; Google and Microsoft (Entra, with tenant) providers; on phones Microsoft uses the browser redirect flow | better-auth.com/docs | High |
| Local-first options | Expo's guide still calls the area early; PowerSync web support beta; Zero has React Native support | docs.expo.dev/guides/local-first | Medium |
| Claude API | Model `claude-opus-5-5`, adaptive thinking, default effort medium (we set it per task), structured outputs with Zod through `messages.parse`, server-side fallbacks (`fallbacks: "default"`), refusal stop reason checked before reading output, prompt caching | Anthropic SDK reference (TypeScript) | High |
