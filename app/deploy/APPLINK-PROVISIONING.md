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

## Callback URLs set on the portal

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
that service does not answer.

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

## Still missing

1. **Callback source IPs** from AppLink, so `APPLINK_CALLBACK_ALLOWED_IPS` can stop allowing
   every source. Right now the API accepts callbacks from anywhere.
2. **Active Production.** After testing on whitelisted numbers, request it from
   `devsupport@applink.com`.
3. **A stable host.** The callback URLs point at a laptop tunnel that dies on sleep.

## Local development

`app/.env` points every AppLink endpoint at the mock, so no account is needed to work:

```bash
node ~/.claude/plugins/cache/applink/applink/1.0.0/scripts/mock-applink.mjs --port 8089
```

The mock validates every request body against AppLink's own catalog and reports `OK` or the
`E13xx` code the platform would return. `GET /__report` lists what was sent.

To call the real platform, swap the endpoint lines in `.env` for the commented
`api.applink.com.bd` ones and set the real `APPLINK_PASSWORD`.
