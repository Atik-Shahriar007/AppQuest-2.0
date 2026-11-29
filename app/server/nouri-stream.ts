/**
 * POST /api/nouri/stream: Nouri's answer as server-sent events, so the app can show text as it
 * is written and say what Nouri is doing ("Searching the catalog...") while tools run.
 *
 * Events: status {label}, delta {text}, reset, done {reply}, error {message}.
 * Same auth, limits and storage as the tRPC `nouri.send` mutation.
 */
import { TRPCError } from "@trpc/server";
import express, { Router } from "express";
import { authenticate } from "./auth";
import { db } from "./db/client";
import { sendInput, sendNouri } from "./routers/nouri";

export function nouriStreamRouter(): Router {
  const r = Router();
  r.post("/", express.json({ limit: "32kb" }), async (req, res) => {
    const user = await authenticate(req);
    if (!user) {
      res.status(401).json({ message: "UNAUTHORIZED" });
      return;
    }
    const parsed = sendInput.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "BAD_REQUEST" });
      return;
    }
    res.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no", // nginx/caddy: do not buffer
    });
    const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    // Keep proxies from closing a quiet connection while a slow free model thinks.
    const ping = setInterval(() => res.write(": ping\n\n"), 10_000);
    try {
      const reply = await sendNouri(db, user.id, parsed.data, (e) => {
        if (e.type === "delta") send("delta", { text: e.text });
        else if (e.type === "status") send("status", { label: e.label });
        else send("reset", {});
      });
      send("done", reply);
    } catch (err) {
      const message = err instanceof TRPCError ? err.message : "ai_unavailable";
      if (!(err instanceof TRPCError)) console.error("[nouri-stream]", err instanceof Error ? err.message : err);
      send("error", { message });
    } finally {
      clearInterval(ping);
      res.end();
    }
  });
  return r;
}
