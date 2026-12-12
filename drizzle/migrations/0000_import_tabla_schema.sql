
-- ============ roles & profiles ============
create type public.app_role as enum ('admin', 'user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Misafir' check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "user_roles_select_own" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Misafir'), 60)
  )
  on conflict (id) do nothing;
  -- Admin only for the owner's address, and only when Google verified it.
  if lower(coalesce(new.email, '')) = 'suedakcmn@gmail.com' and new.raw_app_meta_data->>'provider' = 'google' then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ============ settings ============
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
grant select on public.app_settings to anon, authenticated;
grant all on public.app_settings to service_role;
alter table public.app_settings enable row level security;
create policy "app_settings_read" on public.app_settings for select to anon, authenticated using (true);
insert into public.app_settings (key, value) values ('session_validity_minutes', '30'::jsonb);

create or replace function public.session_validity_minutes()
returns integer language sql stable security definer set search_path = '' as $$
  select greatest(5, least(240, coalesce((select (value #>> '{}')::integer from public.app_settings where key = 'session_validity_minutes'), 30)))
$$;

create or replace function public.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 2 * 6371000 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )))
$$;

-- ============ live-update doorbell ============
create or replace function public.ring_public()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform realtime.send(jsonb_build_object('table', tg_table_name), 'changed', 'tabla-public', false);
  exception when others then
    null;
  end;
  return null;
end $$;
revoke execute on function public.ring_public() from public, anon, authenticated;

-- ============ vendors ============
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references public.profiles(id) on delete set null,
  business_name text not null check (char_length(business_name) between 2 and 60),
  category text not null check (category in ('simit','kestane','misir','meyve_sebze','sokak_lezzetleri','kahve_icecek','cicek','diger')),
  description text not null default '' check (char_length(description) <= 300),
  image_url text check (image_url is null or char_length(image_url) <= 500),
  selling_model text not null default 'fixed' check (selling_model in ('fixed','mobile')),
  permit_status text not null default 'none' check (permit_status in ('none','pending','reviewed','rejected')),
  working_hours text check (working_hours is null or char_length(working_hours) <= 60),
  is_visible boolean not null default true,
  is_suspended boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
grant select on public.vendors to anon, authenticated;
grant insert (owner_id, business_name, category, description, image_url, selling_model, working_hours) on public.vendors to authenticated;
grant update (business_name, category, description, image_url, selling_model, working_hours, is_visible) on public.vendors to authenticated;
grant all on public.vendors to service_role;
alter table public.vendors enable row level security;
create policy "vendors_public_read" on public.vendors for select to anon using (is_visible and not is_suspended);
create policy "vendors_read" on public.vendors for select to authenticated using ((is_visible and not is_suspended) or owner_id = (select auth.uid()));
create policy "vendors_insert_own" on public.vendors for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "vendors_update_own" on public.vendors for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create trigger vendors_ring after insert or update or delete on public.vendors for each statement execute function public.ring_public();

-- ============ products ============
create table public.products (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  price numeric(8,2) not null check (price >= 0 and price <= 100000),
  image_url text check (image_url is null or char_length(image_url) <= 500),
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_vendor_id_idx on public.products (vendor_id, created_at);
grant select on public.products to anon;
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "products_public_read" on public.products for select to anon using (vendor_id in (select id from public.vendors));
create policy "products_read" on public.products for select to authenticated using (vendor_id in (select id from public.vendors));
create policy "products_insert_own" on public.products for insert to authenticated with check (vendor_id in (select id from public.vendors where owner_id = (select auth.uid())));
create policy "products_update_own" on public.products for update to authenticated using (vendor_id in (select id from public.vendors where owner_id = (select auth.uid()))) with check (vendor_id in (select id from public.vendors where owner_id = (select auth.uid())));
create policy "products_delete_own" on public.products for delete to authenticated using (vendor_id in (select id from public.vendors where owner_id = (select auth.uid())));

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger products_ring after insert or update or delete on public.products for each statement execute function public.ring_public();

-- ============ permits / selling areas ============
create table public.vendor_permits (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null unique references public.vendors(id) on delete cascade,
  permit_status text not null default 'none' check (permit_status in ('none','pending','reviewed','rejected')),
  area_label text check (area_label is null or char_length(area_label) <= 80),
  center_lat double precision check (center_lat is null or center_lat between -90 and 90),
  center_lng double precision check (center_lng is null or center_lng between -180 and 180),
  radius_m integer check (radius_m is null or radius_m between 50 and 20000),
  document_path text check (document_path is null or char_length(document_path) <= 300),
  permit_note text check (permit_note is null or char_length(permit_note) <= 200),
  valid_until date,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now()
);
grant select on public.vendor_permits to authenticated;
grant insert (vendor_id, area_label, center_lat, center_lng, document_path, permit_note) on public.vendor_permits to authenticated;
grant update (document_path, permit_note) on public.vendor_permits to authenticated;
grant all on public.vendor_permits to service_role;
alter table public.vendor_permits enable row level security;
create policy "permits_select_own" on public.vendor_permits for select to authenticated using (vendor_id in (select id from public.vendors where owner_id = (select auth.uid())));
create policy "permits_insert_own" on public.vendor_permits for insert to authenticated with check (vendor_id in (select id from public.vendors where owner_id = (select auth.uid())));
create policy "permits_update_own" on public.vendor_permits for update to authenticated using (vendor_id in (select id from public.vendors where owner_id = (select auth.uid()))) with check (vendor_id in (select id from public.vendors where owner_id = (select auth.uid())));

create or replace function public.permits_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare model text;
begin
  if tg_op = 'INSERT' then
    if new.radius_m is null and new.center_lat is not null then
      select selling_model into model from public.vendors where id = new.vendor_id;
      new.radius_m := case when model = 'mobile' then 1500 else 250 end;
    end if;
    if new.document_path is not null and new.permit_status = 'none' then
      new.permit_status := 'pending';
    end if;
  elsif new.document_path is distinct from old.document_path and new.document_path is not null then
    new.permit_status := 'pending';
    new.reviewed_at := null;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger permits_before_write before insert or update on public.vendor_permits for each row execute function public.permits_before_write();

create or replace function public.permits_sync_vendor()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.vendors set permit_status = new.permit_status where id = new.vendor_id and permit_status is distinct from new.permit_status;
  return null;
end $$;
create trigger permits_sync_vendor after insert or update on public.vendor_permits for each row execute function public.permits_sync_vendor();
revoke execute on function public.permits_before_write() from public, anon, authenticated;
revoke execute on function public.permits_sync_vendor() from public, anon, authenticated;

-- ============ notifications ============
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "notifications_select_own" on public.notifications for select to authenticated using (recipient_id = (select auth.uid()));
create policy "notifications_update_own" on public.notifications for update to authenticated using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));
alter publication supabase_realtime add table public.notifications;

-- ============ favorites ============
create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (customer_id, vendor_id)
);
create index favorites_vendor_idx on public.favorites (vendor_id);
grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create policy "favorites_select_own" on public.favorites for select to authenticated using (customer_id = (select auth.uid()));
create policy "favorites_insert_own" on public.favorites for insert to authenticated with check (customer_id = (select auth.uid()));
create policy "favorites_delete_own" on public.favorites for delete to authenticated using (customer_id = (select auth.uid()));

-- ============ selling sessions ============
create table public.selling_sessions (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  location_label text check (location_label is null or char_length(location_label) <= 80),
  status text not null default 'active' check (status in ('active','paused','ended')),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz
);
create unique index selling_sessions_one_open on public.selling_sessions (vendor_id) where ended_at is null;
create index selling_sessions_live_idx on public.selling_sessions (expires_at) where ended_at is null;
grant select on public.selling_sessions to anon, authenticated;
grant all on public.selling_sessions to service_role;
alter table public.selling_sessions enable row level security;
create policy "sessions_public_read" on public.selling_sessions for select to anon
  using (status in ('active','paused') and expires_at > now() and vendor_id in (select id from public.vendors));
create policy "sessions_read" on public.selling_sessions for select to authenticated
  using ((status in ('active','paused') and expires_at > now() and vendor_id in (select id from public.vendors))
         or vendor_id in (select id from public.vendors where owner_id = (select auth.uid())));
create trigger sessions_ring after insert or update or delete on public.selling_sessions for each statement execute function public.ring_public();

create or replace function public.start_selling_session(_lat double precision, _lng double precision, _label text)
returns public.selling_sessions language plpgsql security definer set search_path = '' as $$
declare
  v public.vendors;
  p public.vendor_permits;
  s public.selling_sessions;
  mins integer;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v from public.vendors where owner_id = auth.uid();
  if not found then raise exception 'NO_VENDOR'; end if;
  if v.is_suspended then raise exception 'SUSPENDED'; end if;
  if _lat is null or _lng is null or _lat not between -90 and 90 or _lng not between -180 and 180 then
    raise exception 'INVALID_LOCATION';
  end if;
  select * into p from public.vendor_permits where vendor_id = v.id;
  if found and p.center_lat is not null and p.center_lng is not null and p.radius_m is not null then
    if public.distance_m(_lat, _lng, p.center_lat, p.center_lng) > p.radius_m then
      raise exception 'OUT_OF_AREA';
    end if;
  end if;
  mins := public.session_validity_minutes();
  update public.selling_sessions set status = 'ended', ended_at = now(), updated_at = now()
    where vendor_id = v.id and ended_at is null and expires_at <= now();
  update public.selling_sessions
    set latitude = _lat, longitude = _lng, location_label = left(_label, 80), status = 'active',
        updated_at = now(), expires_at = now() + make_interval(mins => mins)
    where vendor_id = v.id and ended_at is null
    returning * into s;
  if not found then
    insert into public.selling_sessions (vendor_id, latitude, longitude, location_label, status, expires_at)
    values (v.id, _lat, _lng, left(_label, 80), 'active', now() + make_interval(mins => mins))
    returning * into s;
    insert into public.notifications (recipient_id, type, message)
    select f.customer_id, 'favorite_active', v.business_name || ' şu anda satışta.'
    from public.favorites f where f.vendor_id = v.id;
  end if;
  return s;
end $$;

create or replace function public.set_session_status(_status text)
returns public.selling_sessions language plpgsql security definer set search_path = '' as $$
declare
  vid uuid;
  s public.selling_sessions;
  mins integer;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if _status not in ('active','paused','ended') then raise exception 'INVALID_STATUS'; end if;
  select id into vid from public.vendors where owner_id = auth.uid();
  if vid is null then raise exception 'NO_VENDOR'; end if;
  mins := public.session_validity_minutes();
  if _status = 'ended' then
    update public.selling_sessions set status = 'ended', ended_at = now(), updated_at = now()
      where vendor_id = vid and ended_at is null returning * into s;
  else
    update public.selling_sessions set status = _status, updated_at = now(), expires_at = now() + make_interval(mins => mins)
      where vendor_id = vid and ended_at is null returning * into s;
    if not found then raise exception 'NO_SESSION'; end if;
  end if;
  return s;
end $$;
revoke execute on function public.start_selling_session(double precision, double precision, text) from public, anon;
revoke execute on function public.set_session_status(text) from public, anon;
grant execute on function public.start_selling_session(double precision, double precision, text) to authenticated;
grant execute on function public.set_session_status(text) to authenticated;

-- ============ customer demand ============
create table public.customer_demands (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid default auth.uid() references public.profiles(id) on delete cascade,
  product_category text not null check (product_category in ('simit','kestane','misir','meyve_sebze','sokak_lezzetleri','kahve_icecek','cicek','diger')),
  product_name text not null check (char_length(product_name) between 2 and 40),
  quantity integer not null check (quantity between 1 and 50),
  approximate_area text not null check (char_length(approximate_area) between 2 and 40),
  preferred_time text not null check (preferred_time in ('simdi','sabah','ogle','ikindi','aksam')),
  status text not null default 'open' check (status in ('open','cancelled')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index customer_demands_customer_idx on public.customer_demands (customer_id, created_at desc);
create index customer_demands_recent_idx on public.customer_demands (created_at desc) where status = 'open';
grant select on public.customer_demands to authenticated;
grant insert (customer_id, product_category, product_name, quantity, approximate_area, preferred_time) on public.customer_demands to authenticated;
grant update (status) on public.customer_demands to authenticated;
grant all on public.customer_demands to service_role;
alter table public.customer_demands enable row level security;
create policy "demands_select_own" on public.customer_demands for select to authenticated using (customer_id = (select auth.uid()));
create policy "demands_insert_own" on public.customer_demands for insert to authenticated with check (customer_id = (select auth.uid()));
create policy "demands_update_own" on public.customer_demands for update to authenticated using (customer_id = (select auth.uid())) with check (customer_id = (select auth.uid()));

create or replace function public.demands_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.product_name := btrim(new.product_name);
  if new.customer_id is not null and
     (select count(*) from public.customer_demands where customer_id = new.customer_id and status = 'open' and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'TOO_MANY_DEMANDS';
  end if;
  return new;
end $$;
create trigger demands_before_insert before insert on public.customer_demands for each row execute function public.demands_before_insert();

create or replace function public.demands_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.customer_id is not null then
    insert into public.notifications (recipient_id, type, message)
    select v.owner_id, 'new_demand', 'Yeni talep: ' || new.approximate_area || ' çevresinde ' || new.quantity || ' adet ' || new.product_name || '.'
    from public.vendors v
    where v.category = new.product_category and v.owner_id is not null and v.owner_id <> new.customer_id and not v.is_suspended;
  end if;
  return null;
end $$;
create trigger demands_after_insert after insert on public.customer_demands for each row execute function public.demands_after_insert();
create trigger demands_ring after insert or update or delete on public.customer_demands for each statement execute function public.ring_public();
revoke execute on function public.demands_before_insert() from public, anon, authenticated;
revoke execute on function public.demands_after_insert() from public, anon, authenticated;

create or replace function public.get_demand_summary()
returns table (product_category text, product_name text, approximate_area text, preferred_time text, total_quantity bigint, request_count bigint, has_demo boolean, latest_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.product_category, min(d.product_name), d.approximate_area, d.preferred_time,
         sum(d.quantity)::bigint, count(distinct coalesce(d.customer_id, d.id))::bigint, bool_or(d.is_demo), max(d.created_at)
  from public.customer_demands d
  where d.status = 'open' and (d.created_at > now() - interval '24 hours' or d.is_demo)
  group by d.product_category, lower(d.product_name), d.approximate_area, d.preferred_time
  order by sum(d.quantity) desc
$$;
revoke execute on function public.get_demand_summary() from public, anon;
grant execute on function public.get_demand_summary() to authenticated;

create table public.demand_interests (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  product_category text not null,
  approximate_area text not null,
  created_at timestamptz not null default now()
);
create index demand_interests_vendor_idx on public.demand_interests (vendor_id, created_at desc);
grant select on public.demand_interests to authenticated;
grant all on public.demand_interests to service_role;
alter table public.demand_interests enable row level security;
create policy "interests_select_own" on public.demand_interests for select to authenticated using (vendor_id in (select id from public.vendors where owner_id = (select auth.uid())));

create or replace function public.express_demand_interest(_category text, _area text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v public.vendors;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v from public.vendors where owner_id = auth.uid();
  if not found then raise exception 'NO_VENDOR'; end if;
  if exists (select 1 from public.demand_interests where vendor_id = v.id and product_category = _category and approximate_area = _area and created_at > now() - interval '24 hours') then
    return false;
  end if;
  insert into public.demand_interests (vendor_id, product_category, approximate_area) values (v.id, _category, left(_area, 40));
  insert into public.notifications (recipient_id, type, message)
  select distinct d.customer_id, 'demand_interest',
         v.business_name || ', ' || _area || ' çevresindeki talebinle ilgilendiğini belirtti. Bu bir geliş sözü değildir.'
  from public.customer_demands d
  where d.product_category = _category and d.approximate_area = _area and d.status = 'open'
    and d.customer_id is not null and d.customer_id <> auth.uid() and d.created_at > now() - interval '24 hours';
  return true;
end $$;
revoke execute on function public.express_demand_interest(text, text) from public, anon;
grant execute on function public.express_demand_interest(text, text) to authenticated;

-- ============ reviews & reports ============
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid default auth.uid() references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 300),
  author_name text not null default 'Misafir',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (customer_id, vendor_id)
);
create index reviews_vendor_idx on public.reviews (vendor_id, created_at desc);
grant select (id, vendor_id, rating, comment, author_name, is_demo, created_at) on public.reviews to anon;
grant select, delete on public.reviews to authenticated;
grant insert (customer_id, vendor_id, rating, comment) on public.reviews to authenticated;
grant update (rating, comment) on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "reviews_public_read" on public.reviews for select to anon using (vendor_id in (select id from public.vendors));
create policy "reviews_read" on public.reviews for select to authenticated using (vendor_id in (select id from public.vendors));
create policy "reviews_insert_own" on public.reviews for insert to authenticated
  with check (customer_id = (select auth.uid()) and vendor_id not in (select id from public.vendors where owner_id = (select auth.uid())));
create policy "reviews_update_own" on public.reviews for update to authenticated using (customer_id = (select auth.uid())) with check (customer_id = (select auth.uid()));
create policy "reviews_delete_own" on public.reviews for delete to authenticated using (customer_id = (select auth.uid()));

create or replace function public.reviews_set_author()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.customer_id is not null then
    new.author_name := coalesce((select display_name from public.profiles where id = new.customer_id), 'Misafir');
  end if;
  return new;
end $$;
create trigger reviews_set_author before insert on public.reviews for each row execute function public.reviews_set_author();
create trigger reviews_ring after insert or update or delete on public.reviews for each statement execute function public.ring_public();
revoke execute on function public.reviews_set_author() from public, anon, authenticated;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  review_id uuid references public.reviews(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 300),
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now()
);
create index reports_vendor_idx on public.reports (vendor_id);
create index reports_review_idx on public.reports (review_id);
create index reports_reporter_idx on public.reports (reporter_id);
grant select on public.reports to authenticated;
grant insert (reporter_id, vendor_id, review_id, reason) on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "reports_select_own" on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy "reports_insert_own" on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));

-- ============ storage: own-folder uploads ============
create policy "tabla_media_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id in ('vendor-media','permit-docs') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "tabla_media_select_own" on storage.objects for select to authenticated
  using (bucket_id in ('vendor-media','permit-docs') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "tabla_media_update_own" on storage.objects for update to authenticated
  using (bucket_id in ('vendor-media','permit-docs') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('vendor-media','permit-docs') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "tabla_media_delete_own" on storage.objects for delete to authenticated
  using (bucket_id in ('vendor-media','permit-docs') and (storage.foldername(name))[1] = (select auth.uid())::text);
