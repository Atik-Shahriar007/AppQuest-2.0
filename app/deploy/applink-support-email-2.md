Subject: APP_019294 - please enable CaaS Debit Requests and send callback IPs

Dear AppLink Support,

Thank you for adding the two host addresses and the four callback URLs. Outbound calls now
succeed: `subscription/query-base` returns `S1000` with `baseSize` 0, and the delivery report
URL you confirmed reaches our server.

Three items remain on our side before we can demo, all of them portal settings we cannot change.

1. **Enable Debit Requests on the CaaS service.** The CaaS configuration for APP_019294 currently
   has "Enable Debit Requests: NO" and "Enable In-App Purchasing: NO", with Mobile Account
   (banglalink) enabled. Our app charges for a pass through `/caas/direct/debit` followed by
   `/caas/otp/verify`, so with debit requests off the paid flow cannot run at all. Please enable
   Debit Requests, and confirm whether In-App Purchasing also needs to be on for that flow.

2. **Callback source IP addresses.** Please send the IP addresses AppLink posts callbacks from.
   `APPLINK_CALLBACK_ALLOWED_IPS` is currently empty, which means our server accepts a callback
   from any address on the internet. That is fine for testing and not acceptable for a
   production deployment, since a forged charging notification could start a charge.

3. **Shortcode confirmation.** Please confirm that shortcode 21213 is assigned to APP_019294 and
   that the default sender address should be set to it. This has been asked twice and is still
   unanswered. It matters because a wrong sender alias fails with E1331.

One question: our application is read only in the portal since approval. Are these settings
something you change, or is there an action on our side we are missing?

For context on timing: our evaluation is this week, so a same-day reply on item 1 would decide
whether the paid flow is included in the demo at all.

Thank you,
Atik Shahriar