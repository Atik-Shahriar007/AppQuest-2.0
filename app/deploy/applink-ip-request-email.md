Subject: APP_019294 blocked - request to allow 103.82.173.0/24

Dear AppLink Support,

NutriScan (APP_019294) is approved for testing, but every request is rejected:

    E1303 IP address, which the request originates from, is not listed within the
    allowed-host-address list.

The application allows 103.82.173.153. Our requests leave from 103.82.173.158. Both addresses
come from our university's shared outbound pool, which reassigns them without our involvement,
so any single address will expire.

What I need, in order of preference:

1. Allow the block 103.82.173.0/24 instead of single addresses. This is the only option that
   does not need repeating, because every address the pool hands out falls inside it.
2. If a block is not possible, add 103.82.173.158 alongside 103.82.173.153.
3. If neither is possible, please tell me so, and I will move the API to a server with a fixed
   address before testing further.

To confirm the change is done, a reply of either "block added" or "address added" is enough. If
you add a single address, we will hit this again within days and have to come back to you, which
is why I am asking for the block first.

One question: since the application is already approved, does changing the allowed host
addresses need approval again? The field is read only in the portal, and I need to know whether
to expect a delay before we can demo.

For reference, outbound calls only. Our callbacks are public HTTPS already and reach us without
any address restriction.

Two items from my earlier email are still open, and both are quick:

- Please confirm that shortcode 21213 is assigned to APP_019294, and that the default sender
  address should be set to it.
- In your reply you confirmed "the SMS delivery report callback URL you provided" is registered
  correctly. The URLs on the portal are not the ones in that email: they were updated before
  submission. Please confirm against the application record, not the email, so we know the live
  values are the ones you validated.

For clarity on your answer about the host address: our network does not use a fixed outbound
address, which is why the call fails. That is the reason for the block request above, not a
preference for a dedicated server.

Thank you,
Atik Shahriar
