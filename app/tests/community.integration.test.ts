/**
 * Community products end to end: submit, duplicate checks, the submitter's pending view,
 * admin approval with corrections, the global catalog and the public photo route.
 *   TEST_DATABASE_URL=postgres://postgres:nutriscan@127.0.0.1:54329/nutriscan_test pnpm test
 */
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const TEST_DB = process.env.TEST_DATABASE_URL;
const suite = TEST_DB ? describe : describe.skip;

// A 1x1 PNG, as a phone photo stand-in.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

suite("community products (integration)", () => {
  let m: {
    db: typeof import("../server/db/client")["db"];
    rawSql: typeof import("../server/db/client")["rawSql"];
    appRouter: typeof import("../server/routers")["appRouter"];
    catalog: typeof import("../server/catalog");
    community: typeof import("../server/community");
  };
  let photoUrl: (id: number) => string;
  let closeServer: () => void;
  const admin = { id: randomUUID(), email: "team@example.com", isAdmin: true };
  const alice = { id: randomUUID(), email: "alice@example.com", isAdmin: false };
  const bob = { id: randomUUID(), email: "bob@example.com", isAdmin: false };
  const as = (user: typeof admin | null) => m.appRouter.createCaller({ db: m.db, user, ip: "127.0.0.1" });
  let n = 0;
  const newBarcode = () => `89411${String(Date.now()).slice(-6)}${String(n++).padStart(2, "0")}`;

  const submission = (barcode: string) => ({
    barcode,
    name: "Test Guava Drink",
    brand: "Test Foods",
    fromOcr: true,
    product: {
      kind: "food" as const,
      group: "Juice",
      ingredients: "Water, sugar, guava pulp, citric acid (E330), sodium benzoate (E211)",
      values: { energy_kcal: "56", total_sugar_g: "13.5", sodium_mg: "15" },
      netQuantity: "250 ml",
    },
    photos: [
      { side: "front" as const, mimeType: "image/png" as const, base64: PNG },
      { side: "back" as const, mimeType: "image/png" as const, base64: PNG },
    ],
  });

  beforeAll(async () => {
    Object.assign(process.env, { NODE_ENV: "test", DATABASE_URL: TEST_DB });
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const postgres = (await import("postgres")).default;
    const pg = postgres(TEST_DB!.replace(/\/[^/]+$/, "/postgres"), { max: 1 });
    const dbName = TEST_DB!.split("/").pop()!;
    if ((await pg`select 1 from pg_database where datname = ${dbName}`).length === 0) await pg.unsafe(`create database "${dbName}"`);
    await pg.end();
    const mig = postgres(TEST_DB!, { max: 1, onnotice: () => {} });
    await migrate(drizzle(mig), { migrationsFolder: "server/db/migrations" });
    await mig.end();
    const client = await import("../server/db/client");
    m = {
      db: client.db,
      rawSql: client.rawSql,
      appRouter: (await import("../server/routers")).appRouter,
      catalog: await import("../server/catalog"),
      community: await import("../server/community"),
    };
    const express = (await import("express")).default;
    const { communityPhotoRouter } = await import("../server/community-photo");
    const app = express().use(communityPhotoRouter);
    const server = app.listen(0);
    await new Promise((r) => server.once("listening", r));
    const port = (server.address() as AddressInfo).port;
    photoUrl = (id) => `http://127.0.0.1:${port}/api/community/photo/${id}`;
    closeServer = () => server.close();
  }, 60_000);

  beforeEach(async () => {
    await m.rawSql.unsafe("truncate community_products, contribution_photos, contributions restart identity");
    m.catalog.setCommunityProducts([]);
  });

  afterAll(() => closeServer?.());

  it("rejects a barcode that is already in the catalog", async () => {
    const known = m.catalog.allProducts().find((p) => p.barcode.length >= 8)!;
    expect(await as(alice).community.checkBarcode({ code: known.barcode })).toMatchObject({ state: "in_catalog", id: known.id });
    await expect(as(alice).community.submitContribution(submission(known.barcode))).rejects.toThrow("already_in_catalog");
  });

  it("shows a pending product only to its submitter and blocks a second submission", async () => {
    const code = newBarcode();
    expect(await as(alice).community.checkBarcode({ code })).toEqual({ state: "new" });
    const row = await as(alice).community.submitContribution(submission(code));
    expect(row.status).toBe("submitted");

    expect(await as(alice).community.checkBarcode({ code })).toEqual({ state: "pending_mine", contributionId: row.id });
    expect(await as(bob).community.checkBarcode({ code })).toEqual({ state: "pending_other" });
    await expect(as(bob).community.submitContribution(submission(code))).rejects.toThrow("already_pending");
    await expect(as(alice).community.submitContribution(submission(code))).rejects.toThrow("already_pending");

    const mine = await as(alice).community.myPendingProducts();
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ barcode: code, community: { status: "pending", fromOcr: true } });
    expect(mine[0].nqss?.score).toEqual(expect.any(Number));
    expect(await as(bob).community.myPendingProducts()).toEqual([]);
    // Not in the global catalog, and its photo is not public.
    expect(await as(null).catalog.byBarcode({ code })).toBeNull();
    expect((await fetch(photoUrl(row.id))).status).toBe(404);
  });

  it("previews the score and where it sits in its aisle", async () => {
    const p = await as(null).community.preview({ name: "Guava", brand: null, product: submission("1").product });
    expect(p.score).toEqual(expect.any(Number));
    expect(p.benchmark).toMatchObject({ group: "Juice", peers: expect.any(Number), rank: expect.any(Number) });
    expect(p.benchmark!.peers).toBeGreaterThan(0);
  });

  it("only team members can review", async () => {
    const row = await as(alice).community.submitContribution(submission(newBarcode()));
    await expect(as(alice).community.admin.reviewContribution({ id: row.id, status: "approved" })).rejects.toThrow("Team members only.");
  });

  it("approval with corrections puts the product in the global catalog; rejection removes it", async () => {
    const code = newBarcode();
    const row = await as(alice).community.submitContribution(submission(code));
    const queue = await as(admin).community.admin.contributions({});
    expect(queue.find((c) => c.id === row.id)?.preview.score).toEqual(expect.any(Number));

    await as(admin).community.admin.reviewContribution({
      id: row.id,
      status: "approved",
      edits: { name: "Test Guava Juice Drink", data: { values: { total_sugar_g: "11" } } },
    });
    const live = await as(null).catalog.byBarcode({ code });
    expect(live).toMatchObject({ name: "Test Guava Juice Drink", community: { status: "approved" } });
    expect(live!.nutrition!.values.total_sugar_g?.value).toBe(11);
    expect(live!.nutrition!.values.sodium_mg?.value).toBe(15); // untouched values are kept
    expect((await as(null).catalog.community()).map((p) => p.barcode)).toEqual([code]);
    expect(m.catalog.searchProducts("guava juice").map((p) => p.barcode)).toContain(code);
    expect(await as(alice).community.myPendingProducts()).toEqual([]);
    expect(await as(bob).community.checkBarcode({ code })).toMatchObject({ state: "in_catalog" });

    const photo = await fetch(photoUrl(row.id));
    expect(photo.status).toBe(200);
    expect(photo.headers.get("content-type")).toBe("image/png");

    // Survives a restart: the catalog is rebuilt from the table.
    m.catalog.setCommunityProducts([]);
    expect(await m.community.loadCommunityProducts(m.db)).toBe(1);
    expect(m.catalog.findByBarcode(code)?.name).toBe("Test Guava Juice Drink");

    await as(admin).community.admin.reviewContribution({ id: row.id, status: "rejected", note: "Blurry label" });
    expect(await as(null).catalog.byBarcode({ code })).toBeNull();
    expect((await fetch(photoUrl(row.id))).status).toBe(404);
  });

  it("refuses to approve a barcode that another approved product already has", async () => {
    const code = newBarcode();
    const first = await as(alice).community.submitContribution(submission(code));
    await as(admin).community.admin.reviewContribution({ id: first.id, status: "rejected" });
    const second = await as(bob).community.submitContribution(submission(code));
    await as(admin).community.admin.reviewContribution({ id: second.id, status: "approved" });
    await expect(as(admin).community.admin.reviewContribution({ id: first.id, status: "approved" })).rejects.toThrow("barcode_taken");
  });
});
