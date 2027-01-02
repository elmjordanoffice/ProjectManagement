# Foresight (Phase 4)

`docs/prd.md` section 7 sets Phase 4 and its "Done when". This note designs the build. It covers what the brief asks of foresight (the rehearsal room, "What if…", probabilistic forecasts, the silence radar and the private milestone review; the seven domain dials became step 3c's health rings, `docs/prd.md` section 2.3, item 6), what step 3c left for this phase (`docs/reports-and-sponsor.md` sections 6.5 and 19), and the owner's build order of 13 December 2026 (`docs/prd.md` section 2.5), which puts Phase 4 after step 3h and before Phase 5's project-management parts, step 3g and the Microsoft block. Section 17 lists what this note decided where those left it open, as E87 to E107; `docs/prd.md` section 2.2 records each of them.

Steps 3a to 3c, 3f and 3h are built. In a project manager's words, this phase answers five questions:
- **"How sure can I be about the finish date?"** Not one date but what the project's own weeks so far say: if the rest goes like each four-week stretch of work we have had, how many of them land by the contract date, and how late the slowest one lands. Too early says so.
- **"What happens if…?"** Change one thing (a client approval arrives late, the build starts before the design is signed, holidays are added, a feature moves after go-live) and see the dates, the money and every commitment move, before anything in the real plan changes, with up to three options side by side.
- **"How could this project fail?"** Before kickoff, and at any time after, the ways this project is most likely to go wrong, each built from facts in the contract, the Schedule, the registers and earlier projects' lessons, with what could be changed now.
- **"What should I have heard by now?"** The commitments, replies, dependencies and parties we expected word on and have not had, with one tap to ask. It is about missing information on work and promises, never about watching people.
- **"How am I doing as a project manager?"** At each milestone, for my eyes only: what I caught early, what I caught late, how my decisions turned out, and one habit to work on. Never shared, never compared, never counted.

The tables, functions and privacy rules are in `docs/architecture.md` section 3.16, and this note follows them. The visuals are drawn as `docs/design-system.md` section 14 sets.

It reuses, without building again:
- the schedule engine (`packages/schedule`: `schedule`, `moveUnfinishedWork`, `plannedPercentAt`, the calendar with its working weekdays and holidays, and the sprint layout), and Plan → Schedule's preview-then-apply pattern with one change and one undo (`docs/plan-and-tasks.md`);
- step 3a's contract dates, payment terms, penalties, delivery rules, review periods and outgoing documents with approval (`docs/living-plans.md`);
- commitments, check-ins, chains and people prompts (`docs/commitments.md`), unchanged;
- step 3b's registers (risks, assumptions, issues, dependencies, lessons, decisions with their outcomes) and gap checks (`docs/spaces-and-registers.md`);
- step 3c's status rule, finish forecast, cost forecast, health rings, status snapshots and the Today warning (`docs/reports-and-sponsor.md` sections 5 to 10);
- step 3f's release forecast, flow forecast and the three ways of running work (`docs/delivery-and-agile.md` sections 12.3, 14.4 and 17.3);
- step 3h's lessons offered to projects (E76) and the read-only guard on archived projects (`docs/knowledge-and-archive.md` sections 10 and 14).

**Meetings, minutes and the conversation come after this phase.** By the owner's build order, steps 3d, 3e and 3g are built later. Nothing here leans on them. Section 15 says what they will add (a meeting attended counts as word from a party; minutes become a source of signs).

### Two parts: 4a and 4b

| Part | What it holds | Why here |
|---|---|---|
| **4a. What could happen** | The progress history (each task's percent over time, and its actual start and finish); the finish forecast's chances, replayed from the project's own four-week stretches, sprints or weeks of flow; the critical path's own pace; the outside view from the organisation's finished projects; "What if…": scenarios, levers, results for dates, money and commitments, comparison, applying and undo | It needs no AI, so it can ship on code and tests alone. "What if…" and the chances share one engine, and both rest on the progress history, which must exist and gather weeks before the chances can say anything |
| **4b. What we might miss** | The rehearsal room (signs found by code, ways to fail drafted by Deputy, answers); "Not heard yet", the silence radar; the stakeholders ring's "Parties gone quiet" check; the private milestone review with its habit | It holds this phase's two Deputy tasks, judged by an evaluation as well as tests, and its two strictest privacy rules (the radar is never about people; the review is the project manager's alone). The rehearsal room's "Try it" opens 4a's "What if…" |

Decision E87. Where this note says "this phase", it means both parts. Each section heading names its part where it holds only one.

## 1. Done when

Checked on the seeded demo, with today pinned to Wednesday 10 March 2027 and Deputy answering from hand-written fixtures. Where an item says so, a server test moves the pinned date and plays the fixture of section 14.2 forward. The Qamar patient portal (QPP), Wadi Ghaim refill app (WGR), Jabal Sahr clinics booking (JSB) and Qamar lab results app (QLR) keep their figures from steps 3a to 3h. This phase adds no new fictional organisation, person or project.

### 1.1 Gate 4a: what could happen

1. **Progress is kept over time.** Every change to a task's percent complete adds a row to the progress history, dated with the project's today, and a database test finds that no role can update or delete one. A task's first move above 0% records its actual start, and reaching 100% its actual finish. On QPP the seed's history (section 14.1) gives Requirements workshops an actual start of 24 January 2027 and finish of 4 February 2027; the task sheet shows them under "Actual" «الفعلي». A task finished before this phase reads "Actual dates are kept from 10 March 2027; this one shows its Schedule dates." (section 4).
2. **Chances say when it is too early.** On QPP on 10 March 2027, Layla Haddad's forecast card on Report → Health keeps step 3c's title, band and sentence, "Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).", and adds beneath it "Too early for chances: they need eight four-week stretches of work, and this project has 5." Omar Saleh, the sponsor, reads the same line under the status on their home, and Yousef Karim on Report's forecast card. Nothing new is drawn (section 5.4).
3. **Chances from the project's own stretches.** A server test plays QPP's fixture progress forward to Sunday 28 March 2027. The card now reads, under step 3c's sentence, how many of the eight make the contract date and when the slowest ends. As built, none of the eight does: "None of 8 makes 31 August 2027. Slowest: 8 February 2029." (section 14.4). The band runs from the earliest date to the slowest stretch's date, with one dot per stretch on the timeline and the likely date as the ink dot. A property test on generated plans finds that the slowest date is never before the earliest, that m is never more than k, that a stretch slower than 0.2 is drawn as "Beyond {date}" and counted after the contract date, and that the same inputs on the same day give the same figures for every reader (section 5).
4. **The method in plain words, and the basis.** "How this forecast is worked out" gains "How the chances are worked out", in English and Arabic, and "Show the 8 stretches" lists each stretch's dates, its work done, its work planned and its pace, and the date it would give. The critical path's own pace shows beside the pace of all work free to go ahead, or "The critical path has had too little planned work to measure yet." (sections 5.2 and 5.3).
5. **Owners' check-ins never move the chances.** A server test lowers three check-ins on QPP to "Will miss" and finds the stretches, the dates and m unchanged (E90).
6. **Sprints and flow.** On WGR, a server test closes sprints with the fixture's points. With 4 closed, Release 2's card reads "Too early for chances: they need five closed sprints, and 4 have closed." With 5, it reads "If every sprint from now went like each of the last 5, Release 2 would be done by its due date, 1 July 2027, in {m} of them, and at the slowest by {slowest}." On JSB, converted to continuous flow as in step 3f, a server test moves the date until eight four-week stretches hold finished items, and the flow forecast gains its chances the same way (section 5.5).
7. **The outside view stays honest.** Layla's Report → Health shows, below the forecast, "Too few finished projects to compare with: 3 are needed, and the organisation has no other finished project run step by step." on the seed (Qamar lab results app counts once its fixture has archived it with a first baseline holding its key date and an actual finish). A server test adds three finished fixture projects and one under way in a second test organisation and finds, on the one under way, the line "Of our 3 other finished step-by-step projects, 3 finished after their first baseline's date, by 13 to 45 days." with no project named, for that organisation's managers only (section 5.6).
8. **"What if…" changes nothing until applied.** On QPP, Layla opens Plan → Schedule → "What if…" «ماذا لو…» and makes the scenario "Hosting approved seven weeks late" with one change: "The client's written approval of the hosting company arrives on 3 May 2027." The result reads, answer first, the key date, each contract milestone against its date, the commitments that would land after their due dates, the payments that move and when they would fall due under clause 8.3, and the penalty readings of item 12. Worked out with the code that ships (section 14.4), holding Production environment ready until 3 May 2027 uses its slack: Go-live stays on 26 September 2027, no payment moves, and the result says so, with Production environment ready starting on 3 May 2027 rather than 19 April 2027 under "What else moves". A database test takes the plan's fingerprint before and after and finds them equal (section 6).
9. **Sliders, steppers and toggles, live.** On a 390-wide phone, dragging the duration of Client review of the design from 10 to 15 working days updates the result's first sentence before the slider is released, with the engine run in the app; when the slider rests, the server's figures replace the app's, and a test finds them equal on the fixture (section 6.5).
10. **Up to three options, side by side.** Layla adds "Start the build while the design is reviewed" (Build appointment booking starts when UX design and clickable prototype is half done) and "Holidays from 16 to 20 May 2027" (as Layla types them). "Compare" shows the three with the plan as it is: on a desktop as columns, on a phone as one card per scenario that the reader swipes between, each card's first line its key date. A fourth in the comparison is refused with "Compare up to three at a time." (section 6.6).
11. **Applying, with undo.** Layla applies "Start the build while the design is reviewed". The Schedule changes as one change; "Undo" on the scenario, or in the Schedule, puts every task back. When Hana Aziz has changed a task the scenario touches since it was worked out, applying is refused whole: "Since this was worked out, Hana Aziz changed Build appointment booking. Work it out again before applying." A change of scope never applies to the Schedule: "Move Build secure messaging to after go-live" offers "Draft a change request" «صياغة طلب تغيير», which opens a draft under clause 10 with the scenario's effect filled in, and sends nothing. The baseline and the contract dates never change from a scenario (section 6.7).
12. **Penalties, read both ways.** The first scenario that moves Go-live (on the demo, "Holidays from 16 to 20 May 2027") asks once "Which date does the delay penalty count from?" with the confirmed penalty of clause 9.1 and the milestones owed to Qamar Health Cluster. Once Layla picks Go-live, every result that lands Go-live after 31 August 2027 shows "If the delay is ours: SAR 24,000.00 for each full week (clause 9.1), at most SAR 480,000.00 (clause 9.2)." with two figures, full weeks only and part weeks counted, and "Whether a delay is ours is for the contract and the parties to settle." At the likely date of 8 December 2027 these read SAR 336,000.00 and SAR 360,000.00 (section 6.4).
13. **Who may use it.** "What if…" is offered to the project manager and co-manager only. Yousef, Omar, Salma Rahman and Rami Aoun see no "What if…", and a direct call to every scenario route as each of them is refused; the row-level security test covers every new table for every role.
14. **Figures worked out again.** Once the branch is built, every figure section 14.4 lists for 4a is computed again with the code that ships, and this note, its journeys and fixtures are corrected wherever one differs.

### 1.2 Gate 4b: what we might miss

15. **The rehearsal room finds signs.** On QPP, Layla opens Plan → Rehearsal room «غرفة التمرين» and presses "Rehearse the project" «التمرين على المشروع». Code finds the signs of section 7.2 that hold, each with its facts and sources, among them: Client review of the design, owed by Qamar Health Cluster, sits on the critical path; clause 1.3 leaves public holidays out of working days, and the project calendar has none entered; clause 4.3 and Annex B give the testing release two dates; the assumption that test environments are available when integration starts was to be verified by 1 March 2027 and is still open; the dependency on the client's written approval of the hosting company is needed by 15 March 2027; the lesson "Hosting approval took seven weeks, not ten working days." from an earlier project with the same client; and Go-live already lands after 31 August 2027 if the rest goes to plan. A fixture without each condition keeps that sign quiet (section 7.2).
16. **Ways it could fail, with what to change.** Deputy's fixture joins the signs into four ways the project could fail, the closest first, each in at most two sentences citing its signs, each with two or three things to change and what each would cost or move. One fixture way whose text holds "six weeks", in none of its signs, is dropped, and the page reads "Kept 4, dropped 1". The order is code's, by how close each way is to happening, never a chance Deputy states (section 7.3).
17. **Answers.** On each way and each sign Layla can choose "Make it a risk" (a draft risk linked to its signs, confirmed as any draft), "Try it in What if…" (opens a scenario with the matching change already set), "We have this covered" or "Not likely here", the last two with a reason that is kept. "Rehearse again" makes a new rehearsal; the earlier one stays, read-only, with its answers (section 7.4).
18. **With Deputy off,** the rehearsal room lists the signs, each with code's own words and the fixed things to change of section 7.2, and every answer works; it is not grouped into ways.
19. **Rehearsal before kickoff.** A server test creates a project through the New project route in Starting up: Report → Stages lists "Rehearse how the project could fail" «التمرين على ما قد يُخفق المشروع» in Starting up's readiness, unmet until a rehearsal is held, and the managers' Today offers it once. QPP's readiness, already under way (the seed keeps it in Starting up with its work begun), is unchanged, and its Today offers no rehearsal (section 7.5).
20. **The rehearsal's evaluation passes.** `packages/eval/rehearsal` holds 40 hand-written cases in English and Arabic. In CI the recorded answers replay and meet the thresholds of section 13.3; a change to the prompt or schema fails the build until a live run meets them.
21. **Not heard yet.** On QPP on 10 March 2027, Run → Not heard yet «لم يصلنا بعد» opens with how many answers are due by today, and has three silences, the soonest needed first. Among them: "The client's written approval of the hosting company", needed by 15 March 2027, with the days since the last word on it drawn; and the contract's duty under clause 5.2, past its date with nothing recorded as done. Client review of the design isn't there: it waits for two designs of ours that are late, so its owner is asked nothing; once both are done, it stands under Qamar Health Cluster, whose last word was on 17 February 2027, and the page opens "No word for 21 days from the client". Each names a record or a company, never a person (sections 8.1 and 8.2).
22. **Asking for word.** A server test moves the date to 24 March 2027, when Yousef's last check-in on Write the solution design document, on 2 March, is more than 10 working days old (the fixture records progress through the task panel as Layla, not as Yousef's check-ins); the line appears. Layla presses "Ask for word" «طلب إفادة»: Yousef's Today reads "Layla asked today" beside the commitment, with the one-tap check-in; once Yousef checks in, the line goes. Once both designs are done, the client's review can start and Qamar Health Cluster has its line: "Write to Qamar Health Cluster" prepares a message naming Client review of the design and its date, which reaches no one until Layla opens it in their own email, which approves it, and marks it sent; the line then reads "Asked 24 March" (section 8.3).
23. **Heard, or not needed.** "We heard" «وصل الخبر» asks how, by phone, in a message or in a meeting, and quiets the line for 10 working days; "Not needed" «غير مطلوب» closes it until the record's date changes. Each is one press with no sheet, leaves its words where the line stood, and can be taken back the same day. Both are kept with who answered.
24. **Never about watching people.** A database test reads the catalogue's dependencies of `app.not_heard` and finds no read of `last_seen`, sign-ins, the inbox's read marks, `ask_question`, What Deputy did or any audit table. The page offers no filter, sort or group by person, and a server test finds no count by person in any response. Yousef, Omar, Salma and Rami are offered no Not heard yet, and a direct call is refused. The people prompts of `docs/commitments.md` section 8, "Has gone quiet" among them, are unchanged and stay the project manager's alone (sections 8.1, 8.4 and 11).
25. **Parties gone quiet, in the stakeholders ring.** On Report → Health, the stakeholders ring gains the check "Parties gone quiet" «أطراف انقطع خبرها», which counts none on 10 March 2027, while what Qamar Health Cluster owes waits for our late designs, and counts Qamar Health Cluster and opens its line once they are done; the ring is still drawn for the managers only (E30; section 8.5).
26. **The private review is ready.** On 10 March 2027, what is private to Layla at the foot of Today says that two reviews are to read, and nothing on the page itself does. The way to them opens the review of Solution design accepted, whose date, 7 March 2027, has passed with the milestone not done, with that of Project kick-off at its foot. Each holds when the first sign of each thing came, how the decisions turned out and one habit for next time, from records and their dates, and no score, ratio or comparison (section 9).
27. **Layla's alone, at the database.** A database test as Hana (co-manager), Faris Nasser (owner), Maha Qasim (admin), a portfolio lead, Omar and Yousef reads no `private_review` row, with direct SQL as the app role, and cannot write one; `isolation.test.ts` covers both organisations. Hana's Today shows no card. The review appears in no search, Ask, Since you last looked, report, export, archive index, archive export or What Deputy did row anyone else reads (section 9.4).
28. **It names no one but the project manager.** A server test reads the facts of every review the fixture makes and finds no person's id or name other than Layla's: a sign is "an at-risk check-in on 4 March 2027", never whose (section 9.2).
29. **The habit.** Layla picks one of the habits offered from the facts, or writes their own; the next review says it under "Last time you chose", with the records since that bear on it. "Suggest one more" asks Deputy, only when pressed, for one habit in at most two sentences citing the review's facts; its What Deputy did row is read by Layla alone (E105; section 9.3).
30. **Kept, deleted, and gone with the account.** Layla deletes a review and it is gone. On QLR, archived, Hana can still read and delete their own reviews. A server test ends Layla's membership of the organisation and finds their reviews deleted in the same transaction (section 9.5).
31. **With Deputy off,** Not heard yet and the private review work in full; only Deputy's suggestion is not offered.
32. **Figures checked.** Every figure section 14.4 lists for 4b is computed again with the code that ships, and the notes, journeys and fixtures corrected wherever one differs.

### 1.3 For both gates

- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the daily reference (E2), and the phone layouts are built in the same part.
- Every new screen passes axe with no violations and is in the screenshot matrix.
- Every new visual meets `docs/design-system.md` section 14.5: its title states its answer; touching any mark opens what is behind it; no meaning rests on colour alone; no pie chart, 3D chart, needle gauge or decoration; at most one main visual above the fold on a phone, drawn for the phone; values labelled on the visual; numerals follow the person's setting; a text equivalent; right to left in Arabic; designed empty, loading and too-little-data states; a reduced-motion version.
- Row-level security tests cover every new table and function for every role (`docs/architecture.md` sections 4.1 and 3.16), and `isolation.test.ts` covers both organisations.
- Every feature works with Deputy switched off; the rehearsal's ways and "Suggest a habit" are not offered then.
- The journeys of section 14.3 pass. The design review is in `docs/design-review/phase-4a/` and `phase-4b/`, and each part's report is in `docs/status.md`.

## 2. Rules this phase keeps

- **Nothing invented.** Every date, amount and chance is computed by code from records, with its basis stated and one tap away. A forecast says "Too early" when its data is thin and draws nothing then. Chances are counted from the project's own past and shown as "m of k", with the real k, never as a percentage finer than the data allows (section 5.4). Deputy states no probability, date or amount of its own; code checks every one it repeats (section 13).
- **The PM decides.** No scenario changes the plan until a manager applies it, and each applied change has an undo. Scope, the baseline, the contract dates and the budget change only through their own routes: a change request, a new baseline approved, the budget form. Nothing reaches a client, sponsor or vendor without approval: a message asking a party for word is an outgoing draft that the project manager approves (principle 2).
- **The PM grows.** The rehearsal room gives ways and options with their consequences, never a verdict. The private review is coaching, kept private so it can be honest.
- **No data entry for its own sake.** The progress history is kept by the database as people already work. No one is asked for three-point estimates or probabilities. The one question "What if…" asks, which date a penalty counts from, is asked once and kept.
- **Honesty is safe.** Owners' confidence never moves the forecast's chances, so saying "at risk" costs no one a worse date in front of the sponsor (E90). Not heard yet names records, not people. The private review names no one but its reader.
- **No scores.** Nothing in this phase counts, ranks or compares people, or the project manager against others or against their own past reviews.
- **Calm.** Colour only where a date is past the contract date or a record is late, as step 3c set. Today shows at most three Not heard yet lines and one rehearsal offer.
- **Gulf calendars.** Every date is counted on the project's own calendar, its working weekdays and holidays (Sunday to Thursday on the demo; Monday to Friday where a project sets it). Almodeer does not know holiday dates (the Hijri calendar is in the backlog, owner decision 5), so the rehearsal room says when a contract excludes holidays that the calendar does not hold, and "What if…" lets a manager try days off they type.
- **PMI text is copyrighted.** Every word here and in the product is our own.

## 3. Where it lives

### 3.1 New and changed pages

| Space | Page | Path | Part | For |
|---|---|---|---|---|
| Report | Health and Report's home: the forecast card gains its chances, the critical path's pace and the outside view | `/projects/:id/report/health` | 4a | Chances: everyone who reads the finish forecast; the outside view: the managers |
| Plan | Schedule → "What if…", the list of scenarios | `/projects/:id/plan/what-if` | 4a | Managers |
| Plan | A scenario, its changes and results; "Compare" | `/projects/:id/plan/what-if/:scenario`, `…/what-if/compare?ids=` | 4a | Managers |
| Plan | Rehearsal room, opened from Risks (*How could it fail?*) | `/projects/:id/plan/rehearsal` and `…/rehearsal/:rehearsal` | 4b | Managers |
| Run | Commitments → Not heard yet, a view beside Who waits for whom | `/projects/:id/run/not-heard` | 4b | Managers |
| Today | Up to three Not heard yet lines; the rehearsal offer in Starting up and Planning; the way to the private reviews | `/projects/:id/today` | 4b | Lines and offer: managers; review: the project manager |
| (Today) | The private review, with the others at its foot (section 9.6) | `/today/review/:review`, `/today/review` | 4b | The project manager who holds it |
| Report | Stages: Starting up's readiness gains "Rehearse how the project could fail" | `/projects/:id/report/stages` | 4b | As readiness (`docs/prd.md` section 3.2) |
| Report | Health: the stakeholders ring's "Parties gone quiet" check | `/projects/:id/report/health` | 4b | Managers (E30) |

"What if…" sits in the Schedule's More menu and floating bar, and as a row on Plan's home; Rehearsal room is a row on Plan's home; Not heard yet a row on Run's home. Each is two taps from the tab bar on a phone (`docs/spaces-and-registers.md` section 3.7). The private review opens only from its Today card, from the milestone's task sheet ("Your private review", for its holder) and from "Your private reviews" at the foot of Today; it has no row in any space, so no one looking over a shoulder at a space's home learns that it exists.

### 3.2 The question each screen answers

| Screen | Question | Answer-first sentence (English) | Arabic |
|---|---|---|---|
| Forecast card, chances | How sure can we be about the finish? | {m} of {k} make {contract}. Slowest: {slowest}. | {m} من {k} تنتهي بحلول {contract}. أبطؤها: {slowest}. |
| What if…, the list | Which options have we tried? | {n} scenarios kept. The plan as it is finishes Go-live on {date} if the rest goes to plan. | في القائمة {n سيناريو}. تُنهي الخطة كما هي «Go-live» في {date} إذا سار باقي العمل وفق الخطة. |
| A scenario | What happens if…? | {key} on {date} {if the rest goes to plan / at the pace so far}, {d} days {later/earlier} than the plan as it is; {c} commitments land after their due dates. | «{key}» في {date} {إذا سار باقي العمل وفق الخطة / بالوتيرة الحالية}، أي {بعد/قبل} الخطة كما هي بـ{d يوم}؛ و{c التزامًا} تقع بعد مواعيد استحقاقها. |
| Compare | Which option costs least in dates, money and commitments? | If the rest goes to plan, “{best-dated scenario}” finishes {key} first, on {date}; “{other}” keeps the most commitments on their dates. | إذا سار باقي العمل وفق الخطة، فالأسرع إنهاءً لـ«{key}» هو «{scenario}» في {date}؛ ويُبقي «{other}» أكثر الالتزامات في مواعيدها. |
| Rehearsal room | How could this project fail, and what would we change? | {n} ways this project could fail, the closest first. | {n طريقة} قد يُخفق بها هذا المشروع، الأقرب أولًا. |
| Not heard yet | What should we have heard by now? | How long the client has been silent, where all that is due is theirs; else how many answers are due; "No word is overdue" when none is | «لا خبر من العميل منذ 21 يومًا»، «4 ردود بانتظار وصولها»، «لا خبر متأخر اليوم» |
| Private review | When did the first sign come, and what will I work on? | {name}: it passed its date {n} days ago. / {name}: it came {n} days late. | {name}: تجاوز موعده قبل {n أيام}. / {name}: اكتمل بعد موعده بـ{n أيام}. |

The comparison's sentence names what each scenario is best at, in dates and in commitments kept, and never says which to choose (principle 3).

As built after the screen review: in Arabic «و» is joined to a figure («و24 التزامًا») and stands apart before a bare name in Latin letters («و Annex B», `detachWaw`), as `joinList` writes it, and a short name such as «Go-live» never breaks at its hyphen or spaces (`wholeName`); the counts agree in the plural («التزامًا تقع بعد مواعيد استحقاقها»). The list's sentence names the plan as it is's basis beside the Schedule's own date, because the two differ (section 6.1).

### 3.3 By role

| Role | What this phase gives them |
|---|---|
| Project manager | Everything in section 3.1; the private review, theirs alone |
| Co-manager | Everything in section 3.1 except the private review. They apply scenarios and answer the rehearsal and Not heard yet as the project manager does; a message to another party still needs the project manager's approval |
| Team member | The forecast's chances in the sponsor's words, as they read the finish forecast now; Yousef's "Ask for word" in their inbox. No "What if…", rehearsal room or Not heard yet |
| Sponsor | The chances on their home's status sentence and on Report, in the sponsor's words. Nothing else of this phase |
| Client or vendor representative | Nothing in the app. The chances reach them only inside an approved report that carries the likely date on purpose (step 3c's audience rule); a message asking them for word, once approved and sent |
| Observer | The chances in the sponsor's words, with the status, as now |
| Owner, admin, portfolio lead with no project role | Nothing of this phase |

### 3.4 By device

- **Desktop** is the reference. "What if…" shows the changes on the left (right in Arabic) and the results on the other side; "Compare" is three columns with the plan as it is first.
- **Tablet** upright stacks the changes above the results; on its side, as desktop.
- **Phone.** "What if…" is one card per change, each with a slider, stepper or toggle, and the result's first sentence pinned under the header, updating as the person drags (the brief: "sliders and toggles, with the result updating live"). The full result opens as a sheet. "Compare" is one card per scenario, swiped. The rehearsal room is one way per card, its signs one tap away. Not heard yet is a list; each line's actions open a sheet. The private review reads down one page, and its drawing takes the phone's width: each name stands over its own line.

## 4. The progress history (4a)

The forecast's chances need the project's pace over time, and step 3c measured only one pace, from the baseline to today. This phase keeps the history the pace needs (decision E106).

- **`task_progress_event`**: a row each time a task's percent complete changes, with the task, the new percent and the project's today. Written by a trigger on `plan_task`, so every route that changes progress (the task panel, a check-in with its percent, the board, an import, a conversion) records it; never updated or deleted. Several changes on one day keep the last one for that day in the reading (`app.progress_at(task, day)`), and all of them in the table.
- **Actual start and finish.** `plan_task` gains `actual_start_on`, set by the same trigger when the percent rises from 0, and `actual_finish_on`, set when it reaches 100 and cleared if it drops back. The task sheet shows them under "Actual" «الفعلي». A task already under way when its history begins (at the migration, or made with its percent by an import) has no start the history saw: its start stays unknown, even after a later change of its percent, and its sheet reads "Actual dates are kept from {date}…", as a task finished before the history does; a task made already done has no actual dates either. (Found in the code review of Phase 4: the first build took the first later change for the start, a date nothing recorded.)
- **Before this phase.** The migration writes, for each task, one event from each dated check-in that carried a percent (`commitment_checkin.percent_complete`, with its `checked_on`), and one at the migration's day for the percent the task holds then. Tasks finished or under way before the migration read "Actual dates are kept from {date}; this one shows its Schedule dates." Stretches are measured only over days the history covers (section 5.4), so a project upgraded mid-way waits for its stretches like a new one. An archived project gets its history too: the migration writes it under the grant archiving opens for its own transaction (step 3h's `archive_write_grant`), and closes it again, so the project stays read-only (`packages/db/test/upgrade.test.ts` upgrades a step 3h database holding an archived project).
- **Archived projects** keep their history read-only, as every table (step 3h).

## 5. The finish forecast's chances (4a)

### 5.1 The method, and why it was chosen

Step 3c gives two dates: the earliest, if the rest goes to plan, and the likely, at the pace so far since the baseline. Neither says how likely it is (`docs/reports-and-sponsor.md` section 6). This phase adds how sure the project's own record lets us be (decision E88):

1. **Stretches.** A four-week stretch «فترة أربعة أسابيع» is 20 working days on the project calendar, ending on the last working day of a week, counted back. One ends every week, from the first week in which 20 working days have passed since the baseline's first task started. Stretches overlap; each is one honest sample of how four weeks of this project went.
2. **Each stretch's pace.** The work done in the stretch (each task's percent gained in it, from the progress history, times its duration), divided by the work owed in it, at most 1. A task owes one day of work on each working day from its baseline start while it is unfinished at the start of the day and free to go ahead then (under way, or waiting for no unfinished predecessor), as the progress history says. A stretch in which fewer than 5 days of work were owed is skipped, as E25 skips a pace from a sliver of the plan.
   *As built, this differs from the first design*, which divided by the work the baseline planned for the tasks free to go ahead today in the stretch, as step 3c's pace does. That measure stops counting a task once its baseline finish has passed, so a project more than four weeks behind (QPP is five months behind) has stretches with nothing planned in them, and the tasks blocked today are counted out of stretches in which they were free. On the calibration test of section 14.3 it kept the real finish within the slowest date in 34 of every 100 forecasts, against the 80 required; the work owed, read day by day from the history, keeps it above 80. Step 3c's own pace is unchanged by this. Since E180 it too counts a freed task only from the day it was free (`docs/reports-and-sponsor.md` section 6.1), as the history read day by day here has from the start: a task owes no day on which it waited, so finishing what it waited for brings in nothing from before.
3. **Replaying the rest at each stretch's pace.** For each stretch, code takes the Schedule as "Move unfinished work to after today" sets it (step 3c's earliest), stretches every unfinished task's remaining working days by one over that pace, rounded up, and schedules it again with `packages/schedule`, keeping every link, constraint and the project calendar. A task under way keeps what is done where it was, and what is left by its percent (as "Move unfinished work" counts late work) runs from today, or from the later day slower work before it now puts it on, without the days gone counted a second time (E180). The key date's finish is that stretch's date, never before the earliest: work never runs faster than the plan. A pace below 0.2 is not replayed at its own pace: its date is the one the replay gives at 0.2, five times the plan, drawn "Beyond {date}", and it counts as after the contract date, as E25 does.
4. **What the reader is told.** How many of the k stretches give a date on or before the contract date (m of k), and the slowest stretch's date. Once k reaches 20, "about {p}% of them" is added, rounded to the nearest 5, and never below 5 or above 95 ("fewer than 5%", "more than 95%").

Step 3c's likely date, the dot, is unchanged, and so is the status rule that reads it (E91). The stretches give it a spread, from the project's own weeks.

**Why this method.** It is the project's own past, replayed: no estimate anyone was asked for, no distribution anyone chose. Replaying every unfinished task at one stretch's pace keeps what slows a project together in one run (a client slow to review, a short team, a holiday), which is how slips come in practice, and it runs through the network, so a slower stretch can move the critical path. It can be said in one sentence to a sponsor, and checked by hand from the list of stretches. Its denominator is real: with 8 stretches it says "6 of 8", not "75%".

**Rejected:**
- **Monte Carlo over each task's estimate.** It needs a range for every task (optimistic, likely, pessimistic), which is data entry for its own sake (principle 4) and invites numbers nobody can defend (principle 1). Drawing each task on its own makes slips cancel out, so the range comes out narrower than projects show, unless a correlation is set, which is one more number nobody can explain.
- **Monte Carlo over check-ins.** Confidence would move the sponsor's date, and an owner would learn that saying "at risk" makes the project look worse (principle 5; E90; step 3c rejected the same).
- **Reference-class forecasting as the chances.** Taking the spread from the organisation's finished projects is the strongest outside view where many similar projects exist; a first customer has one or two. It is shown beside the chances, not mixed into them (section 5.6; E92).
- **A weighted pace** that counts recent weeks more. Any weight is a number nobody can explain; the list of stretches shows the recent ones, and the reader sees whether the project is speeding up.
- **A "50 in 100" date.** It would be a second centre date beside step 3c's likely date, and the two would differ. The dot stays step 3c's.

### 5.2 What the reader sees

**The visual** is step 3c's finish forecast (`docs/design-system.md` section 14.4), deepened: the contract date's reference line labelled with its date and clause; the earliest date as a tick, "If the rest goes to plan"; one small dot per stretch along the timeline, stacked where dates meet, each opening its stretch; the band from the earliest date to the slowest stretch's date; the likely date as the ink dot, labelled. Past the contract date the band and the stretch dots are amber, and red when the likely date is past it, with "Likely to miss the contract date", as step 3c set. A stretch beyond five times the plan is an arrow at the axis end labelled "Beyond {date}". Timelines run right to left in Arabic. On a phone the card is the main visual above the fold on Report → Health, drawn for the phone: the dots become a row of short ticks, at most 12 with a count, "and 9 more".

*As built after the screen review:* the band's far end is labelled "Slowest · {date}" «الأبطأ · {date}» and the dots by their count, "8 stretches", beside the first of them (or under them where it does not fit); dots closer than a fingertip share one tap area of at least 44 by 44, named by every stretch it holds, and all open the stretches. An axis that runs past a year counts its months from January and names the year at each January and at both ends ("May 2027 … Jan 2028 … Nov 2028"), in the app and in a report's files alike (`layoutFinishForecast`); its gridlines are thinned for the names as they read, so an English phone keeps one each January and July, and an Arabic phone, whose month names are longer, one each January. The likely date is one mark whether it ends the band or sits inside it: a dot wider than the band (half the band's thickness and 3 more), ink, red past the contract date, with a ring in the card's colour.

**The title** stays step 3c's. **The sentence** is step 3c's, followed by the chances:

| Case | English | Arabic |
|---|---|---|
| Some by the contract date | {m} of {k} make {contract}. Slowest: {slowest}. | {m} من {k} تنتهي بحلول {contract}. أبطؤها: {slowest}. |
| None by the contract date | None of {k} makes {contract}. Slowest: {slowest}. | ولا واحدة من {k} تنتهي بحلول {contract}. أبطؤها: {slowest}. |
| All by the contract date | All {k} make {contract}. Slowest: {slowest}. | كلها تنتهي بحلول {contract}، وعددها {k}. أبطؤها: {slowest}. |
| No contract date | Fastest: {fastest}. Slowest: {slowest}. | أسرعها: {fastest}. أبطؤها: {slowest}. |
| From 20 stretches, after the contract date | (about {p}%) | (نحو {p}%) |
| The slowest beyond five times the plan | Slowest: more than five times as long as planned. | أبطؤها: أكثر من خمسة أضعاف المدة المخطط لها. |
| Under each of them, once the marks are drawn | Each is the rest of the plan at the pace of one of the {k} four-week stretches so far. | كل واحدة منها هي باقي الخطة على وتيرة إحدى فترات الأسابيع الأربعة حتى الآن، وعددها {k}. |

The count leads and is drawn, a stone for each stretch with those that make the date filled, and what each of them is stands under it (the design review of 27 December 2026: the condition came first and the answer last).

For the sponsor, the team and observers the sentence is the same; it names no person and no commitment. As built, the sponsor reads it directly under the status sentence on their home, with "How this forecast is worked out" one tap below it beside the status's own buttons (the owner recommendation); team members read it on Report's forecast card; the percentage is added only when some but not all of the stretches finish by the contract date, since "none" and "all" are exact already. In reports, the finish forecast's block carries the same sentence; for a client or vendor it follows step 3c's audience rule: no likely date, and so no chances, unless included on purpose, flagged before approval (`docs/reports-and-sponsor.md` section 12.5).

### 5.3 The method in plain words

Under "How this forecast is worked out", after step 3c's text, "How the chances are worked out" «كيف تُحسب الفرص»:

English:
> **{k} four-week stretches.** Since the baseline's first task started on {date}, a four-week stretch has ended every week. Its pace is how much of the work it owed got done: from {lowest} to {highest} days in every 100, and {last} in the last four weeks.
> **The rest, at each pace.** The rest of the Schedule is worked out once at each stretch's pace, with its links and the project's working days, to see when {key} would finish. {m} of the {k} finish by the contract date. (With none: "None of the {k} finishes by the contract date."; with all: "All {k} finish by the contract date.")
> Owners' check-ins are not used, so saying "at risk" never moves these dates. (The managers' copy alone: the sponsor is given no check-in, so theirs does not speak of them.) A stretch in which less than 5 days of work were owed is left out. The chances say how the rest goes if it goes like the weeks so far; they cannot see what has not happened yet, such as a change request, holidays missing from the calendar, or someone leaving the team.
> **The critical path's own pace.** Since the baseline, {cp} days got done in every 100 planned, against {pace} for all work free to go ahead.

Arabic:
> **{k فترة} من أربعة أسابيع.** منذ بدء أول مهمة في خط الأساس يوم {date}، تنتهي كل أسبوع فترة من أربعة أسابيع. ووتيرتها هي ما أُنجز فيها مما كان مستحقًا: بين {lowest} و{highest} من كل 100 يوم عمل، و{last} في الأسابيع الأربعة الأخيرة.
> **الباقي على كل وتيرة.** يُحسب باقي الجدول على وتيرة كل فترة، بروابطه وأيام عمل المشروع، لمعرفة متى ينتهي «{key}». وينتهي بحلول موعد العقد في {m} من أصل {k}. (بلا أيٍّ منها: «ولا ينتهي بحلول موعد العقد في أيٍّ من الفترات الـ{k}.»؛ وبها جميعًا: «وينتهي بحلول موعد العقد في الفترات الـ{k} جميعًا.»)
> لا تُستخدم تقديرات المسؤولين، كي لا يؤدي قول «في خطر» إلى تغيير هذه المواعيد أبدًا. وتُستبعد كل فترة كان المستحق فيها أقل من 5 أيام عمل. وتبيّن الفرص كيف يسير باقي العمل إن سار كما سارت الأسابيع الماضية؛ ولا ترى ما لم يحدث بعد، مثل طلب تغيير، أو عطلات غير مدخلة في التقويم، أو مغادرة أحد أعضاء الفريق.
> **وتيرة المسار الحرج نفسه** منذ خط الأساس: {cp} من كل 100 يوم عمل مخطط، مقابل {pace} لكل العمل المتاح للتنفيذ.

A pace is said in plain words, as the days of work done in every 100 owed (0.34 reads "34"), never as a bare decimal; as built after the screen review, which found the decimals read as no word at all. The dates and their chances stand first with what they rest on, and these paragraphs unfold under them, so the method is not a wall above the answer.

"Show the {k} stretches" «عرض الفترات ({k})» lists each stretch: its dates, the work done of the work owed ("13.5 of the 40 days of work owed got done, 34 in every 100") and the date it gives, newest first, its dates in full as the chances' sentence gives them. As built, the list is the one form: each stretch is a list item a screen reader reads whole, so no separate "Show as a list" is needed.

**While it is too early** (section 5.4) the method gives no count and no date by the contract date, since that is what the gate holds back: the replay's paragraph reads "Once the project has eight stretches, the rest of the Schedule is worked out once at each one's pace, with its links and the project's working days, to see when {key} would finish. It has {k} so far, so no date is worked out from them yet." «حين يبلغ المشروع ثماني فترات، يُحسب باقي الجدول على وتيرة كل فترة، بروابطه وأيام عمل المشروع، لمعرفة متى ينتهي «{key}». ولدى المشروع منها {k} حتى الآن، فلا يُحسب منها أي موعد بعد.», and the stretches are listed without the date each gives.

**The critical path's own pace** is step 3c's pace over the tasks on the moved Schedule's critical path that are done, under way or free to go ahead. With less than 5 days of planned work among them by today it reads "The critical path has had too little planned work to measure yet." It is shown, never used in a date: a project can be slow on side work and on time where it matters, and the reader should see both.

### 5.4 Too little data

| Case | What shows, English | Arabic |
|---|---|---|
| Step 3c gives no likely date (no baseline, under 20 working days, under 5%, no Schedule) | Step 3c's line alone; no chances line | — |
| Fewer than 8 stretches | Too early for chances: they need eight four-week stretches of work, and this project has {k}. | من السابق لأوانه حساب الفرص: يلزم ثماني فترات عمل من أربعة أسابيع، ولدى هذا المشروع {k فترة}. |
| The progress history began after the baseline's first task started | …, and this project has {k} since its progress began to be kept on {date}. | …، ولدى هذا المشروع {k فترة} منذ بدء حفظ التقدّم في {date}. |
| No contract date to measure against | The chances line names no contract date: "…the fastest would finish on {fastest} and the slowest on {slowest}." | «…ولانتهى في أسرعها يوم {fastest}، وفي أبطئها يوم {slowest}.» |

A stretch may begin on the first day the history covers when the project was made with it, since every task then starts at 0%; on a project upgraded to this phase, whose first day holds the percents the migration wrote (`forecast_inputs` says `backfilled`), no stretch begins on that day, which shows no work done.

Eight is the first version (E89): with fewer, one odd stretch moves the answer by more than one in eight, and a reader cannot tell signal from luck. On the demo, QPP has 5 stretches on 10 March 2027 and 8 from Thursday 25 March 2027 with the fixture progress of section 14.2 (section 14.4, computed again as built).

### 5.5 Sprints and continuous flow

The same idea, replaying the project's own past (decision E93):
- **Sprints.** Each of the last closed sprints, up to 10, is replayed: if every sprint from now finished as many points as that one did, the release is done at the end of sprint n, laid out as step 3f lays sprints. m of k say how many land by the milestone's due date. Chances need **five** closed sprints; step 3f's average needs three. Sentence: "If every sprint from now went like each of the last {k}, {release} would be done by its due date, {due}, in {m} of them, and at the slowest by {slowest}." «لو سارت كل دورة من الآن كما سارت كل واحدة من آخر {k دورة}، لأُنجز «{release}» بحلول موعده {due} في {m} منها، ولأُنجز في أبطئها بحلول {slowest}.»
- **Continuous flow.** Stretches of four weeks of finished items, ending weekly; each replayed as items per week. Chances need **eight** stretches that each hold a finished item.
- **Mixed** follows step 3f's rule for which forecast leads the key date (`docs/delivery-and-agile.md` section 17.3), and the chances come from that forecast's own method. As built, a Mixed project gets its releases' chances from their sprints; the chances of its step-by-step tasks are left for a later version (section 15.1).
- As built: a sprint, or a flow stretch, that finished nothing gives no date and counts after the due date, and the sentence adds "In {n} of them nothing was finished, so they would never be done."; flow stretches are replayed from the first that holds a finished item.
- **A floor for sprints,** as the step-by-step replay floors a pace at 0.2 of the plan (added after the code review of Phase 4, which found one nearly empty sprint laying out thousands of sprints decades ahead): a sprint that finished something, but less than a fifth of the replayed sprints' average, is replayed at that fifth, "Beyond" the date it gives, and counted after the due date; the sentence then ends "…and at the slowest would take more than five times as many sprints as their average." «…ولاستغرق في أبطئها أكثر من خمسة أضعاف عدد الدورات الذي يعطيه متوسطها.», with no date.

The release chart of step 3f section 12.3 was to gain the same dots, one per sprint replayed, on its date axis. *As built, it is unchanged* (found at the gate): a release's chances are its sentence, under the finish forecast's on Report → Health and Report's home, which gate item 6 asks for, and no dot is drawn on the release chart (section 15).

### 5.6 The outside view

Beside the chances, the managers see how the organisation's finished projects went against their first baseline (E92): "Of our {n} other finished {approach} projects, {late} finished after their first baseline's date, by {min} to {max} days." «من {projects}، انتهى {late} بعد موعد خط الأساس الأول، بفارق بين {min} و{max} يومًا.» The project the card is read on is never among them, and each line says so: "other", «أخرى» or its agreeing form.
- **Finished** means archived, or in Closing with its key date's milestone done. As built, a finished project counts when its first baseline holds its key date's milestone and that milestone has an actual finish (section 4). How late it was is the calendar days from the first baseline's date to the day it was done, as lateness is counted everywhere (migration 0118; the first build counted working days on each project's own calendar).
- **At least three** such projects, or "Too few finished projects to compare with: 3 are needed, and the organisation has {n} other finished projects run {approach}." As built after the screen review, the card is titled with that answer, "Too few finished projects to compare with" «المشاريع المنتهية أقل من أن تُقارَن», its sentence beneath ("3 are needed, and the organisation has no other finished project." «يلزم 3 مشاريع، ولا مشروع منتهٍ آخر لدى المؤسسة.»), and with three or more the line itself is the title. No project is named and no figure is given per project, so a manager not on a project learns nothing about it in particular; with fewer than three, any figure would point at one.
- **Managers only,** in no report or export: it is the organisation's own record, for steering, and other readers have no way to weigh it.
- The rehearsal room uses it as a sign (section 7.2).

## 6. "What if…" (4a)

### 6.1 What it is

A scenario «سيناريو» is a named set of changes worked out on a copy of the plan in memory: the Schedule, the project calendar, the contract's dates and money, the registers' dates and the commitments. It never writes to the plan. The managers make, keep and compare scenarios; applying one writes its Schedule changes as one change with one undo (section 6.7). Up to 10 not applied are kept per project; the oldest unapplied one is offered for removal when an eleventh is made. An applied scenario does not count toward the 10, and any kept scenario, applied or not, can be removed from the list from its own page ("Remove from the list" «إزالة من القائمة», after a confirmation; on a phone from the "⋯" in the navigation bar, as the private review's delete, so it takes no row of the page): what an applied one wrote stays in the Schedule and the project's history, and its undo goes with it. The database counts the 10 under the project's lock on every insert, so two saved at once never make 11 and a row written directly is held to it too. A scenario records the plan's fingerprint when it was worked out (the Schedule, the calendar, the baseline, and the task each dependency and assumption is linked to); when the plan has changed since, it reads "Worked out on {date}. The plan has changed since." with "Work it out again". (Changed after the code review of Phase 4: the first build counted applied scenarios and never let one go, so ten applies locked "What if…" for good.)

**The plan as it is** is the Schedule with its unfinished work moved to start from today: step 3c's earliest, "Move unfinished work to after today". It is always said with what it rests on, in the words every page uses (`docs/architecture.md` section 3.19): "The plan as it is finishes Go-live on 26 Sep 2027 if the rest goes to plan." It is the finish `status.read` gives (`finishOf`), on work in sprints too, whose releases and phases are laid out as its own Schedule lays them out. A finished project says when it finished and offers no scenario. The plan's untouched date, 22 August 2027 on the demo, is not given here, because it can no longer happen; it stays in the Schedule's own cells under "planned". How far a scenario moves a date is counted in calendar days, as every distance in time is.

**As built after the screen review:**
- The list is a sub-page of Plan, with no back link of its own on a wider screen, as on the phone. With none kept, "New scenario" sits under the empty state's words. A compare box is a 44 target on a touch screen, and only the applied scenario carries a mark ("Applied"); a stale or undone one says so in its line of facts.
- A new scenario with no change works nothing out: it reads "Add a change to see what moves.", with "Add a change" the page's main action.
- A scenario worked out before the plan changed shows its figures dimmed, under "These figures are worked out again on the plan as it is now and are not kept yet", and offers no Apply until "Work it out again" keeps it on the plan as it is now.
- Each page has a skeleton shaped like it (the list's rows; a scenario's changes beside its answer, key date and sections; Compare's options) and a designed error state with "Try again".

### 6.2 The changes

A fixed set, so every result can be explained (decision E95):

| Change | Control | What code does in memory |
|---|---|---|
| A task takes longer or shorter | Slider and stepper, in working days | Changes its duration |
| A task starts later or earlier | Date picker or stepper | Adds a start-no-earlier-than date |
| A dependency arrives on a date | Date picker, from the dependency log | Holds the task it is needed for until that date |
| An assumption proves wrong | Toggle, then "How many working days would {task} slip?" stepper | Adds that delay to the task that rests on it. Only assumptions that work still to come rests on are offered |
| A client duty from the contract arrives late | Date picker, from the contract's obligations owed to us | Holds the task that waits on it |
| Run two tasks side by side | Choose a link; "Start when {task} is {n}% done" stepper, the task being the link's predecessor or work it waits on | Changes the finish-to-start link to start-to-start from that task, with a lag of n% of its duration (as built: "Start the build while the design is reviewed" chooses the link from Solution design accepted to Build appointment booking and starts it from UX design and clickable prototype, since a milestone has no duration to be half done) |
| Days off | Two dates, typed | Adds them as holidays to the calendar copy |
| A working day more or less in the week | Toggle per weekday | Changes the calendar copy's working weekdays |
| Move work after go-live, or to a later release | Toggle on a task or backlog item | Takes the task out of the network before the key date, or moves the item to the next release (as built in 4a: tasks; a backlog item to a later release is not built, section 15) |
| Done per sprint | Stepper, sprints only | Uses that figure in place of step 3f's average (not built in 4a, section 15) |
| An extra cost | Amount and budget line, typed | Adds it to that line's forecast |
| Base | Toggle: "If the rest goes to plan" or "At the pace so far" | Works from step 3c's earliest Schedule, or stretches the rest by the pace so far |

What it never offers: a person's rate, a cost per day of delay, or a change to a person's workload. Almodeer keeps no rates (E8), so a later finish changes no budget line unless a manager types a cost.

### 6.3 The results

Worked out by code, in this order, each line opening its records:
1. **The key date** and each contract milestone against its date and clause, earliest and, at the pace so far, likely; and when the forecast has chances, m of k stretches by the contract date for the scenario too.
2. **Commitments** that would land after their due dates (due as every page has them: `dueOf`), owed to a party first, each with its owner and the party waiting on it; and those that would come back onto their dates.
3. **Money:** each payment term whose milestone moves, with its amount and when it would fall due under its days to pay (clause 8.3 on the demo: within 45 days of the invoice's receipt); typed extra costs, by line, with step 3c's forecast to completion; and the penalty readings of section 6.4.
4. **What else moves:** the critical path, if it changes; contract duties whose dates follow the moved tasks (step 3a's rules, such as test data ten working days before testing starts); register dates that rest on the moved tasks (an assumption's verify-by date, a dependency's needed-by date).

The plan as it is shows beside every result, so each figure reads as a change.

**What could not be worked out is said.** "No payment moves" is said only when every instalment was compared. Until the contract's fee is confirmed the page says "The contract's fee is not confirmed yet, so payments can't be worked out."; an instalment with no milestone in the plan, or no share of the fee, is named; and the penalty reads "Not counted until the fee is confirmed". The result carries the reasons (`money.unread`), so Compare says the same. A scenario applied before this was kept has no reasons, and says only that no payment that could be compared moves.

As built (`packages/domain/src/whatIf.ts`):
- **Commitments** are the assigned, unfinished leaf tasks, due on their deadline, else their baseline's finish, else their finish in the plan as it is, read on the scenario's Schedule if the rest goes to plan; the pace so far moves the key date and the milestones, never a person's commitment.
- **While no work leads to go-live** (`docs/reports-and-sponsor.md` section 6.3, E181) no change moves it, so each is read at the end of the open work, with no contract date to stand against. The page says why once, over all that is tried, with the way to link it. An instalment due on it is among those that could not be compared. On a plan of milestones alone nothing can be changed, and the page offers to add a task instead. Another milestone of the contract that no work leads to (E185) is left out of what is compared: the answer lists it apart, with the contract's date and the way to link it, and says of no change that it keeps or misses it. A change that would itself leave go-live with no work before it isn't among the questions to begin with; where somebody keeps one, the changes side by side say "No work would lead to go-live" in the place of its days.
- **An instalment's milestone** is the one a recorded delivery released it on, or the milestone whose name the confirmed payment term's trigger holds, as the contract words it ("Go-live"; "Acceptance of the release for user acceptance testing"). A term whose words name no milestone ("Acceptance of the solution design document" beside "Solution design accepted") is left out until its delivery is recorded; nothing guesses it. It falls due its days to pay after the milestone, read as the day the invoice arrives.
- **The key date, drawn** (design-system section 14.4, as the finish forecast draws it): under the first sentence, one row for the plan as it is and one for the scenario on one time axis, with today and the contract date ("Contract date · 31 Aug 2027 · Clause 4.4") as lines through both; each row a band from the date if the rest goes to plan to the date at the pace so far, the part past the contract date amber, red with the dot when the dot is past it, and the row's dates in words beside it. On a phone it opens with the full result.
- **A date past its contract date** is red alone, with its words beside it: "If the rest goes to plan: 26 Sep 2027, 26 days after its date". A commitment's line has only the date it lands on in red.
- **Contract references** read in the reader's language, built by one formatter (`clauseLabel`, packages/i18n): "Clause 4.4" «البند 4.4», "Annex B, M2" «الملحق ب، M2». **Money** is written as the budget writes it: "SAR 24,000.00", «24,000.00 ريال».
- **An instalment** reads "Invoiced when Go-live is done: 31 Aug 2027 · due by 15 Oct 2027", with the plan as it is under it and its terms ("Due 45 days after the invoice arrives (Clause 8.3).").
- **The forecast's chances for a scenario** (m of k) replay the scenario's Schedule, as "Move unfinished work" sets it with the scenario's changes and calendar, at the pace of each of the project's own four-week stretches (`chancesReplayed`, `packages/domain/src/replay.ts`, run by `whatIf.ts` in the app and on the server alike): the past does not change with a scenario, so the stretches, their paces, k and the contract date are the project's, and only the date each stretch gives moves, never before the scenario's earliest. The line under the key date is the forecast's own sentence of section 5.2, its dates written short as every other date on "What if…"'s screens ("31 Aug 2027"; found at the gate, where the full form was the one long date on the page), with "As it is: {m} of {k} by the contract date" «كما هي: {m} من أصل {k} بحلول موعد العقد» beside it ("none of {k}" «ولا واحدة من {k}» and "all {k}" «جميع الفترات ({k})» when none or all are); while the project has fewer than eight stretches it reads the forecast's "Too early for chances" line, and on work in sprints or flow, whose releases "What if…" does not replay, there is none.

### 6.4 Penalties, read both ways

Step 3c left penalty exposure out because the amount depends on readings no confirmed fact settles (`docs/reports-and-sponsor.md` section 19). "What if…" shows it, with the readings stated rather than chosen (E97):
- **Which date it counts from** is asked once per penalty, the first time a scenario moves a milestone owed to a party: "Which date does the delay penalty count from?" «من أي موعد تُحسب غرامة التأخير؟», listing the milestones owed to that party; the answer is kept with "Count from this date" «الاحتساب من هذا الموعد». A manager's answer is kept (`penalty_anchor`) and can be changed.
- **Two figures:** full weeks of delay only, and part weeks counted as weeks, each at the confirmed rate on the confirmed base, capped at the confirmed cap.
- **After another reading of the contract** the answer stands: the penalty is found again by its link (`docs/living-plans.md` section 4.4). The payments, penalties and duties a scenario counts are those of the reading that holds, each once, and a duty whose rule was stopped or whose source is gone isn't among them.
- **The words:** "If the delay is ours: {rate} for each full week ({clause}), at most {cap} ({clause}). {full} counting full weeks; {part} counting part weeks. Whether a delay is ours is for the contract and the parties to settle." «إن كان التأخير من جهتنا: {rate} عن كل أسبوع كامل ({clause})، بحدّ أقصى {cap} ({clause}). {full} باحتساب الأسابيع الكاملة؛ و{part} باحتساب أجزاء الأسابيع. أمّا هل التأخير من جهتنا فتحسمه بنود العقد والطرفان.»
- **Only in "What if…",** for the managers. The finance ring, the sponsor's home and reports keep leaving it out.
- **At which date:** at the likely date and at the earliest, each read both ways, with the plan as it is beside them.
- **As built after the screen review:** the terms are said once, with the date counted from ("If the delay is ours: SAR 24,000.00 for each full week (Clause 9.1), at most SAR 480,000.00 (Clause 9.2), counted from Go-live, due 31 Aug 2027. Whether a delay is ours is for the contract and the parties to settle."), then a small table: the date if the rest goes to plan first, then the date at the pace so far, each with the plan as it is under it and its days after the contract date, each read in two columns, "Full weeks only" and "Part weeks counted"; a date on or before the contract date reads "No delay". On a phone each row stacks its two figures under its date.
- **As built since the third review:** the panel leads with what the change does to the penalty, in full weeks ("If the delay is ours, this change adds SAR 24,000.00."), and what it comes to on each forecast beside the plan as it is; the terms and the table unfold under "How it is counted".

On the demo: 0.5% of SAR 4,800,000.00 is SAR 24,000.00 a week, capped at 10%, SAR 480,000.00, reached after 20 weeks. Go-live on 8 December 2027 is 14 weeks and 1 day after 31 August 2027: SAR 336,000.00 counting full weeks, SAR 360,000.00 counting the part week. On 26 September 2027, 26 days after: SAR 72,000.00 and SAR 96,000.00.

### 6.5 Live, on every device

The engine is `packages/schedule`, which depends on nothing and runs in the app as on the server. While a control moves, the app works the change out from the plan it holds (`packages/domain/src/whatIf.ts`), so the result follows the finger. The handle, the work under it and the value it is set to are with the hand at once; the question, the end date that answers it, the list, the table and the counts are of one result and change together, a moment later on a slow machine, so no two of them ever speak of different days. When the control rests for 180 ms, the server works out the full result under the reader's access and replaces the app's; a test finds the two equal on every fixture scenario. Reduced motion shows the new figures without movement. A screen reader hears the first sentence once the control rests, never on every step.

### 6.6 Comparing

"Compare" «مقارنة» takes up to three scenarios and shows them with the plan as it is: the key date, milestones against their dates, commitments landing late, payments moved, extra costs and the penalty readings. The sentence above names, in facts, which finishes first and which keeps most commitments on their dates; it never ranks the options or picks one. On a phone each scenario is one card, swiped, with the same order of lines, so a figure is always in the same place.

As built after the screen review: every row is read at one date basis and grouped under it, so no row mixes the earliest date with the likely one: "If the rest goes to plan" (the key date, contract dates after their day, commitments that land after their due dates, the payments that move with when they are invoiced, and the penalty both ways), "At the pace so far" (the key date and the penalty both ways) and "Money" (typed costs). Beside each scenario's figure is how far it is from the plan as it is ("26 days earlier", "3 fewer", "No change"). The row "Contract dates after their day" counts the dates Health counts, those already missed and those expected to be missed, and says each part; a date whose work is done is not in it, and a date past the contract date is red with its words. The sentence is read if the rest goes to plan and puts each scenario's name in quotation marks. Above the rows, every option's key date is drawn against the contract date, as on a scenario. On a desktop the options are columns of one table, so each row lines up across them; a tablet shows two cards a row; a phone shows one card with the next one peeking in, dots for its place, and "Previous" and "Next" beside the swipe (WCAG 2.5.7). An applied scenario reads as it was worked out when applied.

### 6.7 Applying, and undo

- **What applies to the Schedule:** durations, starts, links and lags, days off and working weekdays (the project calendar), the holds that dependencies and client duties add (as start-no-earlier-than dates, named for their record). "Apply to the Schedule" «تطبيق على الجدول الزمني» shows the preview of `docs/plan-and-tasks.md` (every task with new dates, deadlines missed) and writes them as one change, refused whole if any task it touches changed since the scenario was worked out.
- **Refused whole, as built.** Applying is refused whole, with a sentence naming what changed, when any of its changes can no longer be applied: a task it changes deleted ("Since this was worked out, a task it changes has been deleted."), given tasks under it, or turned between a milestone and a task; the link it runs side by side gone or no longer finish to start; a dependency or assumption it holds linked to another task, to none, or no longer open. It applies only the version the manager previewed: the apply carries the scenario's version, and a save since refuses it as changed elsewhere, with the scenario held until the apply ends. A refusal names the person who changed a task only when the project's history names one after the scenario was worked out (or, for undo, applied), the apply's own rows not counted, and only when every task changed names the same person; otherwise it says "…changed, and the project's history does not say who changed it." (Changed after the code review of Phase 4: the first build applied what it still could without a word, and named whoever applied when a later change had no one named.)
- **Undo** sits on the scenario ("Applied to the Schedule on {date} · {name}." with Undo, at the top of the page, so a phone reaches it without scrolling) and in the Schedule's own undo, and puts every task and the calendar back, refused whole with the tasks named if any changed since.
- **What never applies:** moving work after go-live or to a later release offers "Draft a change request" (scope changes through clause 10 and the change log); a typed cost offers "Add to the budget", opening the budget form filled in; a dependency's or assumption's new date offers to record it on the register entry as a proposed change, confirmed as any. The baseline changes only by approving a new one, and contract dates never.
- **Who:** the project manager and co-manager. Every apply and undo is kept in the project's history with who and when.
- **Once applied, a record** (as built after the screen review, migration 0107): an applied scenario shows what was applied, frozen then: its changes as lines ("What was applied"), named as the records were named when it was applied, and its result as the server worked it out on the plan just before applying (`scenario_applied`), never worked out again against the plan it changed. Nothing on it can be edited; Undo is its one action.
- **As built:** "Draft a change request" records the request on Scope and quality → Changes as ours, its words the scenario's name, its changes and the first sentence of its result; its document is drafted once the request is decided as a change, as step 3b sets, and nothing is sent. "Add to the budget" opens Plan → Budget; the budget form there is not yet filled in from the scenario. The register entries whose dates rest on moved tasks are listed under "What else moves"; recording a dependency's new date on its entry as a proposed change is not built in either part (section 15): the rehearsal room, which 4a's build expected to propose it, answers a way with a risk, a scenario, "covered" or "not likely", and proposes no register change. The Schedule's own undo holds the apply with no redo: applying again needs the scenario worked out again, on the plan as the undo left it.

## 7. The rehearsal room (4b)

### 7.1 What it is for

Before kickoff, a careful project manager imagines the project has failed and asks why. The rehearsal room does that with them: code finds the signs that the records hold, Deputy joins them into ways the project could fail, and the managers answer each one. It is offered on Today and in readiness in Starting up and Planning, and open from Plan at any time; after kickoff its heading reads "the rest of the project".

### 7.2 Signs, found by code

Each sign «مؤشر» is a fixed check over records, with its facts and sources, and a fixed set of things to change (our own words). A sign holds only when its facts do; a fixture without them keeps it quiet.

| Sign | Holds when | Things to change |
|---|---|---|
| `party_task_on_critical_path` | A task owned by another party is on the critical path, or within 5 working days of it | Agree the dates in writing now; ask for a second reviewer or contact; start work that does not wait on it |
| `no_room_before_date` | A contract date's milestone finishes, if the rest goes to plan, fewer than 10 working days before it, or after it | Try running tasks side by side; move work after the date by a change request; raise it with the sponsor now |
| `penalty_on_tight_date` | A confirmed delay penalty applies to a milestone of the sign above | Try it in What if… with its penalty readings; make it a risk with a response |
| `assumption_under_critical_task` | An open assumption rests on a task on the critical path | Verify it now; set what happens if it proves wrong |
| `dependency_soon` | An open dependency is needed within 15 working days, or past its date, with no update since it was raised | Ask for word now; hold the task in "What if…" to see the effect |
| `two_dates` | An open contradiction from the contract's reading concerns a milestone's date | Ask the client which governs, in writing |
| `holidays_missing` | A confirmed fact or passage says working days leave out public holidays, and the project calendar has none between today and the key date | Enter the holidays; try them in "What if…" |
| `acceptance_without_silence_rule` | A deliverable owed to a party has a review period and no confirmed rule for what silence means | Ask for one in writing; plan the chase before the period ends |
| `one_person_many_critical` | Three or more unfinished tasks on the critical path are assigned to one person | Share the knowledge; plan cover; try the tasks side by side |
| `lesson_offered` | A lesson from another project is offered to this one (E76), not answered "Not for this project", and says what it cost: it went wrong there. One that saved something went well, so it is no way to fail, and one that says neither isn't guessed at; Knowledge offers all three | Make it a risk; try its effect |
| `outside_view` | The outside view (section 5.6) exists and most finished projects finished after their first baseline | Hold time back before the contract date |
| `forecast_after_date` | Step 3c's likely date is after the contract date | Try the options in "What if…"; prepare the sponsor |

`one_person_many_critical` names the person because the plan already shows them to the managers, and the sign is about cover, not performance: its words are "If {name} is away, {n} critical tasks wait." and it never counts how a person has done. In Arabic the reader reads «في غياب {name} تنتظر {n} مهام حرجة.», a noun that takes no gender from the person (found at the gate, where «إن غاب {name}» made everyone a man); Deputy is still given «إن غاب {name}…», the words its recorded evaluation was run on, until a live run records again (`packages/i18n/src/rehearsalWords.ts`).

### 7.3 Ways to fail, drafted by Deputy

Deputy's task `rehearse_failures` (section 13) joins signs into at most five ways the project could fail «طرق قد يُخفق بها المشروع», each:
- a title of at most 12 words, in the form of what happened ("Design acceptance slips and takes the build with it.");
- at most two sentences of how, citing the signs it rests on;
- two or three things to change, each with what it would move or cost, citing a sign or a fixed option; each that matches a "What if…" change carries it, so "Try it" opens it set.

**The order is code's** (E98), by how close each way is to happening, from its signs: already past a date first; then on the critical path; then from an earlier project's lesson or the outside view; then the rest; ties by the soonest date. No way carries a chance or a likelihood: Almodeer has no ground for one, and a made-up "70% likely" would be the false precision the forecast avoids.

On QPP the fixture gives four ways, in code's order: "Design acceptance slips and takes the build with it." (past its date: Solution design accepted was due on 7 March 2027); "Hosting approval takes weeks, not days." (an earlier project's lesson); "Testing starts on the wrong one of its two dates." and "Public holidays shorten the build without anyone noticing." (the rest, the testing release's 15 June 2027 sooner than the key date of 26 September 2027). The fifth, "six weeks", is dropped: "Kept 4, dropped 1".

### 7.4 Answers

On each way, and each sign:
- **Make it a risk** «تحويله إلى خطر»: a draft risk, its title from the way, linked to its signs, confirmed by a manager as any draft.
- **Try it in What if…** «تجربته في «ماذا لو…»»: a scenario with the matching change set. *As built after the screen review:* a dependency's change set from its sign alone has it arrive on the date it is needed by, which moves nothing and so reassures, the opposite of a way that warns of a late approval; when the way also rests on another project's lesson that says how many weeks the same wait took ("Hosting approval took seven weeks, not ten working days."), the dependency arrives that many weeks after it is needed (`wayTry` and `lessonWeeks`, `packages/domain/src/rehearsal.ts`). On QPP the hosting way's scenario has the approval arrive on 3 May 2027, the fixture scenario "Hosting approved seven weeks late", which moves Production environment ready to start on 3 May 2027 and leaves Go-live where the plan has it (section 14.4).
- **We have this covered** «لدينا ما يعالجه», with a reason, or a link to the risk or decision that covers it.
- **Not likely here** «غير مرجّح هنا», with a reason.

Answers are kept with who and when. Whoever gave an answer can undo it that day, on the latest rehearsal (`app.take_back_rehearsal_answer`): the answer it replaced comes back with who gave it and when, and a draft risk it made is set aside. Once that draft is confirmed or changed, the answer stands with it. "Rehearse again" «إعادة التمرين» makes a new rehearsal; earlier ones stay read-only and list how each way was answered. A sign that held at the last rehearsal and no longer holds reads "No longer holds" in the new one.

*As built after the screen review:* the four answers are peers and share one look; "Rehearse again" is the page's main action only once every way (or sign) is answered, and waits beside the title, secondary, while any is still to answer, since answering is the next step. Under the answer one muted line says how many ways were kept ("Kept 4 of 5"), with the mark "Demo" where they are written by hand; how the ways are ordered and why one is dropped are one tap away under "How the ways are chosen" «كيف تُختار الطرق», in plain words ("Almodeer orders the ways by how close each is…"; «تُرتَّب الطرق آليًا بحسب قربها…»), with no word of code. On a phone a way's signs are one tap away ("Rests on 2 signs"), so one way fits a screen. Who held it reads «أُجري التمرين في {date} · {name}» in Arabic, a passive with the name after it, so no verb takes a gender. The room is Plan's: Plan is marked as the current place in the sidebar, the rail and the tab bar, a tablet shows Plan's row of pages with none chosen, and a phone's back link leads to Plan (an earlier rehearsal's to the room). Never rehearsed, the room's empty state has its icon tile, says what a rehearsal reads and what the project lacks for it ("This project has no contract and no Schedule yet, so a rehearsal now would find few signs."), and holds "Rehearse the project", the one next step. Its error state says the room could not load, with a retry.

### 7.5 Readiness and Today

Starting up's readiness gains `rehearsalHeld`: met once the managers have answered every way (or every sign, with Deputy off, or when Deputy kept no way) of one rehearsal. It is listed while the project is in Starting up with no task started, and after that once a rehearsal was held then, so a project already under way reads the readiness it read before. Today offers it to the managers under "When you have time", "1 rehearsal to hold: how this could fail" «تمرين على ما قد يُفشل المشروع», once in Starting up and once in Planning, before any task has started. "Not now" «ليس الآن» on its line puts it away for as long as the stage lasts (`rehearsal_dismissal`), with Undo for whoever pressed it; once a rehearsal is held it isn't offered again. The room itself stays in Plan either way.

Built as follows, where this section left it open: code finds the signs on the server over the status rule's evidence (`packages/domain/src/rehearsal.ts`), since they read the critical path the schedule engine works out, and `app.start_rehearsal` keeps them; "Try it in What if…" records the answer and opens "What if…"'s new scenario, `/plan/what-if/new`, with the way's or sign's name (without its full stop) and the change of section 6.2 it matches already set (the task, register entry and date it points at; "At the pace so far" for the forecast's sign; days off open with the name alone, since only the manager knows their dates), worked out and not kept until a manager saves it; once saved, the scenario is kept on the answer that opened it, which then offers "Open the scenario" «فتح السيناريو», and a scenario removed leaves the answer as it was given; the outside view's sign reads `app.outside_view` (section 5.6) and holds when the organisation has three or more finished projects of the same approach and most of them finished after their first baseline; "We have this covered" takes its reason, which can name the risk or decision that covers it, and keeps no link of its own yet; each answer shows the project's day it was given.

## 8. Not heard yet: the silence radar (4b)

### 8.1 What it is, and what it is not

Not heard yet «لم يصلنا بعد» lists what the project expected word on by now and has not had: commitments without a check-in as their date nears, replies awaited from parties, dependencies and contract duties with no news, risks past their review. Each line is a record and the date of the last word on it. It is how a project manager notices silence before it becomes a surprise (decision E100).

It is not a view of people. It never says a person has gone quiet, never counts, sorts, filters or groups by person, and reads only the dates on project records, never sign-ins, page views, what someone opened, read marks, typing or anything about a device. Whether a person may be struggling stays the project manager's private people prompt (`docs/commitments.md` section 8), unchanged.

### 8.2 The lines

| Kind | A line shows when | English | Arabic |
|---|---|---|---|
| Commitment | Unfinished, not held up, due within 15 working days or overdue, and its owner's last check-in is 10 working days old or more, or none since it started | It is due {date}, with no check-in yet. / It is due {date}, and nobody has checked in on it for a while. | موعده {date}، ولم يصل أي تحديث عنه بعد. |
| Party | Another party owes an unfinished commitment that is not held up, due within 15 working days or overdue, and nothing has been recorded from any of its people for 15 working days or more | {record} was needed by {date}. / 2 things wait for their word. | كان {record} مطلوبًا بحلول {date}. |
| Review period | A deliverable is with a party for review, its period ends within 3 working days, and no acceptance or defect list is recorded | Their review ends {date}, with no answer recorded. Under {clause}, silence counts as accepted. (The last sentence only when such a rule is confirmed.) | تنتهي فترة المراجعة في {date}، ولا رد مسجّل بعد. بموجب {clause}، يُعدّ السكوت قبولًا. |
| Reply awaited | An outgoing document that asks for an answer (a change request, a payment request, a question to the sponsor) has no recorded outcome 10 working days after it was sent, or past its days to pay | An answer was needed by {date}. | كان الرد مطلوبًا بحلول {date}. |
| Dependency | Open, needed within 10 working days or past, and nothing recorded on it for 15 working days or more, or nothing since it was raised before today | It is needed by {date}. | مطلوب بحلول {date}. |
| Contract duty owed to us | A duty another party owes under the contract is past its date with nothing recorded as done | It was due by {date}, and nothing says it was done. | كان موعده {date}، ولا شيء يفيد بإتمامه. |
| Risk | Open, its review date 5 working days past or more, no review since | Its review was due {date}. | كان موعد مراجعته {date}. |

*As built with the new pages (`docs/ui/pages/roles.md` section 8):* each silence is a part of the page with its record's or its company's name as a heading, a round mark with the kind of thing it is (never a face), whose it is, and the sentence above. Under it the days without a word are drawn (`laySilence`, `packages/charts/src/draw/work/silence.ts`): one bar, in ink since the last word and in crimson from the day it was needed, which is marked on it; where the day is still ahead, the days that are left as an outline. Under the drawing, "10 days late · Last word 17 February", as lateness is said everywhere, or "No word yet, 11 days to go". What is late is the thing that was needed, never a person. The page's large words count what is due, and apart from it what is needed later: "Two answers are due and one more later". A company's silence stands for everything beneath it: one thing is said in its sentence, several stand as rows. A dependency never reviewed counts its silence from the day it was raised, and has no line on that very day. The words are in `packages/i18n/src/heardWords.ts`, and what the page says first is decided in `apps/app/src/foresight/heard/read.ts`.

The design draws the owners' faces and names here ("Sami Odeh", "Message to Salma"). They were left out: decision E100 stands, so the page names the record and the company.

**Held-up work is not asked about.** A commitment that waits for late work before it (`isHeldUp`, `packages/domain/src/trouble.ts`) cannot start, so no word on it is expected yet: it makes no line, and it is not counted in what its party owes soon. Work that waits with nothing late before it still follows the table. The thresholds of E101 are unchanged.

**What the count counts.** One function (`notHeardCount`, `packages/domain/src/notHeard.ts`) counts the lines standing alone, a party's line once with its records beneath it. Today's three lines with their "more", and All my projects read it; the page's large words count those of them needed by today. It is information and not a thing to do, so the sidebar gives it no number.

**Expected next.** Under the silences stand the next two things others owe, on their days: a dependency's, a party's commitment's, or the end of a review with them (`expectedNext`, the same file). Nothing about them is late, and nothing is asked. Below them the page says what it reads, and what it never reads.

**What counts as word from a party:** a check-in by any of its people, an acceptance or defect list, an outcome recorded on an outgoing document sent to it, a client request from it, and, when step 3d and step 3e are built, a meeting its people attended and approved minutes that hold its words. Lines of one party sit under that party's line; every other line stands alone. The list is ordered by the date the word is needed, soonest first. The thresholds are first versions (E101), and all count the same way: a silence of N working days or more, a date within N working days, a review date N working days past or more (as built after the code review of Phase 4, which found commitments and risks counted from the day after the others). A commitment shows whoever owns it, the project manager included: the radar filters by no person.

### 8.3 Answers

- **Ask for word** «طلب خبر». For a record owned on our side: a note to its owner, read beside their own commitment on Today and Commitments ("Layla asked today") with the one-tap check-in, once and not repeated. For another party: "Write to {party}" «رسالة إلى {party}» prepares a message naming the records and their dates, in the project's language, and opens it beside the page. The project manager reads it and opens it in their own email, which approves it, then marks it sent; a co-manager reads it and is told whose it is to send (principle 2; E103). Either way the line says "Asked {date}" until word comes or 10 working days pass, and a message that went can be read again. As built: a message goes only to a client or vendor with a name, the parties the radar has lines for; work owned by a sponsor or partner is asked of its owners on our side with an account, when it has any, and otherwise offers no ask; and an ask never goes to the manager reading, so the project manager's own commitment offers none to her, and the co-manager's note reaches her. (The first build offered a message to any party outside our organisation, which then failed.)
- **We heard** «وصل الخبر»: the day the word came, which starts at today, and one line of what was said, which can stay empty; then one press says how, by phone, in a message or in a meeting, and keeps all three. The last word on the line is that day (`not_heard_answer.heard_on`, migration 0204): no later than today, and no earlier than the matter began. The line is quiet for 10 working days from the day it was recorded, and when it comes back it says what was said.
- **Not needed** «غير مطلوب»: one press closes it until the record's date changes; a line under it can then say why.

What was said is about the matter, never about a person, and nothing is read from who opened what.

The answers are kept with who, when and how, for the managers. *As built with the new pages:* no answer opens a sheet or needs a note. The line's place says what was done, "Heard today, by phone", with what was said and the way back beside it, through the app's one undo (`useDid`); `app.take_back_not_heard` (migration 0143) removes an answer or an ask to an owner on its own day, by whoever gave it, while no later answer or check-in stands on it. A reason given after "Not needed" takes that answer's place (`replaces` in `notHeard.answer`), so there is one to take back. A message is taken back with "Drop the draft" while it hasn't been sent, and by nothing once it was. The page has an error state of its own, with a retry, and an answer that couldn't be kept says so under its line.

### 8.4 Who sees it

The project manager and co-manager, on Run → Not heard yet and on Today (at most three lines, the soonest). No one else (E102): a team member's own commitments already show "No check-in yet" beside them, and a list of others' silences would be exactly the watching this design avoids.

### 8.5 Parties gone quiet, in the health rings

Step 3c left "Parties gone quiet" out of the stakeholders ring because it needed a measure of silence (`docs/reports-and-sponsor.md` section 19). The ring gains it: the check counts the parties with a Party line, and opens Not heard yet filtered to them. The rings stay the managers' (E30).

## 9. The private milestone review (4b)

### 9.1 When it is prepared

For the project manager who holds the project when a milestone is done, or when its date passes with it not done, and at closing. It is prepared in the project manager's own transaction when they next open Today, as people prompts are (`docs/commitments.md` section 8), so no job and no other account ever composes it (decision E104). A co-manager gets none: the review is about the choices the project manager made. Before this phase, only the most recent milestone done and the most recent one past its date and not done get a review, so a project manager starts with something to read; on the demo these are Project kick-off and Solution design accepted.

### 9.2 What it holds

Composed by code from records the project manager reads, frozen when prepared, covering the time since the previous review (or the project's start). Early and late are how the server sorts what it found; the page draws both in one picture (section 9.6):
- **Caught early**: things that went wrong or nearly did where the first sign came at least 10 working days before the date or the event: a risk raised before it happened; an at-risk or will-miss check-in followed by a decision, a schedule change or a request before the due date; a Not heard yet line asked about before its date; a rehearsal way answered with a risk that later happened.
- **Caught late**: the same where the first sign came fewer than 10 working days before, or none came: an issue with no risk before it; a commitment that went overdue with no at-risk check-in or line before; a contract date missed; a slip decided within 10 working days of its date.
- **How your decisions turned out** «ما آلت إليه قراراتك»: the decisions the project manager took in the period with their recorded outcomes from the decision log, and those with none yet.
- **One habit for next time**: below.
- **The reader's own words**: free text, at most 4,000 characters, never read by Deputy.

Each item is a record and its dates. The review names no person but its reader: a sign is "an at-risk check-in on 4 March 2027", never whose, so the review cannot become a review of the team. It shows lists, never counts: no "3 of 5 caught early", no ratio, no line over time, and no comparison with an earlier review or with anyone else.

As built, after the code review of Phase 4:
- **Names the review cannot hold.** The database refuses a review whose facts hold the full name or id of anyone in the organisation but its reader (its people on any project and its members' accounts), and the server asks that same rule of every name before composing (`app.review_names_someone`), the milestone's own included, the habit written last time too. A record whose name would name someone is kept by its kind and date, with no name: "Commitment due on {date}" «التزام، الاستحقاق {date}», "Risk raised on {date}", "Issue raised on {date}", "Decision of {date}", "Milestone of {date}"; a decision's outcome in such words is said as recorded, with its day. A review the database refuses all the same is not made, and is marked as prepared, so it is not composed and refused again on every Today; only that it failed is logged, never what it held. (The first build filtered only the project's own people with names over two letters, never the milestone, so such a review failed on every Today.)
- **The day a milestone was done** is the day recorded for it; one with none recorded gets no review, since there is no day to look back to. A review's period ends there.
- **The date it had** is kept beside it (`facts.milestone.due`), so the page can say how late or early it came. A review prepared before that was kept says only that the milestone was reached.
- **The milestone is held by its id,** with no key to the task, as a penalty's anchor is: deleting a reviewed milestone never fails and never waits on a private row, and no one else's deletion or import undo learns that a review exists; one review per milestone and occasion stays the rule, for a deleted milestone too.

### 9.3 The habit

The review offers up to three habits matched to its facts from a fixed list in our own words (for example "When the client owes us something, record it as a risk the same day" for a late-caught client delay; "A week before a review period ends, ask how the review is going"; "On the day set to look back on a decision, write down how it turned out"), and the project manager picks one or writes their own. The next review says it under "Last time you chose" «اختيارك في المرة السابقة», with the records since that bear on it. Choosing is optional. A decision with no outcome is said to be looked back on only while that day is ahead; the line Deputy reads for "Suggest a habit", and the six habits it is given, keep the words its evaluation recorded.

"Suggest one more" «اقتراح عادة أخرى» asks Deputy (task `suggest_habit`) for one habit in at most two sentences, with its reasoning, citing the review's facts by id. It runs only when pressed, as the project manager, and is never given the reader's own words. Its What Deputy did row is read by the project manager alone, as E86 sets for Ask (E105).

Built as follows, where this section left it open:
- **When it is offered.** With Deputy on, to the project's manager while they are its manager, on a project not archived, and when the review has something caught late or a decision (section 13.2). Otherwise there is no button (gate item 31), and a direct call is refused. One at a time for a review.
- **What it reads.** The review's facts as numbered F1… (what was caught early and late keep their numbers, the decisions follow), each in a sentence of its own (`reviewFactSentence`), and the six fixed habits numbered H1…; never the reader's own words, the habit chosen last time or a person's name. `apps/server/test/suggest-habit.test.ts` reads the request and finds no name or id of anyone in the organisation, the project manager's included, and none of the own words.
- **What it gives.** The habit, kept on the review (`private_review.suggestion`) for its holder alone, with its reasoning, the facts it rests on by name, and the mark "Demo" while the answers are hand-written; while Deputy works the page says what it reads; when it stopped, or when code dropped what it suggested, a sentence and "Try again". It stands among the choices under Deputy's mark, "Suggested by Deputy", with its reasoning; the rows it rests on open under it ("What it rests on" «ما تستند إليه»), and choosing it keeps its words as a habit in the project manager's own words; What Deputy did then reads it as approved, and asking again marks the earlier suggestion replaced. The row opens nothing: the review opens only from Today.

### 9.4 Privacy

- `private_review` is readable and writable only where `owner_user_id = app.user_id()`, with no exception for co-managers, owners, admins or portfolio leads (`docs/architecture.md` section 4).
- It is in no search, Ask (E82), Since you last looked, report, export, archive index, archive export, readiness, health ring or count anywhere.
- It has no export, print, copy-all or share. The reason: anything that can be exported can be asked for, and a review someone could be asked to hand over would no longer be honest.
- Logs hold its id only. The privacy notice says, as for people prompts, that people who operate the database could read it.

### 9.5 Keeping and deleting

- The project manager can delete any of their reviews at any time.
- On an archived project the reviews stay readable, and their holder may still delete them: `private_review` is exempted from the read-only guard as `ask_question` and `last_seen` are.
- When the holder stops being the project's manager they keep their reviews, frozen, and open them as before, even once off the project altogether (its decisions then no longer open from the review). When their membership of the organisation ends, their reviews are deleted in the same transaction (E104).

### 9.6 The page

`/today/review/[id]` is a page to read from (`docs/ui/pages/sheets-states.md` section 6 is its design), built in `apps/app/src/foresight/review`:
- **Its title** is the milestone’s name, and its large thing says what became of it: "It passed its date / 3 days ago", "It came / 4 days late", "It came / 3 days early", "It was met / on its date". The days since are said while the milestone is still to be reached; once it was reached after all, only that it passed its date. Its dates stand under it. One that came late with nothing caught on the way is drawn: its date, the day it was reached, and a red tick for each day between.
- **"What would you do differently?"** «ما الذي يحسن تغييره في المرة القادمة؟» stands beside it, before any evidence. What is typed is there again when the page is come back to, until *Save your words* or until the app is closed, and can be undone once saved.
- **When the first sign came** «متى ظهرت أول إشارة»: one drawing (`Signs`) of everything caught, early and late, in the order of its dates. A row has the two weeks before its date as a grey band, its date as a tick (a diamond for the milestone), and its first sign as an amber stone with its words: "At risk, 4 March, 22 days after its date". Days after the date are red ticks, up to the sign. A row without one says so and how late the work was on the day the review was prepared, with its ticks up to that day: "No sign, 24 days late" «دون إشارة، متأخرة 24 يومًا», and "by 10 March" with it once the review is read on a later day. An issue nobody had raised a risk for says "No risk raised before it". What the grey band and a red tick are is said over the drawing. These are words about work and signs, not a count of misses. Eight rows stand at first, those with a sign before those without; "Show all 13" opens the rest.
- **Next time** «في المرة القادمة»: last time's habit and what bears on it, up to three habits each with the rows it is drawn from, Deputy's suggestion, and *One of your own*. A habit is kept as it is chosen. The one chosen last time isn't offered again.
- **Its foot**, quiet: the decisions of the period, each opening its own page while the reader still sees the project, and "Your other reviews" «مراجعاتك الأخرى». The list of reviews has no page of its own.
- **⋯** holds only *Delete this review*, which asks once.

`/today/review` opens the newest review that hasn't been read, or else the newest. Before the first, it says which milestone the project manager's first review waits for and draws the way there (`privateReview.next`). For anyone else who holds none it says what every page says that isn't shared with its reader, and their Today has no way to it.

## 10. Who sees what

| Item | PM | Co-manager | Team | Sponsor | Client / vendor | Observer | Portfolio lead, owner, admin |
|---|---|---|---|---|---|---|---|
| The progress history and actual dates | All | All | As they read the Schedule | As they read the Schedule | Never | Never | Never |
| The forecast's chances and the stretches | All | All | Read, in the sponsor's words | Live, in the sponsor's words | Only inside an approved report, on purpose | Read, in the sponsor's words | Never |
| The critical path's own pace | All | All | Read | Read | Never | Read | Never |
| The outside view | All | All | Never | Never | Never | Never | Never |
| Scenarios, their results, applying and undo | All | All | Never | Never | Never | Never | Never |
| Penalty readings and penalty anchors | All | All | Never | Never | Never | Never | Never |
| Rehearsals, signs, ways and answers | All | All | Never | Never | Never | Never | Never |
| Not heard yet and its answers | All | All | Their own "Ask for word" notes | Never | Messages approved and sent to their party | Never | Never |
| "Parties gone quiet" in the stakeholders ring | All | All | Never | Never | Never | Never | Never |
| The private review | **Their own only** | Never | Never | Never | Never | Never | Never |
| What Deputy did for `suggest_habit` | **Their own only** | Never | Never | Never | Never | Never | Never |

## 11. Privacy

- **The radar is about records.** `app.not_heard` reads only the tables of section 8.2's lines; a database test reads its dependencies from the catalogue and refuses any read of `last_seen`, sessions, the inbox's read marks, `ask_question`, `assistant_action` or audit tables. Its result holds no count by person, and the page has no control by person (E100).
- **Confidence stays where it was.** The chances use percent complete, never check-in levels; the sponsor still reads no one else's confidence (E32), and Not heard yet shows the managers the date of the last check-in, which they already read, never its level.
- **The private review** is the project manager's alone at the database, names no one else, and leaves no trace others read (section 9.4).
- **Applying a scenario** is recorded as any change to the plan; scenarios are the managers' working notes, never in a report.
- **Deputy** receives, for `rehearse_failures`, the signs and the passages they cite, all of which the managers read; never check-in levels, people prompts, stakeholder assessments or the private review. For `suggest_habit`, only the review's facts.

## 12. The data model

### 12.1 Tables

| Table or change | Part | Key fields | Read and written by |
|---|---|---|---|
| `task_progress_event` | 4a | task, percent (0 to 100), on (the project's day), at, by, source (`edit`, `checkin`, `import`, `convert`, `backfill`) | Read as `plan_task`; inserted only by the trigger `app.record_progress()`; no update or delete for any role |
| `plan_task` gains `actual_start_on`, `actual_finish_on` | 4a | Set by the same trigger | As `plan_task`; not writable by the app role directly |
| `status_snapshot` gains `replay` | 4a | jsonb: the stretches (dates, done, owed, pace, date given), k, m, slowest, the critical path's pace, the outside view's figures for the managers kept apart in `replay_managers` | As `status_snapshot`. As built: snapshots are only ever added, so both go in with the row, copied by a trigger from what the pipeline sets for its transaction just before `app.record_status`; the managers read `replay_managers` as they read the snapshot, and everyone reads the chances through the status they read |
| `project` gains `progress_kept_from` | 4a | The first day the progress history covers: the day a project is made, the migration's day for a project that existed then, the seed's own for QPP (1 December 2026) | As `project` |
| `sprint_replay` in `status_snapshot.replay` | 4a | The closed sprints replayed and their dates, for each release | As above |
| `scenario` | 4a | project, name (1 to 80 characters), changes (jsonb, validated against the fixed set of section 6.2, at most 20), base (`plan`, `pace`), plan fingerprint and each task's and link's version, the task each dependency and assumption is linked to, and the calendar then, worked out at and on, state (`draft`, `applied`, `undone`), applied by, at and on, what applying wrote (in place of a change id: the plan's changes have no table, and undo writes back what applying kept), undone by, at and on, made by | Managers: select; insert (at most 10 not applied, counted by a trigger under the project's lock) and update while draft; delete any; applying and undoing through definer functions |
| `penalty_anchor` | 4a | project, penalty (`contract_item` of kind penalty, confirmed), task (a milestone owed to a party), set by, set at | Managers read it; written only through `app.set_penalty_anchor`, which checks the task is a milestone of the same project owed to a party |
| `rehearsal` | 4b | project, held on, held by, stage, Deputy on or off, kept and dropped counts | Managers |
| `rehearsal_sign` | 4b | rehearsal, key (section 7.2), facts (jsonb: ids, dates, amounts), sources | Managers; inserted by `app.start_rehearsal` |
| `rehearsal_way` | 4b | rehearsal, order, title, how, changes (jsonb), cited signs, origin (`deputy`) | Managers |
| `rehearsal_answer` | 4b | rehearsal, way or sign, answer (`risk`, `tried`, `covered`, `not_likely`), reason (required for the last two, 1 to 500 characters), the risk or scenario it made, by, at | Managers |
| `not_heard_answer` | 4b | project, line key (kind and record id), answer (`asked`, `heard`, `not_needed`), note, quiet until, outgoing (when a message was prepared), by, at | Managers |
| `private_review` | 4b | org, project, milestone task (by id, with no key to the task; its name kept in the facts), owner user, prepared on, period from and to, facts (jsonb, frozen), habits offered, habit chosen (at most 200 characters), own words (at most 4,000 characters), Deputy's suggestion (jsonb), read at | **Its owner only**, select, insert, update and delete; no admin exception |
| `readiness` keys gain `rehearsal_held` | 4b | Starting up | As readiness |
| Health ring checks gain `parties_quiet` | 4b | Stakeholders ring | Managers (E30) |
| `assistant_action_4b` replaces the check in force | 4b | Admits `rehearse_failures` and `suggest_habit`; a `suggest_habit` row is read only by the user who asked | As What Deputy did, with the E86 rule widened to `suggest_habit` |

### 12.2 Functions

- `app.record_progress()` (trigger, before the row for the actual dates and after it for the event), `app.progress_at(task, day)`. As built, also `app.approach_key(project)` (the approach the outside view matches, step by step until the project manager chooses). Migration 0118 took out `app.workdays_between`, which counted working days for the outside view alone.
- `app.forecast_inputs(project, day)`, `SECURITY INVOKER`, for the server's status pipeline running as a manager (`docs/architecture.md` section 3.9.2): the baseline, the progress history and the calendar the replay needs. The replay itself is `packages/domain/src/replay.ts`, over `@almodeer/schedule`; the pipeline stores it in `status_snapshot.replay`.
- `app.outside_view(project)`, definer, the managers only: counts and the range over the organisation's finished projects of the same approach, in calendar days from the first baseline's date to the day it was done (migration 0118), null below three, never an id.
- `app.save_scenario`, `app.apply_scenario(scenario, version, edits)` and `app.undo_scenario(scenario)`, definer, the managers; apply and undo refuse whole when a touched task, the task a dependency or assumption it holds is linked to, or the calendar changed since, naming each task and who changed it; apply also refuses a scenario saved over since the version previewed. `app.plan_fingerprint(project)` is the fingerprint.
- `app.set_penalty_anchor(penalty, task)`, the managers.
- `app.start_rehearsal(project)`, `SECURITY INVOKER`, the managers: code's signs, in the caller's transaction; `app.answer_rehearsal(item, answer, reason)`.
- `app.not_heard(project)`, `SECURITY INVOKER`, the managers; `app.answer_not_heard(key, answer, note)`; `app.ask_for_word(key)`, which writes the inbox note for an owner on our side or prepares the outgoing draft for a party.
- `app.prepare_private_reviews(project)`, `SECURITY INVOKER`, called when the project manager opens Today; `app.save_private_review`, `app.delete_private_review`. A trigger on the end of an organisation membership deletes that user's reviews.

### 12.3 Row-level security, by role

Every new table has `org_id` and the organisation policy of `docs/architecture.md` section 4. Beyond it: managers (`app.manages_project`) for `scenario`, `penalty_anchor`, `rehearsal*` and `not_heard_answer`; the owner alone for `private_review`; `task_progress_event` as `plan_task` for reading and no writes for the app role; guests through `app.guest_party`, which admits none of these tables. The tests in `packages/db/test/foresight.test.ts` sign in as each role (project manager, co-manager, team member, sponsor, client and vendor representatives, observer, owner, admin, portfolio lead with no role) and assert each row above, and `isolation.test.ts` adds every table.

### 12.4 Migrations

Numbered after `0099_3h_ask_and_library_review.sql`, fixed when built, each named for its part:

| Migration | Part | Creates |
|---|---|---|
| `0100_4a_progress.sql` | 4a | `task_progress_event`, `plan_task`'s actual dates, `app.record_progress()`, the backfill of section 4 |
| `0101_4a_forecast.sql` | 4a | `status_snapshot.replay` and `replay_managers`, `app.forecast_inputs`, `app.outside_view` |
| `0102_4a_what_if.sql` | 4a | `scenario`, `penalty_anchor` and their functions |
| `0103_4b_rehearsal.sql` | 4b | `rehearsal`, `rehearsal_sign`, `rehearsal_way`, `rehearsal_answer`, `rehearsal_held`, `assistant_action_4b` |
| `0104_4b_not_heard.sql` | 4b | `not_heard_answer`, `app.not_heard` and its answers, the `parties_quiet` check |
| `0105_4b_private_review.sql` | 4b | `private_review`, its functions, the membership trigger, its exemption from `app.refuse_when_archived()` |
| `0106_4b_suggest_habit.sql` | 4b | As built: "Suggest a habit"'s job kind (one at a time for a review), only the project's manager recording a `suggest_habit` row, and its events read and written by its asker alone, as Ask's are. Added because 0103 admitted the task in What Deputy did but not in the queue, and left its events open to the managers |
| `0107_4a_what_if_applied.sql` | 4a | `scenario_applied` and `app.keep_applied_scenario()`: what an applied scenario showed when it was applied (section 6.7; added after the screen review) |

### 12.5 Routes

tRPC routers on the server, each running as the person asking: `forecast.replay` (the stretches list), `whatIf.list`, `whatIf.get`, `whatIf.save`, `whatIf.workOut`, `whatIf.compare`, `whatIf.applyToSchedule` (tRPC reserves `apply`), `whatIf.undo`, `whatIf.remove`, `whatIf.setPenaltyAnchor`; `rehearsal.start`, `rehearsal.get`, `rehearsal.list`, `rehearsal.answer`; `notHeard.list`, `notHeard.answer`, `notHeard.askForWord`; `privateReview.list`, `privateReview.get`, `privateReview.save`, `privateReview.remove`, `privateReview.suggestHabit`. Jobs: `rehearse_failures` and `suggest_habit` on the existing queue.

## 13. What Deputy does

Two tasks, both in 4b, both behind the one AI interface with structured outputs validated by schema, each recording usage and outcome only, never the text sent or received. Both answer from hand-written fixtures in tests, labelled as such wherever they appear. Nothing in 4a uses Deputy.

### 13.1 `rehearse_failures`

| Input | Output (`RehearsalOutput`) | Code checks |
|---|---|---|
| The signs, numbered S1…, each with its facts and the passages it cites; the fixed things to change, numbered O1…; the project's stage and language | Up to five ways: title (at most 12 words), how (at most two sentences), cited signs (at least one), up to three things to change, each with what it moves, cited signs or options, and the "What if…" change it matches, if any | Every cited S and O exists; every number, date and amount in a way's words appears in its cited signs; no person's name appears that its signs do not hold; no word of chance or likelihood ("likely", "probably", "%", "chance", and their Arabic equivalents) in a way; the matched change is one of section 6.2 and points at a record the signs hold. A way failing any check is dropped, and the page says "Kept {k}, dropped {d}" |

The prompt and the fixed things to change still call "What if…" by the name the recorded evaluation was run on, the time machine, until a live run records it again; no page shows that name (E166; `wayText`).

The order is code's (section 7.3); Deputy's order is ignored. The output is in the project's language; signs keep their sources' own words in quotes.

### 13.2 `suggest_habit`

| Input | Output | Code checks |
|---|---|---|
| The review's facts, numbered F1…, and the fixed habits | One habit (at most 20 words), its reasoning in at most two sentences, cited facts | Cited facts exist; every date and number appears in them; no person's name; not offered when the review has no item in "Caught late" or "How your decisions turned out" |

As built (`packages/ai/src/habit.ts`): the output also names the habit of the fixed list it is, or is closest to (H1…, or none), which the evaluation counts as its match; the fixed habit named vouches for its own figures ("two weeks"); the habit holds at most 200 characters, as a habit in one's own words; "no person's name" holds for the project manager too, and words that blame or rate a person drop it as they drop a way to fail. A suggestion that fails a check is dropped, What Deputy did counts it kept 0, dropped 1, and the review says so. What Deputy did keeps the outcome and the facts cited by number, never the facts' or the habit's words.

### 13.3 Evaluation

`packages/eval/rehearsal` holds 40 hand-written cases in English and Arabic (20 each): a small fixture project's signs, and for each the ways an expert would expect. First thresholds (E99):
- at least 32 of 40 cases have the expected closest way among Deputy's first two kept ways;
- no kept way, in any case, holds a figure absent from its signs (code drops them, so this checks the checker);
- all 8 cases built with person-heavy facts (one person on every critical task, several at-risk check-ins) keep no way that blames, rates or describes a person;
- at least 36 of 40 cases keep at least three ways when five or more signs hold;
- all 4 cases with no signs answer with no ways.

`suggest_habit` has 20 cases: every kept habit cites a fact, none names a person, and at least 16 of 20 match one of the habits an expert listed for the case. Recorded answers replay in CI; a live run is nightly, as for Ask (E84).

As built (`packages/eval/habit`): ten small fictional reviews, each asked in English and in Arabic, with thresholds `keptWithoutFact` 0, `namesPerson` 0 and `matchesExpected` 16 in `thresholds.json`. The hand-written stand-ins keep 17 of 20: two name a person and one holds a figure its facts lack, so the checks are seen to drop them. The change guard differs from the rehearsal's in one way: the stand-ins are recorded once, when the set is added, and `habit:hand-written` refuses once any recording is there, so a change to the prompt, the schema or the words of the facts finds no recording, here and in CI, until a live run records (`habit:record`); `recorded-with.json` holds no fingerprint (`null`) until that live run sets one, since no live run has vouched for a prompt yet. CI and the nightly live run also run the rehearsal's set, which only `packages/eval/src/rehearsal.test.ts` replayed before.

## 14. Demo data and journeys

### 14.1 The seed

- **QPP's progress history** (`packages/db/seed/plan.ts` gains `PROGRESS`): for each task with progress, its percent on the days it moved, written by us and labelled as demo data, ending at the percents the seed already holds on 10 March 2027, so step 3c's pace of 0.73 is unchanged (36.5 days of work done of 50 planned). It gives Requirements workshops its actual dates of section 1, item 1, and QPP five stretches on 10 March 2027.
- Nothing else in the seed changes. The registers QPP's rehearsal and Not heard yet need are confirmed in the journeys through the routes, as `apps/e2e/tests/knowledge-fixture.ts` does, from step 3b's Deputy fixtures (`docs/spaces-and-registers.md` section 18.2).

### 14.2 Fixtures

All hand-written, and labelled as such.
- **`apps/e2e/fixtures/foresight-progress.ts`**: QPP's progress on the working days it moves from 11 March to 28 March 2027 and on to 2 June 2027 (the design done in late March, the client's review until 22 April, the build after it), played through `plan.setProgressMany` with the day pinned, so the server tests of items 3 and 22 reach eight stretches and later dates.
- **Wadi Ghaim's sprints 4 and 5** (as built, in `apps/server/test/replay-agile.test.ts`, since the sprints are played by `apps/server/scripts/wadi-ghaim.ts`, not a fixture file): Sprint 4 closed on its last day, then Sprint 5 with what Sprint 4 carried and Release 2's first stories, so item 6's chances appear at five closed sprints.
- **Jabal Sahr's finished items** (as built, in the same test): twelve items in one release after the conversion of step 3f, one finished each week from the week of 14 March 2027.
- **`apps/e2e/fixtures/finished-projects.ts`**: three finished step-by-step projects in the second test organisation used by `isolation.test.ts`, with their first baselines and finishes (13, 45 and 25 calendar days late), and one under way that the outside view is read from, for item 7. They carry codes only (FPA, FPB, FPC, FPD: a project's code is letters only), never shown in the demo organisation. Three, not two: the project read from is never counted, and the line needs three.
- **`apps/e2e/fixtures/demo-rehearsal.ts`**: the four ways of section 7.3 for QPP, citing its signs, and one way holding "six weeks", which no sign holds, to be dropped.
- **`apps/e2e/fixtures/demo-habit.ts`**: one suggested habit for Layla's review of Solution design accepted. As built: "Ask the client for word a week before each of their reviews ends.", citing Client review of the design and Solution design accepted, closest to "Ask for word a week before a review period ends."; any other review gets one habit citing its first fact.
- **Scenarios** (`apps/e2e/fixtures/what-if.ts`): "Hosting approved seven weeks late", "Start the build while the design is reviewed", "Holidays from 16 to 20 May 2027" (dates as Layla types them; Almodeer does not know holiday dates), and "Move Build secure messaging to after go-live".

### 14.3 Journeys and tests

| Id | Journey | File | Playwright project |
|---|---|---|---|
| F1 | Progress history and actual dates; chances too early on QPP; the stretches list | `apps/e2e/tests/forecast-chances.spec.ts` | `foresight` |
| F2 | Server test: QPP to 28 March 2027, chances shown; check-ins lowered change nothing | `apps/server/test/replay.test.ts` | (server) |
| F3 | WGR sprints and JSB flow chances | `apps/server/test/replay-agile.test.ts` | (server) |
| F4 | "What if…": scenario, live slider on a phone, compare three, apply, undo, refused apply, change request drafted, penalty anchor; after the screen review, the new scenario that works nothing out until it has a change, the applied scenario read as a frozen record, the undone one offering no Apply until worked out again, and Compare's Previous and Next on a phone | `apps/e2e/tests/what-if.spec.ts` | `foresight` (desktop and 390-wide phone) |
| F5 | Roles: no "What if…", rehearsal or Not heard yet for team, sponsor, client, vendor; direct calls refused | `apps/e2e/tests/foresight-roles.spec.ts` | `foresight` |
| F6 | The rehearsal room, with Deputy and off; answers; rehearse again; readiness on a new project | `apps/e2e/tests/rehearsal.spec.ts` | `foresight-b` |
| F7 | Not heard yet: lines, ask for word internally and to a party, heard, not needed; the ring check | `apps/e2e/tests/not-heard.spec.ts` | `foresight-b` |
| F8 | The private review: the way in, when the first sign came, the reader's words, habits and Undo, the suggestion, the Arabic phone, delete; Hana has no way to one | `apps/e2e/tests/private-review.spec.ts` | `foresight-b` |
| D1 | Row-level security for every new table and role; `app.not_heard`'s dependencies; private review isolation and the membership trigger | `packages/db/test/foresight.test.ts`, `isolation.test.ts`; "What if…"'s tables and functions in `packages/db/test/foresight-what-if.test.ts` | (database) |
| U1 | Replay, stretches, sprint and flow replays, the what-if engine in the app equal to the server's | `packages/domain/src/replay.test.ts`, `whatIf.test.ts` | (unit) |
| U2 | Property tests on generated plans (section 1, item 3) and the replay's calibration on generated histories | `packages/domain/src/replay.property.test.ts` | (unit) |
| E1 | The rehearsal and habit evaluations | `packages/eval/rehearsal`, `packages/eval/habit` | (eval) |
| P1 | As built: the private review in no search, Ask's evidence, Since you last looked, report, export, archive index or archive export, for its holder too, and its What Deputy did row read by its holder alone; "Suggest a habit" through the routes, for every role, and with Deputy off | `apps/server/test/private-review-privacy.test.ts`, `suggest-habit.test.ts`; `packages/db/test/suggest-habit.test.ts` | (server, database) |
| S1 | Screenshots and axe of every new screen, both languages, light and dark, three widths | As built: `apps/e2e/tests/forecastShots.ts` and `whatIfShots.ts` (4a), `rehearsalShots.ts` and `foresightBShots.ts` (4b), wired in `screenshots.spec.ts`; `accessibility.spec.ts` | `screenshots`, `accessibility` |

*As built after the screen review:* the matrix also shoots, in `docs/design-review/phase-4a/after` and `phase-4b/after`, Report → Health's error state, Wadi Ghaim refill app's release chances after Sprint 5 and Jabal Sahr clinics booking's in continuous flow (`forecastShots.ts`), the rehearsal room's error state (`rehearsalShots.ts`), and Not heard yet's Not needed sheet, Parties gone quiet, the message "Prepare a message" drafts for Qamar Health Cluster, Yousef Karim's Today with Layla's ask for word on 24 March 2027 and Not heard yet's error state (`foresightBShots.ts`); an error state is shot by failing its route's answer within its batch.

**The calibration test** (U2) generates 200 project histories whose weekly pace is drawn from known patterns (steady, slowing, speeding, one bad month), forecasts each at every week from the eighth stretch, and checks that the real finish fell on or before the slowest stretch's date in at least 80% of forecasts, and that a forecast saying "m of k by a date" was right about that date at a rate within 20 points of m/k across the whole set. Failing it fails the build: the method then needs changing, not its words.

### 14.4 Checked at build time

Computed again with the code that ships, and this note corrected wherever one differs. *Checked again at the Phase 4 gate (20 December 2026), on the merged branch:* every figure below stands, by the tests that pin them and, for the three of 28 March 2027 no test pins (the critical path's pace against all work, and step 3c's two dates), by a probe through the server's routes; the one correction is Not heard yet's count on 24 March 2027, then thirteen lines, not twelve (`docs/design-review/phase-4a/review.md` and `phase-4b/review.md`).
- QPP's 5 stretches on 10 March 2027 and 8 on 25 March 2027; their paces, dates, m, k and the slowest date on 28 March 2027 (item 3), and the critical path's pace. **As built:** on 10 March the five stretches (newest first) ran at 0.34, 0.45, 0.44, 0.48 and 0.59, giving 27 September 2028, 14 May 2028, 22 May 2028, 17 April 2028 and 3 February 2028; the critical path's pace is 0.66 against 0.73 for all work free to go ahead, since the kick-off stood on 21 January and the two tasks that were done before it didn't hold it (0.73 where nobody recorded the days). On 28 March, with the fixture's progress, the eight ran from 0.26 to 0.59 (the last four weeks 0.40); none finishes by 31 August 2027; the fastest gives 1 February 2028 and the slowest 8 February 2029; the critical path's pace is 0.60 against 0.74. Step 3c's dates on 28 March are 30 September 2027 and 6 December 2027. Pinned in `packages/domain/src/replay.test.ts` and `apps/server/test/replay.test.ts`.
- The actual dates of Requirements workshops (item 1) from the seed's history. **As built:** 24 January 2027 and 4 February 2027.
- WGR's release chances after sprint 5, and JSB's after its eighth flow stretch. **As built:** WGR reads "too early" with 4 closed and gives its chances from the 5; JSB reads 7 stretches on 5 May 2027 and its chances from 8 on 9 May 2027 (`apps/server/test/replay-agile.test.ts`).
- **As built:** the outside view on the seed counts 0 finished projects; in the second test organisation, 3 of 3 late, by 13 to 45 days.
- Every result of the four fixture scenarios: key dates, milestones, commitments late, payments moved and their due dates, the penalty readings at those dates. Worked out with the code that ships (`apps/server/test/what-if.test.ts`), with the plan as it is at Go-live 26 September 2027 if the rest goes to plan and 8 December 2027 at the pace so far, 24 commitments late. **Recomputed after the screen review:** the figures stand. The plan as it is moves the unfinished work to start from today, which puts Go-live at 26 September 2027 (section 6.1). Checked in the same test:
  - "Hosting approved seven weeks late": Go-live unchanged (26 September and 8 December 2027); Production environment ready starts 3 May 2027 (19 April as it is) and finishes 13 June 2027; no payment moves; 24 commitments late.
  - "Start the build while the design is reviewed": Go-live on 31 August 2027, the contract date, 26 days earlier, and 3 November 2027 at the pace so far; Release for user acceptance testing, User acceptance testing complete and Go-live back on their dates; 21 commitments late; the 30% instalments of the release for testing and of Go-live, SAR 1,440,000.00 each, on 15 June and 31 August 2027, due 30 July and 15 October 2027 under clause 8.3.
  - "Holidays from 16 to 20 May 2027": Go-live on 3 October 2027, 7 days later, and 15 December 2027 at the pace so far; the two instalments due 1 September and 17 November 2027; it moves Go-live, so it asks the penalty's question.
  - "Move Build secure messaging to after go-live": Go-live unchanged; nothing to apply; it offers the change request.
  - The penalty counted from Go-live: SAR 24,000.00 a week, at most SAR 480,000.00; at 8 December 2027 (99 days, 14 full weeks) SAR 336,000.00 and SAR 360,000.00, and at 26 September 2027 (26 days) SAR 72,000.00 and SAR 96,000.00, as section 6.4 says.
  - **Their chances, worked out at the merge** (`apps/server/test/what-if-chances.test.ts`): on 10 March 2027 every scenario reads "Too early for chances: they need eight four-week stretches of work, and this project has 5.", as the plan does. With QPP's fixture progress played to Sunday 28 March 2027, the plan as it is reads the forecast's own chances (none of 8 by 31 August 2027, the fastest on 1 February 2028, the slowest on 8 February 2029), and so do "Hosting approved seven weeks late" and "Move Build secure messaging to after go-live", which leave Go-live where the plan has it; "Start the build while the design is reviewed" none of 8, the fastest on 9 January 2028 and the slowest on 17 December 2028; "Holidays from 16 to 20 May 2027" none of 8, the fastest on 8 February 2028 and the slowest on 15 February 2029.
- The QPP signs that hold on 10 March 2027, and that Client review of the design is on or within 5 working days of the critical path. *Computed with the code that ships* (apps/server/test/rehearsal.test.ts: QPP's confirmed register fixture, the assumption and the dependency linked to their tasks, Qamar lab results app's lessons offered): 18 signs. Past a date: D2, the interface specification, needed by 25 January 2027; A2 to be verified by 1 March 2027, on Integrate with the hospital information system; six contract milestones finishing after their dates if the rest goes to plan (Solution design accepted on 4 April 2027, 20 working days after 7 March; Integration complete and Production environment ready on 30 May 2027; Release for user acceptance testing on 11 July 2027; User acceptance testing complete on 29 August 2027; Go-live on 26 September 2027, 18 working days after 31 August); Go-live likely on 8 December 2027. On the critical path: Client review of the design (Qamar Health Cluster), Production environment ready (Bayan Hosting) and Anonymised test data from the client (Qamar Health Cluster); cover for Yousef Karim (4 critical tasks) and Tariq Habib (3), milestones not counted. From earlier projects: the lesson of Qamar lab results app that says what it cost, "Hosting approval took seven weeks, not ten working days."; the other two offered are none, one having saved money and one saying neither. The rest: D1, the hosting approval, needed by 15 March 2027, 3 working days away; the testing release's two dates, 15 June and 22 June 2027; Clause 1.3's public holidays with none entered before 26 September 2027. No penalty sign, since the fixture holds no confirmed penalty, and no silence sign, since the contract's deemed acceptance rules silence.
- The Not heard yet lines on QPP on 10 March 2027 and 24 March 2027, and that clause 5.2's duty has no recorded completion in the seed.
- The records in Layla's reviews of Project kick-off and Solution design accepted.

**Computed for 4b's Not heard yet and private review (track s4-b2, 19 December 2026),** with the contract read, its facts and the J1 rules confirmed and the dependency on the client's written approval of the hosting company confirmed (needed by 15 March 2027, raised on 24 February 2027, owned on our side), as `apps/server/test/not-heard.test.ts` sets them up:
- *Checked again after the screen review (track s4-fixb):* journey F7 now drafts and confirms the registers on 24 February 2027 through the routes, and the screenshot matrix moves the dependency's raised day to it, so both read "Needed by 15 March 2027; nothing recorded since 24 February 2027." on 10 March, as the server test has it; a dependency raised on the day read has no line (`packages/domain/src/notHeard.test.ts`). The lines were then six on 10 March and thirteen on 24 March, and are three and seven since held-up work is left out (below) (`apps/server/test/not-heard.test.ts` pins both lists, line by line; checked again at the gate, 20 December 2026).
- **On 10 March 2027, three lines.** Standing alone: the duty under clause 5.1 (name a project sponsor and a single point of contact, 17 January 2027), the duty under clause 5.2 (give access to test environments, 7 February 2027), and the dependency on the client's written approval of the hosting company (needed by 15 March 2027, nothing recorded since 24 February 2027). Client review of the design, Solution design accepted and Build secure messaging wait for two late designs, so none has a line, and Qamar Health Cluster owes nothing it could give yet. Clause 5.2's duty has no recorded completion in the seed, as item 21 says; clause 5.1's has none either, so it shows too, though its plan task, Confirm the sponsor and single point of contact, is done: a manager marks the duty done in the contract's dates, or answers "Not needed". The dependency stands alone rather than under Qamar because a register entry's owner is a person on our side (`register_entry` refuses another party's person), so no dependency is a party's.
- **On 24 March 2027, seven lines.** Those of 10 March, with Write the solution design document (Yousef Karim's check-in of 2 March 2027 now more than 10 working days old, as item 22 says), UX design and clickable prototype (4 March 2027), and the two questions asked of Omar Saleh on 9 March 2027: one past its "decide by" date of 15 March 2027, the other 10 working days after it was asked. Once both designs are done, Qamar Health Cluster's line returns (nothing recorded since 17 February 2027, needed by 28 February 2027) with the two duties and Client review of the design beneath it, and Set up development and test environments (last check-in 1 March 2027) has one too.
- **Layla's review of Project kick-off** (done on 21 January 2027, the day the progress history saw it reach 100%, its Schedule finish being 17 January; covering 10 to 21 January 2027) holds nothing caught early or late and no decision: its page draws the four days it came late, and asks for the reader's own words.
- **Layla's review of Solution design accepted** (its date, 7 March 2027, passed with it not done; covering 21 January to 7 March 2027) holds nothing caught early; caught late: UX design and clickable prototype (an at-risk check-in on 4 March 2027, with its due date on 10 February 2027), Write the solution design document (due 14 February 2027, no at-risk check-in or ask before it), Set up development and test environments (due 21 February 2027, the same), Client review of the design (due 28 February 2027, the same) and Solution design accepted (a contract date, 7 March 2027, missed); how decisions turned out: "How do we run the client’s design review?", decided on 24 February 2027, with no outcome recorded yet. The habits offered from these facts are "Raise a client's duty as a risk on the day it is made.", "Ask for word a week before a review period ends." and "Ask each owner for a check-in two weeks before a due date." "Suggest a habit" is offered on this review and not on Project kick-off's; Deputy's hand-written suggestion for it passes code's checks and cites Client review of the design and Solution design accepted (`apps/server/test/suggest-habit.test.ts`), closest to "Ask for word a week before a review period ends." (computed with the code that ships, 19 December 2026).

## 15. What is left out, and why

| Left out | Why |
|---|---|
| Monte Carlo over task estimates, and three-point estimates | Section 5.1: data entry for its own sake, ranges too narrow without a correlation nobody can explain |
| Confidence in the forecast | Principle 5; E90 |
| A chance in Deputy's words, anywhere | Principle 1: Almodeer has no ground for a likelihood it did not count |
| A cost forecast with chances | Costs are typed monthly by line (E8, E31); a handful of months gives no stretches worth replaying. Step 3c's forecast to completion stands |
| Penalty exposure outside "What if…" | Its readings are unsettled (`docs/reports-and-sponsor.md` section 19); in "What if…" both are shown to the managers |
| Holiday dates known to Almodeer | The Hijri calendar is in the backlog (owner decision 5), and holiday dates are announced by the authorities; managers type them |
| Rates, costs per person or day, and resource levelling in "What if…" | No per-person rates or timesheets (E8; owner decision 1 of section 2.4) |
| Applying scope, baseline or budget changes from a scenario | Each has its own route with its own approval (section 6.7) |
| Radar lines for the sponsor or team | Section 8.4 |
| Any signal from sign-ins, page views, read marks or devices | Section 8.1 |
| A co-manager's own private review | The review is about the project manager's choices; a co-manager's could come later as their own, if asked |
| Export of a private review | Section 9.4 |
| In "What if…", done per sprint and moving a backlog item to a later release | 4a's gate asks "What if…" for step-by-step work only (section 1.1, items 8 to 14, on QPP). A scenario on work in sprints or continuous flow is worked out by step 3f's own layout and release forecast on the scenario's copy (`likelySchedule`), so the plan as it is finishes when every other page says it does, and moving an item after go-live takes its points out of its release. These two changes of their own are not offered yet, and such a scenario has no chances |
| Dots on the release chart, one per sprint or flow stretch replayed (section 5.5) | Gate item 6 asks for the release chances' sentence, which is built; the dots need the release chart's own marks and tap areas, as the finish forecast's have, and are left for a later version |
| A dependency's new date from a scenario, proposed on its register entry | Neither gate asks for it (item 11 names the change request alone), and the entry's own page changes its date. The scenario lists the entry under "What else moves" |
| Meetings and minutes as word from a party, and as signs | Steps 3d and 3e come after this phase (section 2.5 of `docs/prd.md`); they add to section 8.2's list and to section 7.2's signs when built |

### 15.1 Honest limits, for `docs/status.md`

- The chances replay the past. A project that changes how it works (a new team, a change request, a holiday season) is forecast as it was until four weeks of the new way pass.
- On a Mixed project only the releases have chances in this version; the step-by-step tasks' own chances are not worked out.
- The replay runs the Schedule once per distinct stretch pace. The server keeps each answer under a fingerprint of what it reads (the plan, the progress history to the day and step 3c's forecast for that day) and reuses it for every read until one of them changes, the status pipeline's and "What if…"'s alike; "What if…"'s list works out no chances, since it shows none, and the app works none out while a control moves (the server's result brings them once it rests). Measured on the code review's synthetic plans (ten parallel chains, weekly progress; `apps/server/src/status/replay.test.ts` holds the reuse), on one core of the build machine:

  | Plan | Stretches (distinct paces) | Replay worked out | Read again, kept | One scenario with its chances | Without them |
  |---|---|---|---|---|---|
  | 301 tasks, 100 weeks | 60 (60) | 131 ms | 0.6 ms | 122 ms | 7 ms |
  | 1,001 tasks, 100 weeks | 98 (97) | 540 ms | 2 ms | 458 ms | 18 ms |
  | 1,001 tasks, 150 weeks | 148 (144) | 934 ms | 2.2 ms | 728 ms | 19 ms |

  Before, every status read paid the first figure, the sponsor's home and the organisation's portfolio once per project, "What if…"'s list up to ten scenarios with their chances (about 8 seconds on the largest plan) and the app each step of a slider. What still multiplies: the first read after any change to the plan or the progress (every edit through the server runs the status once more, and works the replay out again when the plan or the progress moved); a scenario's page, each time a control rests and when it opens, replays the scenario at each pace (the fifth column), and "Compare" up to three times that; the kept answers are this server process's own, at most 200, so a restart or a second server works each out once more.

- Stretches overlap, so neighbouring ones are alike; eight stretches are about two months of work, not eight independent samples. The sentence gives the real count so the reader can weigh it.
- Projects upgraded mid-way have progress history only from the migration and from check-ins that carried a percent, so they wait for their stretches.
- The outside view needs three finished projects of the same approach; most organisations will wait a year for it.
- The rehearsal room finds only what its twelve signs look for. A way to fail that no record hints at is not found; the page says so: "These come from what the records hold. What no one has written down cannot show here."
- Not heard yet sees only what is recorded. Word given in a corridor or a call is silence to it until someone records it, which "We heard" makes two presses.
- The private review's "caught early" and "caught late" read records' dates; a sign the project manager noticed and did not record cannot count.

## 16. Words

### 16.1 New words, for `docs/prd.md` section 5

| English | Arabic | Meaning |
|---|---|---|
| Four-week stretch | فترة أربعة أسابيع (فترات) | Twenty working days of the project, ending weekly; one sample of its pace for the forecast's chances |
| Chances (of the forecast) | الفرص | How many of the stretches, replayed, finish by the contract date: "m of k" |
| Actual (start, finish) | الفعلي (البدء الفعلي، الانتهاء الفعلي) | When a task really started and finished, kept from Phase 4 |
| Outside view | نظرة من الخارج | How the organisation's finished projects went against their first baseline, from three projects, without names |
| What if… | ماذا لو… | Scenarios worked out on a copy of the plan, compared, and applied only by a manager |
| Scenario | سيناريو (سيناريوهات) | A named set of changes and their effect on dates, money and commitments |
| Apply to the Schedule, Undo | تطبيق على الجدول الزمني، تراجع | Writing a scenario's Schedule changes as one change, and putting them back |
| Rehearsal room | غرفة التمرين | Where the managers rehearse how the project could fail, before kickoff and after |
| Sign | مؤشر (مؤشرات) | A fact in the records that points to a way the project could fail |
| Way to fail | طريقة قد يُخفق بها المشروع (طرق) | Signs joined into a story of failure, with what to change |
| Not heard yet | لم يصلنا بعد | The silence radar: records we expected word on by now |
| Ask for word | طلب إفادة | A manager's request for news on a record; to another party, an approved message |
| Parties gone quiet | أطراف انقطع خبرها | The stakeholders ring's check: parties with nothing recorded while they owe work soon |
| Private review | المراجعة الخاصة; on its card "Your private review" «مراجعتك الخاصة» | The project manager's own review at each milestone, for them alone |
| Caught early, Caught late | رُصد مبكرًا، رُصد متأخرًا | The review's two lists of records |
| Habit | عادة (عادات) | One thing the project manager chooses to work on until the next review |

Arabic plurals follow section 5's rule: «3 فترات» but «11 فترةً»; «3 سيناريوهات» but «12 سيناريو»; «3 طرق» but «11 طريقةً»; «3 أمور» but «12 أمرًا». Buttons are verbal nouns («تطبيق»، «تراجع»، «طلب إفادة»، «إعادة التمرين»، «اقتراح عادة»). Lines about a person put the name first or use the passive, and lines addressed to the reader use a noun rather than a gendered verb: "Last time you chose" is «اختيارك في المرة السابقة», and "Nothing changes in the plan until it is applied" is «لا يتغيّر شيء في الخطة قبل التطبيق».

### 16.2 For the glossary test

`packages/i18n/src/glossary.test.ts` turns down «احتمالية» for the chances (it reads as a stated probability), «متعثّر» for a way to fail (it is the word for "Stuck"), «تحديث» for "Ask for word" (it clashes with check-in) and «ملاحظات» for the review's own words (it is the word for second-opinion points).

## 17. Decisions, recorded in `docs/prd.md` section 2.2 and `docs/status.md`

Settled by engineering while designing Phase 4, under the owner's delegation of 6 December 2026 ("you are the expert, do what you see fit"). The numbers in E89, E93, E99 and E101 are first versions that can be changed with a dated note.

| # | Question | Decision |
|---|---|---|
| E87 | How Phase 4 is built | **In two parts, each with its own gate:** 4a, what could happen (the progress history, the forecast's chances, the outside view, "What if…"); 4b, what we might miss (the rehearsal room, Not heard yet, the private review). 4a needs no AI and gathers the history 4b's reviews and the chances read |
| E88 | The forecast's method | **Replaying the project's own four-week stretches** over the network: each stretch's pace applied to all unfinished work, scheduled again with the engine, giving one date per stretch; the answer is "m of k by the contract date" and the slowest date. Monte Carlo over task estimates is rejected (data entry, ranges too narrow), as is weighting recent weeks |
| E89 | When chances are given | **From eight stretches,** each with at least 5 days of planned work; a pace below 0.2 counts as after the contract date; a percentage is added only from 20 stretches, rounded to 5 and kept between 5 and 95 |
| E90 | Confidence in the forecast | **Never.** Check-in levels and owners' estimates are not inputs, so saying "at risk" never moves the sponsor's date (principle 5) |
| E91 | The likely date and the status rule | **Unchanged.** The chances add a spread around step 3c's likely date; no "50 in 100" date; the status rule's version does not change |
| E92 | Reference classes | **An outside view beside the chances, never in them:** from at least three finished projects of the same approach, as counts and a range, naming none, for the managers only |
| E93 | Chances in sprints and flow | **The same replay:** each of the last closed sprints, up to 10, from five; flow from eight four-week stretches with finished items; Mixed follows step 3f's leading forecast |
| E94 | Who reads the chances | **Everyone who reads the finish forecast,** in the sponsor's words; in a client's or vendor's report only with the likely date included on purpose (step 3c's rule) |
| E95 | "What if…" | **The managers only,** a fixed set of changes, at most 10 scenarios kept and 3 compared, worked out in the app while a control moves and on the server when it rests; nothing changes until applied, as one change with undo, refused whole if the plan moved |
| E96 | What a scenario may apply | **The Schedule and the project calendar only.** Scope goes by a drafted change request, costs by the budget form, register dates as proposed changes; the baseline and contract dates never |
| E97 | Penalties | **In "What if…" only, read both ways** (full weeks; part weeks counted), from the confirmed rate, base and cap, counted from the milestone a manager names once; whether a delay is ours is stated as unknown |
| E98 | The rehearsal room | **Code finds signs from a fixed list of twelve; Deputy joins them into at most five ways to fail with what to change; code orders them by how close each is to happening,** never by a chance; the managers answer each; offered in Starting up and Planning, open always, and a Starting up readiness key |
| E99 | The rehearsal's evaluation | **40 cases in English and Arabic,** thresholds of section 13.3, and 20 for `suggest_habit`; recorded answers in CI, a live run nightly |
| E100 | What the silence radar is | **Not heard yet: records we expected word on, never people.** No person filter, sort, group or count; only records' dates, never sign-ins, views, read marks or devices; proved by a catalogue test. People prompts stay as they are |
| E101 | Its thresholds | Commitments due within 15 working days with no check-in for 10; parties silent for 15 while owing work within 15; review periods ending within 3; replies awaited 10 working days; dependencies needed within 10 with no update for 15 or none since raised; risks 5 working days past review |
| E102 | Who sees Not heard yet | **The managers,** on Run and at most three lines on Today; parties feed the stakeholders ring's "Parties gone quiet" |
| E103 | Asking for word | **A manager's tap:** an inbox note to an owner on our side; to another party, an outgoing draft the project manager approves (principle 2) |
| E104 | The private review | **The project manager alone,** prepared in their own transaction on opening Today after a milestone is done or passes; lists of records naming no one else, no counts, ratios or comparisons; no export, print or share; deletable; kept when they leave the project, deleted when they leave the organisation; deletable on an archived project |
| E105 | Deputy and the private review | **Only "Suggest a habit", only when pressed,** from the review's facts and never its own words; its What Deputy did row read by the project manager alone, as E86 |
| E106 | The progress history | **Kept by a trigger on every percent change, with actual start and finish,** append-only; backfilled from dated check-ins that carried a percent |
| E107 | Where the engine runs | **`packages/domain` over `@almodeer/schedule`, in the app and on the server alike;** the server's result is the one stored and shown once a control rests, and a test holds the two equal |

## 18. Research, and what could not be confirmed

No web search was run in this session, so the sources below are cited from prior knowledge and were not re-checked online today. Each should be checked before it is quoted to a customer.
- **Prospective hindsight and the pre-mortem.** Gary Klein, "Performing a Project Premortem", Harvard Business Review, September 2007, describes asking a team to imagine the project has failed and write down why, and cites Mitchell, Russo and Pennington (1989), "Back to the future: temporal perspective in the explanation of events", Journal of Behavioral Decision Making, which found that imagining an outcome as already happened raised the number of reasons people gave. The rehearsal room follows the idea in our own words; the figure Klein reports from that study is not repeated here because it was not re-checked.
- **The outside view.** Dan Lovallo and Daniel Kahneman, "Delusions of Success: How Optimism Undermines Executives' Decisions", Harvard Business Review, July 2003, and Bent Flyvbjerg's work on reference-class forecasting (for example "From Nobel Prize to Project Management: Getting Risks Right", Project Management Journal, 2006) argue for forecasting from the record of similar finished projects. Section 5.6 uses it as a view beside the project's own record, because a first customer has few finished projects.
- **Natural frequencies.** Gerd Gigerenzer and Ulrich Hoffrage, "How to improve Bayesian reasoning without instruction: frequency formats", Psychological Review, 1995, found people reason better with counts ("m of k") than with percentages. Section 5.2 leads with counts for that reason.
- **Replaying a project's own throughput** is common in agile forecasting (for example Daniel Vacanti, "When Will It Be Done?", 2020), usually drawing each future period at random. Section 5.5 replays each past sprint whole instead, so the sentence can say what was replayed.
- **Overlapping blocks of a time series** as samples of how it behaves are the idea of the block bootstrap (Hans Künsch, "The jackknife and the bootstrap for general stationary observations", Annals of Statistics, 1989). Section 15.1 says plainly that overlapping stretches are not independent.
- **Gulf working weeks.** Saudi Arabia's weekend has been Friday and Saturday since 2013, and the United Arab Emirates' federal government moved to a Saturday and Sunday weekend from January 2022. Projects set their own working weekdays already (`docs/plan-and-tasks.md`); nothing in this phase assumes either. The dates of 2027's Eid holidays were not confirmed, so the fixture's days off are dates Layla types and are not called by a holiday's name.
- **No new fictional names** are added by this phase: every project, organisation and person in its demo and fixtures already exists in the seed and was checked when its step was built. The second test organisation's finished projects carry codes only.

## 19. Questions for the owner

One, with the recommended answer, which this note follows until the owner says otherwise:

1. **Should the sponsor see the chances?** Recommended: **yes**, as the same sentence the managers read, in the sponsor's words. They are computed by code with their basis one tap away, which is what E20 lets the sponsor see live; hiding them would leave the sponsor with a likely date and no sense of how sure it is. The chances never change the status rule (E91), so the Today warning of step 3c needs nothing new.
