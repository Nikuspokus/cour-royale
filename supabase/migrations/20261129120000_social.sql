-- =====================================================================
-- Cour Royale — 0002 : vie sociale
-- Commentaires, Salle de Bal + clubs du Boudoir (chat temps réel),
-- Plis Scellés (correspondance privée 1:1).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Niveau de rang d'un noble (pour l'accès aux clubs)
-- ---------------------------------------------------------------------
create or replace function public.noble_level(p_noble uuid)
returns int language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select max(r.level) from public.noble_ranks r
       join public.nobles n on n.id = p_noble
      where r.requirement <= n.influence),
    1
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Clubs du Boudoir
-- ---------------------------------------------------------------------
create table if not exists public.clubs (
  id          text primary key,
  name        text not null,
  description text,
  icon        text,
  min_level   int  not null default 1
);

insert into public.clubs (id, name, description, icon, min_level) values
  ('cabinet-noir', 'Le Cabinet Noir', 'Ici se décident les destinées des grands domaines.', 'gavel', 4),
  ('lotus-bleu', 'L''Ordre du Lotus Bleu', 'Société secrète dédiée aux plaisirs de la table et des arts.', 'local_library', 2)
on conflict (id) do update set name = excluded.name, description = excluded.description,
  icon = excluded.icon, min_level = excluded.min_level;

alter table public.clubs enable row level security;
revoke insert, update, delete on public.clubs from anon, authenticated;
create policy "clubs lisibles par les connectés" on public.clubs for select to authenticated using (true);

-- Salon accessible ? 'salle-de-bal' pour tous, 'club:<id>' selon le rang
create or replace function public.can_access_room(p_room text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_room = 'salle-de-bal'
      or exists (
        select 1 from public.clubs c
         where 'club:' || c.id = p_room
           and c.min_level <= public.noble_level(auth.uid())
      );
$$;

-- ---------------------------------------------------------------------
-- 3. Messages de salon (Salle de Bal + clubs)
-- ---------------------------------------------------------------------
create table if not exists public.chat_messages (
  id            uuid primary key default gen_random_uuid(),
  room          text not null check (room = 'salle-de-bal' or room like 'club:%'),
  author_id     uuid not null default auth.uid() references public.nobles (id) on delete cascade,
  author_name   text not null default '',
  author_avatar text not null default '',
  author_rank   text not null default '',
  content       text not null check (char_length(btrim(content)) between 1 and 500),
  created_at    timestamptz not null default now()
);
create index if not exists chat_messages_room_idx on public.chat_messages (room, created_at desc);

alter table public.chat_messages enable row level security;
revoke insert, update, delete on public.chat_messages from anon, authenticated;
grant insert (room, content) on public.chat_messages to authenticated;

create policy "lire les salons accessibles" on public.chat_messages
  for select to authenticated using (public.can_access_room(room));
create policy "parler en son nom dans un salon accessible" on public.chat_messages
  for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_access_room(room));

create or replace function public.before_chat_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  n public.nobles;
begin
  if exists (
    select 1 from public.chat_messages
     where author_id = new.author_id and room = new.room
       and created_at > now() - interval '2 seconds'
  ) then
    raise exception 'trop_rapide' using errcode = 'P0001';
  end if;

  select * into n from public.nobles where id = new.author_id;
  new.author_name   := n.name;
  new.author_avatar := n.avatar;
  new.author_rank   := public.rank_title(n.influence);
  new.content       := btrim(new.content);
  new.created_at    := now();
  return new;
end $$;

drop trigger if exists chat_message_before_insert on public.chat_messages;
create trigger chat_message_before_insert
  before insert on public.chat_messages
  for each row execute function public.before_chat_message();

-- ---------------------------------------------------------------------
-- 4. Commentaires des proclamations
-- ---------------------------------------------------------------------
create table if not exists public.comments (
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public.proclamations (id) on delete cascade,
  author_id     uuid not null default auth.uid() references public.nobles (id) on delete cascade,
  author_name   text not null default '',
  author_avatar text not null default '',
  content       text not null check (char_length(btrim(content)) between 1 and 500),
  created_at    timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

alter table public.comments enable row level security;
revoke insert, update, delete on public.comments from anon, authenticated;
grant insert (post_id, content) on public.comments to authenticated;

create policy "commentaires lisibles par les connectés" on public.comments
  for select to authenticated using (true);
create policy "commenter en son nom" on public.comments
  for insert to authenticated with check (author_id = (select auth.uid()));

create or replace function public.before_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  n public.nobles;
begin
  if exists (
    select 1 from public.comments
     where author_id = new.author_id and created_at > now() - interval '3 seconds'
  ) then
    raise exception 'trop_rapide' using errcode = 'P0001';
  end if;

  select * into n from public.nobles where id = new.author_id;
  new.author_name   := n.name;
  new.author_avatar := n.avatar;
  new.content       := btrim(new.content);
  new.created_at    := now();
  return new;
end $$;

drop trigger if exists comment_before_insert on public.comments;
create trigger comment_before_insert
  before insert on public.comments
  for each row execute function public.before_comment();

-- Compteur du post + 3 d'influence à l'auteur du post (pas pour soi-même)
create or replace function public.after_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  post_author uuid;
begin
  update public.proclamations
     set comments_count = comments_count + 1
   where id = new.post_id
  returning author_id into post_author;

  if post_author is not null and post_author <> new.author_id then
    update public.nobles set influence = influence + 3 where id = post_author;
    perform public.check_achievements(post_author);
  end if;
  return new;
end $$;

drop trigger if exists comment_after_insert on public.comments;
create trigger comment_after_insert
  after insert on public.comments
  for each row execute function public.after_comment();

-- ---------------------------------------------------------------------
-- 5. Plis Scellés (correspondance privée)
-- ---------------------------------------------------------------------
create table if not exists public.letters (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null default auth.uid() references public.nobles (id) on delete cascade,
  recipient_id uuid not null references public.nobles (id) on delete cascade,
  content      text not null check (char_length(btrim(content)) between 1 and 2000),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists letters_recipient_idx on public.letters (recipient_id, created_at desc);
create index if not exists letters_sender_idx    on public.letters (sender_id, created_at desc);

alter table public.letters enable row level security;
revoke insert, update, delete on public.letters from anon, authenticated;
grant insert (recipient_id, content) on public.letters to authenticated;

-- Seuls l'expéditeur et le destinataire voient un pli
create policy "lire ses plis" on public.letters
  for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));
create policy "envoyer en son nom" on public.letters
  for insert to authenticated
  with check (sender_id = (select auth.uid()) and recipient_id <> (select auth.uid()));

create or replace function public.before_letter()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.letters
     where sender_id = new.sender_id and created_at > now() - interval '3 seconds'
  ) then
    raise exception 'trop_rapide' using errcode = 'P0001';
  end if;
  new.content    := btrim(new.content);
  new.created_at := now();
  new.read_at    := null;
  return new;
end $$;

drop trigger if exists letter_before_insert on public.letters;
create trigger letter_before_insert
  before insert on public.letters
  for each row execute function public.before_letter();

-- Premier pli envoyé : « Protecteur des Secrets »
create or replace function public.after_letter()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.award_achievement(new.sender_id, 'protecteur_secrets');
  perform public.check_achievements(new.sender_id);
  return new;
end $$;

drop trigger if exists letter_after_insert on public.letters;
create trigger letter_after_insert
  after insert on public.letters
  for each row execute function public.after_letter();

-- Marque comme lus les plis reçus d'un correspondant
create or replace function public.mark_letters_read(p_correspondent uuid)
returns void language sql security definer set search_path = '' as $$
  update public.letters
     set read_at = now()
   where recipient_id = auth.uid()
     and sender_id = p_correspondent
     and read_at is null;
$$;

-- ---------------------------------------------------------------------
-- 6. Droits d'exécution
-- ---------------------------------------------------------------------
revoke execute on function
  public.before_chat_message(), public.before_comment(), public.after_comment(),
  public.before_letter(), public.after_letter()
from public, anon, authenticated;

revoke execute on function public.mark_letters_read(uuid) from public, anon;
grant  execute on function public.mark_letters_read(uuid) to authenticated;

-- Utilisées par les policies RLS : doivent rester exécutables par les connectés
revoke execute on function public.noble_level(uuid), public.can_access_room(text) from public, anon;
grant  execute on function public.noble_level(uuid), public.can_access_room(text) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Realtime (la RLS filtre ce que chaque abonné reçoit)
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.chat_messages, public.comments, public.letters;
