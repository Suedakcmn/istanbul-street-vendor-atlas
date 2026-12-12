import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const categories = ["simit", "kestane", "misir", "meyve_sebze", "sokak_lezzetleri", "kahve_icecek", "cicek", "diger"] as const;

export const getVendorDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: vendor, error } = await context.supabase.from("vendors").select("id,business_name,category,description,image_url,selling_model,permit_status,working_hours,is_visible,is_suspended,is_demo").eq("owner_id", context.userId).maybeSingle();
    if (error) throw new Error("Satıcı hesabı yüklenemedi.");
    if (!vendor) return { vendor: null } as const;
    const [products, permits, sessions, demands, notifications] = await Promise.all([
      context.supabase.from("products").select("id,vendor_id,name,price,image_url,is_available,created_at").eq("vendor_id", vendor.id).order("created_at", { ascending: false }).limit(100),
      context.supabase.from("vendor_permits").select("id,vendor_id,permit_status,area_label,center_lat,center_lng,radius_m,permit_note,valid_until").eq("vendor_id", vendor.id).maybeSingle(),
      context.supabase.from("selling_sessions").select("id,vendor_id,latitude,longitude,location_label,status,started_at,updated_at,expires_at,ended_at").eq("vendor_id", vendor.id).is("ended_at", null).maybeSingle(),
      context.supabase.rpc("get_demand_summary"),
      context.supabase.from("notifications").select("id,type,message,is_read,created_at").order("created_at", { ascending: false }).limit(20),
    ]);
    return {
      vendor,
      products: products.data ?? [],
      permit: permits.data ?? null,
      session: sessions.data ?? null,
      demands: demands.data ?? [],
      notifications: notifications.data ?? [],
    };
  });

export const createVendor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    businessName: z.string().trim().min(2).max(60),
    category: z.enum(categories),
    description: z.string().trim().max(300),
    sellingModel: z.enum(["fixed", "mobile"]),
    workingHours: z.string().trim().max(60),
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: vendor, error } = await context.supabase.from("vendors").insert({
      owner_id: context.userId,
      business_name: data.businessName,
      category: data.category,
      description: data.description,
      selling_model: data.sellingModel,
      working_hours: data.workingHours || null,
    }).select("id").single();
    if (error) throw new Error("Satıcı profili oluşturulamadı.");
    return vendor;
  });

export const updateVendor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    vendorId: z.string().uuid(),
    businessName: z.string().trim().min(2).max(60),
    description: z.string().trim().max(300),
    workingHours: z.string().trim().max(60),
    isVisible: z.boolean(),
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("vendors").update({
      business_name: data.businessName,
      description: data.description,
      working_hours: data.workingHours || null,
      is_visible: data.isVisible,
    }).eq("id", data.vendorId).eq("owner_id", context.userId);
    if (error) throw new Error("Satıcı profili güncellenemedi.");
    return { ok: true };
  });

export const addProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ vendorId: z.string().uuid(), name: z.string().trim().min(1).max(60), price: z.number().min(0).max(100000) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: owned } = await context.supabase.from("vendors").select("id").eq("id", data.vendorId).eq("owner_id", context.userId).single();
    if (!owned) throw new Error("Bu satıcıyı yönetme yetkin yok.");
    const { data: product, error } = await context.supabase.from("products").insert({ vendor_id: data.vendorId, name: data.name, price: data.price }).select("id").single();
    if (error) throw new Error("Ürün eklenemedi.");
    return product;
  });

export const setProductAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ productId: z.string().uuid(), available: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("products").update({ is_available: data.available }).eq("id", data.productId);
    if (error) throw new Error("Ürün durumu güncellenemedi.");
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ productId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("products").delete().eq("id", data.productId);
    if (error) throw new Error("Ürün silinemedi.");
    return { ok: true };
  });

export const startSelling = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), label: z.string().trim().max(80) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: session, error } = await context.supabase.rpc("start_selling_session", { _lat: data.latitude, _lng: data.longitude, _label: data.label });
    if (error) {
      const messages: Record<string, string> = { NO_VENDOR: "Önce satıcı profilini oluştur.", SUSPENDED: "Satıcı hesabın askıya alınmış.", OUT_OF_AREA: "Tanımlı satış alanının dışındasın.", INVALID_LOCATION: "Konum geçersiz." };
      throw new Error(messages[error.message] ?? "Satış oturumu başlatılamadı.");
    }
    return session;
  });

export const setSellingStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ status: z.enum(["active", "paused", "ended"]) }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("set_session_status", { _status: data.status });
    if (error) throw new Error("Satış durumu güncellenemedi.");
    return { ok: true };
  });

export const savePermitDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ vendorId: z.string().uuid(), documentPath: z.string().min(1).max(300) }).parse(data))
  .handler(async ({ data, context }) => {
    if (!data.documentPath.startsWith(`${context.userId}/`)) throw new Error("Geçersiz belge yolu.");
    const { data: existing } = await context.supabase.from("vendor_permits").select("id").eq("vendor_id", data.vendorId).maybeSingle();
    const { error } = existing
      ? await context.supabase.from("vendor_permits").update({ document_path: data.documentPath }).eq("id", existing.id)
      : await context.supabase.from("vendor_permits").insert({ vendor_id: data.vendorId, document_path: data.documentPath });
    if (error) throw new Error("İzin belgesi kaydedilemedi.");
    return { ok: true };
  });

export const expressInterest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ category: z.string(), area: z.string().min(2).max(40) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: created, error } = await context.supabase.rpc("express_demand_interest", { _category: data.category, _area: data.area });
    if (error) throw new Error("İlgin satıcıya iletilemedi.");
    return { created };
  });
