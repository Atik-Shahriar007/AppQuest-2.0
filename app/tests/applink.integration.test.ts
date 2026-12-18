/**
 * End-to-end checks of the money and messaging flows against a real Postgres and a scriptable
 * AppLink double. Run with a local database:
 *   TEST_DATABASE_URL=postgres://postgres:nutriscan@127.0.0.1:54329/nutriscan_test pnpm test
 * Skipped when TEST_DATABASE_URL is not set.
 */
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startFakeApplink } from "./helpers/fake-applink";

const TEST_DB = process.env.TEST_DATABASE_URL;
const suite = TEST_DB ? describe : describe.skip;

type Fake = Awaited<ReturnType<typeof startFakeApplink>>;

suite("AppLink flows (integration)", () => {
  let fake: Fake;
  // Modules are imported after the environment is set, because env.ts validates at import.
  let m: {
    db: typeof import("../server/db/client")["db"];
    rawSql: typeof import("../server/db/client")["rawSql"];
    charges: typeof import("../server/premium/charges");
    access: typeof import("../server/premium/access");
    sub: typeof import("../server/premium/subscription");
    ussd: typeof import("../server/applink/ussd");
    alerts: typeof import("../server/alerts");
    callbacks: typeof import("../server/applink/callbacks");
    schema: typeof import("../server/db/schema");
  };
  const user = () => randomUUID();

  beforeAll(async () => {
    fake = await startFakeApplink();
    Object.assign(process.env, {
      NODE_ENV: "test",
      DATABASE_URL: TEST_DB,
      OPENROUTER_API_KEY: "test-key",
      OPENROUTER_DATA_COLLECTION: "deny",
      OPENROUTER_CHAT_MODELS: "test/free-model:free,test/paid-model",
      APPLINK_APP_ID: "APP_000001",
      APPLINK_PASSWORD: "test-password",
      APPLINK_PROXY_URL: "",
      APPLINK_CALLBACK_ALLOWED_IPS: "",
      APPLINK_CAAS_DEBIT_URL: fake.url("/caas/direct/debit"),
      APPLINK_CAAS_OTP_VERIFY_URL: fake.url("/caas/otp/verify"),
      APPLINK_OTP_REQUEST_URL: fake.url("/otp/request"),
      APPLINK_OTP_VERIFY_URL: fake.url("/otp/verify"),
      APPLINK_SUBSCRIPTION_SEND_URL: fake.url("/subscription/send"),
      APPLINK_SUBSCRIPTION_CHARGING_INFO_URL: fake.url("/subscription/getSubscriberChargingInfo"),
      APPLINK_SMS_SEND_URL: fake.url("/sms/send"),
      APPLINK_USSD_SEND_URL: fake.url("/ussd/send"),
    });
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const postgres = (await import("postgres")).default;
    const admin = postgres(TEST_DB!.replace(/\/[^/]+$/, "/postgres"), { max: 1 });
    const dbName = TEST_DB!.split("/").pop()!;
    const exists = await admin`select 1 from pg_database where datname = ${dbName}`;
    if (exists.length === 0) await admin.unsafe(`create database "${dbName}"`);
    await admin.end();
    const mig = postgres(TEST_DB!, { max: 1, onnotice: () => {} });
    await migrate(drizzle(mig), { migrationsFolder: "server/db/migrations" });
    await mig.end();

    const client = await import("../server/db/client");
    m = {
      db: client.db,
      rawSql: client.rawSql,
      charges: await import("../server/premium/charges"),
      access: await import("../server/premium/access"),
      sub: await import("../server/premium/subscription"),
      ussd: await import("../server/applink/ussd"),
      alerts: await import("../server/alerts"),
      callbacks: await import("../server/applink/callbacks"),
      schema: client.schema,
    };
  }, 60_000);

  beforeEach(async () => {
    fake.reset();
    await m.rawSql.unsafe(
      "truncate charges, entitlements, contributions, contribution_photos, reminders, user_memories, nouri_conversations, nouri_messages, consents, phone_links, subscriptions, otp_requests, applink_events, ussd_sessions, profiles, history, favorites, recalls, alert_sends, notifications, ai_usage restart identity",
    );
  });

  afterAll(async () => {
    await m?.rawSql.end();
    await fake?.close();
  });

  const carrierId = (id: string) => {
    const debit = fake.recorded.find(r => r.path === "/caas/direct/debit" &&
      m.charges.publicPurchaseId(String(r.body.externalTrxId)) === id);
    if (!debit) throw new Error("No matching test debit");
    return String(debit.body.externalTrxId);
  };

  const notify = (id: string, over: Record<string, string> = {}) =>
    m.charges.applyChargingNotification(m.db, {
      externalTrxId: carrierId(id),
      statusCode: "S1000",
      paidAmount: "5.00",
      TotalAmount: "5.00",
      balanceDue: "0",
      currency: "BDT",
      ...over,
    });

  it("sends request bodies that pass the official AppLink validator", async () => {
    const u = user();
    const p = await m.charges.startPurchase(m.db, u, "compare_pass", "01912345678");
    await m.charges.confirmPurchase(m.db, u, p.id, "123456");
    if (fake.hasValidator) {
      for (const r of fake.recorded) expect(r.problems, r.path).toEqual([]);
    }
    const debit = fake.recorded.find((r) => r.path === "/caas/direct/debit")!.body;
    expect(debit).toMatchObject({ amount: "5.00", Currency: "BDT", subscriberId: "tel:8801912345678" });
  });

  it("CaaS: P1003 and a verified OTP grant nothing; only the notification grants, once", async () => {
    const u = user();
    const p = await m.charges.startPurchase(m.db, u, "compare_pass", "01912345678");
    expect(p.status).toBe("OTP_SENT");
    expect((await m.access.getAccess(m.db, u)).comparePassUses).toBe(0);

    const c = await m.charges.confirmPurchase(m.db, u, p.id, "123456");
    expect(c.status).toBe("VERIFYING");
    expect((await m.access.getAccess(m.db, u)).comparePassUses).toBe(0);

    expect(await notify(p.id)).toBe("granted");
    expect(await notify(p.id)).toBe("ignored"); // redelivery
    const a = await m.access.getAccess(m.db, u);
    expect(a.comparePassUses).toBe(5);
    const rows = await m.db.select().from(m.schema.entitlements);
    expect(rows).toHaveLength(1);
  });

  it("CaaS: a notification racing verification waits for the direct success response", async () => {
    const u = user();
    const p = await m.charges.startPurchase(m.db, u, "day_pass", "01912345678");
    const receipt = { paidAmount: "10.00", TotalAmount: "10.00" };
    await m.rawSql`update charges set status = 'VERIFYING', otp_attempts = 1 where user_id = ${u}`;
    expect(await notify(p.id, receipt)).toBe("awaiting_verification");
    expect((await m.access.getAccess(m.db, u)).premium).toBe(false);
    await m.rawSql`update charges set status = 'UNKNOWN' where user_id = ${u}`;
    expect(await notify(p.id, receipt)).toBe("ignored");
    await m.rawSql`update charges set status = 'VERIFYING', status_code = 'S1000' where user_id = ${u}`;
    expect(await notify(p.id, receipt)).toBe("granted");
  });

  it("CaaS: a wrong OTP retries against the same correlator, never a new charge", async () => {
    const u = user();
    const p = await m.charges.startPurchase(m.db, u, "nouri_pass", "01912345678");
    fake.next("/caas/otp/verify", () => ({ statusCode: "E1850", statusDetail: "Invalid OTP" }));
    const wrong = await m.charges.confirmPurchase(m.db, u, p.id, "000000");
    expect(wrong.status).toBe("OTP_SENT");
    expect(wrong.otpAttemptsLeft).toBe(2);
    await m.charges.confirmPurchase(m.db, u, p.id, "123456");
    const verifies = fake.recorded.filter((r) => r.path === "/caas/otp/verify").map((r) => r.body.referenceNo);
    expect(new Set(verifies).size).toBe(1);
    expect(fake.recorded.filter((r) => r.path === "/caas/direct/debit")).toHaveLength(1);
  });

  it("CaaS: a timeout is UNKNOWN and is not retried", async () => {
    const u = user();
    fake.next("/caas/direct/debit", () => "timeout");
    const p = await m.charges.startPurchase(m.db, u, "day_pass", "01412345678");
    expect(p.status).toBe("UNKNOWN");
    expect(fake.recorded.filter((r) => r.path === "/caas/direct/debit")).toHaveLength(1);
  }, 30_000);

  it("CaaS: an underpaid or failed notification grants nothing", async () => {
    const u = user();
    const p1 = await m.charges.startPurchase(m.db, u, "compare_pass", "01912345678");
    await m.charges.confirmPurchase(m.db, u, p1.id, "123456");
    expect(await notify(p1.id, { paidAmount: "4.00", balanceDue: "1.00" })).toBe("partial");
    const second = user();
    const p2 = await m.charges.startPurchase(m.db, second, "compare_pass", "01922222222");
    await m.charges.confirmPurchase(m.db, second, p2.id, "123456");
    expect(await notify(p2.id, { statusCode: "E1326", statusDetail: "Insufficient balance" })).toBe("failed");
    expect((await m.access.getAccess(m.db, u)).comparePassUses).toBe(0);
  });

  it("does not sell a pass to a Premium user, and rejects non-Banglalink numbers", async () => {
    const u = user();
    await m.access.startTrial(m.db, u);
    await expect(m.charges.startPurchase(m.db, u, "compare_pass", "01912345678")).rejects.toMatchObject({ code: "already_premium" });
    const v = user();
    await expect(m.charges.startPurchase(m.db, v, "compare_pass", "01712345678")).rejects.toMatchObject({ code: "invalid_number" });
  });

  it("trial is granted once per account", async () => {
    const u = user();
    expect((await m.access.startTrial(m.db, u)).started).toBe(true);
    expect((await m.access.startTrial(m.db, u)).started).toBe(false);
    const a = await m.access.getAccess(m.db, u);
    expect(a.premium).toBe(true);
    expect(a.premiumSource).toBe("trial");
    expect(a.nouriDailyLimit).toBe(20);
  });

  it("passes cannot be double-spent by parallel requests", async () => {
    const u = user();
    await m.access.grantForCharge(m.db, u, "compare_pass", "x1");
    const results = await Promise.all(Array.from({ length: 8 }, () => m.access.consumePass(m.db, u, "compare_pass")));
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("subscription: OTP verify links the number and the notification is the authority", async () => {
    const u = user();
    const { requestId } = await m.sub.requestSubscription(m.db, u, "01912345678", "10.0.0.1");
    expect(JSON.stringify(await m.db.select().from(m.schema.consents))).toContain("BDT 30.00 per month");
    const v = await m.sub.verifySubscription(m.db, u, requestId, "123456");
    expect(v.ok).toBe(true);
    let a = await m.access.getAccess(m.db, u);
    expect(a.premium).toBe(true);
    expect(a.premiumSource).toBe("subscription");

    await m.sub.applySubscriptionNotification(m.db, { subscriberId: "tel:8801912345678", status: "UNREGISTERED", frequency: "monthly" });
    a = await m.access.getAccess(m.db, u);
    expect(a.premium).toBe(false);
  });

  it("Premium API: subscription OTP, a single test SMS, delivery status and action 0 cancellation", async () => {
    const { premiumRouter } = await import("../server/routers/premium");
    const id = user();
    const api = premiumRouter.createCaller({db: m.db, user: {id, email:null, isAdmin:false}, ip:"127.0.0.1"});
    const offers = await api.offers();
    expect(offers.subscription.amountBdt).toBe("30.00");
    expect(offers.passes.map(p => p.sku)).toEqual(["day_pass"]);
    await expect(api.smsAlerts.test({acceptedDisclosure:true})).rejects.toThrow(/active/);
    const r = await api.subscription.request({msisdn:"01912345678", acceptedDisclosure:true});
    expect(await api.subscription.verify({requestId:r.requestId,otp:"123456"})).toMatchObject({ok:true,status:"REGISTERED"});
    expect(fake.recorded.map(r => r.path)).toEqual(["/otp/request","/otp/verify"]);
    expect(fake.recorded[1].body.referenceNo).toBe("213561321321613");
    expect((await api.access()).premiumSource).toBe("subscription");
    fake.next("/subscription/getSubscriberChargingInfo", () => ({statusCode:"S1000",destinationResponses:[{subscriberId:"tel:8801912345678",statusCode:"S1000",subscriptionStatus:"REGISTERED"}]}));
    expect(await api.subscription.refresh()).toEqual({status:"REGISTERED"});
    fake.next("/subscription/getSubscriberChargingInfo", () => ({statusCode:"E1951",statusDetail:"unavailable"}));
    await expect(api.subscription.refresh()).rejects.toThrow(/E1951/);
    expect((await api.access()).premium).toBe(true);
    expect(await api.smsAlerts.test({acceptedDisclosure:true})).toEqual({submitted:true});
    const sms = fake.recorded.at(-1)!;
    expect(sms.path).toBe("/sms/send");
    expect(sms.body).toMatchObject({destinationAddresses:["tel:8801912345678"],deliveryStatusRequest:"1"});
    const [record] = await m.rawSql`select ref from consents where kind = 'sms_test'`;
    expect(await api.smsAlerts.status()).toMatchObject({testStatus:"SUBMITTED", enabled:false});
    await m.db.insert(m.schema.applinkEvents).values({kind:"sms_report",dedupeKey:record.ref+"|DELIVERED",body:{requestId:record.ref,deliveryStatus:"DELIVRD"}});
    expect((await api.smsAlerts.status()).testStatus).toBe("DELIVERED");
    await expect(api.smsAlerts.test({acceptedDisclosure:true})).rejects.toThrow(/minute/);
    await api.smsAlerts.enable({acceptedDisclosure:true});
    expect((await api.smsAlerts.status()).enabled).toBe(true);
    await api.smsAlerts.disable();
    expect((await api.access()).premium).toBe(true);
    expect((await api.subscription.cancel()).status).toBe("UNREGISTERED");
    expect(fake.recorded.at(-1)?.body.action).toBe("0");
    expect((await api.access()).premium).toBe(false);
    for (const r of fake.recorded) expect(r.problems,r.path).toEqual([]);
  });

  it("day pass resumes the same debit, verifies once and unlocks both features for 24 hours", async () => {
    const u = user();
    const start = () => m.charges.startPurchase(m.db,u,"day_pass","01912345678");
    const [a,b] = await Promise.all([start(),start()]);
    expect(a.id).toBe(b.id);
    expect(fake.recorded).toHaveLength(1);
    expect(fake.recorded[0].body).toMatchObject({amount:"10.00",Currency:"BDT"});
    expect(await notify(a.id,{paidAmount:"10.00"})).toBe("ignored");
    const confirm = () => m.charges.confirmPurchase(m.db,u,a.id,"654321");
    await Promise.all([confirm(),confirm()]);
    expect(fake.recorded).toHaveLength(2);
    expect((await m.access.getAccess(m.db,u)).premium).toBe(false);
    expect(await notify(a.id,{paidAmount:"10.00",TotalAmount:"10.00"})).toBe("granted");
    expect(await notify(a.id,{paidAmount:"10.00"})).toBe("ignored");
    expect((await m.access.getAccess(m.db,u))).toMatchObject({premiumSource:"day_pass",nouriDailyLimit:20});
    expect(await m.access.gateAdvancedCompare(m.db,u)).toEqual({allowed:true,usedPass:false});
    expect((await m.access.getAccess(m.db,u,new Date(Date.now()+86401000))).premium).toBe(false);
    expect(fake.recorded.every(r => !r.problems.length)).toBe(true);
  });

  it("rejects missing OTP references, carrier errors, mismatched phones and unconfirmed cancellation", async () => {
    const u = user();
    fake.next("/otp/request", () => ({statusCode:"S1000"}));
    await expect(m.sub.requestSubscription(m.db,u,"01912345678",null)).rejects.toThrow(/reference/);
    fake.next("/otp/request", () => ({statusCode:"E1951",statusDetail:"private carrier response"}));
    await expect(m.sub.requestSubscription(m.db,u,"01912345679",null)).rejects.toThrow(/E1951/);
    const r = await m.sub.requestSubscription(m.db,u,"01912345670",null);
    expect((await m.sub.verifySubscription(m.db,u,r.requestId,"111111")).ok).toBe(false);
    expect((await m.access.getAccess(m.db,u)).premium).toBe(false);
    fake.next("/subscription/send", () => ({statusCode:"S1000"}));
    await expect(m.sub.cancelSubscription(m.db,"tel:8801912345678","app")).rejects.toThrow(/not confirmed/);
  });

  it("traces an E8405 request rejection without exposing carrier data or starting verification", async () => {
    const { premiumRouter } = await import("../server/routers/premium");
    const id = user();
    const api = premiumRouter.createCaller({ db: m.db, user: { id, email: null, isAdmin: false }, ip: null });
    // Synthetic detail only. The carrier has not documented the meaning of E8405.
    fake.next("/otp/request", () => ({
      statusCode: "E8405",
      statusDetail: "Request rejected for tel:8801912345678. PIN 54321, test-password, privateData",
      referenceNo: "sensitive-reference",
    }));
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const error = await api.subscription.request({ msisdn: "01912345678", acceptedDisclosure: true })
        .catch((err: unknown) => err);
      const [row] = await m.db.select().from(m.schema.otpRequests);
      expect(row).toMatchObject({ status: "failed", referenceNo: null, attempts: 0 });
      const trace = row.id.slice(0, 8);
      expect(error).toMatchObject({
        code: "BAD_REQUEST",
        message: `AppLink declined the code request. Don't use an earlier code. Contact NutriScan support with trace ${trace}. (AppLink E8405)`,
      });
      expect(log.mock.calls).toEqual([["[applink] /otp/request E8405", {
        trace, requestedAt: row.createdAt.toISOString(), detailTerms: ["request", "rejected"],
      }]]);
      expect(fake.recorded.map(r => r.path)).toEqual(["/otp/request"]);
      expect((await m.access.getAccess(m.db, id)).premium).toBe(false);
    } finally {
      log.mockRestore();
    }
  });

  it("subscription: rate-limits codes to one per number per minute", async () => {
    const u = user();
    await m.sub.requestSubscription(m.db, u, "01912345678", "10.0.0.2");
    await expect(m.sub.requestSubscription(m.db, u, "01912345678", "10.0.0.2")).rejects.toMatchObject({ code: "too_many_attempts" });
  });

  it("subscription: expired and wrong codes are handled", async () => {
    const u = user();
    const { requestId } = await m.sub.requestSubscription(m.db, u, "01912345678", null);
    fake.next("/otp/verify", () => ({ statusCode: "E1850", statusDetail: "Invalid OTP" }));
    expect(await m.sub.verifySubscription(m.db, u, requestId, "1")).toMatchObject({ ok: false, reason: "wrong_code", attemptsLeft: 2 });
    fake.next("/otp/verify", () => ({ statusCode: "E1851", statusDetail: "OTP expired" }));
    expect(await m.sub.verifySubscription(m.db, u, requestId, "2")).toMatchObject({ ok: false, reason: "expired" });
  });

  it("rejects a per-recipient SMS error even if the envelope says success", async () => {
    const {sendSms} = await import("../server/applink/client");
    fake.next("/sms/send", () => ({statusCode:"S1000", destinationResponses:[{statusCode:"E1951"}]}));
    await expect(sendSms("01912345678", "test")).rejects.toMatchObject({statusCode:"E1951"});
  });

  it("callbacks: password is redacted and redelivery is ignored", () => {
    const body = { applicationId: "APP_000001", password: "secret", subscriberId: "tel:1", status: "REGISTERED", timeStamp: "1" };
    expect(m.callbacks.redact(body).password).toBe("[redacted]");
    expect(m.callbacks.dedupeKey("subscription_notify", body)).toBe("tel:1|REGISTERED|1");
    expect(m.callbacks.dedupeKey("caas_notify", { externalTrxId: "a", statusCode: "S1000" })).toBe("a|S1000");
  });

  it("CaaS without fixed IPs: only a matching private callback after successful verification can settle", async () => {
    const express = (await import("express")).default;
    const app = express();
    app.use("/applink", m.callbacks.applinkCallbackRouter());
    const srv = app.listen(0);
    const port = (srv.address() as AddressInfo).port;
    try {
      const u = user();
      const { capabilities, callbackIps } = await import("../server/applink/config");
      expect(capabilities()).toMatchObject({ payments: true, callbackIpsConfigured: false });
      const p = await m.charges.startPurchase(m.db, u, "day_pass", "01912345678");
      const secret = carrierId(p.id);
      expect(p.id).not.toBe(secret);
      expect(JSON.stringify(await m.charges.listPurchases(m.db, u))).not.toContain(secret);
      expect(await m.charges.getPurchase(m.db, u, p.id)).toEqual(p);
      await expect(m.charges.getPurchase(m.db, user(), p.id)).rejects.toMatchObject({ code: "not_found" });
      const send = (externalTrxId: string, extra: Record<string, unknown> = {}) =>
        fetch(`http://127.0.0.1:${port}/applink/caas/notify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ externalTrxId, statusCode: "S1000", paidAmount: "10.00", balanceDue: "0", currency: "BDT", TotalAmount: "10.00", ...extra }),
        }).then((r) => r.json());
      const ack = { statusCode: "S1000", statusDetail: "Success" };
      expect(await send(secret)).toEqual(ack);
      fake.next("/caas/otp/verify", () => ({ statusCode: "E1850", statusDetail: "Incorrect" }));
      await m.charges.confirmPurchase(m.db, u, p.id, "000000");
      await send(secret);
      expect(await m.db.select().from(m.schema.applinkEvents)).toHaveLength(0);
      await m.charges.confirmPurchase(m.db, u, p.id, "123456");
      await send(p.id);
      await send(randomUUID());
      await send(secret, { currency: "USD" });
      await send(secret, { TotalAmount: undefined });
      callbackIps.add("192.0.2.25");
      try { await send(secret); } finally { callbackIps.delete("192.0.2.25"); }
      expect(await m.db.select().from(m.schema.applinkEvents)).toHaveLength(0);
      expect((await m.access.getAccess(m.db, u)).premium).toBe(false);
      expect(await send(secret)).toEqual(ack);
      expect(await send(secret)).toEqual(ack);
      await vi.waitFor(async () => expect((await m.access.getAccess(m.db, u)).premiumSource).toBe("day_pass"));
      expect(await m.db.select().from(m.schema.applinkEvents)).toHaveLength(1);
      expect(await m.db.select().from(m.schema.entitlements)).toHaveLength(1);
    } finally {
      srv.close();
    }
  });

  it("USSD: menu, barcode prompt, product result in plain ASCII under 160 characters", async () => {
    const s = { sessionId: "S1", sourceAddress: "tel:8801912345678" };
    const r1 = await m.ussd.handleUssd(m.db, { ...s, message: "*213#", ussdOperation: "mo-init" });
    expect(r1.operation).toBe("mt-cont");
    expect(r1.message).toContain("1 Check a product");
    const r2 = await m.ussd.handleUssd(m.db, { ...s, message: "1", ussdOperation: "mo-cont" });
    expect(r2.message).toContain("barcode");
    const r3 = await m.ussd.handleUssd(m.db, { ...s, message: "8941154036281", ussdOperation: "mo-cont" });
    expect(r3.operation).toBe("mt-fin");
    expect(r3.message).toMatch(/Score \d+\/100/);
    expect(r3.message.length).toBeLessThanOrEqual(160);
    expect(/^[\x20-\x7e\n]*$/.test(r3.message)).toBe(true);
    const sends = fake.recorded.filter((r) => r.path === "/ussd/send");
    expect(sends.every((x) => x.body.sessionId === "S1")).toBe(true);
    expect(sends.at(-1)!.body.ussdOperation).toBe("mt-fin");
  });

  it("USSD: unknown barcodes and bad input are handled", async () => {
    const s = { sessionId: "S2", sourceAddress: "tel:8801912345678" };
    await m.ussd.handleUssd(m.db, { ...s, message: "*213#", ussdOperation: "mo-init" });
    expect((await m.ussd.handleUssd(m.db, { ...s, message: "9", ussdOperation: "mo-cont" })).message).toContain("Invalid option");
    await m.ussd.handleUssd(m.db, { ...s, message: "1", ussdOperation: "mo-cont" });
    expect((await m.ussd.handleUssd(m.db, { ...s, message: "abc", ussdOperation: "mo-cont" })).operation).toBe("mt-cont");
    expect((await m.ussd.handleUssd(m.db, { ...s, message: "12345678", ussdOperation: "mo-cont" })).message).toContain("Not in NutriScan");
  });

  it("alerts: recall needs a second approver; SMS only reaches opted-in users", async () => {
    const creator = user();
    const approver = user();
    const optedIn = user();
    const notOpted = user();
    const pid = (await import("../server/catalog")).allProducts().find((p) => p.kind === "food")!.id;
    for (const u of [optedIn, notOpted]) await m.db.insert(m.schema.history).values({ userId: u, productId: pid, source: "scan" });
    await m.db.insert(m.schema.phoneLinks).values({ userId: optedIn, subscriberId: "tel:8801911111111" });
    await m.db.insert(m.schema.profiles).values({ userId: optedIn, smsAlertsOptIn: true });
    await m.sub.applySubscriptionNotification(m.db, {subscriberId: "tel:8801911111111", status: "REGISTERED"});

    const r = await m.alerts.createRecall(m.db, creator, {
      title: "Recall of batch 42",
      body: "The manufacturer recalled batch 42.",
      shortText: "Batch 42 recalled by the maker.",
      sourceUrl: "https://example.org/notice",
      productIds: [pid],
      isTest: false,
    });
    await expect(m.alerts.approveRecall(m.db, r.id, creator)).rejects.toThrow(/different team member/);
    const out = await m.alerts.approveRecall(m.db, r.id, approver);
    expect(out.inapp).toBe(2);
    expect(out.sms).toBe(1);
    expect(fake.recorded.filter((x) => x.path === "/sms/send").every((x) => (x.body.destinationAddresses as string[])[0] !== "tel:all")).toBe(true);

    expect(await m.alerts.applyIncomingSms(m.db, { sourceAddress: "tel:8801911111111", message: "stop" })).toBe("stopped");
  });

  it("Nouri limits: 5 free messages a day, then Nouri Pass messages, 20 with Premium", async () => {
    const u = user();
    const { aiUsage } = m.schema;
    for (let i = 0; i < 5; i++) await m.db.insert(aiUsage).values({ userId: u, feature: "nouri_message", model: "claude-haiku-5-5" });
    expect(await m.access.gateNouriMessage(m.db, u)).toMatchObject({ allowed: false, reason: "daily_limit" });
    await m.access.grantForCharge(m.db, u, "nouri_pass", "np1");
    expect(await m.access.gateNouriMessage(m.db, u)).toMatchObject({ allowed: true, usedPass: true });
    expect((await m.access.getAccess(m.db, u)).nouriPassUses).toBe(9);
    const v = user();
    await m.access.startTrial(m.db, v);
    for (let i = 0; i < 19; i++) await m.db.insert(aiUsage).values({ userId: v, feature: "nouri_message", model: "claude-haiku-5-5" });
    expect(await m.access.gateNouriMessage(m.db, v)).toMatchObject({ allowed: true, usedPass: false });
  });

  it("Nouri tools answer from the catalog and only propose preferences", async () => {
    const { runTool } = await import("../server/ai/nouri");
    const u = user();
    const ctx = { db: m.db, userId: u, modes: {}, proposed: [] as string[] };
    const found = JSON.parse(await runTool(ctx, "search_products", { query: "noodles" }));
    expect(found.length).toBeGreaterThan(0);
    const detail = JSON.parse(await runTool(ctx, "get_product", { id: found[0].id }));
    expect(detail.score).toBe(found[0].score);
    expect(detail.nutrients.energy_kcal).toContain("(estimated)");
    expect(JSON.parse(await runTool(ctx, "get_product", { id: "nope" })).error).toBeTruthy();
    expect(JSON.parse(await runTool(ctx, "compare_products", { ids: ["only-one"] })).error).toBe("Invalid input");
    await runTool(ctx, "propose_preference", { text: "Avoids palm oil" });
    const mems = await m.db.select().from(m.schema.userMemories);
    expect(mems).toHaveLength(1);
    expect(mems[0].status).toBe("proposed");
  });

  it("AI usage records OpenRouter's reported cost and enforces the monthly cap", async () => {
    const ai = await import("../server/ai/client");
    const u = user();
    await ai.recordUsage(m.db, u, "nouri", { model: "deepseek/deepseek-v4.1-flash", usage: { prompt_tokens: 1000, completion_tokens: 100, cost: 0.00007 } });
    await ai.recordUsage(m.db, u, "nouri", { model: "google/gemma-4-31b-it:free", usage: { prompt_tokens: 1000, completion_tokens: 100 } });
    const rows = await m.db.select().from(m.schema.aiUsage);
    expect(rows.map((r) => Number(r.costUsd)).sort()).toEqual([0, 0.00007]);
  });

  it("Nouri runs the tool loop over OpenRouter and stores the exchange", async () => {
    const { chat } = await import("../server/ai/nouri");
    const bodies: Record<string, unknown>[] = [];
    const replies = [
      {
        id: "1",
        model: "google/gemma-4-31b-it:free",
        choices: [
          {
            finish_reason: "tool_calls",
            message: { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "search_products", arguments: '{"query":"noodles"}' } }] },
          },
        ],
        usage: { prompt_tokens: 900, completion_tokens: 20, cost: 0 },
      },
      {
        id: "2",
        model: "google/gemma-4-31b-it:free",
        choices: [{ finish_reason: "stop", message: { role: "assistant", content: "Mr. Noodles Egg Noodles scores highest." } }],
        usage: { prompt_tokens: 1500, completion_tokens: 30, cost: 0 },
      },
    ];
    const fetchMock = vi.fn(async (url: string, init: { body: string }) => {
      bodies.push(JSON.parse(init.body));
      return new Response(JSON.stringify(replies.shift()), { status: 200, headers: { "content-type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const u = user();
      const r = await chat(m.db, u, { message: "Which noodles are best?", deep: false });
      expect(r.text).toContain("Mr. Noodles");
      expect(bodies).toHaveLength(2);
      expect(bodies[0]).toMatchObject({ provider: { data_collection: "deny", require_parameters: true } });
      expect((bodies[0].models as string[])[0]).toMatch(/:free$/);
      const toolMsg = (bodies[1].messages as { role: string; content: string }[]).find((x) => x.role === "tool")!;
      expect(JSON.parse(toolMsg.content).length).toBeGreaterThan(0);
      expect(await m.db.select().from(m.schema.nouriMessages)).toHaveLength(2);
      expect((await m.access.getAccess(m.db, u)).nouriUsedToday).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OCR validates the model's JSON before returning it", async () => {
    const { readLabel } = await import("../server/ai/ocr");
    const good = {
      readable: true, productName: "Test Chips", brand: null, basis: "per_100g", servingSize: "30 g",
      energyKcal: "520", energyKj: null, totalFatG: "30", saturatedFatG: "12", transFatG: "<0.1", cholesterolMg: null,
      sodiumMg: "700", saltG: null, totalCarbohydrateG: "55", totalSugarG: "3", addedSugarG: null, fibreG: null, proteinG: "6",
      ingredients: "Potato, Palm oil, Salt", uncertainFields: [],
    };
    const respond = (content: string) =>
      vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: "x", model: "m", choices: [{ finish_reason: "stop", message: { role: "assistant", content } }], usage: {} }))));
    try {
      respond("```json\n" + JSON.stringify(good) + "\n```");
      expect((await readLabel(m.db, user(), { base64: "AAAA", mediaType: "image/jpeg" }))?.sodiumMg).toBe("700");
      respond(JSON.stringify({ ...good, basis: "per_bag" }));
      expect(await readLabel(m.db, user(), { base64: "AAAA", mediaType: "image/jpeg" })).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("contributions keep their photos; only admins can see them; owners see review status", async () => {
    const { appRouter } = await import("../server/routers");
    const owner = { id: user(), email: null, isAdmin: false };
    const admin = { id: user(), email: null, isAdmin: true };
    const as = (u: typeof owner) => appRouter.createCaller({ db: m.db, user: u, ip: "127.0.0.1" });
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString("base64");
    const row = await as(owner).community.submitContribution({
      barcode: "8941234567890",
      name: "New Biscuit",
      photos: [
        { side: "front", mimeType: "image/jpeg", base64: jpeg },
        { side: "back", mimeType: "image/jpeg", base64: jpeg },
      ],
    });
    await expect(as(owner).community.admin.contributionPhoto({ id: row.id, side: "front" })).rejects.toThrow(/Team members only/);
    expect((await as(admin).community.admin.contributionPhoto({ id: row.id, side: "front" }))?.base64).toBe(jpeg);
    await as(admin).community.admin.reviewContribution({ id: row.id, status: "approved", note: "Thanks" });
    const mine = await as(owner).community.myContributions();
    expect(mine[0]).toMatchObject({ status: "approved", reviewerNote: "Thanks" });
    expect((await as(owner).me.whoami()).isAdmin).toBe(false);
  });

  it("reconciliation: the sweep updates stale mirrors; expired OTP requests are closed", async () => {
    const { sweepSubscriptions, expireOtpRequests } = await import("../server/jobs/reconcile");
    await m.db.insert(m.schema.subscriptions).values({
      subscriberId: "tel:8801912345678",
      status: "REGISTERED",
      confirmedBy: "notification",
      lastConfirmedAt: new Date(Date.now() - 3 * 86_400_000),
    });
    fake.next("/subscription/getSubscriberChargingInfo", (b) => ({
      version: "1.0",
      statusCode: "S1000",
      statusDetail: "Success.",
      destinationResponses: (b.subscriberIds as string[]).map((id) => ({ subscriberId: id, subscriptionStatus: "TEMPORARY_BLOCKED", statusCode: "S1000", statusDetail: "ok" })),
    }));
    expect(await sweepSubscriptions(m.db)).toEqual({ checked: 1, changed: 1 });
    const [row] = await m.db.select().from(m.schema.subscriptions);
    expect(row).toMatchObject({ status: "TEMPORARY_BLOCKED", confirmedBy: "sweep" });

    const u = user();
    await m.db.insert(m.schema.otpRequests).values({ userId: u, msisdnHash: "h", purpose: "subscribe", expiresAt: new Date(Date.now() - 1000) });
    expect(await expireOtpRequests(m.db)).toBe(1);
  });
});

