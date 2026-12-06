Subject: NutriScan (APP_019294) - submitted for approval, three questions

Dear AppLink Support,

I have submitted an API application for approval through the portal, and I have three questions
before we can send to real subscribers.

Application details
- Application name: NutriScan
- Application ID: APP_019294
- Portal account: Atik_Shahriar (Banglalink)
- Created: 6 December 2026

Services configured
- SMS: mobile originated and mobile terminated, shortcode 21213, keyword NUTRI, default sender
  address 21213, delivery reports enabled
- Subscription: monthly at BDT 30, OTP based subscription requests enabled
- CaaS: Mobile Account (Banglalink) enabled

Callback URLs set on the application
- SMS receive: https://notify-references-pharmaceuticals-intent.trycloudflare.com/applink/sms/receive
- SMS delivery report: https://notify-references-pharmaceuticals-intent.trycloudflare.com/applink/sms/report
- Subscription notification: https://notify-references-pharmaceuticals-intent.trycloudflare.com/applink/subscription/notify
- CaaS notification: https://notify-references-pharmaceuticals-intent.trycloudflare.com/applink/caas/notify

Allowed host address registered: 103.82.173.153

Requests
1. Please confirm that APP_019294 reached you. It shows Pending Approval on the portal.
2. Please send the callback source IP addresses, so our server can reject forged callback
   requests instead of accepting them from anywhere.
3. Please confirm that shortcode 21213 is assigned to this application, and that the default
   sender address should be set to it.

The callback URLs above are a temporary tunnel to a development machine, and will be replaced
with a deployed host before we go to Limited Production.

Questions
- The host address above is our university network's shared outbound address. Sending requires a
  fixed address, so we would like to know whether a shared network address is acceptable, or
  whether we should host the API on a dedicated server with its own address.
- Our CaaS configuration shows a 20 percent service charge. Please confirm whether this rate is
  standard for a Mobile Account direct debit, or if it is negotiable for a student project.
- Outbound delivery reports are enabled because our server requests them on every message. Please
  confirm the report callback URL above is registered correctly.

Note: an earlier application, APP_019269, was created on 30 November 2026 and discarded by
mistake on 6 December 2026. Everything above is configured on APP_019294, so the earlier one can
be ignored.

A short description of the application: NutriScan helps people in Bangladesh check packaged food
before buying. Users scan a barcode or photograph a label to see nutrition, additives and
allergens, compare products, and receive food safety alerts by SMS.

Thank you,
Atik Shahriar
