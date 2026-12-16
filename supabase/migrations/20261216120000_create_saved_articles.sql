-- Saved articles: a snapshot of a conversion result that a signed-in user chose to keep.
-- Owner-only access. One row per (user, url); saving the same url again overwrites the snapshot.

create table public.saved_articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  url text not null,
  title text not null,
  author text,
  domain text not null,
  word_count integer not null check (word_count >= 0),
  markdown text not null check (octet_length(markdown) <= 5242880),
  saved_at timestamptz not null default now(),
  unique (user_id, url)
);

-- The list reads one user's rows newest first.
create index saved_articles_user_saved_at_idx on public.saved_articles (user_id, saved_at desc);

alter table public.saved_articles enable row level security;

-- Data API access: signed-in users manage only their own rows. saved_at is owned by the database.
revoke all on public.saved_articles from anon, authenticated;
grant select on public.saved_articles to authenticated;
grant insert (user_id, url, title, author, domain, word_count, markdown) on public.saved_articles to authenticated;
grant update (title, author, domain, word_count, markdown) on public.saved_articles to authenticated;
grant delete on public.saved_articles to authenticated;

create policy "saved_articles_select_own" on public.saved_articles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "saved_articles_insert_own" on public.saved_articles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "saved_articles_update_own" on public.saved_articles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "saved_articles_delete_own" on public.saved_articles
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Saving the same url again refreshes the snapshot, so the save time moves to now.
create function public.set_saved_article_saved_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.saved_at := now();
  return new;
end;
$$;

create trigger saved_articles_set_saved_at
  before update on public.saved_articles
  for each row execute function public.set_saved_article_saved_at();
