/**
 * Monthly Premium through AppLink Subscription.
 *
 * AppLink's /otp/verify ACTIVATES the subscription (official docs), so the OTP flow here is the
 * subscribe flow, entered only after the price disclosure (teammate decision 2). Login never
 * uses it.
 */
import { createHash } from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { consents, otpRequests, phoneLinks, subscriptions } from "../db/schema";
import { ApplinkError, carrierMessage, getSubscriberChargingInfo, requestOtp, unregister, verifyOtp } from "../applink/client";
import { ApplinkNotConfiguredError, capabilities } from "../applink/config";
import { PREMIUM_MONTHLY_BDT, SUBSCRIPTION_DISCLOSURE } from "./catalog";
import { normaliseBanglalinkNumber, PurchaseError } from "./charges";

const OTP_TTL_MS = 5 * 60_000; // AppLink OTPs are valid for five minutes
const MAX_VERIFY_ATTEMPTS = 3;
const LIMITS = { perNumberMinute: 1, perNumberDay: 5, perIpHour: 10, perUserDay: 5 };

// E8405 is undocumented. Keep only diagnostic words, never the raw carrier text,
// which can echo a phone number, OTP, credential or reference.
const OTP_DETAIL_TERMS = new Set(`
  otp request requests code already sent expired pending active inactive registered subscribed
  subscription subscriber number service application operator account msisdn invalid valid
  blocked barred disabled enabled duplicate restricted whitelisted allowed eligible not
  limit exceeded maximum reached too many attempts daily hourly minute minutes wait retry
  insufficient balance failed rejected unavailable error system internal timeout
`.trim().split(/\s+/));

export function hashMsisdn(addr: string): string {
  return createHash("sha256").update(`nutriscan:${addr}`).digest("hex");
}

async function countSince(db: Db, column: "msisdn" | "ip" | "user", value: string, since: Date): Promise<number> {
  const col = column === "msisdn" ? otpRequests.msisdnHash : column === "ip" ? otpRequests.ip : otpRequests.userId;
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(otpRequests)
    .where(and(eq(col, value), gte(otpRequests.createdAt, since)));
  return n;
}

export async function requestSubscription(db: Db, userId: string, msisdn: string, ip: string | null) {
  if (!capabilities().subscription) throw new PurchaseError("not_configured", "AppLink subscription is unavailable.");
  const addr = normaliseBanglalinkNumber(msisdn);
  const [linked] = await db.select().from(phoneLinks).where(eq(phoneLinks.userId, userId));
  if (linked && linked.subscriberId !== addr) throw new PurchaseError("wrong_state", "Use the Banglalink number already linked to this account.");
  if (linked) {
    const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.subscriberId, addr));
    if (sub && ["REGISTERED", "TRIAL", "REG_PENDING"].includes(sub.status))
      throw new PurchaseError("wrong_state", "This subscription is active or pending. Check its status before subscribing again.");
  }
  const msisdnHash = hashMsisdn(addr);
  const now = Date.now();

  const [owner] = await db.select().from(phoneLinks).where(eq(phoneLinks.subscriberId, addr));
  if (owner && owner.userId !== userId) {
    throw new PurchaseError("number_linked_elsewhere", "This number is linked to another NutriScan account.");
  }

  // Every OTP is a real SMS: rate-limit per number, per IP and per account.
  if (
    (await countSince(db, "msisdn", msisdnHash, new Date(now - 60_000))) >= LIMITS.perNumberMinute ||
    (await countSince(db, "msisdn", msisdnHash, new Date(now - 86_400_000))) >= LIMITS.perNumberDay ||
    (ip && (await countSince(db, "ip", ip, new Date(now - 3_600_000))) >= LIMITS.perIpHour) ||
    (await countSince(db, "user", userId, new Date(now - 86_400_000))) >= LIMITS.perUserDay
  ) {
    throw new PurchaseError("too_many_attempts", "Too many codes requested. Please wait and try again.");
  }

  const [row] = await db
    .insert(otpRequests)
    .values({ userId, msisdnHash, purpose: "subscribe", ip, expiresAt: new Date(now + OTP_TTL_MS) })
    .returning();
  await db.insert(consents).values({
    userId,
    kind: "subscription",
    textShown: SUBSCRIPTION_DISCLOSURE,
    amountBdt: PREMIUM_MONTHLY_BDT,
    channel: "app",
    ref: row.id,
  });

  try {
    const res = await requestOtp({ subscriberId: addr });
    if (typeof res.referenceNo !== "string" || !res.referenceNo.trim()) {
      throw new PurchaseError("applink_error", "AppLink did not return a usable OTP reference. Please contact support.");
    }
    await db.update(otpRequests).set({ referenceNo: res.referenceNo }).where(eq(otpRequests.id, row.id));
  } catch (err) {
    await db.update(otpRequests).set({ status: "failed" }).where(eq(otpRequests.id, row.id));
    if (err instanceof PurchaseError) throw err;
    if (err instanceof ApplinkNotConfiguredError) throw new PurchaseError("not_configured", "Premium sign-up is not available yet.");
    if (err instanceof ApplinkError) {
      if (err.statusCode === "E8405") {
        const trace = row.id.slice(0, 8);
        const words = typeof err.statusDetail === "string" ? err.statusDetail.toLowerCase().split(/[^a-z0-9_]+/) : [];
        console.warn("[applink] /otp/request E8405", {
          trace, requestedAt: row.createdAt.toISOString(),
          detailTerms: words.filter(word => OTP_DETAIL_TERMS.has(word)).slice(0, 24),
        });
        throw new PurchaseError("applink_error", carrierMessage(err.statusCode,
          `AppLink declined the code request. Don't use an earlier code. Contact NutriScan support with trace ${trace}.`), err.statusCode);
      }
      throw new PurchaseError("applink_error", carrierMessage(err.statusCode, "We could not send the code."), err.statusCode);
    }
    throw new PurchaseError("applink_error", "We could not reach Banglalink. Please try again.");
  }
  // The referenceNo never leaves the server; the app only gets our request id.
  return { requestId: row.id, expiresAt: row.expiresAt.toISOString() };
}

export type VerifyResult =
  | { ok: true; status: string }
  | { ok: false; reason: "wrong_code" | "expired" | "too_many_attempts" | "failed"; attemptsLeft: number };

export async function verifySubscription(db: Db, userId: string, requestId: string, otp: string): Promise<VerifyResult> {
  const [req] = await db
    .update(otpRequests)
    .set({ status: "verifying", attempts: sql`${otpRequests.attempts} + 1` })
    .where(
      and(
        eq(otpRequests.id, requestId),
        eq(otpRequests.userId, userId),
        eq(otpRequests.status, "pending"),
        sql`${otpRequests.attempts} < ${MAX_VERIFY_ATTEMPTS}`,
      ),
    )
    .returning();
  if (!req || !req.referenceNo) return { ok: false, reason: "too_many_attempts", attemptsLeft: 0 };
  if (req.expiresAt.getTime() < Date.now()) {
    await db.update(otpRequests).set({ status: "expired" }).where(eq(otpRequests.id, req.id));
    return { ok: false, reason: "expired", attemptsLeft: 0 };
  }
  const attemptsLeft = MAX_VERIFY_ATTEMPTS - req.attempts;

  try {
    const res = await verifyOtp({ referenceNo: req.referenceNo, otp: otp.trim() });
    if (!res.subscriberId) throw new Error("No subscriber returned");
    // Number masking is off for NutriScan. Bind only the number that received this OTP.
    const subscriberId = normaliseBanglalinkNumber(res.subscriberId);
    if (hashMsisdn(subscriberId) !== req.msisdnHash) throw new Error("Subscriber mismatch");
    await db.transaction(async (tx) => {
      await tx.update(otpRequests).set({ status: "verified" }).where(eq(otpRequests.id, req.id));
      await tx.insert(phoneLinks).values({ userId, subscriberId }).onConflictDoUpdate({
        target: phoneLinks.userId,
        set: { subscriberId, linkedAt: new Date() },
      });
      const status = (res.subscriptionStatus ?? "REG_PENDING").replace(/\.$/, "").toUpperCase();
      await tx
        .insert(subscriptions)
        .values({ subscriberId, userId, status, confirmedBy: "api_response" })
        .onConflictDoUpdate({
          target: subscriptions.subscriberId,
          // A callback can reach us before the verify response. Preserve the newer carrier state.
          set: { userId, status: sql`case when ${subscriptions.confirmedBy} = 'notification'
            and ${subscriptions.lastConfirmedAt} >= ${req.createdAt.toISOString()}::timestamptz
            then ${subscriptions.status} else ${status} end`,
            lastConfirmedAt: new Date(), confirmedBy: "api_response" },
        });
    });
    return { ok: true, status: res.subscriptionStatus ?? "REG_PENDING" };
  } catch (err) {
    if (err instanceof ApplinkError) {
      if (err.statusCode === "E1850") {
        await db.update(otpRequests).set({ status: attemptsLeft > 0 ? "pending" : "failed" }).where(eq(otpRequests.id, req.id));
        return { ok: false, reason: attemptsLeft > 0 ? "wrong_code" : "too_many_attempts", attemptsLeft };
      }
      if (err.statusCode === "E1851") {
        await db.update(otpRequests).set({ status: "expired" }).where(eq(otpRequests.id, req.id));
        return { ok: false, reason: "expired", attemptsLeft: 0 };
      }
    }
    await db.update(otpRequests).set({ status: "failed" }).where(eq(otpRequests.id, req.id));
    return { ok: false, reason: "failed", attemptsLeft: 0 };
  }
}

/** User-initiated reconciliation, scoped to the number already verified for this account. */
export async function refreshSubscription(db: Db, userId: string) {
  const [link] = await db.select().from(phoneLinks).where(eq(phoneLinks.userId, userId));
  if (!link) throw new PurchaseError("not_found", "No verified number on this account.");
  const {subscriberId} = link;
  const result = await getSubscriberChargingInfo([subscriberId]).catch(err => {
    const message = "Unable to check the subscription. Last confirmed status retained.";
    throw new PurchaseError("applink_error", err instanceof ApplinkError ? carrierMessage(err.statusCode, message) : message);
  });
  const row = result.destinationResponses?.find(d => d.subscriberId?.replace(/^tel:\+/, "tel:") === subscriberId);
  if (row?.statusCode !== "S1000" || !row.subscriptionStatus)
    throw new PurchaseError("applink_error", carrierMessage(row?.statusCode ?? "", "No confirmed status for this number."));
  const status = row.subscriptionStatus.trim().replace(/\.$/, "").toUpperCase();
  await db.update(subscriptions).set({status, lastConfirmedAt:new Date(), confirmedBy:"charging_info"})
    .where(eq(subscriptions.subscriberId,subscriberId));
  return {status};
}

/** Only an explicit cancellation requests action 0. SMS alert opt-out is separate. */
export async function cancelSubscription(db: Db, subscriberId: string, channel: "app" | "ussd" | "sms") {
  const res = await unregister(subscriberId).catch((err) => {
    const msg = "Cancellation has not been confirmed. Check your status before retrying.";
    throw new PurchaseError("applink_error", err instanceof ApplinkError ? carrierMessage(err.statusCode, msg) : msg);
  });
  const status = res.subscriptionStatus?.trim().replace(/\.$/, "").toUpperCase();
  if (status !== "UNREGISTERED") throw new PurchaseError("wrong_state", "Banglalink has not confirmed cancellation. Check your subscription status.");
  await db
    .update(subscriptions)
    .set({ status, lastConfirmedAt: new Date(), confirmedBy: "api_response" })
    .where(eq(subscriptions.subscriberId, subscriberId));
  const [link] = await db.select().from(phoneLinks).where(eq(phoneLinks.subscriberId, subscriberId));
  if (link) {
    await db.insert(consents).values({ userId: link.userId, kind: "unsubscribe", textShown: "Cancelled NutriScan Premium", channel });
  }
  return { status };
}

/** Subscriber notification: the authority on subscription state. */
export async function applySubscriptionNotification(
  db: Db,
  n: { subscriberId?: string; status?: string; frequency?: string },
) {
  if (!n.subscriberId || !n.status) return "ignored";
  const status = n.status.trim().replace(/\.$/, "").toUpperCase();
  const subscriberId = normaliseBanglalinkNumber(n.subscriberId);
  const [link] = await db.select().from(phoneLinks).where(eq(phoneLinks.subscriberId, subscriberId));
  await db
    .insert(subscriptions)
    .values({
      subscriberId,
      userId: link?.userId ?? null,
      status,
      frequency: n.frequency ?? null,
      confirmedBy: "notification",
    })
    .onConflictDoUpdate({
      target: subscriptions.subscriberId,
      set: { status, frequency: n.frequency ?? null, lastConfirmedAt: new Date(), confirmedBy: "notification" },
    });
  return "applied";
}
