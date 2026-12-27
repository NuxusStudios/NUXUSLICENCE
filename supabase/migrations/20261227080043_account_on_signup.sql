-- When a resident signs in for the first time (Supabase Auth creates the user),
-- create their app `accounts` row automatically. person_id stays null until
-- identity proofing links the account to an authoritative person record.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.accounts (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
