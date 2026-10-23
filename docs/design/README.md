# FrontBuddy UI design

- **Source of truth:** the Claude Design canvas "FrontBuddy Design System" (private):
  https://claude.ai/artifact/76df1dFzgjt18EiVuSanBy
- **Synced:** canvas version `1792797637-8bb1`, on 2026-10-24. Re-sync `source/` and update this
  line whenever the canvas changes.
- **Tokens:** [`tokens.md`](tokens.md) covers colour (light and dark), type, spacing, radius,
  elevation and component sizes.

## What's in `source/`

Each `*.dc.html` file is one artboard's full HTML: exact markup, inline styles and the CSS
variables. `canvas.json` is the canvas index (pages, artboard titles and sizes).

How to read them:
- Use them as **reference for the Angular/PrimeNG build**. They are not production code. Ignore
  `support.js`, `<x-dc>`, `<helmet>`, `<sc-if>`/`<sc-for>` and the `DCLogic` script: those
  belong to the design tool.
- `data-props` in each file lists the variants (language, role, dark, state). `renderVals()`
  holds the sample uk/en copy, which is a good starting point for Transloco keys.
- Variant files (`InboxEmpty`, `InboxDark`, `ConversationHuman`, `ConversationTakeover`,
  `ConversationViewer`, `ConversationDark`) are thin wrappers. They import `Inbox.dc.html` or
  `Conversation.dc.html` with a different `state`/`mode`/`dark` prop, so the real markup lives
  in those two files.
- All names, phones and addresses in the artboards are sample data.

## Screens → features

Feature references point to [`../product.md`](../product.md).

| Area | Artboard(s) | Feature |
|---|---|---|
| Foundations | `Main` (tokens, components), `Sidebar`, `Topbar` (app shell) | All screens |
| Sign in | `SignIn` (uk), `SignInInvite` (en), `ClinicPicker` | 3.1 auth, invites, multi-clinic users |
| Booking inbox | `Inbox`, `BookingDialogs` (confirm / propose / decline), `InboxEmpty`, `InboxDark` | 3.7 booking requests |
| Conversations | `Conversation` (urgent), `ConversationHuman`, `ConversationTakeover`, `ConversationViewer`, `ConversationDark` | 3.8 handoff and takeover |
| Responsive | `InboxTablet`, `InboxMobile`, `ConversationTablet`, `ConversationMobile` | Inbox and chats at 768 / 390 px |
| Knowledge | `KnowledgeProfile`, `KnowledgeHours`, `KnowledgeReasons`, `KnowledgeServices`, `CsvImport`, `KnowledgeDentists`, `KnowledgeFaq`, `KnowledgePolicies`, `KnowledgeDocs`, `DocReview` | 3.2 clinic knowledge, minimal uploads |
| Setup | `Telegram` (token, staff group, test mode, go-live checklist), `GoLiveSuccess` | 3.6 Telegram channel |
| Setup | `Languages` (languages and retention) | 3.5 language, 3.9 privacy |
| Setup | `Staff` (staff and invites) | 3.1 roles |
| Platform | `Admin` (platform admin), `SystemStates` (toasts, live-update and reconnect behaviour, skeletons, empty states, errors, no-access, irreversible-delete confirmation) | 3.1 platform admin |

When specifying a UI feature with `/speckit-specify`, name its artboards, e.g. "UI:
`docs/design/source/KnowledgeServices.dc.html`, `CsvImport.dc.html`".

## Implementation notes

- Fonts are loaded from Google Fonts in the artboards. In the app, self-host Inter and
  JetBrains Mono, or keep the Google Fonts CSS link, and decide which before go-live.
- The sign-in design shows only **"Sign in with Microsoft"** and says there are no passwords
  and no self-sign-up. Entra External ID also supports email one-time codes and Google. Decide
  whether receptionists without Microsoft accounts need another option. This is an open
  question for the auth spec.
