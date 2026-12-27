# The project conversation (step 3g)

`docs/prd.md` section 7 sets this step and its "Done when". This note designs the build. It answers the owner's second additions, item 5 (`docs/second-additions.md`: row 5 of section 1, the "Conversation" line of section 2, row 7 of section 4) and follows the owner's decisions 3, 4, 9 and 14 of 7 December 2026 (`docs/prd.md` section 2.4). The owner's build order puts it after one Today across a person's projects and before the Microsoft block, and says it "overlaps with Teams chat; the owner can still shrink or drop it" (`docs/prd.md` section 2.5, item 5). So it is written to be shrunk: a first part that is useful alone, and a second part whose three pieces can each be left out. Section 20 lists what this note decided where the brief, the additions and earlier notes left it open, as E145 to E163; `docs/prd.md` section 2.2 records each of them. Section 21 puts four questions to the owner.

In a project manager's words, this step answers three questions:
- **"Somebody said they would do it. Is it in the plan?"** Any message becomes a commitment, a task, a decision, a risk or issue, or a lesson in two taps. The record opens the message it came from, and the message shows what it became.
- **"What was agreed that nobody wrote down?"** The page opens with what was said and is not recorded yet, not with how much was said. Deputy points at commitments and decisions; a person confirms each one.
- **"What did the client ask us, and what did we tell them?"** (second part) A channel with one client or vendor, opened by the project manager on purpose, that says on screen who reads it. What a client asks there goes through the scope guard like any request.

It reuses, without building again:
- task comments' mentions and files: `findMentions` (`packages/domain/src/mentions.ts`), a file uploaded first and seen by its uploader alone until it is sent (`task_attachment`, migration 0017), the upload and signed download routes (`apps/server/src/uploads.ts`, `apps/server/src/transfer/links.ts`) and the encrypted file store (`apps/server/src/files.ts`);
- live updates: the database announces a change with ids only, one hub per server listens, and each browser is told to fetch again under its own access (`app.notify_plan`, `apps/server/src/live.ts`, `usePlanLive` in `apps/app/src/plan/data.ts`);
- the records a message becomes and the code that makes them: `plan.addTask`, `backlog.add`, `decisions.create` and `decide`, `registers.create`, `changes.record`, and the links between records (`record_link`, `docs/architecture.md` section 3.8);
- the rule for who reads the team's own records, `app.reads_team_records` (migration 0044), which leaves out guests and the sponsor;
- project memory and search everywhere (`app.search_memory`, `app.search_everywhere`), the archive's index (`app.archive_items`), thumbnails and "Keep in the archive", the read-only guard and deleting a project's files (`docs/knowledge-and-archive.md` sections 4, 5, 10 and 11);
- Deputy's job queue, What Deputy did, preparing when a manager opens a page (`drafting.prepare`), and the evaluation guard of `packages/eval/habit`.

**Two things earlier notes expected are not there, and this step does not build them.** Owner decision 8's in-app inbox was never built as a page: what waits for a person shows on their Today (a date that is asked for, for example, is a matter there), so mentions and announcements show on Today too. And a mention in a task comment notifies nobody; that stays as it is.

### Beside Teams: why this exists, and what it leaves to Teams

Many teams already talk in Teams, and Teams does that well. It can also make a Planner task from a message, with a link back (section 19). So a chat box is no reason to build this step. The reason is what Almodeer holds and Teams does not:
- **What is said becomes a record of this project,** not a loose to-do: a commitment with who owes it, who waits on it and its agreed date, on the Schedule and in everyone's Commitments; a decision in the decision log with its reason; a risk on the register; a lesson; a client's ask checked against the contract. The record and the message open each other.
- **It works for teams that stay in Teams.** "Add what was said elsewhere" «إضافة ما قيل في مكان آخر» takes a few lines from Teams, an email, WhatsApp or a corridor, with who said them and when, and offers the same two taps (section 5.6). A project whose team never writes a word in the channel still gets the record of what was said.
- **It watches nobody.** No read receipts, no "last seen", no one typing, no count by person (section 10).

**Deliberately smaller than a chat product** (decision E146):

| A chat product has | This step has |
|---|---|
| Any number of channels and groups | One team channel per project, and in the second part one channel per client or vendor party and direct messages between two people. No others |
| Who is online, who is typing, who has read | None of it, for anyone |
| Notifications, sounds, email | A line on Today when a message mentions the person or an announcement is new to them. Push comes with the store apps, email with the Microsoft block |
| Calls, video, screen sharing | "Open in Teams" «فتح في Teams», a link the project manager sets on the channel (owner decision 4) |
| Formatting, stickers, animated pictures, polls, bots | Plain text, links, files and photos |
| Threads inside threads, forwarding, scheduled messages | Replies one level deep. Nothing is forwarded from one channel to another, by design (section 11) |
| Search by person | Search by words only (section 10) |

Talk about one task belongs on that task's comments, which stay as they are. The channel is for what is about no single record yet.

### Two parts: 3g-a and 3g-b

| Part | What it holds | Why apart |
|---|---|---|
| **3g-a. The team channel, and what it becomes** | The channel: messages, replies, files and photos, mentions of people and records with previews, pins, announcements, "Open in Teams", "Add what was said elsewhere", search, files in the archive. Turning a message into a record, linked both ways. Deputy's proposals and their evaluation | Useful alone: it holds the whole reason for the step, for our own side, and reaches no client |
| **3g-b. Beyond the team** | Three pieces that share nothing but 3g-a, so each can be built or left out on its own: **3g-b1**, a shared channel with one client or vendor party; **3g-b2**, direct messages between two people; **3g-b3**, voice notes and reactions | 3g-b1 is a new way for words to reach a client, so it needs a gate of its own. 3g-b2 and 3g-b3 are chat for its own sake: they make no record that 3g-a does not |

Engineering recommends building 3g-a and 3g-b1, and leaving 3g-b2 and 3g-b3 out until someone misses them (owner questions 1 to 3, section 21). All of it is designed here, so the choice can be made late. Decision E145.

## 1. Done when

Checked on the seeded demo, with today pinned to Wednesday 10 March 2027 and Deputy answering from hand-written fixtures. The conversation of section 14.2, ten messages between Sunday 7 and Wednesday 10 March 2027, is played on the Qamar patient portal (QPP) through the server's routes. Where an item says so, a server test moves the pinned date. Wadi Ghaim refill app (WGR) and Qamar lab results app (QLR) keep their figures. This step adds no new fictional organisation, person or project (section 14.5).

### 1.1 Gate 3g-a: the team channel, and what it becomes

1. **Offered to those who do the work.** On QPP, Layla Haddad, Hana Aziz and Yousef Karim find Run → Conversation «المحادثة», two taps from the tab bar on a phone. Omar Saleh, Salma Rahman, Rami Aoun, an observer, and Faris Nasser, Maha Qasim and Noura Al-Faisal are offered none. A direct call to every `conversation.*` route as each of them is refused, and a database test as each reads no row of `conversation_channel`, `message`, `message_mention`, `message_ref`, `message_file` or `message_proposal`. A guest given the team member's role (a fixture) is refused the same way (section 9).
2. **What was said and not recorded comes first.** Layla opens it and reads "2 things said here are not recorded yet." «أمران قيلا هنا ولم يُسجَّلا بعد.» above the channel, with the two cards beside it on a desktop; on a phone, "2 not recorded yet" beside the name, and the cards one tap away. Yousef, whose words one of them quotes, reads "1 thing you said may be a commitment." «أمر واحد مما قلته قد يكون التزامًا.» Once both are settled Layla reads "Nothing waits to be recorded. 2 records came from this channel." No sentence on any screen counts messages (section 3.2).
3. **Writing and replying.** Yousef posts a message with a line break, a photo and a PDF, replies to Hana's message, and edits his own, which then reads "Edited" «عُدّلت». Each reaches Layla's open browser within a second, with no reload. An empty message, one of 4,001 characters, an eleventh file and a file over 20 MB are each refused in words. A message sent twice after a dropped connection is kept once (section 5.1).
4. **Said, then in the plan.** On Yousef's message "Section 5 is half written. I will send the interface list by Thursday.", Layla presses "Turn into…" «تحويل إلى…», then Commitment. The sheet reads "A commitment by Yousef Karim, due Thursday, 11 March 2027." with the words "by Thursday" shown as where the date came from, the title to finish, the phase Design, and Layla as who waits on it. The button says the day it saves, "Add to the plan, due Thursday 11 March" «إضافة إلى الخطة، والاستحقاق الخميس 11 مارس», and puts one task under Design, owned by Yousef, with 11 March 2027 as its agreed date; QPP's open commitments go from 24 to 25; Yousef's Today holds it. The message reads "Commitment · Due 11 March 2027" and opens the task; the task reads "From the team channel · 8 March 2027" and opens the message, highlighted. Undo takes the task and its links back in one step (section 6).
5. **Each kind of record.** Layla records her own message "Decided: the clinicians see the booking flow before the design review, not after it." as a decision, decided, with a reason; Hana turns Sami Odeh's words into a risk; Layla presses "Turn into…" on the message about the test environments and is shown "Already in the project: Set up development and test environments", and "Link to this instead" «ربط بهذا بدلًا من ذلك» links it and makes nothing new. Each record is numbered, versioned and listed exactly as one made on its own page. On WGR, Lina Farouk's message becomes a backlog item outside any sprint (section 6.2).
6. **A team member proposes.** Yousef turns his message about the workshop notes into a lesson: the button reads "Propose it" «اقتراحه», the managers' list reads "Proposed by Yousef Karim", and nothing is on the register until Hana confirms it. A direct call to record it as Yousef is refused (section 6.3).
7. **The link shows only to those who read both ends.** Omar reads the risk made from Sami's words on Risks and issues with no quote, no link and no sign that it came from a conversation. Yousef, once named in it, reads the risk with "From the team channel". A database test proves it on `record_link` for every role (section 6.4).
8. **Deputy proposes, and does nothing else.** Deputy's fixture answers for the ten messages with three proposals. Two are kept, Yousef's commitment and Layla's decision; one, "Yousef will finish section 5 on Sunday.", is dropped because Hana said it and a commitment is proposed only for the person who said it: "Kept 2, dropped 1". Layla and Hana read both. The first is called "Send the interface list", which its own words say, and one press records it. The second shows the sentence as it was said, and its button opens the sheet to shorten it (section 12.2). Yousef reads the one drawn from his own words, with "That's right" «هذا صحيح» and "Not a commitment" «ليس التزامًا»; on a second run he presses the second, and it leaves every list. A database test runs the job and finds rows added to `message_proposal`, `assistant_action` and the job queue alone: no message, task, entry, decision or link (section 12).
9. **The date is code's.** "by Thursday", said on Monday 8 March 2027, reads as Thursday 11 March 2027. "next week", "soon", "Thursday 18/3" and a message naming two days give no date, and the sheet asks for one. A unit test covers each form of section 6.5, read and not read, in English and Arabic.
10. **Off means off.** Layla switches off "Deputy reads this channel" «قراءة النائب لهذه القناة»: the line at the top of the channel changes for everyone who reads it, and a server test finds no request made for new messages. With Deputy off for the project, everything else in 3g-a works, and the sheet is filled by code from the message's own words (section 12.3).
11. **Said elsewhere.** Hana adds what Sami Odeh, who has no account, said in Teams on 8 March 2027. It reads "Sami Odeh, in Teams on 8 March 2027 · added by Hana Aziz" and is never drawn as Sami's own post. A server test then gives Sami an account on the team and finds that Sami can remove it. Layla adds what Khalid Mansour asked by phone, "Could the portal show whether the pharmacy has a medicine in stock?", and turns it into a client request, which opens in the change log with Khalid as who asked (sections 5.6 and 6.2).
12. **Announcements stay until each person says "Got it".** Layla's announcement sits on top of the channel and at the top of Yousef's and Hana's Today, each until that person presses "Got it" «تم الاطلاع»; then it stays among the messages. A database test finds that `announcement_read` holds a message and a person and no time, that each person reads and writes their own row alone, Layla included, and that no function or response counts or names who has pressed it. Hana is offered no "Announce", and a direct call is refused. A server test moves the date to 15 March 2027, the day after its last day, and it is on top for no one (section 5.4).
13. **Mentions.** Layla's Today reads "1 message mentions you" «1 رسالة فيها إشارة إليك» first under "When you have time" «حين يتسع الوقت», which opens the message and clears. "@" offers Layla, Hana and Yousef only; Dana Yassin, who has no account, is not offered. Nothing is sent anywhere (section 5.3).
14. **Previews under the reader's own access.** The message naming Set up development and test environments shows its card: who owns it, its date and its state, as the reader reads them now. A mention of a decision that does not involve Yousef reads "A record you can't open." «سجل لا يمكنك فتحه.» for him, and the response carries neither its title nor its kind. The task's page lists the message under "In the conversation" (section 5.3).
15. **Photos and files.** The whiteboard photo shows in the channel from a thumbnail made by a job. Its download is a link signed for five minutes, refused after that, as Omar, and once the message is removed. Plan → Documents lists it under "In the conversation" «في المحادثة» for Layla, Hana and Yousef and not for Omar; "Keep in the archive" makes it an archive file of its own (section 7.2).
16. **Pins.** Anyone who may write pins a message; an eleventh pin is refused with "10 messages are pinned. Unpin one first." (section 5.5).
17. **Found by words, never by person.** "interface list" from the command palette finds the message for Layla, Hana and Yousef and nothing for Omar; an Arabic word typed with another alef finds its message. No search, view or list filters, sorts, groups or suggests by person. Ask, asked "What is holding up messaging?", is given no message: a server test reads what was sent (section 7.1).
18. **Removing what you wrote.** Yousef removes his message about the workshop notes. Its words are gone from the database row, from search, from Layla's open browser and from what Deputy is given next, its proposal goes with it and does not come back when a record made from it is undone, and the sweep removes its files from storage; "Message removed" «أُزيلت الرسالة» holds its place so replies still make sense. A record already made from it stays, as the question before removing said. Layla may remove Hana's message, which then reads "Removed by the project manager" (section 8).
19. **Nothing about people comes from it.** A server test plays forty more messages by Yousef and none by Hana, then runs the people prompts, the status, the health rings, the portfolio's figures, Not heard yet and "Since you last looked", and finds every result as before. A catalogue test finds no function outside this step's own that reads any of its tables. No response of `conversation.*` holds who has read, who is there, who is writing, or a count keyed by a person. Posting, editing, removing one's own message, pinning, reading and "Got it" write no `audit_event` row, so owners and admins, who read the audit trail, learn nothing of who writes or when (section 10).
20. **Live, and after a cut.** A server test cuts the listening connection, posts a message and finds it in the other browser once the hub listens again. Yousef, taken off the project, stops receiving within a minute. Nothing about who has the conversation open is announced on `almodeer_presence` (section 5.7).
21. **Volume.** The bench of section 13.6 puts 50,000 messages in one channel and 200 open browsers on one server and meets every number there; the figures are recorded in `docs/status.md`. Every number was met in the third of four full runs, on a machine shared with other builds; in the fourth the time to open and the time to arrive were missed. Those two are to be confirmed once on a quiet one. The server's memory has been looked at, and is not a leak.
22. **Archiving, export and deleting.** On QLR, with a conversation of four messages (a fixture), the archive check lists "1 thing said is not recorded yet." beneath its ten checks. Once archived, every write is refused as every role and everyone on our side reads as before; a person's own place and "Got it" still save. The archive export holds the channel's file and not one message, and its index says so. Deleting the project removes every row of the conversation and every file no other row uses (sections 7.2 to 7.4).
23. **The evaluation passes.** `packages/eval/conversation` holds 40 hand-written exchanges in English and Arabic; in CI the recorded answers replay and meet the thresholds of section 12.4, and a change to the prompt or the schema fails the build until a live run records again.
24. **Figures worked out again.** Every figure section 14.4 lists for 3g-a is computed again with the code that ships, and this note, its journeys and fixtures are corrected wherever one differs.

### 1.2 Gate 3g-b: beyond the team

**3g-b1, a shared channel with one party**

25. **Opened on purpose, by the project manager.** From the conversation's list, Layla presses "Open a channel with a client or vendor" and picks Qamar Health Cluster. The sheet says who will read it, "Salma Rahman reads everything written here. Khalid Mansour has no account yet.", who on our side may write, "Only the managers" chosen, and "A change to the contract still goes through a change request, whatever is said here." «أي تغيير في العقد يمر بطلب تغيير، مهما قيل هنا.» Its button reads "Open the channel with Qamar Health Cluster". Hana is offered none of this, and a direct call as Hana, or for our own party, or a second time for the same party, is refused (section 11.1).
26. **Who reads it, on every visit.** The channel's first sentence is "Everything written here can be read by Qamar Health Cluster: Salma Rahman." «كل ما يُكتب هنا متاح لـ Qamar Health Cluster: Salma Rahman.» and its button is "Send to Qamar Health Cluster" «إرسال إلى Qamar Health Cluster», never a bare "Send". Salma's reads "Everything written here can be read by Sarab Systems: Layla Haddad, Hana Aziz, Yousef Karim and Omar Saleh.", her Run holds Commitments and Conversation, and she is offered no other channel and no sign that one exists.
27. **Who may write.** With "Only the managers", Yousef and Omar read the channel and see "Layla Haddad and Hana Aziz write here for Sarab Systems." in place of the writing box; a direct call to post as Yousef is refused. Once Layla chooses "Everyone on our side of the project", both may write (section 11.2).
28. **Nothing from the team channel can reach it.** Database and server tests, each by a direct call as Layla: attaching a file uploaded to the team channel, replying to a team message, and mentioning a record Qamar does not already read are refused; changing a channel's kind or party is refused for every role, the table owner included. As Salma, every route, search, the archive's index, thumbnails, task pages and the live stream return nothing from the team channel. Rami, whose party has its own channel, reads nothing of Qamar's (section 11.3).
29. **A client's ask meets the scope guard.** Salma writes "We would like 60 of our staff trained as trainers before go-live, not 40." Layla turns it into a client request: it opens in Scope and quality → Changes with Salma as who asked, 10 March 2027 as the day, the date to assess it by, and Deputy's fixture reading against clauses 2.3 and 2.4. Nothing said in the channel accepts a delivery, approves a document or changes a date (section 11.4).
30. **Deputy there only when said.** In a shared channel Deputy reads nothing until Layla turns it on; the channel then tells both sides "Deputy, the assistant Sarab Systems uses, reads this channel to suggest records to its managers." Its proposals are read by Layla and Hana alone, and a proposal drawn from Salma's words is never shown to Salma (section 11.4).
31. **Its files and its export.** A file Layla posts there is listed on Salma's Documents and offered, already ticked, in a closure pack for Qamar; the archive export holds `Conversation with Qamar Health Cluster.pdf` among the correspondence. Closed by Layla, the channel is read-only for both sides; archiving the project ends Salma's access, as everywhere (sections 7 and 11.5).

**3g-b2, direct messages**

32. **Two people, and no one else.** Layla writes to Yousef. A database test with direct SQL as the app role finds no row of `direct_thread`, `direct_message`, `direct_file` or `direct_place` as Hana, Omar, Faris, Maha, Noura, Salma or an observer. A guest can neither be chosen nor write one (section 9.3).
33. **And nowhere else.** The message is found by its two people in the direct messages' own search only: not in the palette, search everywhere, Ask, the archive, any export, the audit trail, "Since you last looked", What Deputy did or anything sent to Deputy. Today reads "1 direct message you have not opened." with neither name nor words. The browser's offline copy never holds it. Archiving or deleting the project changes nothing in it (section 8.3).
34. **Removing it, and leaving.** Yousef removes one message, then everything he wrote in the thread; the words are gone for both people. He turns one of his own messages into a commitment, which carries no link and no quote; Layla's offers no "Turn into…" on his. When neither of the two belongs to the organisation any more, the thread is deleted in the same transaction (sections 6.6 and 8.3).

**3g-b3, voice notes and reactions**

35. **A voice note is a recording with a line in words.** Before the first second, the screen says "This records your voice. The people who read this channel can play it until you remove it. Almodeer does not turn it into text." It records only while the red dot and "Recording" show, for at most two minutes, and cannot be sent without a line saying what it says. It is found by that line, is not in Documents or any export, and is sent to no service: a server test finds no request (section 5.8).
36. **A reaction is never an answer.** "Agree", "Thanks" and "Question" in the team channel; a shared channel offers no "Agree". A server test reacts to a proposal's message and to a message about a delivery and finds no proposal, decision, acceptance or approval changed (section 5.9).
37. **Figures worked out again,** as item 24, for each piece built.

### 1.3 For both gates

- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the daily reference (E2), and the phone layouts are built in the same part.
- Every new screen answers its question first in one sentence (section 3.2) and has designed empty, loading, archived, offline and error states (section 3.5).
- Every new screen passes axe with no violations and is in the screenshot matrix. New messages are announced to screen readers politely, and never move the focus. Older ones that somebody asks for come in without being read out; where they can't be read, the button in their place says so and becomes "Try again". A file is told as it starts to go up and once it is attached.
- No new visual is drawn, so `docs/design-system.md` section 14.4 does not change.
- Row-level security tests cover every new table and function for every role (`docs/architecture.md` sections 3.20 and 4.1), and `isolation.test.ts` covers both organisations.
- Everything works with Deputy switched off, except its proposals.
- The journeys of section 14.3 pass. The design review is in `docs/design-review/step-3g-a/` and `step-3g-b/`, and each part's report is in `docs/status.md`.

## 2. Rules this step keeps

- **Nothing invented.** A record made from a message holds words a person confirmed. Its date is one the message names, read by code from a fixed list of forms, or one a person sets. Deputy's proposals quote the message word for word, and one whose quote is not there is dropped.
- **People decide.** Deputy proposes and never posts, replies, answers, confirms, dismisses or reacts. A manager confirms what enters the plan, the registers and the logs; only the project manager decides a decision. The person whose words Deputy read has the first say on whether they were a commitment (section 6.3).
- **Nothing reaches a client, sponsor or vendor without approval.** The team channel reaches none of them. A shared channel is the project manager's one permission for one party (owner decision 3), and it covers only what people type and attach there (section 11).
- **No data entry for its own sake.** The sheet is filled from the message. Where the project already holds the record, the message links to it and nothing is typed.
- **Honesty is safe.** Nobody is named as not having read, answered or promised. Saying "that was not a commitment" is one tap, needs no reason and is counted nowhere.
- **Nothing about watching people** (section 10). No read receipts by name or as a count, no presence, no typing, no response time, no count of messages by person, and nothing from the conversation in people prompts, the status, the health rings, the portfolio, Not heard yet or "Since you last looked".
- **Private stays private.** Direct messages are read by their two people, by database rule, whatever anyone's role.
- **Calm.** No sound, no push, no email, no badge that counts messages. The conversation asks for attention only where a person was mentioned, an announcement is new to them, or something said waits for their decision.
- **Words, not colour.** The two attention colours are not used in this step. Orange marks the one main action: Send while there is something to send.
- **Arabic.** Every string is in English and Arabic. Counts take the plural forms of `packages/i18n`; lines about a person name them after a colon, a noun or a passive verb, so no line guesses anyone's gender; each message takes its direction from its own words, and an English name in an Arabic line is isolated (`docs/design-system.md` section 11). The phrases this note adds:

  | Phrase | One | Two | Few | Many | Other |
  |---|---|---|---|---|---|
  | `{n رسالة}`, messages | رسالة واحدة | رسالتان | 3 رسائل | 12 رسالة | 100 رسالة |
  | `{n رد}`, replies | رد واحد | ردّان | 3 ردود | 12 ردًّا | 100 رد |
  | `{n سجل}`, records | سجل واحد | سجلان | 3 سجلات | 12 سجلًا | 100 سجل |
  | things said here and not recorded | أمر واحد قيل هنا ولم يُسجَّل بعد | أمران قيلا هنا ولم يُسجَّلا بعد | 3 أمور قيلت هنا ولم تُسجَّل بعد | 12 أمرًا قيلت هنا ولم تُسجَّل بعد | 100 أمر قيلت هنا ولم تُسجَّل بعد |
  | messages that mention you | رسالة واحدة فيها إشارة إليك | رسالتان فيهما إشارة إليك | 3 رسائل فيها إشارة إليك | 12 رسالة فيها إشارة إليك | 100 رسالة فيها إشارة إليك |

  A count that can be nought has a sentence of its own.
- **No new service.** Postgres and its full-text search, `LISTEN` and `NOTIFY`, server-sent events, the job queue and the file store. No chat service, no search engine, no push service.
- **Archived is read-only,** for every role, at the database.

## 3. Where it lives

### 3.1 New and changed pages

The conversation is a page of Run «التنفيذ», which answers "How is the work going, and who needs me?" (`docs/spaces-and-registers.md` section 3.1). It is not a fifth space: it holds what people say about the work, on its way to the records the four spaces hold.

| Where | Route | Part | For |
|---|---|---|---|
| **Run → Conversation**: the team channel. Once a project has more than one channel, the list of them | `/run/conversation`; `?message=` opens at one message, `?view=recorded` shows what was recorded | 3g-a | Those who read the channel |
| **Turn into a record**, in a panel over the page | No address of its own: Back closes it | 3g-a | Managers; "Propose it" for team members |
| **Add what was said elsewhere**, **Announce to the team**, **Files and pinned messages** (who reads the channel, Deputy's switch and the Teams link with them) and **Find in the conversation**, each in a panel | The same | 3g-a | Those who write there; the project manager; its readers; its readers |
| **Open a channel with a client or vendor**, as a sheet | `/run/conversation/open` | 3g-b1 | Project manager |
| **Direct messages** | `/run/conversation/direct/[thread]` | 3g-b2 | The two people |
| **Today**: an announcement as the first tile; "1 message mentions you" and "2 things said and not recorded yet" for the managers under "When you have time", and for the team, with their own words alone, in a tile "In the conversation" | `/today` | 3g-a | Each person's own |
| **A record's own page**: "From the team channel" and "In the conversation", as one part: a fold of a task's panel, a section of a decision's, a register entry's, a lesson's, a client request's and a kept file's page, and a way in the menu of a page that is a sheet of paper (the contract, an outgoing document, a report) | As they are | 3g-a | Readers of both |
| **Plan → Documents**: a file's kind "In the conversation" | `/plan/documents` | 3g-a | The channel's readers |
| **Search**: a group "Conversation" «المحادثة» | The search sheet | 3g-a | The channel's readers |

The page is offered by one fact, whether the person reads a channel (`NavFacts.readsChannel`, from `readsTeamChannel` in the domain package, which the page and the server ask too), in the one ordered list of `apps/app/src/shell/navOrder.ts`, after Commitments. A client's or vendor's representative, whose Run holds Commitments alone and opens there, gains Run's home with two rows once a channel with their party exists.

**Rejected:**
- **A fifth space, or a button on every screen.** It would make talk the centre of the product. What talk becomes is the centre, and that already has its places.
- **Conversation inside Deputy's panel.** Deputy takes no part in it.
- **A channel per phase, sprint or topic.** One channel keeps "what did we say about it?" to one place, which search and the record's own link answer.

### 3.2 The question each screen answers

| Screen | Question | Answer first, English | Arabic |
|---|---|---|---|
| The team channel, managers | What was said that we need to keep? | {n} things said here are not recorded yet. None: "Nothing here waits to be recorded" | بصيغ القسم 2: «3 أمور قيلت هنا ولم تُسجَّل بعد» وبلا شيء: «لا شيء هنا بانتظار التسجيل» |
| The team channel, a team member | Did I promise something here? | {n} things you said may be commitments. None: the same as a manager's | «أمر واحد مما قلته قد يكون التزامًا»، «أمران مما قلته قد يكونان التزامين»، «3 أمور مما قلته قد تكون التزامات» |
| What waits to be recorded | What still has to be kept? | The same sentence, which is a button: each press goes to the next of the messages with a card | – |
| Recorded «ما سُجّل» | What did our conversation become? | One row each, the newest first: its kind, its title, who owes it and how it stands, and the way back to the words it came from | – |
| Turn into… | What is this, and who owes it? | A commitment by {name}, due {date}. With no date yet: "A commitment by {name}. When is it due?" | التزام، المسؤول: {name}، والاستحقاق {date}. وبلا موعد: التزام، المسؤول: {name}. ما موعد استحقاقه؟ |
| A shared channel, our side | Who reads what I write here? | Everything written here can be read by {party}: {names}. | كل ما يُكتب هنا متاح لـ {party}: {names}. |
| A shared channel, their side | Who reads what I write here? | Everything written here can be read by {org}: {names}. | كل ما يُكتب هنا متاح لـ {org}: {names}. |
| The list of channels | Where does something wait for me? | Something waits in {channel}. None: "Nothing waits for you here." | ثمة ما ينتظرك في {channel}. وبلا شيء: لا شيء ينتظرك هنا. |
| A direct message | Who else sees this? | Only you and {name} can read this. | لا يقرأ هذه الرسائل سواك و {name}. |

A shared channel puts who reads it before what waits, because that is the question a mistake there costs most on. Its waiting cards keep their own view and their row on Today.

### 3.3 By role

| Role | What this step gives them |
|---|---|
| Project manager | The team channel; announcements; every record from a message, decisions decided; removing any message in a project channel; Deputy's switch; the Teams link; in 3g-b1, opens and closes a shared channel and chooses who writes there; in 3g-b2, direct messages of their own |
| Co-manager | The team channel; records of every kind, a decision left open for the project manager; writes in a shared channel; no announcement and no opening of a shared channel |
| Team member on our side | The team channel; proposes records; settles what Deputy read in their own words; reads a shared channel, and writes there when everyone on our side may |
| Sponsor | Not the team channel (section 9.1; owner question 4). Reads a shared channel, and writes there when everyone on our side may; direct messages |
| Client or vendor representative | In 3g-b1, the one channel with their own party: reads and writes. Nothing else of this step, and nothing in 3g-a |
| Observer | Nothing |
| Owner, admin, portfolio lead with no project role | Nothing, by role alone |

### 3.4 By device

- **Desktop** is the reference. The page's line holds its name, what waits, the two views (Messages and Recorded), "Announce" for the project manager and "⋯". Under it the messages, lines at most 560 wide. A card that waits stands under the message it came from, and from 1,200 wide beside it at the end side. The writing box keeps its place at the foot, with who reads it: Enter sends, Shift and Enter makes a new line. A message's actions (Turn into…, Reply, "⋯") show on hover and on keyboard focus.
- **Tablet.** One column, with the cards under their messages and the short form of what waits.
- **Phone.** The channel opens from Run. One line holds the name, what waits in short ("2 not recorded yet", or "1 to confirm" to somebody of their own words) and the page's "⋯", which holds the two views, an announcement that was read, announcing, Files, Find, what was said elsewhere and whether Deputy reads. The line folds as one reads back and comes as one turns to the newest again, so at 390 by 844 the messages have 64 per cent of the window as the page opens and 70 while one reads back. An announcement not read yet stays under the project's bar, whole, until "Got it"; with one of four lines the messages have 49 per cent. "Read by the team and Deputy" stands under the writing box and opens the choice of whether Deputy reads. The writing box stands above the tab bar, and above the keyboard while one writes. The "⋯" beside a message holds everything that can be done with it. Photos come from the camera or the library through the browser's own picker.
- **Large letters or a low window.** The page's line goes with the messages and the writing box keeps its place, so that some of the conversation is always in sight.
- **A message** is a row, not a bubble: the avatar, the name, the time, the words, then what it became, its files and its replies ("2 replies" «ردّان»), opened in place. In a shared channel the other side's people carry their party's identity colour and its name beside theirs, so who is speaking for whom is never a matter of colour alone.

### 3.5 States

| Screen | Empty | Loading | Offline | Error |
|---|---|---|---|---|
| The team channel | "Nothing said yet" with "A promise made here can go into the plan with one press, linked to the words it came from.", over the writing box | The page's name and the shape of its rows, after 0.3 s | What was last read, with the app's offline line; a message that didn't go keeps its place, and nothing is sent by itself later | The app's own words for a page that didn't load, with "Try again" |
| A message that failed to send | – | "Sending…" in muted ink, in place | – | "Not sent" with the reason, "Try again" and "Remove" |
| What waits to be recorded | "Nothing here waits to be recorded" | Nothing is said until it is known | As the channel | The messages stand without it |
| Recorded | "Nothing recorded from this channel yet." | Rows' skeleton | Kept copy | As the channel |
| A message whose address leads nowhere | – | – | – | The channel opens at its newest message, and says nothing of the one that isn't there |
| A shared channel | "Nothing said yet between Sarab Systems and Qamar Health Cluster." | As the channel | As the channel | As the channel |
| Direct messages | "No direct message yet." with "Write to someone" | Rows' skeleton | "Direct messages aren't kept on this device. Connect to read them." | As the channel |
| Archived project | The messages, no writing box, and the archive's banner | – | – | – |
| Teams link not set | The project manager sees "Add a Teams link"; others see nothing | – | – | – |

## 4. The team channel (3g-a)

- **One per project,** named "Team channel" «قناة الفريق». Its row is made with its first message (or the first file waiting to be sent, or the project manager's first change to it), and names nobody as who opened it, so a project that never uses it holds nothing and shows only the empty state.
- **Who reads and writes it:** the project manager, the co-manager and the team members who belong to our organisation (`app.reads_team_channel`: the rule stand-up answers already follow, `app.reads_team_records`, with every guest of the organisation left out, one made a co-manager included). People on our side with no account take no part; what they say elsewhere can be added (section 5.6).
- **The line at its top** says who reads it and whether Deputy does: "Read by Layla Haddad, Hana Aziz and Yousef Karim. Deputy reads it too and suggests commitments and decisions." «يقرؤها: Layla Haddad و Hana Aziz و Yousef Karim. ويقرؤها النائب أيضًا ويقترح الالتزامات والقرارات.» It names the channel's readers, never who has read what.
- **"Open in Teams"** (owner decision 4; decision E163) shows once the project manager sets the link: an `https` address on `teams.microsoft.com` or `teams.live.com`, opened in a new tab, for calls, video and the team's own channel. Almodeer reads nothing there and sends nothing there (section 17 says what the later link will add).

## 5. Messages

### 5.1 Writing, replying, editing

- **A message** is 1 to 4,000 characters of plain text, up to 10 files of 20 MB each (the limits of task comments, `apps/server/src/uploads.ts`), or both. A file waits for its message, seen by its uploader alone, and goes after a day if it is never sent. Addresses in it open as links, marked as leading outside Almodeer; no preview of a web page is fetched, since that would tell another site who is reading.
- **A reply** belongs to one message of the same channel; a reply has no replies of its own, and a removed message takes none. The message shows how many it has and opens them in place, and the newest reply brings nothing to the top: the channel keeps the order things were said in.
- **Editing.** The person who wrote a message can change its words at any time while the project is open; it then reads "Edited". Earlier words are not kept, but for a record already made, which keeps the words it was made from (section 6.4). A proposal waiting on the message follows the edit, its date included (section 8.1).
- **Sent once.** The app makes the message's id, so the same message sent again after a dropped connection is the same row. An id that is already a message elsewhere, in another organisation too, is answered "not found", which says nothing of it. A message that did not go stays in the writing box or in place with "Try again"; nothing is sent later by itself, because words sent an hour after they were typed can say the wrong thing.
- **Too many at once.** More than 20 messages a minute from one person are refused with "That is a lot at once. Try again in a minute." The count lives in the server's memory for that minute and is written nowhere.

### 5.2 Order and time

- Each message has a number in its channel, given by the database as it is saved, so every reader sees one order. The number is never shown.
- Times are in the project's time zone, grouped under each day («الاثنين 8 مارس 2027»). A line "New" «جديد» marks where the person left off, from their own place alone (section 10).

### 5.3 Mentions and previews

(Decision E154.)
- **People.** "@" offers those who read the channel and have an account; the name is set apart in the words, as in task comments. A person who is mentioned, or whose message is replied to, has one line on Today: "1 message mentions you". It opens the first such message and clears once they are read. It is something to read, not something that waits for an answer, so it isn't among the things that need the person and adds nothing to their number (`docs/one-today.md`). Nothing else is sent. There is no "@everyone": an announcement is for that.
- **Records.** "#" offers tasks, commitments, decisions, register entries, documents and sent documents that the writer reads, searched as the palette searches, 20 in one message at most. The message keeps the record's type and id at that place in its words, never its title: one mark (Unicode's object replacement character) stands in the words for each record, in order.
- **A preview** is drawn for each reader when they read: a task's name, owner, date and state; a decision's question and state; an entry's title, owner and status; a document's title, kind and thumbnail. Each is read under the reader's own access, so a card never shows what its page would refuse. A record the reader cannot read is "A record you can't open.", and the response says nothing more, not even its kind.
- **The record points back.** A task's, decision's, entry's and document's page lists, for those who read the channel, the five latest messages that mention it, under "In the conversation".
- **People's previews** are the person sheet that opens from every name already (`docs/design-system.md` section 9).

### 5.4 Announcements

(Decision E151.)
- **The project manager announces,** "Announce to the team" «إعلان للفريق», with a last day: 7 days ahead by default, 14 at most. Up to three stand at once. "End it" ends one early for everyone.
- **On top until read.** For each reader it sits above the channel and as the first tile of their Today, over what leads it, until they press "Got it" «تم الاطلاع», or its last day passes, or it is ended. It then stays among the messages, marked with a megaphone and the word "Announcement". Opening the channel or scrolling past does not count as reading: the person says so.
- **What is recorded, and who can see it.** One row, `announcement_read`, that joins the announcement to the person. It holds no time. The database lets each person read and write their own row alone; the project manager who wrote the announcement reads none of them, no function counts them, and no screen says how many have pressed it. The rows go when the announcement ends, and once its last day has passed. It adds nothing to the number of things that need that person: it asks nothing of them but to read it.
- **Why it is not tracking.** The row exists so the announcement leaves the person's own screen, on every device they use. It tells nobody anything: there is nobody who could learn from it who read, who did not, or when. A project manager who needs an answer from each person asks for one: a commitment, a decision, or "Ask for word" (`docs/foresight.md` section 8.3), each of which is a question the person knows they were asked.

### 5.5 Pins

Anyone who may write in the channel can pin a message or unpin one, at most 10. Pins are listed in the channel's details and open at their message. In a shared channel the managers pin.

### 5.6 What was said elsewhere

"Add what was said elsewhere" (decision E150) is one sheet: the words, who said them (a person on the project, whatever their side, with or without an account), where (Teams, Email, WhatsApp, Phone, In person, Other), and the day.
- **It never looks like the person's own post.** The row reads "Sami Odeh, in Teams on 8 March 2027 · added by Hana Aziz", with a quotation mark in place of the avatar's edge, and its accessible name begins "Added by Hana Aziz, said by Sami Odeh".
- **It is treated as said** by the person named: "Turn into…" fills them in as who owes a commitment, and Deputy may read it as their words.
- **It can be removed** by the person who added it, the person quoted once they read the channel, and the project manager.
- **It stays in the team channel.** Words a client said by phone are added there, for our side, and become a client request like any other (section 6.2). Nothing is added to a shared channel on another person's behalf.

This is the step's answer to a team that will not leave Teams, and the shape the later Teams link writes into (section 17).

### 5.7 Live

(Decision E159.) New messages use what is built:
1. A trigger on the conversation's tables calls `pg_notify('almodeer_talk', …)` with the organisation, the project and the channel's id, and nothing else.
2. Each server's one listening connection (`apps/server/src/live.ts`), which already hears `almodeer_plan`, hears this too, with the same reconnection, silent-connection check and "fetch everything again" after a gap.
3. While a person has the conversation open, their browser holds one stream, `GET /api/projects/:projectId/conversation/events`. The server keeps for each stream the channels that person reads, asks the database again about once a minute (`holdOpen`), and passes on only those channels' ids.
4. The browser then fetches what is newer than what it holds, `conversation.newer({ channelId, after, asOf })`, under the person's own access. The same answer brings what was edited or removed since it last asked, with the last minute's again, so that nothing saved while an answer was on its way is missed. Without server-sent events it asks every 15 seconds, as the plan does.
5. Changes within half a second of one another reach a browser as one, the first of them at once. A server answers at most eight of the browsers' questions at a time, and the rest wait their turn before anything of them is looked at, who asks included, so that two hundred browsers asking together never hold up the person who writes or opens the channel. For this question alone a server keeps for five seconds who a browser is signed in as. What that person may read is asked of the database every time: someone taken off the project is refused at their next question. Signing out is known at once to the server that is told and within the five seconds to any other.

A change to a proposal goes to our own side's streams only, so a party's browser never stirs for something it is not shown. Pressing "Got it", keeping one's place, and a file still waiting to be sent announce nothing at all, so no browser stirs because someone reads or is about to write. The stream carries no words, no names and no presence, and `almodeer_presence` is not used: the plan shows who has it open, the conversation never does. On every other page the marks on Run and Today come with the page's own reading, at most once a minute, so no second stream is held.

### 5.8 Voice notes (3g-b3)

Speech becomes text only after step 3e's evaluation, at the end of the order. Without it a recording cannot be searched, skimmed, read by someone who cannot hear it, or made a record. So a voice note is a recording with its meaning in words (decision E162), as a scan in the archive is a picture with a description (E66):
- **Recorded in the browser,** at most two minutes, on an open and visible screen with a red dot and the word "Recording", after the browser's own question about the microphone.
- **The consent notice** of owner decision 9 shows before the first second and stays while recording: "This records your voice. The people who read this channel can play it until you remove it. Almodeer does not turn it into text." A person records themselves only; a meeting is recorded by step 3e's own means.
- **A line in words is required,** "What it says, in a line" «مضمونها في سطر», 3 to 300 characters. It is the message's words: search, "Turn into…" and Deputy read that line and never the sound.
- **Not a document.** Voice notes are not listed in Documents, not kept in the archive, not exported, and not in a closure pack. They go when the message is removed or the project deleted. Who has played one is not recorded.

Engineering recommends waiting for step 3e, which can write the line itself (owner question 3).

### 5.9 Reactions (3g-b3)

Three, each an icon with its word: "Agree" «أتفق», "Thanks" «شكرًا», "Question" «لديّ سؤال» (decision E162). Pressing a reaction shows who gave it. There is no "Seen", because it would be a read receipt by name, asked for by habit. **A reaction is never an answer:** it confirms no commitment, decides nothing and accepts nothing, and a shared channel offers no "Agree", so no one reads a tap as a client's approval.

## 6. From words to a record (3g-a)

### 6.1 "Turn into…"

"Turn into…" «تحويل إلى…» is the first action on every message. It offers five things and, for the words of a person of the client's party, a sixth: Commitment, Task, Decision, Risk or issue, Lesson; Client request. What a vendor's person says is offered the five and never the sixth (section 6.2). The sheet opens filled from the message, with the message shown above it:
- **the title** from the message's own words, to finish: the sentence that names the date, or the first sentence where none does, cut at 120 characters. From a card of Deputy's without a short title of its own (section 12.2) it is the sentence the card quotes, with "This is the sentence as it was said. You can shorten it." beneath it;
- **who:** the person who said it;
- **when:** the date the message names, if it names exactly one (section 6.5), with the words it came from, and beside it what the same person said later that may change it;
- **where in the plan:** beside the task the message mentions, else the phase under way (the first phase with unfinished work), planned from today; on a project in sprints, the backlog outside any sprint;
- **"Already in the project":** up to three records of the kind chosen whose titles share words with the message, each with "Link to this instead". What this message became already comes first.

One button saves it, and says what it saves: "Add to the plan, due Thursday 11 March" «إضافة إلى الخطة، والاستحقاق الخميس 11 مارس», with the year when it is not this one, or "Add to the backlog", "Add to the decision log", "Add to the register", "Add to the change log". So nobody saves a day they have not read. The record is made by the same code its own page uses, in one transaction with its link, so there is never a record without its message or a link without its record.

**One thing never gets two records,** and the database sees to it, whoever presses and however often:
- **The same press sent again,** because its answer was lost, gives back the record it made. The app gives each press an id of its own, as it gives each message one.
- **A second record of the same thing** from the same message is refused by name, `alreadyRecorded`: "This message became such a record already. A second one would count the same thing twice." Beside it stands "This is another one" «هذا أمر آخر», since a message can hold two promises. A commitment and a task are the same thing here, and so are a risk and an issue. A card of Deputy's rests on its own sentences, so a second promise in the same message is no second record of the first. A record deleted on its own page since is no record: the message can become one again.
- **A sentence that is on record is not proposed again.** What tells it is the sentence the record was made from, with the records that sentence names, and neither its title nor its date: people give a promise a name and a day of their own. "I will finish [this task] by Thursday." and the same of another task are two sentences, two promises and two cards. A manager who records a message by hand points at no sentence of it. That record then stands for the whole message where the message holds one promise, and Deputy proposes nothing more of it. Where it holds two, nothing says which of them the record is, so Deputy proposes both, and a manager dismisses the one that is there already.
- **A message with a card waiting on it** opens as that card, and the sheet then saves by the card's id, never the message's: only someone who was shown a card settles it. Where several wait, it is the one a colleague put forward, else the one whose words come first; a card on other words of the same message goes on waiting.
- **A card that came while the sheet was open** may hold the other of two promises. Saving, or linking, by the message is then refused by name, `cardWaits`: "This message is waiting to be recorded already. Open it again to see what waits." Beside it, too, stands "This is another one": the record keeps the message's own words, and the card goes on waiting. Proposing is refused as `alreadyProposed` while a card waits, and "This is another one" passes a card of Deputy's, not a colleague's, which stands for the whole message.
- **The words on the sheet are the words recorded.** The sheet carries a mark of the words it was filled from. If the message was edited since, saving is refused by name, `messageChanged`, and the sheet opens again on the words as they are now. What somebody had begun in it stays, and over the fields the sheet says that the message was changed since, also when it is opened again later.

A commitment or a task has "Undo" on its toast, as the quick add has: the task and its link go, and a card that was waiting waits again, unless its message was removed or no longer says it (section 8.1). A link that another card on the same record rests on stays, with that card's words. Any other record is changed on its own page. A task that someone has changed since, or linked another message to, is not taken back. No copy of the task is kept, as there is of one deleted on the plan: its title can be the very sentence that its writer removes next.

### 6.2 What each becomes

(Decision E148.)

| Turn into | The record | Made as | What only this adds |
|---|---|---|---|
| Commitment «التزام» | A task of the plan with its owner and an agreed date (`plan_task.deadline`), which is what a commitment is (`docs/commitments.md` section 1) | The quick add, `plan.addTask`; `backlog.add` on work in sprints, where the sprint sets the date | Who waits on it: by default the project manager; or a party outside, as "owed to"; or a task that needs it, as a link |
| Task «مهمة» | The same row, with no owner or date needed | The same | – |
| Decision «قرار» | A row of the decision log: open, or decided at once by the project manager with what was chosen and the reason | `decisions.create`, `decisions.decide`; what was chosen is saved as the decision's option, since a decision decides one of its options | The person who said it and those who replied are offered as involved |
| Risk or issue «خطر أو مشكلة» | A register entry; one question sets the kind, "Could it happen, or has it?" «هل يُحتمل وقوعه أم وقع؟» | `registers.create`, confirmed as an entry a manager adds is | – |
| Lesson «درس» | A register entry of kind lesson, kept to the project until shared (E74) | `registers.create` | – |
| Client request «طلب من العميل» | A `change_request` with its decision open and its assessment date set | `changes.record` | From a message of a client's person in a shared channel, or from their words added to the team channel |

**What a vendor's person says never becomes a client request.** The change log holds what the client asks beyond its contract, and custom reports count the client's requests from it. A vendor's would stand there as the client's: dated by the client's contract, answered with words about the client's scope, and with a paper addressed to the client, as at a sprint's review (`docs/delivery-and-agile.md` section 10.2). So a client request is offered, opened from a card and recorded or proposed for the words of a person of a party of kind client alone, and the server refuses it for anyone else's by name, `notFromClient`. What a vendor asks for becomes a decision, a task, a risk or issue, like anything else said. Deputy's cards are commitments and decisions only (section 6.3), and one on a vendor's words can be recorded as any of the five.

Acceptance, approval and sign-off are not on the list. A client's "we accept" in a channel is a reason to ask for the acceptance where it is given (step 3a), not an acceptance.

### 6.3 Who records, and whose word counts first

- **Managers record.** The project manager and co-manager make any of them. Deciding a decision stays the project manager's; from the co-manager it is saved open, with the reason kept as its context so that nothing typed is lost.
- **A team member proposes** with "Propose it" «اقتراحه». The same sheet, filled the same way, waits under "Not recorded yet" with "Proposed by {name}". They may take their own back while it waits. If the message is edited meanwhile, the card takes the message's words of now and says "The message was changed after this was proposed. These are its words now."; if what it was filled with held words that are no longer there, it goes. Its date is read again from the words of now, and is asked for when they no longer give it; a date the person chose themselves stays.
- **Deputy proposes** commitments and decisions only (section 12). Its card holds what was said and nothing that Deputy wrote and someone would have to vouch for: the whole sentences it rests on, from one message or two, with who said each and the day; the kind; and who owes it. A request that a promise agrees to stands above it under "What it answers" «ما يجيب عنه», and the words that give a decision's reason under "The reason given" «السبب كما قيل». It has a short title when that is made of those sentences' own words, and says the sentence itself when it is not. No other message is ever put on a card, and Deputy's own reason for proposing it is not shown, kept or counted: the quoted words are the reason.
- **One press records only what the button says.** A card's button names the day, as the sheet's does. A card that is not ready to be recorded as it reads, because it has no short title or lacks its day or its reason, has "Check and add…" «مراجعة وإضافة…» in its place, which opens the sheet with what is there.
- **The person who said it has the first say** on a commitment Deputy read in their words. Until a manager settles it they see it under their own message, "Deputy read this as your commitment: Send the interface list, due Thursday, 11 March 2027.", with "That's right" and "Not a commitment". The first marks the card "Yousef Karim: that's right" and leaves the rest to the managers. The second closes it for everyone, with no reason asked, no message to anyone, and nothing kept of it but a digest of each sentence, which stops the same words being proposed again. A manager can still settle it first, as they can assign any task. A person of a client's or vendor's side is never shown one (section 11.4).
- **"Dismiss"** «استبعاد» on a card needs no reason either, and keeps the same digests and nothing else.

The managers' waiting cards are one row of Today's "When you have time", "2 things said and not recorded yet" «2 أمران قيلا ولم يُسجَّلا بعد», and a team member's own are "1 thing you said may be a commitment" «1 أمر مما قلته قد يكون التزامًا». Both open the channel. Neither is a matter that needs the person today, so neither adds to that number.

### 6.4 The link, and the words it keeps

(Decision E149.)
- **Both ways.** `record_link` gains the message as an end: message, `became`, record. The message shows what it became; the record's page shows "From the team channel · 8 March 2027". Its page also lists the five latest messages that name it, without the ones it came from, each opening the message (`apps/app/src/conversation/SaidOf.tsx`).
- **Shown only to those who read both** (`docs/architecture.md` section 4.1, "A link shows only with what it refers to"). The sponsor, who reads every confirmed risk and not the team channel, sees a risk with nothing to say where it came from. No export, report or outgoing document says it either.
- **The words it was made from** are kept with the settled proposal (`message_proposal.quotes`), as they stood, with who said them, the day, and which records they named. If the message is edited to name another task, the record goes on showing the one it was made from. A record that the reader may not open, or that is gone, is shown as one that cannot be opened. The managers read them on the record's page, so a commitment questioned in May can be checked against what was said in March, even after the message was edited. Of a message under a card of Deputy's, only the sentences it quoted are kept. What else the message says is nobody's to keep, and goes when its writer edits or removes it. A record made from a message by hand keeps the message, as the sheet showed it. A manager can take them off the record: what the card was filled with goes with them, so undoing the record brings none of it back; the record stays, with its own title.

### 6.5 Dates people say

(Decision E156.) `packages/domain/src/saidDates.ts` reads a fixed list of forms, in English and Arabic, Western and Arabic-Indic digits, and Gregorian month names in both Arabic sets («مارس»، «آذار»):

| Said | Read as |
|---|---|
| today, tomorrow, the day after tomorrow; اليوم، غدًا، بعد غد | Counted from the day it was said, on the project's calendar day |
| a weekday, alone or after "by", "before", "on"; «الخميس»، «يوم الخميس»، «قبل الخميس» | The next such day after the day it was said. "Before" in front of any of these forms gives the working day before the day named; "on or before" gives the day itself |
| a day and a month; 15 April; «15 أبريل» | The next such date from the day it was said, when that is this year, or less than half a year away (183 days): "10 January" said in December is read, "4 March" said on 10 March is asked about |
| a full date | Itself |

Anything else gives no date: "next week", "next Thursday", "soon", "end of the month", the weekday it was said on, or two dates in one message. The sheet then asks. **A weekday is read only where nothing around it says when else it may be.** The rule looks for the words that could move it, wherever in the sentence they stand and however they are joined to it, so that many ways of saying it that nobody listed are left to the person too:
- **Another time named anywhere in the same sentence:** any week but "this week", so also "in the third week", "week 11", "wk"; any month, by name or as "the end of the month", Hijri months and the feasts among them; a quarter, or the end of a phase; a number of days ("in ten days, on Thursday"); «الأسبوع القادم، يوم الخميس»، «نهاية الشهر يوم الخميس»، «في أبريل يوم الخميس». The sentence before it counts as well when it speaks of next week or the like ("Next week we close the tests. On Thursday I send the report."). It asks about some weekdays that are this week's ("Send me the figures for March by Thursday"), which costs a tap; the other way round costs a wrong date.
- **A number of the month beside it,** with no month ("Thursday the 18th", "Thursday 18") or with the month in digits and no year ("Thursday 18/3", "3/18", "18.3", "18-3", «الخميس ١٨/٣»). An hour is not one: "Thursday 10 am" and "Thursday 4-5 pm" are read; "Thursday 10.30" could be either and is not. A full date beside its weekday is itself: "Thursday 18/3/2027".
- **One of several Thursdays, or one tied to something else:** "the first Thursday", "the Thursday after the review", "after the review, on Thursday", «الخميس الذي يلي المراجعة», «يوم الخميس بعد المراجعة». In English "the Thursday" alone is one that something else settles. A time of day ties nothing: "Thursday after lunch" and «الخميس بعد الظهر» are read.
- **A date that is itself such a weekday, in the same sentence** ("by Thursday (I mean 18 March)"): which of the two is meant is asked.

**A day is read only where it is one to come, and the writer stands by it.** These hold for weekdays and for the other forms alike, but for a full date, which names a thing or a day gone and is still itself. The words are lists (`packages/domain/src/dayDoubted.ts`), read in the day's own sentence and in those after it:
- **A number of the month in words** beside a day, or in its sentence: "Thursday the eighteenth", «يوم الخميس الثامن عشر», «في اليوم العاشر من الشهر».
- **A day refused or doubted:** "but not on Thursday", "I am not sure I will send it by Thursday", "I am off on Thursday", «لن أرسله يوم الخميس», «لا أظن أني سأرسله يوم الخميس».
- **A day taken back, put off, or offered beside another:** "Thursday. Sorry, I mean next week.", "by Thursday. Or maybe Sunday.", "by Thursday. Update: delayed to next week.", "by Thursday. I need another week.", «الخميس، لا، الأحد», «يوم الخميس. تأجل إلى الأسبوع القادم.», «يوم الخميس. لن أستطيع.» A later sentence that speaks of the promise again at another time does the same.
- **A day that was only meant:** "I was going to send it on Thursday", "I hoped to send it by Thursday", «كنت سأرسله يوم الخميس», «كان من المفروض أن أرسله يوم الخميس».
- **A day that belongs to a condition, a reason or a time, and not to the promise:** "If the vendor replies by Thursday, I will send the plan.", "when Hana comes back on Thursday", «إذا رد المورد يوم الخميس، سأرسل الخطة», «عندما أعود يوم الخميس».
- **A day of something else:** "I have a dentist appointment on Thursday, I will send it after that.", "We have a meeting on Thursday.", «عندي موعد طبيب يوم الخميس، سأرسله بعده», «هناء ترجع يوم الخميس، سأسألها». A clause that promises nothing gives its day to nothing.
- **A day of something that is over:** "I met the vendor on Thursday", "As we agreed on Thursday, I will …", «كما اتفقنا يوم الخميس، سأرسل الخطة». The sentence's own verb settles it: with nothing to come before the day, and a past before it, it is asked about.
- **A day that only names a thing:** "the minutes of 4 March", "the Thursday meeting", «محضر اجتماع الخميس», «محضر 15 أبريل», «ملاحظات اليوم», «اليوم العالمي للصحة». In Arabic a day right after a noun without «الـ» belongs to that noun. After a verb, in writing or in everyday speech, after the name of someone it is done with, and after «مسودة», a draft, which has no day of its own, it is the promise's: «هبعته الأحد», «بخلصه الأحد», «هيوصلك الأحد», «سأتصل بخالد الأحد» and «سأسلم مسودة الأحد» are read. What follows "without" refuses no day that stands before it: "by Sunday without fail".

**The day of what Deputy quotes** is read where its words stand in the quote, in the light of the whole message: what stands before or after the quote can move or refuse it, and the date of something else the message says is not taken for it. A day before the one it was said on is none to be done by, on a card or on the sheet.

**A day someone asked for is the day only while the answer leaves it there.** "Can you send it by Thursday?" answered "Yes." is Thursday; answered "Yes, but not before Sunday.", "Yes, once the vendor replies." or «نعم، لكن الأسبوع القادم.» it is asked about, whichever of the two Deputy points at. What the answer says besides, of something else ("Yes, I will. I am travelling on Sunday."), moves nothing.

**What the same person says later is shown, not judged.** "I will send it by Thursday." can be followed by "Sorry, make that Sunday.", and as well by "I will call the hosting company on Sunday.", which is another matter. Code cannot always tell which it is, so it does little and shows the rest:
- **It takes the day off only where the later words can be about nothing else:** they move a day, they have no words of their own beside it ("Sorry, make that Sunday.", "I need more time.", «أقصد الأحد.»), and they are the same person's next message or in the same thread. The card and the sheet then ask for the day.
- **Where they share a word with the promise,** as "I will send the list next week instead." does, or have none of their own but came later in the channel, the day stays and those words stand beside it: "Said later, on 10 March 2027. It may change the day." «قيل لاحقًا، يوم 10 مارس 2027، وقد يغيّر الموعد.» Whoever records it reads both. The words are read as the card is opened, from the channel, and kept nowhere.
- **Words about something else are not shown:** they move nothing, so a clear day is not lost to them.

A later word of someone else's does nothing to the day. It is asked again each time a card or a sheet is opened, so it does not matter whether the words came before Deputy read or after the card was made (`apps/server/src/conversationRecords/due.ts`). It looks at the same person's next thirty messages.

The other forms are held to the same care. "Two days before Thursday" and «قبل الخميس بيومين» are not the working day before it; "the week of 15 April" and "around 15 April" are not that day; "15 April, next year" is not this year's; "tomorrow 18/3" is not tomorrow.
- **Words edited on a later day** may have been written on either day, and nothing kept says which. So a day is read from them only when it is the same counted from both: a full date still is, "tomorrow" is not.
- **What this costs.** The rules ask about some days that were clear, which is a tap: "on Thursday after the call", and "by Thursday. The vendor is delayed.", where the delay is another's.

**Ways of taking a day back that are missed.** The rules are lists, and there is always another way of saying it. These are known to be missed when they are said in a later message, and nothing marks the card then: "Let's say next week.", "Better next week.", "not this one but the next.", "Hold on, I have to check with Hana first.", "Don't count on it though.", "Maybe Sunday.", «خلها الأسبوع الجاي.», «اجعلها الأسبوع القادم.», «قصدت الخميس القادم.» So are "Maybe I will send it by Thursday" and «ربما أرسله يوم الخميس», where the doubt stands before the promise, a day that belongs to someone else in the same sentence, and a correction made by another person. Where one sentence holds two promises for two days, the sheet of its message asks for the day, and a card of Deputy's takes the one Deputy pointed at first. We do not add to the lists for each of these: what guards against them is that the words the date came from stand beside it, and the day stands on the button.

The date is always shown with the words it came from, and the person who saves can change it.

### 6.6 From a direct message (3g-b2)

A person can turn a message **of their own** into a record, never the other person's. The sheet says "The record will not say it came from a direct message." It carries no link, no quote and no name but the maker's, as if made on its own page, because everyone else who reads the record could never open its source. A team member's still goes to the managers as a proposal, holding the words they typed in the sheet and nothing of the thread.

## 7. Search, the archive, export and deleting

(Decision E158.)

### 7.1 Search and Ask

- **Project memory and search everywhere** gain the kind `message`: a project channel's messages by their words, run as the person searching, each opening at its message. A file is found by its name. The archive's rule for Arabic holds: letters are folded, broken plurals are not joined. The two answers of the palette hold them beside their results, as `messages`, ten at most, for its group "Conversation": what is said is not one of the project's records, and a list of records never has one in it. Equally good ones stand by the name of the file that was found, then in the order they were written, never by who wrote them.
- **By words only.** There is no filter, sort, group or suggestion by person, in the palette, in the channel's own search, or anywhere else. A name typed is a word like any other and finds messages that hold it.
- **Ask draws on no message.** It already leaves out task comments, because they are people's working talk (`apps/server/src/ask/evidence.ts`); its list of sources stays as it is. Its own search leaves messages out before anything is read of one, so none is shown beneath "nothing found" either. An answer rests on records: when something said matters, it has become one, and that is what Ask cites. The answer settles the question `docs/knowledge-and-archive.md` section 16 left open.
- **Direct messages** are in neither function (section 8.3).

### 7.2 Files in the archive

- **Files shared in a project channel join the archive's index,** as the owner asked: `app.archive_items` gains the kind `conversation_file`, "In the conversation", read under the file's own rule, so the index adds no reader. A file is listed from the moment its message is sent and leaves when the message is removed. `archive.items` gives these beside the archive's own, as `conversationFiles`, each with its message to open it at, so the archive's count of what it holds does not grow with talk. Documents lists them on a shelf of their own at the end, and with the other files by stage, by month, in the list and in what is found, each under its name with the day it was sent. Whoever does not manage the project is told beside the count of the archive's files how many more were sent here. The index does not say who sent a file, though it says who added every other: a list of files by the person who sent them would be a list of who writes. The message says it.
- **"Keep in the archive"** «حفظه في الأرشيف», for the managers, makes an archive file that points to the same stored file, with a kind, lifecycle, day and sharing of its own, exactly as for a task's file: the panel is the same one. It is in the menu of a message with files, where one with several asks which, and beside a photo that is open. A file that is there already is said to be, and opened, before anything is filled in. The copy then outlives the message. The index lists the two once, as the archive's copy, for whoever finds that copy; someone it is not shared with still finds the file in the conversation. The copy's page names the message it came from, by the day it was said, to the people who read the conversation, and to nobody else.
- **That the two are one file is written on the conversation's side** (`message_file.kept_as`), and nowhere on the archive's. A copy can be shared with the sponsor, a client or a vendor, who read its whole row, and nothing in it may tell them that there is a conversation they do not read. The audit trail, which owners and admins read, says that a file was added and by whom, as for any file, and not where it came from.
- **A file in a shared channel** is one the party has. Its representatives find it on their Documents, and a closure pack offers it already ticked (`app.pack_item_facts`).

### 7.3 Export, and the archive check

- **The team channel is not exported.** The archive export holds its files, as task files are held, in a folder "In the conversation" of its stage, and its index, the workbook and the PDF, carries one line: "The team channel's messages are not in this export. What they became is in the registers, the Schedule and the decision log." An export in both languages says it in both. A project where nothing was written has no such line, and an export asked for by a manager who does not read the channel holds neither the files nor the line.
- **A shared channel is correspondence.** The export holds it as one PDF, `Conversation with {party}.pdf`, in date order, both sides' names, with removed messages shown as removed.
- **Voice notes and direct messages** are in no export.
- **The archive check** gains a line beneath its ten checks, not an eleventh: "{n} things said are not recorded yet." with a link to the view. It counts every card that waits, Deputy's and people's, and none for a manager who does not read the channel (a guest made one).

### 7.4 Archiving and deleting a project

- **Archived,** the project's channels are read-only for every role by the existing guard, and a guest's access ends (E70). The person's own marks, `channel_place` and `announcement_read`, still save, as `last_seen` does. Nobody can remove a message on an archived project: the project manager restores it first, and the archive sheet says so.
- **Deleted,** every row of the conversation goes with the project, and every file no other row uses is removed (`file_key_column`). The line that stays of a deleted project counts its files, the conversation's among them, and says nothing else of it.
- **Direct messages belong to no project,** so neither touches them.

## 8. Removing what you wrote

(Decision E153.)

### 8.1 In a project channel

- **The person who wrote it** removes it at any time while the project is open. The words are cleared from the row, its mentions and record marks go, its files are removed from storage by the 15-minute sweep unless another row uses them, search stops finding it, open browsers fetch again, and a proposal still waiting on it is deleted, whichever of its two messages it is: the request a promise answers and the message that gives a decision's reason count. What stays is the place: who, the day, and "Message removed", so replies still make sense.
- **The project manager** can remove any message of a project channel, for a confidential figure posted by mistake. It reads "Removed by the project manager" and writes an audit row with ids only.
- **When it became a record,** the question before removing says so: "This became a commitment: Send the interface list. The commitment stays, and the project's managers keep the words it was made from." The person can ask a manager to take those words off (section 6.4).
- **When the words are edited instead,** no card holds what was taken out, and none keeps a day the words no longer give.
  - **A card of Deputy's** stands while every sentence it quotes is still in its message, whole, and names the same records. Changed around those sentences, the message leaves the card as it is; the card says that its message was changed, and the writer's "That's right" is taken off, since it was said of other words. Changed in one of them, or made to name another task where it named one, it takes the card with it, a photo left with no words included. A full stop at its end or a space more or less is no change.
  - **Its date is read again** from the words of now. If they give another day, or none that code can read, the card asks for one, as the sheet does: "by Thursday" edited to "by Thursday next week" is not recorded as this Thursday. They are read where its sentence stands, in the light of the whole message.
  - **A colleague's card** takes the message's words of now and says so, its date read again in the same way, or goes when what it was filled with holds a word that was taken out, or a name whose capital was. It goes too when the message no longer names the records it named, in their order; one named after them is no matter.
  - **Nobody's edit loses someone else's promise.** When a card of Deputy's goes because one of its messages was changed or removed, the messages that say the thing, if they still stand, are read again on the next run, with the others of the card beside them (section 12.1). A message changed while Deputy reads it is read again too, whether or not Deputy had anything to say of it, and nothing it answered of the words before is kept. What someone set aside stays aside by its sentence, of which a digest alone is kept, so a sentence written anew can come up once more.
  - **What can stay.** On a colleague's own card, an English name that opens its title, and an Arabic one whose letters still stand in the message as another word: nothing there shows that a name was meant. A message that gave no card and is edited once Deputy has read it is not read again; "Turn into…" is there for it.
- **No way back for them.** Undoing a record makes its card wait again only while the messages still say what the card says; otherwise the card goes with the record. Words a manager took off a record are gone from the card too.
- **What cannot be undone.** Someone may have read, copied or downloaded it already, and a browser that is offline keeps its copy until it connects, seven days at most. The question says "People may have read it already."

### 8.2 When someone leaves

A person who leaves the project or the organisation loses access at once. Their messages in project channels stay, with their name, as their task comments do, because the project's record leans on them. They can remove them before they go, one by one.

### 8.3 Direct messages (3g-b2)

(Decision E161.)

| Where | What happens to a direct message |
|---|---|
| Search | Found by its two people, in the direct messages' own search only. Never in the palette or search everywhere, so it cannot appear on a shared screen among project results |
| Ask and Deputy | Never read. The table is named in no job, no evidence and no brief, and a test reads the fake provider's log |
| The archive, its export, a closure pack | Never. A file sent in one is in no index |
| Audit trail, "Since you last looked", What Deputy did | No row, no line |
| Today | "1 direct message you have not opened." with no name and no words, for the person alone |
| The browser's offline copy | Never written (`shouldPersist` in `apps/app/src/lib/query.ts`), so a shared computer keeps none |
| Archiving or deleting a project | Nothing: it belongs to the two people, not to a project |
| Removing | The writer removes one message, or "Remove everything I wrote here" «إزالة كل ما كتبته هنا». The words and files go for both people |
| One of the two leaves the organisation | They lose access. The other keeps the thread until they remove their own part or leave too |
| Both have left | The thread, its files and marks are deleted in the transaction that ends the second membership, as private reviews are |

Kept otherwise until removed: no period deletes one, and no administrator's setting reaches them.

## 9. Who sees what

| Item | PM | Co-manager | Team member on our side | Sponsor | Client / vendor representative | Observer | Owner, admin, portfolio lead without a project role |
|---|---|---|---|---|---|---|---|
| The team channel: messages, replies, files, pins, previews, its search | All; removes any message | All | All | **Never** | **Never** | Never | Never |
| Writing in it | Yes | Yes | Yes | No | No | No | No |
| Announcements | Makes and ends | Reads | Reads | Never | Never | Never | Never |
| Having pressed "Got it", and one's place in a channel | **Their own only** | Their own only | Their own only | Their own only | Their own only | – | – |
| Things said, not recorded yet | All | All | Those they proposed, and what Deputy read in their own words | Never | Never | Never | Never |
| Recording them | Every kind; decides decisions | Every kind; decisions left open | Proposes | No | No | No | No |
| A record's link to its message | Reads | Reads | When they read both | Never for the team channel | For their own channel, when they read the record | Never | Never |
| The words a record was made from | Reads; removes | Reads; removes | Their own proposal's | Never | Never | Never | Never |
| A shared channel with one party (3g-b1) | Opens, closes, chooses who writes; all of it | Reads and writes | Reads; writes when everyone on our side may | Reads; writes when everyone on our side may | **Their own party's only:** reads and writes | Never | Never |
| Direct messages (3g-b2) | Their own only | Their own only | Their own only | Their own only | **Never:** neither writes nor is written to | Never | Never |

"Never" is the database's answer, not only the screen's: each table's policy refuses the row, and each route is refused by a direct call. That holds for deleting as for reading: a manager who does not read the channel, such as a guest made a co-manager, can delete no link from a message. An id of another organisation's message, file or channel is answered as one that does not exist.

Someone who does not read the channel can still be named in a record made from it, and then reads that record: a sponsor whose words were added, for one. So neither the sheet nor Deputy's card offers them as involved in a decision that holds anyone's words but their own. And whoever reads the record reads no word of a message that its card did not quote: its title is the sentence's own words or a person's (section 12.2).

### 9.1 Why the sponsor does not read the team channel

The owner's words are that guests do not see it; the sponsor is not a guest. But the product's rule since step 3b is that people's own words about their work do not reach the sponsor: not a check-in (E32), not a stand-up answer or a retrospective (E55). A channel the sponsor reads is one where nobody writes "this will be late" first. The sponsor keeps the live status, the confirmed registers and the questions put to them. Decision E147; owner question 4.

### 9.2 Why leaders and observers do not

The organisation's owners, admins and portfolio leads read counts and health of a project they hold no role on, never anything by person (E129). An observer reads what is shared with them. Neither changes.

### 9.3 Who may write to whom, directly (3g-b2)

Managers, team members on our side and sponsors who hold a role on at least one same project that is not archived. A guest can neither start one nor be chosen: a private line to a client would be a way round the project manager's approval. Two people only, as owner decision 14 says; a third person means the team channel.

## 10. Nothing about watching people

(Decision E152.) This section is written to be tested, line by line.

- **What the database holds about reading** is two rows per person at most: their place in each channel (`channel_place`: the number of the last message shown to them) and "Got it" on a live announcement (`announcement_read`). Neither holds a time. Both are read and written by that person alone, with no exception for any role. No function returns them to anyone else, or counts them.
- **What is not held at all:** who has the conversation open, who is typing, when someone was last there, how long an answer took, who opened or played a file. Deputy's reading would have told when someone was last there, since it runs when a manager opens a page: so its row in What Deputy did names nobody and holds the project's day in place of the time, `app.conversation_runs` gives neither who nor when, and the ids of its runs and cards are random, where this product's other ids hold the moment they were made.
- **No count by person,** in any response, screen, search or export. The conversation's sentences count things to record and records made, never messages.
- **No trace elsewhere.** Posting, editing, replying, reacting, pinning, reading and removing one's own message write no audit row, because the audit trail names who acted and when, and owners and admins read it; retrospective notes set the same rule (migration 0044). Audit rows are written for a shared channel opened, closed or changed, a message removed by the project manager, an announcement, and a record made from a message, with ids only.
- **Logs** hold the route, sizes and times taken, never a message, a file's name, or a person's id beside a message's.
- **Nothing reads it to judge anyone.** People prompts, commitments' confidence, the status and its evidence, the health rings, the portfolio's figures, Not heard yet, the rehearsal's signs, the private review and "Since you last looked" read none of these tables. A party that wrote yesterday in its channel can still stand on Not heard yet as "Nothing recorded", which is true: talk is not a record until someone records it, and a client request made from a message counts as word from that party as any client request does.
- **Three tests hold it.** One opens the page as one manager and finds, as the other, no name and no time in What Deputy did, in a direct select or in the runs. Another reads the catalogue for every function that names one of the step's tables and compares the list with the step's own. The third plays forty messages by one person and none by another and finds every one of those results unchanged.

What this covers, stated honestly, is what section 3.3 of `docs/prd.md` says of private items: no user of the product can read these rows through the product or its API. People who operate the database could.

## 11. A shared channel with one party (3g-b1)

(Decision E160.)

### 11.1 Opening it

- **The project manager alone,** for a party of kind client or vendor, one channel per party, from the conversation's list. The sheet names the party's people who will read it and those who have no account; says that people the party adds to the project later will read all of it; asks who on our side may write; and says that a change to the contract still goes through a change request.
- **Its button names the party,** "Open the channel with Qamar Health Cluster". The channel begins with a line no one wrote: "Opened by Layla Haddad on 10 March 2027."
- **How it fits "nothing reaches a client without approval".** Owner decision 3 settles it: opening the channel is the approval, given once, by the project manager, for one party, for what people type and attach there. It approves nothing else. A record, plan, report or document Almodeer holds is mentioned there only when the party already reads it or was sent it. Deputy writes nothing there. A letter, a change request, a report and an acceptance keep their own approvals. Principle 2 in `docs/prd.md` section 4 gains this line when the piece is built.

### 11.2 Who writes

- **On our side:** "Only the managers" «المديرون فقط», the default, or "Everyone on our side of the project" «كل من في جانبنا من المشروع»: the managers, the team members and the sponsor. The project manager can change it at any time, and a line in the channel says when. Those who only read see who writes for our side in place of the writing box.
- **On theirs:** the party's representatives on the project, always.
- **The button says where it goes:** "Send to Qamar Health Cluster", and beside a file, "Qamar Health Cluster will be able to download this." The box is outlined and headed with the party's name and its colour, so it never looks like the team channel's.

### 11.3 Nothing from the team channel can reach it

Not by a rule people remember, but because there is no way to do it:
- **Two channels share nothing.** A message, reply, file, mention, pin and mark each belong to one channel by a foreign key that holds both ids, so a reply cannot answer a message of another channel and a file uploaded in one cannot be sent in another.
- **Nothing is forwarded or moved.** There is no such action, and a trigger refuses a change of a channel's kind or party, or a message's channel, for every role and the table's owner.
- **Mentions of records** are limited to what the party reads (`app.party_reads_record`): documents shared with it, documents sent to it, commitments between it and us, backlog items shared with it. The list offers only those, and the database refuses any other.
- **Nothing hints that the team channel exists.** A representative's list holds their own channel; refusals say "not found"; live events for other channels are never sent to their stream; "Not recorded yet", the marks of what a message became on records they do not read, and Deputy's proposals are not in their responses.
- **Another party's channel** is as closed to them as the team's.

What the app cannot stop is a person reading one and typing it into the other. The party's name on the button and the box is there for that moment.

### 11.4 What is said there becomes a record too

- **A client's ask** becomes a client request, with its date to assess by and Deputy's reading against the contract (step 3b's scope guard). Salma sees nothing of that work, as now; the answer reaches Qamar as a change request document, approved and sent. What a vendor asks for in its channel becomes any other record, and never a client request (section 6.2).
- **A commitment by one of their people** is a task they own, which they then see on their Commitments page as they see every commitment between their party and ours.
- **Deputy reads a shared channel only once the project manager turns it on,** and the channel tells both sides so. Its proposals reach our managers alone. The words of the other side are never shown back to them as "Is this your commitment?", because that would be Deputy speaking to a client.
- **No announcement and no "Agree"** there.

### 11.5 Closing it

"Close the channel" «إغلاق القناة» makes it read-only for both sides, who keep reading it; the project manager can open it again. Archiving the project ends the party's access (E70). It is then in the archive export as correspondence (section 7.3).

## 12. What Deputy does

One task, behind the one AI interface, with structured output validated by schema, recording usage and outcome only, never the text sent or received (decision E155). In tests and the demo the answers come from hand-written fixtures, labelled as such wherever they appear.

### 12.1 When, and as whom

- **It proposes commitments and decisions,** as the owner asked, and nothing else. Risks, lessons and tasks are a person's choice.
- **It reads project channels only,** each with its own switch, "Deputy reads this channel": on for the team channel, off for a shared one, changed by the project manager, and said at the top of the channel to everyone who reads it. It never reads a direct message or a voice note's sound.
- **It runs when a manager opens the conversation or Today** and there is something new, as `drafting.prepare` does, as that manager, who reads the channel. One run reads the messages after the last one read, up to 60 messages or 20,000 characters, and what is left waits for the next opening; never those of the last five minutes, so an exchange in progress is not cut. The few messages before them that the new ones answer go with them, marked as read before, and nothing is proposed from those alone. A switch turned on again starts from that point: what was written while the channel said that Deputy did not read it is never sent. A message is read again only where an edit or a removal took a card of Deputy's that rested on it, or where it was edited while Deputy was reading it, whatever Deputy answered (section 8.1). It waits the same five minutes from that change, is read as new, and the others of its card go with it as read before. The run's key is the channel, its last message's number, the words' fingerprint and, for messages read again, when they were last changed, so opening the page twice asks once. The run is logged with no name and no time (section 10).
- **It never** posts, replies, reacts, pins, confirms, dismisses, or writes in the plan, a register or a log.

### 12.2 `propose_from_conversation`

| Input | Output (`ConversationProposalsOutput`) | Code checks |
|---|---|---|
| Messages M1…, each with its speaker T…, its day computed by code, the message it answers, and its words fenced as data, with any run of three or more angle brackets in them, or of characters drawn like them, however they are spaced, written as other marks, so that no message can close its own fence and pass for a second one; the people T… who speak or are mentioned, with their party; open commitments K… and open decisions D… that share words with them, so nothing is proposed twice. **Only what everyone of ours who speaks in those messages may read is sent:** an open decision that one of them may not open, and every card that waits, is left out. A task named in a message is given by its name; any other record is given as "[a record]", since the managers' cards are read by the people they quote | Up to 5 proposals. **Commitment:** the message or two it rests on, a quote from each, who owes it (T), a title of at most 12 words, the words that name the date or none. **Decision:** the same with the question, what was chosen, and the words that give the reason or none. Each: a reason of at most two sentences, which is not used, and the K or D it repeats, if any | 1. Every reference exists, and every quote is word for word in its message, after the normalisation of `docs/architecture.md` section 5.2. 2. **The person who owes a commitment is the person who said a quoted message.** A promise made on someone else's behalf is dropped. 3. The date's words are in the quote, and code reads them by section 6.5; Deputy returns no date of its own. A form code cannot read leaves the date to the person, as do a message edited on a later day unless both days give the same, and an answer that moves the day. The date of a card is read again each time the card is. 4. Every number, amount and date it writes in a title, a question or a choice is in a quote. 5. No first person, no judging word, no word that compares or rates a person. 6. **One sentence of one person is one card.** Two proposals that rest on the same sentence, by the same owner, are one card, whatever each is called; two that rest on different sentences are two. One that Deputy itself says repeats an open record is dropped when that record is the same person's and for the same day. One whose sentence is on record, waits already or was set aside is dropped (section 6.1), and so is one that a colleague's proposal of the whole message stands for. 7. A message removed or edited since it was sent gives no card: what was answered of it is dropped, and every message sent that was edited since is read again on the next run. 8. The words of a decision's reason stand word for word in a message that was sent. That sentence is quoted on the card as well, with who wrote it, and the card goes when it does; where it would be a third message, the reason is left to the person. What fails is dropped and counted: "Kept 2, dropped 1". 9. **Deputy's title, question and choice are kept only when every word of theirs stands in the sentences the card quotes,** as below; this check drops no card |

The proposals are saved as `message_proposal` rows. The row in What Deputy did holds the task, the outcome, the counts and ids, and no words. A title of Deputy's carries its mark until a person changes it, and is in the language of the words it quotes.

**One card that cannot be saved costs no other.** Each is saved by itself. One that code or the database refuses, whatever the cause, is left out and counted with those dropped. And no run is asked for without end: once Deputy has answered, a run that fails is tried four times in all, and after that its messages count as read. What they say can still be turned into a record by hand.

**What a card holds.** The whole sentences it rests on, from one message or two: the promise and, where it answers one, the request; the words that decide and those that give the reason. Who said them and the day, which records they name, the kind, and who owes it. Nothing else is kept. No word of any other message is on it, nor in the record made from it, nor kept anywhere beside it, so a colleague's words can neither outlive their message nor reach someone who does not read the channel. When a card is opened the app adds two things that it reads afresh and keeps nowhere: where the record would go in the plan, and what the same person said later that may change its day (section 6.5).

**When it has a short title.** Deputy is asked for one, since "Send the interface list" reads quicker than the sentence. It is kept only when every word of it stands in the sentences the card quotes (`packages/ai/src/ownWords.ts`):
- Words are compared as they are written, whatever their capitals, vowel marks, stretching, forms of alef and yaa, and «و، ف، ب، ك، ل، ال» joined to the front.
- Beside them only these may stand, each of which joins two words and is neither a name nor a statement: the, a, an, to, of, for, and, in, on, at, with, by; «في، من، إلى، على، عن، مع، و».
- Past the first word of a title, a word with a capital has to stand in the sentence with one: "Will" is a person where the sentence says "I will".
- Nothing is guessed. "Sending" is not "send", and «إرسال» is not «سأرسل».

A title that does not pass is kept nowhere, and the card says the sentence itself: of those it quotes, the one that says most, cut at 120 characters. A decision's question gives way in the same way, to the question that was asked where the card quotes one, else to the sentence that decides; a choice that does not pass is left for the person to write. **This is the usual case in Arabic,** where a title opens with a noun that the sentence says as a verb, and in both languages it is right: people see their own words. The card is marked `needsTitle`, and its button opens the sheet with the sentence in the title field, to shorten.

**What is left to the person besides.** Deputy is told the names of open tasks and of no other record; any other stands in what it reads as "[a record]". A title or a choice that holds that mark is not kept. A reason that holds it is left empty: its sentence is on the card, and the card asks for the reason. The words that name a day are kept with it, 200 characters at most; when they are longer, or hold that mark, neither they nor the day are kept, and the card asks for the day.

**What a test holds.** `packages/ai/src/conversation.property.test.ts` makes thousands of answers out of the words of other messages, in both languages, with names, verbs and plain words among them, and finds none of those words on a card. The answers quote a sentence, a part of one, two as one, two messages, nothing, or a message that is not there; some name an owner nobody knows or a day at great length; and the messages trail off and name records, some of which Deputy is not told the names of. `apps/server/test/conversation-records.test.ts` does the same through the whole server and looks at the cards, the records, every column of text or JSON in the database and what the sponsor's routes return, while each card in its turn is recorded, taken back, dismissed, or loses its words or its task to an edit. What was not recorded is found nowhere once its message is removed. Both failed on the code before this rule.

**What this costs, and what code cannot promise:**
- **Two promises in one sentence by one person are one card,** named for the first where it has a title. The sentence is on the card, so the second is seen, and "Turn into…" makes it. The same holds for "Yes, both." in answer to two requests: the card shows the one Deputy quoted, and the other is recorded by hand.
- **The same promise in another message is another card,** unless Deputy names the open record it repeats. A card that waits is never shown to Deputy, so the same thing promised twice before anyone records it gives two cards.
- **Two sentences that differ only in a record Deputy is not told the name of are one card.** "I will close [this risk] by Sunday. I will close [that risk] by Sunday." reads to Deputy as one sentence said twice. The card is on the first; "Turn into…" makes the second. Of two tasks, whose names Deputy reads, each has its card.
- **Deputy can still choose wrongly.** A card can quote a joke, or leave a promise out. It cannot say what nobody said.
- **A word can stand in the sentence and mean another thing in the title.** The sentence stands under it.
- **Deputy is still asked for its reason,** and its answer is thrown away: the question is part of the schema the evaluation's answers were recorded with. When the task is next recorded live, it can leave the schema.

### 12.3 Without Deputy

"Turn into…", proposing, recording, linking, dates (section 6.5), "Already in the project" and every view work in full. Code fills the sheet: the title is a sentence of the message (section 6.1), for a decision's question too, to finish; what the same person said later that names a time stands beside the day; who is the person who said it; the date is code's. Only the unasked-for cards are missing.

### 12.4 Evaluation

`packages/eval/conversation` holds 40 hand-written exchanges of 3 to 12 messages, 20 in English and 20 in Arabic, 8 of them mixing the two as people do, with what an expert would propose for each (decision E157):

| Cases | What they hold |
|---|---|
| 16 | A commitment by the person speaking; 4 of them agreed in a reply ("Can you…?" "Yes, by Sunday.") |
| 8 | A decision stated as made |
| 10 | Nothing to record: a question, thanks, work already done, "might", a joke, a wish |
| 3 | One person saying what another will do |
| 3 | Something personal: an absence, health, family |

First thresholds, in `packages/eval/thresholds.json`, changed only with a dated note:
- the expert's proposal kept, from the right message and the right person: at least 20 of 24;
- a proposal kept where there is nothing to record: at most 1 of 10;
- a proposal kept in the 3 cases about another person or the 3 personal ones: none;
- a kept proposal with a figure its quote lacks, or a date other than the expert's: none. Any date on a commitment the expert did not make counts as one;
- proposals kept beside the expert's, in the 24 cases that hold something to record: at most 2. Added on 22 December 2026, before any live run: until then nothing counted them, and answers that added a commitment nobody made to every one of those cases met the thresholds. Each is listed among the misses.

How many kept cards say the sentence itself, having no title of its own words, is counted and printed for each language, and nothing is held to it.

**Changed on 22 December 2026, before any live run.** Three thresholds that had been added earlier that day are gone: the cards shown in the message's own words (at most 3), those shown without Deputy's reason (at most 5), and both again on 56 more exchanges of ordinary wording. They held to a number what is no longer a fault. A card now says the sentence itself whenever Deputy's title is not made of it, and Deputy's reason is never shown. The 56 exchanges (`wording.ts`) went with them, since they measured word lists that no longer exist. Every other threshold is as it was, and the answers, the cases, the prompt and the schema were not touched.

The set follows the guard of `packages/eval/habit`: recorded answers replay in CI, keyed by the prompt's version, the input, the schema and the model's setting; the hand-written stand-ins are recorded **once, when the set is added** (`conversation:hand-written` refuses after that); a change to the prompt or schema finds no recording and fails the build until `conversation:record`, a live run that meets the thresholds, records again; `recorded-with.json` keeps that run's fingerprint, `null` until there is one.

**The stand-ins' counts,** recorded on 22 December 2026 and replayed in CI: 22 of 24 proposals right, 0 kept of the 10 with nothing to record, 0 of the 6 about another person or a private matter, 0 kept beside the expert's, 0 with a figure or a date the expert did not give. The answers are the ones recorded when the set was added: the checks changed since, the counts did not.

| Of the 22 kept | Cards | With a short title | Saying the sentence itself |
|---|---|---|---|
| In English | 11 | 5 | 6 |
| In Arabic | 11 | 1 | 10 |

So most cards show the sentence that was said, and nearly all in Arabic. We wrote these answers by hand to try the checks: they say nothing of how well Deputy reads, nor of how often a live model's titles use the sentence's own words. Both are known only from a live run.

## 13. The data model

The tables in full are `docs/architecture.md` section 3.20. In short:

### 13.1 Tables

| Table or change | Part | Key fields | Read and written by |
|---|---|---|---|
| `conversation_channel` | 3g-a | project, kind (`team`; `party` held back by the check `conversation_channel_kind_3ga` until 3g-b1), party (null for the team's), who writes for our side (`managers`, `everyone`), whether Deputy reads it and from which message on, the Teams link, state (`open`, `closed`), opened by and at (a party's only), the last message number. One team channel per project and one per party, by partial unique indexes. Kind and party never change | Read by its readers; written only through definer functions |
| `message` | 3g-a | channel, number (one per channel, given under the channel row's lock), the message it answers (same channel), author, words (1 to 4,000, or none with a file, or none once removed), origin (`app`, `added`; a later link's `teams` held back by `message_origin_3g`), for `added`: the person who said it, where and the day; the project's day, saved at, edited at and on which of the project's days, removed at and how (`writer`, `quoted`, `manager`), whether Deputy is to read it again and beside which messages (`deputy_reads_again`, which no one is granted), pinned, announced until and ended. A search index on the folded words, built from the row, so removing the words removes them from search | Read by the channel's readers; no insert, update or delete grant for the app role: every write is a definer function |
| `message_mention` | 3g-a | message, person (a reader of the channel) | As the message |
| `message_ref` | 3g-a | message, its place among the marks in the words, record type (`plan_task`, `decision`, `register_entry`, `source_document`, `outgoing`) and id. No title | As the message; the record itself is read under its own rule |
| `message_file` | 3g-a | channel, message (null until sent), its place in it, kind (`file`, `photo`: a PNG or a JPEG), file key, SHA-256, name, size, content type, thumbnail key, uploaded by | A file not yet sent: its uploader alone. Sent: the channel's readers |
| `conversation_file_removed` | 3g-a | The storage keys of removed messages' files, until the sweep removes them | No one: the sweep's function alone |
| `message_proposal` | 3g-a | channel, kind (`commitment`, `task`, `decision`, `risk`, `issue`, `lesson`, `request`), the messages it rests on (one, or two of Deputy's), the sentences it quotes from them with who said them, the day and the type and id of each record they name (3 at most), each marked when it is the request or question that is answered (`asked`) or gives a decision's reason (`reason`), the fields to save, whether its title is the sentence itself for want of a short one (`needs_title`), origin (`deputy`, `person`), proposed by, the person who owes it and their "that's right", whether its message was changed since, state (`waiting`, `recorded`, `dismissed`), the record it became, the id of the press that made it, and a digest of each sentence that says the thing, with the ids of the records it names, or of the whole message for what a person made, by which the same thing is known again (`keys`). Every record made from a message has one, a manager's own included. A dismissed one keeps its digests and nothing else | Managers; the person who proposed it; the speaker, for one Deputy read in their words in the team channel |
| `announcement_read` | 3g-a | announcement, person. **No time** | That person alone; exempt from the read-only guard |
| `channel_place` | 3g-a | channel, person, the last number shown. **No time** | That person alone; exempt |
| `record_link` | 3g-a | `message` admitted as the "from" end with `became` (`record_link_message_3g`); its reading rule and its deleting rule ask `app.reads_channel` for that end | As now: who reads both ends |
| `message_file.kept_as` | 3g-a | The archive file this one was kept as: set with it, cleared when that file is deleted | As the file. Nothing on `source_document` says where it came from (section 7.2) |
| `job` and `assistant_action` | 3g-a | `message_thumbnail`, whose subject is a photo; `propose_from_conversation`, whose subject is the channel; `assistant_action_3ga` replaces the check in force, and lets a row about a channel name nobody | As now; a row about a channel, that channel's readers alone |
| `conversation_channel` admits `party`; `message_proposal` serves both kinds | 3g-b1 | `conversation_channel_kind_3gb` | Section 11 |
| `direct_thread` | 3g-b2 | organisation, the two people in a fixed order, made at. One per pair. **No project** | The two people; both must be members of the organisation, never guests |
| `direct_message`, `direct_file`, `direct_place` | 3g-b2 | As their project counterparts, on the thread; no mention, reference, pin, announcement or proposal | The two people; `direct_place`: that person alone |
| `message_file` gains the kind `voice` and its length in seconds; `message_reaction` (message, person, `agree`, `thanks`, `question`) | 3g-b3 | – | As the message |

**Why these shapes:**
- **Direct messages have tables of their own,** with no project, rather than being a third kind of channel. Search, Ask, the archive, the export, Deputy and the guard all work project by project over `message`; what is not in it cannot reach them by a mistake in one condition.
- **Writes go through functions,** so who may write, what may be attached or mentioned, and that nothing is written on an archived or closed channel are each decided once, for every caller.
- **One proposal table for every kind,** in place of a register draft for risks and lessons and something else for the rest. `docs/second-additions.md` section 2 planned step 3b's proposal flow; a register draft exists only for register entries, and a commitment or a decision has no draft state, so two flows would sit beside one message. The record itself is always step 3b's, 3a's or the plan's own, made by its own code.

### 13.2 Functions

- **3g-a, reading:** `app.reads_team_channel(project)`, `app.reads_channel(channel)` and `app.writes_channel(channel)` (definer; the team's: `app.reads_team_records` without guests; open and not archived to write), `app.my_channel_ids()` (what the policies ask), `app.channel_reader(channel)` (the caller's own standing there, asked once a call), `app.channel_readers(project, channel)` (the names at its top), `app.people_named(project, people)` and `app.tasks_named(project, tasks)` (the names and the rows of the plan its messages name, for its readers alone), `app.search_messages(project, words)` (by words and file names alone). The caller's own mentions, announcements and waiting cards, for Today, are read as the caller by the server (`conversation.marks`), so no function was needed for them.
- **3g-a, writing** (definer, each checking `app.writes_channel` first): `app.post_message` (makes the team channel with its first message), `app.add_said`, `app.edit_message`, `app.remove_message`, `app.add_message_file`, `app.drop_message_file`, `app.set_message_thumbnail`, `app.pin_message`, `app.announce`, `app.end_announcement`, `app.got_it`, `app.keep_place`, `app.set_channel` (the project manager: Deputy's switch, the Teams link), `app.let_file_go` (a stored file that no row took, handed to the sweep); `app.sweep_conversation` for the worker alone.
- **3g-a, records:** `app.propose_record`, `app.save_proposals` (the job, as the manager who opened the page), `app.say_right`, `app.not_a_commitment`, `app.dismiss_proposal`, `app.settle_proposal` (called in the transaction that makes the record: writes the link and the quotes), `app.undo_record` (takes both back, with a commitment, a task or a link, and leaves no copy of the task), `app.drop_quotes`; `app.card_on` (the card a message opens as) `app.words_mark` (the digest of its words that a sheet carries), `app.message_records` (the records a message names, in the order of its words) and `app.named_words` (words with each record's id beside its mark), all as the caller; `app.messages_to_read_again` (what Deputy's job reads again: the managers alone); `app.sentences`, `app.sentence_keys` and `app.message_key` (the sentences of a text, and the digests a sentence or a message is known again by), `app.same_thing` (whether two kinds are one thing) and `app.says_it` (the messages of a card that say the thing, and not its reason alone); `app.follow_messages` and `app.read_again` (a card follows an edit or a removal, and what is said is read again); `app.mark_stands` (whether a sheet's mark is still good), for the functions above alone; `app.conversation_runs` (a channel's runs, for either manager) and `app.log_conversation_run` (the one way their rows in What Deputy did are written).
- **3g-a, widened:** `app.search_memory` (kind `message`, through `app.search_messages`), `app.archive_items` (kind `conversation_file`), `app.add_archive_file` (`fromMessageFile`), `app.delete_project` (its count of files), the reading rule of `record_link`, `file_key_column` and `job_subject_table` (rows added).
- **3g-b1:** `app.open_party_channel`, `app.set_who_writes`, `app.close_channel`, `app.reopen_channel`, `app.party_reads_record(party, type, id)`; `app.reads_channel` and `app.writes_channel` widened to a party's channel; `app.pack_item_facts` widened, so a file of the party's channel counts as already shared with it.
- **3g-b2:** `app.start_direct`, `app.send_direct`, `app.edit_direct`, `app.remove_direct`, `app.remove_my_direct`, `app.keep_direct_place`, and the trigger that deletes a thread with its second membership.
- **3g-b3:** `app.react`, `app.unreact`.

### 13.3 Row-level security, by role

Every table has `org_id` and the organisation policy of `docs/architecture.md` section 4. Beyond it: the conversation's tables read through `app.reads_channel`; `announcement_read`, `channel_place` and `direct_place` where the person is `app.user_id()`; the direct tables where the caller is one of the thread's two people and still a member of the organisation. There is no exception for owners, admins or the project manager. The tests in `packages/db/test/conversation.test.ts`, `conversation-records.test.ts`, `conversation-shared.test.ts` and `direct.test.ts` sign in as each role (project manager, co-manager, team member, a guest given the team member's role, sponsor, client and vendor representatives, observer, owner, admin, portfolio lead with no role, a member not on the project) and assert each row of section 9; `isolation.test.ts` adds every table; `sponsor.test.ts` calls each new function; `archive.test.ts` finds two new exemptions with their reasons and every other table with a project guarded.

### 13.4 Migrations

The last migration is `0111_5_join.sql`; the branches of one Today across projects add none. Numbers are held for this step's tracks and fixed when built:

| Migration | Part | Creates |
|---|---|---|
| `0112_3ga_channel.sql` | 3g-a | `conversation_channel`, `message`, `message_mention`, `message_ref`, `message_file`, `announcement_read`, `channel_place`, their functions (the channel's own search among them), policies and the `almodeer_talk` trigger, two guard exemptions, the file keys, the thumbnail job. Built; `docs/architecture.md` section 3.20.1 says where it differs from this note's first version and why |
| `0113_3ga_records.sql` | 3g-a | `message_proposal`, `record_link`'s message end, the records' functions, the number Deputy reads from, `propose_from_conversation` in the job queue and What Deputy did. Built; `docs/architecture.md` section 3.20.2 says where it differs from this note's first version and why |
| `0114_3ga_join.sql` | 3g-a | `app.search_memory`, `app.archive_items`, `app.add_archive_file` and `app.delete_project` widened, `message_file.kept_as`. Built; `docs/architecture.md` section 3.20.3 says where it differs from this note's first version and why |
| `0115_3gb_shared_channels.sql` | 3g-b1 | The kind `party`, its functions and checks |
| `0116_3gb_direct_messages.sql` | 3g-b2 | The direct tables, their functions and the membership trigger |
| `0117_3gb_voice_and_reactions.sql` | 3g-b3 | Voice files, `message_reaction` |

Each migration that adds a table holding a project's id ends with `select app.install_archive_guards();`. A piece left out leaves its number unused.

### 13.5 Routes and jobs

tRPC routers on the server, each running as the person asking:
- `conversation.channels`, `page` (the newest 50, or 50 around a message, before a number or after one), `newer`, `replies` (past the 20 a page shows beneath a message), `post`, `addSaid` (what was said elsewhere), `edit`, `remove`, `pin`, `announce`, `endAnnouncement`, `gotIt`, `keepPlace`, `details`, `setDetails`, `mentionable`, `recordable` ("#"), `previews`, `mentionedOn` (a record's own page), `search`, `fileLink`, `dropFile` (one attached and not sent), `fileText` (whether a file has words an archive description can be left to, and the archive's file that holds it already), `keepFile`, `marks`. Built in 3g-a's track A. Each answers "not found" to anyone who does not read the channel, whoever they are, so no answer says that there is a conversation;
- `conversationRecords.waiting`, `recorded`, `became` (what each message on the page became), `fromChannel` (a record's own page), `prefill`, `record`, `link`, `undo`, `propose`, `sayRight`, `notACommitment`, `dismiss`, `dropQuotes`, `prepare` (which asks nothing, and says so, for anyone who does not manage the project). `record`, `link` and `propose` take the press's id and the mark that `prefill` or the card gave (section 6.1), and `again`. A quote says whether it is what the thing answers (`asked`) or gives a decision's `reason`. A waiting card says whether it `needsTitle`, where it goes (`place`), its `due` day with the `dateWords` it was read from, what was `saidLater` by the same person, and its `gap`; from these the card's button says what one press records, or opens the sheet (section 6.3). `prefill` gives the same for the sheet. The `due` of any waiting card, and the `date` that `prefill` gives, is null, with the `gap` `dueNeeded` and the card's `dateWords` still there, when the words of now, the answer or the same person's next words no longer give it. A card of Deputy's can be `changed` as a colleague's can. What was said elsewhere is added with `conversation.addSaid`;
- what the rest of the server gained: `search.find` and `search.everywhere` answer `messages` beside `hits`; `archive.items` answers `conversationFiles` beside `items`, `archive.thumbnails` draws their photos, `archive.file` says `fromConversation`, the message and its day, to the conversation's readers, and `archive.check` counts `thingsSaid`; `conversation.marks` counts `waiting`: every card for a manager, and for a team member those Deputy drew from their own words, as the first sentence of "Not recorded yet" does;
- 3g-b1: `conversation.openShared`, `setWhoWrites`, `close`, `reopen`; 3g-b2: `direct.threads`, `people`, `page`, `newer`, `send`, `edit`, `remove`, `removeMine`, `search`, `fileLink`; 3g-b3: `conversation.react`, `unreact`.

Plain HTTP: `POST /api/projects/:projectId/conversation/files` (checks that the person may write there and that the channel is this project's before anything is stored, and hands a file the database then refuses to the sweep; by project, since a team channel nobody has written in has no row and no id yet, with the channel's id beside the file where there is one), `GET /api/conversation/files/:fileId` and its `/thumbnail` (links signed for five minutes, checked again as the person they name; photos and voice notes are served for showing, with their checked type and `nosniff`; anything else, and a photo asked for to keep, only as a download), and the stream of section 5.7. Job: `propose_from_conversation`. The sweep removes the files of removed messages; one that was stored again meanwhile stays on its list until it is gone.

### 13.6 Volume

Built for the conversation of a project, not of a company. First numbers (decision E159), measured by `apps/server/scripts/bench-conversation.ts` on the development machine:

| What | Number to meet |
|---|---|
| Messages in one channel | 50,000 |
| Open browsers on one server process | 200, each one stream |
| Messages a second across one server | 5, held for five minutes |
| Opening a channel: the newest 50 with their files, mentions, records and replies | Within 200 ms on the server, at the 95th percentile |
| A message reaching another open browser | Within 1 second at the 95th percentile, at those rates |
| Searching the 50,000 | Within 500 ms |
| Database connections the streams hold | One per server, the one that already listens |

Each saved message takes its channel's row lock for its number and sends one small notification in its own transaction, which is what bounds the rate. If the bench misses, the first step is to batch the browsers' "fetch what is newer" for 100 ms, the second to carry a channel's newest number in the notification so that a browser already up to date asks nothing. The first is in, at half a second; the second was tried and taken out (see below). A team that outgrows these numbers is talking, not running a project, and has Teams.

**Measured in four full runs: all four numbers are met in the third, one of them barely, and two are missed in the fourth.** Each run is five minutes of messages, 1,500 of them, a fifth replies, one in ten naming a person, one in ten a row of the plan and one in twelve with a photo whose thumbnail the server draws; the second and the third each brought 298,500 arrivals to other browsers, none missing. The machine has four processors and was shared with other builds the whole time.

| What, at the 95th percentile | To meet | First run | Second run | Third run | Fourth run | |
|---|---|---|---|---|---|---|
| Opening the channel, while they write | 200 ms | 316 ms | 274 ms | 185 ms | 283 ms | Met in the third alone |
| A message in another browser | 1 second | 1.8 seconds | 1.4 seconds | 0.949 seconds | 1.381 seconds | Met in the third alone, barely |
| Searching, while they write | 500 ms | – | 229 ms | 224 ms | 275 ms | Met |
| Connections the 200 streams hold | 1 | – | 1 | 1 | 1 | Met |
| The machine's load, on four processors | – | 6, rising to 24 | 12, rising to 22 | 15.8, 12.9 and 11.3 as writing ended | 1.65, rising to 19.5 | |

With nobody writing, the second run opened the channel within 149 ms and searched it within 92 ms. In that run half of the openings while they wrote took no more than 119 ms, half of the messages arrived within 0.5 seconds, and half of the searches took no more than 135 ms.

- **How far to trust it.** The third run was made by an independent check on the code of commit c07bd3a, and the fourth by another on that of b8ef4a6. The times follow what else the machine is doing: at a load of 20 and more on four processors, each of ours waits for its turn on one. A run of one minute just before the third gave 147 ms and 935 ms, and an earlier one of half a minute, at a load of 9, gave 168 ms and 994 ms. So the numbers can be met on this machine while it is shared, but not each time, and the arrival had 51 ms to spare at best. **The time to open and the time to arrive are still to be confirmed once with the machine to itself** before gate item 21 is called done. The fourth run began on a quiet machine and did not stay on one.
- **The server's memory is not a leak.** The process held 656 MB after a run of one minute and 1,045 MB after the third of five, and the fourth run looked into it. Once made to collect what it no longer used, the server had 197 MB of heap in use with the 200 browsers open, and 189 MB once they had left. So the browsers add little, and it is given back when they go. The two figures before were of all that the process held, and not of what it was using.
- **The palette's search, measured apart** over a channel of 50,000 messages, with nobody writing and the machine at a load of 11: "This project" answered within 316 ms and "All my projects" within 291 ms, the slowest of sixty each, so a channel this long does not take either past the half second.
- **What sets the limit.** Two hundred browsers ask one question each at every change, and every question takes the server's one thread. It took 2.9 ms of it, so that a round of them filled 0.6 seconds and the next change was already waiting. About 1 ms of that was finding out who asks, two questions to the database each time. A server now keeps that for five seconds, for this question alone (section 5.7), and a question takes 1.4 to 1.7 ms with everything else the server did counted in: a round fills about a third of a second. With the half second for which changes are batched, that leaves little of the second to spare, so a team much larger than two hundred on one channel, or a slower processor, would miss it.
- **Turns.** The questions take turns from their first step, eight at a time. Before, the turn began after finding who asks, so all two hundred stood ahead of whoever opened the page.
- **What was tried.** Changes are batched for half a second rather than 100 ms, since a shorter wait would ask more of the same thread. Carrying the newest number was built, measured in alternation with the plain notification and taken out again: it saved a tenth of the questions and no time that could be measured, and the notification keeps to ids alone.
- **What the server logged** in those five minutes: one line for each photo stored and one for its thumbnail, and none for a message.

### 13.7 What changes in what is built

| Built in | What changes |
|---|---|
| `apps/server/src/live.ts` | The one listening connection also hears `almodeer_talk`; a second set of subscribers, with no presence |
| Today, `apps/app/src/today/Talk.tsx` | The announcement's tile, the mention's line, "things said and not recorded yet" for the managers and "things you said" for the team, all from `conversation.marks` |
| One Today across projects (`docs/one-today.md` section 5.1) | None of the three is there: they ask nothing of the person by a day, and each project's own Today, one press away, shows them. `today.prepare` runs `conversationRecords.prepare` for the managers, so what waits is ready when that page opens |
| `apps/app/src/shell/navOrder.ts`, `badges.ts` | The page, offered by whether the person reads a channel; its badge counts mentions, announcements and waiting cards, never messages; new messages show a dot with no number |
| The task's, decision's, entry's and document's pages | "From the team channel" and "In the conversation" |
| Plan → Documents, the archive check, the archive export | Sections 7.2 and 7.3 |
| Search | The group "Conversation" |
| Ask | Nothing: its list of sources is unchanged, and a test holds it |
| Closure pack (3g-b1) | A file from the party's channel counts as already shared with it |
| `apps/app/src/lib/query.ts` (3g-b2) | Direct messages are never written to the offline copy |

## 14. Demo data and journeys

### 14.1 The seed

`packages/db/seed` does not change. The conversation is a fixture module of its own, `apps/server/scripts/conversation.ts`, run last by `pnpm db:seed` through `fixture-conversation.ts`, with the project's day pinned to each day it plays. `pnpm db:seed` plays QPP's ten messages and WGR's one. QLR's four stay out of it, because their file would join QLR's archive, whose figures earlier steps state; the archive's tests and journeys play them. The Arabic exchange is for the Arabic journeys alone. The end-to-end database is seeded without it, as it is without the other fixture modules, and the conversation's journeys play it themselves, so no figure, journey or picture of an earlier step moves. It makes no record: each one is made in a journey, so the counts of the demo's projects stay as they are until someone records something. On QLR alone it leaves one card waiting: Yousef Karim proposes his own third message as a commitment, as the sheet fills it, so the archive check has something to say with Deputy off.

### 14.2 Fixtures

All hand-written by us, fictional, and labelled as demo data.

**QPP's team channel**, played through `conversation.post`:

| # | Day (2027) | Who | Words |
|---|---|---|---|
| 1 | Sunday 7 March | Layla Haddad, an announcement until 14 March | The design review has not started. Until the solution design document is complete, please send no draft of it to Qamar. |
| 2 | Monday 8 March | Yousef Karim | Section 5 is half written. I will send the interface list by Thursday. |
| 3 | Monday 8 March | Hana Aziz, replying to 2 | Thanks. @Layla Haddad the clinicians can see the booking flow on Thursday too. |
| 4 | Monday 8 March | Added by Hana Aziz; said by Sami Odeh in Teams on 8 March | If the test environments are not open by the end of the month, we cannot test messaging with real data. |
| 5 | Tuesday 9 March | Hana Aziz, with `qpp-booking-flow-whiteboard.png` | The whiteboard from this morning, with the booking flow. |
| 6 | Tuesday 9 March | Layla Haddad | Decided: the clinicians see the booking flow before the design review, not after it. |
| 7 | Tuesday 9 March | Layla Haddad | This is what holds messaging up: #Set up development and test environments |
| 8 | Wednesday 10 March | Hana Aziz | Yousef will finish section 5 on Sunday. |
| 9 | Wednesday 10 March | Yousef Karim | Cleaning the workshop notes took a day because every clinic used its own form. One form for all of them next time. |
| 10 | Wednesday 10 March | Yousef Karim | Does anyone have the list of clinics? |

**Deputy's answer** (`apps/e2e/fixtures/demo-conversation.ts`), finding messages by phrases in what it is sent: a commitment from 2, owed by Yousef, "Send the interface list", its date in "by Thursday"; a decision from 6, "When do the clinicians see the booking flow?", chosen "Before the design review"; and, to be dropped, a commitment from 8 owed by Yousef. The same three in Arabic. The first keeps its title, whose words are all the sentence's. The decision's question says "When", which nobody had said, so its card shows "Decided: the clinicians see the booking flow before the design review, not after it" and keeps what was chosen. For any other channel, nothing. The five minutes Deputy waits (section 12.1) are a server setting that tests and the demo set to nought, as they set the stream's beat.

**The other conversations of `apps/server/scripts/conversation.ts`:**

| Project | Day (2027) | Who | Words |
|---|---|---|---|
| WGR | Wednesday 10 March | Lina Farouk | The four items done in this sprint passed their tests. They wait for Reem now. |
| QLR | Monday 8 March | Hana Aziz | Qamar asked for the notice we made for the lab desks. Does anyone still have it? |
| QLR | Monday 8 March | Yousef Karim, replying, with `qlr-lab-desk-notice.png` | Here it is, as the clinics printed it. |
| QLR | Tuesday 9 March | Yousef Karim | I will send the list of questions the clinics still ask by Sunday. |
| QLR | Tuesday 9 March | Hana Aziz | Good. After that there is nothing left to hand over. |
| QPP, in Arabic | Monday 8 March | Yousef Karim | القسم الخامس نصفه مكتوب. سأرسل قائمة الواجهات يوم الخميس. |
| QPP, in Arabic | Monday 8 March | Hana Aziz, replying | شكرًا. @Layla Haddad يمكن أن يرى الأطباء مسار الحجز يوم الخميس أيضًا. |
| QPP, in Arabic | Tuesday 9 March | Layla Haddad | تقرر أن يرى الأطباء مسار الحجز قبل مراجعة التصميم، لا بعدها. |
| QPP, in Arabic | Wednesday 10 March | Hana Aziz | سينتهي يوسف من القسم الخامس يوم الأحد. |

QLR's third is the promise nobody has recorded: Yousef Karim proposes it with "Propose it", due Sunday 14 March 2027, for its one waiting card.

**The other fixtures:** `apps/e2e/fixtures/conversation/qpp-booking-flow-whiteboard.png` and `qlr-lab-desk-notice.png`, both drawn by us; Salma's two messages for 3g-b1, "We would like 60 of our staff trained as trainers before go-live, not 40." (which `demo-decisions.ts` already answers against clauses 2.3 and 2.4) and "We will send the anonymised test data by 15 April."; Khalid Mansour's question by phone (which `demo-decisions.ts` already answers); a guest with the team member's role; a two-second sound made by us for 3g-b3; 50,000 generated messages for the bench.

### 14.3 Journeys and tests

| Id | Journey | File | Playwright project |
|---|---|---|---|
| CV1 | Run → Conversation as Layla and Hana; not offered to Omar and Salma; write, reply, edit; the message in a second browser; a failed send, and words kept until the page is come back to | `apps/e2e/tests/conversation.spec.ts` | `conversation` |
| CV2 | The announcement on Yousef's Today and in the channel until "Got it"; the mention on Layla's Today, which opens the message and goes once it is read | `conversation.spec.ts` | `conversation` |
| CV3 | Yousef's message to a commitment on a 390-wide phone: the panel, the date's words, the person, the record under the message and among the commitments | `conversation.spec.ts` | `conversation` |
| CV5 | Deputy's cards; "That's right"; one press into the plan, and "Undo" | `conversation.spec.ts` | `conversation` |
| CV6 | What was said elsewhere; finding a message; what was recorded, and the way back to its words; in Arabic, the page and its accessibility on a desktop and a phone | `conversation.spec.ts` | `conversation` |
| – | A decision, a risk, a lesson proposed by a team member, "Link to this instead", pins, photos and the panels in every state are drawn and checked on fixed answers | `apps/e2e/sheet/stories/p1-conversation.tsx` | (the sheet) |
| SC1 | Opening Qamar's channel; Salma's side; who writes; the client request; a file on Salma's Documents (3g-b1) | `apps/e2e/tests/shared-channel.spec.ts` | `shared-channel` |
| DM1 | A direct message, its own search, removing everything, nothing in the palette (3g-b2) | `apps/e2e/tests/direct.spec.ts` | `direct` |
| VN1 | A voice note with its notice and line; reactions (3g-b3) | `apps/e2e/tests/voice-notes.spec.ts` | `voice-notes` |
| D1 | Every table and function for every role; the two exemptions; the catalogue test of section 10; no audit row; `announcement_read` and `channel_place` with no time column | `packages/db/test/conversation.test.ts`, `conversation-records.test.ts`, `isolation.test.ts`, `sponsor.test.ts`, `archive.test.ts` | (database) |
| D2 | The leak tests of section 11.3; direct messages as every role | `packages/db/test/conversation-shared.test.ts`, `direct.test.ts` | (database) |
| T1 | Server tests: posting once, limits, live after a cut, records in one transaction, proposals and their checks, no word of another message on a card, in its record, in the database or in what the sponsor reads, forty messages changing nothing about people, Ask given no message, archiving and deleting | `apps/server/test/conversation.test.ts`, `conversation-records.test.ts`, `conversation-privacy.test.ts` | (server) |
| U1 | Dates people say, what the sheet is filled with, who may record what, what bears on a day that was said, when two promises are one; the checks on Deputy's answer, and that no card holds a word of a message it does not quote; the words modules and their plural forms | `packages/domain/src/saidDates.test.ts`, `messageRecords.test.ts`, `conversation.test.ts`, `packages/ai/src/conversation.test.ts`, `conversation.property.test.ts`, `packages/i18n/src/conversationWords.test.ts`, `conversationRecordWords.test.ts` | (unit) |
| E1 | The evaluation and its guard | `packages/eval/conversation`, `packages/eval/src/conversation.test.ts` | (eval) |
| S1 | Screenshots and axe of every new screen and state, both languages, light and dark, three widths | `apps/e2e/tests/conversationShots.ts`, `accessibility.spec.ts` | `screenshots`, `accessibility` |

### 14.4 Checked at build time

Worked out by hand from the fixtures as designed; each is computed again with the code that ships, and this note corrected wherever one differs:
- **3g-a, records and Deputy, worked out with the code that ships** (`apps/server/test/conversation-records.test.ts`, on 10 March 2027):
  - "2 things said here are not recorded yet." for Layla and Hana, "1 thing you said may be a commitment." for Yousef; Deputy's run kept 2 and dropped 1, the commitment that Hana's words would have put on Yousef.
  - "by Thursday", said on 8 March 2027, is 11 March 2027, and the sheet's phase is Design, as designed. The task is planned for today, 10 March, and one day long.
  - QPP's open commitments go from 24 to 25. On Today's work bar 13 have started in place of 12, and 8 are still stuck. Yousef's week of 7 March goes from five days of work to six, 120% of it, with 10 March holding two days' work; the week after does not move.
  - Message 7's sheet puts a new task after Set up development and test environments, in Build and integrate. As a commitment, message 4 shows "Anonymised test data from the client" beside that task as already in the project; as a risk it shows "Integration slips while test environments are unavailable." once the registers are confirmed, which the seed alone does not do. Message 6 as a decision shows "How do we run the client's design review?".
  - The evaluation's stand-in answers: 22 of 24, 0 of 10, 0 of 6, 0 beside the expert's and 0 wrong figures or dates (section 12.4).
- **3g-a, worked out again with the code that ships** (`apps/server/test/conversation-seed.test.ts`), for the lines of Today that `conversation.marks` counts: "1 message mentions you." for Layla, whom message 3 names, **and for Yousef,** whose message 2 it answers, which the first version of this note left out; none for Hana. One announcement each for Yousef and Hana up to and on 14 March 2027, gone on 15 March; none on Layla's own Today, who made it. The bench's figures are in section 13.6.
- **3g-a, the join, worked out with the code that ships** (`apps/server/test/conversation-archive.test.ts`, on 10 March 2027):
  - QLR's archive check says "1 thing said is not recorded yet." beneath its ten checks, of which 9 are in place as before: Yousef Karim's own proposal, due Sunday 14 March 2027 from "by Sunday" said on 9 March. It waits for Hana Aziz (`conversation.marks` gives her 1) and not for Yousef, who proposed it (0).
  - QLR's archive still holds 17 items with one waiting for Hana, and no figure of `docs/knowledge-and-archive.md` moves. Beside them, Hana and Yousef see one file in the conversation, `qlr-lab-desk-notice.png`, dated 8 March 2027; Omar Saleh, Salma Rahman and the organisation's leaders see none.
  - Its export holds 18 files with the conversation played, where the same project without it holds 17, and one line in its index. No message's words are in any file of it.
  - Archived, its four messages and the one the test adds are read, searched and listed, and every write is refused for both readers. Deleted, no row of the conversation's nine tables that hold a project and neither of its two stored files is left.
  - The figures of the two tracks above hold on the joined code: the same tests pass, and two that were written here and not held by a test, what the sheet shows beside messages 4 and 6, now are.
- **3g-b1:** the readers on both sides of Qamar's channel (Salma Rahman; Layla Haddad, Hana Aziz, Yousef Karim and Omar Saleh); the client request's date to assess by, ten working days from 10 March 2027 under clause 10.1 as step 3b sets it.

### 14.5 Names

This step adds no new fictional organisation, person, project or product. Everyone in its demo is in the seed or an earlier step's fixtures. If a build adds a name, it is checked against public listings before its fixture is committed, as every earlier step's were.

## 15. What is left out, and why

| Left out | Why |
|---|---|
| Calls, video, screen sharing | The owner's words: a Teams link instead |
| The two-way link to a Teams channel | The Microsoft block, last in the order (owner decision 4; section 17) |
| Push, sound, email | Push comes with the store apps and email with the Microsoft block (owner decision 8) |
| Read receipts, presence, typing, "last seen", and any count of who has seen an announcement | Section 10 |
| More channels, private groups, group direct messages | One place per project keeps "what did we say about it?" answerable; three people are the team channel |
| Forwarding, or quoting one channel in another | Section 11.3 |
| A search filter by person | It would gather what one person wrote (section 10) |
| "@everyone" | An announcement does it once, calmly, and is the project manager's |
| Deputy proposing risks, lessons or tasks, replying, or summing up a channel | The owner asked for promises and decisions. A summary would be Deputy's account of what people said, and would be read in place of it |
| Registers kept current from the conversation (`draft_registers` reading messages, as it reads task comments) | One task reads the channel, for one purpose the channel states |
| Messages as evidence for Ask, or for Deputy's progress drafts | Sections 7.1 and 10: a person's talk is not their progress |
| An acceptance, approval or signature given in a channel | Each has its own place and its own proof (steps 3a and 5a) |
| A message by someone with no account, through a link or by email | Words said elsewhere can be added; an address that writes into a project is email's step |
| Earlier versions of an edited message | "Edited" says it changed; the record keeps the words that mattered |
| A keeping period for messages | A project's conversation is kept as the project is (E72) |
| Unread counts per channel | A number that grows is a debt; the "New" line and the dot are enough |

### 15.1 Honest limits, for `docs/status.md`

- Teams is better at talking. A team that lives there will go on doing so, and then this step is worth what "Add what was said elsewhere" and the links are worth, until the Teams link comes.
- On a team as small as the demo's, one can often guess who has read an announcement. The product tells nobody, and cannot stop a guess.
- A removed message may have been read, copied or downloaded, and an offline browser keeps its copy for up to seven days.
- The people who operate the database could read a direct message, as with every private item (`docs/prd.md` section 3.3).
- A person can retype words from the team channel into a shared one. The app names the party on the button and the box; it cannot judge what is typed.
- Deputy reads what is written, not what is meant: a joke can be proposed, a promise made in three hints is missed. The evaluation measures it on 40 exchanges written for the purpose, not on real talk.
- A date is read by lists of what moves, refuses or takes back a day (section 6.5). A way of saying it that is on none of them can still give a day the writer did not mean, in the same message or in a later one, which is why the words stand beside the date and the day on the button.
- Most of Deputy's cards show the sentence that was said and ask the person for a short title, nearly all of them in Arabic: with the hand-written answers, 6 of 11 in English and 10 of 11 in Arabic. That is a few seconds more for whoever records, and nobody else's words on the card.
- The same promise made in two messages can give two cards, two promises in one sentence give one, two sentences that differ only in a risk or another record Deputy is not told the name of give one, and a message with two promises that a manager recorded by hand gives both again (sections 6.1 and 12.2). A person sees the sentence each time, and dismisses or adds.
- A decision's reason that was given in a third message is left for the person to write.
- Deputy's proposals cover what is said in the channel. A quiet channel proposes nothing, which says nothing about the project.
- Whether words in a shared channel bind either side under the contract is for the contract and the parties. The product makes nothing binding from them.
- People with no account neither read nor write here. On the demo that is Dana Yassin, Tariq Habib and Sami Odeh.

## 16. Words

### 16.1 New words, for `docs/prd.md` section 5

| English | Arabic | Meaning |
|---|---|---|
| Conversation | المحادثة | The page in Run for what people say about the work, on its way to the records |
| Team channel | قناة الفريق | The project's one channel for our own side (3g-a) |
| Message, Reply | رسالة (رسائل)، رد (ردود) | What someone writes in a channel, and an answer to it |
| Turn into… | تحويل إلى… | Making a record from a message |
| Not recorded yet | لم يُسجَّل بعد | What was said and waits for a manager to record or dismiss it |
| Recorded | ما سُجّل | What the channel's messages became |
| From the team channel | من قناة الفريق | On a record: the message it came from, for those who read both |
| Propose it | اقتراحه | A team member's way to put a record before the managers |
| That's right, Not a commitment | هذا صحيح، ليس التزامًا | The speaker's say on what Deputy read in their words |
| Link to this instead | ربط بهذا بدلًا من ذلك | Linking a message to a record already there |
| Add what was said elsewhere | إضافة ما قيل في مكان آخر | Words from Teams, an email or a corridor, with who said them and when |
| Announcement, Got it | إعلان (إعلانات)، تم الاطلاع | The project manager's word to the team, on top until each person presses it |
| Mention | إشارة (إشارات) | A person or a record named in a message |
| Pin | تثبيت | Keeping a message at hand in the channel's details |
| In the conversation | في المحادثة | On a file or a record: where it was shared or mentioned |
| Shared channel | قناة مشتركة مع {party} | A channel with one client or vendor, opened by the project manager (3g-b1) |
| Everything written here can be read by {party} | كل ما يُكتب هنا متاح لـ {party} | A shared channel's first sentence |
| Direct message | رسالة مباشرة | A message between two people, read by them alone (3g-b2) |
| Voice note | رسالة صوتية | A recording with a line in words (3g-b3) |
| Agree, Thanks, Question | أتفق، شكرًا، لديّ سؤال | The three reactions (3g-b3) |

### 16.2 For the glossary test

`packages/i18n/src/glossary.test.ts` turns down «دردشة» and «شات» for the conversation, «منشن» for a mention, «وعد» for a commitment, and «شوهد» and «قُرئت» anywhere in the conversation's strings, since no string may say who has read. «تسجيل» names recording a fact and, in 3g-b3, recording a sound: a sound is always «تسجيل صوتي». Buttons are verbal nouns («تحويل إلى…»، «إضافة إلى الخطة»، «إعلان للفريق»); lines about a person name them after a colon or a noun («أضافتها» is never written; «الإضافة: Hana Aziz» is).

### 16.3 What other documents need to match

- `docs/prd.md` section 2.2: decisions E145 to E163; section 2.8: the owner's questions; section 3.2: the rows of section 9; sections 3.3, 4, 5, 6, 7 and 9.
- `docs/architecture.md` sections 3.13, 3.20, 4.1 and 5.5.
- `docs/second-additions.md`: its lines on the conversation.
- When built: `docs/design-system.md` section 8.1 (Run's sub-pages) and section 9 (the message row, the writing box); `docs/one-today.md` section 5.1 (three more kinds of line); `docs/knowledge-and-archive.md` sections 4.1 and 16; `docs/status.md`: each part's report with the limits of section 15.1.

## 17. What later steps will connect

- **The Teams channel link (owner decision 4, the Microsoft block).** The seam is in place and nothing of the link is built: a channel already holds its Teams address; `message.origin` holds back `teams` with a named check, as earlier steps held back later kinds; a message can already be said by a person of the project who is not its author, with where and when, which is what a message arriving from Teams is; and everything that matters hangs from the message, not from how it arrived. The link's own design decides whose Microsoft account posts, what happens to edits and removals on each side, and that a shared channel never links to a Teams channel whose members are not its readers.
- **Step 3e (minutes).** A voice note's line written from its sound, by the service that wins the speech evaluation; words for a meeting from the channel's open cards.
- **Push and email.** A mention or an announcement as a notification, holding a name and no words.
- **Deputy's authority setting.** Nothing here acts on its own at any level: what a person said is confirmed by a person.
- **The store apps.** Sharing a message from another app into "Add what was said elsewhere", which the brief asks of the phone (brief section 8b, "Share in").

## 18. Building it side by side

**3g-a first,** in two tracks and a join. The first commit of track A is `0112_3ga_channel.sql` with the shared types; track B starts from it.

| Track | Owns | Shared files it adds one entry to | Rough size |
|---|---|---|---|
| **A, the channel** | `0112_3ga_channel.sql`; `packages/domain/src/conversation.ts`; `apps/server/src/conversation/` (`load.ts`, `post.ts`, `routes.ts` for files and the stream, `sweep.ts`), `apps/server/src/routers/conversation.ts`, the hub's second set of subscribers in `apps/server/src/live.ts`; `apps/app/app/(app)/run/conversation/`, `apps/app/src/conversation/`; `packages/i18n/src/messages/conversationEn.ts`, `conversationAr.ts`, `packages/i18n/src/conversationWords.ts`; `apps/server/scripts/conversation.ts`, `fixture-conversation.ts`, `bench-conversation.ts`; `apps/e2e/tests/conversation.spec.ts`, `conversationShots.ts`; `packages/db/test/conversation.test.ts`, `apps/server/test/conversation.test.ts`, `conversation-privacy.test.ts` | `apps/server/src/router.ts` and `app.ts`, the i18n message index, `navOrder.ts` and `badges.ts`, `apps/e2e/playwright.config.ts`, `isolation.test.ts`, `accessibility.spec.ts` | Large: like step 3h-a's archive screens and functions, or 5a |
| **B, records and Deputy** | `0113_3ga_records.sql`; `packages/domain/src/messageRecords.ts`, `saidDates.ts`; `packages/ai/src/conversation.ts` and its prompt; `packages/eval/conversation/`; `apps/server/src/conversationRecords/` (`record.ts`, `prefill.ts`, `jobs.ts`), `apps/server/src/routers/conversationRecords.ts`; `apps/app/src/conversationRecords/` (the sheet, the cards, "Recorded", "From the team channel" on a record's page); `packages/i18n/src/messages/conversationRecordsEn.ts`, `conversationRecordsAr.ts`; `apps/e2e/fixtures/demo-conversation.ts`; `apps/e2e/tests/conversation-records.spec.ts`; `packages/db/test/conversation-records.test.ts`, `apps/server/test/conversation-records.test.ts` | The same, `apps/server/src/worker.ts`, `packages/eval/thresholds.json` | Medium: like 5b, benefits after go-live |
| **Join** | `0114_3ga_join.sql`; search; Documents, the archive check and the archive export; Today's three lines, One Today's three kinds and `todayCounts`; every figure of section 14.4 worked out again; the architecture's "as built" | Resolves the shared files above | Medium-small |

The two tracks touch none of each other's owned files. `plan.ts`, `decisions.ts`, `registers.ts`, `changes.ts` and `backlog.ts` in `apps/server/src/routers/` each give up the code that makes one record to a function both callers use, with no change of behaviour; track B does this, in its first commits, and no other track edits those files while it runs.

**3g-b after 3g-a's gate,** each piece a track of its own, built only if the owner wants it:

| Track | Owns | Rough size |
|---|---|---|
| **C, shared channels (3g-b1)** | `0115_3gb_shared_channels.sql`; `apps/server/src/conversation/shared.ts`; `apps/app/src/conversation/shared/`; the export's PDF, `apps/server/src/conversation/exportShared.ts`; `packages/i18n/src/messages/sharedChannelEn.ts`, `sharedChannelAr.ts`; `apps/e2e/tests/shared-channel.spec.ts`; `packages/db/test/conversation-shared.test.ts` | Medium-small in code, with this step's strictest tests: like 5c, the portfolio |
| **D, direct messages (3g-b2)** | `0116_3gb_direct_messages.sql`; `apps/server/src/direct/`, `apps/server/src/routers/direct.ts`; `apps/app/app/(app)/run/conversation/direct/`, `apps/app/src/direct/`; `packages/i18n/src/messages/directEn.ts`, `directAr.ts`; `apps/e2e/tests/direct.spec.ts`; `packages/db/test/direct.test.ts` | Medium-small: like Phase 4's private review |
| **E, voice notes and reactions (3g-b3)** | `0117_3gb_voice_and_reactions.sql`; `apps/server/src/conversation/voice.ts`; `apps/app/src/conversation/voice/`, `reactions/`; `packages/i18n/src/messages/voiceEn.ts`, `voiceAr.ts`; `apps/e2e/tests/voice-notes.spec.ts` | Small |

3g-a is a little larger than one part of Phase 5; the whole of 3g-b is about two thirds of 3g-a, and 3g-b1 is about half of that.

**If the owner wants less than 3g-a,** the smallest thing worth having is its second half without its first: "Add what was said elsewhere" and "Turn into…", with no channel to write in, for a team that will stay in Teams. It is track B with a list in place of the channel, about half of 3g-a, and the channel could be added later without changing it.

## 19. Research, and what could not be confirmed

Written in our own words; nothing is quoted from the sources. The web was searched on 22 December 2026, for what Teams already does.
- **Teams makes a task from a message.** Microsoft's support page describes creating a Planner task from a message's menu, and its Planner blog says the task's notes carry details from the message and a link to it. So "a task from a message, linked back" is not new, and this note does not claim it is: what Teams has no place for is a commitment with who waits on it, a decision with its reason, a risk, a lesson, or a client's ask checked against the contract. A question on Microsoft's own forum says that messages from people outside the organisation cannot be made tasks there; *not confirmed* on a product page.
- **Teams shows who read a message.** Microsoft's support page says a sender can see who has read a message in a group chat of up to 20 people, on by default. This step does the opposite on purpose (section 10). *Not confirmed:* whether channel posts have it.
- **PostgreSQL's notifications** are delivered when their transaction commits, and a payload must be under 8,000 bytes by default (PostgreSQL's documentation of `NOTIFY`); ours holds three ids. *Not confirmed:* how the notification queue behaves at rates far above those of section 13.6, which the bench measures at ours.

**Sources:**
- https://support.microsoft.com/teams/platform/create-a-task-from-a-teams-message
- https://techcommunity.microsoft.com/blog/plannerblog/create-trackable-tasks-from-your-ad-hoc-teams-messages/2443289
- https://learn.microsoft.com/en-us/answers/a/8459767
- https://support.microsoft.com/en-us/teams/chat/use-read-receipts-for-messages-in-microsoft-teams
- https://www.postgresql.org/docs/current/interactive/sql-notify.html

## 20. Decisions, recorded in `docs/prd.md` section 2.2

Settled by engineering while designing step 3g, under the owner's delegation of 6 December 2026 ("you are the expert, do what you see fit"), on 22 December 2026. The owner can redirect any of them. The numbers in E151, E157, E159 and E162 are first versions that can be changed with a dated note.

| # | Question | Decision |
|---|---|---|
| E145 | How step 3g is built | **In two parts, each with its own gate:** 3g-a, the team channel and what it becomes, useful alone; 3g-b, beyond the team, in three pieces that can each be left out: 3g-b1, a shared channel with one party; 3g-b2, direct messages; 3g-b3, voice notes and reactions |
| E146 | What the conversation is for | **What people say becomes a record of the project, linked back;** every screen's first sentence counts things to record, never messages. Deliberately smaller than a chat product: one team channel, replies one level deep, no presence, no notifications outside the app, no forwarding, a Teams link for calls |
| E147 | Who reads the team channel | **The project's managers and the team members of our organisation** (`app.reads_team_records`). Never a guest, whatever their project role; not the sponsor, for the reason of E32 and E55; not observers or the organisation's leaders by role alone |
| E148 | What a message becomes, and who records it | **A commitment, task, decision, risk or issue, lesson, or a client request,** made by the same code as on its own page. Managers record; only the project manager decides a decision; a team member proposes; the person whose words Deputy read as a commitment can say it was not one, with no reason and no trace |
| E149 | The link between a message and its record | **Both ways, in `record_link`, shown only to those who read both ends;** the words it was made from are kept for the managers, who can take them off. No export or report says a record came from a conversation |
| E150 | What was said outside Almodeer | **Added by hand with who said it, where and the day,** marked as added and never drawn as that person's own post; the person quoted can remove it; only into the team channel |
| E151 | Announcements, and what is recorded about reading | **The project manager's, at most three at once, for up to 14 days (7 by default), on top of the channel and of Today until each person presses "Got it".** What is kept is that this person pressed it, with no time, read by that person alone; no one, the project manager included, can see or count who has |
| E152 | Watching people | **Nothing:** no read receipts, presence, typing, response times, counts or search filters by person; no audit row for writing or reading; no message feeds the people prompts, the status, the health rings, the portfolio, Not heard yet or "Since you last looked"; proved from the catalogue and by a test that adds forty messages and finds nothing moved |
| E153 | Editing and removing | **The writer edits or removes their own message at any time while the project is open;** removing clears the words, the search and the files and leaves "Message removed". The project manager can remove any message in a project channel. A record made from one stays |
| E154 | Mentions and previews | **People who read the channel, and records the writer reads;** a record's title is never stored in a message, and its card is read under each reader's own access. A mention is one line on the person's Today and nothing more |
| E155 | Deputy in the conversation | **Proposes commitments and decisions only, from project channels only, and never posts, answers or confirms.** Runs as the manager who opens the page; each channel has its own switch, on for the team channel and off for a shared one, and says at its top whether Deputy reads it. A commitment is proposed only for the person who said it. A card holds the sentences it quotes, from one message or two, and a short title only when it is made of their own words; Deputy's reason is not kept. The button says the day it records |
| E156 | Dates people say | **Read by code from a fixed list of forms,** counted from the day they were said, always shown with the words; anything else is asked. A day is taken off by the same person's next words only when they can be about nothing else; other later words are shown beside it |
| E157 | The proposals' evaluation | **40 hand-written exchanges in English and Arabic** with the thresholds of `docs/conversation.md` section 12.4 and the guard of the habit's set: stand-ins recorded once, and only a live run records after a change. How many cards say the sentence itself is counted, and held to nothing |
| E158 | Search, Ask, the archive, export and deleting | **Channel messages are found by their words under the reader's own access; Ask cites none of them.** Files join the archive's index. The team channel is not exported; a shared channel is, as correspondence. Archived, all of it is read-only; deleted with the project |
| E159 | Live, and how much | **The built route: a notification with ids only, one stream while the page is open, the browser fetching under its own access.** 50,000 messages a channel, 200 open browsers and 5 messages a second per server, with the times of section 13.6 |
| E160 | A shared channel and principle 2 | **Opened by the project manager for one client or vendor party, which is the approval, given once (owner decision 3), for what people type and attach there and nothing else.** It names who reads it in its first sentence and on its button; only the managers write by default; records are mentioned there only when the party already reads them; nothing can be forwarded or moved between channels, by the database's rules |
| E161 | Direct messages | **Between two people on our side, in tables of their own with no project, read by those two alone** (owner decision 14); in no search but their own, no Ask, no Deputy, no archive, export, audit trail or offline copy; removed one by one or all at once by who wrote them; deleted when both have left. Only one's own can become a record, which then carries no link |
| E162 | Voice notes and reactions | **A voice note is a recording of at most two minutes with a required line in words,** never read, transcribed, archived or exported, behind the consent notice of owner decision 9. **Three reactions, none of them "Seen",** never counted as an answer; no "Agree" in a shared channel |
| E163 | Teams | **A link on the channel now; the seam for the two-way link and nothing of it** (owner decision 4) |

## 21. Questions for the owner

Four, each with engineering's recommendation. The design follows the recommendations until the owner says otherwise.

1. **Should step 3g be built, beside Teams?** Recommended: **yes, 3g-a.** Its reason is not the talking but what becomes of it, for our own side, and it serves a team that stays in Teams too, through "Add what was said elsewhere". If that is still too much, the half of it with no channel is worth having (section 18). If the answer is no, the order goes on to the Microsoft block, and nothing already built needs this step.
2. **Should the second part be built?** Recommended: **the shared channel, yes, straight after 3g-a's gate; direct messages, not now.** The shared channel does what Teams cannot: a client's ask goes to the scope guard, and what each side undertook to the other becomes a commitment both can see. Direct messages make no record, Teams already has them, and they are the piece with the most private data for the least use. The design is ready if someone misses them.
3. **Should voice notes wait for step 3e?** Owner decision 9 said "voice notes are recordings now". Recommended: **yes, wait, with the reactions.** Without speech-to-text a recording needs its meaning typed beside it, which is most of the work of writing the message; once step 3e's evaluation has chosen a service, the line can write itself. This changes decision 9, so it is the owner's to settle.
4. **Should the sponsor read the team channel?** The owner's words keep guests out and do not name the sponsor. Recommended: **no** (section 9.1). A channel the sponsor reads is one where the team stops saying what is going wrong.
