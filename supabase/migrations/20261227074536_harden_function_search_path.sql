-- Security hardening: pin the trigger function's search_path so it can't be
-- hijacked by a role-mutable path (Supabase advisor 0011).
alter function public.set_updated_at() set search_path = '';
