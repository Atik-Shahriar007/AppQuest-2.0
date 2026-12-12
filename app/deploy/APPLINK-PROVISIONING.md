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
| SMS | MO on, MT on, shortcode `21213`, keyword `NUTRI`, default sender address `21213`, delivery reports on to `/applink/sms/report`, MT charging 2.00 BDT to subscriber |
| CaaS | Charging notification URL set, Mobile Account (Banglalink) on, 20% service charge, Debit Requests off, In-App Purchasing off |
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

## Callback URLs the portal must hold

AppLink has to change these itself: the application is read only after approval, so the portal
cannot be edited by us.

| Callback | Value |
| --- | --- |
| SMS receive | `https://nutriscan-api-ei2v.onrender.com/applink/sms/receive` |
| SMS delivery report | `https://nutriscan-api-ei2v.onrender.com/applink/sms/report` |
| Subscription notify | `https://nutriscan-api-ei2v.onrender.com/applink/subscription/notify` |
| CaaS notify | `https://nutriscan-api-ei2v.onrender.com/applink/caas/notify` |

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

## Submission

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

## Access control

| Field | Value |
| --- | --- |
| Allowed Host Address(es) | `103.82.173.153` |
| Whitelisted Numbers | `8801969263237` (national form `01969263237`) |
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

## Credentials

The API key arrived by email on 6 Dec 2026 and lives in `app/.env` as `APPLINK_PASSWORD`.
It is not in this file and not in the repository: `.env` is gitignored.

`.env` now points at `https://api.applink.com.bd`. To go back to the local mock, set the
endpoints to `http://127.0.0.1:8089` and `APPLINK_PASSWORD=mock-password`.

## Blocked: the host address moves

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

## Still missing

1. **Callback source IPs** from AppLink, so `APPLINK_CALLBACK_ALLOWED_IPS` can stop allowing
   every source. Right now the API accepts callbacks from anywhere.
2. **Active Production.** After testing on whitelisted numbers, request it from
   `devsupport@applink.com`.
3. **A stable host.** The callback URLs point at a laptop tunnel that dies on sleep.

## Local development

`app/.env` points at the live platform since the key arrived. To work offline, set the endpoints
to `http://127.0.0.1:8089` and `APPLINK_PASSWORD=mock-password`, then run:

```bash
node ~/.claude/plugins/cache/applink/applink/1.0.0/scripts/mock-applink.mjs --port 8089
```

The mock validates every request body against AppLink's own catalog and reports `OK` or the
`E13xx` code the platform would return. `GET /__report` lists what was sent.

The mock ignores source addresses, so the E1303 block does not stop local work: everything
except real delivery can be built and tested today.
