
create or replace function public.seed_demo_data()
returns void language plpgsql security definer set search_path = '' as $$
declare
  img text := '/__l5e/assets-v1/';
  v1 uuid := '00000000-0000-4000-a000-000000000001';
  v2 uuid := '00000000-0000-4000-a000-000000000002';
  v3 uuid := '00000000-0000-4000-a000-000000000003';
  v4 uuid := '00000000-0000-4000-a000-000000000004';
  v5 uuid := '00000000-0000-4000-a000-000000000005';
  v6 uuid := '00000000-0000-4000-a000-000000000006';
  v7 uuid := '00000000-0000-4000-a000-000000000007';
  v8 uuid := '00000000-0000-4000-a000-000000000008';
  v9 uuid := '00000000-0000-4000-a000-000000000009';
  v10 uuid := '00000000-0000-4000-a000-000000000010';
  ids uuid[];
begin
  ids := array[v1,v2,v3,v4,v5,v6,v7,v8,v9,v10];

  insert into public.vendors (id, business_name, category, description, image_url, selling_model, working_hours, is_demo, is_visible, is_suspended) values
    (v1, 'Ahmet Usta''nın Simitleri', 'simit', 'Beyazıt Meydanı''nda her sabah taze, çıtır simit. Çay da var.', img || 'aa732607-03b0-4c98-86da-8f6c3f437142/tabla-simit-cart.jpg', 'fixed', '07:00 – 19:00', true, true, false),
    (v2, 'Tarihi Simit Arabası', 'simit', 'Sultanahmet''te odun fırınından çıkan simitler.', img || '1789a850-5183-45e7-b970-62e21fe9eeb1/tabla-simit-arabasi.jpg', 'fixed', '08:00 – 20:00', true, true, false),
    (v3, 'Mehmet Usta Kestane', 'kestane', 'Közde kestane, külahta sıcacık.', img || '133e3012-243c-4556-806a-9554fa22cf60/tabla-kestane.jpg', 'fixed', '11:00 – 22:00', true, true, false),
    (v4, 'Beyazıt Sokak Mısırı', 'misir', 'Közde ve haşlanmış mısır, bardakta tereyağlı mısır.', img || '6b4b0cfd-8cc1-41b9-b735-a19e3ab3c5ae/tabla-misir.jpg', 'mobile', '10:00 – 21:00', true, true, false),
    (v5, 'Sokak Kahvesi', 'kahve_icecek', 'Kapalıçarşı kapısında kumda Türk kahvesi.', img || 'e77ff8c6-8353-4897-995c-234c1243cbc9/tabla-kahve.jpg', 'fixed', '09:00 – 19:00', true, true, false),
    (v6, 'Eminönü Meyve Tezgâhı', 'meyve_sebze', 'Mevsim meyvesi ve taze sıkılmış meyve suları.', img || '8c3bbe7c-0666-49f1-b3b7-500bc4d34cff/tabla-meyve.jpg', 'fixed', '08:00 – 20:00', true, true, false),
    (v7, 'Hasan Usta Nohut Pilav', 'sokak_lezzetleri', 'Camekânlı arabada tereyağlı nohut pilav.', img || 'e95654b7-b751-4d41-8f20-6545b7d710f5/tabla-pilav.jpg', 'mobile', '11:00 – 23:00', true, true, false),
    (v8, 'Gül Abla Çiçek', 'cicek', 'Günlük taze gül, papatya ve karanfil.', img || 'be8b946b-7df2-4972-8d05-3d84c5f4bdd6/tabla-cicek.jpg', 'fixed', '09:00 – 20:00', true, true, false),
    (v9, 'Sultanahmet Mısırcısı', 'misir', 'Meydanın köşesinde sıcak mısır.', img || 'cbb8edb6-88cc-4ece-9382-13603208efeb/tabla-bardak-misir.jpg', 'fixed', '12:00 – 22:00', true, true, false),
    (v10, 'Laleli Çay Arabası', 'kahve_icecek', 'Tavşan kanı çay, yanında poğaça.', img || '7beedc81-1758-4b15-98fb-b6f2870db386/tabla-cay.jpg', 'mobile', '07:00 – 18:00', true, true, false)
  on conflict (id) do update set
    business_name = excluded.business_name, category = excluded.category, description = excluded.description,
    image_url = excluded.image_url, selling_model = excluded.selling_model, working_hours = excluded.working_hours,
    is_demo = true, is_visible = true, is_suspended = false;

  delete from public.vendor_permits where vendor_id = any(ids);
  insert into public.vendor_permits (vendor_id, permit_status, area_label, center_lat, center_lng, radius_m, permit_note) values
    (v1, 'none', 'Beyazıt Meydanı', 41.01050, 28.96470, 250, 'Gösterim amaçlı tanımlı satış noktası'),
    (v2, 'pending', 'Sultanahmet', 41.00600, 28.97680, 250, 'Gösterim amaçlı tanımlı satış noktası'),
    (v3, 'none', 'Çemberlitaş', 41.00870, 28.97120, 250, 'Gösterim amaçlı tanımlı satış noktası'),
    (v4, 'none', 'Beyazıt Meydanı', 41.00980, 28.96600, 1500, 'Gösterim amaçlı tanımlı satış alanı'),
    (v5, 'none', 'Kapalıçarşı', 41.01030, 28.97050, 250, 'Gösterim amaçlı tanımlı satış noktası'),
    (v6, 'none', 'Eminönü', 41.01700, 28.97150, 250, 'Gösterim amaçlı tanımlı satış noktası'),
    (v7, 'none', 'Sirkeci', 41.01460, 28.97670, 1500, 'Gösterim amaçlı tanımlı satış alanı'),
    (v8, 'none', 'Laleli', 41.00950, 28.95600, 250, 'Gösterim amaçlı tanımlı satış noktası'),
    (v9, 'none', 'Sultanahmet', 41.00650, 28.97550, 250, 'Gösterim amaçlı tanımlı satış noktası'),
    (v10, 'none', 'Laleli', 41.01000, 28.95850, 1500, 'Gösterim amaçlı tanımlı satış alanı');

  delete from public.products where vendor_id = any(ids);
  insert into public.products (vendor_id, name, price, image_url, is_available, created_at) values
    (v1, 'Simit', 25, img || 'c1a25926-035a-48f3-9a44-4e4ff74bf315/tabla-simit.jpg', true, now() - interval '4 minutes'),
    (v1, 'Poğaça', 30, img || '1b8f730b-9f5f-46dd-92bc-db605d2446b1/tabla-pogaca.jpg', true, now() - interval '3 minutes'),
    (v1, 'Açma', 30, null, true, now() - interval '2 minutes'),
    (v1, 'Çay', 15, img || '7beedc81-1758-4b15-98fb-b6f2870db386/tabla-cay.jpg', true, now() - interval '1 minutes'),
    (v2, 'Simit', 25, img || 'c1a25926-035a-48f3-9a44-4e4ff74bf315/tabla-simit.jpg', true, now() - interval '3 minutes'),
    (v2, 'Peynirli Simit', 40, null, true, now() - interval '2 minutes'),
    (v2, 'Ayran', 20, null, false, now() - interval '1 minutes'),
    (v3, 'Kestane (100 g)', 80, img || '133e3012-243c-4556-806a-9554fa22cf60/tabla-kestane.jpg', true, now() - interval '2 minutes'),
    (v3, 'Kestane (250 g)', 180, null, true, now() - interval '1 minutes'),
    (v4, 'Közde Mısır', 50, img || '6b4b0cfd-8cc1-41b9-b735-a19e3ab3c5ae/tabla-misir.jpg', true, now() - interval '3 minutes'),
    (v4, 'Haşlanmış Mısır', 45, null, true, now() - interval '2 minutes'),
    (v4, 'Bardakta Mısır', 60, img || 'cbb8edb6-88cc-4ece-9382-13603208efeb/tabla-bardak-misir.jpg', true, now() - interval '1 minutes'),
    (v5, 'Türk Kahvesi', 60, img || 'e77ff8c6-8353-4897-995c-234c1243cbc9/tabla-kahve.jpg', true, now() - interval '4 minutes'),
    (v5, 'Çay', 15, img || '7beedc81-1758-4b15-98fb-b6f2870db386/tabla-cay.jpg', true, now() - interval '3 minutes'),
    (v5, 'Filtre Kahve', 80, null, true, now() - interval '2 minutes'),
    (v5, 'Salep', 70, null, false, now() - interval '1 minutes'),
    (v6, 'Dilim Karpuz', 40, img || '8c3bbe7c-0666-49f1-b3b7-500bc4d34cff/tabla-meyve.jpg', true, now() - interval '4 minutes'),
    (v6, 'Taze Nar Suyu', 70, null, true, now() - interval '3 minutes'),
    (v6, 'Portakal Suyu', 60, null, true, now() - interval '2 minutes'),
    (v6, 'Meyve Tabağı', 90, null, false, now() - interval '1 minutes'),
    (v7, 'Nohut Pilav', 70, img || 'e95654b7-b751-4d41-8f20-6545b7d710f5/tabla-pilav.jpg', true, now() - interval '4 minutes'),
    (v7, 'Tavuklu Pilav', 100, null, true, now() - interval '3 minutes'),
    (v7, 'Ayran', 20, null, true, now() - interval '2 minutes'),
    (v7, 'Turşu Suyu', 30, null, true, now() - interval '1 minutes'),
    (v8, 'Gül (tek)', 40, img || 'be8b946b-7df2-4972-8d05-3d84c5f4bdd6/tabla-cicek.jpg', true, now() - interval '3 minutes'),
    (v8, 'Papatya Demeti', 120, null, true, now() - interval '2 minutes'),
    (v8, 'Karanfil Demeti', 150, null, true, now() - interval '1 minutes'),
    (v9, 'Bardakta Mısır', 60, img || 'cbb8edb6-88cc-4ece-9382-13603208efeb/tabla-bardak-misir.jpg', true, now() - interval '2 minutes'),
    (v9, 'Közde Mısır', 50, null, true, now() - interval '1 minutes'),
    (v10, 'Çay', 15, img || '7beedc81-1758-4b15-98fb-b6f2870db386/tabla-cay.jpg', true, now() - interval '3 minutes'),
    (v10, 'Oralet', 20, null, true, now() - interval '2 minutes'),
    (v10, 'Poğaça', 30, img || '1b8f730b-9f5f-46dd-92bc-db605d2446b1/tabla-pogaca.jpg', true, now() - interval '1 minutes');

  -- Demo sessions stay live for 30 days so the demo map is never empty; real vendors follow the configured validity.
  delete from public.selling_sessions where vendor_id = any(ids);
  insert into public.selling_sessions (vendor_id, latitude, longitude, location_label, status, started_at, updated_at, expires_at, ended_at) values
    (v2, 41.00600, 28.97680, 'Sultanahmet', 'active', now() - interval '25 minutes', now() - interval '4 minutes', now() + interval '30 days', null),
    (v3, 41.00870, 28.97120, 'Çemberlitaş', 'active', now() - interval '40 minutes', now() - interval '7 minutes', now() + interval '30 days', null),
    (v4, 41.00935, 28.96690, 'Beyazıt Meydanı', 'active', now() - interval '15 minutes', now() - interval '2 minutes', now() + interval '30 days', null),
    (v5, 41.01030, 28.97050, 'Kapalıçarşı', 'active', now() - interval '55 minutes', now() - interval '11 minutes', now() + interval '30 days', null),
    (v6, 41.01700, 28.97150, 'Eminönü', 'active', now() - interval '35 minutes', now() - interval '5 minutes', now() + interval '30 days', null),
    (v7, 41.01460, 28.97670, 'Sirkeci', 'paused', now() - interval '70 minutes', now() - interval '9 minutes', now() + interval '30 days', null),
    (v8, 41.00950, 28.95600, 'Laleli', 'active', now() - interval '20 minutes', now() - interval '3 minutes', now() + interval '30 days', null),
    (v9, 41.00650, 28.97550, 'Sultanahmet', 'ended', now() - interval '5 hours', now() - interval '2 hours', now() - interval '90 minutes', now() - interval '2 hours'),
    (v10, 41.01000, 28.95850, 'Laleli', 'active', now() - interval '45 minutes', now() - interval '6 minutes', now() + interval '30 days', null);

  delete from public.reviews where vendor_id = any(ids);
  insert into public.reviews (customer_id, vendor_id, rating, comment, author_name, is_demo, created_at) values
    (null, v1, 5, 'Simitler çıtır çıtır, çay da demli.', 'Demo Kullanıcı A', true, now() - interval '2 days'),
    (null, v1, 4, 'Sabah erken saatte bile sıcak simit vardı.', 'Demo Kullanıcı B', true, now() - interval '5 days'),
    (null, v2, 5, 'Susamı bol, tam kıvamında.', 'Demo Kullanıcı C', true, now() - interval '1 days'),
    (null, v3, 5, 'Kestaneler sıcak ve iri.', 'Demo Kullanıcı A', true, now() - interval '3 days'),
    (null, v3, 4, 'Külah biraz küçük ama lezzetli.', 'Demo Kullanıcı D', true, now() - interval '6 days'),
    (null, v4, 4, 'Bardakta mısır çok güzel.', 'Demo Kullanıcı B', true, now() - interval '2 days'),
    (null, v5, 5, 'Kumda kahve köpüklü geldi.', 'Demo Kullanıcı C', true, now() - interval '4 days'),
    (null, v6, 4, 'Nar suyu taze sıkılıyor.', 'Demo Kullanıcı D', true, now() - interval '1 days'),
    (null, v7, 5, 'Pilav tereyağlı, porsiyon doyurucu.', 'Demo Kullanıcı A', true, now() - interval '3 days'),
    (null, v8, 5, 'Güller taptaze.', 'Demo Kullanıcı B', true, now() - interval '2 days');

  delete from public.customer_demands where is_demo;
  insert into public.customer_demands (customer_id, product_category, product_name, quantity, approximate_area, preferred_time, is_demo) values
    (null, 'simit', 'Simit', 3, 'Beyazıt Meydanı', 'simdi', true),
    (null, 'simit', 'Simit', 2, 'Beyazıt Meydanı', 'simdi', true),
    (null, 'simit', 'Simit', 3, 'Beyazıt Meydanı', 'simdi', true),
    (null, 'simit', 'Simit', 2, 'Beyazıt Meydanı', 'simdi', true),
    (null, 'simit', 'Simit', 4, 'Beyazıt Meydanı', 'simdi', true),
    (null, 'simit', 'Simit', 2, 'Beyazıt Meydanı', 'simdi', true),
    (null, 'simit', 'Simit', 2, 'Beyazıt Meydanı', 'simdi', true),
    (null, 'kestane', 'Kestane', 2, 'Çemberlitaş', 'aksam', true),
    (null, 'kestane', 'Kestane', 1, 'Çemberlitaş', 'aksam', true),
    (null, 'kestane', 'Kestane', 3, 'Çemberlitaş', 'aksam', true),
    (null, 'misir', 'Bardakta Mısır', 2, 'Sultanahmet', 'ikindi', true),
    (null, 'misir', 'Bardakta Mısır', 4, 'Sultanahmet', 'ikindi', true),
    (null, 'kahve_icecek', 'Çay', 6, 'Eminönü', 'ogle', true),
    (null, 'simit', 'Simit', 5, 'Laleli', 'sabah', true);
end $$;

create or replace function public.reset_demo_data()
returns void language plpgsql security definer set search_path = '' as $$
declare demo_users uuid[];
begin
  select coalesce(array_agg(id), '{}') into demo_users from auth.users where email in ('demo-satici@tabla-demo.app', 'demo-musteri@tabla-demo.app');
  delete from public.customer_demands where customer_id = any(demo_users);
  delete from public.favorites where customer_id = any(demo_users);
  delete from public.notifications where recipient_id = any(demo_users);
  delete from public.reviews where customer_id = any(demo_users);
  delete from public.reports where reporter_id = any(demo_users);
  delete from public.demand_interests where vendor_id in (select id from public.vendors where is_demo);
  perform public.seed_demo_data();
end $$;

revoke execute on function public.seed_demo_data() from public, anon, authenticated;
revoke execute on function public.reset_demo_data() from public, anon, authenticated;
grant execute on function public.seed_demo_data() to service_role;
grant execute on function public.reset_demo_data() to service_role;

select public.seed_demo_data();
