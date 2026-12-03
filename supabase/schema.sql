-- Peach Mango Pie Management System
-- Run this entire script in Supabase Dashboard > SQL Editor.
-- IMPORTANT: create your first Auth user in Authentication > Users after running this script.
-- Do not expose a service_role key in the website.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'staff' check (role in ('admin','staff')),
  created_at timestamptz not null default now()
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  grade_level text not null check (grade_level in ('Grade 7','Grade 8','Grade 9','Grade 10','Grade 11','Grade 12')),
  section text,
  contact_number text,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id)
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2) not null check (price >= 0),
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  total_amount numeric(10,2) not null check (total_amount >= 0),
  amount_paid numeric(10,2) not null default 0 check (amount_paid >= 0),
  payment_status text not null default 'Unpaid' check (payment_status in ('Paid','Partial','Unpaid')),
  order_date date not null default current_date,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id),
  constraint payment_not_over_total check (amount_paid <= total_amount)
);

create index if not exists customers_grade_idx on public.customers(grade_level);
create index if not exists orders_customer_idx on public.orders(customer_id);
create index if not exists orders_date_idx on public.orders(order_date);

-- New authenticated users receive a staff profile by default.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), 'staff');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_staff_or_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('admin','staff')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- Profiles: users can see their own profile; admins can see/manage all profiles.
drop policy if exists "read own profile or admin" on public.profiles;
create policy "read own profile or admin" on public.profiles
for select to authenticated using (id = (select auth.uid()) or public.is_admin());

drop policy if exists "admin updates profiles" on public.profiles;
create policy "admin updates profiles" on public.profiles
for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Customers: all signed-in staff can manage records.
drop policy if exists "staff manage customers" on public.customers;
create policy "staff manage customers" on public.customers
for all to authenticated using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

-- Products: all signed-in staff can manage products.
drop policy if exists "staff manage products" on public.products;
create policy "staff manage products" on public.products
for all to authenticated using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

-- Orders: all signed-in staff can manage orders.
drop policy if exists "staff manage orders" on public.orders;
create policy "staff manage orders" on public.orders
for all to authenticated using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.customers, public.products, public.orders to authenticated;
grant select, update on public.profiles to authenticated;

-- After creating your first user, promote that account to admin in SQL Editor:
-- update public.profiles
-- set role = 'admin', display_name = 'System Administrator'
-- where id = (select id from auth.users where email = 'YOUR-ADMIN-EMAIL');
--
-- To add staff: Authentication > Users > Add user (or invite user by email).
-- The trigger automatically creates their profile with role='staff'.
