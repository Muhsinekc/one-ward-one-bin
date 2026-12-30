-- One signal per account, no alert content in realtime.
create table public.ward_signal(person uuid primary key references owob.people on delete cascade,seq bigint not null);
alter table public.ward_signal enable row level security;
revoke all on public.ward_signal from anon,authenticated,public;
grant select on public.ward_signal to authenticated;
create policy own_signal on public.ward_signal for select to authenticated using(person=(select auth.uid()));
alter publication supabase_realtime add table public.ward_signal;
create function owob.notify_member() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.ward_signal values(new.person,new.id) on conflict(person) do update set seq=excluded.seq;
 return new;
end $$;
revoke all on function owob.notify_member() from public,anon,authenticated;
create trigger alert_signal after insert on owob.alerts for each row execute function owob.notify_member();

-- Short lived, approximate and tied to a particular assignment.
create table owob.trucks(person uuid primary key references owob.people on delete cascade,
 job bigint not null references owob.posts on delete cascade, lat numeric not null, lng numeric not null, updated timestamptz not null);
create index truck_job on owob.trucks(job);
alter table owob.trucks enable row level security;
revoke all on owob.trucks from public,anon,authenticated;
create function owob.stop_job() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from owob.trucks where job=new.id;
 return new;
end $$;
revoke all on function owob.stop_job() from public,anon,authenticated;
create trigger end_route after update of stage,crew,hidden on owob.posts for each row execute function owob.stop_job();

create function owob.pulse(mode text,ward bigint,lat numeric,lng numeric,job bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare member uuid:=auth.uid();
begin
 if member is null then raise exception 'Sign in first';end if;
 if mode='stop' then delete from owob.trucks where person=member;return '{}'::jsonb;end if;
 if not exists(select from owob.people where id=member and home=ward) and not exists(select from owob.staff where person=member and area=ward) then raise exception 'Ward access required';end if;
 if mode='share' then
  perform 1 from owob.posts p join owob.staff s on s.person=p.crew and s.area=p.area
   where p.id=job and p.area=ward and p.crew=member and p.stage='Assigned' and not p.hidden and s.role='crew' for update of p;
  if not found or lat is null or lng is null or lat not between 6 and 38 or lng not between 68 and 98 then raise exception 'Active crew assignment and valid position required';end if;
  delete from owob.trucks where updated<now()-interval '2 minutes';
  insert into owob.trucks values(member,job,round(lat,3),round(lng,3),now())
   on conflict(person) do update set job=excluded.job,lat=excluded.lat,lng=excluded.lng,updated=now()
   where owob.trucks.updated<now()-interval '10 seconds';
  return '{}'::jsonb;
 end if;
 if mode='trucks' then return (select coalesce(jsonb_agg(jsonb_build_object('lat',t.lat,'lng',t.lng,'at',t.updated,'job',t.job)),'[]') from owob.trucks t join owob.posts p on p.id=t.job join owob.staff s on s.area=p.area and s.person=t.person where p.area=ward and p.crew=t.person and s.role='crew' and p.stage='Assigned' and not p.hidden and t.updated>now()-interval '2 minutes');end if;
 if mode='scores' then return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
 select w.id,w.province,w.district,w.council,w.ward,count(*) total,count(*) filter(where p.stage='Verified') resolved,round(100.0*count(*) filter(where p.stage='Verified')/count(*)) score
 from owob.posts p join owob.wards w on w.id=p.area
 where p.kind='Issue' and not p.hidden and p.created>=now()-interval '30 days'
 and exists(select from owob.staff a where a.area=w.id and a.role='admin')
 group by w.id having count(*)>=5 order by score desc,total desc,w.id limit 20)q);end if;
 raise exception 'Unknown operation';
end $$;
create function public.ward_pulse(mode text,ward bigint,lat numeric default null,lng numeric default null,job bigint default null) returns jsonb language sql security invoker set search_path='' as $$ select owob.pulse(mode,ward,lat,lng,job) $$;
revoke all on function public.ward_pulse(text,bigint,numeric,numeric,bigint),owob.pulse(text,bigint,numeric,numeric,bigint) from public,anon;
grant execute on function public.ward_pulse(text,bigint,numeric,numeric,bigint),owob.pulse(text,bigint,numeric,numeric,bigint) to authenticated;
