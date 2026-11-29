/**
 * GET /api/community/photo/:contributionId - the front photo of an APPROVED community product,
 * used as its product image. Photos of submissions still in review are never public.
 */
import { and, eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "./db/client";
import { communityProducts, contributionPhotos } from "./db/schema";

export const communityPhotoRouter = Router();

communityPhotoRouter.get("/api/community/photo/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return void res.sendStatus(400);
  const [approved] = await db
    .select({ id: communityProducts.id })
    .from(communityProducts)
    .where(eq(communityProducts.contributionId, id));
  if (!approved) return void res.sendStatus(404);
  const [photo] = await db
    .select()
    .from(contributionPhotos)
    .where(and(eq(contributionPhotos.contributionId, id), eq(contributionPhotos.side, "front")));
  if (!photo) return void res.sendStatus(404);
  res.setHeader("Content-Type", photo.mimeType);
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.send(photo.data);
});
