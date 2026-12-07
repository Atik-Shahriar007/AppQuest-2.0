Subject: APP_019294 - please add our current host address (E1303)

Dear AppLink Support,

Thank you for approving NutriScan (APP_019294) for testing with the remark "Approved for
appquest 2.0". We are hitting one blocker.

Calls to `subscription/query-base` are rejected with:

    E1303 IP address, which the request originates from, is not listed within the
    allowed-host-address list.

The application has `103.82.173.153` registered. Our requests now leave from
`103.82.173.158`. The network here is our university's shared outbound address pool, so the
address we egress from is not stable: it was `.153` when the application was created and it is
`.158` today, without any change on our side.

Requests

1. Please add `103.82.173.158` to the allowed host addresses for APP_019294, keeping
   `103.82.173.153`.
2. If your system supports it, please allow a small block instead of single addresses, for
   example `103.82.173.0/24`. The address changes without our involvement, so a single address
   means the integration breaks again the next time it moves. Please tell us which form you
   accept.
3. Please confirm whether changing the allowed host addresses on an approved application
   requires the application to go through approval again. The portal shows the field as read
   only since approval, and we would like to know the expected delay before we plan the demo.

We are building toward a dedicated server with its own fixed address, which will remove this
problem permanently. In the meantime we need testing to work from this network.

Thank you,
Atik Shahriar
