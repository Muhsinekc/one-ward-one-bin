create table owob.passkeys (
 credential text primary key,
 person uuid not null unique references auth.users on delete cascade,
 public_key text not null,
 counter bigint not null default 0
);
create table owob.challenges (
 id uuid primary key default gen_random_uuid(),
 challenge text not null,
 kind text not null check(kind in ('register','login')),
 created timestamptz not null default now(),
 used boolean not null default false
);
create index challenge_time on owob.challenges(created);
alter table owob.passkeys enable row level security;
alter table owob.challenges enable row level security;
revoke all on owob.passkeys,owob.challenges from public,anon,authenticated;
