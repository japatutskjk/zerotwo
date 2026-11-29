-- Run only in the NEW Supabase project. This never imports local bot data.
begin;
create schema if not exists zero_two;
revoke all on schema zero_two from public;
do $$ begin
 if not exists(select 1 from pg_roles where rolname='zero_two_bot') then
  create role zero_two_bot nologin;
 end if;
end $$;
grant usage on schema zero_two to zero_two_bot;
create table if not exists zero_two.instances (
 instance text primary key check(instance ~ '^[a-z0-9_-]{1,40}$'),
 revision bigint not null default 0 check(revision >= 0),
 updated_at timestamptz not null default now()
);
create table if not exists zero_two.documents (
 instance text not null references zero_two.instances(instance),
 store text not null check(store in ('config.json','gincanas.json','guild-resets.json')),
 guild_id text not null check(guild_id ~ '^[0-9]{17,20}$'),
 value jsonb not null,
 primary key(instance,store,guild_id)
);
create table if not exists zero_two.files (
 instance text not null references zero_two.instances(instance),
 path text not null,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 size bigint not null check(size between 0 and 67108864),
 primary key(instance,path)
);
create table if not exists zero_two.garbage (
 instance text not null references zero_two.instances(instance),
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 primary key(instance,sha256)
);
alter table zero_two.instances enable row level security;
alter table zero_two.documents enable row level security;
alter table zero_two.files enable row level security;
alter table zero_two.garbage enable row level security;
revoke all on all tables in schema zero_two from public;
grant select,insert,update,delete on all tables in schema zero_two to zero_two_bot;
drop policy if exists bot_instances on zero_two.instances;
create policy bot_instances on zero_two.instances to zero_two_bot using(true) with check(true);
drop policy if exists bot_documents on zero_two.documents;
create policy bot_documents on zero_two.documents to zero_two_bot using(true) with check(true);
drop policy if exists bot_files on zero_two.files;
create policy bot_files on zero_two.files to zero_two_bot using(true) with check(true);
drop policy if exists bot_garbage on zero_two.garbage;
create policy bot_garbage on zero_two.garbage to zero_two_bot using(true) with check(true);
commit;
