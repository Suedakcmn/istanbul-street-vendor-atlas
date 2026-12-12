import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { LiveSession, PublicProduct, PublicReview, VendorDetail, VendorSummary } from "./tabla";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

type VendorRow = {
  id: string;
  business_name: string;
  category: string;
  description: string;
  image_url: string | null;
  selling_model: "fixed" | "mobile";
  working_hours: string | null;
  is_demo: boolean;
  selling_sessions: LiveSession[];
  reviews: { rating: number }[];
  products: { id: string; is_available: boolean }[];
};

function summarize(row: VendorRow): VendorSummary {
  const liveSessions = row.selling_sessions.filter((session) => session.status !== "ended");
  const active = liveSessions.find((session) => session.status === "active") ?? liveSessions[0] ?? null;
  const rating = row.reviews.length
    ? Math.round((row.reviews.reduce((total, review) => total + review.rating, 0) / row.reviews.length) * 10) / 10
    : null;
  return {
    id: row.id,
    business_name: row.business_name,
    category: row.category,
    description: row.description,
    image_url: row.image_url,
    selling_model: row.selling_model,
    working_hours: row.working_hours,
    is_demo: row.is_demo,
    active_session: active,
    average_rating: rating,
    review_count: row.reviews.length,
    product_count: row.products.filter((product) => product.is_available).length,
  };
}

const vendorSelection = "id,business_name,category,description,image_url,selling_model,working_hours,is_demo,selling_sessions(id,vendor_id,latitude,longitude,location_label,status,updated_at,expires_at),reviews(rating),products(id,is_available)";

export const listPublicVendors = createServerFn({ method: "GET" }).handler(async (): Promise<VendorSummary[]> => {
  const { data, error } = await publicClient()
    .from("vendors")
    .select(vendorSelection)
    .order("business_name")
    .limit(100);
  if (error) throw new Error("Satıcılar şu anda yüklenemiyor.");
  return ((data ?? []) as unknown as VendorRow[]).map(summarize);
});

export const getPublicVendor = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ vendorId: z.string().uuid() }).parse(data))
  .handler(async ({ data: input }): Promise<VendorDetail | null> => {
    const detailSelection = "id,business_name,category,description,image_url,selling_model,working_hours,is_demo,selling_sessions(id,vendor_id,latitude,longitude,location_label,status,updated_at,expires_at),reviews(id,vendor_id,rating,comment,author_name,created_at),products(id,vendor_id,name,price,image_url,is_available)";
    const { data, error } = await publicClient()
      .from("vendors")
      .select(detailSelection)
      .eq("id", input.vendorId)
      .maybeSingle();
    if (error) throw new Error("Satıcı bilgileri şu anda yüklenemiyor.");
    if (!data) return null;
    const row = data as unknown as VendorRow & { products: PublicProduct[]; reviews: PublicReview[] };
    return {
      ...summarize(row),
      products: [...row.products].sort((a, b) => a.name.localeCompare(b.name, "tr")),
      reviews: [...row.reviews].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    };
  });
