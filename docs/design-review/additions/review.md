# Additions, navigation for the four spaces: screen review

7 December 2026. **These are design screens drawn before feature code, at demo date 10 March 2027.** No page here is built yet. Each screen comes from one page, `navigation/mockup.html`.

There are five screens:
- Today, for the project manager;
- Plan;
- Run;
- Report;
- the sponsor's home.

Each was captured at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900). Each size was taken in English and Arabic, light and dark. That gives 60 images, in `today/`, `plan/`, `run/`, `report/` and `sponsor/`. `index.html` shows them all with a note per screen. `before/` holds the 60 images as they were before this review.

**Where the content comes from.**
- Names, dates and amounts come from the demo seed (`packages/db/seed/`) and from `docs/living-plans.md` section 4.6.
- Sentences and labels follow `docs/spaces-and-registers.md`, `docs/reports-and-sponsor.md` and `docs/design-system.md` section 14.
- The counts of commitments come from the 12 started commitments and the reason the domain rules give each one.
- No text on these screens was written by Deputy.

**Every screen is drawn at the seeded state.** That is before journey R1 of `docs/spaces-and-registers.md`, so no register is started and no risk is confirmed. The contract dates are as they stand after journey J1 of `docs/living-plans.md`.

**Every screen shows step 3c's pages and nothing from step 3d.** Report → Health and the sponsor's home are drawn. Meetings is not offered in Run, and Today's Show more names no next meeting, because both arrive with step 3d (`docs/spaces-and-registers.md` sections 3.3 and 4).

What was checked:
- **The findings.** An independent design reviewer returned 28 findings. Each was checked against the images and against the specifications they cite:
  - `docs/spaces-and-registers.md`;
  - `docs/design-system.md`;
  - `docs/reports-and-sponsor.md`;
  - the owner's additions to the brief.
- **A second check.** The specifications were revised on 7 December 2026, after this review, to settle the points it raised. A second check then compared the screens and this review with the revised specifications. It found six places where the screens still differed, and entries of this review that still called settled points open. Every one was true. While fixing them, two more differences of the same kind were found and fixed. The section "The second check" below lists each one.
- **A third check.** A later revision of the specifications on 7 December 2026 settled three more points for the sponsor: the Arabic words of the milestones block on their home, which Report sub-pages they are offered on the seed, and that their home draws no health rings. The section "The third check" below lists each change. In the same check, every reason given in this review, in `index.html` and in the comments of the mockup's sources was made to cite the decision in `docs/prd.md` section 2.2, or the section of the specification that states the rule.
- **A fourth check.** Later on 7 December 2026, Plan, Report and the sponsor's home were compared with the specifications once more. It found four places where the screens still differed, and two entries of this review that read as if Plan's milestones already took the right word. Every one was true. The section "The fourth check" below lists each change.
- **A fifth check.** Later on 7 December 2026, what Plan and this review say about starting the registers was compared with `docs/spaces-and-registers.md` section 8 and `docs/prd.md` section 6. Plan's empty-registers card, in both languages, and one entry of this review said that Deputy drafts every register from the contract. Both findings were true. The section "The fifth check" below lists each change.
- **The render.** It ran after every change. All 60 images rendered with no script error and no sideways scrolling at any size.
- **The changed images.** Up to the third check, every changed image was opened and looked at. In the fourth and fifth checks a sample was, named in each check's section, covering each changed screen, size and language. A full-page capture checked the parts of the phone screens that sit under the tab bar.
- **Arabic.** In the Arabic screens, the page itself was measured to confirm that each «» pair sits on the correct side of the English name it holds.
- **Not run.** Axe and the contrast tests did not run. They run on built pages, and these screens are not built yet.

Fixed across the screens:
- **One demo state.** The sponsor's home showed three risks on a risk map. That is the state after journey R1, while Report and Plan showed the state before it.
  - Every screen is now at the seeded state.
  - The sponsor's risk block reads "No risk confirmed yet.", with the explanatory line `docs/reports-and-sponsor.md` section 11.1 gives: "Risks show here once the project manager confirms them in the risk register."
- **Dates broke across lines,** as in "31 / August 2027" and «26 / سبتمبر».
  - The day, the month and the year are now joined by non-breaking spaces in both languages.
  - "clause 4.4" «البند 4.4» is joined the same way.
- **Touch targets were small.** On phone and tablet, small buttons ("Open the commitment") and quiet buttons ("Why") were under 44 points, and so were text links ("Layla Haddad needs 2 things from you").
  - Quiet buttons are now 44 high.
  - Small buttons and text links keep their drawn size and gain an invisible hit area of at least 44.
- **The phone tab bar.**
  - On the selected tab, the dot sat on the icon in grey and nearly disappeared on the ink pill. It now sits at the icon's top trailing corner. On the selected tab it is light, with an ink ring. The Today badge does the same.
  - Deputy's label sat about 5 points below the other four. All five labels now share one baseline.
- **Arabic wording.**
  - Plan's question now reads «بماذا التزمنا، وكيف سننجزه؟», as the specification words it.
  - Today's Show more caption now says «المخاطر والمشكلات», the sub-page's name.
- **English names split across lines in Arabic text.** For example, "Solution design" ended one line and "accepted»" started the next. An English name of up to 40 characters now stays on one line, together with its quotation marks and any comma after it.

Not changed, with the reason:
- **One Arabic term for "at risk".** The reviewer asked for one term for both uses. They stay different on purpose:
  - the project's status is «معرّض للخطر»;
  - a check-in's confidence is «في خطر».
  `docs/reports-and-sponsor.md` section 9.1 keeps them apart so that a project's status is never read as one person's answer.
- **Today shows three things on tablet and desktop.** At the time of the review, `docs/design-system.md` sections 8.1 and 14.1 said Today shows all its cards on those sizes, while `docs/spaces-and-registers.md` sections 3.1 and 3.7 said three things, then Show more, at every size. The screens followed `docs/spaces-and-registers.md`, and the design system now says the same (below).
- **The colour of the forecast band.** The reviewer asked for red on the miss marker only. `docs/design-system.md` section 14.4 and `docs/reports-and-sponsor.md` section 6.2 ask for more: when the likely date is past the contract date, the band beyond the contract line is red as well as the dot. The screens follow the specification.
- **The project manager's note in Arabic.** The reviewer asked for the English note to keep its own direction. No note is drawn now, because the seed has none. `docs/design-system.md` section 11 already says a passage keeps its own direction, so the built note takes `dir="auto"`.

Settled after the review. This review raised these points for the specifications. The revision of the specifications on 7 December 2026 settled each one, and the section named now holds the answer. The screens follow each answer, after the second check below:
- **Today's cards.** Settled on 7 December 2026. `docs/design-system.md` section 8.1, the Today row of the table, and section 14.1, point 3, now say three things, then Show more, on every screen size, Today included, and that Show more remembers whether the person left it open.
- **Plan's opening sentence and the timeline's title.** Settled on 7 December 2026. The sentence keeps the open commitments and the key date's contract and planned dates. The timeline's title gives only how far apart those dates are: "Go-live is planned 9 days before its contract date." (`docs/spaces-and-registers.md` sections 3.2, 6.9 and 12; `docs/design-system.md` sections 14.1 and 14.4).
- **Plan and Report give two finish dates.** Settled on 7 December 2026. The specifications adopt the muted note under the timeline that names the moved finish and, from step 3c, the likely finish, linking to Report → Health for the managers (`docs/spaces-and-registers.md` sections 6.9 and 12; `docs/design-system.md` section 14.4). The timeline itself keeps the planned dates.
- **The timeline's marks.** Settled on 7 December 2026. `docs/design-system.md` section 14.4 now names the contract-date line, a deadline tick on each milestone, and the key date named at every size with the next three milestones.
- **Run's card title.** Settled on 7 December 2026. The title says how many of the stuck commitments are late: "6 of the 8 stuck commitments are late." «تأخّر 6 من أصل 8 التزامات متعثّرة.» (`docs/spaces-and-registers.md` section 12, with every case and its Arabic; `docs/design-system.md` section 14.4).
- **"Updated" on the sponsor's home.** Settled on 7 December 2026. The demo seed writes the first status snapshot at 09:00 on Wednesday 10 March 2027, so every screen and journey shows "Updated 10 March 2027, 09:00" (`docs/reports-and-sponsor.md` section 18.1, item 2; `docs/design-system.md` section 14.4).
- **The sponsor's empty blocks.** Settled on 7 December 2026. `docs/reports-and-sponsor.md` section 11.1 now words each block with nothing to show. The risk block reads "No risk confirmed yet." with the line "Risks show here once the project manager confirms them in the risk register.", and with no note written, the note is absent.
- **The Arabic risks title.** Settled on 7 December 2026. The heading of the risks page becomes «المخاطر والمشكلات» in the step 3b build (`docs/prd.md` section 7, the step 3b list of changes to built work; `docs/spaces-and-registers.md` section 1.5).
- **Arabic number agreement.** Settled on 7 December 2026. Every Arabic pattern with a count takes the plural form the count needs, through the plural forms of `packages/i18n`, and a fixed plural is never put after every number (`docs/spaces-and-registers.md` sections 3.2 and 12). Where a label puts the word first, as «متعثّر 8», no plural form is needed (`docs/design-system.md` section 14.4).

One point was raised for the specifications after the fourth check, and is now settled: the date on each row of the sponsor's block 5.
- `docs/reports-and-sponsor.md` section 11.1 now words the date: "Needed by {date}" «مطلوب بحلول {date}» before it passes, and "Was needed by {date}" «كان مطلوبًا بحلول {date}» in its place once it has passed, in red text, because a date passed with the question still open is late.
- `docs/design-system.md` section 14.4, item 5 of the sponsor home, now gives both dates the same way: "Needed by" in the muted text colour, and "Was needed by" in the red text of section 3.3, because amber is never text.
- Section 11.1 also words the caption each row opens with: what is asked, "Decide" «قرار», "Approve" «موافقة» or "Escalated to you" «مُصعَّد إليك», then " · " and the date. On the seed the two rows read "Approve · Needed by Monday 15 March 2027" and "Escalated to you · Needed by Wednesday 24 March 2027".
- The screens already drew these words. No row draws a passed date, because both seeded dates fall after the demo date of 10 March 2027. So the mockup needs no change, and no image changes. The comment in the mockup's source cites section 11.1 for both wordings.
- All 60 images were rendered again into a separate folder and compared with the ones here: the same, byte for byte, with no script error and no sideways scrolling. A capture of block 5 alone, in English on desktop in light appearance and in Arabic on phone in dark, showed the captions and dates section 11.1 gives.

**The second check**, on 7 December 2026. It compared the screens and this review with the revised specifications:

| # | Where | What differed | Outcome |
|---|---|---|---|
| 1 | Plan, the timeline's title | It gave the planned date again: "Go-live is planned for 22 August 2027, 9 days before its contract date.", under a sentence that already gives 22 August 2027 | Fixed: "Go-live is planned 9 days before its contract date." «Go-live مخطط له قبل موعده في العقد بـ9 أيام.» (`docs/spaces-and-registers.md` section 12) |
| 2 | Run, the work bar's title | It repeated the opening sentence: "8 of the 12 commitments that have started are stuck." | Fixed: "6 of the 8 stuck commitments are late." «تأخّر 6 من أصل 8 التزامات متعثّرة.» (`docs/spaces-and-registers.md` section 12) |
| 3 | Run, the work bar's Arabic label | «6 متأخرة، 2 في خطر» put a fixed plural after each number, and so did the bar's spoken summary | Fixed: «متأخر 6، في خطر 2», the word before the number, in the label and the summary (`docs/spaces-and-registers.md` section 3.2; `docs/design-system.md` section 14.4) |
| 4 | The sponsor's Report sub-pages | Reports came before Stages | Fixed: Stages, then Reports, the order of `docs/spaces-and-registers.md` section 3.3. This row shows only on the sponsor's Report pages, so no image changes |
| 5 | Run's sub-page row, for the managers | It offered Meetings, which arrives with step 3d | Fixed: Tasks, Commitments and Decisions (`docs/spaces-and-registers.md` section 3.3) |
| 6 | The sponsor's risk block | The line under "No risk confirmed yet." was the screens' own | Fixed: the line of `docs/reports-and-sponsor.md` section 11.1, in both languages |
| 7 | This review | It still listed as raised, or as unspecified, the points the revision settled, and said the seed writes no status snapshot | Fixed: the list above, and the Plan, Run and sponsor entries below |
| 8 | Today, the Show more caption | Found while fixing the others. It named the next meeting at 10:00, which joins Today only from step 3d | Fixed: the caption names the five cards that are there (`docs/spaces-and-registers.md` section 4; `docs/design-system.md` section 8.1) |
| 9 | The sponsor's status card, the Arabic line under the status | Found while fixing the others. «ينتظر منك مدير المشروع، Layla Haddad، أمرين» differed from the specified pattern | Fixed: «ما ينتظره منك مدير المشروع، Layla Haddad: أمران», as `docs/reports-and-sponsor.md` section 11.1 and `docs/design-system.md` section 14.4 word it, with the count in its plural form |

Every count in the Arabic sentences of Run, and the distance in Plan's timeline title, now takes its plural form from the count, rather than a fixed word, so «12 التزامًا», «3 أشخاص», «بـ24 يومًا» and «19 التزامًا» are worked out, not typed. A count and its noun never break across lines. After the fixes, all 60 images were rendered again. The 12 images of Report did not change, because nothing on that screen changed. The changed screens were looked at in Arabic on phone in dark appearance and in English on desktop in light appearance, with full-page captures for the parts of the phone screens below the fold.

**The third check**, on 7 December 2026. It compared the sponsor's screens, and the reasons this review gives, with the specifications as revised again that day:

| # | Where | What differed | Outcome |
|---|---|---|---|
| 1 | The sponsor's home, the milestones block's Arabic heading | «ما أُنجز من المراحل الرئيسية وما يليها» used «المراحل», which names only the stages on Report → Stages | Fixed: «ما أُنجز من المعالم وما يليها», with a milestone «معلَم», plural «معالم» (`docs/reports-and-sponsor.md` section 11.1; `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` section 6.9) |
| 2 | The sponsor's home, the milestones block's Arabic words | «متأخرة», «متوقَّعة بعد موعدها» and the title's «متأخرة، ويُتوقَّع إنجازها» were feminine, while «معلَم» is masculine | Fixed in this block: «متأخر», «متوقَّع بعد موعده» and «متأخر، ويُتوقَّع إنجازه في 4 أبريل 2027.», on the drawing at tablet and desktop and on the list at phone size (`docs/reports-and-sponsor.md` section 11.1). The block has its own words. On Plan, a late phase keeps «متأخرة», and since the fourth check a late milestone reads «متأخر» (`docs/spaces-and-registers.md` section 6.9) |
| 3 | The sponsor's Report sub-pages | Stages and Reports were offered, though the seed sends no report to Omar Saleh | Fixed: Stages only. Reports is offered once a report has been sent to them (`docs/reports-and-sponsor.md` section 3; `docs/spaces-and-registers.md` sections 3.3 and 3.6). This row shows only on the sponsor's Report pages, so no image changes |
| 4 | The sponsor's home, health rings | Checked against the rule that the rings are for the project manager and co-manager only | No change needed: the home draws no ring at any size. Report → Health and the managers' Report home keep them (decision E30 in `docs/prd.md` section 2.2; `docs/design-system.md` section 14.4) |
| 5 | This review, `index.html` and the comments in the mockup's sources | Some reasons cited the working notes behind the revision, which are not part of the repository | Fixed: each reason now cites the decision in `docs/prd.md` section 2.2, or the section of the specification that states the rule |

After these fixes the mockup was built again and all 60 images were rendered again, with no script error and no sideways scrolling. Six images changed: the sponsor's home in Arabic, at every size, light and dark. The other 54 are the same, byte for byte. The sponsor's English images among them did not change, because the English words are the same and the Report row is not drawn on the home. The sponsor's home was looked at in Arabic on phone in dark appearance and on desktop in light appearance, with full-page captures, and the phone's milestones list was captured again without the tab bar over it.

**The fourth check**, on 7 December 2026. It compared Plan, Report and the sponsor's home with the specifications once more:

| # | Where | What differed | Outcome |
|---|---|---|---|
| 1 | Plan, the late milestone's Arabic word | Solution design accepted was marked «متأخرة», on the drawing at tablet and desktop and on the list at phone size. That is feminine, while a milestone «معلَم» takes masculine words everywhere in the product | Fixed: «متأخر». A late phase keeps «متأخرة», the Schedule's word for a late task, so Design still reads «متأخرة» (`docs/spaces-and-registers.md` section 6.9; `docs/design-system.md` section 14.4) |
| 2 | Report, the governance ring | It had three segments. `docs/reports-and-sponsor.md` section 5.2 sets two governance checks, and a ring has one segment per check (section 5.1; `docs/design-system.md` section 14.4) | Fixed: two segments, both fine on the seed, as section 5.4 reads it. The other six rings already had one segment per check: scope 3, schedule 6, finance 4, stakeholders 4, resources 3 and risk 4 |
| 3 | Report, the Arabic words under the rings and the card's title | «4 تحتاج إلى انتباه», «2 بلا بيانات» and «4 من 7 حلقات تحتاج إلى انتباه.» put the count first with no counted noun. «واحدة تحتاج إلى انتباه» and «واحدة بلا بيانات» were feminine, while a check «فحص» is masculine | Fixed: the count after a colon, with its noun in the form the count needs, as `docs/reports-and-sponsor.md` sections 2, 4.3 and 5.1 word it. The rings read «بحاجة إلى انتباه: 4 فحوص», «بحاجة إلى انتباه: فحص واحد», «بلا بيانات: فحصان», «بلا بيانات: 3 فحوص» and «بلا بيانات: فحص واحد», and the title «تحتاج إلى انتباه: 4 حلقات من 7.» The words and the title are now worked out from the segments, not typed. Each part keeps its own line under the ring, so the separating dot of section 5.1 is not drawn, in either language |
| 4 | The sponsor's home, the date on each row of block 5 | "Answer by" «الرد قبل», words no specification gives. `docs/reports-and-sponsor.md` section 11.1 calls this date the "decide by" date, and words it "Was needed by {date}" «كان مطلوبًا بحلول {date}» once it has passed | Fixed: "Needed by Monday 15 March 2027" «مطلوب بحلول الاثنين 15 مارس 2027», and the same for 24 March: the words section 11.1 gives for a passed date, before it passes. Settled since: section 11.1 now gives these words for the date before it passes, and the captions "Decide", "Approve" and "Escalated to you" (above) |
| 5 | This review | The third check's row 2 and the sponsor's milestones entry said Plan's word for a late phase was unchanged, which read as if no milestone on Plan used «متأخرة» | Fixed: both now say that on Plan a late phase keeps «متأخرة» and a late milestone reads «متأخر» |

After these fixes the mockup was built again and all 60 images were rendered again, with no script error and no sideways scrolling. Eighteen images changed: Plan in Arabic at every size, light and dark, and Report at every size, in both languages and both appearances, because the governance ring lost a segment. The other 42 are the same, byte for byte. Plan's English images did not change, because the English word is the same. The sponsor's images did not change either, because block 5 sits below the fold in every capture, so a capture of block 5 alone checked the new words in both languages on phone and desktop. The changed images were looked at: Plan in Arabic on phone in light appearance, on tablet in dark and on desktop in light, where the labels kept their places; Report in Arabic on phone in dark and on tablet and desktop in light, and in English on tablet in dark and on desktop in light. On tablet in Arabic the longer words wrap to one more line under some rings, and the rings stay in one row.

**The fifth check**, on 7 December 2026. It compared what Plan and this review say about starting the registers with `docs/spaces-and-registers.md` section 8 and `docs/prd.md` section 6:

| # | Where | What differed | Outcome |
|---|---|---|---|
| 1 | Plan, the empty-registers card under the timeline, in both languages | "Deputy drafts the risks, assumptions, stakeholders and the other registers from the contract, each entry with its source." «يصوغ النائب المخاطر والافتراضات وأصحاب المصلحة وبقية السجلات من العقد». Section 8 says code composes at once what comes straight from sources, so the registers start even with Deputy off: a stakeholder row for each person on the project except the project manager, an empty responsibility-matrix row for each confirmed deliverable, a communication item for each reporting or notice duty our side owes, and a quality check for each acceptance criterion. Deputy drafts only the judgement, and nobody drafts the stakeholder assessments or the budget. `docs/prd.md` section 6 and decision E31 in section 2.2 say the same | Fixed: "Almodeer adds what comes straight from the contract and the project’s people, such as a stakeholder row for each person on the project but you. Deputy drafts what needs judgement, such as the risks and assumptions. The budget and the stakeholder assessments are yours to write. Each entry shows its source, and nothing counts until you confirm it." «يضيف التطبيق ما يأتي مباشرة من العقد ومن أشخاص المشروع، كصفّ في سجل أصحاب المصلحة لكل شخص في المشروع عداك. ويصوغ النائب ما يحتاج إلى تقدير، كالمخاطر والافتراضات. أما الميزانية وتقييم أصحاب المصلحة فتكتبهما بنفسك. ولكل بند مصدره، ولا يُعتدّ بأي بند حتى تؤكده.» The card names the product, "Almodeer" «التطبيق», where the specification says code, as the product's own messages do (`docs/reports-and-sponsor.md` sections 12.7 and 12.11). The comment in the mockup's source cites section 8 and E31 |
| 2 | This review, Plan's second question | "No register is started yet, and Deputy drafts them from the contract." | Fixed: Plan's answer now says code fills what comes straight from the contract and the project's people, Deputy drafts what needs judgement, and the budget and the stakeholder assessments stay the project manager's to write (`docs/spaces-and-registers.md` section 8; decision E31) |

After these fixes the mockup was built again and all 60 images were rendered again, with no script error and no sideways scrolling. Six images changed: Plan on tablet in both languages, light and dark, and Plan on desktop in English, light and dark. The other 54 are the same, byte for byte. On phone in both languages, and on desktop in Arabic, the card's words sit below the fold, so a capture of the card alone checked the new words at every size, in both languages and both appearances. The card grows by one to four lines, most on phone in English, and the "Start the registers" button keeps its 44-point height. The changed images were looked at: Plan on tablet in Arabic in dark appearance and in English in light, and on desktop in English in light. So were the card captures on phone in Arabic in dark appearance, and on desktop in English and in Arabic in light.

The six questions:
1. Purpose: what is this screen for, in one sentence?
2. Next step: what is the one thing to do next, and is it obvious in two seconds?
3. Remove: what can be removed?
4. Holds up: does it survive no data, too much data, a slow network, Arabic, dark appearance and a screen reader?
5. Craft: is every pixel on the grid, and every transition purposeful?
6. Cover the text: with the words hidden, does the visual alone say whether things are fine?

## Today, for the project manager (`today/`)

What the reviewer found and what changed:
- **The ring was far from its sentence.** It sat at the far end of the header on tablet and desktop. It now sits at the start of "3 things need you today.", on the leading side in both languages. It is 96 points on desktop, 80 on tablet and 64 on phone.
- **The confidence word was far from the date.** On tablet it sat about 600 points from the date. Every row now reads "Yousef Karim · Due 14 Feb · Likely", on every size.
- **The confidence stones.** "Likely" was a solid ink stone, the strongest mark on the row. A green "Sure" sat beside "Past its due date". Now:
  - "Likely" is an outline stone;
  - "Sure" turns grey on a row past its date;
  - only "At risk" keeps its amber;
  - the confidence word is muted, so the red date leads.
- **The Show more caption** now names «المخاطر والمشكلات» in Arabic.
- **After the second check,** the caption no longer names the next meeting at 10:00. The next meeting joins Show more only from step 3d, so the caption names "Your commitments, Coming up, Risks and issues, the project at a glance and Prepared for you."

The six questions:
1. **Purpose.** What needs Layla Haddad now, on 10 March 2027.
2. **Next step.** The dark next-step card: "Solution design accepted is yours and is 3 days past its due date.", with "Open the task". It is the screen's one primary action.
3. **Remove.** Nothing more. Two cards follow the next step:
   - "Waiting for your decision": 33 facts, 1 decision to look back on, 4 people;
   - "Commitments at risk": three rows, with "See all".
   Everything else is behind Show more, and its caption says what is there.
4. **Holds up.**
   - Commitments at risk shows three, worst first, and "See all" holds the rest.
   - The ring and the work it counts carry a spoken summary, "0 of 3 handled today".
   - In Arabic each row reads from the right, with English names and dates kept whole.
   - In dark appearance the outline stone stays visible: it is a 1.5-point ring in the muted text colour.
   - No data and loading are not drawn here. The built page follows `docs/design-system.md` section 14.5: a skeleton shaped like the content, and an empty state that says what will appear.
5. **Craft.** The ring and the sentence share one line, and the ring's centre sits on the sentence's middle. Each row's chevron aligns with the card's trailing padding. Only the dates past due are red, so three late rows do not turn the card red.
6. **Cover the text.** Yes. The empty ring shows nothing is handled yet, and the three red dates show the work at risk is already late.

## Plan (`plan/`)

What the reviewer found and what changed:
- **The timeline could not show the contract date.** The title says Go-live is planned 9 days before its contract date, but nothing drew that date, and Go-live was not named on tablet or phone. Now:
  - the contract date is a 1.5-point line in the muted colour, labelled "Contract date · 31 Aug 2027 · clause 4.4";
  - each milestone with a deadline has a thin line to a tick at its deadline: 7 March, 30 April, 15 June and 3 August. Go-live has no tick, because the contract line is its deadline;
  - Go-live is named at every size. On tablet the next three milestones and Go-live are named, and the rest are dated;
  - on phone, each milestone row reads "Planned 25 Apr · due 30 Apr", and a contract-date row follows Go-live.
- **Plan and Report gave two answers to "when do we finish?".** A quiet note under the timeline now says: "These are the Schedule's planned dates. With unfinished work moved after today, Go-live lands on 26 September 2027; the likely finish in Report is 8 December 2027." The specifications have since adopted this note (`docs/spaces-and-registers.md` section 6.9).
- **Progress on a phase bar was a faint change of tone.** The done part and the rest are now 2 points apart. The phase's label says "53% done · Late" under Design, and "Behind" under Build and integrate.
- **The month label "Mar" was pushed off its column** to make room for the Today label. Month labels now stay on their columns. "Today" sits at the top of its line, above the milestones.
- **The short Start-up phase looked like a point,** like a milestone. Phase bars are now at least 16 points long, with near-square ends when short.
- **Placing the labels.** Milestone labels are now placed in up to four rows so that none overlaps another, and a label that crosses a line gets a background behind it. This is new in this review.
- **After the second check, the card's title no longer repeats the planned date.** It read "Go-live is planned for 22 August 2027, 9 days before its contract date.", under a sentence that already gives 22 August 2027. It now gives only the distance, "Go-live is planned 9 days before its contract date." «Go-live مخطط له قبل موعده في العقد بـ9 أيام.», as `docs/spaces-and-registers.md` section 12 sets. The distance is worked out from the key date and its contract date, and the Arabic count takes its plural form. The sentence above keeps both dates, as section 3.2 words it.
- **After the fourth check, the late milestone's Arabic word agrees with «معلَم».** Solution design accepted was marked «متأخرة», which is feminine. It now reads «متأخر», on the drawing at tablet and desktop and on the phone's list, as `docs/spaces-and-registers.md` section 6.9 sets for every word that agrees with a milestone. A late phase keeps «متأخرة», so Design still reads «أُنجز 53% · متأخرة».
- **After the fifth check, the empty-registers card says who fills what.** It said Deputy drafts the risks, assumptions, stakeholders and the other registers from the contract. `docs/spaces-and-registers.md` section 8 splits the work three ways: code composes at once what comes straight from sources, so the registers start even with Deputy off; Deputy drafts the judgement; and nobody drafts the stakeholder assessments or the budget (decision E31 in `docs/prd.md` section 2.2). The card now reads "Almodeer adds what comes straight from the contract and the project’s people, such as a stakeholder row for each person on the project but you. Deputy drafts what needs judgement, such as the risks and assumptions. The budget and the stakeholder assessments are yours to write. Each entry shows its source, and nothing counts until you confirm it.", and the Arabic says the same.

The six questions:
1. **Purpose.** What was committed to Qamar Health Cluster, and when the Schedule plans to deliver it.
2. **Next step.** "Start the registers", the screen's one primary button. No register is started yet. When they start, code fills what comes straight from the contract and the project's people, Deputy drafts what needs judgement, and the budget and the stakeholder assessments stay the project manager's to write (`docs/spaces-and-registers.md` section 8; decision E31 in `docs/prd.md` section 2.2).
3. **Remove.** Nothing remains to remove. The sentence gives the two dates and the card's title the distance between them, so the two no longer repeat each other. The timeline's words for each phase moved into the label column, so the bars carry no words at their ends.
4. **Holds up.**
   - With no milestone, the specification's empty sentence is "Add a milestone to see the timeline."
   - With many milestones on tablet, only the next three and Go-live are named, and the rest show their dates.
   - In Arabic, time runs from right to left and the labels read from the right.
   - In dark appearance the 2-point gap keeps done and remaining apart, where colour alone did not.
   - The drawing's lines are hidden from screen readers. Its labels are text, so a reader hears every name and date.
5. **Craft.** Rows are 44 points high on tablet and 36 on desktop, as section 14.4 sets for touch and pointer. A label that crosses the Today or contract line has a background behind it. Both lines run from the top row to the axis, and the contract line sits behind the bars.
6. **Cover the text.** Yes, now. Without the words:
   - the red diamond sits before the Today line and past its deadline tick;
   - Design ends in red and Build and integrate in amber;
   - Go-live sits just before the contract line.
   So the plan still makes the contract date, but the design work is late.

## Run (`run/`)

What the reviewer found and what changed:
- **The work bar's card title was wrong.** It said 6 of the 8 stuck commitments were past their due date, but the seed has 5 past due and 1 landing late. The review first gave it the specification's words of the time, "8 of the 12 commitments that have started are stuck.", which repeated the opening sentence. After the second check:
  - the title reads "6 of the 8 stuck commitments are late." «تأخّر 6 من أصل 8 التزامات متعثّرة.», as `docs/spaces-and-registers.md` section 12 sets. "Late" counts the reasons overdue, will miss and lands late, so the commitment landing late is counted correctly;
  - the title takes the other cases of section 12 when the counts call for them: none late, all late, one stuck, none stuck;
  - the counts come from the 12 started commitments and their reasons, not from typed numbers;
  - the bar's label reads "6 late, 2 at risk", and in Arabic «متأخر 6، في خطر 2», the word before the number, as `docs/design-system.md` section 14.4 sets.
- **The three things were not the specification's.** `docs/spaces-and-registers.md` names three:
  - decisions past their "decide by" date;
  - your own stuck commitments that others wait on;
  - the stuck commitments that matter most.
  No decision is past its date, so that card is dropped, not shown empty. The three are now:
  - "Who needs you": Tariq Habib, Sami Odeh and Yousef Karim wait on Solution design accepted, which is Layla's and 3 days past its due date;
  - "Write the solution design document": Yousef Karim, due 14 Feb, 24 days past its due date. It holds up 19 commitments;
  - "UX design and clickable prototype": Dana Yassin, due 10 Feb, 28 days past its due date. It holds up 17 commitments, and Dana Yassin raised it on 4 Mar.
  The Meetings card is gone, because meetings arrive with step 3d. After the second check, Meetings is also gone from Run's sub-page row, which now holds Tasks, Commitments and Decisions, because Meetings is not offered before step 3d (`docs/spaces-and-registers.md` section 3.3).
- **The Arabic name broke across lines.** «Solution design accepted» now stays on one line with its quotation marks.
- **Touch targets.** "Open the commitment" has a 44-point hit area on phone and tablet.
- **The days past due.** These are now on their own line in the stuck cards, so a separator no longer hangs at a line's end. This is new in this review.
- **Arabic counts.** After the second check, every count in the Arabic sentence and cards takes its plural form from the count: «من أصل 12 التزامًا», «وينتظرك 3 أشخاص», «بـ24 يومًا», «يعطّل 19 التزامًا» (`docs/spaces-and-registers.md` section 3.2).

The six questions:
1. **Purpose.** How the work is going, and who needs Layla.
2. **Next step.** "Open the commitment" under "Who needs you": three people are waiting on Layla's own late commitment.
3. **Remove.** Nothing remains to remove. The sentence counts the stuck commitments and the people waiting, and the card's title says how many of the stuck are late, so the two no longer repeat each other. The cards carry no decision or meeting slot that has nothing in it.
4. **Holds up.**
   - With nothing stuck, the specification's sentence is "{moving} of the {n} commitments that have started are moving, and none is stuck."
   - The bar has room for any count. Its parts are labelled with numbers, and "16 start later" sits beside it, not inside it.
   - The bar carries a spoken summary: "Done 4, moving 0, stuck 8: 6 late and 2 at risk. 16 start later." In Arabic: «أُنجز 4، ويتقدّم 0، وتعثّر 8: متأخر 6، وفي خطر 2. و16 تبدأ لاحقًا.»
   - In Arabic the bar fills from the right, and the English names stay whole.
5. **Craft.** The three cards share one row on desktop and stack on tablet and phone. Each ends in the same small button, aligned to the card's padding. The bar's parts are 2 points apart.
6. **Cover the text.** Yes. Red and amber fill two thirds of the bar, and the done part is short, so the work is not fine.

## Report (`report/`)

What the reviewer found and what changed:
- **A second visual came before the opening sentence.** The lifecycle track sat there on tablet and desktop, and was missing on phone. It is removed from the home. The stage is named in the eyebrow only: "Report · Stage 1 of 4 · Starting up".
- **The rings ran to two rows on tablet,** which pushed Reports and the forecast down. The seven rings are now 72 points, in one row on tablet. They are 96 on desktop and 64 on phone.
- **The Risk ring with too little data gave no way forward.** Under "Too little data" it now offers "Confirm the risk register to see this.", as `docs/reports-and-sponsor.md` section 5.3 words it, as a link with a 44-point hit area.
- **The forecast's labels changed with the size,** and its band used a colour outside the tokens. Now:
  - every size shows the same labels: Today, "Contract date · 31 Aug 2027 · clause 4.4", "Likely to miss the contract date" in red, "8 Dec" by the dot and "26 Sep" at the band's start. A label wraps to a second or third line when the card is narrow, rather than being dropped;
  - the colour outside the tokens is gone. The band has a 1-point outline in the muted colour, and its fill comes from the tokens;
  - the part of the band past the contract date is red, because the likely date is past it (section 14.4).
- **Arabic money.** Amounts read «406,500.00 ريال». The sentence is the specification's: «أُنفق 406,500.00 ريال مقابل عمل قيمته 374,400.00 ريال.»
- **The budget card** now opens with that sentence. The specification's second sentence and its three items follow, in both languages: "At the rate so far the work will cost SAR 3,908,653.85, against a budget of SAR 3,600,000.00."
- **After the fourth check, the governance ring has two segments,** one for each governance check of `docs/reports-and-sponsor.md` section 5.2. It had three. Every ring now has one segment per check of that section.
- **After the fourth check, the Arabic words under the rings take the specification's form.** The count follows a colon, with the noun «فحص» in the form the count needs: «بحاجة إلى انتباه: 4 فحوص», «بلا بيانات: فحصان», «بحاجة إلى انتباه: فحص واحد». The card's title reads «تحتاج إلى انتباه: 4 حلقات من 7.» (`docs/reports-and-sponsor.md` sections 4.3 and 5.1). The words and the title are worked out from the segments, so they cannot disagree with the drawing.

The six questions:
1. **Purpose.** What Layla tells people, and what they see: Omar Saleh sees the project at risk since 8 March 2027.
2. **Next step.** "Open the communication plan" in the reports card. No report is scheduled yet, and reports are prepared on the dates that plan sets.
3. **Remove.** Nothing more. The lifecycle track has gone. Readiness counts are left off, because they have no source yet.
4. **Holds up.**
   - With too little data, a ring is drawn dashed. Its words say what is missing and what to do, as Risk shows.
   - With too little data for a forecast, the visual is not drawn, and the sentence says what is missing (`docs/design-system.md` section 14.5).
   - In Arabic the forecast and the budget run from the right, and amounts read in riyals.
   - In dark appearance the dashed "without data" arcs stay distinct from the filled arcs.
5. **Craft.** One row of seven rings on tablet and desktop, with labels under each. The forecast's labels sit in rows above the band, and none crosses the Today or contract line.
6. **Cover the text.** Yes:
   - four rings carry red or amber arcs;
   - the forecast band lies wholly past the contract line, and is red;
   - the budget bar runs past the budget line into red.

## The sponsor's home (`sponsor/`)

What the reviewer found and what changed:
- **Two demo states.** The risk map showed the state after journey R1. The risk block now reads "No risk confirmed yet.", then, after the second check, the line `docs/reports-and-sponsor.md` section 11.1 gives: "Risks show here once the project manager confirms them in the risk register." «لم يُؤكَّد أي خطر بعد. وستظهر المخاطر هنا بعد أن يؤكّدها مدير المشروع في سجل المخاطر.»
- **A note and a time that the seed did not hold.** The status card has no note, because the seed writes none, and with no note the note is absent (section 11.1). "Updated 10 March 2027, 09:00" is the time of the first status snapshot, which the demo seed writes at 09:00 on Wednesday 10 March 2027 (`docs/reports-and-sponsor.md` section 18.1).
- **The Arabic line under the status.** After the second check it reads «ما ينتظره منك مدير المشروع، Layla Haddad: أمران», as section 11.1 words it, with the count in its plural form. The name and the count stay together on one line.
- **The sponsor's Report sub-pages.** After the second check they were Stages, then Reports, in the order of `docs/spaces-and-registers.md` section 3.3. After the third check the sponsor is offered Stages only. A sub-page is offered only while it holds something the person may read, so Reports is offered once a report has been sent to them, and the seed sends none (`docs/reports-and-sponsor.md` section 3; `docs/spaces-and-registers.md` sections 3.3 and 3.6). The row shows only on the sponsor's Report pages, so no image here changes.
- **The milestones block in Arabic.** After the third check its heading reads «ما أُنجز من المعالم وما يليها». «المراحل» names only the stages on Report → Stages, and a milestone is «معلَم», plural «معالم». The words in the block agree with «معلَم», so they are masculine: "Late" is «متأخر», "Expected after its due date" is «متوقَّع بعد موعده», and the card's title says «متأخر، ويُتوقَّع إنجازه في 4 أبريل 2027.» after the milestone's name (`docs/reports-and-sponsor.md` section 11.1; `docs/design-system.md` section 14.4). The block has its own words. On Plan, a late phase keeps «متأخرة», and since the fourth check a late milestone reads «متأخر» (`docs/spaces-and-registers.md` section 6.9).
- **No health rings.** The home draws no health ring at any size, and did not before. The rings are for the project manager and co-manager only, on Report → Health and as the visual of their Report home (decision E30 in `docs/prd.md` section 2.2; `docs/design-system.md` section 14.4).
- **Lines crossed labels on the milestone track.** The Today line ran through "Due 30 Apr · Annex B, M3", and gridlines passed behind labels. Now:
  - labels have a background behind them;
  - a due label that would cross the Today line moves clear of it;
  - "Today" sits at the top of its line.
- **On phone, the track was below the fold and the greeting was missing.** With no note, the track now starts above the fold on phone. "Good morning, Omar" shows on every size.
- **The sponsor's Plan list.** The reviewer asked for Scope and quality, Stakeholders, and Charter and plans. `docs/spaces-and-registers.md` offers a sub-page only while it holds an entry the person may read.
  - Charter and plans is added.
  - Scope and quality, Risks and issues, and Stakeholders appear once the journeys confirm an entry in them.
- **What Layla needs from Omar.** Each request now has one button, "Approve" or "Decide", as `docs/reports-and-sponsor.md` section 11.2 sets. This is new in this review.
- **After the fourth check, each request's date reads "Needed by".** It read "Answer by Monday 15 March 2027" «الرد قبل الاثنين 15 مارس 2027», words no specification gives. It now reads "Needed by Monday 15 March 2027" «مطلوب بحلول الاثنين 15 مارس 2027», the words `docs/reports-and-sponsor.md` section 11.1 now gives before the date passes, and it becomes "Was needed by {date}" «كان مطلوبًا بحلول {date}» in red text, as the same section and `docs/design-system.md` section 14.4 word it, once the date passes. Each caption starts with what is asked, "Approve" «موافقة» or "Escalated to you" «مُصعَّد إليك» on the seed, as section 11.1 words it. Block 5 sits below the fold in every capture, so no image here changes.
- **Arabic money and touch targets** are fixed as on Report. "Why" and "How this status is set" are 44 points high.

The six questions:
1. **Purpose.** Omar's read-only view of the project: its status and finish, the milestones, the budget, the risks, and what Layla needs from them.
2. **Next step.** "Layla Haddad needs 2 things from you", under the status, leading to the two requests:
   - approve a second developer for the integration, by Monday 15 March 2027;
   - decide on asking Qamar for the interface specification, by Wednesday 24 March 2027.
3. **Remove.** Nothing more. The risk map is not drawn until a risk is confirmed. "Since you last looked" says plainly that it has nothing yet.
4. **Holds up.**
   - Every block has its seeded state: no risk, no note, and nothing since the last visit.
   - In Arabic the status, the track and the requests read from the right, with English names and the whole dates in their place. The milestones block's words agree with «معلَم», a milestone.
   - In dark appearance the amber diamond keeps its darker edge, so it stays distinct from the card.
   - The track's labels are text, so a screen reader hears each milestone, its due date and when it is expected.
5. **Craft.** Each request ends in one button, aligned to the card's padding. On the track, each row with a due date drops 8 points, so its due label sits above the line and clear of the diamond.
6. **Cover the text.** Yes, for the blocks that have data:
   - the amber stone shows the status;
   - the red diamond sits past its due tick and past Today;
   - the amber diamond sits after its due tick;
   - the budget runs into red.
   The risk block has no visual yet, because a visual is not drawn without data (`docs/design-system.md` section 14.5).

## Each finding and its outcome

| # | Where | Outcome |
|---|---|---|
| 1 | Run, work-bar title | Fixed: "6 of the 8 stuck commitments are late.", with counts worked out from the reasons (second check; `docs/spaces-and-registers.md` section 12) |
| 2 | Demo state across screens | Fixed: every screen at the seeded state |
| 3 | Plan against Report, finish date | Note added under the timeline; the specifications adopted it (`docs/spaces-and-registers.md` section 6.9) |
| 4 | Plan timeline, contract date and Go-live | Fixed: contract line, deadline ticks, Go-live named at every size |
| 5 | Report, lifecycle track | Fixed: removed from the home |
| 6 | Run, the three things | Fixed: the specification's three, with no empty card |
| 7 | Sponsor, note and "Updated" | Fixed: no note drawn; the seed writes the first snapshot at 09:00 (`docs/reports-and-sponsor.md` section 18.1) |
| 8 | Today against the design system | Screens unchanged; the design system now says three things at every size (`docs/design-system.md` sections 8.1 and 14.1) |
| 9 | Phone touch targets | Fixed |
| 10 | Today, "Likely" stone | Fixed |
| 11 | Today, confidence beside the date | Fixed |
| 12 | Today, ring beside its sentence | Fixed |
| 13 | Plan, second sentence | Fixed in the second check: the sentence keeps both dates and the timeline's title gives only the distance (`docs/spaces-and-registers.md` sections 3.2 and 12) |
| 14 | Plan, done and remaining parts | Fixed: 2-point gap and "53% done" |
| 15 | Report, rings on tablet | Fixed: seven rings of 72 in one row |
| 16 | Report, Risk ring action | Fixed |
| 17 | Report, forecast labels and band | Labels fixed; the band follows section 14.4, which the reviewer read differently |
| 18 | Arabic money | Fixed |
| 19 | Arabic wording | «سننجزه» and «المخاطر والمشكلات» fixed; the two "at risk" terms stay apart on purpose |
| 20 | Arabic, English name split | Fixed |
| 21 | Sponsor track, lines through labels | Fixed |
| 22 | Plan axis, "Mar" moved | Fixed |
| 23 | Dates split across lines | Fixed |
| 24 | Plan, Start-up drawn as a dot | Fixed: minimum bar length |
| 25 | Phone tab bar, dot and Deputy label | Fixed |
| 26 | Sponsor, note direction in Arabic | No note is drawn; the built note keeps its own direction |
| 27 | Sponsor on phone, fold and greeting | Fixed |
| 28 | Sponsor's Plan list | Charter and plans added; the others appear once they hold an entry |
