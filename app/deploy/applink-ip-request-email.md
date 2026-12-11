Subject: APP_019294 - please allow our two static proxy addresses

Dear AppLink Support,

NutriScan (APP_019294) is approved for testing, but every outbound call is rejected:

    E1303 IP address, which the request originates from, is not listed within the
    allowed-host-address list.

Your earlier reply said that if our network uses a fixed outbound address we can register it,
and that a dedicated server is not mandatory. We have done exactly that: our calls now leave
through a static-address proxy, so the address no longer depends on our university network.
For reference, our university address changed three times today (103.82.173.153, then .158,
then .159), which is why a registered campus address never held.

The proxy presents two static addresses, and traffic alternates between them. Both must be
allowed, or roughly half of our calls will fail:

- 52.5.155.132
- 52.87.82.133

Request
1. Please add both addresses above to the allowed host addresses for APP_019294.
2. You can keep 103.82.173.153 if removing it needs extra work; it is simply no longer used.
3. Please reply with one line confirming both were added, so we know when to re-run the test.

One question: since the application is already approved, does changing the allowed host
addresses need approval again? The field is read only in the portal, and I need to know whether
to expect a delay before we demo.

Still open from my earlier email
- Please confirm that shortcode 21213 is assigned to APP_019294, and that the default sender
  address should be set to it. This was question 3 in my earlier email and was not answered.
- You confirmed "the SMS delivery report callback URL you provided" is registered correctly. The
  URLs on the portal are not the ones in that email, because they were updated before
  submission. Please confirm against the application record rather than the email.

Thank you,
Atik Shahriar
