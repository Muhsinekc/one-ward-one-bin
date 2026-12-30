create schema if not exists ward_private;
revoke all on schema ward_private from public, anon, authenticated;
create table ward_private.installations (
 digest text primary key check(length(digest)=64),
 label text not null
);
create table ward_private.pickups (
 district text not null, council text not null, ward int not null check(ward between 1 and 999),
 sender text not null, state text not null check(state in ('seen','collected','missed')),
 observed timestamptz not null default now(),
 primary key(district,council,ward,sender)
);
create index pickup_time on ward_private.pickups(observed);
alter table ward_private.installations enable row level security;
alter table ward_private.pickups enable row level security;
create function public.ward_pickups(access_token text, area text, local_body text, ward_no int, reporter text default null, update_to text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 device text := encode(sha256(convert_to(access_token,'UTF8')),'hex');
 place text := lower(trim(regexp_replace(local_body,'[[:space:]]+',' ','g')));
 result jsonb;
begin
 if not exists(select 1 from ward_private.installations where digest=device) then
   raise exception 'Unregistered installation' using errcode='42501';
 end if;
 if area is null or length(area) not between 3 and 32 or place is null or length(place) not between 2 and 64 or ward_no is null or ward_no not between 1 and 999 then
   raise exception 'Check location';
 end if;
 if update_to is not null then
   if reporter is null or reporter !~ '^[a-f0-9]{64}$' then raise exception 'Missing reporter'; end if;
   delete from ward_private.pickups where observed < now()-interval '7 days';
   if update_to='withdraw' then
     delete from ward_private.pickups where district=area and council=place and ward=ward_no and sender=reporter;
   else
     insert into ward_private.pickups(district,council,ward,sender,state) values(area,place,ward_no,reporter,update_to)
       on conflict (district,council,ward,sender) do update set state=excluded.state,observed=now();
   end if;
 end if;
 select jsonb_build_object('seen',count(*) filter(where state='seen'),'collected',count(*) filter(where state='collected'),
 'missed',count(*) filter(where state='missed'),'latest',max(observed),'mine',max(state) filter(where sender=reporter))
 into result from ward_private.pickups where district=area and council=place and ward=ward_no and observed>=now()-interval '24 hours';
 return result;
end $$;
revoke all on function public.ward_pickups(text,text,text,int,text,text) from public,authenticated,anon;
grant execute on function public.ward_pickups(text,text,text,int,text,text) to anon;
