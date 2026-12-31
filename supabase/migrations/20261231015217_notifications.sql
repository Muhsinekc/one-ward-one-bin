create extension if not exists pg_net with schema extensions;
create table owob.push_keys(singleton boolean primary key check(singleton),public_key text,private_key text);
create table owob.subscriptions(endpoint text primary key, person uuid not null references owob.people on delete cascade, subscription jsonb not null,session_id uuid not null,last_sent timestamptz,created timestamptz default now());
create index sub_person on owob.subscriptions(person);
create table owob.delivery(ticket uuid primary key default gen_random_uuid(),person uuid references owob.people on delete cascade,created timestamptz default now());
alter table owob.push_keys enable row level security;
alter table owob.subscriptions enable row level security;
alter table owob.delivery enable row level security;
revoke all on owob.push_keys,owob.subscriptions,owob.delivery from public,anon,authenticated;
create function owob.dispatch(recipient uuid) returns void language plpgsql security definer set search_path='' as $$
declare token uuid;
begin
 delete from owob.delivery where created<now()-interval '10 minutes';
 insert into owob.delivery(person) values(recipient) returning ticket into token;
 perform net.http_post(url:='https://ogwlouufkyoabdnuccmv.supabase.co/functions/v1/ward-push',body:=jsonb_build_object('ticket',token),timeout_milliseconds:=15000);
end $$;
revoke all on function owob.dispatch(uuid) from public,anon,authenticated;
create function owob.notify_push() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update owob.subscriptions set last_sent=now() where person=new.person and (last_sent is null or last_sent<now()-interval '1 minute');
 if found then
  perform owob.dispatch(new.person);
 end if;
 return new;
exception when others then
 raise warning 'Delivery skipped';
 return new;
end $$;
revoke all on function owob.notify_push() from public,anon,authenticated;
create trigger push_signal after insert on owob.alerts for each row execute function owob.notify_push();
create table owob.media_purge(path text primary key);
alter table owob.media_purge enable row level security;
revoke all on owob.media_purge from public,anon,authenticated;
select cron.schedule('owob-private-maintenance','30 19 * * *','select owob.dispatch(null::uuid)');

create index delivery_expiry on owob.delivery(created);
create index delivery_person on owob.delivery(person);
