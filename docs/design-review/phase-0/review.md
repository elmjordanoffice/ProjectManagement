# Phase 0 screen review

5 December 2026. Ten screens, each captured at phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, in light and dark: 120 images in `after/`.

`before/` holds the first Phase 0 set. The owner found it boring and asked for a design like a frosted-glass sidebar they had seen. `after/` is the version 2 "lit canvas" design (`docs/design-system.md`, section 2.1).

What changed everywhere:
- A softly lit canvas behind the interface.
- A floating glass sidebar that collapses to an icon rail.
- Solid cards in a bento grid.
- Display titles in Inter.
- One ink "next step" card where a screen has one.
- Identity colours for projects and parties.
- Gentle entrance motion.

What was checked everywhere:
- Contrast, with every text colour on the canvas and on glass measured over the worst point beneath it (unit tests).
- Axe on every signed-in screen in both languages and appearances (end-to-end suite).
- The ten browser journeys.

Not yet done: manual VoiceOver and NVDA passes. They are recorded as open in `docs/status.md`.

The five questions:
1. Purpose: what is this screen for, in one sentence?
2. Next step: what is the one thing to do next, and is it obvious in two seconds?
3. Remove: what can be removed?
4. Holds up: does it survive no data, too much data, a slow network, Arabic, dark appearance and a screen reader?
5. Craft: is every pixel on the grid, and every transition purposeful?

## Sign-in (`sign-in/`)

1. **Purpose.** Get into Almodeer with a work account.
2. **Next step.** "Continue with Google" or "Continue with Microsoft". Both are large, first in reading order and beside the brand.
   - Before, the cards sat alone on white with no sense of the product.
   - After, desktop has a brand column (logo, the tagline at display size, one sentence on what Almodeer does) beside the sign-in card. The brand column stays in view while the development list scrolls.
3. **Remove.** The development sign-in card disappears on production servers by itself. Nothing else can go.
4. **Holds up.**
   - Unconfigured providers say so in plain words (journey test).
   - In Arabic the columns mirror.
   - Dark appearance uses the dark canvas.
   - Development rows take their accessible name from the name and role they show.
5. **Craft.** On the 4-point grid. The logo appears here and on About only, as the brief asks.

## Today (`today/`)

1. **Purpose.** Where the project stands this morning, and what to do next.
2. **Next step.** The ink spotlight card: "Next step", one sentence, and a single button ("Read the contract" for the PM). It is the darkest thing on the screen, so it is found first.
   - Before, the next step was a plain card below the project's details, as quiet as everything else.
3. **Remove.** The five-column facts row (client, stage, approach, start, finish) was broken up:
   - the approach became a tag beside the project code;
   - the stage got its own tile with a ring;
   - the dates sit under the track.
4. **Holds up.**
   - With no projects, the empty state explains invitations.
   - Unset dates say so instead of drawing a track.
   - Pending invitations get their own card.
   - Skeletons hold the layout while loading.
   - In Arabic the track runs right to left and the marker mirrors.
   - Small hours count as evening in the greeting.
5. **Craft.**
   - Cards rise in sequence when the screen opens, 45 ms apart. They do not move under Reduce Motion.
   - Tiles that open somewhere lift on hover and carry an arrow. Tiles that only show something have no arrow.

## Path (`path/`)

1. **Purpose.** The project's stage, and what a strong PM has ready at each stage.
2. **Next step.** None to press: this screen orients. The current stage is unmistakable: an ink node with a soft halo, an outlined card and "Now".
3. **Remove.** Nothing. The four stage cards were kept and joined by a rail of nodes. Done, now and ahead are shown by the nodes and the words together.
4. **Holds up.**
   - On phone the rail turns vertical.
   - In Arabic stages run right to left.
   - The monitoring band spans exactly the planning and delivery columns.
   - The stage buttons say whether they are pressed.
   - The halo stops under Reduce Motion.
5. **Craft.** Walked links are solid green and links ahead are dotted. The readiness list sits beside its heading on wide screens and below it on phone.

## Promises (`promises/`)

1. **Purpose.** Will hold what each party owes another. Empty until a plan is approved (Phase 1b).
2. **Next step.** "Open the contract", the one button in the empty state.
3. **Remove.** Nothing. The empty state teaches what a promise is in one sentence.
4. **Holds up.** Empty is the only state in Phase 0. It holds in both languages and appearances.
5. **Craft.** The icon tile, title and sentence are centred on the content column, not the window.

## People (`people/`)

1. **Purpose.** Who is on the project, grouped by the party they act for.
2. **Next step.** "Invite someone", the only primary button, top end. It appears only for roles that may invite.
3. **Remove.** The party-kind tag beside each party's name became the line under it, with the count ("Client · 2 people").
4. **Holds up.**
   - The eyebrow counts people and parties.
   - Parties with no one yet say so.
   - People without an account are tagged.
   - Guests see only their own party and ours (journey tests).
   - English names in Arabic now align with the Arabic around them.
5. **Craft.** Each party has its colour tile, and its people's initials carry the same colour. The same blue marks our organisation in the sidebar.

## Sources (`sources/`)

1. **Purpose.** The documents the project is built on.
2. **Next step.** Open a document. Each card is one large target with a paper preview.
3. **Remove.** A document-kind tag tried during the redesign duplicated the facts line ("Contract · 4 pages · 38 passages") and was dropped.
4. **Holds up.**
   - Documents the person may know of but not read show a blurred page with a lock, and "Text not shared with you".
   - A language tag appears only when the document's language differs from the interface.
   - Dark paper previews were brightened after review.
5. **Craft.** The paper previews tilt alternately, and their tilt does not move.

## Document reader (`document/`)

1. **Purpose.** Read the contract passage by passage, with clause and page.
2. **Next step.** "Find in this document", directly under the title.
3. **Remove.** The per-passage cards became rows inside one card, which halves the visual noise.
4. **Holds up.**
   - A filter with no matches says so with the query.
   - A deep link highlights its passage with a start-side bar and a soft band, never colour alone.
   - English contracts in the Arabic interface keep their own alignment.
5. **Craft.** The clause and page gutter is a fixed 120 on wide screens. On phone it sits above the text.

## Invite (`invite/`)

1. **Purpose.** Invite one person to the project, with a role and, for representatives, their party.
2. **Next step.** "Create invitation".
3. **Remove.** Nothing. Every field decides access.
4. **Holds up.** Errors for an invalid address, an existing member or an existing invitation are written out (journey test). The radio list shows each role's one-line meaning.
5. **Craft.** It sits on the solid sheet surface with the scrim behind it. There is no glass under a form.

## Command palette (`palette/`)

1. **Purpose.** Go anywhere and do anything from the keyboard.
2. **Next step.** Type. The first result is selected and Enter opens it.
3. **Remove.** Nothing.
4. **Holds up.**
   - The review found the palette's glass too thin over the ink spotlight: muted hint text fell to 3.3:1.
   - The menu glass tint is now thick enough to pass over anything beneath, and a unit test keeps it there.
5. **Craft.** It drops from the top centre. Under Reduce Transparency it is solid.

## Deputy (`deputy/`)

1. **Purpose.** Where Deputy will raise questions and prepare drafts. In Phase 0 it says when it starts.
2. **Next step.** None yet. The panel is honest that Deputy starts once the contract is read (Phase 1a).
3. **Remove.** Nothing.
4. **Holds up.**
   - On desktop it is a floating glass panel on the end side.
   - On phone and tablet it is a sheet.
   - In Arabic it opens on the left.
5. **Craft.** Orange appears only on Deputy: its stone, its glow edge and the canvas light where it lives.
