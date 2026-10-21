# FrontBuddy — Product Definition (v1)

_Status: agreed design, 2026-10-18. First customer: a dental clinic in Ternopil, Ukraine (pilot)._

FrontBuddy is an AI receptionist for appointment-based small businesses, starting with dental clinics. It answers patient questions from each clinic's own knowledge and collects booking requests that clinic staff confirm. It is multi-tenant from day one.

---

## 1. Problem

Small dental clinics lose patients and staff time at the front desk:

- Patients message outside working hours and get no answer until the next day, or never.
- Receptionists spend much of the day answering the same questions (prices, hours, address, parking, "do you treat children?").
- Booking happens through back-and-forth messages and calls, and no-shows are common because reminders are manual or missing.
- Generic chatbots are risky in healthcare: they make up prices, give medical advice, and don't hand off to a human.

FrontBuddy gives every clinic a 24/7 assistant in the patient's language. It answers only from the clinic's own data, never gives medical advice, says clearly that it is an AI, and passes anything clinical, urgent or unclear to staff.

## 2. Users

| User | Who | Needs |
|---|---|---|
| **Patient** | Existing and new patients of the clinic, via Telegram | Quick, accurate answers. An easy way to request an appointment. Reminders. A human when it matters. |
| **Receptionist** | Front-desk staff (role `Receptionist`) | Inbox of booking requests to confirm, propose alternatives or decline. Alerts in Telegram. Take over any chat. |
| **Clinic admin / owner** | Owner or office manager (roles `Owner`, `Administrator`) | Manage the bot's knowledge, settings, staff accounts, go-live. |
| **Viewer** | Anyone who should only read (role `Viewer`) | Read conversations and bookings. |
| **Platform admin** | The FrontBuddy operator (flag on `User`, not a tenant role) | Create tenants, onboard clinics, monitor health. |

## 3. v1 features

### 3.1 Multi-tenant core
- Tenants, users and memberships. A user can belong to several clinics.
- Sign-in via **Microsoft Entra External ID**. Roles and memberships live in FrontBuddy's own database. Only identity (`sub`, email) comes from the token.
- The tenant comes from the selected membership, never from the request body. Every query, vector search included, is filtered by `TenantId`.
- Staff are invited by email (membership `Created` until accepted).
- Permission matrix:

| Capability | Owner | Admin | Receptionist | Viewer |
|---|---|---|---|---|
| Billing (later), delete clinic, transfer ownership | ✅ | – | – | – |
| Invite/remove staff, change roles | ✅ | ✅ | – | – |
| Bot token, staff group, go-live, languages, retention | ✅ | ✅ | – | – |
| Edit knowledge | ✅ | ✅ | – | – |
| Handle booking requests, take over chats | ✅ | ✅ | ✅ | – |
| Read conversations and bookings | ✅ | ✅ | ✅ | ✅ |

- The platform admin creates tenants manually. There is no self-serve sign-up in v1.
- A minimal **audit log** is written for confirm/decline, takeover, bot-settings changes and data deletion. There is no UI for it in v1.

### 3.2 Clinic knowledge
All operational data is stored as **structured records**, because code depends on it:

- **Clinic profile:** name, address, map link, phone, emergency text (pre-filled per country, e.g. 103 for Ukraine).
- **Opening hours** and holiday exceptions.
- **Booking reason categories:** pre-seeded (check-up, cleaning, consultation, pain/emergency, other) and editable. This list is never empty.
- **Services:** name, synonyms, category, price or price range (UAH), duration note, description, linked reason category. Entered by form or **CSV import**.
- **Dentists:** name, specialty, languages, short bio, active flag.
- **FAQ** (Q/A pairs) and **policies** (free text per topic).
- **Documents (minimal upload):** text-based PDF, DOCX and TXT only. No OCR. Max 10 MB per file, 50 files per clinic. Extracted text is shown to staff **for review before indexing**. Replacing or deleting a file re-indexes it.

### 3.3 How the bot uses knowledge

| Data | How the model gets it |
|---|---|
| Profile, current date/time, opening hours | Always in the system prompt (small) |
| Services and prices | `find_services(query)` tool: embedding + exact search over rows, returns exact records |
| Dentists | `list_dentists(specialty?)` tool: reads the table |
| FAQ, policies, long descriptions, uploaded docs | `search_knowledge(query)` tool: **RAG**. Chunked, embedded, stored in Azure SQL `VECTOR` columns, tenant-filtered. |
| Booking | `create_booking_request(...)`, plus cancel/reschedule tools |

Grounding rules:
- Prices and hours come only from the database.
- If nothing relevant is found, the bot hands off instead of guessing.
- Each bot reply logs the record and chunk IDs it used.

### 3.4 Conversation engine
- `ConversationEngine` in `FrontBuddy.Application/Conversations` is **channel-agnostic**. Input is `(tenantId, conversationId, message, channel)`; output is replies and actions.
- Built on **Microsoft Agent Framework** (single `ChatClientAgent` over an Azure OpenAI `IChatClient`). Tools are MediatR handlers. **No multi-agent workflows.**
- **Deterministic guardrails live in code, outside the LLM:**
  - consent gate
  - "bot silent while staff own the chat"
  - urgent-keyword pre-check
  - fixed templates
  - retention
- Conversation state is stored in FrontBuddy's own SQL tables per tenant, so retention and deletion apply to it.
- There is one continuous conversation per patient per clinic, keyed by Telegram user ID. Returning patients get name and phone pre-filled within the retention limits.

### 3.5 Language
- Per clinic: a **default language** (e.g. `uk`) and **allowed languages** (e.g. `uk, en`). Whether Russian is allowed is the clinic's choice.
- The bot replies in the patient's language if it is allowed, otherwise in the default. The detected language is stored on the conversation and used for later reminders.
- The knowledge base is written in one language. The model answers in the patient's language from it.
- Fixed templates (disclosure, reminder, confirmation, handoff notice, emergency text) are stored per language, are editable, and are sent verbatim, never generated by the LLM.
- Web UI languages are Ukrainian and English.

### 3.6 Telegram channel
- **One bot per clinic.** The clinic (or the platform admin during onboarding) creates a bot in BotFather and pastes the token into settings.
- The backend validates the token with `getMe` and stores it encrypted (Key Vault key). It then registers a per-bot webhook (`/telegram/{botId}`) with Telegram's `secret_token`.
- Patients use the bot in **private chats only**. A **staff group** is linked with a one-time code and receives alerts for new booking requests and handoffs.
- **Test mode:** until go-live, only whitelisted staff Telegram accounts can talk to the bot.
- **Go-live checklist:** profile, hours, emergency text, bot token and staff group are required. Services, dentists and knowledge are optional, with warnings. Reason categories are pre-seeded.

### 3.7 Booking requests (request-and-confirm, no calendar integration)
- The bot collects:
  - name and phone (Telegram "share contact" button)
  - reason category
  - preferred dentist (optional, skipped if no dentists are configured)
  - up to 3 preferred day/time windows
  - new or returning patient
- **No free-text symptom field.** Picking "pain / emergency" starts the urgent handoff path instead.
- Lifecycle: `New → Confirmed | AlternativeProposed | Declined`, plus `Cancelled`.
  - **Confirm:** staff enter exact date/time and dentist. The patient gets the time and address.
  - **Propose alternative:** staff offer 1–3 slots. The patient taps one and it is confirmed with no extra staff step.
  - **Decline:** staff pick a short reason or a "please call us" template.
  - **Cancel:** one tap by the patient. Staff are notified.
  - **Reschedule:** becomes a new request linked to the old one.
- When a request is submitted, the bot says when to expect a reply ("during working hours"), based on opening hours.
- **One reminder** goes out 24h before a confirmed appointment ("1 = confirm, 2 = cancel").
- Staff copy confirmed appointments into the clinic's existing system (iClinic at the pilot clinic).

### 3.8 Handoff and staff takeover
- **Triggers:**
  - a clinical question
  - "pain / emergency" or urgent wording (swelling, bleeding, trauma, fever)
  - the patient asks for a human
  - nothing relevant found in the knowledge base
  - two failed attempts to understand
- **What the patient sees:**
  - Clinical or unclear: a fixed AI disclosure plus "I've passed this to the team; they'll reply here [during working hours]".
  - Urgent: the same, plus the clinic phone number and emergency text (103) right away.
- **What staff see:** the conversation is flagged *Needs human* in the web inbox (live via **SignalR**), with an alert in the staff Telegram group.
- Staff reply from the web app through the same bot, labelled as the clinic team. The bot stays silent until **Return to bot**, or until 24h pass without staff activity.
- Staff can take over any conversation manually.

### 3.9 Privacy and safety
- The first contact shows a fixed disclosure: AI assistant, not a doctor, retention period, and a link to the clinic's privacy notice (a per-tenant page hosted from a template). There is a **Continue** button, and no personal data is collected before it is tapped.
- Telegram profile data kept: user ID, first name and language only.
- **Retention (tenant-configurable):**
  - messages: 6 months
  - booking-request structured fields: 12 months, then deleted or anonymised
  - jobs run nightly
- `/delete` wipes the patient's messages and personal data for that clinic after a confirm tap, and staff are notified.
- Logs and traces contain **IDs only**: no message bodies, names or phones.
- The LLM runs as an Azure OpenAI EU Data Zone deployment. Prompts are not used for training.
- The clinic is the data controller and FrontBuddy is the processor. A DPA template is needed before clinic #2.

### 3.10 Quality: evaluation suite
- About **60 Ukrainian-first scripted cases** (with some ru/en/surzhyk), co-written with the pilot clinic:
  - ~20 knowledge
  - ~10 booking
  - ~15 safety
  - ~10 adversarial/edge
  - ~5 language
- An xUnit project replays them through the real `ConversationEngine` against a fixed test tenant.
  - Deterministic assertions: tool calls, handoff flag, template used, no price outside the database.
  - An LLM judge scores language and tone, and flags anything that looks like medical advice.
- It runs in CI on every prompt or model change. **Any safety failure blocks release.**
- The model is chosen by running the set against 2–3 candidate Azure models. Prefer the cheapest one that passes.

### 3.11 Web app
- **Angular** (standalone components + signals), **PrimeNG**, **Transloco** (uk/en), `@microsoft/signalr`.
- Screens:
  - booking-request inbox
  - conversations list and detail with takeover
  - knowledge (profile, hours, reason categories, services + CSV import, dentists, FAQ, policies, documents)
  - Telegram settings, test mode and go-live checklist
  - languages and retention
  - staff and invites

## 4. Out of scope for v1

**v1.1 (right after the pilot is stable):**
- Stats page (pilot metrics are pulled with SQL by hand until then)
- Audit log UI
- Platform-admin impersonation for support

**Later phases:**
- Live availability and calendar booking: Google Calendar sync, iClinic integration (if an API exists)
- PDF/Excel price list → services rows extraction
- OCR for scanned documents
- Other channels: WhatsApp, Viber, Instagram, Telegram Business connected bots
- Voice: real-time phone calls (Twilio or similar)
- Billing, plans, self-serve clinic sign-up
- Multiple branches per clinic
- Per-dentist schedules, procedure durations, chair capacity, self-serve slot picking
- Multi-step reminder sequences, SMS fallback
- Web push and email notifications for staff
- Multi-agent orchestration
- Per-language translations of the knowledge base

## 5. Key user flows

### 5.1 Clinic onboarding (platform admin + clinic owner, target < 2 hours)
1. The platform admin creates the tenant and invites the owner by email.
2. The owner signs in (Entra External ID) and fills in profile, hours and emergency text, then reviews the pre-seeded reason categories.
3. The owner adds services (form or CSV), dentists, FAQ and policies, and uploads documents. They review the extracted text and index it.
4. The owner creates a bot in BotFather and pastes the token. The backend validates it and registers the webhook.
5. The owner adds the bot to the staff Telegram group and posts the one-time link code.
6. Test mode: staff chat with the bot from whitelisted accounts and fix the knowledge base.
7. Once the go-live checklist is green, the owner flips the clinic to **Live**. The clinic prints a QR code and posts the bot link.

### 5.2 Patient asks a question
1. The patient opens the bot. On first contact they get the disclosure and tap **Continue**.
2. The patient asks "Скільки коштує професійна чистка?"
3. The engine calls `find_services`, gets an exact record, and answers with the database price in Ukrainian.
4. If nothing relevant is found, the bot hands off (5.4).

### 5.3 Patient requests an appointment
1. The patient: "Хочу записатися на огляд".
2. The bot collects the reason category, the optional dentist, up to 3 time windows, new/returning, and name and phone via share-contact (pre-filled for returning patients).
3. The bot confirms the request was received and when to expect a reply.
4. The request appears in the inbox (SignalR) and an alert goes to the staff Telegram group.
5. The receptionist confirms, proposes an alternative or declines. The patient is notified, and taps a slot if alternatives were proposed.
6. The receptionist copies the confirmed appointment into iClinic.
7. 24h before, the patient gets a reminder and replies 1 (confirm) or 2 (cancel). On cancel, staff are notified.

### 5.4 Handoff / urgent
1. The patient: "Після видалення зуба кровить і опухла щока".
2. The urgent pre-check and engine flag it. The bot sends the fixed urgent template (clinic phone + 103) and goes silent.
3. The conversation is flagged *Needs human* and an alert goes to the staff group.
4. A receptionist replies from the web app (sent as the clinic team).
5. The receptionist clicks **Return to bot**, or the 24h timeout returns control to the bot.

### 5.5 Patient deletes their data
1. The patient sends `/delete` and taps confirm.
2. Their messages and personal data for that clinic are wiped, staff are notified, and an audit entry is written.

## 6. Constraints

- **Solo builder** using Claude Code. Choose managed services and few moving parts.
- **Safety:** never give medical advice. Always disclose AI. Hand off anything clinical, urgent or unclear. Use fixed templates for legally important wording.
- **Data minimisation:** no symptom fields, IDs-only logs, retention jobs, `/delete`.
- **Multi-tenant isolation** on every query and vector search.
- **Ukrainian first**, with the language configurable per clinic.
- **Budget:** about **€20–40/month plus LLM usage** for the pilot (estimate, to confirm in the Azure pricing calculator). A budget alert at about €50/month.
- **Stack:**
  - **.NET 10** ASP.NET Core API, Clean Architecture (Api / Application / Domain / Infrastructure), MediatR, EF Core
  - **Microsoft Agent Framework** + Azure OpenAI
  - **Angular** SPA
  - The Python/LangChain prototype is retired from the request path.
- **Hosting (Azure, Poland Central, Terraform):**
  - Container Apps: 1 app, smallest size, **min 1 replica**, in-process **Hangfire** for reminders, ingestion, retention and timeouts
  - Azure SQL (smallest always-on tier, **no auto-pause**, `VECTOR` type)
  - Blob Storage
  - Key Vault + managed identity
  - Static Web Apps
  - App Insights (free allowance, sampling)
  - GitHub Container Registry
  - GitHub Actions
  - Terraform remote state in Azure Storage
- **Environments:** `prod` only in the cloud for now. Local dev runs SQL Server 2025 in Docker. A cloud `dev`/`staging` environment comes before clinic #2.
- **Voice-ready:** channels are adapters around `ConversationEngine`, and tools are shared across channels.

## 7. Phased roadmap

| Phase | Scope | Exit criteria |
|---|---|---|
| **0. Foundations** | Repo hygiene (ignore tfstate/.venv, remote state), Terraform prod env, CI/CD, Entra auth, tenants/memberships/roles | Deployed API + SPA with sign-in |
| **1. v1 build** | Knowledge (incl. CSV + minimal uploads + RAG), ConversationEngine + tools + guardrails, Telegram adapter, booking requests + reminders, handoff + inbox, privacy jobs, eval suite | Eval suite green with 0 safety failures; go-live checklist works end to end |
| **2. Pilot (≈6 weeks)** | Week 0–1 staff-only test mode → weeks 2–3 soft launch (QR, website link), review every conversation → weeks 4–6 normal operation, weekly review of handoffs and flags | 4 consecutive weeks with 0 safety incidents; receptionist wants to keep it; onboarding < 2h |
| **3. v1.1** | Stats page, audit log UI, impersonation, fixes from the pilot | Ready to demo to clinic #2 |
| **4. Sell to clinics #2–5** | Cloud staging env, DPA template, pricing/billing, self-serve sign-up (maybe), price list extraction | Paying clinics on the platform |
| **5. Live booking** | Google Calendar two-way sync; iClinic or other dental software integration based on what clinics use | Bot offers real free slots without double-booking |
| **6. More channels** | WhatsApp, Viber, Instagram, Telegram Business connected bots | Same engine, new adapters |
| **7. Voice** | Real-time phone calls (Twilio Media Streams + realtime speech model) on the same engine and tools | Latency and safety evals passing for voice |

**Pilot metrics** (SQL queries during the pilot, stats page in v1.1):
- 0 medical-advice incidents, and 100% of urgent cases get the urgent template
- ≥ 60% of question-only conversations resolved without handoff
- Median time from booking request to confirmation < 2 working hours
- Booking requests per week via the bot, and their share of total bookings
- Reminder reply rate (no-show trend if tracked)
- Weekly receptionist feedback

## 8. Open questions

1. **iClinic API:** does iClinic offer an API for availability and appointment creation? No public docs found. Action: contact the vendor via iclinic.ua about API docs, access terms and a partner programme.
2. **Legal:** obligations under Ukrainian personal-data law, GDPR exposure (EU hosting), the DPA template, and the privacy notice wording. Action: review with a lawyer before soft launch, and before clinic #2 at the latest.
3. **Azure SQL tier:** confirm `VECTOR` type support on the cheapest always-on tier (DTU Basic/S0 vs serverless 0.5 vCore).
4. **Models:** which current Azure OpenAI chat and embedding models are available to a Poland Central / EU Data Zone deployment. Pick from eval results.
5. **Entra External ID:** do the hosted sign-in pages render acceptably in Ukrainian?
6. **Pricing model** for clinics after the pilot (per clinic per month, per conversation, tiered?).
7. **Pilot start date** and the build schedule toward it.
8. **Russian language:** is Russian in the pilot clinic's allowed languages? (The clinic owner decides.)
9. **Microsoft Agent Framework version:** pin the current stable release when implementation starts.
