create function owob.return_pickup(job bigint, expected integer, reason text)
returns void language plpgsql security definer set search_path='' as $$
declare worker uuid:=auth.uid(); item owob.posts%rowtype;
begin
 if reason is null or reason not in ('Access blocked','Waste not found','Equipment unavailable','Unsafe to collect','Collection point closed','Other obstacle') then
  raise exception 'Choose a reason';end if;
 select * into item from owob.posts where id=job for update;
 if not found or worker is null or item.crew is distinct from worker or item.stage<>'Assigned'
 or item.version is distinct from expected or item.hidden or not exists(
  select from owob.staff where area=item.area and person=worker and role='crew'
 ) then raise exception 'Assignment changed or unavailable. Refresh your list.';end if;
 update owob.posts set stage='Reported',crew=null,scheduled=null,version=version+1 where id=job;
 insert into owob.events(post,actor,kind,note) values(job,worker,'Blocked',reason);
 insert into owob.audit(area,actor,event,item,note) values(item.area,worker,'returnPickup',job::text,reason);
 insert into owob.alerts(person,post,info)
 select distinct person,job,'Pickup #'||job||' needs review · '||reason from (
 select item.author person union select s.person from owob.staff s where s.area=item.area and s.role='admin'
 union select m.person from owob.marks m where m.post=job and m.kind='save') recipients where person is not null;
end $$;
create function public.return_pickup(job bigint,expected integer,reason text)
returns void language sql security invoker set search_path='' as $$
 select owob.return_pickup(job,expected,reason)
$$;
revoke all on function public.return_pickup(bigint,integer,text),owob.return_pickup(bigint,integer,text) from public,anon;
grant execute on function public.return_pickup(bigint,integer,text),owob.return_pickup(bigint,integer,text) to authenticated;
