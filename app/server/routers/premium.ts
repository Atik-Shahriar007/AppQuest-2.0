import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { ApplinkError, carrierMessage, sendSms } from "../applink/client";
import { SMPP_SPELLINGS } from "../alerts";
import { capabilities } from "../applink/config";
import { applinkEvents, consents, phoneLinks, profiles, subscriptions } from "../db/schema";
import { getAccess, startTrial } from "../premium/access";
import { PREMIUM_MONTHLY_BDT, SKUS, SMS_ALERTS_DISCLOSURE, SUBSCRIPTION_DISCLOSURE, TRIAL_DAYS } from "../premium/catalog";
import { confirmPurchase, getPurchase, listPurchases, PurchaseError, startPurchase } from "../premium/charges";
import { cancelSubscription, refreshSubscription, requestSubscription, verifySubscription } from "../premium/subscription";
import { protectedProcedure, publicProcedure, router } from "../trpc";

function asTrpc(err: unknown): never {
  if (err instanceof PurchaseError) {
    const code = err.code === "not_found" ? "NOT_FOUND" : err.code === "too_many_attempts" ? "TOO_MANY_REQUESTS" : "BAD_REQUEST";
    throw new TRPCError({ code, message: err.message, cause: err });
  }
  throw err;
}

const testDisclosure = "Send one NutriScan test SMS to my verified Banglalink number. No separate NutriScan SMS charge.";

export const premiumRouter = router({
  /** Offers and which AppLink features are live. The app disables payment buttons when they are not. */
  offers: publicProcedure.query(() => ({
    capabilities: capabilities(),
    trialDays: TRIAL_DAYS,
    subscription: { amountBdt: PREMIUM_MONTHLY_BDT, frequency: "monthly", disclosure: SUBSCRIPTION_DISCLOSURE },
    passes: [SKUS.day_pass],
    smsAlertsDisclosure: SMS_ALERTS_DISCLOSURE,
  })),

  access: protectedProcedure.query(({ ctx }) => getAccess(ctx.db, ctx.user.id)),

  startTrial: protectedProcedure.mutation(({ ctx }) => startTrial(ctx.db, ctx.user.id)),

  purchase: router({
    start: protectedProcedure
      .input(z.object({ sku: z.literal("day_pass"), msisdn: z.string().max(20), acceptedDisclosure: z.literal(true) }))
      .mutation(({ ctx, input }) => startPurchase(ctx.db, ctx.user.id, input.sku, input.msisdn).catch(asTrpc)),
    confirm: protectedProcedure
      .input(z.object({ id: z.string().max(64), otp: z.string().trim().regex(/^\d{4,8}$/, "Enter the code from the SMS.") }))
      .mutation(({ ctx, input }) => confirmPurchase(ctx.db, ctx.user.id, input.id, input.otp).catch(asTrpc)),
    get: protectedProcedure
      .input(z.object({ id: z.string().max(64) }))
      .query(({ ctx, input }) => getPurchase(ctx.db, ctx.user.id, input.id).catch(asTrpc)),
    list: protectedProcedure.query(({ ctx }) => listPurchases(ctx.db, ctx.user.id)),
  }),

  subscription: router({
    request: protectedProcedure
      .input(z.object({ msisdn: z.string().max(20), acceptedDisclosure: z.literal(true) }))
      .mutation(({ ctx, input }) => requestSubscription(ctx.db, ctx.user.id, input.msisdn, ctx.ip).catch(asTrpc)),
    verify: protectedProcedure
      .input(z.object({ requestId: z.string().uuid(), otp: z.string().trim().regex(/^\d{4,8}$/, "Enter the code from the SMS.") }))
      .mutation(({ ctx, input }) => verifySubscription(ctx.db, ctx.user.id, input.requestId, input.otp)),
    refresh: protectedProcedure.mutation(({ ctx }) => refreshSubscription(ctx.db, ctx.user.id).catch(asTrpc)),
    cancel: protectedProcedure.mutation(async ({ ctx }) => {
      const [link] = await ctx.db.select().from(phoneLinks).where(eq(phoneLinks.userId, ctx.user.id));
      if (!link) throw new TRPCError({ code: "BAD_REQUEST", message: "No subscription on this account." });
      return cancelSubscription(ctx.db, link.subscriberId, "app").catch(asTrpc);
    }),
  }),

  smsAlerts: router({
    status: protectedProcedure.query(async ({ ctx }) => {
      const [p] = await ctx.db.select().from(profiles).where(eq(profiles.userId, ctx.user.id));
      const [link] = await ctx.db.select().from(phoneLinks).where(eq(phoneLinks.userId, ctx.user.id));
      const access = await getAccess(ctx.db, ctx.user.id);
      const [last] = await ctx.db.select().from(consents)
        .where(and(eq(consents.userId, ctx.user.id), eq(consents.kind, "sms_test")))
        .orderBy(desc(consents.id)).limit(1);
      const reports = last?.ref ? await ctx.db.select({ body: applinkEvents.body }).from(applinkEvents)
        .where(and(eq(applinkEvents.kind, "sms_report"), sql`${applinkEvents.body}->>'requestId' = ${last.ref}`))
        .orderBy(desc(applinkEvents.id)) : [];
      const states = reports.map(r => String(r.body.deliveryStatus)).map(s => SMPP_SPELLINGS[s] ?? s);
      return {
        enabled: Boolean(p?.smsAlertsOptIn), hasLinkedNumber: Boolean(link),
        available: capabilities().sms && access.premiumSource === "subscription",
        simulated: capabilities().simulated,
        reportsEnabled: capabilities().callbackIpsConfigured,
        disclosure: SMS_ALERTS_DISCLOSURE, testDisclosure,
        testStatus: last?.ref ? (states.includes("DELIVERED") ? "DELIVERED" : states[0] ?? "SUBMITTED") : null,
      };
    }),
    /** Fixed text to the caller's own verified subscriber only. No recall or broadcast. */
    test: protectedProcedure.input(z.object({ acceptedDisclosure: z.literal(true) })).mutation(async ({ ctx }) => {
      const userId = ctx.user.id;
      const { id, subscriberId } = await ctx.db.transaction(async tx => {
        const [link] = await tx.select().from(phoneLinks).where(eq(phoneLinks.userId, userId)).for("update");
        const [sub] = link ? await tx.select().from(subscriptions).where(eq(subscriptions.subscriberId, link.subscriberId)) : [];
        if (!link || !capabilities().sms || !sub || !["REGISTERED", "TRIAL"].includes(sub.status)) {
          throw new TRPCError({code: "BAD_REQUEST", message: "An active AppLink subscription is required for test SMS."});
        }
        const [recent] = await tx.select().from(consents).where(and(
          eq(consents.userId, userId), eq(consents.kind, "sms_test"), gt(consents.createdAt, new Date(Date.now() - 60_000))
        )).limit(1);
        if (recent) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Wait one minute before another test." });
        const [row] = await tx.insert(consents).values({
          userId, kind: "sms_test", textShown: testDisclosure, channel: "app", amountBdt: "0.00",
        }).returning();
        return { id: row.id, subscriberId: link.subscriberId };
      });
      try {
        const result = await sendSms(subscriberId, "NutriScan test: your food safety SMS connection works. This is a test, not a recall.", {deliveryStatusRequest: "1"});
        if (!result.requestId) throw new Error("Missing request ID");
        await ctx.db.update(consents).set({ref: result.requestId}).where(eq(consents.id, id));
        return {submitted: true};
      } catch (e) {
        throw new TRPCError({code: "BAD_REQUEST", message: e instanceof ApplinkError
          ? carrierMessage(e.statusCode, "AppLink rejected the SMS.") : "SMS submission not confirmed. Check your phone before retrying."});
      }
    }),
    enable: protectedProcedure.input(z.object({ acceptedDisclosure: z.literal(true) })).mutation(async ({ ctx }) => {
      const [link] = await ctx.db.select().from(phoneLinks).where(eq(phoneLinks.userId, ctx.user.id));
      if (!link || !capabilities().sms || (await getAccess(ctx.db, ctx.user.id)).premiumSource !== "subscription") throw new TRPCError({ code: "BAD_REQUEST", message: "An active AppLink subscription is required." });
      const now = new Date();
      await ctx.db
        .insert(profiles)
        .values({ userId: ctx.user.id, smsAlertsOptIn: true, smsAlertsOptInAt: now })
        .onConflictDoUpdate({ target: profiles.userId, set: { smsAlertsOptIn: true, smsAlertsOptInAt: now, updatedAt: now } });
      await ctx.db.insert(consents).values({ userId: ctx.user.id, kind: "sms_alerts", textShown: SMS_ALERTS_DISCLOSURE, amountBdt: "0.00", channel: "app" });
      return { enabled: true };
    }),
    disable: protectedProcedure.mutation(async ({ ctx }) => {
      await ctx.db.update(profiles).set({ smsAlertsOptIn: false, updatedAt: new Date() }).where(eq(profiles.userId, ctx.user.id));
      return { enabled: false };
    }),
  }),
});
