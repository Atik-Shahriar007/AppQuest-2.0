Subject: APP_019294 - request for Active Production

Dear AppLink Team,

NutriScan (APP_019294) is approved for testing and we would like to request Active Production.

Testing status

- Application id: APP_019294, operator Banglalink, services SMS, CaaS and Subscription
- Outbound calls return `S1000`: `subscription/query-base` reports `baseSize` 0
- Requests leave from the two static addresses registered on the application
  (52.5.155.132 and 52.87.82.133), so the address no longer changes
- All four callbacks answer on `https://nutriscan-api-ei2v.onrender.com/applink/...`
- Whitelisted number used for testing: 01969263237

Requests

1. Please move APP_019294 to Active Production so that any Banglalink subscriber can opt in,
   not only the numbers on our whitelist.
2. Please confirm whether the subscription charging of 30.00 BDT monthly stays the same after
   the move, and whether the 20 percent CaaS revenue share also applies in production.
3. Please tell us if any additional information is needed from us for the production review.

What changes on our side once approved: our evaluation demo uses a real subscriber opting in by
SMS to shortcode 21213 and receiving a food safety alert, so the flow needs to work for a number
that we do not control.

Thank you,
Atik Shahriar