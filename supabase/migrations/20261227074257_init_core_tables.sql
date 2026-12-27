-- Polis Pass — initial core schema.
--
-- Scope: the citizen-facing account layer plus the authoritative records the
-- pilot stores locally (person, credentials, vehicles). In a commissioned
-- deployment the "registry" rows come from the system of record (MTO /
-- ServiceOntario / health registry); here they live in Postgres so the app
-- works end to end.
--
-- Auth: Supabase Auth owns login (email/phone OTP, MFA). An `accounts` row is
-- keyed by the Supabase auth user id — the app stores NO password hashes.
--
-- Writes happen server-side through the Fastify API using the service role,
-- which bypasses RLS. The RLS policies below are least-privilege read access
-- for an authenticated resident to their OWN rows (defense in depth: nothing is
-- world-readable even if a table is ever exposed through the Data API).

create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- Keep updated_at fresh on any row change.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- people — authoritative person record (RegistryPerson)
-- ---------------------------------------------------------------------------
create table public.people (
  id             uuid primary key default gen_random_uuid(),
  licence_number text not null,
  given_names    text not null,
  surname        text not null,
  date_of_birth  date not null,
  sex            text not null check (sex in ('M', 'F', 'X')),
  height_cm      integer,
  address        jsonb not null, -- { line1, line2?, city, province, postalCode }
  photo_url      text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger people_updated_at before update on public.people
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- vehicles — owned by a person
-- ---------------------------------------------------------------------------
create table public.vehicles (
  id                       uuid primary key default gen_random_uuid(),
  owner_person_id          uuid not null references public.people(id) on delete cascade,
  plate                    text not null,
  jurisdiction             text not null,
  vin                      text not null,
  make                     text not null,
  model                    text not null,
  year                     integer not null,
  colour                   text not null,
  body_type                text,
  plate_validation_expires date,
  insurance                jsonb, -- { provider, policyNumber, expiresOn }
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create index vehicles_owner_idx on public.vehicles(owner_person_id);
create trigger vehicles_updated_at before update on public.vehicles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- credentials — documents held by a person (licence, health card, permit…)
-- ---------------------------------------------------------------------------
create table public.credentials (
  id              uuid primary key default gen_random_uuid(),
  person_id       uuid not null references public.people(id) on delete cascade,
  type            text not null check (type in ('driver_licence', 'photo_card', 'health_card', 'vehicle_permit')),
  document_number text not null,
  discriminator   text,
  control_number  text,
  issued_on       date,
  expires_on      date,
  status          text not null default 'valid' check (status in ('valid', 'suspended', 'expired', 'revoked')),
  licence_class   text,
  conditions      text[],
  vehicle_id      uuid references public.vehicles(id) on delete set null,
  licence_status  jsonb, -- live MTO driver-record status, refreshed server-side
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index credentials_person_idx on public.credentials(person_id);
create trigger credentials_updated_at before update on public.credentials
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- accounts — the resident's app account, keyed by the Supabase auth user
-- ---------------------------------------------------------------------------
create table public.accounts (
  id                 uuid primary key references auth.users(id) on delete cascade,
  person_id          uuid references public.people(id) on delete set null,
  email              text not null,
  phone              text,
  language           text not null default 'en' check (language in ('en', 'fr')),
  identity_assurance text not null default 'IAL1' check (identity_assurance in ('IAL1', 'IAL2')),
  push_tokens        text[] not null default '{}',
  pin_hash           text,          -- digital-ID PIN (scrypt); confirms signing & sharing
  saved_signature    text,          -- handwritten signature as an SVG path
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index accounts_person_idx on public.accounts(person_id);
create trigger accounts_updated_at before update on public.accounts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Helper: the person_id bound to the current authenticated user.
-- security definer so it reads accounts without tripping RLS (no recursion).
-- ---------------------------------------------------------------------------
create or replace function public.current_person_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select person_id from public.accounts where id = auth.uid()
$$;
revoke all on function public.current_person_id() from public;
grant execute on function public.current_person_id() to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security — a resident reads only their own data. No write policies
-- for `authenticated`: all writes go through the Fastify API (service role),
-- which bypasses RLS.
-- ---------------------------------------------------------------------------
alter table public.accounts    enable row level security;
alter table public.people      enable row level security;
alter table public.vehicles    enable row level security;
alter table public.credentials enable row level security;

create policy accounts_select_own on public.accounts
  for select to authenticated using (id = auth.uid());

create policy people_select_own on public.people
  for select to authenticated using (id = public.current_person_id());

create policy vehicles_select_own on public.vehicles
  for select to authenticated using (owner_person_id = public.current_person_id());

create policy credentials_select_own on public.credentials
  for select to authenticated using (person_id = public.current_person_id());
