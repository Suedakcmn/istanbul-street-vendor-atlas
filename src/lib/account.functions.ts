import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const categories = ["simit", "kestane", "misir", "meyve_sebze", "sokak_lezzetleri", "kahve_icecek", "cicek", "diger"] as const;

export const getAccountData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, favorites, demands, notifications] = await Promise.all([
      context.supabase.from("profiles").select("id,display_name,created_at").eq("id", context.userId).single(),
      context.supabase.from("favorites").select("id,vendor_id,created_at,vendors(id,business_name,category,image_url)").order("created_at", { ascending: false }).limit(50),
      context.supabase.from("customer_demands").select("id,product_category,product_name,quantity,approximate_area,preferred_time,status,created_at").order("created_at", { ascending: false }).limit(50),
      context.supabase.from("notifications").select("id,type,message,is_read,created_at").order("created_at", { ascending: false }).limit(30),
    ]);
    if (profile.error) throw new Error("Profil yüklenemedi.");
    return {
      profile: profile.data,
      favorites: favorites.data ?? [],
      demands: demands.data ?? [],
      notifications: notifications.data ?? [],
    };
  });

export const updateDisplayName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ displayName: z.string().trim().min(1).max(60) }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("profiles").update({ display_name: data.displayName }).eq("id", context.userId);
    if (error) throw new Error("Profil güncellenemedi.");
    return { ok: true };
  });

export const toggleFavorite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ vendorId: z.string().uuid(), favorite: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    if (data.favorite) {
      const { error } = await context.supabase.from("favorites").upsert({ vendor_id: data.vendorId, customer_id: context.userId }, { onConflict: "customer_id,vendor_id", ignoreDuplicates: true });
      if (error) throw new Error("Favori eklenemedi.");
    } else {
      const { error } = await context.supabase.from("favorites").delete().eq("vendor_id", data.vendorId).eq("customer_id", context.userId);
      if (error) throw new Error("Favori kaldırılamadı.");
    }
    return { ok: true };
  });

export const createDemand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    productCategory: z.enum(categories),
    productName: z.string().trim().min(2).max(40),
    quantity: z.number().int().min(1).max(50),
    approximateArea: z.string().trim().min(2).max(40),
    preferredTime: z.enum(["simdi", "sabah", "ogle", "ikindi", "aksam"]),
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: demand, error } = await context.supabase.from("customer_demands").insert({
      customer_id: context.userId,
      product_category: data.productCategory,
      product_name: data.productName,
      quantity: data.quantity,
      approximate_area: data.approximateArea,
      preferred_time: data.preferredTime,
    }).select("id").single();
    if (error) throw new Error(error.message === "TOO_MANY_DEMANDS" ? "Son 24 saatte en fazla 10 açık talep oluşturabilirsin." : "Talep oluşturulamadı.");
    return demand;
  });

export const cancelDemand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ demandId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("customer_demands").update({ status: "cancelled" }).eq("id", data.demandId).eq("customer_id", context.userId);
    if (error) throw new Error("Talep kapatılamadı.");
    return { ok: true };
  });

export const upsertReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ vendorId: z.string().uuid(), rating: z.number().int().min(1).max(5), comment: z.string().trim().max(300) }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("reviews").upsert({
      customer_id: context.userId,
      vendor_id: data.vendorId,
      rating: data.rating,
      comment: data.comment,
    }, { onConflict: "customer_id,vendor_id" });
    if (error) throw new Error("Değerlendirme kaydedilemedi.");
    return { ok: true };
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from("notifications").update({ is_read: true }).eq("recipient_id", context.userId).eq("is_read", false);
    if (error) throw new Error("Bildirimler güncellenemedi.");
    return { ok: true };
  });
