# Step 3c, reports and the sponsor: screen review

12 December 2026. Twenty-eight screens, each at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, light and dark, giving 336 images in `after/`. Every screen is new in this step except Plan → Budget, which gains the forecast to completion, and Run → Commitments, which gains the project's confidence trend; both as they were before are in `../phase-3b/after/` and `../redesign/after/`.

**Deputy's words on these screens are hand-written test text.** The test server answers Deputy's report drafts and its reading of custom-report questions from `apps/e2e/fixtures/demo-reports.ts`, through the real jobs and their checks, and the report screens say so in an amber note. Every figure, date, status and forecast is worked out by code from the project's records, never by Deputy.

The test server pins the demo's today to 10 March 2027. The projects, their parties, people, templates, logo and figures are fictional. The names "Jabal Sahr clinics booking", "Jabal Sahr Clinics" and "Cost hold fixture" were checked against public listings in English and Arabic on 11 December 2026 and match no organisation.

## What was checked

- **The step's journeys** (`docs/reports-and-sponsor.md` section 18.3), C1 to C12, on the real screens:
  - the six ready-made reports drafted from the data, each figure opening its source, and a hand edit showing "Edited by hand" with the computed value;
  - nine files of the client progress report (PDF, Word and PowerPoint, each in English, Arabic and both side by side), each read back by the server and found whole, in the right direction, with no field left in braces;
  - an internal risk flagged in a client report and approved only "on purpose", and the team and observer ticks refused while a report holds budget figures;
  - the organisation's Word and PowerPoint templates filled, a PDF template and an unknown field refused with their reasons;
  - a seven-day live link showing the frozen report, counting its opens and refused once expired, beside a signed-in reader's live view;
  - "What did we tell Qamar in March 2027?" listing what was sent with its recipients;
  - custom reports accepted and refused as the catalogue says, and a team member seeing only what they may read;
  - the sponsor's home on a phone, with Omar Saleh approving and deciding with a one-line reason and editing nothing;
  - the Today warning on the fictional Jabal Sahr project;
  - two projects listed worst first;
  - Report's home, Health, the forecast, the budget and the confidence trend;
  - "Since you last looked" clearing only when a line is opened or marked seen.
- **Server tests** prove what a browser cannot see:
  - the status read as Layla Haddad and as Omar on every working day from 10 to 24 March 2027, always the same, with the softer reasons counting only after 10 working days;
  - each scheduled report prepared exactly once by the worker's sweep, with the date moved through March;
  - no route accepting a status, a reason or a finish;
  - the rings and the trend refused to everyone but the managers, and no report or export holding a ring;
  - nothing the sponsor's home fetches as Omar holding another person's check-in, a confidence level tied to a person, a people prompt or a private review.
- **Axe** on every new screen, sheet and dialog, in both languages and appearances.
- **Tests.** Every type check and lint rule passes; all 2,836 unit, database and server tests pass on a fresh database; in the browser, all 656 journeys and accessibility checks pass (journeys, accessibility, the sponsor's and the reports' own projects); and the 21 visual baselines match, after two were made again for this step, each difference looked at first: Run → Commitments with its trend card, and Report's sidebar with its new pages.

## The independent reviews' 43 points

Two independent reviews read the step before the gate: one of the code, which ran probes against its own database, and one of these screens. Each point was checked again against the merged code:

| Outcome | Code | Screens |
|---|---|---|
| Real, fixed, with a test where one could catch it | 11 | 30 |
| Settled within the design, as written below | 0 | 2 |

The ones that mattered most:

- **Budget figures through the status.** A report's status block wrote the cost reason with its amounts, and the sharing rules did not count them as budget figures, so the team and observers could read them. Reports for them now give the cost reasons without amounts, any amount a report holds counts as budget figures when sharing, and the database refuses the tick. Change requests, the managers' own records, are refused to the team and observers in the same way.
- **One status for everyone, in reports too.** A manager could edit the status figure in a report by hand, so a client's link could read "On track" while the rule said At risk. The status, its "since" and the forecast's dates can no longer be edited by hand, and the database refuses it too.
- **Deputy's numbers and dates.** The check that every number and date in Deputy's words appears in its cited lines let through a day and month without a year, such as "26 December" when only 26 September was cited. It now holds days and months against the cited dates, in English and Arabic, and the fix reaches every Deputy task.
- **Since you last looked beyond 200 lines.** Opening a line could let an older one slide in, and after 200 opens the list stopped clearing. It now keeps the 200 lines it shows until all are opened, and says how many earlier changes clear with them.
- **The status evidence** is now read by the managers' sessions only, even at the database; every reader still triggers the same recomputed status.
- **Smaller code points:** a risk's edits from before it was confirmed are no longer listed to the team or the sponsor; a client representative reading a sent report in the app gets what their files get, with no computed value, editor or source; every change to the status's evidence runs the rule again; replacing a template retired meanwhile keeps nothing; dates use the project's own day; and a saved custom report can be added to a draft report as a block, as section 12.3 asks.
- **Charts.** Ring names broke mid-word on a phone ("Stakeholder / s"), and Arabic ring lines ran together; the forecast's contract label and an Arabic month were cut off; budget labels sat away from their marks. Each label now sits whole, beside its mark, in both languages, from one layout shared by the app and the exported files.
- **The sponsor's home.** Its milestone track said "Planned" for a done milestone and sat below the fold on a phone. It now says done, expected and late in words, and the late milestone and the next one show above the fold.
- **Report's home** showed the status without its stone, "Since", "Updated" and "Why"; it now shows them.
- **Reports.** The timeline's marks had no names, and the sentence counted 2 reports waiting while the list showed 1. An approved report wore the amber stone, which means at risk; it is now green.
- **The phone's bar** let a long title run over the back button; the title now fits between the buttons, and a number in it is never cut.
- **Words.** Arabic verbs that took the masculine for a person, such as «أنشأ» and «اعتمده», are now gender-neutral, in this step and in the earlier steps' strings. Clauses read «البند 4.4» in Arabic, in the app and in the server's report lines, and short months read "Sep" everywhere, the Plan's PDF included.
- **Settled within the design.** The Reports card on Report's home keeps the sentence section 4.1 gives it, and now names the next step when no report is scheduled. The budget card keeps step 3b's sentence, and the line under its bars gives the forecast's answer.

## Found at the gate

- **Two chart layouts for one chart.** The document-formats track and the status track each wrote a layout for the finish forecast and the budget bars. Each now has one, shared by the app and the exported files, and a test compares the app's drawing with the file's.
- **Since you last looked dated by the real clock.** With the demo's day pinned to 10 March 2027, its lines read December dates. Each line now carries the project's own day.
- **A search wait in a journey** read only the first request in a batch, which failed now and then; it now finds the request anywhere in the batch.
- **Asking the sponsor** had no screen: the seed asked its two questions directly. Hana Aziz now prepares a question from a decision's page and Layla asks it; once asked it is frozen.

## Screen by screen

Each screen was looked at in its twelve versions. What each shows first:

1. **Budget** (`after/budget`). Step 3b's sentence and bars, now with the forecast to completion: at the rate so far the work will cost SAR 3,908,653.85, drawn dashed past the budget of SAR 3,600,000.00, the part over it in red with its amount.
2. **Commitments** (`after/commitments`). For the managers, the project's confidence trend: "Not enough check-ins yet to show a trend: 5 check-ins over 2 weeks." Nobody else is shown it.
3. **A refused custom report** (`after/custom-report-refusal`). "Open risks by party" is refused with "Open risks cannot be grouped by party."
4. **A custom report's answer** (`after/custom-report-result`). "Show delays by vendor this year": Bayan Hosting, 1 task late by 25 working days, as a sorted bar labelled with its value and as a table.
5. **A saved custom report** (`after/custom-report-saved`). "Open risks by attention", run again when opened, under the reader's own access.
6. **Custom reports** (`after/custom-reports`). Ask in words, or choose what to count, how to group it and the period. A question outside the catalogue is refused with the reason, and nothing groups by person.
7. **Asking the sponsor** (`after/decision-ask`). "Ask Omar Saleh": Decide, Approve or Escalate, a decide-by date, "Save as prepared" for the co-manager and the project manager's main action to ask.
8. **An expired link** (`after/live-link-expired`). "This link has expired or is no longer available. Ask Sarab Systems for a new one." and nothing else.
9. **A live link** (`after/live-link-page`). The approved, frozen client progress report with the organisation's logo, in either language, saying it is the version that was sent and does not change.
10. **Organisation settings** (`after/organisation-settings`). Report templates with the fields each fills, and the organisation's logo, for owners and admins only.
11. **A refused template** (`after/organisation-settings-refused`). A PDF template is refused with the reason, in words: PDFs are printed in Almodeer's own layout with the organisation's logo, colours, header and footer.
12. **Report's home** (`after/report`). "Omar Saleh sees At risk, since 8 March 2027.", with its stone, "Updated" and "Why", the eyebrow "Report · Stage 1 of 4 · Starting up" linking to Stages, the seven rings for the managers, the reports card and the finish forecast.
13. **Approving** (`after/report-approval`). The approval dialog lists what is flagged for the report's readers, and approving needs "Include these on purpose".
14. **A hand edit** (`after/report-edited`). A figure edited by hand reads "Edited by hand", with the value Almodeer computed beside it.
15. **Export** (`after/report-export`). PDF, Word or PowerPoint; English, Arabic or both side by side; and the organisation's template where one suits.
16. **A flagged report** (`after/report-flagged`). A client progress report holding the internal risk "A late go-live triggers the delay penalty." flags it at once.
17. **A client's Report** (`after/report-guest`). Salma Rahman's Report home says what was sent to Qamar Health Cluster, with no ring and no live status.
18. **Health** (`after/report-health`). For the managers: the seven rings, each with its reasons, the finish forecast (26 September to 8 December 2027 against 31 August 2027) with its method in words, and budget against work done.
19. **A live link sheet** (`after/report-live-link`). A link for 1 to 90 days, 30 by default, and the links made, each with when it expires and how often it was opened, and "Revoke".
20. **A report** (`after/report-page`). The client progress report with its blocks and figures, each opening its source, "Approve" as the main action of a draft, and "Download", "Live link" and "Mark as sent" once approved.
21. **What the sponsor sees** (`after/report-sponsor`). The sponsor's home exactly as Omar sees it, with the project manager's note box beside the status.
22. **Reports** (`after/reports`). "0 sent, 1 waiting for approval, 0 scheduled.", a timeline naming each report, and the Drafts, Scheduled, Sent and Custom views.
23. **The sponsor's answer** (`after/sponsor-answer`). Omar's Approve sheet: what is asked and why, "Approve" or "Decline", and a one-line reason.
24. **The sponsor's home** (`after/sponsor-home`). Six blocks in order: the status with "Updated 10 March 2027, 09:00", milestones done and next ("Solution design accepted is late, now expected on 4 April 2027."), budget against work done, the top three risks, what Layla needs, and what changed since the last visit.
25. **What Layla needs** (`after/sponsor-home-asks`). "Approve · Needed by Monday 15 March 2027" and "Escalated to you · Needed by Wednesday 24 March 2027", each with one button.
26. **How the status is set** (`after/status-rule`). The rule in plain words, the same on Omar's screen and Layla's.
27. **A first visit** (`after/today-since-empty`). Yousef Karim's Today: nothing yet, and from now on the changes between visits show here.
28. **Since you last looked** (`after/today-since-filled`). Layla's list beside "Coming up": what changed, who changed it and when, each line opening its item, with "Mark all as seen".

In Arabic every screen reads right to left: rings, tracks, bars and timelines are mirrored, and names, amounts, dates and clause numbers keep their own direction inside the Arabic text. In dark mode the status stones and the red, amber and green parts keep their contrast with the card.

## Honest limits

- Deputy's words behind these screens are hand-written test text; the live model's drafting waits on the Anthropic key, as for the earlier steps.
- The forecast's two dates rest on stated assumptions, not on chances; things can go worse than the pace so far.
- A PDF uses Almodeer's layout with the organisation's branding, never the organisation's own Word layout.
- The template field `{{forecast.method}}` is left out of prepared reports: a report stores no working calendar to word the method from.
- Plan → Budget's Word and PDF files draw budget against work done from the same layout as the page, but without the forecast to completion the page adds, because the register export does not carry it.
- Comment threads show the real clock's time, so on the demo a comment can carry a December date beside the March figures; in real use both are today.
