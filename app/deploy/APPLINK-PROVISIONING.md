# AppLink provisioning record

What is configured on the AppLink application, so nobody has to rediscover it.

## The application

| Field | Value |
| --- | --- |
| Portal | `https://user.applink.com.bd/` (API Apps) |
| Account | `Atik_Shahriar` (Banglalink operator account) |
| Name | NutriScan |
| Application ID | `APP_019294` |
| Created | 2026-12-06 |
| Status | **Limited Production** (approved 6 Dec 2026, "Approved for appquest 2.0") |
| Start time | 6 Dec 2026, 05:21 PM |

The previous record `APP_019269` (30 Nov 2026) was discarded on 6 Dec 2026 and cannot be
recovered. `APP_019294` replaces it; use this id everywhere.

## Enabled services

Only these three are on the application:

| Service | Settings |
| --- | --- |
| SMS | MO on, MT on, shortcode `21213`, keyword `nutriscan`, default sender `NutriScan`, delivery reports enabled. The portal shows MO and MT traffic charging off. |
| CaaS | Charging notification URL set, Mobile Account (Banglalink) on, 20% service charge, Debit Requests and In-App Purchasing on, OTP required, subscription not required, displayed range BDT 1–50 |
| Subscription | Response messages set, notification URL set, OTP API based subscription **on**, charging monthly 30.00 BDT |

USSD is not enabled on this application, so `APPLINK_USSD_SEND_URL` and `APPLINK_USSD_CODE`
stay empty. OTP endpoints work through the subscription and CaaS services.

## Hosted: Render (free)

The API and the web app run on Render from `render.yaml`.

| | URL |
| --- | --- |
| API | `https://nutriscan-api-ei2v.onrender.com` |
| Health | `https://nutriscan-api-ei2v.onrender.com/api/health` |
| Web app | `https://nutriscan-web-kglw.onrender.com` |

`nutriscan-web.onrender.com` is a different deployment that this repo does not control. An
earlier check of the wrong host spent a whole deploy cycle chasing a bundle that was never ours.

Render appended `-ei2v` to the service name because `nutriscan-api` was taken, so the value in
`render.yaml` for `EXPO_PUBLIC_API_URL` must match what the deploy log prints. Renaming the
service changes the URL and breaks the web build.

`DATABASE_URL` must be the **Session pooler** string (port 5432, host `...pooler.supabase.com`).
The Direct connection string resolves to IPv6 only, and Render has no IPv6, so migrations fail
with `ENETUNREACH`. That mistake cost one deploy.

`/api/health` reports `applink.proxied`. If that is `false` in production, `APPLINK_PROXY_URL`
was not set and every AppLink call will fail with E1303.

## Callback URLs verified in the portal on 15 December 2026

AppLink has to change these itself: the application is read only after approval, so the portal
cannot be edited by us.

| Callback | Value |
| --- | --- |
| SMS receive | `https://nutriscan-api-ei2v.onrender.com/applink/sms/receive` |
| SMS delivery report | `https://nutriscan-api-ei2v.onrender.com/applink/sms/report` |
| Subscription notify | `https://nutriscan-api-ei2v.onrender.com/applink/subscription/notify` |
| CaaS notify | `https://nutriscan-api-ei2v.onrender.com/applink/caas/notify` |

## Local phone-flow rehearsal

Use the development database only. The simulator and real AppLink must not share a database.
Run from `app/` after installing dependencies and applying the local migrations. The catalog is bundled.
Keep the Supabase public settings for ordinary app sign-in. Never put a carrier password, proxy or database URL into an `EXPO_PUBLIC_` variable.

Set these development-only values in the ignored `.env` alongside your local database and Supabase configuration.

```dotenv
APPLINK_APP_ID=APP_019294
APPLINK_PASSWORD=mock-password
APPLINK_SMS_SHORTCODE=21213
APPLINK_CALLBACK_ALLOWED_IPS=127.0.0.1,::1
APPLINK_SMS_SEND_URL=http://127.0.0.1:8089/sms/send
APPLINK_OTP_REQUEST_URL=http://127.0.0.1:8089/otp/request
APPLINK_OTP_VERIFY_URL=http://127.0.0.1:8089/otp/verify
APPLINK_SUBSCRIPTION_SEND_URL=http://127.0.0.1:8089/subscription/send
APPLINK_SUBSCRIPTION_QUERY_BASE_URL=http://127.0.0.1:8089/subscription/query-base
APPLINK_SUBSCRIPTION_CHARGING_INFO_URL=http://127.0.0.1:8089/subscription/getSubscriberChargingInfo
APPLINK_CAAS_DEBIT_URL=http://127.0.0.1:8089/caas/direct/debit
APPLINK_CAAS_OTP_VERIFY_URL=http://127.0.0.1:8089/caas/otp/verify
```

1. With local PostgreSQL running, use `npm run demo:local`. Open http://localhost:8119 in Firefox. The API runs on port 3000 and the carrier simulator on 8089.
2. Sign in, then open **Profile → Premium**. Verify **Local simulation** before proceeding. Use a dummy 019 or 014 number such as `01912345678`. Skip the free trial. The same number can only be linked to one account.
3. Select **Subscribe**, read the recurring price and tick consent. Send the code and confirm with `123456`. Check that the subscription reads REGISTERED. A wrong code should allow a retry on the same request.
4. Open **SMS alerts and test message**. Select **Send one test SMS**, then **Check delivery**. Expect DELIVERED. A test does not enable recurring alerts. Optionally turn recall alerts on and off.
5. Return to Premium. Choose **Cancel subscription**, then **Confirm cancellation**. Check UNREGISTERED. The SMS toggle alone cannot cancel recurring billing.
6. With no active Premium entitlement, choose **Buy 24-hour pass**. Use the same dummy number, confirm the one-time BDT 10 disclosure and enter `654321`. Check the expiry, advanced comparisons and Nouri's 20 messages per day limit. The charge callback grants the pass. No new subscription should appear.

Simulated OTPs do not send SMS or move money. Supabase sign-in and any actual Nouri conversations still use their configured services. Stop the demo with Ctrl+C. A restart clears the simulated carrier's in-memory state, while the local database retains its saved records.

## Live checklist for the whitelisted phone

1. Deploy the matching web and server changes together after review. Keep the live password, static proxy and production database on Render. Never upload the local `.env`. The eight endpoints above must instead use `https://api.applink.com.bd` with the same paths. Leave USSD and the development JWT secret unset.
2. Set `APPLINK_CALLBACK_ALLOWED_IPS` only if AppLink supplies fixed incoming addresses. The two Fixie addresses apply to outbound requests only. When configured, the allowlist applies to all callbacks. Without fixed addresses, production ignores incoming SMS and delivery reports. Subscription notifications must include the matching application ID and password. For CaaS, keep the random transaction ID private between the backend and AppLink. A pass requires a successful server-to-server OTP verification plus a matching notification with the full BDT amount and zero due. If verification times out, reconcile with support before attempting another payment.
3. Confirm the BDT 10 denomination with Support before a real debit. The portal displays a range and also mentions restricted denominations. The recurring BDT 30 rate is confirmed by the team. The OTP request does not set the recurring rate. Check the actual operator disclosure before confirming any payment.
4. Open [API health](https://nutriscan-api-ei2v.onrender.com/api/health) to wake the free instance. Expect `ok`, `database`, `applink.proxied`, `phoneLink`, `subscription`, `sms` and `payments` to be true, with `simulated` false. `callbackIpsConfigured` reports whether the optional allowlist is present. These checks cannot prove carrier delivery.
5. Open [NutriScan](https://nutriscan-web-kglw.onrender.com/). Follow the same steps above with the whitelisted Banglalink number and real codes. Only confirm if willing to incur charges. Subscription and pass together can cost BDT 40 plus any applicable charges. Cancellation stops future renewal and does not guarantee a refund. Never share OTPs. Check the SIM inbox and balance and record the time of each test.
6. If Premium is already active from a trial or pass, the server prevents a redundant pass purchase. If testing only the day pass, skip subscription entirely. For the full walkthrough, test subscription, SMS and cancellation first, then buy a pass only after all other Premium access has ended.

### How to interpret results

- **Subscription** uses `/otp/request` and `/otp/verify`. The code is valid for five minutes. REGISTERED or TRIAL unlocks access. INITIAL and REG_PENDING are not active. **Check with Banglalink** requests the status of the linked number. Cancellation uses `/subscription/send` with action `"0"`.
- **SMS** uses a separate `/sms/send` to the verified active subscriber. SUBMITTED or ACCEPTED does not establish delivery. Check the inbox and the receipt. The test is limited to once per minute. Never use `tel:all` to test one phone.
- **CaaS** uses `/caas/direct/debit` followed by `/caas/otp/verify`. P1003 means waiting for a code. The server uses the original requestCorrelator and grants access only after matching full settlement. If uncertain, check the previous payment and contact support instead of paying again.
- **Optional shortcode route**. Support confirmed that texting exactly `nutriscan` to `21213` from the whitelisted SIM can initiate a subscription. It is unnecessary for in-app purchases. It may trigger billing and cannot by itself identify a signed-in NutriScan user. Do not combine both routes in the same test.
- **E1951** can mean invalid address or unregistered subscriber. A whitelisted number is permitted to test but is not automatically subscribed. A successful base query or broadcast cannot prove delivery to a named SIM. If OTP fails, save endpoint, code, time in Bangladesh and request ID if available. Do not include passwords, proxy URLs or codes in logs or support tickets.

### Suggested support request

> For APP_019294, please confirm the current callback source IPs for CaaS charging, SMS delivery reports, incoming SMS and subscription notifications, and confirm whether BDT 10.00 is an allowed Mobile Account debit denomination with OTP. Please also confirm the final subscriber cost including tax.

## Archive

The notes below are historical. Use the current Render and simulator settings above.

<details>
<summary>Earlier provisioning, tunnels and host troubleshooting</summary>

### Historic: tunnel values, now dead

| Callback | Value |
| --- | --- |
| SMS Message Receiving URL | `https://notify-references-pharmaceuticals-intent.trycloudflare.com/applink/sms/receive` |
| SMS Delivery Report URL | `https://notify-references-pharmaceuticals-intent.trycloudflare.com/applink/sms/report` |
| Subscription Notification URL | `https://notify-references-pharmaceuticals-intent.trycloudflare.com/applink/subscription/notify` |
| CaaS Charging Notification URL | `https://notify-references-pharmaceuticals-intent.trycloudflare.com/applink/caas/notify` |

These are a cloudflared quick tunnel to the API running on this laptop (`localhost:3055`):

```bash
nohup cloudflared tunnel --url http://localhost:3055 --no-autoupdate > /tmp/cf.log 2>&1 &
grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' /tmp/cf.log
```

All four paths answered `200` over public HTTPS before submission. **A quick tunnel URL changes
every time cloudflared restarts, and dies when the laptop sleeps.** Each restart means editing
all four fields on the portal again. Before a real demo, deploy the API and replace them with
the deployed host, which also matches what `deploy/README.md` describes.

The `nutriscan-api.onrender.com` addresses in the earlier draft of this file were never valid:
Render appended `-ei2v` to the service name, so that host never existed. The tunnel above is
also dead, which is why the four values in the table at the top of this section have to be
registered by AppLink.

## Historical submission notes

`Send for approval` is the last button in the wizard, on the Settings step. It submits each
service separately, and a failure part way through leaves the application unusable: the wizard
then hangs on `Loading initial data` and refuses to reopen, because one service is
`pending-approve` while the others are still `draft`. That happened here: CaaS went through and
SMS and Subscription did not.

Recovery is the lifecycle endpoint the button itself calls:

```
PUT /prov-api/v2/life-cycle/request/APP_019294
{"remarks": "", "skipTax": null, "applyTax": null}
```

Read the current state at any time with `GET /prov-api/v2/app/APP_019294`; both need the
`X-PROVISIONING-JWT` value from `localStorage`.

## Original access control (superseded)

| Field | Value |
| --- | --- |
| Allowed Host Address(es) | `103.82.173.153` |
| Whitelisted Numbers | `test SIM on file with AppLink` |
| Default Sender Address | `21213` |

The default sender address is what subscribers see on an MT message, and it must be an alias
AppLink has provisioned. `21213` is the account shortcode, so outbound sends do not need a
`sourceAddress`; `server/alerts.ts` omits it and the platform fills in this default. Sending a
`sourceAddress` that is not provisioned fails with `E1331`.

Delivery reports are on because `server/alerts.ts` sends `deliveryStatusRequest: "1"` and the
API route `/applink/sms/report` consumes them. Turning the portal toggle off would leave that
request unanswered.

`103.82.173.153` is IUT's shared campus address. It has already moved once (see below). Add a
second address on a new line if a teammate calls from somewhere else.

## Original local configuration (superseded)

The API key arrived by email on 6 Dec 2026 and lives in `app/.env` as `APPLINK_PASSWORD`.
It is not in this file and not in the repository: `.env` is gitignored.

`.env` now points at `https://api.applink.com.bd`. To go back to the local mock, set the
endpoints to `http://127.0.0.1:8089` and `APPLINK_PASSWORD=mock-password`.

## Historical campus IP issue

`query-base` fails with **E1303** because requests leave from `103.82.173.158` while only
`103.82.173.153` is registered. The campus pool hands out different addresses over time.

An approved application is read-only: the card offers `View App` only, the wizard will not
open (`Loading draft data`), and the host field is disabled. So the address can only be changed
by AppLink, not from the portal. See `applink-ip-request-email.md`.

The permanent fix is a host with a fixed address, which is what `deploy/README.md` already
describes. Everything above still applies to it.

## Fixed address: Fixie proxy (free plan)

Solved without a server. `APPLINK_PROXY_URL` in `app/.env` sends every outbound AppLink call
through Fixie, which presents two static addresses that never change:

- `52.5.155.132`
- `52.87.82.133`

Traffic alternates between them, so **both** must be registered with AppLink or about half of the
calls fail. Measured from this machine: direct egress `103.82.173.159`, through the proxy the two
addresses above.

Free plan is Tricycle: 500 requests and 100 MB per month. Enough for testing and a demo, reset
monthly. Paid tiers start at 5 USD for 2,500 requests. Upgrading keeps the same addresses.

The proxy is used through `HttpsProxyAgent`, which opens a CONNECT tunnel; TLS to AppLink is
established inside it, so Fixie never sees the applicationId or password. Port 443 speaks TLS to
the proxy as well, keeping those credentials off the wire. Integration is in
`server/applink/client.ts` (`proxyAgent`, `isProxied()`), and applies only to HTTPS calls, so the
local mock on loopback still works with no proxy.

The campus address changed three times in one day (.153, .158, .159) while this was being
written, which is the argument for the proxy over registering a campus address.

### Historic: the free-server plan

Kept for reference if the proxy is ever unavailable. There is no budget for a server right now,
so the unblock plan is free, in this order.

**1. Ask for a block of addresses** (free, one email, `applink-ip-request-email.md`). Both
addresses seen so far, `.153` and `.158`, sit in `103.82.173.0/24`. If AppLink allows the block,
every address the campus hands out is covered and the problem never returns. The likely answer
is no, because they usually list single addresses.

The first email got this wrong and the mistake is worth not repeating: it asked a soft question
("is a shared address acceptable, or should we host on a dedicated server") buried among five
items, so the reviewer approved the application and skipped the question. State the addresses,
state the order of preference, and ask for a one-line confirmation instead of a judgement.

**2. Oracle Cloud always-free tier** (free, fixed public address). A card is needed for identity
verification, usually a refunded hold, and nothing is charged monthly. Region: Mumbai,
Hyderabad or Singapore. Deploy with the compose file in this folder. The only missing input is
the Supabase connection string for `DATABASE_URL`, which currently points at the local Postgres.

**3. Ask IUT's network office** to pin a static public address to one machine. Free if they
agree, and outside our control.

Registering only `.158` is the worst option: it works until the campus reassigns the address,
and then the whole cycle repeats.

</details>
