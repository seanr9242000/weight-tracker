-- Weight from the scale (feedback batch 2, step 3). An iPhone Shortcut
-- posts the newest weight to the scale-weight Edge Function with a
-- secret token. Only the token's hash is stored. The weight waits in
-- weight_inbox until the app opens, imports it and deletes the row.

create table public.scale_links (
  token_hash text primary key,
  user_id uuid not null unique references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table public.weight_inbox (
  user_id uuid not null references auth.users on delete cascade,
  measured_at timestamptz not null,
  -- The phone's own date when measured, so the server and a later time
  -- zone never have to guess it.
  day date not null,
  weight_lb numeric(5, 1) not null check (weight_lb between 50 and 700),
  body_fat_pct numeric(4, 1),
  lean_mass_lb numeric(5, 1),
  received_at timestamptz not null default now(),
  primary key (user_id, measured_at)
);

alter table public.scale_links enable row level security;
alter table public.weight_inbox enable row level security;

-- scale_links has no policies: the two functions below are the only way
-- in. The app may read and delete its own inbox rows, never write them.
revoke all on public.scale_links from anon, authenticated;
revoke all on public.weight_inbox from anon, authenticated;
grant select, delete on public.weight_inbox to authenticated;

create policy "read own weights" on public.weight_inbox
  for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own weights" on public.weight_inbox
  for delete to authenticated using (user_id = (select auth.uid()));

-- Ties a token to the caller. After a reinstall the restored token comes
-- from a new anonymous user, so the link moves to them, along with any
-- weights still waiting (as save_push_subscription does for pings). A
-- new token replaces the caller's old one.
create function public.link_scale(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_hash text;
  v_old uuid;
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' then
    raise exception 'bad scale token';
  end if;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');

  select l.user_id into v_old from public.scale_links l where l.token_hash = v_hash for update;
  if v_old = v_user then
    return;
  end if;
  delete from public.scale_links l where l.user_id = v_user;
  insert into public.scale_links (token_hash, user_id) values (v_hash, v_user)
  on conflict (token_hash) do update set user_id = excluded.user_id;

  if v_old is not null then
    insert into public.weight_inbox (user_id, measured_at, day, weight_lb, body_fat_pct, lean_mass_lb)
    select v_user, w.measured_at, w.day, w.weight_lb, w.body_fat_pct, w.lean_mass_lb
    from public.weight_inbox w where w.user_id = v_old
    on conflict (user_id, measured_at) do nothing;
    delete from public.weight_inbox w where w.user_id = v_old;
  end if;
end;
$$;

revoke execute on function public.link_scale(text) from public, anon;
grant execute on function public.link_scale(text) to authenticated;

-- Called only by scale-weight (service role). False when no app is
-- linked to the hash. Sending the same weight twice is one row. The
-- day's weigh-in ping stops, so it doesn't nag before the app opens.
create function public.receive_scale_weight(
  p_hash text, p_measured_at timestamptz, p_day date, p_weight numeric, p_body_fat numeric, p_lean numeric
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  select l.user_id into v_user from public.scale_links l where l.token_hash = p_hash for share;
  if v_user is null then
    return false;
  end if;
  insert into public.weight_inbox as w (user_id, measured_at, day, weight_lb, body_fat_pct, lean_mass_lb)
  values (v_user, p_measured_at, p_day, p_weight, p_body_fat, p_lean)
  on conflict (user_id, measured_at) do update set
    body_fat_pct = coalesce(excluded.body_fat_pct, w.body_fat_pct),
    lean_mass_lb = coalesce(excluded.lean_mass_lb, w.lean_mass_lb);
  update public.ping_queue q set status = 'done'
  where q.user_id = v_user and q.day = p_day and q.item_id = 'weigh' and q.status = 'pending';
  return true;
end;
$$;

revoke execute on function public.receive_scale_weight(text, timestamptz, date, numeric, numeric, numeric) from public, anon, authenticated;
grant execute on function public.receive_scale_weight(text, timestamptz, date, numeric, numeric, numeric) to service_role;
