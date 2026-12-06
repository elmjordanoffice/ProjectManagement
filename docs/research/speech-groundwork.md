# Speech-to-text bake-off: groundwork

Prepared for: Almodeer (meeting transcription for a Gulf PMO).
Date of research: 6 December 2026. Every source below was checked on that date.
Format: each fact is followed by its source and the check date, like this: [URL, 2026-12-06].
"UNCONFIRMED" means I could not see the fact on the primary page itself.
Prices are list prices in US dollars. Per-hour figures marked "(my arithmetic)" are the vendor's per-minute price times 60.
This note does not score accuracy. Vendor accuracy claims are noted only as claims.

---

## 0. What matters most (short version)

1. Our servers will be in AWS me-central-1 (UAE). Amazon Transcribe has no endpoint there. Its nearest region is me-south-1 (Bahrain), and that is batch only. [https://docs.aws.amazon.com/general/latest/gr/transcribe.html, 2026-12-06]
2. Only Microsoft Azure documents a speech-to-text region inside the UAE. UAE North supports real-time and batch transcription. It does not support fast transcription, LLM Speech or custom-model training. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/regions?tabs=stt, 2026-12-06]
3. Most other vendors offer US and EU processing only. Only three Gulf options were found for speech-to-text: Azure UAE North and Qatar Central (real-time and batch), and Amazon Transcribe batch in Bahrain (`me-south-1`). [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/regions?tabs=stt, 2026-12-06] [https://docs.aws.amazon.com/general/latest/gr/transcribe.html, 2026-12-06] OpenAI has a UAE processing region, but it does not cover audio transcription. [https://developers.openai.com/api/docs/guides/data-residency, 2026-12-06] AssemblyAI suggests self-hosting its models on SageMaker or Docker for regions outside the US and EU. [https://www.assemblyai.com/docs/pre-recorded-audio/select-the-region, 2026-12-06] Details per vendor are in section 1.
4. Several vendors use customer audio for training unless you opt out. Deepgram does this by default. [https://developers.deepgram.com/trust-security/your-data, 2026-12-06] ElevenLabs' privacy policy says it trains on inputs and outputs, with an account opt-out. [https://elevenlabs.io/privacy-policy, 2026-12-06] AWS AI services may use content unless an organisation opt-out policy is set. [https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_ai-opt-out.html, 2026-12-06] Opt-outs must be set before any customer audio is sent.
5. Dialect "support" is mostly a locale label. Azure, Google and Deepgram list Gulf and Levantine country locales. Speechmatics has one "Global Arabic" pack that names Gulf and Levant. ElevenLabs, AssemblyAI and Soniox list one "Arabic" code. OpenAI's speech-to-text guide does not name Arabic at all; it only says it accepts ISO 639-1 codes. [https://developers.openai.com/api/docs/guides/speech-to-text, 2026-12-06] A locale label does not prove dialect accuracy. Only our own audio will show that.
6. Mixed Arabic-English audio is documented by Speechmatics (bilingual `ar_en` pack, "the same media file or stream"), AssemblyAI (STT-3.7, "native code switching"), Amazon (multi-language ID with `ar-AE`, speakers who "change languages mid-conversation"), ElevenLabs (secondary languages; multilingual live mode) and Deepgram (Nova-3 multilingual includes `ar`). Only ElevenLabs' Scribe v3 Live page explicitly says "mid-sentence". [https://elevenlabs.io/docs/capabilities/speech-to-text, 2026-12-06] Switching inside one sentence is UNCONFIRMED for the others. Azure and Google do not describe it for Arabic. Details below.
7. Most good public Arabic conversational datasets are non-commercial or research-only. Only CC0 and CC-BY sets are safe for a company's product evaluation, and those are read speech or YouTube speech, not meetings. The real test set must be the customer's own meetings, recorded with consent.

---

## 1. Candidate services

### 1.1 Microsoft Azure AI Speech

**Arabic locales.** The speech-to-text table lists 18 Arabic locales. All have real-time and batch support. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=stt, 2026-12-06]
- Gulf: `ar-AE`, `ar-BH`, `ar-KW`, `ar-OM`, `ar-QA`, `ar-SA`. [same URL, 2026-12-06]
- Levantine: `ar-JO`, `ar-LB`, `ar-PS`, `ar-SY`. [same URL, 2026-12-06]
- Others include `ar-EG`, `ar-IQ`, `ar-YE`, `ar-IL`, and North African locales. [same URL, 2026-12-06]
- All 18 Arabic locales are marked for fast transcription and for Azure LLM Speech. [same URL, 2026-12-06]
- MAI-Transcribe-2 and MAI-Transcribe-2.5 list Arabic as the language code `ar`, not by country. [same URL, 2026-12-06]

**Code-switching.** The language page says nothing about Arabic code-switching. [same URL, 2026-12-06]
- Multilingual post-stream refinement is ticked only for `ar-BH`, `ar-EG` and `ar-SA`. [same URL, 2026-12-06]
- The fast-transcription multilingual model (no locale given) supports only German, English variants, Spanish, French, Italian, Japanese, Korean, Portuguese (Brazil) and Chinese. Arabic is not in that list. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/fast-transcription-create, 2026-12-06]
- Language identification in fast transcription finds one main locale per file. [same URL, 2026-12-06]
- Batch language identification takes 2 to 10 candidate locales and has a "Continuous" mode. It works only with base models. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/batch-transcription-create, 2026-12-06]
- Language identification works at the language level. The page says: "Don't include multiple locales of the same language in your candidate list." So it cannot pick between `ar-AE` and `ar-JO`. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=language-identification, 2026-12-06]
- So Arabic-English switching inside one utterance is UNCONFIRMED for Azure. It must be tested.

**Diarization.**
- Batch: mono audio only. Maximum speakers must be less than 36. Files with diarization cannot exceed 240 minutes. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/batch-transcription-create, 2026-12-06]
- Fast transcription: 2 to 35 speakers (Python SDK text). Mono only. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/fast-transcription-create, 2026-12-06]
- Real-time diarization: 240 minutes per session. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-services-quotas-and-limits, 2026-12-06]
- No page gives a per-locale diarization list. Diarization for Arabic locales is UNCONFIRMED and must be tested. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=stt, 2026-12-06]

**Custom vocabulary (phrase list).**
- Phrase list is a runtime feature for real-time, fast and LLM Speech transcription. Batch transcription does not support it. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/improve-accuracy-phrase-list, 2026-12-06]
- Multilingual refinement: hard limit of 200 phrases and 3,200 characters. Monolingual: up to 200 recommended, not a hard limit. Beyond about 2,000 phrases, use custom speech. [same URL, 2026-12-06]
- In the custom-speech feature table, "Phrase list" is listed only for `ar-SA` among Arabic locales. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=stt, 2026-12-06] Whether phrase lists work for `ar-AE` or `ar-JO` is UNCONFIRMED.
- Custom speech (training with your own text or audio) is listed for all Arabic locales. [same URL, 2026-12-06]

**Batch vs streaming.** Real-time (streaming), fast (synchronous file) and batch (asynchronous) APIs all exist. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/improve-accuracy-phrase-list, 2026-12-06] [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/fast-transcription-create, 2026-12-06] [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/batch-transcription-create, 2026-12-06]

**Maximum file length.**
- Fast transcription and LLM Speech: under 500 MB and under 5 hours per file. [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-services-quotas-and-limits, 2026-12-06]
- Batch: 1 GB per file; 240 minutes if diarization is on. [same URL, 2026-12-06]
- MAI-Transcribe-2.5 default: 100 audio hours per day. [same URL, 2026-12-06]

**Regions.**
- "Azure Speech stores and processes speech data in the region where you create your resource." (Voice Live is an exception.) [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/regions?tabs=stt, 2026-12-06]
- UAE North (`uaenorth`) and Qatar Central (`qatarcentral`): real-time and batch only. No fast transcription, no custom training, no post-stream refinement. [same URL, 2026-12-06]
- EU regions with fast transcription include North Europe, West Europe, France Central, Germany West Central, Italy North, Sweden Central. [same URL, 2026-12-06]
- LLM Speech regions: Central India, East US, North Europe, Southeast Asia, West Europe, West US, West US 2. MAI-Transcribe also in Central US and Sweden Central. No UAE region. [same URL, 2026-12-06]

**Retention and training.**
- Real-time: audio is processed in server memory only; no data is stored at rest. [https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/speech-to-text/data-privacy-security, 2026-12-06]
- Fast transcription: audio and output are not stored after the response. Processing stays in the resource's region or data zone. [same URL, 2026-12-06]
- Batch: the customer chooses storage. Results in Microsoft storage are deleted by `timeToLiveHours` (6 hours to 31 days) or by a delete call. [same URL, 2026-12-06] [https://learn.microsoft.com/en-us/azure/ai-services/speech-service/batch-transcription-create, 2026-12-06]
- Whether Microsoft uses API audio for model training: not stated on the data-privacy page. UNCONFIRMED.
- Speech containers let audio be processed inside the customer's own environment, not sent to the cloud. [https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/speech-to-text/data-privacy-security, 2026-12-06] Whether Arabic locales are available in containers is UNCONFIRMED.

**Price per audio hour.** The public pricing page showed no figures in the fetched text. [https://azure.microsoft.com/en-us/pricing/details/speech/, 2026-12-06] Figures below are from the Azure Retail Prices API.
- West Europe: standard real-time $1.00; batch $0.18; fast $0.36; fast "promo" meter $0.10; custom batch $0.225; custom real-time $1.20; "enhanced feature" add-on $0.30. [https://prices.azure.com/api/retail/prices?$filter=armRegionName eq 'westeurope' and productName eq 'Azure Speech' and unitOfMeasure eq '1 Hour' and type eq 'Consumption', 2026-12-06]
- UAE North: standard speech to text $1.00. No separate batch meter appeared. [https://prices.azure.com/api/retail/prices?$filter=armRegionName eq 'uaenorth' and productName eq 'Azure Speech' and unitOfMeasure eq '1 Hour' and type eq 'Consumption', 2026-12-06] The batch price in UAE North is UNCONFIRMED.
- The pricing page notes MAI Transcribe-2 is a limited-time promotional offer through 31 December 2026. [https://azure.microsoft.com/en-us/pricing/details/speech/, 2026-12-06]
- The pricing page lists diarization and continuous language identification as real-time "Enhanced add-on features", billed per hour per feature. [https://azure.microsoft.com/en-us/pricing/details/speech/, 2026-12-06] That these map to the $0.30 "Enhanced Feature" meter above is my inference. UNCONFIRMED.

### 1.2 Microsoft Teams transcription (separate candidate, inside the customer's tenant)

This is not an API we would call per file. It runs in the customer's Microsoft 365 tenant. We would read the transcript afterwards.
- Supported spoken languages include Arabic (Saudi Arabia) and Arabic (United Arab Emirates). No Levantine locale is in the list. [https://learn.microsoft.com/en-us/microsoftteams/meeting-transcription-captions, 2026-12-06]
- Transcripts have timestamps and speaker attribution. They are stored with recordings in OneDrive and SharePoint. [same URL, 2026-12-06]
- Some features need Teams Premium. [same URL, 2026-12-06]
- Code-switching and custom vocabulary are not described on that page. UNCONFIRMED.
- Our app could read transcripts through Microsoft Graph. Permission: `OnlineMeetingTranscript.Read.All` (delegated or application). Application access also needs a tenant "application access policy". [https://learn.microsoft.com/en-us/graph/api/calltranscript-get, 2026-12-06]
- Format: WebVTT with `<v Speaker>` tags. If the tenant admin disables speaker attribution, that format returns 403 and an unattributed text format must be used. [same URL, 2026-12-06]
- A second tenant setting, "Graph API access to transcripts", can block all transcript requests (403 `GraphAccessToTranscriptsDisabled`). There is no workaround in the request. The API also works only while the meeting has not expired. [same URL, 2026-12-06]
- Data residency follows the customer's Microsoft 365 tenant. UNCONFIRMED (not checked).
- Cost: included in the customer's licences. UNCONFIRMED (not checked).

### 1.3 Google Cloud Speech-to-Text (Chirp 3)

**Arabic locales.** In the `us` and `eu` locations, `chirp_3` is listed for `ar-AE`, `ar-BH`, `ar-KW`, `ar-OM`, `ar-QA`, `ar-SA`, `ar-JO`, `ar-LB`, `ar-PS`, `ar-SY` and other Arabic locales. [https://docs.cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages, 2026-12-06]
- The `global` location offers only the older `long` and `short` models for Arabic. [same URL, 2026-12-06]

**Code-switching.** Chirp 3 can take `language_codes=["auto"]` or a list of several locales. [https://docs.cloud.google.com/speech-to-text/docs/models/chirp-3, 2026-12-06] Code-switching inside one utterance is not addressed. UNCONFIRMED.

**Diarization.** Chirp 3 supports diarization in sync and batch, not streaming, for languages that support it. [https://docs.cloud.google.com/speech-to-text/docs/models/chirp-3, 2026-12-06] In the language table, no Arabic row has the diarization tick. [https://docs.cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages, 2026-12-06] So Google appears not to diarize Arabic. (I read the first 100,000 characters of that page; the rest held no Arabic `eu`/`us` rows.)

**Custom vocabulary.** Speech adaptation is GA. Up to 1,000 phrases per request. Chirp 3 ignores numeric boost values. [https://docs.cloud.google.com/speech-to-text/docs/models/chirp-3, 2026-12-06]

**Batch vs streaming.** Streaming, sync and batch are all supported. [same URL, 2026-12-06]

**Maximum file length.** Sync: under one minute. Batch: 1 minute to 1 hour, or up to 20 minutes with word timestamps. [same URL, 2026-12-06] So meetings longer than an hour must be split.

**Regions.** The endpoints page lists only `us` and `eu` multi-regions. Data at rest and in use stays within Europe or the USA. [https://docs.cloud.google.com/speech-to-text/docs/endpoints, 2026-12-06] No Middle East region appears there or in the Arabic rows of the language table. [https://docs.cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages, 2026-12-06]

**Retention and training.** "By default, Cloud Speech-to-Text does not log customer audio data or transcripts." Data is used to refine products only where customers opted in. [https://docs.cloud.google.com/speech-to-text/docs/data-logging, 2026-12-06]

**Price per audio hour.** V2 standard recognition: $0.016 per minute for the first 500,000 minutes ($0.96 per hour, my arithmetic). Dynamic batch: $0.003 per minute ($0.18 per hour, my arithmetic). "Standard" models include `chirp` ("Speech-to-Text V2 only"). [https://cloud.google.com/speech-to-text/pricing, 2026-12-06] (Second reader: the live page returned no pricing text to my fetch tool. I confirmed these figures in the HTML copy of that page saved today at raw/gcp_pricing.html.) Whether `chirp_3` is billed at these rates is UNCONFIRMED.

### 1.4 OpenAI transcription models

**Models.** `gpt-transcribe` is the recommended file model. `whisper-1`, `gpt-4o-transcribe`, `gpt-4o-mini-transcribe` and `gpt-4o-transcribe-diarize` are deprecated and "will shut down on February 26, 2027". `gpt-live-transcribe` is for real-time audio. [https://developers.openai.com/api/docs/guides/speech-to-text, 2026-12-06]

**Arabic and dialects.** The guide does not mention Arabic or dialects. It accepts ISO 639-1 codes such as `en`. Arabic support is UNCONFIRMED. [same URL, 2026-12-06]

**Code-switching.** Not addressed directly. The guide says to use `prompt`, `keywords` and `languages` with `gpt-transcribe` "to improve transcription of domain terms and multilingual audio". [same URL, 2026-12-06]

**Diarization.** Only the deprecated `gpt-4o-transcribe-diarize` does speaker labels. It accepts up to four known-speaker clips of 2 to 10 seconds. It does not work in real-time sessions. [same URL, 2026-12-06] Whether `gpt-transcribe` will gain diarization is UNCONFIRMED.

**Custom vocabulary.** `gpt-transcribe` accepts `keywords`, one per line. No maximum count is stated. [same URL, 2026-12-06]

**Batch vs streaming.** File upload with optional `stream=true`; live audio uses real-time transcription. [same URL, 2026-12-06]

**Maximum file length.** 25 MB per file. No duration limit is stated. `chunking_strategy` is required for diarization (with `gpt-4o-transcribe-diarize`) on audio over 30 seconds; the page states no such rule for plain transcription. [same URL, 2026-12-06] Long meetings must be compressed or split.

**Regions.** For `/v1/audio/transcriptions`, regional processing exists only in the United States and Europe (EEA and Switzerland). The UAE region (`ae.api.openai.com`) offers regional storage and regional processing and needs a sales contact. But UAE processing covers only some models on `/v1/chat/completions`, `/v1/embeddings` and `/v1/responses`, not audio transcription. [https://developers.openai.com/api/docs/guides/data-residency, 2026-12-06]

**Retention and training.** API data is not used for training by default (since 1 March 2023). Abuse-monitoring logs are kept up to 30 days. The transcription endpoint is eligible for zero data retention. [https://developers.openai.com/api/docs/guides/your-data, 2026-12-06]

**Price per audio hour.** [https://developers.openai.com/api/docs/pricing, 2026-12-06]
- `gpt-transcribe`: $0.0045 per minute ($0.27 per hour, my arithmetic).
- `gpt-4o-transcribe`: $0.006 per minute ($0.36 per hour).
- `gpt-4o-mini-transcribe`: $0.003 per minute ($0.18 per hour).
- `gpt-4o-transcribe-diarize`: $0.006 per minute ($0.36 per hour).
- `whisper-1`: $0.006 per minute ($0.36 per hour).
- `gpt-live-transcribe`: $0.017 per minute ($1.02 per hour).
- Regional processing endpoints carry a 10% uplift for models released on or after 5 March 2026. Whether that covers `gpt-transcribe` is UNCONFIRMED.

### 1.5 ElevenLabs Scribe

**Models.** Scribe v3 (recorded audio), Scribe v3 Live, Scribe v2, Scribe v2 Realtime, and medical variants. [https://elevenlabs.io/docs/capabilities/speech-to-text, 2026-12-06]

**Arabic and dialects.** Arabic (`ara`) is listed. The vendor puts it in its "Good (>10% to ≤20% WER)" group; this is a vendor claim. No dialects are mentioned. [same URL, 2026-12-06]

**Code-switching.** Scribe v3 accepts secondary languages for mixed-language audio. Scribe v3 Live has a "Multilingual mode for mid-sentence language switches". [same URL, 2026-12-06]

**Diarization.** Scribe v3: up to 32 speakers. Live: `diarize=true`, no limit stated. [same URL, 2026-12-06]

**Custom vocabulary.** Batch: up to 1,000 keyterms of 50 characters each. Real-time: up to 100 keyterms and 1,000 characters in total. A keyterm library (Scribe v3 Live) holds up to 10,000 terms. [same URL, 2026-12-06]

**Batch vs streaming.** Both (WebSocket for real-time). [same URL, 2026-12-06]

**Maximum file length.** Up to 5 GB and up to 15 hours. Multichannel: up to 5 channels, under 15 hours combined. [same URL, 2026-12-06]

**Regions.** Standard customer data is stored in the US. Additional storage locations exist in the EU, India and Singapore; data residency is for Enterprise customers only. No Middle East location is listed. Processing "may nevertheless occur outside of the selected location". EU users may restrict processing to the EU by using Zero Retention Mode and the API, except for some optional integrations. [https://elevenlabs.io/docs/overview/administration/data-residency, 2026-12-06]

**Retention and training.**
- The privacy policy says: "We use your personal information to research, build, train and improve our AI models", including inputs and outputs. Users can opt out in the account's "Data use" menu; the opt-out applies only going forward. [https://elevenlabs.io/privacy-policy, 2026-12-06]
- Zero Retention Mode for speech-to-text is set per request with `enable_logging=false`. "Zero retention mode may only be used by enterprise customers." [https://elevenlabs.io/docs/api-reference/speech-to-text/convert, 2026-12-06] (Second reader: now confirmed on the page itself.)
- The privacy policy page shows "Updated 4 December 2026". [https://elevenlabs.io/privacy-policy, 2026-12-06]

**Price per audio hour.** Scribe batch $0.20; Scribe real-time $0.22; keyterm prompting add-on $0.05. [https://elevenlabs.io/pricing/api, 2026-12-06] (The table rows were not labelled by plan; the per-hour rate was the same in every row.)

### 1.6 Speechmatics

**Arabic and dialects.** Code `ar`, "Global Arabic", covering MSA and Arabic "spoken in the Gulf, Egypt, and the Levant". [https://docs.speechmatics.com/speech-to-text/languages, 2026-12-06]

**Code-switching.** Bilingual pack `ar_en`, "Ideal when transcribing Arabic and English in the same media file or stream". [same URL, 2026-12-06]

**Diarization.** Speaker diarization and channel diarization exist. Speaker sensitivity is 0 to 1 (default 0.5). [https://docs.speechmatics.com/speech-to-text/features/diarization, 2026-12-06] [https://docs.speechmatics.com/speech-to-text/batch/batch-diarization, 2026-12-06] Maximum speakers: UNCONFIRMED.

**Custom vocabulary.** Up to 1,000 words or phrases per job recommended. Hard limit 20,000 items. Entries over 6 words are dropped. `sounds_like` is supported. [https://docs.speechmatics.com/speech-to-text/features/custom-dictionary, 2026-12-06] Arabic-specific limits: not mentioned.

**Batch vs streaming.** Batch and real-time both exist. [https://docs.speechmatics.com/get-started/authentication, 2026-12-06] Whether `ar_en` works in real-time: UNCONFIRMED.

**Maximum file length.** Uploads must be under 1 GB (or pass a URL). No duration limit stated. [https://docs.speechmatics.com/speech-to-text/batch/limits, 2026-12-06]

**Regions.** Batch: EU1, US1, AU1 for all customers; EU2 and US2 for enterprise failover. Real-time: EU, US, AU, plus a global endpoint that may route anywhere. No Middle East region. [https://docs.speechmatics.com/get-started/authentication, 2026-12-06]

**Retention and training.** Batch audio, transcripts and config are kept 7 days unless deleted earlier. [https://docs.speechmatics.com/speech-to-text/batch/limits, 2026-12-06] The pricing page offers an "opt-in model-training discount" of 33%, which implies training is off unless you opt in. [https://www.speechmatics.com/pricing, 2026-12-06]

**Price per audio hour.** Enhanced: $0.75 batch, $0.80 real-time. Standard: $0.45 batch, $0.45 real-time. [https://www.speechmatics.com/pricing, 2026-12-06]

### 1.7 Deepgram

**Arabic and dialects.** Nova-3 monolingual codes: `ar`, `ar-AE`, `ar-SA`, `ar-QA`, `ar-KW`, `ar-SY`, `ar-LB`, `ar-PS`, `ar-JO`, `ar-EG`, `ar-SD`, `ar-TD`, `ar-MA`, `ar-DZ`, `ar-TN`, `ar-IQ`, `ar-IR`. Nova-2 and Flux do not list Arabic. [https://developers.deepgram.com/docs/models-languages-overview, 2026-12-06]

**Code-switching.** The Nova-3 multilingual list includes `ar`. [https://developers.deepgram.com/docs/models-languages-overview, 2026-12-06] Nova-3 multilingual covers 55 languages. [https://developers.deepgram.com/docs/multilingual-code-switching, 2026-12-06]

**Diarization.** Included free for pre-recorded audio; an add-on for streaming. [https://deepgram.com/pricing, 2026-12-06] Maximum speakers: UNCONFIRMED.

**Custom vocabulary.** Keyterm prompting: 500 tokens per request; 20 to 50 terms recommended. Works with Nova-3 monolingual and multilingual. [https://developers.deepgram.com/docs/keyterm, 2026-12-06] Arabic keyterm support: not stated. UNCONFIRMED.

**Batch vs streaming.** Both. [https://deepgram.com/pricing, 2026-12-06]

**Maximum file length.** 2 GB per pre-recorded file. No duration limit is stated. Requests that take over 10 minutes to process (Nova) return a 504 timeout. [https://developers.deepgram.com/docs/pre-recorded-audio, 2026-12-06] (Second reader: now confirmed on the page itself.)

**Regions.** Regional endpoints: US, EU (`api.eu.deepgram.com`), Australia, India. The default global endpoint has no residency guarantee. Data kept for model improvement may be processed outside the region. Billing metadata is processed in the US. [https://developers.deepgram.com/trust-security/your-data, 2026-12-06]

**Retention and training.** "Requests participate in the Model Improvement Program (MIP) by default, and Deepgram retains them." Opt out per request with `mip_opt_out=true`; then "Deepgram does not store your audio, text, transcripts, or synthesized audio after the response is returned". Usage logs are still kept. [https://developers.deepgram.com/trust-security/your-data, 2026-12-06]

**Price per audio hour.** [https://deepgram.com/pricing, 2026-12-06] (labelled "Promo pricing"; no end date is given; streaming was $0.0077 mono and $0.0092 multi before the promotion)
- Pre-recorded monolingual: $0.0043 per minute ($0.258 per hour, my arithmetic).
- Pre-recorded multilingual: $0.0052 per minute ($0.312 per hour).
- Streaming monolingual: $0.0048 per minute ($0.288 per hour); multilingual $0.0058 ($0.348 per hour).
- Keyterm prompting: $0.0013 per minute ($0.078 per hour). Streaming diarization: $0.0020 per minute ($0.12 per hour).

### 1.8 AssemblyAI

**Models and Arabic.** AssemblyAI-STT-3.7 (pre-recorded): 32 languages including Arabic, native code switching, keyterms up to 1,000 words, $0.21 per hour. Universal-2: 99 languages including Arabic, keyterms up to 200 words, $0.15 per hour. Real-time: STT-3.7-Realtime $0.30 and STT-3.7-Realtime-Agent $0.45 per hour of session time. [https://www.assemblyai.com/docs/getting-started/models, 2026-12-06]
- No Arabic dialects are mentioned. [https://www.assemblyai.com/docs/pre-recorded-audio/supported-languages, 2026-12-06]
- Universal-2 puts Arabic in its "Good accuracy (>10% to ≤25% WER)" group; this is a vendor claim. [same URL, 2026-12-06]

**Diarization.** Pre-recorded diarization uses `speaker_labels`; `max_speakers_expected` is a hard upper limit, with no numeric maximum stated. [https://www.assemblyai.com/docs/pre-recorded-audio/speaker-diarization, 2026-12-06] STT-3.7-Realtime lists "Realtime speaker labels". [https://www.assemblyai.com/docs/getting-started/models, 2026-12-06] Support for Arabic: UNCONFIRMED.

**Maximum file length.** 5 GB and 10 hours per file sent to `/v2/transcript`. Local uploads through `/v2/upload` are capped at 2.2 GB. [https://www.assemblyai.com/docs/faq/are-there-any-limits-on-file-size-or-file-duration-for-files-submitted-to-the-api, 2026-12-06]

**Regions.** "The pre-recorded API runs only in the US and the EU." The EU endpoint is `api.eu.assemblyai.com` (Frankfurt, Stockholm, Ireland). No Middle East region. For other regions the page suggests self-hosting on Amazon SageMaker or Docker. Account and usage data stay in the US. [https://www.assemblyai.com/docs/pre-recorded-audio/select-the-region, 2026-12-06]

**Retention and training.**
- "Only certain files submitted to the API, as permitted by the applicable contract, are used for model training." Files are excluded with a BAA, on European servers, or after opt-out. [https://www.assemblyai.com/docs/data-retention-and-model-training, 2026-12-06]
- Without a TTL or BAA, uploaded audio deletion begins at 24 hours (at most 48). Transcripts are deleted after 30 days. A TTL can be as low as one hour. [same URL, 2026-12-06]

### 1.9 Amazon Transcribe (added: we host on AWS)

**Arabic locales.** `ar-AE` ("Arabic, Gulf") and `ar-SA` ("Arabic, Modern Standard"), batch and streaming. No Levantine locale. [https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html, 2026-12-06]

**Code-switching.** Multi-language identification handles speakers who "change languages mid-conversation". `ar-AE` is in its supported list; `ar-SA` is not. Custom language models are not supported with it. [https://docs.aws.amazon.com/transcribe/latest/dg/lang-id-batch.html, 2026-12-06]

**Diarization.** Up to 30 speakers. [https://docs.aws.amazon.com/transcribe/latest/dg/diarization.html, 2026-12-06]

**Custom vocabulary.** Custom vocabulary size limit 51,200 bytes (adjustable quota). Each phrase up to 256 characters. [https://docs.aws.amazon.com/general/latest/gr/transcribe.html, 2026-12-06] Custom language models are not available for Arabic. [https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html, 2026-12-06] "Custom vocabularies can be used with all supported languages", using only that language's character set. [https://docs.aws.amazon.com/transcribe/latest/dg/custom-vocabulary.html, 2026-12-06]

**Maximum file length.** 28,800 seconds (8 hours) and 2 GB. [https://docs.aws.amazon.com/general/latest/gr/transcribe.html, 2026-12-06]

**Regions.** Batch endpoints include Middle East (Bahrain) `me-south-1`, but not `me-central-1` (UAE). No streaming endpoint in any Middle East region. EU batch regions include Frankfurt, Ireland, London, Paris, Stockholm, Zurich. [same URL, 2026-12-06]

**Retention and training.** AWS AI services "may use and store customer content for service improvement", possibly in another region. An AWS Organizations opt-out policy stops this. Amazon Transcribe is on the list of covered services. [https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_ai-opt-out.html, 2026-12-06] [https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_ai-opt-out_all.html, 2026-12-06] Job records are kept 90 days. [https://docs.aws.amazon.com/general/latest/gr/transcribe.html, 2026-12-06]

**Price per audio hour.** The pricing page text says batch "is priced at $0.006 per minute" ($0.36 per hour, my arithmetic) and streaming "at $0.01 per minute" ($0.60 per hour). Custom vocabulary and diarization are included. [https://aws.amazon.com/transcribe/pricing/, 2026-12-06] The region and tier these figures apply to is not shown in the page text (the original note said "US East"; that label is UNCONFIRMED). Bahrain prices: UNCONFIRMED.

### 1.10 Soniox (added: strong multilingual claims)

- Arabic `ar` is listed. All languages work in real-time and async. One unified model. [https://docs.soniox.com/stt/concepts/supported-languages, 2026-12-06]
- Arabic-English code-switching is claimed only on marketing pages. UNCONFIRMED.
- Diarization, custom vocabulary limits, file limits, training policy: UNCONFIRMED.
- Data residency: United States, European Union, Japan, India. Audio and transcripts stay in the chosen region for processing and storage. [https://docs.soniox.com/data-residency, 2026-12-06]
- Price: $0.10 per hour async, $0.12 per hour real-time. [https://soniox.com/pricing, 2026-12-06]

### 1.11 Regional Arabic providers (all UNCONFIRMED)

I found no primary documentation pages for these. Ask each for API docs, a trial key, a data-processing agreement and a hosting statement.
- **Munsit by CNTXT AI (UAE).** Press coverage says MSA plus 25+ dialects, API and on-premise deployment. UNCONFIRMED. [https://mena.entrepreneur.com/news-and-trends/cntxt-ai-launches-munsit-the-worlds-most-accurate-arabic/504008, 2026-12-06 — press, not primary]
- **HUMAIN Voice (Riyadh).** A third-party profile says 15+ dialects including Saudi, Khaleeji and Levantine, and data kept in Saudi Arabia. UNCONFIRMED. [https://www.voiceaispace.com/tool/humain-voice, 2026-12-06 — third party]
- **Intella (Egypt/Saudi-backed).** Press release claims 25+ dialects. UNCONFIRMED. [https://www.zawya.com/en/press-release/companies-news/intella-partners-with-deepgram-to-build-the-most-inclusive-language-product-on-the-market-h2fji4xr, 2026-12-06 — press]

### 1.12 Self-hosted baseline (optional)

- Whisper code and weights are MIT-licensed. [https://github.com/openai/whisper, 2026-12-06] It could run on our own AWS me-central-1 servers, so audio never leaves the UAE. Its Gulf and Levantine accuracy is UNCONFIRMED. Include it as a residency baseline, not as a favourite.

### 1.13 Summary table

| Service | Gulf locales | Levantine locales | Code-switch (doc) | Arabic diarization (doc) | Vocabulary | Max file | Gulf/ME processing | EU processing | Trains by default? | List $/audio hour |
|---|---|---|---|---|---|---|---|---|---|---|
| Azure Speech | AE, BH, KW, OM, QA, SA | JO, LB, PS, SY | Not for Arabic (UNCONFIRMED) | Diarization exists (batch, fast, real-time); no per-locale list, so Arabic UNCONFIRMED | Phrase list 200 (ar-SA listed); custom speech | 1 GB batch; 5 h fast | UAE North, Qatar Central (real-time, batch) | Yes | Not stated | $1.00 real-time; $0.18 batch; $0.36 fast (W. Europe) |
| Teams | ar-SA, ar-AE | None | UNCONFIRMED | Speaker attribution | UNCONFIRMED | n/a | Tenant (UNCONFIRMED) | Tenant | UNCONFIRMED | In licence (UNCONFIRMED) |
| Google Chirp 3 | AE, BH, KW, OM, QA, SA | JO, LB, PS, SY | Not addressed | No tick for Arabic | 1,000 phrases | 1 h batch | None | `eu` | No (logging off) | $0.96 standard; $0.18 dynamic batch (`chirp_3` UNCONFIRMED) |
| OpenAI gpt-transcribe | Arabic not named | — | Not addressed | Only deprecated model | `keywords` (no limit stated) | 25 MB | None for transcription (UAE processing covers chat, embeddings, responses only) | Yes | No | $0.27 |
| ElevenLabs Scribe v3 | `ara` only | — | Yes (secondary languages) | Up to 32 | 1,000 keyterms | 5 GB / 15 h | None | Enterprise | Yes, opt-out | $0.20 (+$0.05 keyterms) |
| Speechmatics | Global Arabic (Gulf named) | Global Arabic (Levant named) | Yes (`ar_en`) | Yes (max UNCONFIRMED) | 1,000 rec. / 20,000 max | 1 GB | None | EU1 | No (opt-in) | $0.75 Enhanced; $0.45 Standard |
| Deepgram Nova-3 | AE, SA, QA, KW | SY, LB, PS, JO | Multilingual includes `ar` | Yes (max UNCONFIRMED) | 500 tokens | 2 GB | None | EU endpoint | Yes, opt-out per request | $0.258 mono; $0.312 multi |
| AssemblyAI STT-3.7 | `ar` only | — | Yes (native) | UNCONFIRMED for Arabic | 1,000 words | 5 GB / 10 h (2.2 GB local upload) | None (self-host suggested) | EU endpoint `api.eu.assemblyai.com` | Per contract; not on EU | $0.21 |
| Amazon Transcribe | ar-AE (Gulf) | None | Yes (multi-language ID, ar-AE) | Up to 30 | 51,200 bytes | 8 h / 2 GB | Bahrain batch only | Yes | Yes, opt-out policy | $0.36 batch (region not shown) |
| Soniox | `ar` only | — | Marketing only | UNCONFIRMED | UNCONFIRMED | UNCONFIRMED | None (Saudi "coming soon" per marketing, UNCONFIRMED) | Yes | UNCONFIRMED | $0.10 async |

---

## 2. Evaluation audio we could legally use

### 2.1 Which licences allow a company to evaluate for a commercial product

I am not a lawyer. Ask counsel before using any set below. My reading:
- **CC0** (public domain dedication): allowed.
- **CC BY 4.0**: allowed, with attribution.
- **CC BY-NC, BY-NC-SA, BY-NC-ND**: not allowed without separate permission. The licence defines NonCommercial as "not primarily intended for or directed towards commercial advantage or monetary compensation". [https://creativecommons.org/licenses/by-nc/4.0/legalcode.en, 2026-12-06] Choosing a vendor for a paid product is directed at commercial advantage.
- **Research-only agreements** (for example QCRI's MGB-2 agreement): not allowed without a commercial licence.
- **LDC corpora**: non-members may not "develop or test products for commercialization". For-profit members "may conduct commercial technology development" with data received while members, "unless use of that data is otherwise restricted by a corpus-specific license agreement". [https://www.ldc.upenn.edu/data-management/using/licensing, 2026-12-06]
- **No licence stated**: do not use until the owner confirms terms.

### 2.2 Datasets

| Dataset | Licence (quoted) | Hours | Dialects | Multi-speaker conversation? | Reference transcripts? | Commercial evaluation? |
|---|---|---|---|---|---|---|
| Common Voice Scripted Speech 27.0, Arabic | "CC0-1.0" | 3.30 GB download (hours not shown) | Contributor accents; not a dialect corpus | No: read single sentences | Yes (the prompt text) | Allowed |
| FLEURS `ar_eg` | "cc-by-4.0" | "around 10 hours of supervision" per language for training; ar_eg test split is 428 examples | Egyptian (inferred from the code; the card does not spell it out) | No: read speech | Yes | Allowed (attribution) |
| MASC | "Creative Commons Attribution" | 1,000 hours | Multi-dialect, 700+ YouTube channels | Mixed YouTube genres | Train: raw YouTube subtitles; eval: manual | Allowed (attribution); YouTube rights UNCONFIRMED |
| SADA | Mirror card body: "CC BY-NC-SA 4.0"; mirror metadata: "cc-by-4.0" | About 667 hours | Mostly Saudi (Najdi, Hijazi, Khaliji) | TV shows, per-segment speaker fields | Yes | Treat as not allowed until the official Kaggle page is confirmed |
| Casablanca | "cc-by-nc-nd-4.0" | Not stated (13,637 rows; only validation and test sets released) | Algeria, Egypt, Jordan, Mauritania, Morocco, Palestine, UAE, Yemen | Not stated | Yes, with code-switching annotation | Not allowed |
| Mixat | Badge links to CC BY-NC-SA 4.0; "to be used for research purposes" | 15 hours | Emirati with English | Train: host-guest podcast; test: single speaker | Yes, English in Latin script | Not allowed |
| ESCWA-CS | Not stated (whether it is gated on Hugging Face is UNCONFIRMED; the page shows no gate) | 2.8 hours | Dialectal Arabic with English (and some French) | UN meetings | Yes | UNCONFIRMED: do not use yet |
| ZAEBUC-Spoken | Corpus licence not stated (the CC BY 4.0 on arXiv covers the paper) | 12 hours | MSA, Gulf, Egyptian, with English | Yes: Zoom meetings, multiple speakers | Yes | UNCONFIRMED: ask the authors |
| ArzEn | Not stated (project page returned 503; the ACL Anthology CC BY 4.0 footer covers the paper, not the corpus) | 12 hours | Egyptian with English | Spontaneous speech | Yes | UNCONFIRMED |
| MGB-2 | "QCRI-ALT Corpus License Agreement", "Research Use" | UNCONFIRMED (see note) | Al Jazeera broadcast | Talk-show style, inferred | Manual (untimed) plus aligned | Not allowed without QF licence |
| QASR | Abstract says "We make the corpus available for the research community"; no licence named | 2,000 hours | Al Jazeera, multi-dialect | Broadcast | Yes | Treat as not allowed until licence is confirmed (research-only is inferred, UNCONFIRMED) |
| LDC Gulf Arabic CTS (LDC2006S43) | "LDC User Agreement for Non-Members" | About 2,800 minutes | Colloquial Gulf | Yes: telephone conversations | Separate corpus LDC2006T15 | Only as an LDC for-profit member |
| LDC Fisher Levantine (LDC2007S02) | "LDC User Agreement for Non-Members" | 45 hours, 279 calls | Speaker regions: Jordan 60%, Palestine 15%, Lebanon 15%, Syria 8%, other 2% | Yes: telephone conversations | Separate corpus LDC2007T04 | Only as an LDC for-profit member |
| CS-FLEURS | Not stated in abstract | 128 h TTS training set; test hours not stated | Arabic-X pairs; Arabic-English not confirmed | No: read or synthetic | Yes | UNCONFIRMED |

Sources for the table, all checked 2026-12-06:
- Common Voice: "Common Voice Scripted Speech 27.0 - Arabic", CC0-1.0, 3.30 GB, on the Mozilla Data Collective listing. [https://mozilladatacollective.com/organization/cmfh0j9o10006ns07jq45h7xk, 2026-12-06] (Second reader: the originally cited https://commonvoice.mozilla.org/en/data shows none of this in its text; the figures are confirmed on the Mozilla Data Collective page instead.) "Effective October 2025, Mozilla Common Voice datasets are now exclusively available through Mozilla Data Collective". [https://huggingface.co/datasets/mozilla-foundation/common_voice_17_0]
- FLEURS: [https://huggingface.co/datasets/google/fleurs/raw/main/README.md] The card says the dataset "has a particular focus on read-speech" and uses sentences from FLoRes.
- MASC: [https://ieee-dataport.org/open-access/masc-massive-arabic-speech-corpus]
- SADA: [https://huggingface.co/datasets/m6011/sada2022/blob/main/README.md] (a mirror; the official Kaggle page https://www.kaggle.com/datasets/sdaiancai/sada2022 did not render).
- Casablanca: [https://huggingface.co/datasets/UBC-NLP/Casablanca]
- Mixat: [https://h-aldarmaki.github.io/mixat]
- ESCWA-CS: [https://huggingface.co/datasets/arbml/ESCWA/blob/main/README.md]
- ZAEBUC-Spoken: [https://arxiv.org/abs/2403.18182]
- ArzEn: [https://aclanthology.org/2020.lrec-1.523] The abstract says "A total of 12 hours are recorded", from informal interviews with 38 Egyptian bilingual students and employees. (Second reader: now confirmed on the page itself.) Project page http://arzen.camel-lab.com/ returned 503.
- MGB-2: [https://huggingface.co/datasets/QCRI/mgb2]. Note: the card says "approximately 2000 hours of Arabic TV programs" from 19 programmes (2004 to 2015). That matches QASR's published size, so the size of the MGB-2 release itself is UNCONFIRMED. The licence is a "NON-EXCLUSIVE RESEARCH USE LICENSE" that "expressly excludes Commercial Use". Commercial-use contact on the card: RSIMagreements@qf.org.qa.
- QASR: [https://aclanthology.org/2021.acl-long.177] The abstract says the corpus "contains 2,000 hours of speech" crawled from Al Jazeera. (Second reader: now confirmed on the page itself.)
- LDC Gulf: [https://catalog.ldc.upenn.edu/LDC2006S43]
- LDC Fisher Levantine: [https://catalog.ldc.upenn.edu/LDC2007S02]
- CS-FLEURS: [https://arxiv.org/abs/2509.14161]
- Test-set hours used by a public Arabic leaderboard: SADA 10.7 h, Common Voice 18 test 12.6 h, MASC test-clean 10.5 h and test-noisy 8.9 h, MGB-2 test 9.6 h. [https://arxiv.org/html/2412.13788v1]

### 2.3 What this means

- Read speech (Common Voice, FLEURS) is clean, single-speaker and scripted. Meetings are spontaneous, overlapping, noisy and code-switched. Read-speech scores will flatter every vendor.
- The only commercially safe sets with dialect variety are CC0/CC-BY: Common Voice, FLEURS and MASC. Use them only as a sanity check.
- The closest public sets to our use (ZAEBUC-Spoken, ESCWA-CS, Mixat) are meeting-like or code-switched, but their licences are non-commercial or unknown. We could ask the owners for evaluation permission.
- Gulf and Levantine telephone conversations exist at LDC, but need an LDC for-profit membership.
- The deciding test set should be two hours of the customer's own meetings, recorded with written consent.

---

## 3. Scoring method

### 3.1 Text normalisation (apply the same steps to reference and every hypothesis)

Keep two scores: "strict" (only steps 1, 2, 7, 8) and "normalised" (all steps). Report both.
1. Unicode normalisation to NFKC. CAMeL Tools provides `normalize_unicode`. [https://camel-tools.readthedocs.io/en/latest/api/utils/normalize.html, 2026-12-06]
2. Remove diacritics (harakat, tanween, shadda, sukun, superscript alef) and tatweel (ـ).
3. Alef forms (أ إ آ ٱ) to bare alef (ا). CAMeL Tools: `normalize_alef_ar`. [same URL, 2026-12-06]
4. Alef maqsura (ى) to yaa (ي). CAMeL Tools: `normalize_alef_maksura_ar`. [same URL, 2026-12-06]
5. Taa marbuta (ة) to haa (ه). CAMeL Tools: `normalize_teh_marbuta_ar`. [same URL, 2026-12-06]
6. Hamza on carriers (ؤ, ئ) to a fixed form, and remove madda. A public Arabic ASR leaderboard removes punctuation and diacritics and normalises "characters with Hamzas and Maddas". [https://arxiv.org/html/2412.13788v1, 2026-12-06]
7. Numerals: convert Eastern Arabic digits (٠–٩) to 0–9. The same leaderboard does this ("We also convert all Eastern Arabic numerals to Western Arabic numerals"). [same URL, 2026-12-06] Also converting Persian digits (۰–۹) is my suggestion; the leaderboard does not mention them. Also decide one form for spoken numbers ("خمسة" vs "5"). My suggestion: allow both by listing alternates (see 3.2).
8. Remove punctuation (Arabic ، ؛ ؟ and Latin). Lower-case Latin text.
9. Optional, report separately: map Gulf/loan letters (گ, ڤ, چ) to a fixed form; drop filler words (يعني، اه، امم، uh, um).

Compute word error rate (WER) and character error rate (CER). The `jiwer` package computes WER, MER, WIL, WIP and CER and is Apache-2.0 licensed. [https://github.com/jitsi/jiwer, 2026-12-06] CER matters in Arabic because clitics and spelling variants inflate WER.

### 3.2 Code-switched English words

- Reference rule: write English words in Latin script, as spoken. Mixat's original references do the same. [https://h-aldarmaki.github.io/mixat, 2026-12-06]
- Some systems write English in Arabic script (for example "ميتنج" for "meeting"). Score two ways:
  - Strict: a script mismatch counts as an error.
  - Lenient: allow a per-project list of accepted forms (meeting ↔ ميتنج ↔ ميتينغ). Score a token as correct if it matches any accepted form. The Mixat Hugging Face transcriptions add Arabic-script transliterations for this reason and point to a "PolyWER" paper. [https://h-aldarmaki.github.io/mixat, 2026-12-06] (I did not read the PolyWER paper; its method is UNCONFIRMED.)
- Tag each reference token as Arabic or English. Report WER on Arabic tokens, WER on English tokens, and overall.
- Also report errors within one word either side of each switch point. This shows whether a system breaks at the switch.

### 3.3 Diarization

- Diarization error rate (DER) = (false alarm + missed detection + speaker confusion) / total reference speech. `pyannote.metrics` implements this as `DiarizationErrorRate`. [https://pyannote.github.io/pyannote-metrics/reference.html, 2026-12-06]
- Its `collar` defaults to 0.0 seconds and `skip_overlap` defaults to False. [same URL, 2026-12-06] My suggestion: report DER with a 0.25-second collar, both with and without overlap.
- Also report: speaker-count error per file, and the share of words given to the wrong speaker.
- References need speaker turns with times (RTTM files).
- Some services do not diarize Arabic (Google's table shows no Arabic diarization). Mark those as "not supported", not as zero.

### 3.4 Names and terms accuracy (per-project glossary)

- Build a glossary for each test meeting: people's names (Arabic and English spellings), organisations, project names, places, acronyms (PMO, KPI, RFP), and product terms. List accepted variants for each.
- Count every glossary term in the reference.
- Term recall = correctly transcribed term occurrences / reference occurrences.
- Term false-insertion rate = glossary terms in the hypothesis that are not in the reference / hypothesis term count.
- Run each vendor twice: without boosting, and with the glossary loaded as its phrase list or keyterms. Report the gain.
- Score dates, money amounts and percentages as their own group. Minutes depend on them.

### 3.5 Cost per hour

- Use list price per audio hour, plus add-ons we would actually use (diarization, keyterms, regional-processing uplift).
- Note billing units (for example, Azure bills "in second increments"). [https://azure.microsoft.com/en-us/pricing/details/speech/, 2026-12-06]
- Note streaming products billed by session time, not audio time (AssemblyAI real-time). [https://www.assemblyai.com/docs/getting-started/models, 2026-12-06]

### 3.6 Turnaround

- For each file: wall-clock time from submit to final transcript.
- Report the real-time factor (processing time / audio length), median and 90th percentile.
- Use the same 60-minute file for all batch services, sent from the same AWS region.
- For streaming, measure time from end of speech to final text.

### 3.7 How much audio per condition (my recommendation, not sourced)

- Conditions: dialect (Gulf, Levantine) × microphone (good: close or headset; poor: room speakerphone or phone) × speakers (2 people; 4 or more). That is 8 cells.
- Two hours = 120 minutes = 15 minutes per cell.
- Build each cell from three 5-minute clips taken from three different meetings, with at least four different speakers per cell. This stops one speaker or room dominating.
- Keep natural code-switching. Tag it, do not force it.
- Aim for at least 150 glossary-term occurrences across the whole set.
- Compute confidence intervals with a paired bootstrap over clips (resample clips, score all vendors on the same sample).
- At this size, treat WER differences under about 3 to 5 points absolute as a tie. Treat per-cell results as indicative only; trust the overall ranking more.
- If a third dialect group (for example Egyptian or mixed) matters, add a third hour rather than thinning the cells.
- Reference transcripts: two transcribers per clip, then an adjudicator. Write a short transcription guide first (spelling of dialect words, English in Latin script, numbers, fillers, overlap marks).

---

## 4. Open questions for the product owner

1. **Data residency.** Must customer audio stay in the UAE? Is EU processing acceptable? Is Saudi processing acceptable? This alone removes most vendors. If UAE-only: Azure UAE North (real-time and batch), self-hosting, or a UAE regional vendor (UNCONFIRMED).
2. **Customer's Microsoft setup.** Does the PMO hold meetings in Teams? Do they have Teams Premium or Copilot? Will their admin allow our app Graph access to transcripts (application access policy)? Are many meetings in person instead?
3. **Accounts.** Which vendor accounts may we open? Azure subscription (ours or the customer's?), Google Cloud project, OpenAI (its UAE region needs a sales contact and does not process audio transcription), ElevenLabs (EU residency and zero retention are Enterprise), Speechmatics, Deepgram, AssemblyAI, Soniox, AWS (set the AI opt-out policy first), and regional vendors (need contact and trial).
4. **Training opt-outs.** Who confirms, in writing, that training is off for each vendor before any customer audio is sent? (Deepgram `mip_opt_out`, ElevenLabs opt-out or enterprise terms, AWS organisation policy, AssemblyAI opt-out or EU servers.)
5. **Budget.** API spend for the test is small. Two hours across about ten services, with repeats, should be tens of dollars (my estimate from the list prices above). The big costs are recording and human reference transcription. Is there budget for two transcribers plus an adjudicator for two hours of dialect speech? For LDC membership?
6. **Consent for sample meetings.** Will the PMO record real or role-played meetings? Consent must cover: recording, sending audio to named overseas processors, retention period, deletion on request, and use only for evaluation. Who drafts the consent form (Arabic and English)?
7. **Dialect mix.** What share of meetings are Gulf, Levantine, Egyptian or other? Which nationalities attend? This sets the cells.
8. **Rooms and microphones.** What hardware do their meeting rooms use? Laptops, room speakerphones, phones?
9. **Live or after the meeting?** Do users need live captions, or only minutes afterwards? Streaming narrows the list (for example, Amazon has no Middle East streaming endpoint).
10. **Glossary owner.** Who supplies the per-project names and terms list, and in which spellings?
11. **Pass mark.** What WER, term recall and DER would be "good enough" for generating minutes? Who signs this off before results are seen?
12. **Public datasets.** Should we ask the owners of ZAEBUC-Spoken, ESCWA-CS and Mixat for written permission to evaluate? Should counsel review the NC and research-only licences?
13. **Regional vendors.** Should we contact CNTXT (Munsit), HUMAIN Voice and Intella for docs, trial keys and a hosting statement?

---

Checked by a second reader on 6 December 2026. I reopened every cited primary page that would load and tried to refute each claim. What I changed:
- Section 0, item 3: it said no big API processes in the Gulf apart from Azure. Wrong. Amazon Transcribe has a batch endpoint in Bahrain (`me-south-1`), as item 1 already said. Added OpenAI's UAE region (not for transcription) and AssemblyAI's self-hosting suggestion.
- Section 0, item 5: OpenAI does not "list one Arabic code". Its guide does not name Arabic at all.
- Section 0, item 6: "inside one sentence" was overstated. Only ElevenLabs Scribe v3 Live says "mid-sentence". The others say same file or stream, mid-conversation, or "native code switching". Marked UNCONFIRMED for them.
- OpenAI regions: the note said the UAE region is storage only. Wrong. The UAE has regional processing, but only for some chat, embeddings and responses models, not audio transcription. Fixed in 1.4, the summary table and question 3.
- OpenAI file limits: `chunking_strategy` over 30 seconds applies to diarization, not to all transcription. Fixed. The quoted sentence about domain terms was slightly misquoted. Fixed.
- Azure: added that language identification cannot pick between Arabic locales, that no per-locale diarization list exists (summary table changed from "Yes" to UNCONFIRMED for Arabic), and that real-time diarization is a priced add-on (meter mapping UNCONFIRMED). Re-pointed the "real-time, fast and batch" claim to pages that name all three. Added the Graph "access to transcripts" tenant setting.
- Amazon: the "US East" label on prices is not in the page text; marked UNCONFIRMED. Added that custom vocabularies work with all languages.
- Upgraded from UNCONFIRMED to confirmed, on the page itself: ElevenLabs Zero Retention Mode (`enable_logging=false`, enterprise only), Deepgram 2 GB file limit, AssemblyAI file limits (5 GB, 10 hours; 2.2 GB upload) and EU host `api.eu.assemblyai.com`, Common Voice 27.0 Arabic CC0-1.0 3.30 GB (now cited to Mozilla Data Collective, not commonvoice.mozilla.org), ArzEn 12 hours, QASR 2,000 hours, FLEURS read speech and about 10 hours of training data per language.
- Datasets: ESCWA "gated" was not visible on the page; now UNCONFIRMED. QASR's quote was corrected and "research only" is now marked as an inference. LDC for-profit rights now carry the corpus-specific-licence caveat. Fisher Levantine percentages are speaker regions and include "other 2%". Casablanca releases only validation and test sets.
- Scoring: the Arabic leaderboard converts Eastern Arabic numerals only. Persian digits are now marked as my suggestion.
- Google prices: the live pricing page returned no text to my fetch tool. I confirmed the figures in the HTML copy of that page saved today (raw/gcp_pricing.html).
- Confirmed unchanged: Azure regions, locales, limits, phrase-list rules, Retail Prices API figures and data-privacy text; Teams languages; Graph permission `OnlineMeetingTranscript.Read.All` and the application access policy; Google Chirp 3, endpoints, Arabic rows (no diarization) and logging; OpenAI models, prices and data controls; ElevenLabs models, limits, prices and privacy policy; Speechmatics; Deepgram; AssemblyAI models and retention; Amazon endpoints, quotas, languages, diarization and opt-out list; Soniox; Whisper MIT; CC BY-NC definition; MASC, SADA, Casablanca, Mixat, ZAEBUC-Spoken, MGB-2 licence, LDC catalogue pages, CS-FLEURS; CAMeL Tools, jiwer and pyannote.metrics. The regional Arabic vendors stay UNCONFIRMED.
