Subject: APP_019294 - every subscriber call returns E1951, needs your side

Dear AppLink Support,

Outbound calls now authenticate correctly: `subscription/query-base` returns `S1000` with
`baseSize` 0, from the two static addresses you added. Every call that names a subscriber is
refused, and it is the same error for every address format we tried:

    {"statusCode":"E1951","statusDetail":"Format of the address is invalid Or User Already UnRegistered","version":"1.0"}

Affected endpoints, all with the same body:

- `POST /subscription/send` with `action: "1"` (opt in)
- `POST /sms/send` to the same number
- `POST /subscription/getSubscriberChargingInfo`

Address formats tried, all returning E1951 unchanged: `8801969263237`, `tel:8801969263237`,
`+8801969263237`, `01969263237`, `tel:01969263237`. Since every format gives the identical
message, the address parsing is not the problem and neither is a subscription state.

To rule out our credentials, address registration or request shape, we ran the same endpoint with
`destinationAddresses: ["tel:all"]` and it succeeded:

    {"statusCode":"S1000","statusDetail":"Request was successfully processed.",
     "requestId":"1121320200462767","version":"1.0"}

So `sms/send` accepts our request and returns a real requestId. The refusal is specific to a named
subscriber address, which points at the whitelist entry or the operator's test list rather than at
our integration.

The number 01969263237 is the one entered in the application's Whitelisted Numbers field. It is
also the number we used for the opt-in attempt by SMS: we texted `NUTRI` to 21213 from it, got no
reply, and `baseSize` stayed 0, so the shortcode route did not create a subscription either.

Please check on your side

1. Does APP_019294 actually have 01969263237 registered as a whitelisted MSISDN, and in what
   format is it stored on your side? If the whitelist expects a different notation than ours, that
   would explain all five formats failing identically.
2. Is shortcode 21213 assigned to APP_019294? A message sent to it produced no response and no
   subscription, which suggests it is routed to another application. This has now been asked
   three times without an answer.
3. Does Limited Production require the operator (Banglalink) to add our test number to a
   separate list before MT SMS and subscription calls are accepted? If so, please request it.
4. Separately: please enable **Debit Requests** on the CaaS service. It currently reads NO, and our
   paid pass calls `/caas/direct/debit`, so it cannot run at all.

Timing

Our evaluation is this week. If someone can look at items 1 and 2 today, we can still demonstrate
a working subscription and a real SMS. Otherwise please tell us plainly that it moves to next
week, so we plan the demo around what works.

Thank you,
Atik Shahriar