# Microsoft Graph and Teams options for meeting features

Prepared for: Almodeer product owner and the PMO's IT administrator.
Research date: 6 December 2026. Every source below was opened and read on that date unless a line says otherwise.
Format: each fact is followed by its source and the date checked, like this: (URL, checked 2026-12-06).
UNCONFIRMED means I could not find the statement on the page itself.
I quote no accuracy numbers. Microsoft publishes none on the pages I read, and I did not use marketing claims.

---

## Summary for the product owner

- Free/busy: use `calendar: getSchedule`, not `findMeetingTimes`. getSchedule returns raw free/busy and working hours. findMeetingTimes adds its own logic, defaults to a Monday to Friday week, and supports delegated access only.
- Creating the meeting: create an Outlook **event** on the proposer's calendar with `isOnlineMeeting: true` and `onlineMeetingProvider: "teamsForBusiness"`. Do not use the standalone onlineMeetings create API. Microsoft says transcripts and recordings cannot be fetched for meetings created that way unless they are tied to a calendar event.
- Transcript and recording: three permission routes exist. (a) Delegated, as the organiser. (b) Application-wide, with an application access policy. (c) Resource-specific consent (RSC) per meeting chat. Delegated and application need tenant admin consent. RSC needs a Teams app installed in the meeting. App-only RSC can only be granted by an admin or the resource owner; for a meeting, the page names "a meeting organizer or presenter" as the person who consents (https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/rsc/resource-specific-consent, checked 2026-12-06). UNCONFIRMED: whether a tenant admin must also act first for RSC (for example, to allow our custom app). So "all three need admin action" is not shown on the pages.
- Arabic: Teams transcription lists only two Arabic locales: Arabic (Saudi Arabia) and Arabic (United Arab Emirates). No Gulf or Levantine dialect options are listed. No mixed Arabic and English mode is documented for the saved transcript.
- A visible bot that captures audio through Microsoft's own media platform must run on Windows Server in Azure, in C#/.NET. That platform is still described as developer preview. The page carries a date of 27 November 2018 (https://learn.microsoft.com/en-us/microsoftteams/platform/bots/calls-and-meetings/requirements-considerations-application-hosted-media-bots, checked 2026-12-06). This does not fit an AWS-only deployment.
- Storage: recordings and transcripts for non-channel meetings sit in the organiser's OneDrive. By default they expire after 120 days.

---

## 1. Reading free/busy to propose three slots

### Option A: `POST /users/{id}/calendar/getSchedule` (recommended)

- What it does: it returns free/busy information for users, distribution lists or resources over a time period (https://learn.microsoft.com/en-us/graph/api/calendar-getschedule?view=graph-rest-1.0, checked 2026-12-06).
- The response includes `scheduleItems` (status, start, end), an `availabilityView` string, and each person's `workingHours` (days of week, start time, end time, time zone) (same source, checked 2026-12-06).
- `availabilityView` codes: 0 = free or working elsewhere, 1 = tentative, 2 = busy, 3 = out of office (https://learn.microsoft.com/en-us/graph/outlook-get-free-busy-schedule, checked 2026-12-06).
- `availabilityViewInterval` defaults to 30 minutes. The minimum is 5 and the maximum is 1440 (https://learn.microsoft.com/en-us/graph/api/calendar-getschedule?view=graph-rest-1.0, checked 2026-12-06).
- Limits: up to 20 entities per call. The time period must be less than 62 days (https://learn.microsoft.com/en-us/graph/outlook-get-free-busy-schedule, checked 2026-12-06).
- If a time slot has more than 1000 entries, the call fails with code 5006 (https://learn.microsoft.com/en-us/graph/api/calendar-getschedule?view=graph-rest-1.0, checked 2026-12-06).
- Privacy: the person being looked up controls what is returned. Subject, location and isPrivate come back only for events with normal or personal sensitivity, and only if that person's calendar settings or sharing allow it. This holds even for administrators (https://learn.microsoft.com/en-us/graph/outlook-get-free-busy-schedule, checked 2026-12-06). We should ignore subjects even when they are returned, because we only need free/busy.
- Times come back in UTC unless the `Prefer: outlook.timezone` header is sent (https://learn.microsoft.com/en-us/graph/api/calendar-getschedule?view=graph-rest-1.0, checked 2026-12-06).

Permissions for getSchedule:
- The API page lists **Calendars.ReadBasic** as least privileged for delegated access (https://learn.microsoft.com/en-us/graph/api/calendar-getschedule?view=graph-rest-1.0, checked 2026-12-06).
- The permissions reference says Calendars.ReadBasic is delegated only. It shows "Admin consent required: No" (https://learn.microsoft.com/en-us/graph/permissions-reference, checked 2026-12-06).
- For application (no signed-in user) access, the API page also writes "Calendars.ReadBasic". The permissions reference has no application form of that name. The application permission is **Calendars.ReadBasic.All**: "Read basic details of calendars in all mailboxes", admin consent required: Yes (https://learn.microsoft.com/en-us/graph/permissions-reference, checked 2026-12-06). The two pages do not agree on the name. Test this before telling the customer.
- An older concept page still says the least privileged permission for getSchedule is Calendars.Read (https://learn.microsoft.com/en-us/graph/outlook-get-free-busy-schedule, checked 2026-12-06). The newer API page (updated May 2026) lists Calendars.ReadBasic. I would follow the API page.
- Narrowest choice: **delegated Calendars.ReadBasic**, called as the proposer (`/me/calendar/getSchedule`). The Teams application access policy (`New-CsApplicationAccessPolicy`) does not apply to calendar APIs. It covers only online meeting and virtual event permissions, and its steps "do not apply to other Microsoft Graph resources" (https://learn.microsoft.com/en-us/graph/cloud-communication-online-meeting-application-access-policy, checked 2026-12-06).
- Correction by second reader: Exchange Online does have its own way to limit application calendar permissions to some mailboxes. It is called RBAC for Applications, and it "replaces Application Access Policies" in Exchange. Its supported roles include "Application Calendars.Read" and "Application Calendars.ReadWrite", scoped by a management scope or an administrative unit. Calendars.ReadBasic.All is not in its list. The unscoped Entra grant must be removed, or the scoping has no effect (https://learn.microsoft.com/en-us/exchange/permissions-exo/application-rbac, checked 2026-12-06). This matters only for the application route, not the delegated route.
- Licence: the user needs an Exchange Online mailbox. UNCONFIRMED: I did not find a licence statement on the getSchedule pages.

### Option B: `POST /me/findMeetingTimes` (not recommended)

- It suggests times based on organiser and attendee availability. Microsoft says its algorithm "undergoes fine-tuning from time to time", so results can change for the same input (https://learn.microsoft.com/en-us/graph/api/user-findmeetingtimes?view=graph-rest-1.0, checked 2026-12-06).
- Delegated only. Least privileged: Calendars.Read.Shared. Application permissions are not supported (same source, checked 2026-12-06).
- Its default "work" domain uses each mailbox's work hours. Unless configured, these are Monday to Friday, 8am to 5pm (same source, checked 2026-12-06). This is the wrong week for the Gulf unless mailboxes are set up correctly. It also knows nothing about prayer times.
- Calendars.Read.Shared needs no admin consent. Its description is "Allows the app to read events in all calendars that the user can access, including delegate and shared calendars" (https://learn.microsoft.com/en-us/graph/permissions-reference, checked 2026-12-06). Unlike Calendars.ReadBasic, it does not exclude body, attachments and extensions (same source). That is broader than we need.
- Verdict: we compute slots ourselves, so getSchedule is a better fit and needs a narrower permission.

---

## 2. Creating the event with a Teams meeting, after one confirmation

### Option A: Outlook event with a Teams meeting (recommended)

- Call `POST /me/events` (or `/me/calendars/{id}/events`) with `isOnlineMeeting: true` and `onlineMeetingProvider: "teamsForBusiness"`. The response holds the join details in the `onlineMeeting` property (https://learn.microsoft.com/en-us/graph/outlook-calendar-online-meetings, checked 2026-12-06).
- First check that the calendar's `allowedOnlineMeetingProviders` includes Teams (same source, checked 2026-12-06).
- Once a meeting is online, you cannot change the provider or set `isOnlineMeeting` back to false (same source, checked 2026-12-06).
- Use `onlineMeeting.joinUrl`. Microsoft says `onlineMeetingUrl` "will soon be deprecated" (same source, checked 2026-12-06).
- Permissions: **Calendars.ReadWrite** (delegated, least privileged) (https://learn.microsoft.com/en-us/graph/api/user-post-events?view=graph-rest-1.0, checked 2026-12-06). Delegated Calendars.ReadWrite needs no admin consent. Application Calendars.ReadWrite needs admin consent and covers "all mailboxes" (https://learn.microsoft.com/en-us/graph/permissions-reference, checked 2026-12-06).
- Invitations: "When you create an event that includes attendees, the server sends invitations to all attendees ... and can't be configured" (https://learn.microsoft.com/en-us/graph/api/user-post-events?view=graph-rest-1.0, checked 2026-12-06). So the single confirmation from the proposer must come before the POST. There is no "create silently, send later" option.
- Use the optional `transactionId` property so that client retries do not create duplicate events. The create-event page only says it is set "to reduce unnecessary retries on the server" (same source, checked 2026-12-06). The event resource page says it lets the server "avoid redundant POST operations in case of client retries to create the same event" (https://learn.microsoft.com/en-us/graph/api/resources/event?view=graph-rest-1.0, checked 2026-12-06).
- `allowNewTimeProposals` is true by default, so invitees can propose a new time (same source, checked 2026-12-06).
- Admin prerequisite: the calendar route "assumes an administrator has set up Outlook for online meetings" (https://learn.microsoft.com/en-us/graph/choose-online-meeting-api, checked 2026-12-06).

### Option B: standalone onlineMeetings API (not recommended)

- `POST /me/onlineMeetings` "does not create or update any Outlook event" (https://learn.microsoft.com/en-us/graph/choose-online-meeting-api, checked 2026-12-06).
- Decisive point: the transcript and recording APIs do not support "meetings created using the create onlineMeeting API that aren't associated with an event on the user's calendar." Microsoft says: "If you want to retrieve meeting transcripts, use the Create event API instead" (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0, checked 2026-12-06). The recording page repeats the first sentence, about meetings not tied to a calendar event, but not the "use the Create event API instead" sentence (https://learn.microsoft.com/en-us/graph/api/callrecording-get?view=graph-rest-1.0, checked 2026-12-06).

### Optional follow-up: set meeting options on the Teams meeting

- To find the Teams meeting behind the event, call `GET /me/onlineMeetings?$filter=JoinWebUrl eq '{joinUrl}'`. Least privileged: **OnlineMeetings.Read** (delegated) (https://learn.microsoft.com/en-us/graph/api/onlinemeeting-get?view=graph-rest-1.0, checked 2026-12-06). Admin consent: No (https://learn.microsoft.com/en-us/graph/permissions-reference, checked 2026-12-06).
- `PATCH /me/onlineMeetings/{id}` can set `recordAutomatically`, `allowTranscription`, `allowRecording` and `meetingSpokenLanguageTag`. Least privileged: **OnlineMeetings.ReadWrite** (delegated). The application form needs OnlineMeetings.ReadWrite.All plus an application access policy (https://learn.microsoft.com/en-us/graph/api/onlinemeeting-update?view=graph-rest-1.0, checked 2026-12-06).
- `meetingSpokenLanguageTag` is "the spoken language used during the meeting for recording and transcription purposes" (https://learn.microsoft.com/en-us/graph/api/resources/onlinemeeting?view=graph-rest-1.0, checked 2026-12-06). The resource page's JSON example only shows "String". The "en-US" example is on the update page (https://learn.microsoft.com/en-us/graph/api/onlinemeeting-update?view=graph-rest-1.0, checked 2026-12-06). The update page also marks this property as not applying to in-progress meetings (same source). UNCONFIRMED: whether "ar-AE" or "ar-SA" is accepted. Test this.
- Online meetings expire 60 days after the start or end time. An update or activation extends this by 60 days (same source, checked 2026-12-06).

### How attendee responses come back

- Each attendee has `status.response`. Possible values: `none`, `organizer`, `tentativelyAccepted`, `accepted`, `declined`, `notResponded`. In the organiser's copy, an attendee who has not answered shows as `none` (https://learn.microsoft.com/en-us/graph/api/resources/responsestatus?view=graph-rest-1.0, checked 2026-12-06). Each response also carries a `time`.
- Webhooks: subscribe to `/me/events` (delegated) or `/users/{id}/events` (application). Least privileged permission: Calendars.Read for both (https://learn.microsoft.com/en-us/graph/outlook-change-notifications-overview, checked 2026-12-06).
- A delegated subscription can only watch the signed-in user's own mailbox (same source, checked 2026-12-06). This is fine, because responses land on the organiser's event.
- The limit is 1000 active Outlook subscriptions per mailbox, across all apps (same source, checked 2026-12-06).
- Maximum lifetime: 10,080 minutes (under 7 days) without resource data. With resource data it is 1,440 minutes (under 1 day). Microsoft lists event notification latency as "Unknown" (https://learn.microsoft.com/en-us/graph/api/resources/subscription?view=graph-rest-1.0, checked 2026-12-06).
- Outlook event subscriptions support lifecycle notifications, which help detect removed subscriptions or missed notifications (https://learn.microsoft.com/en-us/graph/outlook-change-notifications-overview, checked 2026-12-06).
- Design note (my inference, not from a page): a notification only says "this event changed". We then GET the event and compare `attendees[].status`. Keep a daily reconciliation poll as well, because latency is not guaranteed.

---

## 3. Getting the transcript and the recording after the meeting

### APIs

- List and get: `/me/onlineMeetings/{meetingId}/transcripts/{id}` and `/users/{userId}/onlineMeetings/{meetingId}/transcripts/{id}`, plus `/content` and `/metadataContent` (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0, checked 2026-12-06).
- Recordings: `/onlineMeetings/{meetingId}/recordings/{id}/content` returns `video/mp4` (https://learn.microsoft.com/en-us/graph/api/callrecording-get?view=graph-rest-1.0, checked 2026-12-06).
- Use `contentCorrelationId` to match a recording to its transcript (same source, checked 2026-12-06).
- The APIs work only while the online meeting has not expired (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0, checked 2026-12-06).
- Billing: "Starting August 25, 2025, the Teams APIs listed in this article are no longer metered" (https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/meeting-transcripts/overview-transcripts, checked 2026-12-06).

### Transcript format

- `/content` defaults to `text/vtt`: "WebVTT with timestamped utterances and `<v Speaker>` voice tags" (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0, checked 2026-12-06). Example from the page: `00:00:16.246 --> 00:00:17.726` then `<v User Name>This is a transcript test.</v>`.
- A second format, `application/vnd.microsoft.graph.transcript+text`, has timestamps but no speaker names. It and the related admin controls "take effect at the end of July 2026" (same source, checked 2026-12-06). That date has now passed, so the page implies they are in effect. We have not tested this.
- `/metadataContent`: the page's example response shows one JSON object per cue, with `speakerName`, `spokenText` and `spokenLanguage` (for example "en-us") (same source, checked 2026-12-06). The page shows this only in examples; it does not describe the format in prose. This is the most useful form for us, because it labels the language of each cue.
- The .docx transcript format "is deprecated as of May 31, 2023" (same source, checked 2026-12-06).

### Tenant admin switches that can block us

- "Graph API access to transcripts": when off, every transcript request returns 403 `GraphAccessToTranscriptsDisabled`, and creating or renewing a transcript subscription fails. Recording subscriptions are not affected (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0 and https://learn.microsoft.com/en-us/graph/teams-changenotifications-callrecording-and-calltranscript, both checked 2026-12-06).
- "Speaker attribution": when off, `text/vtt` returns 403 `SpeakerAttributionNotAllowed`. Only the unattributed format then works (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0, checked 2026-12-06).
- Both are set in the Teams admin center or with `Set-CsTeamsMeetingConfiguration` (same source, checked 2026-12-06).

### Permission routes

**Route 1: delegated, signed in as the organiser or an invitee**
- Transcript: delegated **OnlineMeetingTranscript.Read.All**. Recording: delegated **OnlineMeetingRecording.Read.All** (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0 and https://learn.microsoft.com/en-us/graph/api/callrecording-get?view=graph-rest-1.0, checked 2026-12-06).
- Both delegated permissions say "Admin consent required: Yes" (https://learn.microsoft.com/en-us/graph/permissions-reference, checked 2026-12-06).
- The transcript API "is also available to users who are part of the meeting calendar invite", for both private chat meetings and channel meetings (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0, checked 2026-12-06).
- Recording content: with delegated permissions, only the organiser can download it. Participants cannot, unless an admin unblocks this (https://learn.microsoft.com/en-us/graph/api/callrecording-get?view=graph-rest-1.0, checked 2026-12-06).
- No application access policy is needed for delegated calls. The policy is described only for application permissions (https://learn.microsoft.com/en-us/graph/cloud-communication-online-meeting-application-access-policy, checked 2026-12-06).
- Drawback (my inference): we must hold the organiser's refresh token to fetch the transcript after the meeting.

**Route 2: application-wide, with an application access policy**
- Application **OnlineMeetingTranscript.Read.All** and **OnlineMeetingRecording.Read.All**. Admin consent: Yes (https://learn.microsoft.com/en-us/graph/permissions-reference, checked 2026-12-06).
- "Tenant administrators must create an application access policy and grant it to a user", which lets the app fetch that user's meetings and artifacts (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0, checked 2026-12-06).
- The policy is created with `New-CsApplicationAccessPolicy` and assigned with `Grant-CsApplicationAccessPolicy` to named users, or with `-Global` to the whole tenant. Changes "can take up to 30 minutes" (https://learn.microsoft.com/en-us/graph/cloud-communication-online-meeting-application-access-policy, checked 2026-12-06).
- Narrowest form: grant the policy only to the PMO staff who organise project meetings, not `-Global`.
- For channel meetings, Microsoft says to use OnlineMeetingTranscript.Read.All with an application access policy (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0, checked 2026-12-06).

**Route 3: resource-specific consent (RSC), per meeting**
- **OnlineMeetingTranscript.Read.Chat**: "Read the transcripts of the meeting associated with this chat." **OnlineMeetingRecording.Read.Chat**: "Read the recordings of the meetings associated with this chat." Both are app-only (https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/rsc/resource-specific-consent, checked 2026-12-06).
- Scope: these RSC permissions apply "only to scheduled private chat meetings, not to channel meetings" (https://learn.microsoft.com/en-us/graph/api/calltranscript-get?view=graph-rest-1.0 and https://learn.microsoft.com/en-us/graph/teams-changenotifications-callrecording-and-calltranscript, checked 2026-12-06).
- Our Teams app must be installed in the meeting chat. "Authorized users can install your app in the meeting chat" (https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/meeting-transcripts/overview-transcripts, checked 2026-12-06).
- Who consents: for meetings, "a meeting organizer or presenter". However, "only administrators or resource owners can grant app-only RSC permissions". Tenant-wide "Microsoft Graph-based controls for chats and meetings" also apply (https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/rsc/resource-specific-consent, checked 2026-12-06).
- RSC permissions are not shown in the Entra admin center. They appear only in the Teams app install dialog (same source, checked 2026-12-06).
- UNCONFIRMED: whether an application access policy is still needed when only RSC is used. The get pages put the RSC permission and the policy note side by side without saying.
- UNCONFIRMED: which Teams admin center app policies must allow our custom app. I did not check that page.
- Conflicting statement: the overview page says "These APIs support private chat meetings, channel meetings, and ad hoc calls only in beta" (https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/meeting-transcripts/overview-transcripts, checked 2026-12-06). The v1.0 API pages do not repeat this. Test channel meetings on v1.0 before relying on them.

### Change notifications when a transcript or recording is ready

- Per meeting: `communications/onlineMeetings/{onlineMeetingId}/transcripts` (and `/recordings`). Delegated: OnlineMeetingTranscript.Read.All. Application: OnlineMeetingTranscript.Read.Chat (RSC) or OnlineMeetingTranscript.Read.All. RSC-only subscriptions add `?useResourceSpecificConsentBasedAuthorization=true` (https://learn.microsoft.com/en-us/graph/teams-changenotifications-callrecording-and-calltranscript, checked 2026-12-06).
- Per organiser: `users/{userId}/onlineMeetings/getAllTranscripts` and `getAllRecordings`, delegated or application `.All` (same source, checked 2026-12-06).
- Per Teams app: `appCatalogs/teamsApps/{id}/installedToOnlineMeetings/getAllTranscripts`. This covers scheduled meetings where our app is installed, but not channel meetings (same source, checked 2026-12-06).
- Tenant-wide: `communications/onlineMeetings/getAllTranscripts`, application only (same source, checked 2026-12-06).
- Important timing rule: "The notification for a transcript is sent only if the subscription happens before the transcription starts" (same source, checked 2026-12-06). So we should subscribe as soon as the event is created.
- Private channel meetings are not supported by these subscriptions (same source, checked 2026-12-06).
- If the expiry is more than 1 hour away, a `lifecycleNotificationUrl` is required (same source, checked 2026-12-06).
- Maximum lifetime for callTranscript and callRecording subscriptions: 4,320 minutes (3 days). Notifications usually arrive within 10 seconds of the file being generated, with a stated maximum of 240 minutes. Generation "may occur several minutes after the call ends" (https://learn.microsoft.com/en-us/graph/api/resources/subscription?view=graph-rest-1.0, checked 2026-12-06).
- Design note (my inference): a 3-day limit means meetings scheduled further out need a renewal job, or a per-organiser subscription renewed every 3 days.

### Who starts transcription, and can it be automatic?

- Transcription is "both a per-organizer and per-user policy setting". The organiser must have it on, and so must the person who starts it (https://learn.microsoft.com/en-us/microsoftteams/meeting-transcription-captions, checked 2026-12-06).
- The meeting policy "Transcription" toggle is On by default for new policies (`-AllowTranscription`) (same source, checked 2026-12-06).
- Guests cannot start transcription. People from another organisation cannot. Anonymous users must sign in. Organisers can limit it to organisers and presenters. It is unavailable if Copilot is turned off for the meeting (https://support.microsoft.com/en-us/office/i-can-t-transcribe-a-meeting-in-microsoft-teams-61f4c8e4-f2d1-4aeb-9b20-244c20fc3faa, checked 2026-12-06).
- Automatic: the meeting option is "Record and transcribe automatically". Admins control whether organisers see it with `Set-CsTeamsMeetingPolicy -AutoRecording Enabled|Disabled`. When allowed, it is **Off by default for each meeting**, and the organiser must turn it on per meeting (https://learn.microsoft.com/en-us/microsoftteams/manage-teams-auto-recording, checked 2026-12-06).
- That page also says "This setting doesn't apply to transcripts" (same source, checked 2026-12-06). This conflicts with the option's name. Test whether automatic transcription actually happens in the customer's tenant.
- Enforcing it for every meeting needs a meeting template or sensitivity label. "Only organizers with a Teams Premium license can use assigned meeting templates" (same source, checked 2026-12-06; also https://learn.microsoft.com/en-us/microsoftteams/recording-transcription-overview, checked 2026-12-06).
- Our app can set `recordAutomatically: true` through Graph (https://learn.microsoft.com/en-us/graph/api/onlinemeeting-update?view=graph-rest-1.0, checked 2026-12-06). UNCONFIRMED: whether Graph honours this when the admin `AutoRecording` policy is Disabled. My guess is that it does not.
- UNCONFIRMED: that Microsoft 365 Education A1 lacks the automatic option. A search summary said so, but I did not see it on a page I opened.
- Licences for basic transcription: none of the pages I opened lists which Microsoft 365 plans include it. The support article names only Teams Premium, and only for *translated* transcription (https://support.microsoft.com/en-us/teams/meetings/start-stop-and-download-live-transcripts-in-microsoft-teams-meetings, checked 2026-12-06). UNCONFIRMED: the exact plan list.

### Arabic support

- Teams live transcription lists **Arabic (Saudi Arabia)** and **Arabic (United Arab Emirates)**. No other Arabic locale and no dialect names (Gulf, Levantine, Egyptian) are listed (https://learn.microsoft.com/en-us/microsoftteams/meeting-transcription-captions, checked 2026-12-06; same two variants at https://support.microsoft.com/en-us/teams/meetings/start-stop-and-download-live-transcripts-in-microsoft-teams-meetings, checked 2026-12-06).
- One meeting spoken language is chosen. The organiser, co-organisers and the person who started transcription can change it. Users are told to make sure it "reflects the language everyone is speaking" (https://support.microsoft.com/en-us/teams/meetings/start-stop-and-download-live-transcripts-in-microsoft-teams-meetings, checked 2026-12-06).
- "Multilingual speech recognition" (Teams Premium or Microsoft Copilot licence) lets each participant pick a spoken language. The page lists English, Spanish, French, German, Italian, Portuguese, Chinese, Japanese and Korean, under a general "Supported languages" heading. **Arabic is not listed** (https://support.microsoft.com/en-us/teams/meetings/multilingual-speech-recognition-in-microsoft-teams, checked 2026-12-06).
- Code-switching (one speaker mixing Arabic and English) is not addressed on any page I read. UNCONFIRMED either way.
- Microsoft publishes no accuracy figures for Arabic on these pages. We must measure this ourselves on real PMO meetings (with consent) before promising quality.

---

## 4. A visible, named participant that captures audio

### Option A: Graph communications bot with application-hosted media

- It needs the `Microsoft.Graph.Communications.Calls.Media` .NET library. "Production application-hosted media bots must be deployed on a Windows Server guest Operating System (OS) in Azure" (https://learn.microsoft.com/en-us/microsoftteams/platform/bots/calls-and-meetings/requirements-considerations-application-hosted-media-bots, checked 2026-12-06).
- It must be written in C#/.NET. "C++ and Node.js APIs don't support access to real-time media" (same source, checked 2026-12-06).
- Hosting: Cloud Service, Service Fabric with VM Scale Sets, an IaaS VM, or AKS. Not an Azure web app (same source, checked 2026-12-06).
- Each VM needs an instance-level public IP and its own public port (same source, checked 2026-12-06).
- A call is pinned to the VM that accepted it. Stopping the VM drops the call (same source, checked 2026-12-06).
- At least two CPU cores, with a Dv2-series VM recommended; for other Azure VM types, four vCPUs is the minimum. The library must be the newest version or no more than three months old. Older versions "are deprecated and don't work after a few months" (same source, checked 2026-12-06).
- Status: "the Microsoft Real-time Media Platform for bots is in developer preview" (same source, checked 2026-12-06).
- Permissions: **Calls.JoinGroupCall.All** ("Join group calls and meetings as an app") and **Calls.AccessMedia.All** ("Access media streams in a call as an app"). Both are application only, admin consent Yes (https://learn.microsoft.com/en-us/graph/permissions-reference, checked 2026-12-06).
- A narrower per-meeting RSC version exists: **Calls.JoinGroupCalls.Chat** and **Calls.AccessMedia.Chat**, app-only (https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/rsc/resource-specific-consent, checked 2026-12-06).
- Legal rule: an app may not record or persist media until it has called `updateRecordingStatus` and received a success reply (https://learn.microsoft.com/en-us/graph/cloud-communications-media, checked 2026-12-06).
- UNCONFIRMED: whether the bot needs its own Teams or Microsoft 365 licence. I did not find a statement.

### Option B: service-hosted media

- It is meant for IVR: playing prompts, detecting tones, recording short voice clips (https://learn.microsoft.com/en-us/graph/cloud-communications-media, checked 2026-12-06).
- Live access to meeting audio for "recording, transcribing, translating" is described only for application-hosted media (same source, checked 2026-12-06). So service-hosted media cannot capture a meeting. This last sentence is my inference; the page does not say it directly.

### Option C: third-party meeting-bot platforms

**Recall.ai (hosted service)**
- Regions: US West, US East, EU (Frankfurt) and Asia (Tokyo). They are "completely separate deployments" and resources are region-local. No Middle East region is listed (https://docs.recall.ai/docs/regions, checked 2026-12-06).
- "By default the Teams bot will join meetings as an anonymous guest participant." By default it "cannot join meetings which only allow signed in users" (https://docs.recall.ai/docs/signed-in-teams-bots-overview, checked 2026-12-06).
- By default the bot must be let in from the lobby. Teams organisation settings can change this (https://docs.recall.ai/docs/microsoft-teams, checked 2026-12-06).
- UNCONFIRMED: where Recall's built-in transcription runs. A search summary said US (Oregon) for non-EU regions, but I did not read that on the page.

**Attendee (source-available, can be self-hosted)**
- The README says "Attendee is an open source API for managing meeting bots on platforms like Zoom or Google Meet." It "runs as a Django app in a single Docker image". "The only external services needed are Postgres and Redis" (https://github.com/attendee-labs/attendee, checked 2026-12-06).
- Licence (correction by second reader): the LICENSE file is the **Elastic License 2.0 (ELv2)**, not an OSI open-source licence. Its limits include: "You may not provide the software to third parties as a hosted or managed service, where the service provides users with access to any substantial set of the features or functionality of the software." It also forbids getting around licence-key functionality (https://github.com/attendee-labs/attendee/blob/main/LICENSE, checked 2026-12-06). Using it inside Almodeer needs a legal check against that clause. So "open source" in the README is the vendor's own label.
- Its docs list Microsoft Teams as a supported platform (https://docs.attendee.dev/, checked 2026-12-06).
- How it joins Teams: the docs page I opened does not say. The source code has a Teams setting `use_login` that defaults to `false` (https://github.com/attendee-labs/attendee/blob/main/bots/models.py, checked 2026-12-06). This suggests it joins as a guest unless a bot login is configured. This is a reading of code, not a documented statement.
- Data location: if we self-host, data stays where we run it, for example AWS me-central-1. This is my inference, not a vendor statement.
- UNCONFIRMED: the region of the hosted app.attendee.dev.

### Trade-offs, plainly

| | Microsoft media bot | Third-party hosted (Recall.ai) | Self-hosted, source-available (Attendee, ELv2) |
|---|---|---|---|
| Runs where | Windows Server in Azure only | Vendor regions: US, EU, Tokyo | Our AWS account |
| Fits our stack | No. Needs C#/.NET on Azure | Yes, via API | Yes, but we run it |
| Data leaves the UAE | Possibly. UNCONFIRMED: whether a UAE Azure region can host the bot; I did not check | Yes, no Middle East region listed | No, if hosted in me-central-1 |
| Admin consent | Yes (Calls.*.All), or RSC per meeting | None from Graph. Bot joins like a guest | None from Graph. Guest by default per source code (`use_login` defaults to false); not stated in docs |
| Lobby and sign-in-only meetings | Joins as an app identity | Guest by default; may wait in lobby; blocked from sign-in-only meetings | UNCONFIRMED in docs. Code has an optional bot login |
| Maturity | Developer preview | Commercial service | Source-available under Elastic License 2.0; we own reliability; licence limits hosted or managed service use |
| Recording notice | Must call updateRecordingStatus | Vendor handles it. UNCONFIRMED how | UNCONFIRMED |

My recommendation (opinion, not sourced): for the first customer, rely on Teams' own transcript (section 3) and show a visible "Almodeer is listening" notice through our Teams app. Revisit a bot only if Arabic transcript quality is poor and we need our own speech-to-text. If we do, a self-hosted bot in me-central-1 keeps data in the UAE. If that bot is Attendee, check the Elastic License 2.0 terms with a lawyer first.

---

## 5. Where Teams stores recordings and transcripts, and retention

- Non-channel meetings: stored in the meeting organiser's OneDrive. Channel meetings: stored in the channel's SharePoint site (https://learn.microsoft.com/en-us/microsoftteams/manage-teams-recording-expiration-policy, checked 2026-12-06).
- "Transcripts are stored together with meeting recordings in OneDrive and SharePoint storage" (https://learn.microsoft.com/en-us/microsoftteams/meeting-transcription-captions, checked 2026-12-06).
- Transcripts are "stored in the meeting organizer's OneDrive for Business". Organisers and co-organisers can download .docx or .vtt by default (https://support.microsoft.com/en-us/teams/meetings/start-stop-and-download-live-transcripts-in-microsoft-teams-meetings, checked 2026-12-06).
- Default expiry: "Meeting recordings and transcripts have a default expiration time of 120 days". Admins can set 1 to 99,999 days, or -1 (never) in PowerShell. A1 users have a maximum of 30 days. Changes affect only new recordings (https://learn.microsoft.com/en-us/microsoftteams/manage-teams-recording-expiration-policy, checked 2026-12-06).
- Expired files move to the recycle bin. For work or school accounts, items are "automatically deleted after 93 days, unless the administrator has changed the setting" (same source, checked 2026-12-06).
- Consequence for us: if we only keep a link, the transcript disappears after about 120 days. We should copy the transcript text into our own database (with the customer's agreement) and apply our own retention rules.
- UNCONFIRMED: the OneDrive data location for the customer's tenant. It depends on the tenant's Microsoft 365 data residency, which I did not check.

---

## 6. Table for the IT administrator

Minimum set for the recommended path: delegated access, with the proposer signed in.

| Permission | Type | Why we need it | Admin consent needed |
|---|---|---|---|
| Calendars.ReadBasic | Delegated | Read colleagues' free/busy with getSchedule to propose three slots | No (permissions reference). Your tenant's user-consent policy may still require admin approval |
| Calendars.ReadWrite | Delegated | Create the meeting event with a Teams link on the proposer's own calendar, after they confirm. Also used to read their events to see responses. Event subscriptions list Calendars.Read as least privileged; UNCONFIRMED that ReadWrite alone passes that check, so request Calendars.Read too if testing shows it is needed | No |
| OnlineMeetings.ReadWrite | Delegated | Find the Teams meeting behind the event, and set spoken language, recording and transcription options. Use OnlineMeetings.Read if we only look it up | No |
| OnlineMeetingTranscript.Read.All | Delegated | Read the transcript of meetings the signed-in user organised or was invited to, and subscribe to "transcript ready" notifications | **Yes** |
| OnlineMeetingRecording.Read.All | Delegated | Download the recording (organiser only). Leave this out if we only need the transcript | **Yes** |
| Teams meeting policy: Transcription on | Teams admin policy | Lets organisers transcribe | Admin setting (on by default) |
| Teams meeting policy: AutoRecording Enabled | Teams admin policy | Lets organisers use "Record and transcribe automatically" | Admin setting |
| Teams setting: Graph API access to transcripts on; Speaker attribution on | Teams admin setting | Without these, transcript calls fail or lose speaker names | Admin setting |

Alternative if the customer prefers a background service with no stored user tokens:

| Permission | Type | Why | Admin consent | Extra admin step |
|---|---|---|---|---|
| Calendars.ReadBasic.All | Application | Free/busy without a signed-in user. UNCONFIRMED that getSchedule accepts it: the getSchedule page names "Calendars.ReadBasic" for application, which does not exist as an application permission. The same page lists application Calendars.Read as a documented option | Yes | Applies to all mailboxes. Not in the Exchange RBAC for Applications role list. If scoping is needed, use application Calendars.Read scoped with the "Application Calendars.Read" role (https://learn.microsoft.com/en-us/exchange/permissions-exo/application-rbac, checked 2026-12-06) |
| Calendars.ReadWrite | Application | Create events as the proposer | Yes | Very broad ("all mailboxes"). Can be limited to some mailboxes with Exchange RBAC for Applications ("Application Calendars.ReadWrite" role, with a management scope or administrative unit), after removing the unscoped Entra grant (https://learn.microsoft.com/en-us/exchange/permissions-exo/application-rbac, checked 2026-12-06) |
| OnlineMeetingTranscript.Read.All | Application | Read transcripts | Yes | Application access policy granted to named organisers |
| OnlineMeetingRecording.Read.All | Application | Read recordings | Yes | Application access policy |
| OnlineMeetingTranscript.Read.Chat / OnlineMeetingRecording.Read.Chat | RSC (app-only) | Per-meeting access when our Teams app is in the meeting chat. Private scheduled meetings only | Granted at install by organiser or presenter, subject to tenant RSC controls; app-only RSC needs an admin or resource owner | Teams app must be allowed and installed |
| Calls.JoinGroupCall.All, Calls.AccessMedia.All | Application | Only if we build a Microsoft media bot | Yes | Azure Windows hosting |

Sources for this table: the permission rows in sections 1 to 4 above, all checked 2026-12-06.

---

## 7. Google Workspace equivalents (for the calendar interface)

Free/busy uses `freebusy.query` with `timeMin`, `timeMax` and `items`. `calendarExpansionMax` is at most 50 and `groupExpansionMax` at most 100. The listed scopes include `calendar.events.freebusy` and `calendar.freebusy` (https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query, checked 2026-12-06). To create an event with Google Meet, send `conferenceData.createRequest` with a new `requestId` and conference type `hangoutsMeet`, and set `conferenceDataVersion=1`. Use `sendUpdates: "all"` to email attendees (https://developers.google.com/workspace/calendar/api/guides/create-events, checked 2026-12-06). After the meeting, the Meet REST API exposes recordings (MP4 in Drive), transcripts (Google Docs in Drive) and smart notes. "Transcript entry data is available for 30 days after the conference ends" (https://developers.google.com/workspace/meet/api/guides/artifacts, checked 2026-12-06). `conferenceRecords.transcripts.entries.list` requires `meetings.space.created` or `meetings.space.readonly` (https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.transcripts.entries/list, checked 2026-12-06). UNCONFIRMED: which Google Workspace editions allow Meet recording and transcription, and whether Meet transcribes Arabic.

---

## Open questions for the product owner (tenant, licences, policies)

1. Is the customer's tenant on Microsoft 365 with Exchange Online and Teams for every PMO user? Which plans (E3, E5, Business Standard, other)? Does anyone have Teams Premium or Microsoft 365 Copilot?
2. Will the tenant admin grant consent for delegated OnlineMeetingTranscript.Read.All (and OnlineMeetingRecording.Read.All, if we want recordings)? Can ordinary users consent to the no-admin permissions, or does the tenant require admin approval for every app?
3. Do they prefer delegated access (we store each user's refresh token) or application access (admin creates an application access policy for named organisers)?
4. Are "Graph API access to transcripts" and "Speaker attribution" switched on in their Teams meeting settings?
5. Is the Teams meeting policy for PMO organisers set to Transcription On and AutoRecording Enabled? Will organisers accept turning on "Record and transcribe automatically" for each project meeting, or does the customer want Teams Premium templates to enforce it?
6. Are project meetings private (calendar) meetings or channel meetings? RSC covers private scheduled meetings only. Private channel meetings do not support transcript notifications.
7. What spoken-language setting should we use: Arabic (UAE), Arabic (Saudi Arabia), or English? Who in each meeting will set it? Mixed Gulf/Levantine Arabic and English is not documented as supported, so do they accept a pilot to measure quality on real meetings?
8. Does the customer allow copying transcripts out of OneDrive into Almodeer (hosted in AWS me-central-1)? Which retention period should we apply, given Teams' 120-day default?
9. Where is their Microsoft 365 data stored (UAE local datacentres or elsewhere)? Does that matter for their compliance team?
10. Is a visible meeting bot wanted at all? If yes, is a guest-style bot acceptable (lobby, "external" or "guest" label), or must it be an app identity, which pushes us to Azure and Windows?
11. Do they allow custom Teams apps? Do their Teams app policies let organisers install our app in meeting chats (needed for RSC and an in-meeting notice)?
12. Do they require explicit recording consent or audio announcements (Teams policies), and what notice must Almodeer itself show?
13. Do any users schedule from shared mailboxes or on behalf of executives? This affects who the "organiser" is and whose OneDrive holds the files.
14. Will any customers use Google Workspace instead of Microsoft 365 in the next year? This decides how much of the calendar interface to build now.

---

Checked by a second reader on 6 December 2026. I reopened every cited page (Learn pages through their published source or the rendered page, Microsoft support pages, Recall.ai and Attendee docs, the Attendee repository, Google developer pages). Permission names, admin-consent flags, limits, quotes and the 120-day expiry all matched. What I changed:
- Attendee licence: it is Elastic License 2.0, not open source in the OSI sense, and it limits use as a hosted or managed service. I fixed the section, the trade-off table and the recommendation, and replaced the UNCONFIRMED licence note.
- Attendee and Teams: I added that the source code's Teams `use_login` setting defaults to false (guest join), and marked it as code, not docs. I fixed the table row that said "joins like a guest" with no source.
- Calendar app scoping: "No application access policy applies to calendar APIs" was misleading. Exchange RBAC for Applications can scope application Calendars.Read and Calendars.ReadWrite to some mailboxes. I updated section 1 and the application-route table, and replaced the UNCONFIRMED note there.
- Summary on transcript routes: "All three need some tenant admin action" is not shown for RSC. The meeting organiser or presenter consents. I marked admin involvement for RSC as UNCONFIRMED.
- meetingSpokenLanguageTag: the "en-US" example is on the update page, not the resource page. Fixed the attribution.
- transactionId: the create-event page only says "reduce unnecessary retries". I added the event resource page, which supports the "no duplicates" reading.
- Recording page: it repeats only the first part of the create-onlineMeeting note. Clarified.
- Transcript admin switch: subscriptions fail on create or renew; recording subscriptions are unaffected. Added.
- The unattributed transcript format's "end of July 2026" date has passed. Noted.
- metadataContent: the "one JSON object per cue" shape comes from the page's example only. Noted.
- Calendars.Read.Shared: replaced "reads full event details" with the permission's own description.
- Media bot: added the four-vCPU minimum for non-Dv2 VMs, softened the "three months or it stops working" wording to the page's words, added the page's 2018 date, and marked "service-hosted media cannot capture a meeting" as my inference.
- Multilingual speech recognition: noted the language list sits under a general "Supported languages" heading.
