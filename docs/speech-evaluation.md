# Speech evaluation

Almodeer turns meeting audio into minutes (`docs/meetings-and-minutes.md`). It trains no speech model of its own, so the audio goes to a third-party speech service behind one interface (`docs/architecture.md` section 1). This document fixes how that service is chosen, before any result is seen.

The brief asks for a test on at least two hours of audio we have the right to use, scoring at least three services, including the transcript Teams itself provides in the customer's tenant, on word accuracy, speaker separation, names and technical terms, and cost, and recommending one. It also says not to pick from marketing pages. So no vendor's own accuracy claim is used anywhere here. Every third-party fact comes from `docs/research/speech-groundwork.md` or `docs/research/teams-and-calendars.md`, cited by section.

**Status.** No speech service has been scored, and none will be until the customer's audio, recorded as Teams meetings in its own tenant, and the owner's accounts exist. All are external dependencies (section 2). Until then section 11, Results, stays empty. Step 3e builds the method, the harness, the text normalisation and the scoring, and, once a lawyer has checked their licences, runs the public sanity-check sets end to end through a fake service, which tests the harness and says nothing about any service (section 10).

## 1. What the evaluation decides

1. **The speech service for audio,** with its region and configuration. It transcribes phone recordings, and the Teams recordings of Levantine or mixed meetings (E14 in `docs/prd.md`).
2. **How good Teams' own transcript is,** and so which transcript the manager is offered first for Levantine or mixed Teams meetings (`docs/meetings-and-minutes.md` section 10.4, item 7). Teams is not a service we send files to: it transcribes inside the customer's tenant, and we read the result afterwards (`docs/research/speech-groundwork.md` section 1.2). So it is scored only on the clips whose audio comes from the Teams recording, against the other services on the same clips (sections 3.5 and 5.2).

The main requirement is Gulf and Levantine Arabic mixed with English (`docs/prd.md` section 11, requirement 3.5).

## 2. Status and external dependencies

**Built in step 3e:**
- the harness and its adapters (section 9);
- text normalisation and code-switch scoring (section 6), and every score in section 7;
- the decision rule as code, so the recommendation is computed, not chosen (section 3);
- the results table format (section 9.5);
- a run on the sanity-check samples through the fake service, by hand, once the lawyer's check below is done, with its result stored in the repository (section 10), and the scorer's own tests and an end-to-end harness run on synthetic fixtures in continuous integration (section 9.4).

**Waiting, each an external dependency:**

| What | From whom | Needed for |
|---|---|---|
| About two hours of the customer's own mock meetings, held as Teams meetings in the customer's tenant, every speaker agreeing in writing (section 5) | The customer, arranged by the owner | The deciding set |
| A consent form in Arabic and English, checked by a lawyer (section 5.4) | The owner | Recording the deciding set |
| A lawyer's check that the sanity-check sets' licences allow a company's evaluation, as the research advises (section 10) | The owner, before step 3e's sanity run | Downloading the sanity-check sets |
| Reference transcripts: two transcribers per clip and an adjudicator (section 5.3) | The owner's budget | Every score on the deciding set |
| Accounts and billing for Azure AI Speech, Speechmatics, ElevenLabs and Google Cloud, each with a budget cap the owner sets. We suggest 50 US dollars per account, because the research estimates the services' cost for the whole test at tens of dollars from list prices (`docs/research/speech-groundwork.md` section 4, question 5); recording and human reference transcription cost more (same place). The owner also chooses whether the Azure subscription is ours or the customer's (same section, question 3) | The owner | Running the candidates |
| Training on customer audio switched off with every vendor, confirmed in writing (section 8) | The owner, with each vendor | Sending any customer audio |
| The customer's Microsoft 365 tenant, with a meeting policy that lets meetings be recorded and transcribed, Graph access to transcripts on, speaker attribution on, and each meeting's organiser able to download its recording, which with Graph's delegated permissions only the organiser can do, once the administrator consents to `OnlineMeetingRecording.Read.All` (`docs/research/teams-and-calendars.md` sections 3 and 6) | The customer's administrator | Recording the deciding set, which is held as Teams meetings so that Teams' own transcript is scored on it before anything is recommended (section 3.5) |
| The customer's answer on where audio may be processed: the UAE only, the Gulf, or the EU too (`docs/research/speech-groundwork.md` section 4, question 1) | The customer, through the owner | The location gate (section 3.1) |
| Pass marks, signed off before any service's result is seen (section 3.6) | The owner | Running any real service on any set, the adapter check on the sanity-check sets included |
| The glossary of names and terms for the mock meetings | The customer | The names and terms scores |

## 3. The decision rule

The rule is fixed now, before any result is seen. Sections 3.1 to 3.4 choose the speech service for audio from the configurations of section 4 that take a file: every one but T1. Section 3.5 answers the question about Teams' own transcript.

### 3.1 Gates

A configuration is recommended only if it passes every gate.

| Gate | Passes when |
|---|---|
| Training off | Training on customer audio is switched off and confirmed in writing before any audio was sent (E6, section 8). A configuration without this is never sent the customer's audio, so it has no deciding score |
| Location | It processes where the customer allows (section 2) |
| Speakers | It returns speaker labels on Arabic audio. Without them a manager cannot tell who committed to what (`docs/meetings-and-minutes.md` section 10.8) |
| Times | It returns a start and end time for each segment, so each item in the minutes can link to its moment |
| Pass marks | It meets every pass mark of section 3.6 on the deciding set |

### 3.2 Comparable word accuracy

Among configurations that pass the gates, only those **comparable to the best on word accuracy** go on. Comparable means that the paired bootstrap's 95% interval for the difference in normalised word error rate from the best configuration includes zero (section 7.7). The research suggests treating differences under about 3 to 5 points as ties at this size (`docs/research/speech-groundwork.md` section 3.7); the bootstrap makes that call from the data instead of a fixed number. This step stops a cheaper or closer service from winning with clearly worse words, which is what E6 means by preferring the Gulf "when quality is comparable".

### 3.3 Weighted score

Each comparable configuration gets points from 0 to 100 on six criteria, and a weighted score out of 100.

| Criterion | Weight | Points |
|---|---|---|
| Word accuracy | 35 | 100 × (1 − normalised word error rate), at least 0 |
| Names and terms | 20 | 100 × (term recall − term false-insertion rate), at least 0, with the glossary loaded where the configuration takes one |
| Speaker separation | 15 | 100 × (1 − diarisation error rate at a 0.25-second collar, overlap included), at least 0 |
| Data location | 15 | 100 for processing in the Gulf (Azure UAE North or Qatar Central); 40 for the EU; 0 elsewhere |
| Cost | 10 | 100 × the lowest cost per audio hour among comparable configurations ÷ this configuration's cost per audio hour |
| Turnaround | 5 | 100 × the lowest median real-time factor among comparable configurations ÷ this configuration's |

**Why these weights.** Minutes rest on the words, so word accuracy weighs most. Names and terms come next, because minutes name people, organisations and deliverables, and a wrong name breaks a commitment. Speaker separation decides who committed to what. Data location carries E6's preference for the Gulf. Cost and turnaround weigh least: the research puts the whole test at tens of dollars, and minutes are drafted after the meeting, not live.

### 3.4 Ties

The highest weighted score wins. When two scores are within 1 point, the configuration that processes in the Gulf wins (E6); if both or neither do, the lower cost per audio hour wins.

### 3.5 Teams' own transcript

- **Its own gates.** The customer confirms its Microsoft 365 terms on training and where its tenant's data is held (section 8), and Teams' transcript carries speaker attribution and times (`docs/research/speech-groundwork.md` section 1.2).
- **The comparison.** Teams (T1) is compared with the recommended configuration on the Teams clips only, with the same paired bootstrap. When no configuration is recommended, T1's scores are shown beside every configuration's on those clips, and Teams' transcript stays the only transcript for Teams meetings (section 3.7).
- **The answer.** If T1 meets every pass mark on those clips and its word accuracy is comparable to the recommended configuration's, Teams' own transcript becomes the first pick offered for Levantine or mixed Teams meetings. Otherwise the recommended service's transcript stays the first pick, as `docs/meetings-and-minutes.md` section 10.4 sets it until the evaluation says otherwise.
- **Gulf and Levantine apart.** The results show Teams' scores on Gulf and Levantine clips separately, as indicative. If Teams misses a pass mark on the Gulf clips, the results say so plainly. Whether other Teams meetings should then go through the speech service too is the owner's decision.
- **Teams is scored before anything is recommended.** The brief asks for Teams' own transcript to be among the services scored before one is recommended. So the deciding set is recorded as Teams meetings in the customer's tenant (section 5.1), T1 is scored on the Teams clips, on the same audio as every other configuration there, and the results and the recommendation are written only once T1's transcripts are imported (section 9.3). If the customer is ready to record before its tenant is ready, the recording waits for the tenant. Recording first and scoring Teams later would need a second recording, with its reference transcripts paid for again, because T1 is compared with the recommended configuration clip by clip on the same audio (section 7.7). The tenant is needed in any case before step 3d's live use (E3), which comes before this step.
- **If the customer will not transcribe.** If the customer decides not to turn transcription on in its tenant at all, Teams provides no transcript there to score. The results say so, and whether the recommendation then goes ahead on the other candidates is the owner's decision.

### 3.6 Pass marks

The owner signs off a pass mark for each of normalised word error rate, term recall with the glossary, and diarisation error rate before any service's result is seen, on any set (`docs/research/speech-groundwork.md` section 4, question 11). That includes the adapter check on the sanity-check sets (section 10), so no score can shape a pass mark. They are recorded in `packages/speech/eval/pass-marks.json`, with the date and the name of whoever signed, and `rule.ts` reads them from there. The harness refuses to run any configuration but the fake service (`FAKE`, section 9.3) while that file is missing or incomplete. Section 11 copies them when the results are written.

### 3.7 When nothing passes

Then no speech service is set up. Minutes keep working from notes, uploaded transcript files and Teams' transcript, and phone recording stays hidden (`docs/meetings-and-minutes.md` section 11.2). The results say which gate or pass mark each configuration missed. The evaluation is run again only when something changes: a new candidate, a new model from a candidate, or a different meeting mix.

## 4. Candidates, and why

The shortlist is engineering's decision under the owner's delegation, recorded as E5 in `docs/prd.md` section 2. Each candidate runs in the configurations below, so the scores show what a setting is worth. Each configuration's model and version are recorded in the run's manifest (section 9.2), not here, because services rename and replace their models.

| Candidate | Why it is on the list | Configurations | Region | Glossary form |
|---|---|---|---|---|
| **Microsoft Azure AI Speech** | The only service that documents a speech-to-text region inside the UAE: UAE North, and also Qatar Central, both real-time and batch (`docs/research/speech-groundwork.md` sections 0 and 1.1) | A1: batch, the clip's Arabic locale, speaker separation on. A2: batch with continuous language identification over the clip's Arabic locale and `en-US`, speaker separation on. A3: real-time with the glossary as a phrase list, the file streamed at real-time speed, speaker separation on | UAE North | Phrase list, in real-time only (A3) |
| **Teams' own transcript** | It runs inside the customer's tenant, so no audio leaves it, and the brief asks for it | T1: meetings held in Teams with transcription on, the spoken language set to Arabic (Saudi Arabia) or Arabic (United Arab Emirates) as the customer uses it, the transcript exported through Graph and imported with `eval:import-teams` (section 9.3) | The customer's tenant | None: custom vocabulary is not described |
| **Speechmatics** | Documents a bilingual Arabic and English pack, `ar_en`, for both languages "in the same media file or stream" (section 1.6) | S1: batch, `ar_en`, speaker separation on. S2: batch, Global Arabic `ar`, speaker separation on | EU1 | Custom dictionary |
| **ElevenLabs** | Documents switching language mid-sentence, in its live mode (section 1.5) | E1: batch with English as a secondary language, speaker separation on. E2: live mode, multilingual, the file streamed at real-time speed, speaker separation on | US, its standard storage location; processing "may nevertheless occur outside of the selected location" (section 1.5) | Keyterms |
| **Google Cloud Speech-to-Text** | The model the research reads lists Gulf and Levantine locales by country (section 1.3) | G1: batch with that model, the clip's Arabic locale and `en-US` as language codes, speaker separation asked for | `eu` | Speech adaptation phrases |

The clip's Arabic locale comes from the manifest (section 9.2): the speakers' country, such as `ar-SA` for a Saudi Gulf clip or `ar-JO` for a Jordanian Levantine clip. Azure's language identification cannot choose between two Arabic locales (section 1.1), so the locale is given, not detected.

Azure lists the phrase list only for `ar-SA` among Arabic locales; whether it works for any other is unconfirmed (section 1.1). A3 sends it on every clip all the same, and the gain from the glossary (section 7.3) is reported for `ar-SA` clips and for other clips apart, so the scores show whether it works elsewhere.

**What the research says each one cannot do, or does not document,** which the scores will test rather than assume:

| Candidate | Limits from `docs/research/speech-groundwork.md` |
|---|---|
| Azure AI Speech | Arabic and English switching inside one utterance is unconfirmed. The phrase list works in real-time, fast and LLM Speech transcription only, not batch, and among Arabic locales it is listed only for `ar-SA`. Batch speaker separation takes mono audio, fewer than 36 speakers and files of at most 240 minutes. Speaker separation for Arabic locales is unconfirmed. The batch price in UAE North is unconfirmed (section 1.1) |
| Teams | Only Arabic (Saudi Arabia) and Arabic (United Arab Emirates); no Levantine locale; switching and custom vocabulary not described; residency and cost unconfirmed (section 1.2; `docs/research/teams-and-calendars.md` section 3) |
| Speechmatics | No Middle East region. The maximum number of speakers is unconfirmed, and so is whether `ar_en` works in real time (section 1.6) |
| ElevenLabs | Trains on inputs and outputs unless the account opts out. Zero retention is for Enterprise customers only. No Middle East storage location (section 1.5) |
| Google Cloud Speech-to-Text | No Arabic row in that model's language table has the speaker-separation tick, so it appears not to separate speakers in Arabic. Batch takes 1 minute to 1 hour, or up to 20 minutes with word timestamps. Only the `us` and `eu` regions (section 1.3) |

**List prices on 6 December 2026, per audio hour** (`docs/research/speech-groundwork.md` section 1): Azure in West Europe $1.00 real-time and $0.18 batch, and $1.00 standard in UAE North; Google $0.96 standard and $0.18 dynamic batch, with that model's billing unconfirmed; ElevenLabs $0.20 batch and $0.22 real-time, plus $0.05 for keyterms; Speechmatics Enhanced $0.75 batch and $0.80 real-time, Standard $0.45. The run records the prices in force on its own day (section 7.5).

**Left out of the shortlist, and why** (`docs/research/speech-groundwork.md`):
- **Amazon Transcribe:** no endpoint in me-central-1; the nearest, Bahrain, is batch only. No Levantine locale. AWS AI services may use content unless an organisation opt-out policy is set (sections 0 and 1.9).
- **Deepgram:** uses customer audio for training by default, unless opted out on each request (sections 0 and 1.7).
- **AssemblyAI:** processes in the US and the EU only and suggests self-hosting elsewhere; speaker separation for Arabic is unconfirmed (sections 0 and 1.8).
- **OpenAI:** its speech-to-text guide does not name Arabic, and its UAE region does not cover transcription (sections 0 and 1.4).
- **Soniox:** Arabic and English switching is claimed only on marketing pages (section 1.10).
- **Regional providers** (Munsit, HUMAIN Voice, Intella): no primary documentation was found (section 1.11).
- **A self-hosted open-source model:** OpenAI's open-source speech model is MIT-licensed and could run in me-central-1, but its Gulf and Levantine accuracy is unconfirmed; the research suggests it only as a residency baseline (section 1.12).

Any of these can be added later through the same adapter interface. None is part of this recommendation.

## 5. The deciding test set

The research is plain that public sets will not decide this: the ones a company may use are read speech or YouTube speech, not meetings, and read speech flatters every vendor (`docs/research/speech-groundwork.md` sections 0 and 2.3). The deciding set is the customer's own mock meetings, held as Teams meetings in its tenant (engineering's decision under the owner's delegation, recorded as E4 in `docs/prd.md` section 2, as changed on 7 December 2026).

### 5.1 What is recorded

| Aspect | Specification |
|---|---|
| Source | Role-played project meetings on the customer's usual subjects, so no real meeting and no absent person's business is recorded |
| Amount | About two hours of scored audio: 120 minutes |
| Speakers | Gulf and Levantine Arabic speakers, mixing in English as they naturally do; 3 to 6 speakers per meeting |
| Microphones | Laptops and phones. Good: a headset or a laptop close to the speaker. Poor: a room speakerphone, or a phone on the table |
| Teams | Each meeting is held as a Teams meeting, recorded and transcribed, organised by someone in the customer's tenant, so Teams is scored on the same audio (section 3.5). The organiser downloads the recording, whose audio track is the source of the Teams clips (section 5.2); Teams' transcript, exported as section 9.3 says, is T1's output. A phone on the table records the same meeting through Almodeer's recording page, which gives the phone condition |
| Agreement | Every speaker agrees in writing before recording (section 5.4) |

### 5.2 Cells

The 120 minutes are split into eight cells of 15 minutes, following `docs/research/speech-groundwork.md` section 3.7:

| | Good microphone, 2 or 3 speaking | Good microphone, 4 or more speaking | Poor microphone, 2 or 3 speaking | Poor microphone, 4 or more speaking |
|---|---|---|---|---|
| **Gulf** | 15 min | 15 min | 15 min | 15 min |
| **Levantine** | 15 min | 15 min | 15 min | 15 min |

- **Clips.** Each cell is three 5-minute clips from three different meetings, with at least four different speakers across the cell, so no one speaker or room dominates.
- **One audio source per clip.** Each clip is scored on exactly one source, named in the manifest: the Teams recording's audio track or the phone recording. Its microphone cell follows that source. The same minutes of a meeting are never in two clips, so no stretch of speech is scored twice, even when a meeting was captured both ways.
- **Speakers in a clip.** The research splits two people from four or more. Our meetings have 3 to 6 speakers, so the first group takes clips where two or three people speak. This change is ours.
- **Code-switching** stays natural: tagged, never forced.
- **Glossary terms.** At least 150 occurrences of glossary terms across the set.
- **Dates, money and percentages.** The role-play briefs ask for a few, because minutes depend on them.
- **Choosing clips.** A clip starts and ends at a speaker's turn. The customer's coordinator and we choose clips before any service runs, and freeze them in the manifest with the SHA-256 of each meeting's audio. No clip is changed after results are seen.
- **A third dialect group,** if the customer's meetings need one, gets a third hour rather than thinner cells (same research section).

### 5.3 Reference transcripts

- Two transcribers transcribe each clip independently, and an adjudicator settles every difference (`docs/research/speech-groundwork.md` section 3.7).
- A short transcription guide comes first: how dialect words are spelled, English written in Latin script as spoken, numbers as digits with their spoken form as an accepted alternate, fillers and overlaps marked.
- Each reference token is tagged Arabic or English, and each glossary term occurrence is marked.
- Speaker turns with their times are written as RTTM files, for speaker separation.

### 5.4 Written agreement

Every speaker signs before recording. The form is in Arabic and English, drafted by the owner with the customer and checked by a lawyer. It covers what the research lists (`docs/research/speech-groundwork.md` section 4, question 6):
- being recorded;
- the audio being sent to the services in section 4, each named with where it processes;
- the audio, the reference transcripts and the services' outputs being used only for this evaluation, and to train nothing;
- all of them being deleted when the results are written, unless the speaker agrees in writing to keep them for later runs, for a period the form states;
- Teams' own recording and transcript of each meeting, which Teams keeps in the organiser's OneDrive in the customer's tenant and which the evaluation only reads, as Almodeer does (E40 in `docs/prd.md`): the customer deletes them when the results are written, or on request, and any it leaves expire under the tenant's own expiry, 120 days by default, then wait in the recycle bin, which deletes them after 93 days by default (`docs/research/teams-and-calendars.md` section 5);
- deletion on request at any time.

### 5.5 Where the set is kept

Audio, references and every service's output stay out of the repository. They are kept in an encrypted bucket in AWS me-central-1, where stored data stays (E6), used only for the evaluation and readable only by the named people running it. Logs hold clip ids, sizes and timings only.

Teams' own copies are the one exception. Each meeting's Teams recording and transcript stay in the organiser's OneDrive, in the customer's own tenant, whose Microsoft 365 data residency decides where they are held (`docs/research/teams-and-calendars.md` section 5). The recording's audio track and the transcript are copied from there into the bucket (sections 5.2 and 9.3). The copies in OneDrive are the customer's to delete, when the results are written or on request, as the consent form says (section 5.4).

### 5.6 How the services hear it

- **Whole meetings.** Each service transcribes the whole meeting, as it would in use, and scoring uses the clip windows. Teams transcribes the whole meeting anyway, so this keeps the comparison fair.
- **Shorter file limits.** Where a service takes shorter files than the meeting (Google's batch: 1 hour, or 20 minutes with word timestamps), its adapter splits the meeting as it does in use (`docs/meetings-and-minutes.md` section 11.1). The split points are placed outside the clip windows, so no clip is cut.
- **Placing words in clips.** A word belongs to the clip that holds its midpoint: by the word's own times where the service gives them, otherwise by spreading each segment's words evenly over its time. Clips start and end at a speaker's turn, so few words sit near a boundary.

## 6. Text normalisation and code-switched words

### 6.1 Normalisation

The same steps are applied to the reference and to every service's output, from `docs/research/speech-groundwork.md` section 3.1:

1. Unicode normalisation to NFKC (CAMeL Tools `normalize_unicode`).
2. Remove diacritics (harakat, tanween, shadda, sukun, superscript alef) and tatweel.
3. Alef forms (أ إ آ ٱ) to bare alef ا (CAMeL Tools `normalize_alef_ar`).
4. Alef maqsura ى to yaa ي (CAMeL Tools `normalize_alef_maksura_ar`).
5. Taa marbuta ة to haa ه (CAMeL Tools `normalize_teh_marbuta_ar`).
6. Hamza on its carriers: ؤ to و and ئ to ي; and the combining madda and hamza marks (U+0653, U+0654, U+0655) removed. The research gives this step as normalising "characters with Hamzas and Maddas", as a public Arabic speech leaderboard does; this exact mapping is ours, and the scorer's fixtures test it.
7. Eastern Arabic digits (٠–٩) to 0–9, as the same leaderboard does, and Persian digits (۰–۹) too, as the research suggests. A spoken number and its digits are both accepted when the reference lists both, such as «خمسة» and "5".
8. Remove punctuation, Arabic (، ؛ ؟) and Latin, and lower-case Latin text.
9. Reported separately, never in the main scores: Gulf and loan letters (گ، ڤ، چ) to one form, and filler words (يعني، اه، امم، uh, um) dropped.

Two scores are kept: **strict**, steps 1, 2, 7 and 8 only, and **normalised**, steps 1 to 8. Both are reported; the decision rule uses normalised. Where a reference lists alternates, the alternate that gives the lower error is used.

### 6.2 Code-switched English words

From `docs/research/speech-groundwork.md` section 3.2:
- References write English words in Latin script, as spoken.
- Some services write English in Arabic script, such as «ميتنج» for "meeting". Each output is scored two ways:
  - **strict:** a script mismatch is an error;
  - **lenient:** a token is correct when it matches any accepted form in the project's list. That list is the glossary's Arabic and English forms (`docs/meetings-and-minutes.md` section 11.3) plus common words the transcription guide names, such as meeting, «ميتنج» and «ميتينغ».
- Word error rate is reported on Arabic tokens, on English tokens, and overall. Each error counts against the language of its reference token; an inserted word counts against the reference token before it, or the one after it at the very start.
- Errors within one word either side of each switch point are reported too, to show whether a service breaks where the language changes. A switch point is a reference token whose language differs from the one before it.

## 7. Scoring

### 7.1 Word accuracy

Word error rate and character error rate, computed with `jiwer`, which is Apache-2.0 licensed (`docs/research/speech-groundwork.md` section 3.1). Character error rate is reported because clitics and spelling variants inflate word error rate in Arabic (same section). The main figure is normalised word error rate over all clips pooled; each cell's figure is shown too, as indicative only.

### 7.2 Speaker separation

From `docs/research/speech-groundwork.md` section 3.3:
- Diarisation error rate, (false alarm + missed speech + speaker confusion) ÷ total reference speech, with `pyannote.metrics`' `DiarizationErrorRate`.
- Its collar defaults to 0 seconds and it scores overlapping speech by default. Our scores use a 0.25-second collar, reported both with and without overlapping speech. The decision rule uses the figure with overlap.
- Also reported: the error in the number of speakers per clip, and the share of words given to the wrong speaker, after mapping each output speaker to the reference speaker it best matches in that clip.
- A service that does not separate speakers in Arabic is shown as "not supported", never as zero.

### 7.3 Names and terms

From `docs/research/speech-groundwork.md` section 3.4:
- Each mock meeting has a glossary: people's names in Arabic and English spellings, organisations, project names, places, acronyms, and product terms, each with its accepted variants.
- **Term recall** = term occurrences transcribed correctly ÷ term occurrences in the reference. Terms of several words match as sequences, after normalisation.
- **Term false-insertion rate** = glossary terms in the output that are not in the reference ÷ glossary terms in the output.
- Each configuration that takes a glossary runs twice: without it, and with it loaded in the service's own form (`docs/meetings-and-minutes.md` section 11.3). The gain is reported, and the decision rule uses the run with the glossary. Configurations that take none (A1, A2, T1) run once.
- Dates, money amounts and percentages are scored as their own group, and also count as terms in the names and terms score.

### 7.4 What the glossary run sends

Each service gets the glossary within its own limits, in the order `docs/meetings-and-minutes.md` section 11.3 sets: people, organisations, products, terms. The results record how many terms each service was sent and how many its limit left out, because a limit is part of what a service offers.

### 7.5 Cost per audio hour

From `docs/research/speech-groundwork.md` section 3.5:
- The list price per audio hour on the day of the run, plus the add-ons actually used: speaker separation, keyterms, any uplift for the region.
- The billing unit, such as Azure's billing in second increments.
- Streaming products billed by session time rather than audio time are noted.
- Teams' cost is recorded as within the customer's licence only if the customer confirms it; the research could not (section 1.2).
- After the run, each account's actual charge is compared with the computed cost, as a check.

### 7.6 Turnaround

From `docs/research/speech-groundwork.md` section 3.6:
- **Real-time factor,** for every batch configuration: wall-clock time from the start of sending to the final transcript, ÷ the audio's length. The median and 90th percentile are reported; the decision rule uses the median.
- **The same 60-minute meeting** goes to every batch configuration from the same place, AWS me-central-1, where Almodeer's servers are planned (E6). Where an adapter splits it (section 5.6), the time runs from the first part sent to the last part's final transcript.
- **For streamed configurations** (A3, E2), the file is sent at real-time speed (1x), so sending takes as long as the audio. Their factor is the wait from the end of the audio to the final transcript, divided by the audio's length, which is what a manager waits for after a meeting. The time from the end of each stretch of speech to its final text is reported too.
- **For Teams,** the time from the meeting's end until Graph lists the transcript, checked every minute during the test.

### 7.7 Confidence and ties

Confidence intervals come from a paired bootstrap over clips: clips are resampled with replacement 10,000 times, and every configuration is scored on the same resample each time (`docs/research/speech-groundwork.md` section 3.7). The 95% interval of each difference from the best configuration decides comparability (section 3.2). Per-cell results are indicative only; the overall ranking is trusted more.

## 8. Training off, before any audio is sent

No customer audio is sent to any service until training on it is switched off and confirmed in writing (E6). The research's findings, from `docs/research/speech-groundwork.md` sections 0 and 1:

| Service | What the research found | What must be in place first |
|---|---|---|
| Azure AI Speech | Whether Microsoft uses API audio for training is not stated on the data-privacy page. Real-time audio is processed in memory only. Batch results are deleted by their time to live, 6 hours to 31 days, or by a delete call | Written confirmation, for the subscription used, that audio is not used for training. Batch time to live set to its minimum, and results deleted once fetched |
| Teams | It runs in the customer's tenant under the customer's Microsoft terms; the research did not check training use or residency | The customer's confirmation under its own Microsoft 365 terms |
| Speechmatics | An opt-in discount for model training implies training is off unless one opts in. Batch jobs are kept 7 days unless deleted earlier | No opt-in, confirmed in writing. Each job deleted once fetched |
| ElevenLabs | Trains on inputs and outputs, with an opt-out in the account's "Data use" menu that applies only going forward. Zero retention is for Enterprise customers only | The opt-out set in the account before the first upload, confirmed in writing |
| Google Cloud | Does not log customer audio or transcripts by default; data is used to improve products only where customers opted in | Data logging left off, confirmed in writing |

The harness stores each confirmation (who confirmed, when, and the evidence) with the run's configuration, and refuses to send the deciding set to a configuration without one. Public sanity-check audio is not customer audio, but the same configurations are used for it.

## 9. The harness

### 9.1 Where it lives

`docs/architecture.md` section 1 puts the harness and scorer in `packages/speech`, beside the adapters.

| Path | What |
|---|---|
| `packages/speech/src/adapters/` | One adapter per service, the same ones the product uses, so the evaluation tests what will run |
| `packages/speech/eval/manifest.ts` | The Zod schema of a run's manifest (section 9.2) |
| `packages/speech/eval/run.ts` | Sends each meeting through each configuration, and saves the raw response, the segments in the interface's shape, and the timings |
| `packages/speech/eval/import-teams.ts` | Imports Teams' transcripts as T1's outputs (section 9.3) |
| `packages/speech/eval/sample-sanity.ts` | Draws the sanity-check samples and writes their manifest (section 10) |
| `packages/speech/eval/score/` | The scorer, in Python (section 9.6). It uses the libraries the research names, CAMeL Tools for normalisation, `jiwer` for word and character error rates and `pyannote.metrics` for diarisation error rate, plus our own terms, code-switch and bootstrap code |
| `packages/speech/eval/rule.ts` | The decision rule of section 3, as code. It reads the pass marks from `pass-marks.json` |
| `packages/speech/eval/pass-marks.json` | The pass marks, with the date and the name of whoever signed (section 3.6) |
| `packages/speech/eval/report.ts` | Writes the results tables of section 9.5 as Markdown and CSV |
| `packages/speech/eval/fixtures/` | Small synthetic references, outputs and RTTM files written by us, with scores worked out by hand, for the scorer's own tests |
| `packages/speech/eval/manifests/sanity.json` | The manifest of the sanity-check samples (section 10). The deciding manifest names consent records, so it is kept with the deciding set, never in the repository |
| `packages/speech/eval/results/sanity-fake.md` | The stored result of the sanity run through the fake service (section 10) |

### 9.2 The manifest

One JSON file per run lists every clip: its id; whether it belongs to the deciding set or a sanity-check set; its cell (dialect, microphone, speakers); its audio source (`teams` or `phone`); the meeting it comes from and its start and end; the Arabic locale; the paths of its audio, reference, RTTM and glossary, relative to a data folder outside the repository (`SPEECH_EVAL_DATA`); the SHA-256 of the meeting's audio; and its licence: `cc0`, `cc-by` with the attribution, or `customer-consent` with the reference of the signed agreements. It also lists each configuration with its service, model and version as the service names them on the day, region and settings, and the seed the fake service uses.

### 9.3 How it runs

```
pnpm --filter @almodeer/speech eval:setup
pnpm --filter @almodeer/speech eval:sample-sanity -- --seed 20270310
pnpm --filter @almodeer/speech eval:run    -- --manifest eval/manifests/sanity.json --configs FAKE --name sanity-fake
pnpm --filter @almodeer/speech eval:score  -- --run sanity-fake
pnpm --filter @almodeer/speech eval:report -- --run sanity-fake
```

The deciding run is the same, with `--manifest` pointing at the deciding manifest under `SPEECH_EVAL_DATA` and `--configs A1,A2,A3,S1,S2,E1,E2,G1`, after T1's transcripts are imported.

- **`FAKE`** is the fake speech service of `docs/meetings-and-minutes.md` section 11.1, in an evaluation mode. For each clip it returns the clip's own reference with fixed edits drawn from the manifest's seed (one word in twenty substituted, deleted or inserted) and with spelling variants that normalisation removes (alef forms, taa marbuta, Eastern Arabic digits). It writes the edits it made beside its output. So the strict and normalised scores are known exactly before scoring, and the run proves the scorer as well as the plumbing.
- **T1's transcripts** come from the customer's tenant, not from a call we make. `eval:import-teams -- --meeting M01 --file teams/M01.json` takes the transcript of a deciding-set meeting (here M01, from `SPEECH_EVAL_DATA`), exported through Graph's `metadataContent` or as the attributed VTT (`docs/research/teams-and-calendars.md` section 3), with the time from the meeting's end until Graph listed it, and stores it as T1's raw output for that meeting. The scorer then treats it like any other output.
- Vendor keys come from the host's secret store, never from the repository (`docs/architecture.md` section 9).
- The run refuses:
  - customer audio for a configuration without a training-off record (section 8);
  - any configuration but `FAKE` before the pass marks are recorded (section 3.6);
  - a sanity-check clip whose licence is not CC0 or CC-BY, and a deciding clip without its consent reference.
- After each job the adapter deletes it at the service where the service allows (`docs/meetings-and-minutes.md` section 11.1).
- Raw outputs are kept with the run, so the scorer can run again without paying for new transcripts.

### 9.4 In continuous integration

A separate job, `speech-eval`, installs Python 3.12 and Node and runs `eval:setup`. Then:
- The scorer's tests run on the synthetic fixtures, whose scores are worked out by hand: Arabic and English text, code-switching, listed alternates, the hamza step, glossary terms, and speaker turns.
- A harness run on the same fixtures goes end to end through `FAKE`, from manifest to report, and the report must match a stored copy.
- No vendor is called and no public set is downloaded in continuous integration. The sanity run is done by hand (section 10).

### 9.5 The results table

The report writes one row per configuration, with these columns:

| Column | Meaning |
|---|---|
| Configuration | Service, model, language setting, glossary on or off (A1, S1, and so on) |
| Region | Where it processed |
| Gates | Training off, location, speakers, times, pass marks: each passed or failed, with the reason |
| WER normalised | Overall, then Arabic tokens, English tokens, and within one word of a switch, with the 95% interval |
| WER strict | Overall |
| WER lenient English | English tokens, accepting listed Arabic-script forms |
| CER | Normalised |
| DER | At a 0.25-second collar, with and without overlap, or "not supported" |
| Speaker count error | Mean per clip |
| Wrong-speaker words | Share of words |
| Term recall | Without and with the glossary, and the gain |
| Term false insertions | With the glossary |
| Dates, money, percentages | Recall |
| Glossary sent | Terms sent, and terms left out by the service's limit |
| Cost per audio hour | List price plus add-ons, in US dollars, with the price date |
| Real-time factor | Median and 90th percentile; for streaming, also seconds from end of speech to final text |
| Comparable | Whether its word accuracy is comparable to the best (section 3.2) |
| Points and score | Points per criterion and the weighted score (section 3.3) |

A second table gives normalised word error rate and term recall per cell for each configuration, marked as indicative. A third compares Teams with the recommended configuration on the Teams clips only, with Gulf and Levantine apart (section 3.5).

The report states the run's date, the manifest's SHA-256, the scorer's version, and the attributions the CC-BY sets require.

### 9.6 The scorer's runtime

The libraries the research names for scoring are Python libraries, so the scorer runs as its own Python program inside the pnpm package.
- **Python 3.12,** pinned in `packages/speech/eval/score/.python-version`.
- **Dependencies** are listed in `requirements.in` and locked with their hashes in `requirements.lock`, compiled with `uv pip compile --generate-hashes`. `eval:setup` creates a virtual environment in `packages/speech/eval/score/.venv`, which git ignores, and installs the lock with hashes required.
- **One way in and out.** `eval:score` starts `python -I -m score` from that environment as a child process of the Node harness. The run's outputs and references go in as JSON on standard input, and the scores come back as JSON on standard output.
- **Licences, still open.** The research gives `jiwer`'s licence as Apache-2.0 (`docs/research/speech-groundwork.md` section 3.1) and no licence for CAMeL Tools, `pyannote.metrics` or `uv`. Those three stay open until engineering checks each licence when the piece is added to the scorer in step 3e, before the scorer runs on any set, and records it, with its version, in `docs/architecture.md` section 2. This is open item 6 of `docs/meetings-and-minutes.md`. If a licence does not allow this use, that piece is written in our own code, from the steps of section 6 or the formula of section 7.2, and checked against the hand-worked fixtures.

## 10. Sanity-check sets

These prove the harness end to end and catch adapter faults. They are **not representative** of meetings, and every table that shows them says so: they are read sentences or YouTube speech, and read speech flatters every service (`docs/research/speech-groundwork.md` section 2.3). They never feed the recommendation, and their scores never appear in section 11.

| Set | Licence | What it is | Used |
|---|---|---|---|
| Common Voice Scripted Speech 27.0, Arabic | CC0-1.0, from the Mozilla Data Collective listing | Read single sentences from contributors with various accents; not a dialect corpus | A fixed sample of 200 clips, drawn once with a recorded seed |
| FLEURS `ar_eg` | CC BY 4.0, with attribution | Read speech; Egyptian, inferred from the code; the test split has 428 examples | A fixed sample of 200 clips from the test split, drawn the same way |
| MASC test sets | "Creative Commons Attribution" | Multi-dialect speech from YouTube channels; a public leaderboard used its test-clean (10.5 hours) and test-noisy (8.9 hours) sets | Only once the YouTube rights are confirmed, which the research could not do (section 2.2) |

- **Licences.** As `docs/research/speech-groundwork.md` section 2.2 quotes them. The research reads CC0 and CC BY 4.0 as allowing a company's evaluation, and advises a lawyer's check before any set is used (section 2.1). So the sets are downloaded only after the owner's lawyer has checked them (section 2). Engineering chose these sets under the owner's delegation (E4), and the owner can redirect that choice.
- **No speaker scores.** Speaker separation is not scored on them: Common Voice and FLEURS have one reader per clip, and the research does not say that MASC's references carry speaker turns.
- **Getting the sets.** Both are downloaded by hand from the pages `docs/research/speech-groundwork.md` section 2.2 cites, into `SPEECH_EVAL_DATA/sanity/common-voice-27-ar/` and `SPEECH_EVAL_DATA/sanity/fleurs-ar_eg/`, outside the repository.
- **Sampling.** `eval:sample-sanity` draws 200 clips from each with a seed it records, and writes `manifests/sanity.json` with each clip's SHA-256 and licence.
- **In step 3e** the samples run through `FAKE`, by hand and outside continuous integration, because the sets are downloaded by hand. The run leaves `packages/speech/eval/results/sanity-fake.md`, which records the manifest's SHA-256 and the SHA-256 of the run's raw outputs, and whose scores must equal the ones `FAKE`'s recorded edits predict. That proves the harness reads the sets, normalises real Arabic text, scores and writes the report. It says nothing about any service.
- **Once the owner's accounts exist and the pass marks are signed** (section 3.6), they run once through each configuration, as a check of the adapters before any customer audio is sent.
- **Closer sets.** The public sets closest to meetings (ZAEBUC-Spoken, ESCWA-CS, Mixat) have non-commercial or unknown licences. The research suggests asking their owners for written permission to evaluate (sections 2.3 and 4, question 12). They are not used without it.

## 11. Results

**Empty.** No service has been scored. This section stays empty until the customer's audio, recorded as Teams meetings in its own tenant, and the owner's accounts exist and the deciding run has happened (section 2). Nothing here is estimated, carried over from a vendor's claim or filled in from the sanity-check sets.

When the deciding run happens, this section receives, in this order:
1. the pass marks, with the date and the name of whoever signed, recorded before any service's result was seen;
2. the three tables of section 9.5;
3. the recommended service and configuration, or the statement that none passed, with each configuration's failed gate or pass mark;
4. the answer on Teams' own transcript (section 3.5).

## 12. After the recommendation

- The recommended service and region become the environment settings of `packages/speech` in production (`docs/architecture.md` section 1). The privacy notice names any processing outside the Gulf (E6).
- The phone recording route appears, and the recordings of Levantine or mixed Teams meetings go through the service (`docs/meetings-and-minutes.md` sections 10.4 and 10.5).
- The evaluation is run again before switching services, when a candidate releases a new model the owner wants considered, or when the customer's meeting mix changes. Where the speakers agreed to keep the set (section 5.4), earlier runs' kept outputs can be scored again with the same scorer.
