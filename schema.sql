-- =====================================================================
--  Boots-App (Nevermind) – Datenbank-Schema für Supabase
--  Komplett in den SQL-Editor von Supabase kopieren und "Run" drücken.
--  Kann gefahrlos mehrfach ausgeführt werden (auch für Updates).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  Tabellen
-- ---------------------------------------------------------------------
create table if not exists public.boats (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  purchase_date     date not null default current_date,  -- Kauf- oder Startdatum
  purchase_price    numeric(12,2) not null default 0,     -- Kaufpreis oder Schätzwert (nicht in den Durchschnitten)
  length_m          numeric(6,2),
  width_m           numeric(6,2),
  draft_m           numeric(6,2),
  weight_kg         numeric(8,0),
  sale_date         date,
  sale_price        numeric(12,2),
  party_a           text not null default 'Partei A',
  party_b           text not null default 'Partei B',
  invite_code       text unique,
  invite_expires_at timestamptz,
  created_by        uuid not null default auth.uid(),
  created_at        timestamptz not null default now()
);

create table if not exists public.boat_members (
  boat_id      uuid not null references public.boats(id) on delete cascade,
  user_id      uuid not null,
  email        text,
  display_name text not null default '',
  party        text not null default 'A' check (party in ('A','B')),
  joined_at    timestamptz not null default now(),
  primary key (boat_id, user_id)
);

create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  boat_id    uuid not null references public.boats(id) on delete cascade,
  name       text not null,
  icon       text not null default 'tag',
  sort       integer not null default 100,
  archived   boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  boat_id      uuid not null references public.boats(id) on delete cascade,
  category_id  uuid not null references public.categories(id) on delete restrict,
  date         date not null default current_date,
  amount       numeric(12,2) not null check (amount > 0),
  comment      text,
  receipt_path text,                      -- Foto (.jpg) oder PDF (.pdf)
  created_by   uuid not null default auth.uid(),
  created_at   timestamptz not null default now()
);

-- Regelmäßige Kosten mit festem Preis (Versicherung, Liegeplatz, Winterlager)
create table if not exists public.contracts (
  id              uuid primary key default gen_random_uuid(),
  boat_id         uuid not null references public.boats(id) on delete cascade,
  category_id     uuid not null references public.categories(id) on delete restrict,
  name            text not null,
  amount          numeric(12,2) not null check (amount > 0),
  interval_months integer not null default 12 check (interval_months in (1,3,6,12,24)),
  start_date      date not null,          -- erste Zahlung
  end_date        date,                   -- letzte Zahlung (leer = läuft)
  created_by      uuid not null default auth.uid(),
  created_at      timestamptz not null default now()
);

-- Buchungskalender: ein Eintrag = Zeitraum eines Nutzers
create table if not exists public.bookings (
  id         uuid primary key default gen_random_uuid(),
  boat_id    uuid not null references public.boats(id) on delete cascade,
  user_id    uuid not null default auth.uid(),
  status     text not null check (status in ('fest','vielleicht','kann_nicht')),
  date_from  date not null,
  date_to    date not null,
  together   boolean not null default false,  -- gemeinsam mit der anderen Partei
  note       text,
  created_at timestamptz not null default now(),
  check (date_to >= date_from)
);

-- Kommentare zur Absprache an einem Tag
create table if not exists public.day_comments (
  id         uuid primary key default gen_random_uuid(),
  boat_id    uuid not null references public.boats(id) on delete cascade,
  date       date not null,
  user_id    uuid not null default auth.uid(),
  text       text not null,
  created_at timestamptz not null default now()
);

-- Gemeinsame Termine (sperren keine Tage)
create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  boat_id    uuid not null references public.boats(id) on delete cascade,
  type       text not null default 'sonst' check (type in ('kranen','transport','werft','arbeit','sonst')),
  title      text not null,
  date       date not null,
  time       text,
  note       text,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.event_responses (
  event_id   uuid not null references public.events(id) on delete cascade,
  boat_id    uuid not null references public.boats(id) on delete cascade,
  user_id    uuid not null default auth.uid(),
  answer     text not null check (answer in ('ja','vielleicht','nein')),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- Fristen (Gasprüfung, Feuerlöscher, Kündigungsfristen …)
create table if not exists public.deadlines (
  id            uuid primary key default gen_random_uuid(),
  boat_id       uuid not null references public.boats(id) on delete cascade,
  title         text not null,
  icon          text not null default 'bell',
  due_date      date not null,
  repeat_months integer,
  category_id   uuid references public.categories(id) on delete set null,
  note          text,
  done_at       date,
  created_by    uuid not null default auth.uid(),
  created_at    timestamptz not null default now()
);

-- Mängelliste
create table if not exists public.defects (
  id         uuid primary key default gen_random_uuid(),
  boat_id    uuid not null references public.boats(id) on delete cascade,
  title      text not null,
  note       text,
  done_at    date,
  done_by    uuid,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.defect_photos (
  id         uuid primary key default gen_random_uuid(),
  defect_id  uuid not null references public.defects(id) on delete cascade,
  boat_id    uuid not null references public.boats(id) on delete cascade,
  path       text not null,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists boat_members_user_idx on public.boat_members(user_id);
create index if not exists categories_boat_idx   on public.categories(boat_id);
create index if not exists expenses_boat_idx     on public.expenses(boat_id, date);
create index if not exists contracts_boat_idx    on public.contracts(boat_id);
create index if not exists bookings_boat_idx     on public.bookings(boat_id, date_from, date_to);
create index if not exists day_comments_idx      on public.day_comments(boat_id, date);
create index if not exists events_boat_idx       on public.events(boat_id, date);
create index if not exists responses_boat_idx    on public.event_responses(boat_id);
create index if not exists deadlines_boat_idx    on public.deadlines(boat_id);
create index if not exists defects_boat_idx      on public.defects(boat_id);
create index if not exists defect_photos_idx     on public.defect_photos(defect_id);

-- ---------------------------------------------------------------------
--  Hilfsfunktion: Ist der angemeldete Nutzer Mitglied dieses Boots?
-- ---------------------------------------------------------------------
create or replace function public.is_member(p_boat uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.boat_members where boat_id = p_boat and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
--  Boot anlegen (mit Mitgliedschaft und Standardkategorien)
-- ---------------------------------------------------------------------
create or replace function public.create_boat(
  p_name text, p_purchase_date date, p_purchase_price numeric,
  p_party_a text, p_party_b text, p_my_name text, p_my_party text
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if coalesce(p_my_party, 'A') not in ('A','B') then raise exception 'Partei ungültig'; end if;
  insert into boats (name, purchase_date, purchase_price, party_a, party_b, created_by)
  values (p_name, coalesce(p_purchase_date, current_date), coalesce(p_purchase_price, 0),
          coalesce(nullif(trim(p_party_a), ''), 'Partei A'), coalesce(nullif(trim(p_party_b), ''), 'Partei B'), auth.uid())
  returning id into v_id;

  insert into boat_members (boat_id, user_id, email, display_name, party)
  values (v_id, auth.uid(), auth.jwt() ->> 'email', coalesce(trim(p_my_name), ''), coalesce(p_my_party, 'A'));

  insert into categories (boat_id, name, icon, sort) values
    (v_id, 'Versicherung',      'shield',          10),
    (v_id, 'Liegeplatz Sommer', 'anchor',          20),
    (v_id, 'Winterlager',       'snowflake',       30),
    (v_id, 'Kranen',            'move-vertical',   40),
    (v_id, 'Transport',         'truck',           50),
    (v_id, 'Wartung',           'wrench',          60),
    (v_id, 'Reparatur',         'hammer',          70),
    (v_id, 'Bootsausrüstung',   'package',         80),
    (v_id, 'Prüfungen',         'clipboard-check', 90),
    (v_id, 'Treibstoff',        'fuel',           100),
    (v_id, 'Sonstiges',         'tag',            110);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
--  Einladung: Code 24 Stunden gültig, nur einmal verwendbar
-- ---------------------------------------------------------------------
create or replace function public.peek_invite(p_code text)
returns table (name text, party_a text, party_b text)
language sql stable security definer set search_path = public
as $$
  select b.name, b.party_a, b.party_b from boats b
   where auth.uid() is not null and b.invite_code = upper(trim(p_code)) and b.invite_expires_at > now();
$$;

create or replace function public.join_boat(p_code text, p_name text, p_party text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if p_party not in ('A','B') then raise exception 'Partei ungültig'; end if;
  select id into v_id from boats
   where invite_code = upper(trim(p_code)) and invite_expires_at > now()
   for update;
  if v_id is null then raise exception 'Code ungültig oder abgelaufen'; end if;
  if not exists (select 1 from boat_members where boat_id = v_id and user_id = auth.uid()) then
    insert into boat_members (boat_id, user_id, email, display_name, party)
    values (v_id, auth.uid(), auth.jwt() ->> 'email', coalesce(trim(p_name), ''), p_party);
    update boats set invite_code = null, invite_expires_at = null where id = v_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.new_invite_code(p_boat uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare v_code text;
begin
  if not is_member(p_boat) then raise exception 'Kein Zugriff'; end if;
  v_code := upper(substr(md5(gen_random_uuid()::text), 1, 8));
  update boats set invite_code = v_code, invite_expires_at = now() + interval '24 hours' where id = p_boat;
  return v_code;
end;
$$;

create or replace function public.cancel_invite(p_boat uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not is_member(p_boat) then raise exception 'Kein Zugriff'; end if;
  update boats set invite_code = null, invite_expires_at = null where id = p_boat;
end;
$$;

-- ---------------------------------------------------------------------
--  Tage eintragen: ersetzt eigene Einträge im Zeitraum (Rest bleibt erhalten)
--  p_status: fest | vielleicht | kann_nicht | offen (= löschen)
-- ---------------------------------------------------------------------
create or replace function public.set_days(
  p_boat uuid, p_from date, p_to date, p_status text, p_together boolean, p_note text
) returns void
language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  if not is_member(p_boat) then raise exception 'Kein Zugriff'; end if;
  if p_to < p_from then raise exception 'Das Ende liegt vor dem Anfang'; end if;
  if p_to - p_from > 370 then raise exception 'Zeitraum zu lang (höchstens ein Jahr)'; end if;
  if p_status not in ('fest','vielleicht','kann_nicht','offen') then raise exception 'Status ungültig'; end if;
  for r in select * from bookings
            where boat_id = p_boat and user_id = auth.uid() and date_from <= p_to and date_to >= p_from
            for update loop
    delete from bookings where id = r.id;
    if r.date_from < p_from then
      insert into bookings (boat_id, user_id, status, date_from, date_to, together, note, created_at)
      values (p_boat, auth.uid(), r.status, r.date_from, p_from - 1, r.together, r.note, r.created_at);
    end if;
    if r.date_to > p_to then
      insert into bookings (boat_id, user_id, status, date_from, date_to, together, note, created_at)
      values (p_boat, auth.uid(), r.status, p_to + 1, r.date_to, r.together, r.note, r.created_at);
    end if;
  end loop;
  if p_status <> 'offen' then
    insert into bookings (boat_id, user_id, status, date_from, date_to, together, note)
    values (p_boat, auth.uid(), p_status, p_from, p_to, coalesce(p_together, false), nullif(trim(p_note), ''));
  end if;
end;
$$;

-- Für die Automatik gegen das Pausieren (GitHub Action). Gibt nur "ok" zurück.
create or replace function public.keepalive()
returns text
language sql stable
as $$ select 'ok'::text $$;

revoke all on function public.create_boat(text,date,numeric,text,text,text,text) from public, anon;
revoke all on function public.peek_invite(text)                  from public, anon;
revoke all on function public.join_boat(text,text,text)          from public, anon;
revoke all on function public.new_invite_code(uuid)              from public, anon;
revoke all on function public.cancel_invite(uuid)                from public, anon;
revoke all on function public.set_days(uuid,date,date,text,boolean,text) from public, anon;
grant execute on function public.create_boat(text,date,numeric,text,text,text,text) to authenticated;
grant execute on function public.peek_invite(text)               to authenticated;
grant execute on function public.join_boat(text,text,text)       to authenticated;
grant execute on function public.new_invite_code(uuid)           to authenticated;
grant execute on function public.cancel_invite(uuid)             to authenticated;
grant execute on function public.set_days(uuid,date,date,text,boolean,text) to authenticated;
grant execute on function public.is_member(uuid)                 to authenticated;
grant execute on function public.keepalive()                     to anon, authenticated;

-- ---------------------------------------------------------------------
--  Zugriffsregeln (Row Level Security): Nur Mitglieder sehen ihr Boot
-- ---------------------------------------------------------------------
alter table public.boats           enable row level security;
alter table public.boat_members    enable row level security;
alter table public.categories      enable row level security;
alter table public.expenses        enable row level security;
alter table public.contracts       enable row level security;
alter table public.bookings        enable row level security;
alter table public.day_comments    enable row level security;
alter table public.events          enable row level security;
alter table public.event_responses enable row level security;
alter table public.deadlines       enable row level security;
alter table public.defects         enable row level security;
alter table public.defect_photos   enable row level security;

drop policy if exists boats_select on public.boats;
drop policy if exists boats_update on public.boats;
drop policy if exists boats_delete on public.boats;
create policy boats_select on public.boats for select to authenticated using (public.is_member(id));
create policy boats_update on public.boats for update to authenticated using (public.is_member(id)) with check (public.is_member(id));
create policy boats_delete on public.boats for delete to authenticated using (created_by = auth.uid());

drop policy if exists members_select on public.boat_members;
drop policy if exists members_update on public.boat_members;
drop policy if exists members_delete on public.boat_members;
create policy members_select on public.boat_members for select to authenticated using (public.is_member(boat_id));
create policy members_update on public.boat_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy members_delete on public.boat_members for delete to authenticated using (user_id = auth.uid());

-- Gemeinsame Daten: alle Mitglieder dürfen lesen und schreiben
do $$
declare t text;
begin
  foreach t in array array['categories','expenses','contracts','events','deadlines','defects','defect_photos'] loop
    execute format('drop policy if exists %I on public.%I', t || '_all', t);
    execute format('create policy %I on public.%I for all to authenticated
                      using (public.is_member(boat_id)) with check (public.is_member(boat_id))', t || '_all', t);
  end loop;
end $$;

-- Persönliche Daten: alle lesen, nur der Nutzer selbst ändert
drop policy if exists bookings_select on public.bookings;
create policy bookings_select on public.bookings for select to authenticated using (public.is_member(boat_id));

drop policy if exists comments_select on public.day_comments;
drop policy if exists comments_insert on public.day_comments;
drop policy if exists comments_delete on public.day_comments;
create policy comments_select on public.day_comments for select to authenticated using (public.is_member(boat_id));
create policy comments_insert on public.day_comments for insert to authenticated with check (public.is_member(boat_id) and user_id = auth.uid());
create policy comments_delete on public.day_comments for delete to authenticated using (user_id = auth.uid());

drop policy if exists responses_select on public.event_responses;
drop policy if exists responses_write on public.event_responses;
create policy responses_select on public.event_responses for select to authenticated using (public.is_member(boat_id));
create policy responses_write on public.event_responses for all to authenticated
  using (user_id = auth.uid() and public.is_member(boat_id)) with check (user_id = auth.uid() and public.is_member(boat_id));

grant select, insert, update, delete on
  public.categories, public.expenses, public.contracts, public.events, public.deadlines,
  public.defects, public.defect_photos, public.event_responses
to authenticated;
grant select, delete on public.boats, public.boat_members to authenticated;
grant select on public.bookings to authenticated;          -- ändern nur über set_days()
grant select, insert, delete on public.day_comments to authenticated;

-- Einladungscodes nur über die Funktionen änderbar
revoke update on public.boats from authenticated;
grant update (name, purchase_date, purchase_price, length_m, width_m, draft_m, weight_kg, sale_date, sale_price, party_a, party_b)
  on public.boats to authenticated;
revoke update on public.boat_members from authenticated;
grant update (display_name, party) on public.boat_members to authenticated;

-- ---------------------------------------------------------------------
--  Datei-Speicher (privat) für Belege und Mängel-Fotos
--  Pfad: <boat_id>/<datei>.jpg oder .pdf, höchstens 15 MB
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('files', 'files', false)
on conflict (id) do nothing;
update storage.buckets
   set file_size_limit = 15728640, allowed_mime_types = array['image/jpeg','application/pdf']
 where id = 'files';

create or replace function public.boat_from_path(p_name text)
returns uuid
language plpgsql immutable
as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception when others then
  return null;
end;
$$;

drop policy if exists files_select on storage.objects;
drop policy if exists files_insert on storage.objects;
drop policy if exists files_update on storage.objects;
drop policy if exists files_delete on storage.objects;
create policy files_select on storage.objects for select to authenticated
  using (bucket_id = 'files' and public.is_member(public.boat_from_path(name)));
create policy files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and public.is_member(public.boat_from_path(name)));
create policy files_update on storage.objects for update to authenticated
  using (bucket_id = 'files' and public.is_member(public.boat_from_path(name)));
create policy files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and public.is_member(public.boat_from_path(name)));

-- Fertig.
