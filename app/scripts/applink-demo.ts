/**
 * Local-only AppLink double. Start with pnpm exec tsx scripts/applink-demo.ts
 * from app/. Use dummy number 01912345678 or any 019/014 number; demo OTPs are 123456 (subscription) and 654321
 * (CaaS). Point the app's APPLINK_*_URL values at http://127.0.0.1:8089.
 */
import http, { type IncomingMessage, type ServerResponse } from "node:http";

type Json = Record<string, unknown>;
type Subscriber = { status: string; lastChargedAmount?: string; lastChargedDate?: string };
type Charge = {
  externalTrxId: string;
  amount: string;
  subscriberId: string;
  requestCorrelator: string;
  internalTrxId: string;
  settled: boolean;
};

const HOST = "127.0.0.1";
const PORT = 8089;
const APPLICATION_ID = "APP_019294";
const PASSWORD = "mock-password";
const CALLBACK_BASE = "http://127.0.0.1:3000/applink";
const OTP = "123456";
const CAAS_OTP = "654321";

const otpSessions = new Map<string, { subscriberId: string; verified: boolean }>();
const charges = new Map<string, Charge>();
const chargesByExternalId = new Map<string, Charge>();
const subscribers = new Map<string, Subscriber>();
let otpSequence = 0;
let chargeSequence = 0;
let smsSequence = 0;
let callbackWarningShown = false;

function value(body: Json, key: string): string {
  return typeof body[key] === "string" ? body[key] as string : "";
}

function isDemoSubscriber(subscriberId: string): boolean {
  return /^tel:(?:8801[49]\d{8}|01[49]\d{8})$/.test(subscriberId);
}

function send(res: ServerResponse, status: number, body: Json): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function error(statusCode: string, statusDetail: string): Json {
  return { version: "1.0", statusCode, statusDetail };
}

function readJson(req: IncomingMessage): Promise<Json> {
  return new Promise((resolve, reject) => {
    let text = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => { text += chunk; });
    req.on("end", () => {
      try {
        const parsed: unknown = JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
        resolve(parsed as Json);
      } catch {
        reject(new Error("invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function timestamp(): string {
  return new Date().toISOString().replace(/\D/g, "").slice(0, 14);
}

function dateTime(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

function caasTimestamp(): string {
  const now = new Date();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n: number) => String(n).padStart(2, "0");
  return pad(now.getDate()) + "-" + months[now.getMonth()] + "-" + now.getFullYear() + " " +
    pad(now.getHours()) + ":" + pad(now.getMinutes());
}

function notifyLocal(route: string, body: Json): void {
  const payload = JSON.stringify(body);
  const target = new URL(CALLBACK_BASE + "/" + route);
  const req = http.request(target, {
    method: "POST",
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-length": Buffer.byteLength(payload),
    },
  }, (res) => {
    res.resume();
    res.on("end", () => {});
  });
  req.setTimeout(2000, () => req.destroy());
  req.on("error", () => {
    if (!callbackWarningShown) {
      callbackWarningShown = true;
      console.warn("[applink-demo] NutriScan callback unavailable; start its API on 127.0.0.1:3000.");
    }
  });
  req.end(payload);
}

function subscriptionNotice(subscriberId: string, status: string): Json {
  return {
    timeStamp: timestamp(),
    version: "1.0",
    applicationId: APPLICATION_ID,
    password: PASSWORD,
    subscriberId,
    frequency: "monthly",
    status,
  };
}

function authenticated(body: Json): boolean {
  return value(body, "applicationId") === APPLICATION_ID && value(body, "password") === PASSWORD;
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "POST") {
    send(res, 405, error("E1312", "POST required."));
    return;
  }

  let body: Json;
  try {
    body = await readJson(req);
  } catch {
    send(res, 400, error("E1312", "Invalid JSON request."));
    return;
  }
  if (!authenticated(body)) {
    send(res, 200, error("E1313", "Authentication failed."));
    return;
  }

  switch (req.url) {
    case "/otp/request": {
      const subscriberId = value(body, "subscriberId");
      if (!isDemoSubscriber(subscriberId)) {
        send(res, 200, error("E1317", "Use a valid 019 or 014 demo number."));
        return;
      }
      const referenceNo = String(Date.now()) + String(++otpSequence).padStart(2, "0");
      otpSessions.set(referenceNo, { subscriberId, verified: false });
      send(res, 200, {
        version: "1.0",
        statusCode: "S1000",
        referenceNo,
        statusDetail: "Success",
      });
      return;
    }

    case "/otp/verify": {
      const session = otpSessions.get(value(body, "referenceNo"));
      if (!session) {
        send(res, 200, error("E1855", "Invalid reference number."));
        return;
      }
      if (value(body, "otp") !== OTP) {
        send(res, 200, error("E1850", "Invalid OTP."));
        return;
      }
      const firstVerification = !session.verified;
      if (firstVerification) {
        session.verified = true;
        subscribers.set(session.subscriberId, {
          status: "REGISTERED",
          lastChargedAmount: "30.00 BDT",
          lastChargedDate: dateTime(),
        });
      }
      send(res, 200, {
        version: "1.0",
        statusCode: "S1000",
        statusDetail: "Success",
        subscriptionStatus: "REGISTERED",
        subscriberId: session.subscriberId,
      });
      if (firstVerification) notifyLocal("subscription/notify", subscriptionNotice(session.subscriberId, "REGISTERED"));
      return;
    }

    case "/subscription/send": {
      const subscriberId = value(body, "subscriberId");
      if (!isDemoSubscriber(subscriberId) || value(body, "action") !== "0") {
        send(res, 200, error("E1312", "This demo supports subscription action 0 only."));
        return;
      }
      subscribers.set(subscriberId, { status: "UNREGISTERED" });
      send(res, 200, {
        version: "1.0",
        statusCode: "S1000",
        statusDetail: "Success.",
        subscriptionStatus: "UNREGISTERED",
      });
      notifyLocal("subscription/notify", subscriptionNotice(subscriberId, "UNREGISTERED"));
      return;
    }

    case "/subscription/query-base": {
      const baseSize = [...subscribers.values()].filter((subscriber) => subscriber.status === "REGISTERED").length;
      send(res, 200, {
        baseSize: String(baseSize),
        version: "1.0",
        statusCode: "S1000",
        statusDetail: "Success.",
      });
      return;
    }

    case "/subscription/getSubscriberChargingInfo": {
      const subscriberIds = body.subscriberIds;
      if (!Array.isArray(subscriberIds) || subscriberIds.length < 1 || subscriberIds.length > 10 ||
          !subscriberIds.every((id) => typeof id === "string" && isDemoSubscriber(id))) {
        send(res, 200, error("E1312", "subscriberIds must contain one to ten tel: addresses."));
        return;
      }
      send(res, 200, {
        version: "1.0",
        destinationResponses: subscriberIds.map((id) => {
          const subscriberId = id as string;
          const subscriber = subscribers.get(subscriberId) ?? { status: "INITIAL" };
          return {
            subscriberId,
            subscriptionStatus: subscriber.status,
            ...(subscriber.lastChargedDate ? { lastChargedDate: subscriber.lastChargedDate } : {}),
            ...(subscriber.lastChargedAmount ? { lastChargedAmount: subscriber.lastChargedAmount } : {}),
            ...(subscriber.status === "REGISTERED" ? { numberType: "prepaid" } : {}),
            statusCode: "S1000",
            statusDetail: "Request was successfully processed",
          };
        }),
        statusCode: "S1000",
        statusDetail: "Success.",
      });
      return;
    }

    case "/sms/send": {
      const destinations = body.destinationAddresses;
      if (!Array.isArray(destinations) || destinations.length !== 1 ||
          typeof destinations[0] !== "string" || !isDemoSubscriber(destinations[0])) {
        send(res, 200, error("E1312", "The demo accepts exactly one SMS recipient."));
        return;
      }
      const requestId = String(Date.now()) + String(++smsSequence).padStart(2, "0");
      send(res, 200, {
        version: value(body, "version") || "1.0",
        requestId,
        destinationResponses: [{
          timeStamp: timestamp(),
          address: destinations[0],
          messageId: requestId,
          statusCode: "S1000",
          statusDetail: "Success",
        }],
        statusCode: "S1000",
        statusDetail: "Success.",
      });
      if (value(body, "deliveryStatusRequest") === "1") {
        notifyLocal("sms/report", {
          destinationAddress: destinations[0],
          timeStamp: timestamp(),
          requestId,
          deliveryStatus: "DELIVERED",
        });
      }
      return;
    }

    case "/caas/direct/debit": {
      const externalTrxId = value(body, "externalTrxId");
      const amount = value(body, "amount");
      const subscriberId = value(body, "subscriberId");
      if (!externalTrxId || !/^\d+(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0 ||
          value(body, "Currency") !== "BDT" || !isDemoSubscriber(subscriberId)) {
        send(res, 200, error("E1312", "Invalid CaaS debit request."));
        return;
      }
      let charge = chargesByExternalId.get(externalTrxId);
      if (!charge) {
        const sequence = ++chargeSequence;
        charge = {
          externalTrxId,
          amount,
          subscriberId,
          requestCorrelator: "880144223314616994305370050" + String(sequence).padStart(4, "0"),
          internalTrxId: "911080802000" + String(sequence).padStart(4, "0"),
          settled: false,
        };
        charges.set(charge.requestCorrelator, charge);
        chargesByExternalId.set(externalTrxId, charge);
      }
      send(res, 200, {
        timeStamp: timestamp(),
        externalTrxId: charge.externalTrxId,
        statusDetail: "Request successfully processed. OTP will be sent to user.",
        requestCorrelator: charge.requestCorrelator,
        internalTrxId: charge.internalTrxId,
        statusCode: "P1003",
      });
      return;
    }

    case "/caas/otp/verify": {
      const charge = charges.get(value(body, "referenceNo"));
      if (!charge) {
        send(res, 200, error("E1855", "Invalid reference number."));
        return;
      }
      if (value(body, "sourceAddress") !== charge.subscriberId) {
        send(res, 200, error("E1317", "Subscriber does not match the pending charge."));
        return;
      }
      if (value(body, "otp") !== CAAS_OTP) {
        send(res, 200, error("E1850", "Invalid OTP."));
        return;
      }
      const firstVerification = !charge.settled;
      charge.settled = true;
      if (firstVerification) {
        const subscriber = subscribers.get(charge.subscriberId) ?? { status: "INITIAL" };
        subscribers.set(charge.subscriberId, {
          ...subscriber,
          lastChargedAmount: charge.amount + " BDT",
          lastChargedDate: dateTime(),
        });
      }
      send(res, 200, { statusCode: "S1000", statusDetail: "Success" });
      if (firstVerification) {
        notifyLocal("caas/notify", {
          timeStamp: caasTimestamp(),
          TotalAmount: charge.amount,
          externalTrxId: charge.externalTrxId,
          balanceDue: "0",
          statusDetail: "Request was Successfully processed, Due amount fully paid.",
          currency: "BDT",
          version: "1.0",
          internalTrxId: charge.internalTrxId,
          paidAmount: charge.amount,
          referenceId: charge.requestCorrelator,
          statusCode: "S1000",
        });
      }
      return;
    }

    default:
      send(res, 404, error("E1312", "Unknown AppLink demo endpoint."));
  }
});

server.listen(PORT, HOST, () => {
  console.log("AppLink demo mock listening on http://127.0.0.1:8089");
});
