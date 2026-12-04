begin;

create schema if not exists jcdavp_private;
revoke all on schema jcdavp_private from public, anon, authenticated;

create table if not exists jcdavp_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on jcdavp_private.admins from public, anon, authenticated;

create or replace function public.jcdavp_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from jcdavp_private.admins where user_id = (select auth.uid())
  );
$$;
revoke all on function public.jcdavp_is_admin() from public, anon, authenticated;
grant execute on function public.jcdavp_is_admin() to authenticated;

create table if not exists public.jcdavp_works (
  id text primary key default gen_random_uuid()::text,
  title text not null check (length(btrim(title)) between 1 and 160),
  artist text check (length(artist) <= 160),
  year text check (length(year) <= 24),
  technique text check (length(technique) <= 160),
  dimensions text check (length(dimensions) <= 120),
  description text check (length(description) <= 4000),
  alt text check (length(alt) <= 300),
  category text check (length(category) <= 120),
  media_type text not null check (media_type in ('image', 'video')),
  image_url text,
  youtube_video_id text,
  thumbnail_url text,
  frame_type text check (frame_type in ('ornamentada', 'preta', 'dourada', 'minimalista')),
  display_order integer not null default 1 check (display_order between 0 and 99999),
  gallery_slot smallint unique check (gallery_slot between 1 and 4),
  published boolean not null default false,
  provisional boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  constraint compatible_media check (
    (media_type = 'image' and image_url is not null and youtube_video_id is null)
    or (media_type = 'video' and image_url is null and youtube_video_id is not null
      and youtube_video_id ~ '^[A-Za-z0-9_-]{11}$')
  ),
  constraint valid_image_path check (
    image_url ~* '^(assets/[a-z0-9.-]+|uploads/[0-9a-f-]{36}/original\.(jpg|png|webp))$'
  ),
  constraint valid_thumbnail_path check (
    thumbnail_url ~* '^(assets/[a-z0-9.-]+|uploads/[0-9a-f-]{36}/thumb\.(jpg|png|webp))$'
  )
);

create or replace function jcdavp_private.touch_work()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
drop trigger if exists jcdavp_touch_work on public.jcdavp_works;
create trigger jcdavp_touch_work before update on public.jcdavp_works
for each row execute function jcdavp_private.touch_work();

alter table public.jcdavp_works enable row level security;
revoke all on public.jcdavp_works from public, anon, authenticated;
grant select on public.jcdavp_works to anon, authenticated;
grant insert (
  title, artist, year, technique, dimensions, description, alt, category, media_type,
  image_url, youtube_video_id, thumbnail_url, frame_type, display_order, gallery_slot, published, provisional
) on public.jcdavp_works to authenticated;
grant update (
  title, artist, year, technique, dimensions, description, alt, category, media_type,
  image_url, youtube_video_id, thumbnail_url, frame_type, display_order, gallery_slot, published, provisional
) on public.jcdavp_works to authenticated;
grant delete on public.jcdavp_works to authenticated;

drop policy if exists jcdavp_read_published on public.jcdavp_works;
create policy jcdavp_read_published on public.jcdavp_works
for select to anon, authenticated using (published);
drop policy if exists jcdavp_admin_works on public.jcdavp_works;
create policy jcdavp_admin_works on public.jcdavp_works
for all to authenticated
using ((select public.jcdavp_is_admin()))
with check ((select public.jcdavp_is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jcdavp-media', 'jcdavp-media', false, 12582912, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists jcdavp_read_published_media on storage.objects;
create policy jcdavp_read_published_media on storage.objects
for select to anon, authenticated using (bucket_id = 'jcdavp-media' and exists (
  select 1 from public.jcdavp_works as w
  where w.published and (w.image_url = storage.objects.name or w.thumbnail_url = storage.objects.name)
));
drop policy if exists jcdavp_admin_read_media on storage.objects;
create policy jcdavp_admin_read_media on storage.objects
for select to authenticated using (bucket_id = 'jcdavp-media' and (select public.jcdavp_is_admin()));
drop policy if exists jcdavp_admin_upload_media on storage.objects;
create policy jcdavp_admin_upload_media on storage.objects
for insert to authenticated with check (
  bucket_id = 'jcdavp-media' and (select public.jcdavp_is_admin())
  and name ~ '^uploads/[0-9a-f-]{36}/(original|thumb)\.(jpg|png|webp)$'
);
drop policy if exists jcdavp_admin_delete_media on storage.objects;
create policy jcdavp_admin_delete_media on storage.objects
for delete to authenticated using (
  bucket_id = 'jcdavp-media' and (select public.jcdavp_is_admin()) and not exists (
    select 1 from public.jcdavp_works as w
    where w.image_url = storage.objects.name or w.thumbnail_url = storage.objects.name
  )
);

create table if not exists jcdavp_private.seed_runs (name text primary key);
revoke all on jcdavp_private.seed_runs from public, anon, authenticated;

-- Carga inicial. Reexecutar não repõe nem altera obras existentes.
insert into public.jcdavp_works (id, title, artist, category, alt, description, media_type, image_url, thumbnail_url, youtube_video_id, display_order, gallery_slot, published, provisional)
select * from (values
  ('beco', 'Beco urbano em moldura dourada', 'Júlio César de Barros', 'Imagem artística', 'Viela de fachadas coloridas e figura sentada em moldura dourada ornamentada', 'Olhando de dentro da viela, o quadro reúne o emaranhado de fios, os vãos entre as casas e a pausa de uma figura sentada. A moldura dourada dá escala de retrato a uma cena cotidiana.', 'image', 'assets/beco-original.png', 'assets/beco.png', null, 1, 1, true, true),
  ('retrato', 'Retrato em carvão com pingente estelar', 'Júlio César de Barros', 'Retrato', 'Figura de cartola sorri com um charuto, uma garrafa, uma bengala e um pingente estrelado', 'Sobre o fundo escuro, o riso e o gesto dos braços dão movimento ao retrato. A luz se concentra na fumaça, no pingente e nas mãos.', 'image', 'assets/retrato.png', null, null, 2, 2, true, true),
  ('couro', 'Couro e sombra', 'Júlio César de Barros', 'Fotografia · título provisório', 'Peça de couro com medalhas e crucifixo pendurada diante de uma parede pintada', 'A luz recorta as costuras do couro e prolonga a forma do objeto na parede. Medalhas, sombra e pintura dividem o mesmo plano.', 'image', 'assets/couro.jpg', null, null, 3, 3, true, true),
  ('provisoria', 'Funk psicodélico. JCDAVP', 'Júlio César de Barros', 'Vídeo', null, null, 'video', null, null, 'L3WFaYNu1Bo', 4, 4, true, false)
) as initial(id, title, artist, category, alt, description, media_type, image_url, thumbnail_url, youtube_video_id, display_order, gallery_slot, published, provisional)
where not exists (select 1 from jcdavp_private.seed_runs where name = 'initial')
on conflict do nothing;
insert into jcdavp_private.seed_runs values ('initial') on conflict do nothing;
commit;
