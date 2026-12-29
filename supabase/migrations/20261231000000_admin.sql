-- Espace d'administration : qui est administrateur, et le suivi des expéditions.
-- Les deux tables sont réservées au serveur : aucun client ne les lit ni ne les écrit.
-- Ajouter un administrateur (SQL Editor) :
--   insert into public.admin_users (user_id) select id from auth.users where email = 'vous@exemple.fr';

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.order_shipments (
  order_id uuid primary key references public.orders (id) on delete cascade,
  status text not null check (status in ('shipped', 'delivered')),
  carrier_name text,
  tracking_number text,
  tracking_url text,
  updated_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.order_shipments enable row level security;
revoke all on table public.admin_users, public.order_shipments from public, anon, authenticated;
grant all on table public.admin_users to service_role;
grant all on table public.order_shipments to service_role;
