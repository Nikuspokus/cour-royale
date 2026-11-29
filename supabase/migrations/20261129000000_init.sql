-- =====================================================================
-- Cour Royale — schéma Supabase initial (remplace Firestore)
-- À coller tel quel dans Supabase > SQL Editor > New query > Run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tables de référence (lecture seule pour les clients)
-- ---------------------------------------------------------------------
create table if not exists public.achievements (
  id                text primary key,
  slug              text not null,
  name              text not null,
  description       text,
  icon              text,
  category          text,
  reward_reputation int  not null default 0,
  reward_influence  int  not null default 0
);

create table if not exists public.noble_ranks (
  level       int  primary key,
  title       text not null,
  requirement int  not null,
  icon        text
);

-- ---------------------------------------------------------------------
-- 2. Profils nobles (1 ligne par utilisateur auth)
-- ---------------------------------------------------------------------
create table if not exists public.nobles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  name                  text not null unique check (char_length(btrim(name)) between 2 and 60),
  avatar                text not null default '/assets/noble-avatar-default.png'
                        check (avatar like '/assets/%' or avatar like 'https://%'),
  reputation            int  not null default 0,
  influence             int  not null default 0,
  posts_count           int  not null default 0,
  likes_given           int  not null default 0,
  likes_received        int  not null default 0,
  logons                int  not null default 0,
  last_logon_at         timestamptz,
  unlocked_achievements text[] not null default '{}',
  preferences           jsonb not null default '{"grainEffect": true, "notifications": true}',
  joined_at             timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. Proclamations (Grand Hall) + likes
-- ---------------------------------------------------------------------
create table if not exists public.proclamations (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid not null default auth.uid() references public.nobles (id) on delete cascade,
  content        text not null check (char_length(btrim(content)) between 1 and 2000),
  author_name    text not null default '',
  author_avatar  text not null default '',
  author_rank    text not null default '',
  likes_count    int  not null default 0,
  comments_count int  not null default 0,
  created_at     timestamptz not null default now()
);
create index if not exists proclamations_created_at_idx on public.proclamations (created_at desc);
create index if not exists proclamations_author_idx     on public.proclamations (author_id, created_at desc);

create table if not exists public.likes (
  post_id    uuid not null references public.proclamations (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.nobles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)   -- impossible de liker deux fois
);
create index if not exists likes_user_idx on public.likes (user_id);

-- ---------------------------------------------------------------------
-- 4. Gazette (écrite uniquement par l'Edge Function, clé service_role)
-- ---------------------------------------------------------------------
create table if not exists public.articles (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  excerpt         text,
  content         text not null,
  teaser          text,
  author          text not null default 'Lady Vermeil',
  author_avatar   text not null default '/assets/lady-vermeil-cameo.png',
  image           text not null default '/assets/gazette-lead.png',
  category        text not null default 'Chronique de Lady Vermeil',
  read_time       text not null default '3 min',
  scandal_level   int  check (scandal_level between 1 and 10),
  target_noble    text,
  is_ai_generated boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists articles_created_at_idx on public.articles (created_at desc);

-- État partagé du cooldown Lady Vermeil (une seule ligne)
create table if not exists public.dss_state (
  id                          int primary key default 1 check (id = 1),
  last_trigger                timestamptz,
  messages_since_last_trigger int not null default 0
);
insert into public.dss_state (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------------
-- 4bis. Données de référence générées depuis app/data/*.json
insert into public.achievements (id, slug, name, description, icon, category, reward_reputation, reward_influence) values
  ('brevet_noblesse', 'brevet-de-noblesse', 'Brevet de Noblesse', 'Première entrée remarquée au Palais de Versailles.', 'military_tech', 'Identity', 10, 100),
  ('plume_bronze', 'plume-de-bronze', 'Plume de Bronze', 'A publié 5 proclamations dans le Grand Hall.', 'edit', 'Social', 20, 200),
  ('plume_argent', 'plume-d-argent', 'Plume d''Argent', 'A publié 25 proclamations dans le Grand Hall.', 'pen_size_2', 'Social', 100, 1000),
  ('plume_or', 'plume-d-or', 'Plume d''Or', 'A publié 50 proclamations dans le Grand Hall.', 'history_edu', 'Social', 500, 5000),
  ('voix_versailles', 'voix-de-versailles', 'Voix de Versailles', 'A publié 100 proclamations. Votre voix résonne dans tout le palais.', 'campaign', 'Social', 2000, 20000),
  ('mecene_discret', 'mecene-discret', 'Mécène Discret', 'A accordé sa faveur (like) à 10 proclamations.', 'favorite', 'Kindness', 50, 500),
  ('grand_philanthrope', 'grand-philanthrope', 'Grand Philanthrope', 'A accordé sa faveur à 50 proclamations.', 'volunteer_activism', 'Kindness', 200, 2000),
  ('favori_cour', 'favori-de-la-cour', 'Favori de la Cour', 'A reçu 10 faveurs sur ses proclamations.', 'star', 'Reputation', 50, 500),
  ('idole_salons', 'idole-des-salons', 'Idole des Salons', 'A reçu 100 faveurs sur ses proclamations.', 'auto_awesome', 'Reputation', 500, 5000),
  ('legende_vivante', 'legende-vivante', 'Légende Vivante', 'A reçu 500 faveurs. Votre nom est dans toutes les bouches.', 'diamond', 'Reputation', 5000, 50000),
  ('sujet_scandale', 'sujet-du-scandale', 'Sujet du Scandale', 'A été nommé par Lady Vermeil dans la Gazette.', 'visibility', 'Gazette', 300, 1000),
  ('habitue_palais', 'habitue-du-palais', 'Habitué du Palais', 'S''est connecté 5 fois à la Cour Royale.', 'meeting_room', 'Identity', 100, 1000),
  ('pilier_empire', 'pilier-de-l-empire', 'Pilier de l''Empire', 'A atteint le rang prestigieux de Grand Duc ou Grande Duchesse.', 'castle', 'Rank', 1000, 10000),
  ('oiseau_nuit', 'oiseau-de-nuit', 'Oiseau de Nuit', 'A publié une proclamation entre minuit et 5h du matin.', 'dark_mode', 'Misc', 50, 500),
  ('aube_royale', 'aube-royale', 'Aube Royale', 'A publié une proclamation entre 5h et 8h du matin.', 'wb_sunny', 'Misc', 50, 500),
  ('discret_courtisan', 'discret-courtisan', 'Discret Courtisan', 'A osé pousser la porte du Boudoir pour la première fois.', 'sensor_door', 'Identity', 50, 500),
  ('maitre_etiquette', 'maitre-de-l-etiquette', 'Maître de l''Étiquette', 'A complété son profil (nom personnalisé scellé).', 'assignment_turned_in', 'Identity', 100, 1000),
  ('protecteur_secrets', 'protecteur-des-secrets', 'Protecteur des Secrets', 'A envoyé un premier pli scellé en toute discrétion.', 'mail', 'Social', 200, 2000),
  ('arbitre_gout', 'arbitre-du-gout', 'Arbitre du Goût', 'A atteint une réputation supérieure à 1000 points.', 'gavel', 'Reputation', 1000, 10000),
  ('soleil_versailles', 'soleil-de-versailles', 'Soleil de Versailles', 'Détient toutes les récompenses de la Cour. Vous êtes l''astre du palais.', 'brightness_high', 'Mastery', 10000, 100000)
on conflict (id) do update set name = excluded.name, description = excluded.description, reward_reputation = excluded.reward_reputation, reward_influence = excluded.reward_influence;

insert into public.noble_ranks (level, title, requirement, icon) values
  (1, 'Débutant de la Cour', 0, 'celebration'),
  (2, 'Baron des Brumes', 5000, 'military_tech'),
  (3, 'Chevalier de l''Aube', 10000, 'gavel'),
  (4, 'Marquis du Levant', 25000, 'workspace_premium'),
  (5, 'Duc de Versailles', 50000, 'diamond')
on conflict (level) do update set title = excluded.title, requirement = excluded.requirement, icon = excluded.icon;

-- ---------------------------------------------------------------------
-- 5. Droits par colonne : ce que le client peut écrire, et rien d'autre
--    (influence, réputation, compteurs = calculés côté base uniquement)
-- ---------------------------------------------------------------------
revoke insert, update, delete on public.achievements, public.noble_ranks, public.articles from anon, authenticated;
revoke all on public.dss_state from anon, authenticated;

revoke insert, update, delete on public.nobles from anon, authenticated;
grant  update (name, avatar, preferences) on public.nobles to authenticated;

revoke insert, update, delete on public.proclamations from anon, authenticated;
grant  insert (content) on public.proclamations to authenticated;

revoke insert, update on public.likes from anon, authenticated;
grant  insert (post_id) on public.likes to authenticated;

-- ---------------------------------------------------------------------
-- 6. RLS (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.achievements  enable row level security;
alter table public.noble_ranks   enable row level security;
alter table public.nobles        enable row level security;
alter table public.proclamations enable row level security;
alter table public.likes         enable row level security;
alter table public.articles      enable row level security;
alter table public.dss_state     enable row level security; -- aucune policy = inaccessible aux clients

create policy "achievements lisibles par tous" on public.achievements for select using (true);
create policy "rangs lisibles par tous"        on public.noble_ranks  for select using (true);

create policy "nobles lisibles par les connectés" on public.nobles
  for select to authenticated using (true);
create policy "chacun modifie sa fiche" on public.nobles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "proclamations lisibles par les connectés" on public.proclamations
  for select to authenticated using (true);
create policy "publier en son nom" on public.proclamations
  for insert to authenticated with check (author_id = (select auth.uid()));

create policy "likes lisibles par les connectés" on public.likes
  for select to authenticated using (true);
create policy "liker en son nom" on public.likes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "retirer son like" on public.likes
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "gazette lisible par les connectés" on public.articles
  for select to authenticated using (true);

-- ---------------------------------------------------------------------
-- 7. Fonctions métier
-- ---------------------------------------------------------------------
create or replace function public.rank_title(p_influence int)
returns text language sql stable set search_path = '' as $$
  select coalesce(
    (select title from public.noble_ranks where requirement <= p_influence order by requirement desc limit 1),
    'Noble'
  );
$$;

-- Débloque un succès (idempotent) et verse ses récompenses
create or replace function public.award_achievement(p_noble uuid, p_achievement text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  a public.achievements;
begin
  select * into a from public.achievements where id = p_achievement;
  if not found then return false; end if;

  update public.nobles
     set unlocked_achievements = array_append(unlocked_achievements, p_achievement),
         reputation = reputation + a.reward_reputation,
         influence  = influence  + a.reward_influence
   where id = p_noble
     and not (p_achievement = any (unlocked_achievements));
  return found;
end $$;

-- Évalue tous les paliers d'un noble
create or replace function public.check_achievements(p_noble uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  n public.nobles;
  others int;
begin
  select * into n from public.nobles where id = p_noble;
  if not found then return; end if;

  if n.posts_count    >= 5   then perform public.award_achievement(p_noble, 'plume_bronze');       end if;
  if n.posts_count    >= 25  then perform public.award_achievement(p_noble, 'plume_argent');       end if;
  if n.posts_count    >= 50  then perform public.award_achievement(p_noble, 'plume_or');           end if;
  if n.posts_count    >= 100 then perform public.award_achievement(p_noble, 'voix_versailles');    end if;
  if n.likes_given    >= 10  then perform public.award_achievement(p_noble, 'mecene_discret');     end if;
  if n.likes_given    >= 50  then perform public.award_achievement(p_noble, 'grand_philanthrope'); end if;
  if n.likes_received >= 10  then perform public.award_achievement(p_noble, 'favori_cour');        end if;
  if n.likes_received >= 100 then perform public.award_achievement(p_noble, 'idole_salons');       end if;
  if n.likes_received >= 500 then perform public.award_achievement(p_noble, 'legende_vivante');    end if;
  if n.logons         >= 5   then perform public.award_achievement(p_noble, 'habitue_palais');     end if;

  -- Paliers dépendant de l'influence / réputation (relus après récompenses)
  select * into n from public.nobles where id = p_noble;
  if n.influence  >= 50000 then perform public.award_achievement(p_noble, 'pilier_empire'); end if;
  if n.reputation >= 1000  then perform public.award_achievement(p_noble, 'arbitre_gout');  end if;

  -- Maîtrise : tous les autres succès obtenus
  select * into n from public.nobles where id = p_noble;
  select count(*) into others from public.achievements where id <> 'soleil_versailles';
  if (select count(distinct u) from unnest(n.unlocked_achievements) u where u <> 'soleil_versailles') >= others then
    perform public.award_achievement(p_noble, 'soleil_versailles');
  end if;
end $$;

-- Nom de noble unique (remplace generateUniqueNobleName côté client)
create or replace function public.generate_noble_name()
returns text language plpgsql set search_path = '' as $$
declare
  titles text[] := array['Le Comte','Le Baron','Le Marquis','Le Chevalier','Le Vicomte',
                         'La Comtesse','La Baronne','La Marquise','La Duchesse','La Vicomtesse'];
  names  text[] := array['de Rohan','de Polignac','de Noailles','de Broglie','de Talleyrand',
                         'de Chateaubriand','de Montespan','de Maintenon','de Pompadour',
                         'de la Fayette','de Condé','de Conti','de Lamballe','de Guéméné'];
  candidate text;
  attempt int := 0;
begin
  loop
    candidate := titles[1 + floor(random() * array_length(titles, 1))::int]
                 || ' ' || names[1 + floor(random() * array_length(names, 1))::int];
    if attempt > 0 then
      candidate := candidate || ' ' || (1 + floor(random() * 999))::int;
    end if;
    exit when not exists (select 1 from public.nobles where name = candidate);
    attempt := attempt + 1;
  end loop;
  return candidate;
end $$;

-- ---------------------------------------------------------------------
-- 8. Triggers
-- ---------------------------------------------------------------------

-- 8.1 Inscription : création de la fiche noble anonymisée (jamais le nom Google)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.nobles (id, name) values (new.id, public.generate_noble_name());
  perform public.award_achievement(new.id, 'brevet_noblesse');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 8.2 Changement de nom : succès « Maître de l'Étiquette »
create or replace function public.on_noble_renamed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.award_achievement(new.id, 'maitre_etiquette');
  perform public.check_achievements(new.id);
  return new;
end $$;

drop trigger if exists noble_renamed on public.nobles;
create trigger noble_renamed
  after update of name on public.nobles
  for each row when (old.name is distinct from new.name)
  execute function public.on_noble_renamed();

-- 8.3 Avant publication : anti-spam + copie de l'identité de l'auteur
create or replace function public.before_proclamation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  n public.nobles;
begin
  if exists (
    select 1 from public.proclamations
     where author_id = new.author_id and created_at > now() - interval '10 seconds'
  ) then
    raise exception 'trop_rapide' using errcode = 'P0001',
      hint = 'Une proclamation toutes les 10 secondes maximum.';
  end if;

  select * into n from public.nobles where id = new.author_id;
  new.author_name    := n.name;
  new.author_avatar  := n.avatar;
  new.author_rank    := public.rank_title(n.influence);
  new.content        := btrim(new.content);
  new.likes_count    := 0;
  new.comments_count := 0;
  new.created_at     := now();
  return new;
end $$;

drop trigger if exists proclamation_before_insert on public.proclamations;
create trigger proclamation_before_insert
  before insert on public.proclamations
  for each row execute function public.before_proclamation();

-- 8.4 Après publication : stats, influence, succès horaires, compteur Vermeil
create or replace function public.after_proclamation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  paris_hour int := extract(hour from (new.created_at at time zone 'Europe/Paris'));
begin
  update public.nobles
     set posts_count = posts_count + 1,
         influence   = influence + 10
   where id = new.author_id;

  if paris_hour < 5 then
    perform public.award_achievement(new.author_id, 'oiseau_nuit');
  elsif paris_hour < 8 then
    perform public.award_achievement(new.author_id, 'aube_royale');
  end if;

  perform public.check_achievements(new.author_id);

  update public.dss_state
     set messages_since_last_trigger = messages_since_last_trigger + 1
   where id = 1;
  return new;
end $$;

drop trigger if exists proclamation_after_insert on public.proclamations;
create trigger proclamation_after_insert
  after insert on public.proclamations
  for each row execute function public.after_proclamation();

-- 8.5 Likes : compteur du post + faveurs données/reçues + influence de l'auteur
create or replace function public.on_like_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  l       public.likes;
  delta   int := case when tg_op = 'INSERT' then 1 else -1 end;
  author  uuid;
begin
  if tg_op = 'INSERT' then l := new; else l := old; end if;

  update public.proclamations
     set likes_count = greatest(0, likes_count + delta)
   where id = l.post_id
  returning author_id into author;

  update public.nobles
     set likes_given = greatest(0, likes_given + delta)
   where id = l.user_id;

  -- Pas de gain d'aura en se likant soi-même
  if author is not null and author <> l.user_id then
    update public.nobles
       set likes_received = greatest(0, likes_received + delta),
           influence      = greatest(0, influence + 5 * delta)
     where id = author;
  end if;

  if tg_op = 'INSERT' then
    perform public.check_achievements(l.user_id);
    if author is not null then perform public.check_achievements(author); end if;
  end if;
  return null;
end $$;

drop trigger if exists like_changed on public.likes;
create trigger like_changed
  after insert or delete on public.likes
  for each row execute function public.on_like_change();

-- ---------------------------------------------------------------------
-- 9. RPC appelables par le client
-- ---------------------------------------------------------------------

-- Compte une connexion (au plus une par heure, pour éviter le farming)
create or replace function public.record_logon()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.nobles
     set logons = logons + 1,
         last_logon_at = now()
   where id = auth.uid()
     and (last_logon_at is null or last_logon_at < now() - interval '1 hour');
  perform public.check_achievements(auth.uid());
end $$;

-- Première visite du Boudoir
create or replace function public.visit_boudoir()
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.award_achievement(auth.uid(), 'discret_courtisan');
  perform public.check_achievements(auth.uid());
end $$;

-- ---------------------------------------------------------------------
-- 10. RPC réservées à l'Edge Function (service_role)
-- ---------------------------------------------------------------------

-- Réserve atomiquement un créneau de chronique (cooldown 10 min, 2 messages min)
create or replace function public.claim_dss_slot(p_require_volume boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s public.dss_state;
begin
  select * into s from public.dss_state where id = 1 for update;  -- verrou de ligne
  if (s.last_trigger is null or now() - s.last_trigger > interval '10 minutes')
     and (not p_require_volume or s.messages_since_last_trigger >= 2) then
    update public.dss_state
       set last_trigger = now(), messages_since_last_trigger = 0
     where id = 1;
    return jsonb_build_object('claimed', true, 'previous', s.last_trigger);
  end if;
  return jsonb_build_object('claimed', false);
end $$;

-- Rend le créneau si la génération IA a échoué
create or replace function public.release_dss_slot(p_previous timestamptz)
returns void language sql security definer set search_path = '' as $$
  update public.dss_state set last_trigger = p_previous where id = 1;
$$;

-- Le noble visé par Lady Vermeil gagne « Sujet de Scandale »
create or replace function public.award_scandal(p_noble_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  select id into target from public.nobles where name = p_noble_name;
  if target is not null then
    perform public.award_achievement(target, 'sujet_scandale');
    perform public.check_achievements(target);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 11. Droits d'exécution
--     (par défaut Postgres donne EXECUTE à tout le monde : on referme)
-- ---------------------------------------------------------------------
revoke execute on function
  public.award_achievement(uuid, text),
  public.check_achievements(uuid),
  public.generate_noble_name(),
  public.handle_new_user(),
  public.on_noble_renamed(),
  public.before_proclamation(),
  public.after_proclamation(),
  public.on_like_change(),
  public.claim_dss_slot(boolean),
  public.release_dss_slot(timestamptz),
  public.award_scandal(text)
from public, anon, authenticated;

grant execute on function
  public.claim_dss_slot(boolean),
  public.release_dss_slot(timestamptz),
  public.award_scandal(text)
to service_role;

revoke execute on function public.record_logon(), public.visit_boudoir() from public, anon;
grant  execute on function public.record_logon(), public.visit_boudoir() to authenticated;

-- ---------------------------------------------------------------------
-- 12. Realtime (flux temps réel des changements)
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.proclamations, public.articles, public.nobles;

