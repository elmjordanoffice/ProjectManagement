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

**Two things earlier notes expected are not there, and this step does not build them.** Owner decision 8's in-app inbox was never built as a page: what waits for a person shows on their Today (an "Ask for word", for example, is a card there), so mentions and announcements show on Today too. And a mention in a task comment notifies nobody; that stays as it is.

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
2. **What was said and not recorded comes first.** Layla opens it and reads "2 things said here are not recorded yet." «أمران قيلا هنا ولم يُسجَّلا بعد.» above the channel, with the two cards beside it on a desktop and one tap away on a phone. Yousef, whose words one of them quotes, reads "1 thing you said may be a commitment." «أمر واحد مما قلته قد يكون التزامًا.» Once both are settled Layla reads "Nothing waits to be recorded. 2 records came from this channel." No sentence on any screen counts messages (section 3.2).
3. **Writing and replying.** Yousef posts a message with a line break, a photo and a PDF, replies to Hana's message, and edits his own, which then reads "Edited" «عُدّلت». Each reaches Layla's open browser within a second, with no reload. An empty message, one of 4,001 characters, an eleventh file and a file over 20 MB are each refused in words. A message sent twice after a dropped connection is kept once (section 5.1).
4. **Said, then in the plan.** On Yousef's message "Section 5 is half written. I will send the interface list by Thursday.", Layla presses "Turn into…" «تحويل إلى…», then Commitment. The sheet reads "A commitment by Yousef Karim, due Thursday 11 March 2027." with the words "by Thursday" shown as where the date came from, the title to finish, the phase Design, and Layla as who waits on it. "Add to the plan" «إضافة إلى الخطة» puts one task under Design, owned by Yousef, with 11 March 2027 as its agreed date; QPP's open commitments go from 24 to 25; Yousef's Today holds it. The message reads "Commitment · Due 11 March 2027" and opens the task; the task reads "From the team channel · 8 March 2027" and opens the message, highlighted. Undo takes the task and its links back in one step (section 6).
5. **Each kind of record.** Layla records her own message "Decided: the clinicians see the booking flow before the design review, not after it." as a decision, decided, with a reason; Hana turns Sami Odeh's words into a risk; Layla presses "Turn into…" on the message about the test environments and is shown "Already in the project: Set up development and test environments", and "Link to this instead" «ربط بهذا بدلًا من ذلك» links it and makes nothing new. Each record is numbered, versioned and listed exactly as one made on its own page. On WGR, Lina Farouk's message becomes a backlog item outside any sprint (section 6.2).
6. **A team member proposes.** Yousef turns his message about the workshop notes into a lesson: the button reads "Propose it" «اقتراحه», the managers' list reads "Proposed by Yousef Karim", and nothing is on the register until Hana confirms it. A direct call to record it as Yousef is refused (section 6.3).
7. **The link shows only to those who read both ends.** Omar reads the risk made from Sami's words on Risks and issues with no quote, no link and no sign that it came from a conversation. Yousef, once named in it, reads the risk with "From the team channel". A database test proves it on `record_link` for every role (section 6.4).
8. **Deputy proposes, and does nothing else.** Deputy's fixture answers for the ten messages with three proposals. Two are kept, Yousef's commitment and Layla's decision; one, "Yousef will finish section 5 on Sunday.", is dropped because Hana said it and a commitment is proposed only for the person who said it: "Kept 2, dropped 1". Layla and Hana read both; Yousef reads the one drawn from his own words, with "That's right" «هذا صحيح» and "Not a commitment" «ليس التزامًا»; on a second run he presses the second, and it leaves every list. A database test runs the job and finds rows added to `message_proposal`, `assistant_action` and the job queue alone: no message, task, entry, decision or link (section 12).
9. **The date is code's.** "by Thursday", said on Monday 8 March 2027, reads as Thursday 11 March 2027. "next week", "soon" and a message naming two days give no date, and the sheet asks for one. A unit test covers each form of section 6.5 in English and Arabic.
10. **Off means off.** Layla switches off "Deputy reads this channel" «قراءة النائب لهذه القناة»: the line at the top of the channel changes for everyone who reads it, and a server test finds no request made for new messages. With Deputy off for the project, everything else in 3g-a works, and the sheet is filled by code from the message's own words (section 12.3).
11. **Said elsewhere.** Hana adds what Sami Odeh, who has no account, said in Teams on 8 March 2027. It reads "Sami Odeh, in Teams on 8 March 2027 · added by Hana Aziz" and is never drawn as Sami's own post. A server test then gives Sami an account on the team and finds that Sami can remove it. Layla adds what Khalid Mansour asked by phone, "Could the portal show whether the pharmacy has a medicine in stock?", and turns it into a client request, which opens in the change log with Khalid as who asked (sections 5.6 and 6.2).
12. **Announcements stay until each person says "Got it".** Layla's announcement sits on top of the channel and at the top of Yousef's and Hana's Today, each until that person presses "Got it" «تم الاطلاع»; then it stays among the messages. A database test finds that `announcement_read` holds a message and a person and no time, that each person reads and writes their own row alone, Layla included, and that no function or response counts or names who has pressed it. Hana is offered no "Announce", and a direct call is refused. A server test moves the date to 15 March 2027, the day after its last day, and it is on top for no one (section 5.4).
13. **Mentions.** Layla's Today reads "1 message mentions you." «رسالة واحدة فيها إشارة إليك.», which opens the message and clears. "@" offers Layla, Hana and Yousef only; Dana Yassin, who has no account, is not offered. Nothing is sent anywhere (section 5.3).
14. **Previews under the reader's own access.** The message naming Set up development and test environments shows its card: who owns it, its date and its state, as the reader reads them now. A mention of a decision that does not involve Yousef reads "A record you can't open." «سجل لا يمكنك فتحه.» for him, and the response carries neither its title nor its kind. The task's page lists the message under "In the conversation" (section 5.3).
15. **Photos and files.** The whiteboard photo shows in the channel from a thumbnail made by a job. Its download is a link signed for five minutes, refused after that, as Omar, and once the message is removed. Plan → Documents lists it under "In the conversation" «في المحادثة» for Layla, Hana and Yousef and not for Omar; "Keep in the archive" makes it an archive file of its own (section 7.2).
16. **Pins.** Anyone who may write pins a message; an eleventh pin is refused with "10 messages are pinned. Unpin one first." (section 5.5).
17. **Found by words, never by person.** "interface list" from the command palette finds the message for Layla, Hana and Yousef and nothing for Omar; an Arabic word typed with another alef finds its message. No search, view or list filters, sorts, groups or suggests by person. Ask, asked "What is holding up messaging?", is given no message: a server test reads what was sent (section 7.1).
18. **Removing what you wrote.** Yousef removes his message about the workshop notes. Its words are gone from the database row, from search, from Layla's open browser and from what Deputy is given next, its proposal goes with it, and the sweep removes its files from storage; "Message removed" «أُزيلت الرسالة» holds its place so replies still make sense. A record already made from it stays, as the question before removing said. Layla may remove Hana's message, which then reads "Removed by the project manager" (section 8).
19. **Nothing about people comes from it.** A server test plays forty more messages by Yousef and none by Hana, then runs the people prompts, the status, the health rings, the portfolio's figures, Not heard yet and "Since you last looked", and finds every result as before. A catalogue test finds no function outside this step's own that reads any of its tables. No response of `conversation.*` holds who has read, who is there, who is writing, or a count keyed by a person. Posting, editing, removing one's own message, pinning, reading and "Got it" write no `audit_event` row, so owners and admins, who read the audit trail, learn nothing of who writes or when (section 10).
20. **Live, and after a cut.** A server test cuts the listening connection, posts a message and finds it in the other browser once the hub listens again. Yousef, taken off the project, stops receiving within a minute. Nothing about who has the conversation open is announced on `almodeer_presence` (section 5.7).
21. **Volume.** The bench of section 13.6 puts 50,000 messages in one channel and 200 open browsers on one server and meets every number there; the figures are recorded in `docs/status.md`.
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
- Every new screen passes axe with no violations and is in the screenshot matrix. New messages are announced to screen readers politely, and never move the focus.
- No new visual is drawn, so `docs/design-system.md` section 14.4 does not change.
- Row-level security tests cover every new table and function for every role (`docs/architecture.md` sections 3.19 and 4.1), and `isolation.test.ts` covers both organisations.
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
| **Run → Conversation**: the team channel, or the list of channels once there is more than one | `/run/conversation` | 3g-a | Those who read at least one channel |
| **A channel** | `/run/conversation/[channel]`; `?view=messages` (the default), `waiting`, `recorded`; `?message=` opens at one message | 3g-a | Its readers |
| **Turn into…**, as a sheet | `/run/conversation/[channel]/record?message=` | 3g-a | Managers; "Propose it" for team members |
| **Add what was said elsewhere**, as a sheet | `/run/conversation/[channel]/add` | 3g-a | Those who write there |
| **Channel details**, as a sheet: who reads it, Deputy's switch, "Open in Teams", pins and files | `/run/conversation/[channel]/details` | 3g-a | Its readers; the project manager changes them |
| **Open a channel with a client or vendor**, as a sheet | `/run/conversation/open` | 3g-b1 | Project manager |
| **Direct messages** | `/run/conversation/direct/[thread]` | 3g-b2 | The two people |
| **Today**: an announcement as a notice; "1 message mentions you."; the managers' "2 things said are not recorded yet." among Waiting for your decision | `/today` | 3g-a | Each person's own |
| **A task's, decision's, entry's or document's page**: "From the team channel" and "In the conversation" | As they are | 3g-a | Readers of both |
| **Plan → Documents**: a file's kind "In the conversation" | `/plan/documents` | 3g-a | The channel's readers |
| **Search**: a group "Conversation" «المحادثة» | The search sheet | 3g-a | The channel's readers |

The page is offered by one fact, whether the person reads a channel (`NavFacts.readsConversation`), in the one ordered list of `apps/app/src/shell/navOrder.ts`, after Commitments. A client's or vendor's representative, whose Run holds Commitments alone and opens there, gains Run's home with two rows once a channel with their party exists.

**Rejected:**
- **A fifth space, or a button on every screen.** It would make talk the centre of the product. What talk becomes is the centre, and that already has its places.
- **Conversation inside Deputy's panel.** Deputy takes no part in it.
- **A channel per phase, sprint or topic.** One channel keeps "what did we say about it?" to one place, which search and the record's own link answer.

### 3.2 The question each screen answers

| Screen | Question | Answer first, English | Arabic |
|---|---|---|---|
| The team channel, managers | What was said that we need to keep? | {n} things said here are not recorded yet. None: "Nothing waits to be recorded. {r} records came from this channel." | بصيغ القسم 2: «3 أمور قيلت هنا ولم تُسجَّل بعد.» وبلا شيء: «لا شيء ينتظر التسجيل. نتج عن هذه القناة {r سجل}.» |
| The team channel, a team member | Did I promise something here? | {n} things you said may be commitments. None: "{r} records came from this channel." | «أمر واحد مما قلته قد يكون التزامًا.»، «أمران مما قلته قد يكونان التزامين.»، «3 أمور مما قلته قد تكون التزامات.» وبلا شيء: «نتج عن هذه القناة {r سجل}.» |
| Not recorded yet «لم يُسجَّل بعد» | What still has to be kept? | The same sentence, over one card each | – |
| Recorded «ما سُجّل» | What did our conversation become? | {c} commitments and tasks, {d} decisions, {e} risks and issues and {l} lessons came from this channel. (A part with none is left out.) | نتج عن هذه القناة: {c التزام}، و{d قرار}، و{e خطر أو مشكلة}، و{l درس}. |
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

- **Desktop** is the reference. The channels at the start side when there is more than one; the messages in the middle, lines at most 720 wide; "Not recorded yet" at the end side as cards from 1,200 wide, a view below that. The writing box is pinned at the foot of the messages: Enter sends, Shift and Enter makes a new line. A message's actions (Turn into…, Reply, "⋯") show on hover and on keyboard focus.
- **Tablet.** One column; the three views as a segmented control; the channels in a menu in the page's title.
- **Phone.** Run's list opens the channel, or the list of channels, as a pushed page. The sentence, then a segmented control, then the messages, newest at the foot; the writing box sits above the keyboard as a pinned strip, as the task sheet's comment box does. A long press, or the "⋯" beside each message, opens an action sheet whose first line is "Turn into…". The sheet rises from the foot with one field per row and its button within thumb reach. Photos come from the camera or the library through the browser's own picker.
- **A message** is a row, not a bubble: the avatar, the name, the time, the words, then what it became, its files and its replies ("2 replies" «ردّان»), opened in place. In a shared channel the other side's people carry their party's identity colour and its name beside theirs, so who is speaking for whom is never a matter of colour alone.

### 3.5 States

| Screen | Empty | Loading | Offline | Error |
|---|---|---|---|---|
| The team channel | "Nothing said yet." with "What people say here can become a commitment, a decision, a risk or a lesson, linked to the words it came from." and "Add what was said elsewhere" as its second button | Five message-shaped skeleton rows and the writing box | What was last read, with the app's offline line; the writing box keeps the words and says "Not sent. It will wait here." until Send works again; nothing is sent by itself later | "The conversation couldn't load." with "Try again" |
| A message that failed to send | – | "Sending…" in muted ink, in place | – | "Not sent." with "Try again" and "Remove" |
| Not recorded yet | "Nothing waits to be recorded." with, when Deputy is on, "Deputy read this channel up to {day}." | Two card skeletons | As the channel | As the channel |
| Recorded | "Nothing recorded from this channel yet." | Rows' skeleton | Kept copy | As the channel |
| A shared channel | "Nothing said yet between Sarab Systems and Qamar Health Cluster." | As the channel | As the channel | As the channel |
| Direct messages | "No direct message yet." with "Write to someone" | Rows' skeleton | "Direct messages aren't kept on this device. Connect to read them." | As the channel |
| Archived project | The messages, no writing box, and the archive's banner | – | – | – |
| Teams link not set | The project manager sees "Add a Teams link"; others see nothing | – | – | – |
