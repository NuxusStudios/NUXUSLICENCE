-- Everything the platform records for a resident: tickets, payments, inbox,
-- requests, visits, consents, signatures, access log, saved cards, preferences.
--
-- Each table keeps the columns used for ownership and ordering, plus the full
-- record as JSON (`data`). Only the API writes (as the database owner, which
-- bypasses RLS). Residents may read their own rows and nothing else.

-- Fictional people used for demos. Until a real identity-verification vendor is
-- connected, an account can only be linked to one of these. Each tester gets a
-- private copy, so several can share the same made-up licence number.
alter table public.people add column is_demo boolean not null default false;
update public.people set is_demo = true where licence_number = 'T7654-32109-80514';

-- "Lost my phone": QR codes issued before this moment are rejected.
alter table public.accounts add column wallet_revoked_at timestamptz;

create unique index people_licence_number_key
  on public.people (upper(regexp_replace(licence_number, '[^A-Za-z0-9]', '', 'g')))
  where not is_demo;
-- One account per person.
create unique index accounts_person_key on public.accounts (person_id) where person_id is not null;
drop index public.accounts_person_idx;

create table public.fines (
  id         text primary key,
  person_id  uuid not null references public.people(id) on delete cascade,
  status     text not null,
  issued_at  timestamptz not null,
  data       jsonb not null,
  seq        bigint generated always as identity, -- insertion order, for same-moment records
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index fines_person_idx on public.fines (person_id, issued_at desc);

-- Kept when an account is deleted: financial records outlive the account.
create table public.payments (
  id          text primary key,
  account_id  uuid references public.accounts(id) on delete set null,
  occurred_at timestamptz not null,
  data        jsonb not null,
  seq         bigint generated always as identity,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index payments_account_idx on public.payments (account_id, occurred_at desc);

do $$
declare t text;
begin
  foreach t in array array['inbox_messages', 'service_requests', 'signatures', 'access_log', 'appointments', 'consents', 'saved_cards']
  loop
    execute format('create table public.%I (
      id          text primary key,
      account_id  uuid not null references public.accounts(id) on delete cascade,
      occurred_at timestamptz not null,
      data        jsonb not null,
      seq         bigint generated always as identity,
      created_at  timestamptz not null default now(),
      updated_at  timestamptz not null default now()
    )', t);
    execute format('create index %I on public.%I (account_id, occurred_at desc)', t || '_account_idx', t);
  end loop;
end $$;

create table public.preferences (
  account_id uuid primary key references public.accounts(id) on delete cascade,
  data       jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.feedback (
  id          text primary key,
  account_id  uuid references public.accounts(id) on delete set null,
  occurred_at timestamptz not null,
  data        jsonb not null,
  seq         bigint generated always as identity,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index feedback_account_idx on public.feedback (account_id);

-- Personalized plates already ordered.
create table public.reserved_plates (
  plate      text primary key,
  created_at timestamptz not null default now()
);

-- Upstream events already turned into tickets, so a resend never duplicates one.
create table public.processed_events (
  source      text not null check (source in ('camera', 'parking', 'poa')),
  external_id text not null,
  fine_id     text not null,
  created_at  timestamptz not null default now(),
  primary key (source, external_id)
);

-- Notices that matched no registered owner. Purged on a timer by the API.
create table public.unmatched_events (
  source      text not null check (source in ('camera', 'parking')),
  external_id text not null,
  received_at timestamptz not null,
  data        jsonb not null,
  primary key (source, external_id)
);

do $$
declare t text;
begin
  foreach t in array array['fines', 'payments', 'inbox_messages', 'service_requests', 'signatures', 'access_log', 'appointments', 'consents', 'saved_cards', 'preferences', 'feedback']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
  end loop;

  -- Row Level Security everywhere, and no browser-side writes at all.
  foreach t in array array['fines', 'payments', 'inbox_messages', 'service_requests', 'signatures', 'access_log', 'appointments', 'consents', 'saved_cards', 'preferences', 'feedback', 'reserved_plates', 'processed_events', 'unmatched_events']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;

  foreach t in array array['payments', 'inbox_messages', 'service_requests', 'signatures', 'access_log', 'appointments', 'consents', 'saved_cards', 'preferences']
  loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (account_id = (select auth.uid()))', t || '_select_own', t);
  end loop;
end $$;

grant select on public.fines to authenticated;
create policy fines_select_own on public.fines
  for select to authenticated using (person_id = (select public.current_person_id()));

-- The core tables were readable in full by their owner, including the PIN hash.
-- A short PIN can be guessed offline from its hash, so never hand it out.
revoke all on public.accounts, public.people, public.vehicles, public.credentials from anon, authenticated;
grant select on public.people, public.vehicles, public.credentials to authenticated;
grant select (id, person_id, email, phone, language, identity_assurance, created_at, updated_at) on public.accounts to authenticated;
