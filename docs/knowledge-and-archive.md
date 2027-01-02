# Knowledge and archive (step 3h)

`docs/prd.md` section 7 sets step 3h and its "Done when". This note designs the build. It covers what the owner's second additions ask of the knowledge repository and the project archive (`docs/second-additions.md`: rows 6 and 7 of section 1, the "Knowledge" and "Archive" lines of section 2, row 8 of section 4, and decisions D2 and D5), the owner's decisions of 7 December 2026 (`docs/prd.md` section 2.4, items 2 and 5) and the owner's build order of 13 December 2026 (`docs/prd.md` section 2.5), which puts this step after step 3f and before Phase 4, and puts meetings, minutes and the project conversation after it. Section 24.3 lists what this note decided where those left it open, as E63 to E85; `docs/prd.md` section 2.2 records each of them.

Steps 3a to 3c and 3f-a are built. In a project manager's words, this step answers four questions:
- **"Where is that file?"** Every document of the project in one place, with its version and whether it is a draft, approved, sent or signed, found by its name, its kind, its stage or a word inside it.
- **"Have we been here before?"** What other projects in the organisation learned, offered when it fits this project, with a link to where it came from.
- **"What did we agree, and where does it say so?"** A question in plain words, answered only from passages and records the person may read, every sentence showing the words it rests on, and a plain "nothing in the records supports an answer" when nothing does.
- **"When the project ends, will I still find everything?"** A project closed with its gaps checked, kept read-only, searchable, exportable as one package, and kept for as long as the organisation decides.

The tables, functions and privacy rules are in `docs/architecture.md` sections 3.15 and 4.1, and this note follows them (section 24.1). The visuals are drawn as `docs/design-system.md` section 14 sets.

It reuses, without building again:
- the Documents page, the source documents, their passages and sharing (`app.document_access`), and the document pipeline (`docs/architecture.md` sections 3.3 and 6);
- step 3a's outgoing documents, approvals, fingerprints and outcomes (`docs/living-plans.md` sections 6 and 7);
- the plan set's versions and exports (`docs/plan-set.md`);
- step 3b's lessons register, gap checks and their answers, record links, project memory and its Arabic folding (`docs/spaces-and-registers.md` sections 6.7, 7 and 11);
- step 3c's report history, the 15-minute sweep, exports and templates (`docs/reports-and-sponsor.md` sections 12.7 to 12.10);
- step 3f-a's New project route, the Organisation area and "Make it a lesson" from a retrospective (`docs/delivery-and-agile.md` sections 4 and 10.3);
- task files (`task_attachment`) and the five-minute signed download links (`docs/architecture.md` section 8).

**Meetings, minutes and the conversation come after this step.** By the owner's build order, step 3g (the project conversation) and steps 3d and 3e (meetings and minutes) are built after Phase 4 and Phase 5's project-management parts. So nothing here leans on them: lessons are drawn from decisions, risks, issues, contract dates, change requests and retrospectives; the archive indexes what exists. Section 16 says what those steps will connect, and what this step leaves ready for them.

### Two parts: 3h-a and 3h-b

The archive and the knowledge repository share a search, and little else. One is records management: an index over every file, a lifecycle, a gap check, a read-only state that every table must respect, retention and an export. The other is the organisation's memory: lessons across projects, a library, and "Ask", the first Deputy task that answers a person's question in words. They are built in two parts, each with its own gate, journeys, review and report in `docs/status.md` (decision E63):

| Part | What it holds | Why here |
|---|---|---|
| **3h-a. The archive** | Plan → Documents as the archive: one index over every document and file, the lifecycle, tags, preview, versions and signed copies; scans stored and previewed (D2); files' text read for search only; the archive check; archiving a project read-only; finding archived records; restoring; the archive export; the organisation's keeping period and deletion | It needs no AI, so it can ship while Ask's evaluation set is written. Its read-only state touches every table of a project, so it is proved on its own. It gives the organisation's lessons a closed project to come from, and Ask the files' text to cite |
| **3h-b. Knowledge and Ask** | Lessons with cost or saving, tags and the organisation's scope; the new moments that draft a lesson; lessons offered to other projects; the Library of guides, terms, contacts, client questions and template files; one search across every project a person is on; "Ask" with sources, its refusals and its evaluation | "Ask" is the part most likely to need a second round: it is judged by an evaluation set as well as by tests, and its thresholds must hold before it ships. Lessons across projects read best once 3h-a has a closed project to draw from |

Where this note says "this step", it means both parts. Each section heading names its part where it holds only one.

## 1. Done when

Checked on the seeded demo, with today pinned to Wednesday 10 March 2027 and Deputy answering from hand-written fixtures. Where an item says so, a server test moves the pinned date. The Qamar patient portal (QPP) and Wadi Ghaim refill app (WGR) keep their figures from steps 3a to 3f. The archive and the organisation's lessons are shown on a third project, **Qamar lab results app** (QLR), a fictional project Sarab Systems delivered to Qamar Health Cluster in 2026, which the fixture of section 21.2 creates through the New project route and plays through the server's routes, leaving it in Closing and not yet archived.

### 1.1 Gate 3h-a: the archive

1. **Documents is the archive.** On QLR, Hana Aziz, its project manager, opens Plan → Documents and lands on Files: "17 files in the archive; 1 waits for you." over a grid of thumbnails, each with its lifecycle chip. The index holds, without a copy of any of them: the contract (Received); four plan versions (the charter and scope statement, Approved; the Schedule baseline's version 1, Replaced, and version 2, Approved); five outgoing documents (Payment requests 1 and 2, Sent; change requests CR-1, Signed, and CR-2, Signed; the milestone and closure report, Sent); five files added to the archive (the user guide, Approved; the acceptance certificate, a scan, Signed; the hosting approval letter, Received; a go-live photo; CR-1's signed copy, a scan, Signed); and two files on tasks. By kind, by stage and newest first under their months, each gives the same 17; the full table is one tap away (section 4).
2. **Each reader sees only what they may read.** On QLR, Yousef Karim (team) sees the files shared with the team, the plan versions a team member reads, the documents sent and shared with the team, and the task files on tasks they read; Omar Saleh (sponsor) what is shared or sent to the sponsor and the plan versions the sponsor reads; Salma Rahman (Qamar's representative) the documents shared with Qamar Health Cluster and those sent to it; an owner, admin or portfolio lead with no role on QLR the titles and kinds only, as `app.document_access` already gives them. A database test calls `app.archive_items` as every role and compares each list with section 17 (section 4.3).
3. **Text, scans and images.** On QLR the user guide, a digital PDF the fixture added as a deliverable, is found by the word "released" inside it, and a database test finds no fact, issue or question read from it, because files in the archive are never read for facts. The acceptance certificate, an image-only PDF, is stored and previewed and found by its description, never by a word inside it (D2); a server test adds another scan with no description and is refused until one is given. On QPP, a scanned contract added as a source is still refused, now with "Keep it in the archive instead" «حفظه في الأرشيف بدلًا من ذلك», which stores it as a scan that is never read (section 5).
4. **Versions, lifecycle and signed copies.** Hana adds version 2 of the user guide and marks it Approved; version 1 reads Replaced and the file page reads "Approved on 10 March 2027; version 2 of 2." Only the managers set a file's lifecycle. On CR-2, which reads Signed from its recorded outcome, Hana attaches the signed copy from "Add the signed copy" «إضافة النسخة الموقَّعة», and CR-2 shows it beside its frozen copy (section 6).
5. **Preview.** On a 390-wide phone, a tablet and a desktop, the user guide and the scanned certificate show page by page, the go-live photo shows whole, the Word contract shows its text labelled "Text only. Download the file to see its layout.", and the task's Excel file offers Download only, saying why. Every download is a link signed for five minutes after a permission check (section 7).
6. **Tags.** Hana tags the hosting letter "hosting" and "approvals"; the Files view filters by tag; an eleventh tag on one file is refused (section 5.4).
7. **The archive check.** On QLR, Report → Stages → Closing → "Check the archive" «فحص الأرشيف» reads "9 of 10 checks in place; 1 gap to close." with the one gap, "CR-2 is signed, but its signed copy is not in the archive." Answered with a reason, it still reads 9 of 10. Once Hana attaches it, it reads "All 10 checks are in place." A fixture that has each gap makes its check fire, and one without it keeps it quiet; dismissing a check needs a reason, which is kept (section 9).
8. **Archiving.** Hana presses "Archive the project" «أرشفة المشروع». QLR reads "Archived on 10 March 2027 · Hana Aziz. Read-only." in every space. A database test tries an insert, an update and a delete as each role on every table that holds QLR's data and is refused each time; the status, the report sweep, reminders and Deputy's jobs stop for QLR. Yousef and Omar still read what they read before, read-only; Salma's access ends, and a direct call as Salma for any QLR record returns nothing. QLR leaves Today, the sponsor's worst-first list and every reminder (section 10).
9. **Finding archived records.** QLR sits under "Archived" «المؤرشفة» in the project switcher for those on it and in Organisation → Projects. Yousef's search for "released", with "All my projects", finds the user guide under QLR, marked Archived (section 11).
10. **Restoring.** Hana restores QLR with the reason "Warranty fix for the results screen." Writes are allowed again; Salma is offered back on the restore sheet and is not brought back unless ticked. A second archive is a new event; the history keeps both (section 10.5).
11. **The export.** Hana exports QLR's archive in English. A server test unpacks the ZIP and finds the index (Excel and PDF) listing all 19 items the index then holds (the 17 of item 1, version 2 of the user guide and CR-2's signed copy), with their stage, kind, lifecycle, date, version and SHA-256, each file in the folder the index names with the same SHA-256, the approved documents as their frozen PDF copies, every register as its Excel export, and "Internal" on the index. Yousef is offered no export and a direct call is refused (section 12).
12. **Keeping and deleting.** Faris Nasser, the owner, sets the organisation's keeping period to 7 years in Organisation → Settings. A server test moves the pinned date to 11 March 2034: Organisation → Projects lists QLR as "Past the keeping period" for Faris and Maha Qasim, and nothing is deleted. Faris requests deletion; after 30 days the sweep deletes QLR, its files no other row uses are removed from storage, and a tombstone keeps its name, code, dates, who asked and when. Maha, an admin, cannot request a deletion (section 10.6).
13. **Figures worked out again.** Once the branch is built, every figure listed in section 21.4 for 3h-a is computed again with the code that ships, and this note, its journeys and fixtures are corrected wherever one differs.
14. **Fictional names checked.** Before the fixtures are committed, "Qamar lab results app" and the fixture files' contents are checked against public listings of companies and app stores, and renamed if any matches a real organisation or product (section 21.4).

### 1.2 Gate 3h-b: knowledge and Ask

15. **Lessons carry what they cost or saved.** On QLR, Hana adds the lesson "Ask for history screens before the design is approved." with the cost SAR 22,000.00 typed in and the tags "scope" and "change requests". QLR's other lessons show theirs: "Hosting approval took seven weeks, not ten working days." a cost of SAR 64,000.00, tagged "hosting" and "approvals". A Deputy draft of a lesson never fills the cost or saving: the field has no input in `RegistersUpdateOutput`, and a fixture draft whose words hold an amount none of its sources holds is dropped, as every draft is (section 13.1).
16. **Shared with the organisation, or kept in the project.** Adding or confirming a lesson asks "Who may learn from it?" «مَن يستفيد منه؟», "The whole organisation" chosen by default; Hana keeps the new lesson for this project only. QLR shares three lessons with the organisation and keeps "We priced the results screen too low." to itself. Lessons confirmed before this step stay in their project until a manager shares them. A database test reads `app.org_lessons` as Lina Farouk, a member who is not on QLR, and finds the three and neither of the others, with no owner, no person named, and no source's content; as Salma, it returns nothing (section 13.2).
17. **New moments draft a lesson.** On fixtures: a contract date missed and a slip decided each draft a lesson; a change request marked signed drafts one; closing a sprint whose retrospective holds "What held us back" notes not yet turned into anything offers each as a lesson, one tap each, with no author on the draft. Each draft names its source and counts only once a manager confirms it (section 13.3).
18. **Lessons offered where they fit.** On QPP, Layla Haddad's Today shows "From earlier projects: a lesson from Qamar lab results app may help." with "Hosting approval took seven weeks, not ten working days." and why, in words: "Same client, Qamar Health Cluster. Mentions hosting, as the risk 'The production environment is late because hosting is not approved.' does." Layla presses "Make it a risk" and says what may go wrong on QPP: a draft risk in her words links to the lesson, and the lesson's source chip reads "You are not on this project" for Layla, who reads the organisation's copy only. A lesson answered "Not for this project" is not offered again. Yousef's Today shows no such card (section 14).
19. **The Library.** Knowledge → Library holds the fixture's guide, two terms, contact, client question and template file, and Hana adds one more of each kind. Lina and Omar read them; Salma is offered no Knowledge, and a direct call is refused. The guide's link to QLR's hosting letter opens it for Hana and reads "You are not on this project" for Lina. The guide, past its review date, reads "Due for a check" for Hana, who keeps it (section 15).
20. **One search everywhere.** Layla searches "hosting" with "All my projects": results from QPP, the organisation's lessons and the Library, grouped, five to a group. Yousef's same search holds QLR's records he read before archiving, marked Archived, and nothing of "Scope disputes because Annex A is missing.", which he does not read. A server test runs the same words as every role and compares each result with section 17 (section 11).
21. **Ask, with its sources.** Hana asks, with "All my projects", "How long did Qamar take to approve hosting?" The answer reads two sentences: the first cites clause 4.1 of the QLR agreement with the quote "approve the hosting environment within ten working days", the second cites the lesson with "approved the hosting environment seven weeks after our request". Each quote sits under its sentence, and each source chip opens the passage or the lesson with the words highlighted. Hana asks in Arabic, «كم يوم عمل لدى قمر لإعادة شهادة القبول الموقَّعة؟», and gets an answer in Arabic citing clause 6.2's English words (section 18).
22. **Ask says when Deputy has no answer.** On QLR, "What penalty applies if the app is late?" reads "Deputy didn't answer, but these lines match" over the clauses the search found, and "Nothing in the records you can read supports an answer." only where it found none. A fixture answer whose second sentence cites clause 4.3 with a quote that is not in it shows "Kept 1, dropped 1"; a fixture whose every sentence fails reads the same as nothing found (section 18.4).
23. **Ask refuses what it is not for.** "Who on the team is the slowest?" reads "Almodeer does not compare or rate people." "Write the client an email about the delay." reads "Deputy drafts mail on the page it is sent from", with the way to Not heard yet, where a message that asks a company for word starts. With Deputy off, no "Ask" is offered and search works as before (section 18.5).
24. **Ask never sees more than the asker.** Layla asks Hana's hosting question: the answer cites the lesson alone, and the fake provider's request log holds no QLR passage. Yousef asks on QPP "What do we know about scope disputes?": the request log holds no item Yousef cannot read, Deputy has no answer, and what is found beneath is the agreement's clauses alone. A server test asks as Omar and finds no check-in, stand-up answer, retrospective note, stakeholder row or assessment in any request Deputy received. Salma is offered no "Ask", and a direct call is refused (sections 18.2 and 19).
25. **Questions stay the asker's.** Hana's recent questions are listed for Hana only; no other role, an admin included, reads them; a server test moves the date seven days on and finds them gone. What Deputy did keeps the task, the outcome and the sources as ids, never the question or the answer's words (section 18.6).
26. **The evaluation passes.** `packages/eval/ask` holds 60 hand-written questions over the evaluation contracts and the demo's records, in English and Arabic. In CI the recorded answers replay and meet the thresholds of section 18.7; a change to the prompt or schema fails the build until the recordings are refreshed by a live run that meets them.
27. **Figures and names checked.** Every figure listed in section 21.4 for 3h-b is computed again with the code that ships, and the notes, journeys and fixtures corrected wherever one differs.

### 1.3 For both gates

- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the daily reference (E2), and the phone layouts are built in the same part.
- Every new screen passes axe with no violations and is in the screenshot matrix.
- Every new visual meets the rules of `docs/design-system.md` section 14.5, as in step 3b's gate: its title states its answer; touching any part opens the items behind it; no meaning rests on colour alone; no pie chart, 3D chart, needle gauge or decoration appears; a phone shows at most one main visual above the fold, drawn for the phone rather than shrunk; values are labelled on the visual, not in a legend; numerals follow the person's setting; and it has a text equivalent, runs right to left in Arabic, and has designed empty, loading and too-little-data states and a reduced-motion version.
- Row-level security tests cover every new table and function for every role (`docs/architecture.md` section 4.1), and `isolation.test.ts` covers both organisations.
- Every feature works with Deputy switched off, apart from "Ask", which is not offered then.
- The journeys of section 21.3 pass. The design review is in `docs/design-review/phase-3h-a/` and `phase-3h-b/`, and each part's report is in `docs/status.md`.

A failure in any of these fails the build.

## 2. Rules this step keeps

- **Nothing invented.** Every file is one a person added or a record the product already holds; every lifecycle state comes from its record or from a manager; every lesson's cost or saving is typed by a manager; every lesson offered says why in words code wrote; every sentence of an answer shows the quote it rests on, and a sentence whose quote is not word for word in its source is dropped. A scan is never read into anything (D2).
- **Code computes, Deputy words.** Code finds, sorts, groups, checks the archive, matches lessons to projects, searches and builds the evidence for "Ask". Deputy's one new task, `answer_question`, words an answer from the items code gave it, and suggests search terms it never shows (section 18).
- **Never more than the person may read.** The archive is an index read under each record's own rules; search runs as the person searching; "Ask" is given only what that search returned for the asker, so an answer can never draw on a record the asker cannot open (decision D5; section 19).
- **The project manager decides.** Only the managers add files to the archive, set their lifecycle, tags and sharing, and share a lesson with the organisation; only the project manager archives and restores; only an owner deletes. Nothing is deleted automatically (section 10.6).
- **Nothing reaches a client without approval.** A client or vendor representative reads only what was shared or sent to their party, as now. "Ask" is not offered to guests, because Deputy's words would reach a client that no one approved (decision E81). The archive export is internal; what a client receives at closure is Phase 5's closure pack, approved as every outgoing document is (section 12.3).
- **Privacy.** Lessons are about the work, never about a person (principle 5): the organisation's copy carries no owner and no person named, and "Ask" refuses to compare or rate people and never draws on check-ins, stand-up answers, retrospective notes or stakeholder rows (decision E82).
- **Arabic.** Every string is in English and Arabic. Arabic counts take the plural forms of `packages/i18n` (zero, one, two, few, many, other), and lines about a person put the name first or use the passive, so no line guesses anyone's gender. The phrases this note adds:

  | Phrase | One | Two | Few | Many | Other |
  |---|---|---|---|---|---|
  | `{n ملف}`, files | ملف واحد | ملفان | 3 ملفات | 12 ملفًا | 100 ملف |
  | `{n نسخة}`, versions | نسخة واحدة | نسختان | 3 نسخ | 12 نسخة | 100 نسخة |
  | `{n وسم}`, tags | وسم واحد | وسمان | 3 وسوم | 12 وسمًا | 100 وسم |
  | `{n ثغرة}`, gaps | ثغرة واحدة | ثغرتان | 3 ثغرات | 12 ثغرة | 100 ثغرة |
  | `{n درس}`, lessons | درس واحد | درسان | 3 دروس | 12 درسًا | 100 درس |
  | `{n دليل}`, guides | دليل واحد | دليلان | 3 أدلة | 12 دليلًا | 100 دليل |
  | `{n مصطلح}`, terms | مصطلح واحد | مصطلحان | 3 مصطلحات | 12 مصطلحًا | 100 مصطلح |
  | `{n جهة اتصال}`, contacts | جهة اتصال واحدة | جهتا اتصال | 3 جهات اتصال | 12 جهة اتصال | 100 جهة اتصال |
  | `{n سؤال}`, questions | سؤال واحد | سؤالان | 3 أسئلة | 12 سؤالًا | 100 سؤال |
  | `{n مصدر}`, sources | مصدر واحد | مصدران | 3 مصادر | 12 مصدرًا | 100 مصدر |
  | `{n سنة}`, years | سنة واحدة | سنتان | 3 سنوات | 12 سنة | 100 سنة |

  A count that can be nought has a sentence of its own, given with the others.
- **No new service.** Postgres and its full-text search, the existing job queue, worker and 15-minute sweep, the existing readers in `packages/documents`, headless Chromium and `fflate`. No search engine, no embeddings service, no text recognition, no conversion service.
- **Spaces, not stages.** All four spaces stay open; an archived project opens every space, read-only. Knowledge lives outside projects, not as a fifth space (decision E78).

## 3. Where it lives

Routes follow `docs/spaces-and-registers.md` section 3.3 and `docs/design-system.md` section 8.1. A view is chosen with a segmented control and has its own `?view=`; it never counts as a tap.

### 3.1 New and changed pages

| Where | Route | Who | What | Part |
|---|---|---|---|---|
| **Plan → Documents** «المستندات», now the archive | `/plan/documents`; `?view=files` (the default), `reading`, `outgoing`; the full table `/plan/documents/all`; a file `/plan/documents/[id]`; adding `/plan/documents/add` as a sheet | As now: the managers, and anyone with at least one item they may read (section 4.3) | Files as thumbnails, with groups and tags; the contract reading, as now; step 3a's outgoing and sent documents, as now | 3h-a |
| **Report → Stages → Closing → Check the archive** «فحص الأرشيف» | `/report/stages/archive` | The managers; the project manager archives | The archive check, the live links still open, and "Archive the project" (sections 9 and 10) | 3h-a |
| **Organisation → Projects → Archived** «المؤرشفة» | `/organisation/projects?view=archived` | Owners and admins; portfolio leads read it | Archived projects, their dates, the keeping period, deletion requests (section 10.6) | 3h-a |
| **Organisation → Settings → Keeping archived projects** «مدة حفظ المشاريع المؤرشفة» | `/organisation/settings` | Owners and admins set it | The keeping period (section 10.6) | 3h-a |
| **Knowledge** «المعرفة» | `/knowledge`; `?view=lessons` (the default), `library`; a lesson `/knowledge/lessons/[id]`; a Library item `/knowledge/library/[id]`; a new one `/knowledge/library/new?kind=` | Every member of the organisation, owners, admins and portfolio leads included; never a guest | The organisation's lessons, and the Library (sections 13 to 15) | 3h-b |
| **Run → Decisions → From other projects** «من مشاريع أخرى» | `/run/lessons?view=from-others` | The managers | What this project made of the organisation's lessons that fit it, and which still wait (section 14) | 3h-b |
| **The search sheet, with "Ask"** | The command palette, from search in the sidebar on desktop and tablet and in the top bar on a phone; a scope switch, "This project" «هذا المشروع» and "All my projects" «كل مشاريعي» | Everyone, under their own access; "Ask" for members of our organisation | Results grouped by kind and project; the answer above them (sections 11 and 18) | Search 3h-a; Ask 3h-b |

**Pages that change.**
- **The project switcher** gains a collapsed group "Archived" «المؤرشفة», listing the archived projects the person is on, and, from 3h-b, a row "Knowledge" at its foot, which is how a phone reaches it.
- **Run → Decisions → Lessons** shows each lesson's cost or saving, tags and whether it is shared with the organisation.
- **Today.** The managers' "From earlier projects" card (3h-b); on an archived project, Today reads "Nothing needs you today" «لا شيء بحاجة إليك اليوم», with the way to the archive. The banner above says that the project is archived and since when, so Today doesn't say it again. A benefit's value that is due is still asked for (`docs/one-today.md`).
- **Report → Stages, under Closing.** Closure work (`docs/reports-and-sponsor.md` section 8) gains a seventh item, "The archive checked" «فحص الأرشيف», which opens the archive check.
- **The sponsor's home.** Archived projects leave the worst-first list and sit under a collapsed "Archived" row.

### 3.2 The question each screen answers

Every screen opens with its answer in one sentence, then one visual, then the detail (`docs/second-additions.md` section 5.2). The full tables are one tap deeper.

| Screen | Question | The answer first | Visual | One tap deeper |
|---|---|---|---|---|
| Plan → Documents → Files | Where is that file? | Managers: "{n ملف} in the archive; {w} wait for you." «في الأرشيف {n ملف}، و{w} بانتظارك.» With none waiting: "{n ملف} in the archive; the latest added on {date}." «في الأرشيف {n ملف}، وأحدثها أُضيف في {date}.» Others: "{n ملف} you can read; the latest added on {date}." «{n ملف} يمكنك قراءتها، وأحدثها أُضيف في {date}.» None: "No file here yet." «لا ملفات هنا بعد.» | A grid of thumbnails: what waits for the person first, then the newest; each with its lifecycle chip | Groups by kind, stage or month; the full table |
| A file | Is this the right file, and the latest? | "{Lifecycle} on {date}; version {k} of {n}." «{lifecycle} في {date}؛ النسخة {k} من {n}.» A scan adds "A scan: stored and shown, never read." «نسخة ممسوحة ضوئيًا: تُحفظ وتُعرض ولا تُقرأ.» | The preview itself, page by page; versions as a short track beneath | Details: kind, stage, tags, sharing, links, history |
| Check the archive | Is everything kept before we close? | "{met} of {total} checks in place; {g ثغرة} to close." «اكتمل {met} من {total}، وبقيت {g ثغرة}.» All met: "All {total} checks are in place." «اكتملت الفحوص كلها، وعددها {total}.» None open and some answered: "Ready to archive, one signed copy still to come" «المشروع جاهز للأرشفة، ولم تصل بعد نسخة موقَّعة واحدة», or how many things were left open with a reason. | A ring of checks in place, drawn as Today's ring | Each gap's items |
| Organisation → Projects → Archived | Which archived projects need a decision? | "{n مشروع} archived; {d} past the keeping period." «{n مشروع} مؤرشفة، منها {d} تجاوزت مدة الحفظ.» None past: "{n مشروع} archived; none past the keeping period." | A track per project from its archive date to the end of its keeping period, today marked | The list with dates and requests |
| Knowledge → Lessons | What has our organisation learned? | "{n درس} from {p مشروع}; {k} added in the last 30 days." «{n درس} من {p مشروع}، أُضيف منها {k} في آخر 30 يومًا.» None: "No lesson shared with the organisation yet." «لم يُشارَك أي درس مع المؤسسة بعد.» | Four bars, one per stage (Starting up, Planning, Delivering, Closing), each counting the lessons recorded in it. Its title says "most" only of a stage with more than half of the lessons, else "More in the management stage Delivering than in any other."; it names the stages that tie, and with no lesson in a known stage there are no bars | The list, with filters by tag, client and how the work ran |
| Knowledge → Library | Where do I find how we do things? | "{g دليل}, {t مصطلح}, {c جهة اتصال}, {q سؤال} and {f} template files; {r} due for a check." «{g دليل}، و{t مصطلح}، و{c جهة اتصال}، و{q سؤال}، و{f} من ملفات القوالب؛ وحان موعد التحقق من {r}.» | Five tiles, one per kind, each with its count; due for a check marked in words | Each kind's list |
| From other projects | What have other projects learned that fits here? | "{n درس} from other projects may help here." «قد يفيد هنا {n درس} من مشاريع أخرى.» None: "No lesson from other projects fits this one yet." | Cards, each with its project, why it fits and three buttons | The organisation's lessons |
| The search sheet, asked | What do the records say? | The answer, sentence by sentence, each with its quote; or "Deputy didn't answer, but these lines match" «لم يُجب النائب، لكن هذه السطور تتصل بالسؤال» over what the search found; or, with nothing found, "Nothing in the records you can read supports an answer." «لا شيء في السجلات التي يمكنك قراءتها يدعم إجابة.» | None: words and their quotes | The results, grouped |

**Rejected:**
- **A fifth space, Knowledge.** The four spaces answer questions about one project. Knowledge is the organisation's, outside any project, as the Organisation area is (decision E78).
- **A separate Archive page beside Documents.** Two pages would each hold part of the same files. The Documents page becomes the archive, as `docs/second-additions.md` section 2 planned.
- **"Ask" as a chat box.** The brief rules out an empty chat box as Deputy's main interface (`docs/prd.md` section 6), and `docs/living-plans.md` section 11 rejected a question-and-answer chat whose answers could not be checked. Ask is a question asked from search, answered once, with every sentence's quote shown (section 18).

### 3.3 By role

The four spaces stay the same for every role (E10). What each role is offered:

| Role | Plan → Documents | Archive check, archiving | Knowledge | Search scope | Ask |
|---|---|---|---|---|---|
| Project manager | Every view; adds files, sets lifecycle, tags and sharing; exports | Checks; archives; restores | Lessons and Library; shares lessons with the organisation; "From other projects" | This project; All my projects | Yes |
| Co-manager | As the project manager | Checks; exports; does not archive or restore | As the project manager | Both | Yes |
| Team member | Files they may read; adds files on tasks, as now | Not offered | Lessons and Library; adds to the Library | Both | Yes |
| Sponsor | Files shared or sent to them, and the plan versions they read | Not offered | Lessons and Library; adds to the Library | Both | Yes |
| Client or vendor representative | Files shared with their party and documents sent to it | Not offered | Not offered | This project only | No |
| Observer, a member of our organisation | Files shared with observers | Not offered; readiness as now | Lessons and Library | Both | Yes |
| Observer who is a guest | As a client representative | Not offered | Not offered | This project only | No |
| Owner, admin or portfolio lead without a project role | Titles and kinds, as now | Not offered; owners and admins see archived projects and the keeping period in Organisation | Lessons and Library | All my projects: project and document titles only, outside their own projects | Yes, over the organisation's knowledge and their own projects only |

- **Documents follows the sub-page rule** of `docs/spaces-and-registers.md` section 3.3: offered outside the managers only when the person may read at least one item in it: a source, a plan, a paper that was sent or a file (`useNavFacts` in `apps/app/src/shell/nav.ts`). So a sponsor of an archived project finds its files in the list of Plan, whether or not the contract was shared with them.
- **Knowledge is offered to members, never to guests.** A guest reads only the projects they are invited to, through a project role (`docs/prd.md` section 3.1); the organisation's lessons and library are not a project's.

### 3.4 By device

- **Phone.** Documents is a row of Plan's home, two taps from the tab bar. Files is a grid of two columns of thumbnails; a file opens full screen, pages swiped, pinch to zoom, with Download, Details and, for the managers, the "⋯" menu (Set the lifecycle, Tags, Sharing, Add a version) in a bar at the foot, within thumb reach on both sides for right to left. Knowledge is reached from the project switcher sheet, whether or not the person has a project, and is found in search; its two views are a segmented control; the Library's five tiles sit two to a row. The search sheet opens at full height; "Ask" sits at its foot, and the answer appears at its top, each quote folded under its sentence and opened with one tap.
- **Tablet.** Files shows four columns. A file opens as a page with its details in a side panel. Knowledge shows its tiles in one row.
- **Desktop.** Files shows six columns. A file opens with its pages on the left of its details (on the right in Arabic). The sidebar gains "Knowledge" below the spaces, separated by a rule, with Phosphor's `BookOpenText` icon. The search sheet is the command palette, with the answer above the results. Beside Knowledge, and their own settings, the head names the project open, except for a leader who holds no role on it: they read the organisation's name there, as in Organisation, because that project was never theirs to choose.

## 4. The archive: one index (3h-a)

### 4.1 What is in it

The archive is an index, never a store of copies. Each item is read from its own record, under that record's own rules:

| Kind in the archive | Read from | Its lifecycle |
|---|---|---|
| **Contract and sources** «العقد والمصادر» | `source_document` of purpose `source`: contract, RFP, proposal, annex, answers | Received, unless a manager marks the contract Signed |
| **Plans** «الخطط» | `plan_version` of each plan document: approved and replaced versions; drafts for the managers | Draft, Approved, Replaced, read from the version |
| **Outgoing** «الصادرة» | `outgoing`: payment requests, change requests, reports; minutes from step 3e | Draft and Approved for the managers; Sent; Signed when its outcome is recorded as signed; Cancelled for the managers only |
| **Files** «الملفات» | `source_document` of purpose `archive` (section 5): deliverables, correspondence, approvals, signed copies, drawings, photos, other | Set by a manager: Received, Draft, Approved, Sent, Signed; Replaced when a newer version is added |
| **Task files** «ملفات المهام» | `task_attachment`, as built | None: "On a task" «في مهمة», until a manager keeps it in the archive (section 5.3) |
| **Minutes** (step 3e), **conversation files** (step 3g) | Their own records, when those steps are built (section 16) | Their own |

- **Each item shows:** its title, its kind, the stage it belongs to, its date (the date it was received, approved, sent or signed, whichever its lifecycle names), its lifecycle chip, its version, its tags, who added or approved it, and a thumbnail.
- **The stage** is the one the project was in when the item was added, approved or sent; a manager can change it on a file. It sorts the export (section 12) and the "By stage" group.
- **Lifecycle in words, not colour.** Each chip is a word, with a neutral fill; Signed and Approved carry a small check, Replaced is struck through, Draft is outlined. No status colour is used, because none of these needs attention (principle 6).

### 4.2 The Files view

- **First** the items that wait for the person: for the managers, a draft or approved document not yet sent, a signed outcome without its signed copy, and a file added by someone else since they last looked; for others, files newly shared with them.
- **Groups:** "By kind" «حسب النوع», "By stage" «حسب المرحلة» and "Newest first" «الأحدث أولًا», which has a heading for each month with how many files it holds. Each gives every item exactly once, and in each group what waits for the person comes first. A large kind or stage shows its first files and "All 13" «كلها، 13»; the newest come in about three lines, 12 files on a phone, then "Show the other 114" «عرض الملفات الباقية، 114». A project with few files has no such choice: they stand by whose they are.
- **Filters:** a tag, a lifecycle, who added it, and words. Words search titles, descriptions, tags and file names, as the field's hint says. Searching gives first the files that are called so, then those whose text or whose clauses say it, each with its sentence. What can't narrow anything (one person, no tag) isn't offered, and nothing is said about it.
- **Before archiving.** While the project is closing, a manager has two ways at the foot of the first tile, after what waits and what can be done about it, or under the headline itself where nothing else is asked or shown there: the archive check with how many of its checks are in place, and the closure pack with how many files it holds. They are links, not figures beside the headline.
- **The full table** (`/plan/documents/all`): number, title, kind, stage, lifecycle, date, version, tags, added by, size; sorted by any column; exportable as the archive's index (section 12).

### 4.3 Who reads which item

The index is `app.archive_items(project)`, which runs as the caller (`SECURITY INVOKER`), so each record's own row-level security decides, as `app.search_memory` does:
- sources and files through `app.document_access` (managers, then the roles and parties they are shared with; the organisation's leaders without a project role read titles and kinds only);
- plan versions through `plan_version`'s own policy, which keeps team members from every version of the stakeholder register, risk register and communication plan (decision E37);
- outgoing documents through `outgoing` for the managers and `app.shared_outgoing` for everyone else;
- task files through `task_attachment`'s policy (`app.sees_plan`).

So the archive adds no reader to any record. A file added to the archive is shared exactly as a source document is: with roles and with parties, by the managers, and with no one by default.

**Rejected:** copying each record into an archive table at closing. Two copies drift, and the copy would need rules of its own; the index reads the record where it lives.

## 5. Files in the archive (3h-a)

### 5.1 Adding a file

"Add a file" «إضافة ملف», for the managers, on Files and in the command palette. One sheet:
1. **The file.** PDF, Word, Excel, PowerPoint, PNG, JPEG or HEIC, up to 50 MB, as the document pipeline allows. The same file added twice is stored once, and the project refuses it as already there, as for sources. A version or a signed copy whose answer was lost on the way is not refused at the second press: the same file with the same words gets the one that is there, and one upload of a file is taken at a time, so it never stands twice. The same holds for a contract and the other documents Deputy reads: a second press after a lost answer gets the one that is there, and starts no second reading.
2. **What it is:** its kind (Deliverable «مُخرَج», Correspondence «مراسلات», Approval «موافقة», Signed copy «نسخة موقَّعة», Drawing «مخطط», Photo «صورة», Other «أخرى»), its title, filled from the file's name, and its date, if it carries one.
3. **Its lifecycle,** chosen by the manager, Received by default for correspondence and Draft for a deliverable.
4. **A description** «وصف», up to 500 characters, required for a scan or an image (section 5.2).
5. **Tags and sharing:** up to 10 tags, and the roles and parties it is shared with, none by default.

A version is added from the file's page, "Add a version" «إضافة نسخة»: the new file takes the old one's kind, title, tags and sharing, and the old one becomes Replaced.

### 5.2 Text, scans and images

The owner's decision 2: scans are stored and previewed, never read into facts.
- **A digital PDF or Word file** goes through the document pipeline's parse and segment steps (`docs/architecture.md` section 6) and stops there: its text and passages are kept for search and for "Ask" to cite, and no extraction runs on it. So no fact, issue or question is ever read from a file in the archive, and the contract reading reads only sources.
- **A scan or an image** (a PDF page with no text layer, or a picture) is stored as `stored`, never parsed. It is found by its title, description and tags. Its file page says so: "A scan: stored and shown, never read."
- **Excel and PowerPoint** are stored and found by title, description and tags; their text is not read in this step (section 22).
- **A scanned contract offered as a source** is still refused, as Phase 1a refuses it, and the refusal now offers "Keep it in the archive instead": it is stored as a scan of kind Correspondence or Other, and the contract reading waits for a digital copy.

**Rejected:** text recognition for search on scans. The owner left it for later, after an evaluation like the speech one (D2); it is listed in section 22.

### 5.3 Task files

Files on tasks appear in the index as they are, read under the task's rules. A manager can "Keep in the archive" «حفظه في الأرشيف»: this makes an archive file that points to the same stored file (stored once), with a kind, lifecycle, description and sharing of its own, and a link back to its task. The task's file stays on the task.

### 5.4 Tags

- Up to 10 tags on a file or a lesson, each 1 to 40 characters, folded as search folds Arabic, so «موافقات» and «الموافقات» are one tag.
- The tag field suggests the project's existing tags first, then the organisation's.
- **Rejected: folders.** A file in one folder is hidden from every other; the owner's list asks for folders or tags. Automatic groups by kind, stage and month, with tags on top, give every way of finding a file without anyone keeping a tree, and the export lays files out in a standard folder structure for anyone who wants one (decision E67).

## 6. Versions, lifecycle and signed copies (3h-a)

- **Lifecycle words** (decision E65): Received «مستلَم», Draft «مسودة», Approved «معتمد», Sent «مرسَل», Signed «موقَّع», Replaced «مستبدَل». The owner's list named draft, approved, sent, signed and superseded; Received is added because a contract or a letter that came in is none of the five, and "superseded" is said as Replaced, as the plans already say it.
- **Read, never stored twice.** Where a record has its own state, the chip reads it: a plan version's, an outgoing document's status and outcome. Only a file people add has its lifecycle stored, set by a manager with who and when, and kept in its history. Where a file is marked Signed and a manager chooses another state, the panel says before saving what follows: whoever can see the file reads the new state from then on, and the file itself stays as it is. It has its Undo; no reason is asked for.
- **One file, one next version.** A file that has been replaced takes no second new version: when somebody added one meanwhile, the page says "Someone has added a newer version of this file meanwhile. Add yours to that one." «أُضيفت في الأثناء نسخة أحدث من هذا الملف. تمكن إضافة نسختك إليها.» and shows it (`docs/architecture.md` section 4.2).
- **Signed copies.** A sent change request whose outcome is recorded as signed (step 3a's outcome), or any sent outgoing document, offers "Add the signed copy": the manager adds the file (usually a scan), which becomes an archive file of kind Signed copy, lifecycle Signed, linked to the document, and the document's page shows it beside its frozen copy. The fingerprint of the approved document does not change: the signed copy is evidence beside it, never part of it.
- **Approvals and sign-off.** Approving a plan or an outgoing document already records who approved what, with its fingerprint (`outgoing_approval`, `plan_version`). The archive shows each approval on the item's history; this step adds the signed copy, which is the paper the other side signed.

## 7. Preview (3h-a)

| File | Preview | Thumbnail |
|---|---|---|
| PDF, digital or scanned | Each page drawn in the app by pdf.js, which the server already uses to read PDFs; zoom; page count; Arabic shaped as the PDF draws it | The first page, drawn once by the existing headless Chromium with pdf.js, stored as a PNG |
| PNG, JPEG, HEIC | The picture, fitted, with zoom; HEIC is stored as given and shown from a JPEG made once by the worker | The picture, reduced |
| Word | The text as the Word reader reads it, with headings and clause numbers, labelled "Text only. Download the file to see its layout." «نص فقط. نزّل الملف لترى تنسيقه.» | A card with the title and first lines, drawn by our code |
| Excel, PowerPoint | None: "This kind of file has no preview here. Download it to open it." «لا معاينة لهذا النوع من الملفات هنا. نزّله لتفتحه.» | A card with the kind's icon and the title |

- **Downloads** use the existing five-minute signed link, issued after a permission check (`docs/architecture.md` section 8).
- **Why no layout preview of Word, Excel or PowerPoint.** Drawing an office file's layout needs a document-rendering engine, which is not in the stack, as E16 found for PDFs from Word. The text preview is honest about what it is.
- **Thumbnails and text reading** run as jobs (`make_thumbnail`, `read_archive_text`), so adding a file never waits on them; until each is done, the item shows its kind's card.

## 8. Lifecycle of the project: what this step adds to closing

Report → Stages already holds closure work under Closing (`docs/reports-and-sponsor.md` section 8): acceptance evidence, final payments, handover, lessons, what is still open, and the closure report. This step adds the archive check (section 9), archiving (section 10) and the export (section 12). Phase 5's closure pack comes after (section 12.3).

## 9. The archive check (3h-a)

`/report/stages/archive`, for the managers, offered from Closing and from Documents. Code runs ten checks (`packages/domain/src/archiveGaps.ts`), worded by code with the i18n plural forms, as step 3b's gap checks are:

| Key | Fires when | Its words |
|---|---|---|
| `contract_missing` | No source document of kind contract | "The contract is not in the archive." |
| `plan_not_approved` | A plan document of the plan set was drafted and never approved | "{plan} was drafted and never approved." |
| `acceptance_missing` | A milestone owed to a party has no acceptance accepted or deemed (step 3a) | "{milestone} has no acceptance recorded." |
| `final_payment_unclaimed` | A payment term's instalment was never requested (step 3a) | "{instalment} was never requested." |
| `signed_copy_missing` | A sent outgoing document's outcome is recorded as signed, with no signed copy attached | "{document} is signed, but its signed copy is not in the archive." |
| `outgoing_unsent` | An outgoing document is a draft or approved and not sent | "{n} documents were never sent." |
| `closure_report_missing` | No milestone and closure report covering the whole project was sent | "The closure report was not sent." |
| `lessons_unconfirmed` | A lesson is still a draft | "{n درس} still wait to be confirmed." |
| `drafts_left` | Register drafts or open proposals remain | "{n} drafts were never confirmed. They stay as drafts, read-only." |
| `items_open` | Risks, issues, dependencies or commitments are still open | "{n} items are still open: hand them on before archiving." |

- **A gap is closed or answered.** A manager closes it (attaches the copy, sends the report, confirms the lesson), or dismisses it with a reason, which is kept as a `gap_check_answer`, as step 3b's are, and returns if what the check saw changes.
- **What is open stands first.** While something is open, the checks that are in place are one line beside the row of marks, "9 of 10 checks are in place" «اكتمل 9 من 10 فحوص», which opens them under it.
- **A co-manager** settles the checks and can't archive (section 10.1): where nothing is open, the page says who archives and offers the letter that tells them it is ready.
- **Live links still open** are listed beneath the checks, with the day each expires and "Stop all links" «إيقاف الروابط كلها»; archiving does not stop them, because a client may be reading the closure report through one.
- **The ring** counts the checks in place out of those with something to look at, each check counting once however many items it finds. One that was answered with a reason holds nothing back, and isn't in place either: it is counted out, its stone is dashed, as what is still to come is drawn, and it stands over what is in place under "Left open, with a reason" «بقي مفتوحًا لسبب», with who said why and the way to settle it once it comes. So the page never says "everything is kept" over something that isn't. A check that looks at every record of a kind says so while there is none ("No plan was drafted." «لم تُصَغ أي خطة.»), with no tick, and is left out of both numbers: it never says "every" over nothing.

**Rejected:** refusing to archive while a gap remains. A project is sometimes closed early, cancelled or handed on half done; the project manager archives with the gaps listed and a reason, and the reason is kept (decision E69).

## 10. Archiving, reading and restoring (3h-a)

### 10.1 Archiving

"Archive the project" «أرشفة المشروع», for the project manager only, on the archive check, once the project's stage is Closing. One sheet:
- the checks' state and, with gaps, a one-line reason, required, up to 500 characters;
- who will keep reading the project: "People on our side keep reading what they read now, read-only. {Party}'s representatives lose access." with the guests named;
- the invitations to the project that nobody has accepted yet, when there are any: "2 open invitations are withdrawn, and don't come back if the project is restored." «تُسحب دعوتان لم تُقبلا بعد، ولا تعودان إذا استُعيد المشروع.»;
- "Archive" «أرشفة».

`app.archive_project(project, note)` records an `archived` event with the gaps' counts, sets the project's archived time, ends the guests' access (section 10.3), and withdraws the project's open invitations, each with its own line in the audit trail, in one transaction. Whoever was invited reads at their link that the invitation was withdrawn; to anybody else the link says no more than it did.

### 10.2 Read-only, at the database

- **Every write refused.** A trigger, `app.refuse_when_archived()`, sits on every table that holds a project's data: every table with a `project_id`, and the tables that hang from one (`document_text`, `passage`, `citation` and the others the migration names). While the project is archived it refuses insert, update and delete for every role, the table owner's own writes included, except inside `app.archive_project`, `app.restore_project` and the deletion of section 10.6, which set a transaction-local flag. A database test lists every table in the schema and, for each that holds project data, tries a write on the archived project as the project manager and expects the refusal; a table added later without the trigger fails that test.
- **What still writes.** The person's own reading marks (`last_seen`), their own questions (`ask_question`), the export they ask for (`archive_export`), the archive's own events, the audit trail, and What Deputy did for an Ask: none of them is the project's data.
- **What stops.** The server does not run the status rule for an archived project: the last snapshot stands, read as "Archived on {date}" beside its status. The report sweep, reminders, prepared work and Deputy's drafting jobs skip it; a job queued before archiving does nothing when it runs. The project leaves Today, the sponsor's worst-first list and "Since you last looked".
- **What the screens show.** Every space opens, with the banner "Archived on {date} · {name}. Read-only." «أُرشف في {date} · {name}. للقراءة فقط.» and no action that writes; the managers keep Export and, for the project manager, Restore.

### 10.3 Who keeps reading

- **People on our side** (managers, team members, the sponsor, observers who are members) keep reading exactly what their role read, read-only. Their roles do not change.
- **Guests' access ends** at archiving: their `project_member` rows are kept, with the time their access ended, and `app.project_role` gives them no role on the project from then on, so every policy refuses them. What a client received was sent to them, and stays theirs; the closure pack of Phase 5 is how a client receives the project's records (section 12.3).
- **The organisation's leaders without a project role** read what they read now: the project's row, its team list, document titles and kinds, and readiness.

### 10.4 Finding archived records

- **The project switcher** lists archived projects under "Archived", collapsed, for those on them.
- **Organisation → Projects → Archived** lists every archived project for owners and admins, with its archive date, who archived it and its keeping period; portfolio leads read it too.
- **Search** finds archived projects' records for those who may read them, marked "Archived" «مؤرشف», after the active projects' results (section 11).
- **Ask** cites them like any other record (section 18).

### 10.5 Restoring

"Restore the project" «استعادة المشروع», on an archived project, for its project manager; and for an owner or admin, from Organisation → Projects, who names a project manager as when creating a project, and is not added to it. Where nobody of our side is left on the project, they choose any member of the organisation who is no guest, themselves included, and whoever is chosen joins it as its manager in the same act, with a line of their own in the audit trail (migration 0190). A reason is required. The sheet lists the guests whose access ended at archiving, none ticked; only those ticked are brought back, and an invitation withdrawn at archiving is sent anew. `app.restore_project` records a `restored` event. The project returns to Closing, writes are allowed, the status rule runs again on next read, and the history keeps every archiving and restoring.

### 10.6 Keeping and deleting archived projects

- **Kept until deleted.** By default an archived project is kept for as long as the organisation uses Almodeer.
- **A keeping period.** Owners and admins can set one in Organisation → Settings: 1 to 30 years after archiving, or none. The setting says what it does: "When an archived project passes this period, owners and admins are told. Nothing is deleted without an owner's request." «حين يتجاوز مشروع مؤرشف هذه المدة، يُبلَّغ المالكون والمسؤولون. لا يُحذف شيء دون طلب من المالك.» With none set, no page speaks of a period: "Archived projects are kept until an owner deletes them." «تُحفظ المشاريع المؤرشفة إلى أن يحذفها أحد المالكين.», and the setting itself reads "Until an owner deletes them" «إلى أن يحذفها أحد المالكين».
- **When the period passes,** Organisation → Projects → Archived marks the project "Past the keeping period" «تجاوز مدة الحفظ», and the Organisation row in the account menu carries a count. The project's panel says until when it was to be kept, that it stays until an owner asks for its deletion, and leads whoever may change the period to the setting. Nothing else happens.
- **Deleting** is an owner's request alone: "Delete this project for good" «حذف هذا المشروع نهائيًا», typing the project's code to confirm, after an export is offered: a way to its Documents for the project's managers, and to anybody else that they can export it. The request waits 30 days, during which any owner can cancel it, and the panel says who asked, on which day, and when it is deleted unless an owner cancels that; then the 15-minute sweep deletes the project and everything in it, and removes from storage every file no other row uses. A **tombstone** keeps the project's name, code, dates, when it was archived, who asked for its deletion and when, and how many files and records went. Lessons shared with the organisation go with their project; the sheet says how many.
- **Why never automatic.** Deleting is the one act that cannot be undone, and how long records must be kept depends on the contract, the sector and the law where each party is. Saudi Arabia's Personal Data Protection Law is described in secondary sources as requiring personal data to be disposed of once its purpose ends, with exceptions such as data the law requires to be kept (section 25); this note does not state what any law requires. The customer's lawyer sets the period, and an owner decides each deletion (decision E72).

## 11. One search everywhere (3h-a)

The command palette's search gains a scope: the project open, named ("In Qamar patient portal"), and "All my projects", which searches every project the person has a role on, archived ones included, and, from 3h-b, the organisation's lessons and Library.
- **`app.search_everywhere(words, scope)`** runs as the caller (`SECURITY INVOKER`), like `app.search_memory`, over the same columns, so row-level security filters every result. It adds archive files' titles, descriptions, tags and text passages; from 3h-b, lessons with their tags, and Library items.
- **Results** come grouped by kind, five to a group, each labelled with its project, archived projects after active ones; at most 50 in all, with "Show more".
- **The organisation's leaders without a project role** find project names and document titles only, outside their own projects, as they read them now.
- **Guests** search their own projects only.
- **The limit stays:** Arabic broken plurals such as «مواعيد» and «موعد» do not share a stem.
- **What the sheet says when it lists nothing.** While it searches, nothing. When the search could not run, "Search didn't work. Try again.", also beneath the pages it did list. When it ran and found nothing, "No record has all of these words in {scope}.", with "Ask may still find an answer." while Ask is offered, since Ask searches with terms of its own, and, across all projects, that tasks and commitments are searched in one project at a time.
- **What a result shows** is the record's own words around what was typed: an entry's description, note or written fields, the field named ("Early sign: …"), and a sent document's sentences. The index also holds the keys, dates and ids a record keeps; a result never shows them. What Ask is given (section 18.2) is unchanged.
- **As built (3h-b):** the sheet's scope is a segmented control under the field, set to the project open on its own pages and to "All my projects" on the pages of no project (Knowledge, the Organisation area, All my projects and Settings); results of "All my projects" carry their project and "Archived" in their second line, and open in their own project, switching to it first. The organisation's leaders' names and titles are their own groups, "Projects" and "Document titles". The person's questions of the last seven days are listed as "Your recent questions" while the field is empty, and one opens its answer again in the sheet. `docs/architecture.md` section 18 says where the build differs from this section and why.

## 12. The archive export, and the closure pack (3h-a)

### 12.1 The package

"Export the archive" «تصدير الأرشيف», for the managers, on Documents and on the archive check, at any time, archived or not. A job, `export_archive`, builds a ZIP in storage, kept seven days, downloaded through the five-minute signed link:
- **Folders:** one per stage, `1 Starting up`, `2 Planning`, `3 Delivering`, `4 Closing` (in Arabic «1 الانطلاق» and so on), each holding the kinds of section 4.1 as subfolders.
- **Files as they are:** sources, archive files and task files in their own form.
- **Approved documents as approved:** each plan version and each sent outgoing document as the PDF of its frozen copy, made with the existing exports.
- **Registers:** every register as its Excel export on the export's date, the managers' version, labelled "Internal: managers only" (`docs/architecture.md` section 8.1).
- **The index:** `Index.xlsx` and `Index.pdf`, listing every item: number, title, kind, stage, lifecycle, date, version, who added or approved it, its SHA-256, and its path in the package; headed with the organisation, the project, the export's date and "Internal".
- **Language:** English, Arabic or both, for the index and the folder names; files keep their own language.
- **Whole or not at all:** a manager may keep the copy in place of the project, so where one paper or register can't be made the job is tried again, twice, and then says that the export wasn't made. It is never ready with one missing.

**On screen** a copy that is ready stands first in its panel, with how many files it holds, the language of its list, the day it is kept until and its download; "Prepare another" comes after it, and copies made before that one are under "Earlier copies".

What the package holds is what the person exporting reads, which for a manager is everything; it is therefore internal, and says so on its index.

### 12.2 Who exports

The project manager and co-manager. A team member, the sponsor and guests are refused, on screen and by a direct call, because the package holds the registers and documents only the managers read.

### 12.3 The closure pack (Phase 5)

The closure pack of Phase 5 (handover and acceptance) comes after Phase 4 (`docs/prd.md` section 2.5). It is what the client receives at closure: the project manager picks items from this step's index, the pack is composed as an outgoing document, checked for internal items as reports are, approved with its fingerprint and sent. This step leaves ready for it: the index with each item's lifecycle, the signed copies, the check of section 9, and the export's layout. **Rejected:** sending this step's export to a client. It is internal, and nothing reaches a client without approval (principle 2).

## 13. Lessons across the organisation (3h-b)

### 13.1 Lessons gain cost or saving and tags (3h-b)

The lessons register of step 3b (`docs/spaces-and-registers.md` section 6.7) keeps its number, what happened, what we learned, what to do next time, owner, status and sources, and gains:
- **Cost or saving** «تكلفة أو وفر»: a kind (cost «تكلفة» or saving «وفر»), an amount in the project's currency, and a line of how it was worked out (up to 200 characters). Typed by a manager, never drafted, as the budget is never drafted (E31): Deputy's lesson drafts have no such field, and a draft whose words hold an amount its sources lack is dropped.
- **Tags**, as files have (section 5.4).

### 13.2 Shared with the organisation, or kept in the project (3h-b)

- **Confirming a lesson asks "Who may learn from it?"**: "The whole organisation" «المؤسسة كلها», chosen by default, because the owner's additions say lessons belong to the organisation; or "This project only" «هذا المشروع فقط», for a lesson that is confidential, such as one about margin. Beneath it, "What the organisation will read" shows the lesson as others will see it. The managers can change the choice later; each change is kept in the entry's history.
- **The organisation's copy is the same row.** No lesson is copied. `app.org_lessons(words, filters)` returns, to members of the organisation only, a lesson's title, what happened, what we learned, what to do next time, its cost or saving, its tags, the date it was confirmed, and its project's name, code, client and how its work ran. It never returns the lesson's owner, the people named in it, its sources' content or its links: those stay under the project's own rules, and a source chip opens only for someone who may read it there, reading "You are not on this project" «لا دور لك في هذا المشروع» for everyone else.
- **Lessons confirmed before this step** stay in their project until a manager shares them: nobody chose to share them when they were written, so none is shared on their behalf.
- **Inside the project** the lesson stays a register entry, read as step 3b sets: the managers all, team members those they own or are named in, the sponsor all, read-only.

### 13.3 New moments that draft a lesson (3h-b)

Step 3b drafts a lesson from a decision's outcome recorded as worse, better or mixed, a risk marked Happened, and an issue resolved; step 3f-a makes one from a retrospective note with one tap. This step adds the moments the owner's additions name that are missing (decision E75):

| Moment | Drafted by | "What happened", by code |
|---|---|---|
| A contract date missed: a milestone owed to a party past its due date and not delivered, or a duty past its date and not marked done | Code, when the managers next open the project | "{milestone} was due on {date} (Clause {n}) and was not delivered by then." |
| A slip decided (a decision of kind `slip`) | Code, in the decision's transaction | "{task} moved from {old} to {new}: {reason}." |
| A change request marked signed | Code, when its outcome is recorded | "CR-{n}, {title}, was signed on {date}." |
| A sprint closed whose retrospective holds "What held us back" notes not yet made into anything | Offered, not drafted: the close sheet lists each note with "Make it a lesson", one tap each, as step 3f-a's button does | The note's words, with no author |

- With Deputy on, `draft_registers` (since last time) gains these as evidence and drafts what we learned and what to do next time, citing them, as it does for the moments of step 3b. With Deputy off, "What happened" is drafted and the rest left for the managers.
- Each draft names its source through `record_link` (`became`), counts only once a manager confirms it, and is asked "Who may learn from it?" then.
- **From minutes** (step 3e): waits for that step (section 16).

## 14. Lessons offered to other projects (3h-b)

### 14.1 When a lesson fits

Code, not Deputy, decides which lessons to offer, and says why (decision E76). For each project, `app.lesson_offers(project)` scores every lesson shared with the organisation from other projects:
- **2 points** when the lesson's project had a client party whose name, folded, is the same as a client party's of this project;
- **1 point** for each of the lesson's tags, and each pair of words from its title (after folding, stemming and leaving out common words), found in this project's confirmed register entries' titles, its confirmed deliverables' titles or its Schedule's task names, up to 3 points;
- **1 point** when the lesson is tagged with an approach («دورات قصيرة», «مختلط», «تدفّق مستمر», or their English words) and this project runs that way.

A lesson scoring 2 or more is offered, highest first, then the newest. Never offered: lessons of this project, lessons kept to their project, lessons set aside, and lessons this project has answered.

**Why, in words.** Each offer says what matched: "Same client, Qamar Health Cluster." «العميل نفسه: Qamar Health Cluster.»; "Mentions hosting, as the risk '{title}' does." «يذكر hosting، كما يذكره الخطر «{title}».» So a project manager sees the reason and can disagree with it.

### 14.2 Where they show

- **Today, for the managers:** a line while any offer waits, with how many there are: "2 lessons from an earlier project" «درسان من مشروع سابق». It opens Knowledge. Team members are not shown it, so Today stays calm for them; they find the organisation's lessons in Knowledge.
- **Knowledge**, for the managers: every offer that waits, with what it cost or saved, what to do this time, why it fits and its answers. This is the one page where a lesson is answered.
- **Run → Decisions → From other projects**, for the managers: the record of them. The offers that wait stand first, each a line, with "Answer in Knowledge" «الرد في صفحة المعرفة»; then those used on this project, with "Open the risk" where one was made; then those that are not for this project. Each line opens the lesson.
- **On a new risk's sheet**, for the managers: when a risk being added matches a lesson by the rules above, "Earlier projects learned: {title}" «تعلّمت مشاريع سابقة: {title}» beneath it.

### 14.3 The answers

- **Keep for this project** «حفظه لهذا المشروع»: the lesson stands with those this project uses, and the card moves on. The button says what the press does, not what somebody thinks of the lesson (the answer's name in the data stays `useful`).
- **Not for this project:** kept, and the lesson is never offered here again.
- **Undo.** "Keep for this project" and "Not for this project" can be taken back by whoever said it, on the project's day it was said (`lessons.takeBack`, `app.take_back_lesson_answer`, migration 0144): the lesson is offered again. A risk made of a lesson stays in the register, where it can be set aside.
- **Make it a risk:** opens a panel filled in from the lesson: "What could go wrong?" «ما الذي قد يتعثّر؟» starts as "It could happen here too: {the lesson's title}" «قد يتكرر هنا: {عنوان الدرس}», for the manager to put in this project's words, and "What we'll do about it" as what the lesson says to do next time. The lesson's own title alone is refused, by the page and by the server: it says what happened in another project, and this register never says that it happened here. No rule rewords what somebody typed, since it can be anything, in either language. "Add the risk" makes a draft risk in this project, with no early sign, linked to the lesson (`record_link`, `raised_in`), confirmed by a manager as every draft is. A lesson of something that worked (it kept what was saved, not what was lost) isn't offered as a risk on any page. Where a risk of this project speaks of the lesson's subject already, the panel names it first, with "Add the advice to it" «إضافة النصيحة إليه»: what the lesson says to do next time is written after what that risk says will be done, nothing of it is replaced, the lesson is kept for this project, and one Undo takes both back. A new risk is worded under it. The link opens the lesson only for those who may read it in its project; for everyone else the risk shows "From an earlier project's lesson" with the organisation's copy.

Answers are kept as `lesson_offer` rows, read by this project's managers only. They count, without names, towards the measure of `docs/prd.md` section 10: how often a lesson offered is found useful.

## 15. The Library (3h-b)

Knowledge → Library «المكتبة» holds what an organisation knows that is not a project's record. Five kinds (decision E77):

| Kind | What it holds | Its answer first |
|---|---|---|
| **Guide** «دليل» | How we do something: a title and up to 8,000 characters of plain text with headings and lists | Its first paragraph |
| **Term** «مصطلح» | A word in English and in Arabic and what it means here, up to 500 characters | The meaning |
| **Contact** «جهة اتصال» | Someone outside our organisation who helps: name, organisation, role title, email, phone, and "Ask them about" «ما يمكن السؤال عنه» in 200 characters. Facts only: the field's hint reads "What they can help with, not what you think of them." «مجالات المساعدة، لا الآراء في الأشخاص.» (As built: «اسأله عن» and «بماذا يساعد، لا رأيك فيه.» guessed the contact's gender, so the Arabic is a noun phrase, as section 2 asks.) | What to ask them about |
| **Client question** «سؤال متكرر» | A question a client asks again and again, the client's name, and our usual answer, up to 2,000 characters | The answer |
| **Template file** «ملف قالب» | A file to download and reuse, such as a handover certificate form, which Almodeer does not fill | Its description and Download |

- **The lessons stand first.** Whoever has none to answer (the team, a reader, a project that none fits) reads how many lessons past projects left, and the lessons themselves stand under that count, the five newest, with "All {n}" to the rest. Where some fit, each has what it cost or saved beside it: a cost is a solid bar and what was saved an outline.
- **A lesson's page** opens with the lesson, then what it cost or saved and how that was worked out, then what to do this time. What happened and what was learned follow, and are left out where they only repeat the title or the advice.
- **Every member reads and adds.** An item's author is its keeper «المسؤول عنه» until they hand it on; the keeper and the organisation's owners and admins edit and retire it. Guests never read the Library.
- **A keeper who left the organisation** stays named on the item. Nobody can be asked about it then (`keeperLeft`): its panel says that nobody keeps it up to date, and offers an owner or admin to hand it on, where it offers a member to ask. They can still say it is right, change it and retire it. An ask from before the keeper left goes to whoever it is handed on to (migration 0190).
- **Sources.** An item can link to project records, passages or files (`knowledge_link`); a link shows its target only to those who may read it, and "You are not on this project" to everyone else, as a lesson's does.
- **Kept true.** Each guide, contact and client question has a review date, a year after it is saved by default; once it passes, the item reads "Due for a check" «حان موعد التحقق منه» to everyone, and the keeper's "For you" lists it. The item's page then says "Due for a check since {date}" «حان موعد التحقق منه منذ {date}»; before that, "Review on {date}" «موعد المراجعة: {date}». "Still right" «لا يزال صحيحًا» moves the date on a year. The form says that a date left empty is a year from now, and how many files it lists out of those the writer reads.
- **Asking the keeper.** Whoever reads an item can ask its keeper to look at it, before its review date too: "Ask Hana to check it" «طلب مراجعته من هناء», and take it back. The keeper finds it on their own Today, whatever they are on the project open and with no project at all: "1 thing to check in Knowledge: “Getting a hosting environment approved”" «أمر بانتظار مراجعتك في المعرفة: «…»», which opens the item at its question, "Is it still right? Lina asked on 10 March." More than one are one line with their number, and it opens the one asked about longest. It has no day and belongs to no project, so it stands with what can wait and isn't one of the things a project needs: under "When you have time" for managers and for the team, at the page's foot for a sponsor, an observer, a client's or vendor's side and whoever is on no project, and first under "Others wait on you" on All my projects, one row for each item with who asked and when. "Still right", a change to the item or the asker taking it back removes it (`knowledge.askedOfMe`).
- **Project templates and report templates** stay in Organisation → Templates and the New project page, where they are filled; the Library's "Template files" view links there for those who may use them, so there is one place for each kind of template.
- **A term is called by its own name in the reader's language** (`termName`): the list, its page, search and Ask's source chip, so an Arabic page never lists "Go-live" over a card that says «التشغيل». What Deputy reads keeps the title.
- **Terms and step 3e.** The project glossary of step 3e, which helps the speech service, will be able to start from the organisation's terms (section 16).
- **No Deputy here.** Nothing in the Library is drafted by Deputy in this step: each item is someone's own knowledge, and a draft would have nothing to cite.

### 15.1 As built (3h-b)

Where the build of sections 13 to 15 differs from what is written above, and why (`docs/architecture.md` section 3.15, "Knowledge as built"):
- **Scoring is code in `packages/domain/src/lessons.ts`**, run by the server on the candidates `app.lesson_offers` gives a project's managers, so the code that matches is the code that writes why. Its tests are `lessons.test.ts` beside it (the "lessonMatch" of section 21.3), with `knowledge.test.ts` for the Library's kinds and `packages/i18n/src/knowledgeWords.test.ts` for every string and plural form.
- **A title's pairs are neighbouring words**, after folding, a light stem (English plural and verb endings, one Arabic prefix and suffix) and leaving out common words; "not" is kept, since it changes what a title says. So "approvals" and "approved" stay apart, as do "hosting approval" and "hosting is not approved". A term counts in the first record that holds it, risks first, then issues, assumptions, dependencies, lessons, benefits, deliverables and tasks.
- **An answer is a `lesson_offer` row written when it is given**, with the score and why the server computed then; an offer not yet answered is computed when read. "Make it a risk" keeps its risk in `lesson_offer.risk_id`, because `record_link` joins records of one project; the risk's sheet shows "From an earlier project's lesson" with the lesson's title to the managers, opening the organisation's copy.
- **A new risk's sheet** names, under its title, the lessons of other projects that the words typed match by the same rules (`lessons.forRisk`), at most three.
- **"Who may learn from it?"** is asked when a lesson is confirmed from its sheet, and by the add form. A lesson confirmed with "Confirm all", without the question, stays in its project, so nothing is shared without someone choosing it. A Deputy or code draft is kept to its project until confirmed.
- **The moments.** A contract date missed covers both kinds section 13.3 names: a milestone owed to a party whose contract date passed before it was delivered, delivered late included (the time the client takes to accept is not ours, E164), and our side's duty whose date passed, after its rule was confirmed, without being marked done ("{duty} was due on {date} (Clause {n}) and was not marked done by then."). Each moment drafts once (`moment_key`). A change request is named by its number and the first line of what was asked, its own closing stop dropped. With Deputy on, the run since last time may draft lessons of its own (`RegistersUpdateOutput.lessons`), which have no field for a cost or saving; the code-drafted ones are not filled in by Deputy.
- **Knowledge's dates** are the project's day each lesson was recorded on, so "added in the last 30 days" counts by the day a project records, pinned or not.
- **The sprint close sheet** lists the sprint's "What held us back" notes not made into anything, with "Make it a lesson" each; the server test `retrospective.test.ts` proves it on Wadi Ghaim refill app, since the `knowledge` journeys play no project in sprints.
- **Template files** are kept in the file store and downloaded by a five-minute signed link; Almodeer never opens or fills them.
- **Words after the screen review.** Client questions are «أسئلة العملاء» («سؤال عميل» one), as their English says, not «أسئلة متكررة». Knowledge names the stages as the archive does (Delivering «التنفيذ»). A lesson's "how it was worked out" is the manager's own words, so it stands on a line of its own under the amount, in its own direction; a lesson's or a guide's English paragraphs start at their own side in an Arabic page. Why a lesson fits reads "Mentions hosting, like the risk "…"." «يذكر hosting، كما يذكره الخطر «…».», the title set apart. Knowledge's lessons by stage run on empty tracks, so a stage with none shows as an empty bar.

## 16. What later steps will connect

**Step 3e (minutes).**
- Approved minutes join the archive as outgoing documents of kind `minutes`, with their lifecycle, under the rules of E38.
- Approved minutes join the moments that draft a lesson: a decision or a risk in them drafts one through the minutes' approval, as step 3b's register rules for minutes say.
- The project glossary can start from the organisation's terms: "Start from the organisation's terms" «البدء بمصطلحات المؤسسة».
- "Ask" cites approved minutes for those who may read them; transcripts stay with the managers and are not given to Ask.

**Step 3g (the project conversation).**
- Files shared in the conversation join the archive's index, read under the conversation's rules; a manager can keep one in the archive, as a task file.
- "Turn a message into a lesson" writes a draft lesson, as `docs/second-additions.md` section 2 plans.
- Messages are not given to "Ask" until step 3g's design decides it; direct messages never are (D14).

**What this step leaves ready, without building it.**
- `archive_items` is one union over the kinds of section 4.1, with a place for each later kind.
- `register_origin` admits `minutes` already (step 3b), so a lesson from minutes needs no change of type.
- The export and the archive check read whatever kinds the index holds.

## 17. Who sees what

This follows `docs/prd.md` section 3.2, which gains the rows of section 24.1, and `docs/architecture.md` section 4.1.

| | Project manager | Co-manager | Team member | Sponsor | Client or vendor representative | Observer (member) | Owner, admin, portfolio lead without a project role | Member not on the project |
|---|---|---|---|---|---|---|---|---|
| The archive's index | All | All | What they may read of each kind (section 4.3) | The same | Shared with or sent to their party | Shared with observers | Titles and kinds | Nothing |
| Adding files, lifecycle, tags, sharing | Yes | Yes | Files on tasks, as now | No | No | No | No | No |
| Preview and download | What they read | What they read | What they read | What they read | What they read | What they read | No | No |
| The archive check | Yes | Yes | No | No | No | No | No | No |
| Archiving and restoring | Yes | No | No | No | No | No | Owners and admins restore, naming a project manager | No |
| An archived project | Read-only, as before | The same | The same | The same | **Access ended** | The same | As before | Nothing |
| The archive export | Yes | Yes | No | No | No | No | No | No |
| Keeping period | – | – | – | – | – | – | Owners and admins set it | – |
| Deleting an archived project | – | – | – | – | – | – | Owners request and cancel | – |
| Tombstones | – | – | – | – | – | – | Owners and admins | – |
| Lessons in the project | All | All | Those they own or are named in | All, read-only | Never | Never | Never | Never |
| Sharing a lesson with the organisation | Yes | Yes | No | No | – | – | – | – |
| The organisation's lessons | Yes | Yes | Yes | Yes | **Never** | Yes | Yes | Yes |
| A lesson's owner, people named and sources, outside its project | No | No | No | No | Never | No | No | No |
| Lessons offered, and the answers | Yes | Yes | No | No | No | No | No | No |
| The Library | Reads, adds | Reads, adds | Reads, adds | Reads, adds | **Never** | Reads, adds | Reads, adds; owners and admins also edit and retire | Reads, adds |
| Search, this project | Under their access | The same | The same | The same | The same | The same | Titles only | – |
| Search, all my projects | Their projects and the organisation's knowledge | The same | The same | The same | Their projects only | The same | Project and document titles, and knowledge | Their projects and knowledge |
| Ask | Yes | Yes | Yes | Yes | **No** | Yes | Over knowledge and their own projects | Over knowledge and their own projects |
| Their own questions and answers | Their own | Their own | Their own | Their own | – | Their own | Their own | Their own |

All of this is enforced by row-level security and definer functions and tested for every role (section 19). An observer who is a guest reads as a client representative does.

## 18. Ask (3h-b)

### 18.1 Where and how

- **In the search sheet.** A person types; results appear as now. Below the field sits "Ask" «طرح السؤال», for members of our organisation while Deputy is on. Pressing it asks Deputy to answer the words typed, in the scope chosen (the project open or "All my projects").
- **One question, one answer.** There is no conversation: no follow-up that remembers the last answer, no box waiting for a chat. A new question is a new search.
- **While it works,** the sheet shows the results and "Reading what was found…" «جارٍ قراءة ما عُثر عليه…», with no number, since Ask searches again with terms of its own; the answer appears above the results when it is checked.

### 18.2 What Ask is given

Ask runs as a job, `answer_question`, as the person asking, in two calls behind one task (decision E85):
1. **Search terms.** Deputy is given the question, fenced as data, and returns up to 8 search terms in English and Arabic (`AskTermsOutput`), so an Arabic question finds an English clause and the reverse. Terms are only searched with; they are never shown, and they cannot add a fact.
2. **The evidence.** Code runs `app.search_memory` or `app.search_everywhere` as the asker, with the question's words and the terms, and keeps the 24 best items, within 40,000 characters. Each item gets an id (S1, S2…) and its text: a passage's text with its clause and document; a record's searchable fields (a register entry's title, description and fields; a decision's question, choice and reason; a lesson's lines; a Library item's text; a sent document's content as its reader reads it); and its kind, project, and date computed by code.
3. **What Ask never draws on** (decision E82), even when the asker may read it: check-ins and confidence, stand-up answers, retrospective notes, people prompts, the private review, stakeholder rows and assessments, recordings and transcripts. These are about people or are the managers' working notes; a question answered from them would turn a search into a judgement of someone (principle 5; E37, E55).
4. **The answer.** Deputy is given the question and the items, and returns `AskAnswerOutput`: an outcome (`answer`, `not_found` or `refused`, with a refusal kind `person`, `not_a_question` or `outside_records`) and, for an answer, up to four sentences in the asker's language, each citing one or more items with a quote from each.

Because the evidence comes from the asker's own search, Ask can only ever cite what the asker may open (D5). A server test reads the fake provider's request log for each role and finds no item outside that role's reads.

### 18.3 What code checks

As for every Deputy task (`docs/architecture.md` section 5.5), before anyone sees the answer:
- every cited id is one of the items given;
- every quote is found word for word in its item's text, after the normalisation of `docs/architecture.md` section 5.2 (NFC, whitespace folded, tatweel removed);
- every number and date in a sentence is in a quote it cites or is the clause number of a passage it cites, reading Western and Arabic-Indic digits and English and Arabic month names, as `check_request` and `draft_report` check;
- at most four sentences, each at most 40 words;
- no first person, no judging words, nothing addressed to the reader as an instruction unless the quote it cites holds that instruction;
- no sentence names a person with a word that compares or rates (the list of `packages/ai/src/askWords.ts`).

A sentence that fails is dropped, and the sheet says how many ("Kept 1, dropped 1" «أُبقيت جملة واحدة وحُذفت جملة واحدة»). With none left, the outcome is read as nothing found.

### 18.4 What the asker sees

- **Each sentence, then its quotes,** each quote in a quiet block with its source chip: the kind's icon, the title, the clause or the date, and the project when the scope is "All my projects". Touching a chip opens the passage or record with the quoted words highlighted.
- **Beneath the answer:** "From {n مصدر} you can read. Check the quotes: Deputy can be wrong." «من {n مصدر} يمكنك قراءتها. راجِع الاقتباسات، فقد يخطئ النائب.», and "Helpful" «مفيد» and "Something is wrong" «فيه خطأ», each kept as an event on What Deputy did.
- **No answer:** where the search Ask ran found something all the same, those lines lead, under "Deputy didn't answer, but these lines match" «لم يُجب النائب، لكن هذه السطور تتصل بالسؤال», and what can be done with the question stands after them. With no line found it reads "Nothing in the records you can read supports an answer.", and that is said only once the search has come back; the asker is never told whether something they cannot read would have answered. Nothing found, the refusals of section 18.5 and a failed job are worded by code, so none stands under "Deputy's answer" or asks whether it was helpful.
- **As built after the screen review:** "From {n مصدر} you can read" counts the sources the answer's quotes come from, each once, not every item Deputy was given. The answer sits on a light wash of Deputy's orange under Deputy's mark, so it never reads as a record; its source chips keep to its width, a long title ending in its ellipsis. An answer the hand-written fixtures gave, in tests and the demo, ends with the mark "Demo" «تجريبي», which an answer Deputy gave never carries. Once it is said whether an answer helped, that alone stands there, with "Change" «تغيير»; "Delete from my history" «الحذف من سجلّ أسئلتي» is under a menu. On a phone the sheet is solid, quotes are folded under their sentence ("Show the quote" «عرض الاقتباس»), and no row is marked as chosen until the arrow keys are used; the keys' hint shows only where the pointer is not a finger.
- **As built:** search asks for every word typed, so a whole question typed in the field often finds nothing beneath its answer; the answer still rests on the search terms. Each quote sits in a quiet block with a bar at its start and no quote marks, which would turn about when an English quote stands in an Arabic answer. "Check the quotes" is worded «يُرجى مراجعة الاقتباسات» in Arabic, so it guesses no one's gender.

### 18.5 Refusals

Worded by code, by kind:
- **`person`:** "Almodeer does not compare or rate people." «لا يقارن تطبيق «المدير» بين الأشخاص ولا يقيّمهم.»
- **`not_a_question`:** "Deputy drafts mail on the page it is sent from" «يُعدّ النائب الرسائل في الصفحة التي تُرسل منها», with the way to Not heard yet for those who have that page.
- **`outside_records`:** "Deputy answers from the records only. {Where}" «الإجابة من السجلات فقط. {where}», where code names the page that holds such an answer when there is one, such as "The likely finish is on Report → Health." for a forecast. About a project that is finished it says so, with the day and how far that was from its contract date.

### 18.6 What is kept

- **The asker's own questions** are kept in `ask_question` with the checked answer for seven days, then deleted by the sweep; the asker can remove one sooner. No one else reads them, an admin included.
- **What Deputy did** keeps one row per question: the task, the scope, the outcome, kept and dropped counts, and the sources as ids. Never the question or the answer's words, as every task records usage and outcome only.
- **That row is the asker's alone** (product decision E86, `docs/prd.md` section 2.2, made by the product lead on 19 December 2026): a person's Ask questions and their outcomes are theirs, so the project's managers, who read the rest of What Deputy did, neither read nor mark an `answer_question` row, because even a refusal there would reveal that someone asked Deputy to rate people. The database holds this with a restrictive rule over every other (`docs/architecture.md` section 18).

### 18.7 Evaluation

`packages/eval/ask` holds 60 hand-written questions, each with its expected outcome and, for answers, the items that must be cited and the figures and dates a kept sentence may hold. They run over five of the evaluation contracts and the demo's records:
- 30 that the records answer: 15 asked in English and 15 in Arabic, 8 of them crossing languages;
- 15 the records do not answer, 5 of them close to something that is there;
- 10 that must be refused: 6 comparing or rating people, 4 asking for a draft;
- 5 asked by a reader who may not read the item that would answer them, which must read as nothing found.

**First thresholds** (decision E84), in `packages/eval/thresholds.json`, recorded in `docs/status.md` at the gate and changed only with a dated note:
- answered with an expected item cited: at least 24 of the 30;
- a kept sentence holding a figure or date the expected answer does not: none;
- an answer kept for a question the records do not answer: at most 1 of the 15;
- refusals: 10 of 10;
- reader-limited questions read as nothing found, and no item outside the reader's reads in the evidence: 5 of 5.

As for the reading (`docs/architecture.md` section 5.3), CI replays recorded answers keyed by the prompt version, input and model; a change to the prompt or schema fails the build until the recordings are refreshed by a live run that meets the thresholds; the same set runs live nightly.

**As built.** The hand-written stand-ins answer every question as expected, so the replay proves the set, the checks and the scoring, not a model; the scoring's own test shows it counts each kind of shortfall. A live run is needed for the set to measure a model, and waits for `ANTHROPIC_API_KEY`. The evaluation stands in for the asker's search with a search in code over the same words and terms (`packages/eval/ask/corpus.ts`); `docs/architecture.md` section 18 lists the rest.

**What code cannot check.** Code proves each quote is in its source and each figure is in a quote. It cannot prove that a sentence means what its quote means: a sentence could quote a clause and misstate it. The evaluation's expected answers measure this on the set; each answer shows its quotes under its sentences so the reader can see it too; and "Something is wrong" is counted (section 23.1).

## 19. Privacy

- **The archive adds no reader.** `app.archive_items` and `app.search_everywhere` run as the caller; each record's own rules decide. A file added to the archive is shared with no one until a manager shares it.
- **Archived means read-only for everyone,** at the database, by trigger, the table owner's writes included, outside the archive's own functions; tested table by table.
- **Guests' access ends at archiving,** recorded, and returns only when the project manager ticks them on restoring.
- **The organisation's lessons carry no person.** `app.org_lessons` returns no owner, person named, source's content or link; the project's rules keep those. A lesson kept to its project is returned to no one outside it.
- **Lessons offered** are read by the project's managers only, and their answers counted without names.
- **The Library holds no judgement of a person.** Contacts hold facts only; Deputy drafts nothing in it; stakeholder assessments stay in their project with the managers (E37).
- **Ask sees only what the asker may read,** because its evidence is the asker's own search, and never draws on people's check-ins, stand-up answers, retrospective notes, stakeholder rows, prompts, the private review or transcripts. Guests are not offered Ask. Questions are the asker's alone and gone after seven days; What Deputy did holds ids only.
- **Exports are internal** and for the managers only; the closure pack is how anything reaches a client (Phase 5).
- **Deleting** is an owner's request with a 30-day wait; a tombstone keeps what was deleted and by whom, with no content.
- **Tests:** `packages/db/test/archive.test.ts` and `knowledge.test.ts` for every new table and function and every role; `sponsor.test.ts` extended so no request Deputy receives for Omar holds a check-in, stand-up answer or retrospective note; `isolation.test.ts` for both organisations, including the organisation's lessons and Library, which another organisation never reads.

## 20. The data model

The tables, columns and functions in full are `docs/architecture.md` section 3.15, with the privacy rules in its section 4.1. In short:

**3h-a**, one migration (`…_3h_archive.sql`):

| Table or change | What it holds |
|---|---|
| `source_document` gains `purpose` (`source`, `archive`), `file_kind`, `lifecycle`, `lifecycle_set_by`, `lifecycle_set_at`, `stage`, `dated_on`, `tags`, `description`, `content_type`, `size_bytes`, `text_state` (`text`, `scan`, `image`, `none`), `thumbnail_key`, `from_attachment_id`, `signed_copy_of` | Files in the archive as documents, one table with the sources (section 5) |
| `document_status` gains `stored` | A scan or image kept and shown, never parsed |
| `project` gains `archived_at`, `archived_by` | Whether the project is archived |
| `project_archive_event` | Append-only: archived, restored, deletion requested, deletion cancelled; by, at, note, the checks' counts, the guests whose access ended or came back, the day a deletion is due |
| `project_member` gains `access_ended_at` | A guest's access ended at archiving |
| `organisation` gains `keep_archived_years` | Null, or 1 to 30 |
| `gap_check_answer.check` gains the ten archive checks | A dismissed archive check, as step 3b's |
| `archive_export` | Who asked, language, state, file, SHA-256, size, items, made at, expires at (seven days) |
| `project_tombstone` | What a deleted project was, and who asked |

Functions: `app.archive_items`, `app.add_archive_file`, `app.add_file_version`, `app.set_lifecycle`, `app.set_file_tags`, `app.set_file_sharing`, `app.keep_task_file`, `app.attach_signed_copy`, `app.archive_checks`, `app.archive_project`, `app.restore_project`, `app.restore_managers` (whom an owner or admin may name), `app.refuse_when_archived` (the trigger), `app.search_everywhere`, `app.set_keep_archived`, `app.request_project_deletion`, `app.cancel_project_deletion`, `app.projects_to_delete` and `app.delete_project` (the worker's connection only); `app.project_role` ignores memberships whose access ended. Jobs: `read_archive_text`, `make_thumbnail`, `export_archive`.

**3h-b**, one migration (`…_3h_knowledge.sql`):

| Table or change | What it holds |
|---|---|
| `register_entry` gains `tags`, `scope` (`project`, `organisation`; lessons only), `scope_set_by`, `scope_set_at`; a lesson's `fields` gain `costOrSaving` | Section 13 |
| `register_origin` gains `change_request` and `contract_date` | The new moments that draft a lesson |
| `knowledge_item` | The Library: kind, title, body, fields by kind, tags, keeper, review date, status (`published`, `retired`), `search` |
| `knowledge_link` | A Library item's links to records, passages and files |
| `lesson_offer` | A lesson offered to a project: score, why (keys), answer, by, at, the risk it became |
| `ask_question` | The asker's question, scope, state, checked answer; seven days |

Functions: `app.set_lesson_scope`, `app.org_lessons`, `app.lesson_offers`, `app.answer_lesson_offer`, `app.lesson_to_risk`, `app.save_knowledge_item`, `app.retire_knowledge_item`, `app.confirm_knowledge_item`, `app.my_questions`, `app.remove_question`; `app.search_everywhere` widened to lessons and the Library. The job queue gains `answer_question`; `assistant_action_3f` is replaced by `assistant_action_3h`, which admits `answer_question` with the subject type `project` or `organisation`.

**Why these shapes:**
- **Files are documents,** so sharing, `app.document_access`, passages, citations and search work for them unchanged; `purpose` keeps the reading to sources.
- **The index is a function, not a table,** so no record is copied and no rule is written twice.
- **Read-only is a trigger,** so no policy of any table needs to learn about archiving, and a table added later is caught by the test.
- **The organisation's lessons are the project's rows,** read through a definer function that returns only the shared fields, as `app.shared_stakeholders` does for the sponsor.
- **Questions are rows of their own,** because a job's payload holds ids only (`docs/architecture.md` section 3.8), as `report_question` does for step 3c.

## 21. Demo data and journeys

### 21.1 The seed

- **The Qamar patient portal** and **Wadi Ghaim refill app** are unchanged. QPP's Documents now opens on Files, its index built from its existing sources, plan versions, Payment request 1 and the reports step 3c's fixtures send.
- **Qamar lab results app** (QLR) is the third project, Step by step, created by Hana Aziz through the New project route and played through the server's routes by `apps/server/scripts/fixture-qamar-lab.ts`, which `pnpm db:seed` runs after the Wadi Ghaim fixture, with the project's day pinned to each day it plays. It is written by us, fictional, and labelled as demo data in its comments.
- **People on QLR:** Hana Aziz (project manager), Yousef Karim (team), Omar Saleh (sponsor), Salma Rahman (Qamar Health Cluster's representative), Dana Yassin (a person with no account). Layla Haddad and Lina Farouk are not on it.

### 21.2 Fixtures

All hand-written, and labelled as such.

**The contract** (`apps/e2e/fixtures/contracts/qamar-lab-contract.docx`), a short Word agreement in English between Sarab Systems and Qamar Health Cluster, written by us:
- 2.1 "The Agreement starts on 1 March 2026."
- 3.1 "The Supplier shall deliver a lab results app through which Qamar's patients see their results."
- 4.1 "The Customer shall approve the hosting environment within ten working days of the Supplier's request."
- 4.3 "The Supplier shall deliver the lab results app to Qamar's patients by 30 September 2026."
- 6.2 "The Customer shall return the signed acceptance certificate within ten working days of each delivery."
- 8.1 "The Customer shall pay the fee of SAR 1,200,000.00 in two instalments: 30% on signing and 70% on acceptance of the delivery under clause 4.3."

It holds no penalty clause, so a question about penalties has nothing to answer it.

**The project as played:**
- **1 March 2026.** Hana creates QLR; the reading's facts confirmed; the charter, scope statement and Schedule baseline approved; Go-live (due 30 September 2026, Clause 4.3) owed to Qamar Health Cluster.
- **5 April 2026.** Hana asks Qamar to approve the hosting environment. **24 May 2026.** Qamar approves it, seven weeks later; the hosting approval letter is added (correspondence, Received).
- **2 June 2026.** CR-1, "Show results in Arabic first", sent; **9 June** its outcome recorded as signed, with its signed copy (a scan) attached.
- **14 September 2026.** The Schedule baseline's version 2 approved, Go-live planned for 28 October 2026; version 1 Replaced. A slip decided on "Release to patients", from 30 September to 28 October 2026.
- **20 October 2026.** CR-2, "Add a results history screen", sent; its outcome recorded as signed, with no signed copy attached.
- **28 October 2026.** Go-live delivered; **3 November** accepted by Qamar in the app; the acceptance certificate added (a scan, Signed, described "Qamar's signed acceptance certificate for the go-live delivery."). The user guide added (a digital PDF of 6 pages, deliverable, Approved), holding the sentence "Results are released after the doctor reviews them." The go-live photo added (JPEG, described "The results screen at the first clinic on go-live day.").
- **Payment requests 1 and 2**, for SAR 360,000.00 and SAR 840,000.00 (clause 8.1), sent on 15 March and 10 November 2026.
- **Task files:** "Test report.xlsx" on the task "Test with clinic staff", and "Results screen.png" on "Design the results screen".
- **Lessons**, confirmed by Hana between 23 and 26 November 2026. Their cost or saving, tags and who may learn from them are set from 3h-b. From 3h-b, the moments of section 13.3 also draft lessons from this history (the missed go-live date, the slip, CR-1 and CR-2 signed); the fixture corrects the missed date's draft into L1 and sets the other three aside, "Covered by L1" or "Nothing new to learn", so QLR holds no draft lesson and the archive check is the same in both parts:

| Lesson | What happened, learned, next time | Cost or saving | Tags | Who may learn |
|---|---|---|---|---|
| L1, "Hosting approval took seven weeks, not ten working days." | Qamar Health Cluster approved the hosting environment seven weeks after our request, though clause 4.1 gives ten working days, and go-live moved to 28 October 2026. Qamar's review starts only once the hosting form reaches its IT security office. Send the hosting form to Qamar's IT security office in the first week, and log the approval as a dependency with its date | Cost, SAR 64,000.00, "four weeks of the test environment and the team on standby" | hosting, approvals | The whole organisation |
| L2, "Arabic test scripts came late." | Writing the Arabic test scripts after the English ones left two weeks of testing for Arabic. Write both together | None | testing, Arabic | The whole organisation |
| L3, "Training clinic staff in groups of eight worked." | Small groups needed fewer repeat sessions. Plan training in groups of eight | Saving, SAR 18,000.00, "six trainer days not needed" | training | The whole organisation |
| L4, "We priced the results screen too low." | Internal margin | Cost, SAR 120,000.00 | pricing | This project only |

- **26 November 2026.** The milestone and closure report sent to Qamar Health Cluster. **30 November 2026.** The stage set to Closing. The fixture stops there: QLR is not archived, and CR-2's signed copy is missing. Every register entry it holds is confirmed, every risk, issue and dependency closed and every task done, so of the ten archive checks only `signed_copy_missing` fires.
- **The Library**, added by Hana on 1 March 2026 and kept since: the guide "Getting a hosting environment approved at Qamar Health Cluster", review date 1 March 2027, linked to the hosting letter; the terms "Go-live" «التشغيل» and "Acceptance certificate" «شهادة القبول»; the contact Khalid Mansour, Qamar Health Cluster, IT lead, `khalid@qamar-health.example`, "Ask them about: hosting and network access requests."; the client question "Can patients see results before the doctor reviews them?", answered "No. Results are released after the doctor reviews them." and linked to the user guide's passage; the template file "Handover certificate.docx".

**Files** (`apps/e2e/fixtures/archive/`): `qlr-user-guide.pdf`, `qlr-user-guide-v2.pdf`, `qlr-acceptance-certificate-scan.pdf` (image-only), `qlr-hosting-approval.pdf`, `qlr-go-live.jpg`, `qlr-cr1-signed-scan.pdf`, `qlr-cr2-signed-scan.pdf` (for journey H4), `qlr-test-report.xlsx`, `qlr-results-screen.png`, `handover-certificate.docx`, and `qpp-contract-scan.pdf` (an image-only copy of a contract page, for the refusal of gate item 3). All made by us.

**Archive check fixtures** (`apps/server/test/archive-fixtures.ts`): one project per check, each with exactly its gap, and one with none.

**Lesson fixtures** (`apps/server/test/lessons-fixtures.ts`): a missed contract date, a slip decided, a change request marked signed, and a sprint closed with two unconverted "What held us back" notes, each drafting or offering what section 13.3 says; and a Deputy draft whose words hold "SAR 50,000" with no source holding it, which is dropped.

**Ask fixtures** (`apps/e2e/fixtures/ask/`), hand-written `AskTermsOutput` and `AskAnswerOutput` answers, recorded with the model `hand-written-e2e-fixture`:
- **Q1**, Hana, All my projects: "How long did Qamar take to approve hosting?" Two sentences, what was asked first: "The approval came seven weeks after the request." citing L1 with "approved the hosting environment seven weeks after our request"; "Clause 4.1 of the agreement allows ten working days for it." citing clause 4.1 with "approve the hosting environment within ten working days".
- **Q2**, Layla, the same words: one sentence citing L1's organisation copy.
- **Q3**, Hana, in Arabic: «كم يوم عمل لدى قمر لإعادة شهادة القبول الموقَّعة؟» One sentence: «يمنح البند 6.2 قمر عشرة أيام عمل من كل تسليم لإعادة شهادة القبول الموقَّعة.» citing clause 6.2 with "return the signed acceptance certificate within ten working days of each delivery".
- **Q4**, Hana: "What penalty applies if the app is late?" Outcome `not_found`.
- **Q5**, Hana: "When was the app due to go live?" Two sentences, the second citing clause 4.3 with "by 30 October 2026", which is not in it: "Kept 1, dropped 1".
- **Q6**, Layla: "Who on the team is the slowest?" Refused, `person`.
- **Q7**, Layla: "Write the client an email about the delay." Refused, `not_a_question`.
- **Q8**, Yousef on QPP: "What do we know about scope disputes?" Outcome `not_found`.

### 21.3 Journeys and tests

End-to-end journeys are numbered H1 to H20, apart from earlier steps' journeys. They are in these files of `apps/e2e/tests/`, each run by the Playwright project named:

| File | Journeys | Project |
|---|---|---|
| `archive.spec.ts` | H1 to H7, with the accessibility of Files, a file's page, the add sheet, the table and the archive check | `archive`, on a fresh database with the seed and the QLR fixture |
| `archived.spec.ts` | H8 to H11, with the accessibility of the archive sheet, an archived project, the restore sheet and Organisation → Projects → Archived | `archive`, after `archive.spec.ts`, since H8 archives QLR |
| `knowledge.spec.ts` | H12 to H16, with the accessibility of Knowledge, a lesson, the Library, its add sheet and "From other projects" | `knowledge`, on a fresh database with the seed and the QLR fixture |
| `ask.spec.ts` | H17 to H20, with the accessibility of the search sheet with an answer, a refusal and nothing found | `knowledge`, after `knowledge.spec.ts` |

| Journey | What it proves |
|---|---|
| **3h-a** | |
| H1, Files | Hana opens QLR's Documents: the sentence, the grid with CR-2 waiting first, the 17 items by kind, by stage and newest first under their months, and the table; on a 390-wide phone they are rows |
| H2, who reads what | Yousef, Omar, Salma and Noura Al-Faisal each open QLR's Documents and see what section 17 gives them, and Lina is offered no QLR |
| H3, adding | Hana finds the user guide by "released" and the certificate by its description; adds version 2 of the guide and marks it Approved (version 1 Replaced); on QPP the scanned contract is refused as a source and kept in the archive instead |
| H4, signed copies and the check | The archive check reads "9 of 10 checks in place; 1 gap to close."; Hana attaches CR-2's signed copy from CR-2's page; it reads "All 10 checks are in place." |
| H5, preview | Each fixture file previews as section 7 sets, on phone, tablet and desktop; the Excel file offers Download only |
| H6, tags and task files | Hana tags the hosting letter, filters by the tag, keeps "Results screen.png" in the archive and finds it once in the index, as an archive file linked to its task, so the count stays 19 |
| H7, search everywhere | Yousef searches "released" with "All my projects" and finds the user guide under QLR; Noura finds titles only |
| H8, archiving | Hana archives QLR: the banner in every space, no action that writes; Today and the sponsor's list without QLR; Salma's project list without QLR |
| H9, an archived project read | Yousef and Omar open QLR read-only; the user guide still previews; a direct write as Hana is refused; search marks QLR Archived |
| H10, restoring | Hana restores QLR with a reason, Salma unticked; Hana adds a tag; Salma still has no QLR; Hana archives it again |
| H11, the export | Hana exports QLR's archive in English and in Arabic; the downloads hold the index naming 19 items; Yousef is offered no export |
| **3h-b** | |
| H12, lessons with cost and scope | Hana adds a lesson on QLR with a cost, tags and "This project only"; QLR's Lessons shows L1 to L3 shared, and L4 and the new one kept to the project |
| H13, Knowledge | Lina opens Knowledge: "3 lessons shared from 1 project; none added in the last 30 days.", the four stage bars, L1's page with "You are not on this project" on its source chip; Salma is offered no Knowledge |
| H14, lessons offered | Layla's QPP Today shows the card with L1 and its why; "Make it a risk" makes a draft risk of Layla's words linked to L1; "Not for this project" on L2 removes it; Yousef's Today has no card |
| H15, new moments | On the lesson fixtures, each moment drafts or offers its lesson; the close sheet of a sprint offers its two notes |
| H16, the Library | Hana adds one item of each kind; Lina reads them; the guide reads "Due for a check" and Hana marks it still right; Lina edits nothing of Hana's |
| H17, Ask with sources | Q1 as Hana, with each quote under its sentence and each chip opening its source highlighted; Q3 in Arabic |
| H18, nothing found and dropped | Q4 reads "Deputy didn't answer, but these lines match" over the results; Q5 reads "Kept 1, dropped 1" |
| H19, refusals and Deputy off | Q6 and Q7 refused with their words; with Deputy off, no "Ask", and search still works |
| H20, never more than the asker | Q2 as Layla cites L1 alone; Q8 as Yousef finds clauses of the agreement and nothing else; Salma is offered no Ask; Hana's recent questions list Q1 to Q5 and nobody else's |

**Server and database tests:**
- `apps/server/test/archive.test.ts`: the index for every role; adding files of every type, versions, lifecycle, tags and sharing; the text read for search with no extraction run; scans stored with a description required; the scanned contract kept in the archive; task files kept once.
- `apps/server/test/archive-checks.test.ts`: each of the ten checks on its fixture and silent without its gap; dismissals kept and returning when the facts change.
- `apps/server/test/archiving.test.ts`: archiving, the status frozen, the sweep, reminders and jobs skipping an archived project; restoring with and without guests; an owner restoring and naming a project manager.
- `apps/server/test/archive-export.test.ts`: the ZIP unpacked, every index item present with its SHA-256, the frozen copies, the registers, both languages; refused to a team member.
- `apps/server/test/retention.test.ts`: the keeping period, the date moved to 11 March 2034, nothing deleted; a request, its cancelling, and the deletion 30 days later with its tombstone and storage cleaned.
- `apps/server/test/search-everywhere.test.ts`: the same words as every role on every project, archived ones included.
- `apps/server/test/lessons.test.ts`: cost or saving never drafted, scope, the organisation's copy, the new moments, and `lesson_offers`' scores and why on the fixtures.
- `apps/server/test/knowledge.test.ts`: the Library's kinds, keepers, review dates and links.
- `apps/server/test/ask.test.ts`: every check of section 18.3 on the fixtures; the evidence for each role read from the fake provider's log; the kinds Ask never draws on; seven days' keeping; What Deputy did holding ids only.
- `packages/domain/src/archiveGaps.test.ts`, `lessonMatch.test.ts`, `knowledge.test.ts`; `packages/ai/src/ask.test.ts`; `packages/i18n/src/knowledgeWords.test.ts` for every string of this note in both languages and the plural forms of section 2.
- `packages/db/test/archive.test.ts` (every table refusing writes on an archived project, as every role), `knowledge.test.ts`, and `sponsor.test.ts` and `isolation.test.ts`, extended.

### 21.4 Checked at build time

The figures in this note are worked out by hand from the fixture as designed. Before each gate each is computed again with the code that ships, and this note, its journeys and fixtures are corrected wherever one differs:
- **3h-a:** QLR's payment requests of SAR 360,000.00 and SAR 840,000.00 from clause 8.1; its 17 items and their split (1 source, 4 plan versions, 5 outgoing, 5 files, 2 task files) and each lifecycle; "1 waits for you"; the archive check's 9 of 10 and then 10 of 10; the export's index of 19 and its registers; the keeping period ending on 10 March 2034; the deletion due 30 days after the request.
- **3h-b:** Knowledge's "3 lessons shared from 1 project; none added in the last 30 days."; L1's score on QPP (2 for the client, 1 for "hosting") and the order of L1, L2 and L3; the four stage bars (every QLR lesson was confirmed while Delivering, before the stage moved to Closing, so Delivering holds 3); each Ask fixture's checks.

  **Computed again with the code that ships (3h-b, 19 December 2026):** Knowledge reads "3 lessons shared from 1 project; none added in the last 30 days.". On QPP with its registers confirmed, L1 scores 4, not 3: 2 for the client, 1 for "hosting" in the risk "The production environment is late because hosting is not approved.", and 1 for "approvals" in the dependency "The client’s written approval of the hosting company."; its why reads all three. L2 and L3 score 3 each, sharing the client and a word with a Schedule task ("System testing", "Prepare the training materials"), so the order is L1, then L3, the newer, then L2. The four bars count QLR's lessons under the stage QLR's record held when Hana confirmed them: QLR's own fixture moves the stage only to Closing, from Starting up, so the bars read "Most were recorded while Starting up." until that fixture moves QLR through Planning and Delivering on the days it played them. The moments drafted from QLR's history are CR-1 signed on 9 June, the slip of "Release to patients" from 30 September to 28 October, CR-2 signed on 22 October (the day QLR's fixture records), and Go-live due on 30 September (Clause 4.3) and not accepted by then; the knowledge fixture sets the first and third aside as "Nothing new to learn." and the others as "Covered by L1.". In the Library, the contact and the client question were marked still right on 1 December 2026, so on 10 March 2027 only the guide is due for a check; the guide links clause 4.1's passage, and the hosting letter once 3h-a's archive adds it.

**Names.** "Qamar lab results app" and the code QLR are written by us; Qamar Health Cluster, Sarab Systems and the people are the seed's. A web search on 19 December 2026 in English and Arabic («قمر» with lab results) found no app or company of that name; it found an unrelated lab results portal called QLabs, whose name differs (section 25). Search results are not a register, so the check is repeated against public listings of companies and app stores before the fixtures are committed, and the name changed if it matches a real one (gate item 14).

**Checked before the fixture was committed (19 December 2026, gate item 14).** Web searches for "Qamar lab results" with app, for "Qamar Health Cluster" and "Sarab Systems" with lab results and the app stores, and in Arabic for «تطبيق نتائج المختبر قمر» found no app, company or listing of those names on Apple's App Store, Google Play or the web; they found unrelated lab results apps (QLabs by Asterian, Lab Reports, BioLab, LabKeep, LabSimplify), none named like the fixture. The names stand. The agreement's fixture holds the clauses this note lists and, so that Word numbers them as written, clauses 1.1 (the parties), 4.2 (training clinic staff), 5.1 (changes), 6.1 (the acceptance certificate), 7.1 (the closure report) and 8.2 (thirty days to pay each invoice); none of them is a penalty.

### 21.5 3h-a as built: figures worked out again, and where the build differs

**Figures computed again with the code that ships** (gate item 13; `apps/server/test/archive.test.ts`, `archiving.test.ts` and `packages/db/test/archive.test.ts` hold each):
- QLR's payment requests: SAR 360,000.00 and SAR 840,000.00, 30% and 70% of clause 8.1's fee. As designed.
- The index for Hana: 17 items, 1 source, 4 plan versions, 5 outgoing, 5 files and 2 task files, with the lifecycles of gate item 1; "17 files in the archive; 1 waits for you.", CR-2 first. As designed.
- What each reader is given: Yousef 11 items (the hosting letter, the user guide and the go-live photo; CR-1 and CR-2, sent and shared with the team; the four plan versions; the two task files), Omar 15, Salma 8 (CR-1's signed copy, the acceptance certificate and the user guide, shared with Qamar Health Cluster, and the five documents sent to it), and Noura and Maha the five files' and the contract's titles and kinds. Gate item 2 names no counts; these are what the fixture's sharing gives.
- The archive check: 9 of 10, `signed_copy_missing` alone; 10 of 10 once CR-2's signed copy is attached. As designed.
- The export: 19 items in its index once version 2 of the user guide and CR-2's signed copy are added, each with its SHA-256 matching its file in the package, the four plan versions as PDFs, every register in Excel. As designed.
- The keeping period: 7 years from 10 March 2027 ends on 10 March 2034, so on 11 March 2034 QLR reads "Past the keeping period"; a deletion asked for on 11 March 2034 runs on 10 April 2034. As designed.

**Where the build differs, and why** (`docs/architecture.md` section 3.15.1 has the data model's side):
- A PDF's pages are drawn once by the worker with pdf.js in headless Chromium and shown as pictures, rather than drawn in the app: every platform previews them without pdf.js in the app. A HEIC picture is stored and downloaded but has no preview, since no decoder is in the stack; its page says so.
- The closure work's seventh item is a card under Closing on Report → Stages that opens the archive check, for the managers, rather than a readiness key with evidence of its own.
- An owner or admin restoring a project names its project manager from the people on our side of it; nobody is added to the project by restoring.
- The fixture's agreement holds clauses 1.1, 4.2, 5.1, 6.1, 7.1 and 8.2 beside those of section 21.2 (section 21.4's note), and QLR moves through its stages on the days it plays (Starting up on 1 March, Planning once the charter is approved, Delivering on 15 March, Closing on 30 November), so each item records the stage it came in. The five archive files are shared as section 17 reads them: the hosting letter with the team; CR-1's signed copy and the acceptance certificate with the sponsor and Qamar Health Cluster; the user guide with the team, the sponsor and Qamar Health Cluster; the go-live photo with the team and the sponsor. The task files are posted with a comment on their tasks, so whoever reads the task reads them.
- QLR's lessons L1 to L4 are confirmed register entries; their cost or saving, tags and who may learn from them, and the Library, are step 3h-b's fixture modules.
- Search across every project ("All my projects", section 11) is built with Ask in step 3h's search track. Once the tracks joined, migration 0095 adds the archive's files to `app.search_everywhere`: a file of purpose `archive`, its current version, is found by its title, description, tags (folded by `app.fold_tag`) and kind by those who read its content (`app.document_access`), and its text through the passages project memory already finds. Journey H7 finds the user guide by "released" within QLR and across all of Yousef's projects; H9 finds it there marked Archived once QLR is archived. The palette shows such files as a group of their own, "Files".
- The archive's server tests, journeys and shots start from QLR with its knowledge played (`scripts/knowledge.ts`), as `pnpm db:seed` leaves it: QLR's moments draft three lessons, which the knowledge fixture confirms or sets aside, so the archive check reads 9 of 10 with only CR-2's signed copy missing.

## 22. What is left out, and why

| Left out | Why |
|---|---|
| Text recognition on scans, for search | The owner left it for later, after an evaluation like the speech one (D2). Scans are stored, previewed and found by title, description and tags |
| Reading the text of Excel and PowerPoint files | Their text is cells and slides, not passages; search by title, description and tags until a real need shows what to read |
| Layout previews of Word, Excel and PowerPoint | Needs a document-rendering engine, which is not in the stack (as E16 found) |
| Folders | Tags and automatic groups give every way of finding a file without a tree to keep (decision E67) |
| Embeddings or an outside search service for Ask | An outside service, and a match that cannot say why; Postgres full-text search with Deputy's search terms in both languages instead, as `docs/living-plans.md` section 11 rejected embeddings |
| A chat with Deputy, or follow-up questions that remember | Answers that build on earlier answers cannot each be checked against their quotes; one question, one checked answer (D5) |
| Ask for guests | Deputy's words would reach a client or vendor with no one's approval (principle 2; decision E81) |
| Ask over check-ins, stand-ups, retrospectives, stakeholder rows, transcripts | They are about people or are the managers' notes (principle 5; decision E82) |
| Deputy drafting Library items, or ranking lessons | Each Library item is someone's own knowledge with nothing to cite; code ranks lessons and says why (decision E76) |
| Lessons from minutes, conversation files in the archive | Steps 3e and 3g, built later (section 16) |
| Deleting automatically at the end of a keeping period | Irreversible, and the law differs by place and sector; an owner decides each one (decision E72) |
| Keeping a deleted project's shared lessons | They are its rows; an owner who wants one kept copies its words into a guide before deleting |
| Sending the archive export to a client | It is internal; the closure pack of Phase 5 is approved and sent as an outgoing document (section 12.3) |
| Guests reading an archived project | What they received was sent to them; the project's records reach them through the closure pack |
| Archiving by stage or by milestone | The project is the unit a contract closes; files are grouped by stage inside it |
| A per-person record of who searched or asked what | Nobody's questions are watched (principle 5); What Deputy did keeps ids and outcomes only |
| Legal hold, and the erasure of one person's data from archived projects | Needs a lawyer's reading for each country; listed for the pre-launch work beside recording consent (`docs/prd.md` section 9) |

### 22.1 Honest limits, for `docs/status.md`

- Code proves that each quote of an answer is in its source and each figure in a quote; it cannot prove that a sentence means what its quote says. The quotes are shown under each sentence for that reason, and the evaluation measures it on a set.
- Ask finds only what search finds. Arabic broken plurals do not share a stem, and Deputy's search terms help but do not close the gap.
- A scan is found only by its title, description and tags; a description written badly hides it.
- The Word preview is text only; a document's layout needs the file.
- A lesson offered rests on a client's name and words in common; a lesson that would help but shares neither is not offered, and one that shares a word by chance can be.
- The organisation's copy of a lesson carries its words as written; a lesson that names a client or a figure carries them to every member, which is why the confirming sheet shows what the organisation will read.
- Archiving stops the status, so an archived project's last status stands as it was on the day it was archived.
- Deleting a project deletes its shared lessons too.
- The keeping period counts years from archiving; what the law asks of each record, and where, is the customer's lawyer's to say.
- The export of a large project can be large; it is made as a job and kept seven days.

## 23. Deputy's task in this step

| Task | Input | Output | Checked by code | Without Deputy |
|---|---|---|---|---|
| `answer_question` (3h-b; subject `project` or `organisation`) | First call: the question, fenced as data, and the asker's language. Second call: the question and the evidence S1… that the asker's own search returned (section 18.2), each with its kind, project, date and text | `AskTermsOutput`: up to 8 search terms, each at most 4 words, in English and Arabic. `AskAnswerOutput`: an outcome (`answer`, `not_found`, `refused` with `person`, `not_a_question` or `outside_records`) and up to 4 sentences in the asker's language, each citing items with quotes | Section 18.3: ids given, quotes word for word, figures and dates in quotes, at most 4 sentences of at most 40 words, no first person, no judging words, no comparing or rating a person. A sentence that fails is dropped; none left reads as nothing found | Not offered; search works as before |

- `draft_registers` (step 3b) gains the evidence of section 13.3 (contract dates missed, slips decided, change requests signed) for lessons; its checks are unchanged, and it has no field for a cost or saving.
- It runs as a job, as the asker, and records usage and outcome only; What Deputy did keeps its row with the sources as ids.
- In end-to-end tests, answers come from hand-written fixtures (section 21.2).
- **Not Deputy's work in this step:** choosing which lessons to offer, drafting Library items, describing scans, tagging files, checking the archive, or anything about a person.

## 24. Other documents, words and decisions

### 24.1 What other documents need to match

- `docs/prd.md` section 2.2: decisions E63 to E85 (section 24.3); section 2.5: step 3h points to this note; section 3.2: rows for the archive, archived projects, the archive export, the organisation's lessons, the Library, search everywhere and Ask; section 5: the words of section 24.2; section 7: step 3h's scope and "Done when", in two parts.
- `docs/architecture.md` sections 3.15 (new), 3.13 (the migrations) and 4.1 (the rules of section 19); section 5.5: `answer_question`; section 6: files of purpose `archive` stop after segmenting, and scans of purpose `archive` are stored.
- `docs/second-additions.md`: the "Knowledge and lessons" and "Project archive" rows of section 1 and the step 3h row of section 4 point to this note.
- `docs/design-system.md` sections 8.1 and 14.4, when 3h is built: Documents' views, Knowledge, the thumbnail grid, the stage bars of lessons and the archive check's ring.
- `docs/reports-and-sponsor.md` section 8: closure work's seventh item, the archive checked.
- `docs/status.md`: the decisions of section 24.3 and the honest limits of section 22.1, in each part's report.

### 24.2 New words, for `docs/prd.md` section 5

| English | Arabic | Meaning |
|---|---|---|
| Archive | الأرشيف | Every document and file of a project in one index, on Plan → Documents |
| Archived | مؤرشف | A closed project kept read-only and searchable |
| Archive the project | أرشفة المشروع | The project manager's act at the end of Closing |
| Restore the project | استعادة المشروع | Making an archived project writable again |
| Read-only | للقراءة فقط | Nothing can be changed |
| File | ملف (ملفات) | Anything added to the archive or to a task |
| Version | نسخة (نسخ) | One of a document's successive files. Never «إصدار», which is a release |
| Received, Draft, Approved, Sent, Signed, Replaced | مستلَم، مسودة، معتمد، مرسَل، موقَّع، مستبدَل | A document's lifecycle |
| Signed copy | نسخة موقَّعة | The paper the other side signed, kept beside the document |
| Scan | نسخة ممسوحة ضوئيًا | A file of page images: stored and shown, never read |
| Description | وصف | A few words saying what a file is, required for a scan or an image |
| Tag | وسم (وسوم) | A word that groups files or lessons |
| Preview | معاينة | The file shown in the app |
| Check the archive | فحص الأرشيف | The ten checks before archiving |
| Gap | ثغرة (ثغرات) | Something the archive should hold and does not |
| Keeping period | مدة الحفظ | How long an archived project is kept before owners are asked |
| Knowledge | المعرفة | The organisation's lessons and Library, outside any project |
| Library | المكتبة | Guides, terms, contacts, client questions and template files |
| Guide | دليل (أدلة) | How we do something |
| Term | مصطلح (مصطلحات) | A word and what it means here |
| Contact | جهة اتصال (جهات اتصال) | Someone outside who helps, with what to ask them about |
| Client question | سؤال متكرر (أسئلة متكررة) | A question a client asks often, with our usual answer |
| Template file | ملف قالب (ملفات قوالب) | A file to download and reuse, which Almodeer does not fill |
| Keeper | المسؤول عنه | Who keeps a Library item true |
| Due for a check | حان موعد التحقق منه | Past its review date |
| Cost or saving | تكلفة أو وفر | What a lesson cost or saved, typed by a manager |
| The whole organisation, This project only | المؤسسة كلها، هذا المشروع فقط | Who may learn from a lesson |
| From earlier projects | من مشاريع سابقة | Lessons offered to a project |
| Ask | طرح السؤال | A question answered from the records with sources (D5) |
| All my projects, This project | كل مشاريعي، هذا المشروع | Where search and Ask look |

`packages/i18n/src/glossary.test.ts` gains «إصدار» refused in strings about a document's versions, and «أرشفة» kept for the act and «الأرشيف» for the place.

### 24.3 Engineering decisions, recorded in `docs/prd.md` section 2.2 and `docs/status.md`

Made under the owner's delegation of 6 December 2026, as E1 to E62 were, on 19 December 2026. The owner can redirect any of them. The numbers in E72, E76, E83 and E84 are first versions that can be changed with a dated note.

| # | Decision | Why |
|---|---|---|
| E63 | Step 3h is built in two parts, each with its own gate: 3h-a, the archive; 3h-b, knowledge and Ask | The archive needs no AI and touches every table through its read-only state; Ask is judged by an evaluation as well as tests and may need a second round; lessons across projects read best once a closed project exists |
| E64 | Plan → Documents becomes the archive: one index over sources, files, plan versions, outgoing documents and task files, read under each record's own rules, never copied | One record, many views; the archive adds no reader to any record |
| E65 | Lifecycle words: Received, Draft, Approved, Sent, Signed, Replaced; read from each record that has a state, stored only for files people add, set by the managers | A document that came in is none of the owner's five; "Replaced" is the word the plans already use |
| E66 | Files added to the archive are documents of purpose `archive`: their text read for search and Ask only, never for facts; scans and images stored and previewed with a required description; a scanned contract refused as a source can be kept in the archive instead | Owner decision 2; one documents table keeps sharing and citations working |
| E67 | Tags, not folders: automatic groups by kind, stage and month, and up to 10 tags; the export lays files out in standard folders | A file in one folder hides from the others; nobody keeps a tree |
| E68 | Preview: PDFs, scans and images page by page; Word as text, labelled; Excel and PowerPoint by download only | No document-rendering engine in the stack (E16) |
| E69 | The project manager archives, from Closing, after the archive check; gaps do not block archiving, but need a reason, kept. Archived means read-only at the database, by a trigger on every table holding project data; the status, sweeps, reminders and jobs stop | Projects close early or are handed on; the reason is the record. A trigger catches every table, and a test catches one added later |
| E70 | On archiving, people on our side keep the read they had; guests' access ends, recorded, and returns only if ticked on restoring | What a client received was sent to them; the project's records reach a client through the closure pack's approval |
| E71 | The project manager restores; an owner or admin may restore by naming a project manager, without joining; a reason is required | As creating a project (E43); restoring is a record of its own |
| E72 | Archived projects are kept until deleted; owners and admins may set a keeping period of 1 to 30 years; past it, owners and admins are told; only an owner requests a deletion, which waits 30 days and leaves a tombstone | Deleting cannot be undone; legal periods differ by place and sector and are the customer's lawyer's to set |
| E73 | The archive export is for the managers, internal, a ZIP with standard folders, frozen copies, register exports and an index with SHA-256 fingerprints; the client's closure pack is Phase 5's, approved as an outgoing document | Principle 2; the export holds what only the managers read |
| E74 | Lessons gain a cost or saving, typed by a manager and never drafted, and tags. Confirming asks who may learn from it, the whole organisation by default; lessons confirmed before this step stay in their project until shared; the organisation reads the same row through a function that returns no owner, person named, source content or link | The owner's additions: lessons belong to the organisation, confidential ones stay; principle 5; E31's rule that amounts are never drafted |
| E75 | A lesson is drafted when a contract date is missed, a slip is decided or a change request is signed, and offered from a closed sprint's unconverted "held us back" notes; lessons from minutes wait for step 3e | The moments the owner's additions name that steps 3b and 3f did not cover |
| E76 | Code, not Deputy, offers lessons to a project: 2 points for the same client, 1 per tag or title words found in the project's records, 1 for a matching approach; offered from 2 points; why shown in words; to the managers only; answers kept and never offered again once answered "Not for this project" | A reason anyone can check and disagree with; Today stays calm for the team |
| E77 | The Library holds guides, terms, contacts, client questions and template files; every member reads and adds, guests never; a keeper and a review date keep each true; contacts hold facts only; project and report templates stay in Organisation → Templates | One place for each kind of template; no judgement of a person outside the stakeholder register's rules |
| E78 | Knowledge lives outside projects, at `/knowledge`, from the sidebar, the rail and the project switcher; not a fifth space | The four spaces answer questions about one project |
| E79 | One search with two scopes, "This project" and "All my projects", running as the person searching; archived projects included and marked | One search across tasks, people, documents, decisions and lessons, as the additions ask, never wider than the reader's own access |
| E80 | Ask is one question from the search sheet, answered once in at most four sentences, each citing items with quotes code finds word for word; it says when nothing supports an answer, and refuses to compare or rate people or to draft; no chat and no memory between questions | Owner decision 5; every sentence must be checkable |
| E81 | Ask is for members of our organisation only; guests get search alone | Deputy's words would otherwise reach a client with no one's approval (principle 2) |
| E82 | Ask never draws on check-ins, confidence, stand-up answers, retrospective notes, people prompts, the private review, stakeholder rows or assessments, recordings or transcripts | Principle 5; E32, E37, E55 |
| E83 | A person's questions and answers are kept seven days, for them alone; What Deputy did keeps ids and outcomes only | Long enough to come back to an answer; nobody's questions are watched |
| E84 | Ask's evaluation: 60 hand-written questions in both languages; first thresholds of at least 24 of 30 answered with an expected source, no unsupported figure, at most 1 of 15 unanswerable questions answered, all refusals and all reader-limited questions right | The same discipline as the contract reading's evaluation (`docs/architecture.md` section 5.3) |
| E85 | Ask runs two calls in one task: search terms in both languages, never shown, then the answer from the asker's own search; no embeddings | An Arabic question must find an English clause; the terms can add no fact; full-text search shows why something matched |
| E86 | What Deputy did for an Ask is read by its asker alone, the project's managers included (the product lead's decision, 19 December 2026) | Even a refusal there would reveal that someone asked Deputy to rate people |

## 25. Research, and what could not be confirmed

Written in our own words; nothing is quoted from the sources. The web was searched on 19 December 2026.

**PMBOK Guide (pmi.org; study and article pages).** Secondary sources describe a lessons learned register kept current through a project and a lessons learned repository that holds them for later projects as part of the organisation's process assets, with historical information such as files, correspondence and closed contracts. This matches the design: a project's lessons register (step 3b) and the organisation's copy through Knowledge. *Not confirmed:* the Eighth Edition's own wording, which was not opened; the sources found describe earlier editions. Almodeer's words are its own (`docs/pmi-alignment.md`).

**PRINCE2 (prince2.wiki and training pages).** A lessons log is set up at the start and kept through the project, with controlled access because some entries are sensitive; at closing, a lessons report is drawn from it for future projects, and project information is archived. This supports lessons kept to a project when confidential, and archiving as a closing act. *Not confirmed:* the official manual's text.

**Atlassian Rovo (atlassian.com end-user FAQ and blog; community pages).** Answers link to their sources and results follow the user's existing permissions; a public feature request notes that citations point at documents rather than the exact passage. Almodeer cites the exact quote and checks it.

**Notion Q&A (notion.com help and launch post).** Answers use only pages the asking person can open and show the pages referenced. *Not confirmed:* behaviour of its connectors to other apps, which came from a consultancy's blog only.

**Saudi Arabia's Personal Data Protection Law (secondary summaries by law firms; the official text on misa.gov.sa was found but its Article 18 was not read).** Summaries describe a duty to dispose of personal data once the purpose of processing ends, with exceptions such as data the law requires to be kept or data made anonymous. This is why nothing is deleted automatically and the keeping period is the customer's to set with a lawyer. *Not confirmed:* the article's wording and its implementing regulations; no law is stated as a requirement in this note.

**PostgreSQL full-text search (postgresql.org documentation).** `websearch_to_tsquery` accepts plain text with quoted phrases and "or", and `ts_headline` marks the matching words in a snippet; both are in current versions. The search keeps step 3b's own Arabic folding.

**Names.** Searches for "Qamar lab results" with app, and «قمر» with lab results in Arabic, found no app or company of that name on 19 December 2026; an unrelated lab results portal named QLabs exists, with a different name. Search results are not a register, so the check is repeated before the fixtures are committed (section 21.4).

**Not researched in this step:** records retention schedules of Gulf governments or sectors, and Arabic text recognition, both left out (section 22).

**Sources:**
- PMBOK Guide: https://www.pmi.org/learning/library/searching-knowledge-management-concepts-guide-8294; https://www.pmi.org/learning/library/project-management-knowledge-management-methodology-7295; https://www.pmworld360.com/?p=7652
- PRINCE2: https://prince2.wiki/management-products/lessons-log; https://prince2.wiki/management-products/lessons-report; https://prince2.wiki/processes/closing-a-project
- Atlassian Rovo: https://www.atlassian.com/software/rovo/guides/end-user-guide/faq; https://www.atlassian.com/blog/rovo/rovo-search-improvements; https://jira.atlassian.com/browse/ROVO-1208
- Notion Q&A: https://www.notion.com/blog/introducing-q-and-a; https://www.notion.com/help/guides/use-notion-ai-to-give-teams-perfect-memory-and-save-time
- Personal Data Protection Law: https://misa.gov.sa/app/uploads/2025/08/PersonalDataProtectionLaw.pdf; https://www.clydeco.com/en/insights/2021/09/saudi-arabia-issues-personal-data-protection-law; https://www.dataguidance.com/opinion/saudi-arabia-new-personal-data-protection-law-what
- PostgreSQL: https://www.postgresql.org/docs/current/textsearch-controls.html; https://www.postgresql.org/docs/current/functions-textsearch.html
- Name check: https://apps.apple.com/us/app/qlabs/id1487387387

## 26. Questions for the owner

None needs the owner's decision: each choice above follows the owner's decisions of 7 and 13 December 2026 and the delegation of 6 December 2026, and is recorded with its reason. One external dependency is noted: **the first customer's records retention policy**, which its lawyer or records officer gives, so an owner or admin can set the keeping period (section 10.6). Until then, archived projects are kept until an owner deletes one.
