# NutriScan status (27 Nov 2026)

Branch `v2-implementation`. Everything below runs locally; items marked **team** need an account,
approval or decision only the team can provide.

## Built and verified

| Area | State | How it was checked |
| --- | --- | --- |
| NQSS scoring (all 65 foods) | Done | Methodology worked examples (56, 76, 38.7) reproduced in tests |
| Data estimates and repairs | Done | Energy, free sugar, `0 g sugar` on sweet drinks, `0 mg sodium` with salt listed; all flagged in `data/validation-report.md` |
| Catalog in the app (140 products, images) | Done | Browser check, EN and BN |
| Halal / Child Safe / Better Alternatives | Done | Tests (12 halal products, caution items visible) |
| Sign-in (email) | Done | Real account signed in through the browser; token accepted by the API |
| Sign-in (Google) | Code done | **team**: enable the Google provider in Supabase |
| Profile, modes, history, favorites sync | Done | Rows appear in the database after sign-in |
| Nouri (free OpenRouter models) | Done | 30 of 30 eval cases pass on free models, see `data/nouri-eval-report.md` |
| Label OCR + review + score preview | Done | Unreadable photo correctly reported as unreadable |
| Compare (advanced part behind Premium/pass) | Done | Server gate tests |
| Premium: trial, subscription, passes | Done | Integration tests against an AppLink double + official validator |
| SMS alerts (opt-in), recalls, notifications | Done | Integration tests |
| USSD lookup | Done | Integration tests (ASCII, <=160 chars, session flow) |
| Contributions with photos, admin review, leaderboard | Done | Integration test |
| Expiry reminders (server + phone notification) | Done | Type-checked; phone notification needs a device test |
| Ingredient explainer | AI drafts for every catalog ingredient | **team**: review drafts, set `reviewed: true` |
| Reconciliation jobs | Done | Integration test |
| Deployment kit | Done | Docker image built and health-checked locally |

Tests: `pnpm test` (unit) and with `TEST_DATABASE_URL` set (integration), 107 passing.

## 29 Nov changes

- **NQSS v1.1**: new Ingredient Quality component (methodology section 4.9) applied as a 0.8-1.0
  multiplier, plus score ceilings (section 6.3). All 65 foods recalculated; per-product breakdown in
  `data/validation-report.md`. Product pages list every additive with its deduction and reason.
- **Nouri**: answers stream (`POST /api/nouri/stream`, server-sent events) with live status while it
  searches the catalog; Markdown is rendered (no raw `**`); product cards and follow-up questions
  come with each answer. Needs migration `0003_nouri_message_data` (`pnpm db:migrate`).
- **Personal care profile** (Health profile, second tab): skin, oral, hair, ingredient sensitivities
  and preferences. Personal care product pages flag matching ingredients; Nouri sees the profile.
- **UI pass** on the shared kit, Home, Discover, Profile, Product and Nouri per the AI-slop review.
- **Nouri answer quality** (second pass):
  - DeepSeek V4.1 Flash is now the first model, with the free models as fallback. They take over
    automatically when credits run out (HTTP 402). Measured cost: about 0.001 USD per answer.
  - New `rank_products` tool for "most protein", "least sugar" and "fewest additives" questions:
    one call instead of many searches.
  - Tools now return per-pack amounts, sugar in teaspoons, low/medium/high levels using UK FSA
    thresholds, and profile notes (diabetes, blood pressure, allergens, vegetarian).
    See `server/ai/nouri-facts.ts`.
  - The model writes the follow-up questions (`[[next]]` line, `shared/nouri-text.ts`).
  - Product cards match the product names the answer puts in bold.
  - The doctor line appears only when the user's own message raises a health issue.
  - `pnpm tsx scripts/nouri-eval.ts [models] [question numbers]` replays 9 test questions.
- **Community products**: users add a missing product with front and back photos. The label
  is read by a vision model, the user checks it, sees the score and its rank in the aisle, and
  sends it for review. It is visible only to the sender until a team member approves it in
  Team tools (where values can be corrected). Approval adds it to the global catalog at once
  (`community_products` table, `server/community.ts`). Needs migration `0004_community_products`.
- **Label reading** now uses Gemini 3.5 Flash Lite first: the free model returned no numbers.
- **Display font** Fraunces for headings and scores. Language and theme moved from the header
  to the top of Settings; the header has notifications and a Settings button.
- **Onboarding** (`app/onboarding.tsx`): welcome with a real score card and a language switch,
  then how you shop (Child Safe, Halal, goals), health conditions and allergies (optional), account
  (Google or email, or skip), and a summary that ends on "Scan your first pack".

## Team steps, in order

1. **AppLink done for now** (see `deploy/APPLINK-PROVISIONING.md`): app `APP_019294` created,
   SMS + Subscription + CaaS enabled, shortcode `21213`, default sender `21213`, subscription
   BDT 30 monthly, callbacks set. Submitted for approval on 6 Dec 2026; waiting on AppLink for the
   API password, the callback source IPs and approval. USSD is not enabled on this app.
2. **VPS with a fixed IP** and a domain; follow `deploy/README.md`. Register the VPS IP and the
   five callback URLs on the AppLink app; whitelist team numbers.
3. **Supabase**:
   - Database password -> `DATABASE_URL` for the VPS (the API currently uses a local Postgres).
   - Authentication -> Email: turn off "Confirm email" for the showcase, or add custom SMTP.
   - Authentication -> Providers -> Google: add a Google OAuth client (optional).
   - Add `nutriscan://auth-callback` and the web URL to the allowed redirect URLs.
4. **OpenRouter**: buy 10 USD of credits once (free models: 1000 requests/day instead of 50). The
   current key is capped at 0.25 USD, roughly 200 DeepSeek answers; after that Nouri falls back to
   the free models. Copy the new model order from `.env.example` into the VPS `.env`.
   Decide `OPENROUTER_DATA_COLLECTION` for production: `deny` (privacy, paid fallback answers)
   or `allow` (free models, users must be told messages may be stored).
5. **Content review**: ingredient drafts (`shared/catalog/ingredients.draft.json`) and the 30+
   flagged product records in `data/validation-report.md`.
6. **Submission (30 Nov)**: proposal PDF, demo video (show a real BDT 5 pass on a whitelisted
   number once AppLink approves; until then say clearly that payments are in test mode),
   GitHub link, declare the prototype and product database as pre-existing work.

## Known limits

- SMS alerts need a linked number, which today only comes from subscribing or buying a pass.
- 2- and 3-month plans are not offered (AppLink bills daily or monthly only).
- Push notifications to phones need an Expo/EAS project id; in-app notifications and
  on-device expiry reminders work without it.
- Free models are slower (5-30 s per Nouri answer) and rate-limited (20/min).
