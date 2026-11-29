/**
 * Keeps community products in the app's product list: approved ones for everybody (cached on
 * the device so they show offline) and the signed-in user's own submissions still in review.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import type { CatalogProduct } from "@/shared/catalog/types";
import { toProduct } from "@/lib/catalog-adapter";
import { setCommunityProducts } from "@/lib/nutriscan-data";
import { useAuth } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import { getApiBaseUrl } from "@/lib/api-base";

const CACHE_KEY = "nutriscan-community-v1";

export function CommunitySync() {
  const auth = useAuth();
  const approved = trpc.catalog.community.useQuery(undefined, { staleTime: 5 * 60_000 });
  const pending = trpc.community.myPendingProducts.useQuery(undefined, {
    enabled: Boolean(auth.session),
    staleTime: 60_000,
  });

  // Show the last known approved products straight away, before the network answers.
  useEffect(() => {
    void AsyncStorage.getItem(CACHE_KEY).then((raw) => {
      if (!raw || approved.data) return;
      try {
        setCommunityProducts((JSON.parse(raw) as CatalogProduct[]).map((p) => toProduct(p, { apiBase: getApiBaseUrl() })));
      } catch {
        // A broken cache only means the list fills in a moment later.
      }
    });
    // Run once on start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!approved.data) return;
    const mine = auth.session ? (pending.data ?? []) : [];
    const approvedCodes = new Set(approved.data.map((p) => p.barcode));
    setCommunityProducts(
      [...approved.data, ...mine.filter((p) => !approvedCodes.has(p.barcode))].map((p) => toProduct(p as CatalogProduct, { apiBase: getApiBaseUrl() })),
    );
    void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(approved.data));
  }, [approved.data, pending.data, auth.session]);

  return null;
}
