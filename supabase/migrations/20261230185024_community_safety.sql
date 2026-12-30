alter table owob.passkeys add column recovery_hash text unique;
alter table owob.posts add column hidden boolean not null default false;
create table owob.flags(
 post bigint references owob.posts on delete cascade,
 reporter uuid references owob.people on delete cascade,
 reason text not null check(length(reason) between 3 and 400),
 created timestamptz default now(), closed boolean default false,
 primary key(post,reporter));
create table owob.requests(
 person uuid references owob.people on delete cascade, area bigint references owob.wards on delete cascade,
 created timestamptz default now(), primary key(person,area));
create table owob.audit(
 id bigint generated always as identity primary key, area bigint not null, actor uuid not null,
 event text not null, item text, note text, created timestamptz default now());
create index flags_reporter on owob.flags(reporter);
create index requests_area on owob.requests(area);
alter table owob.flags enable row level security;
alter table owob.audit enable row level security;
alter table owob.requests enable row level security;
revoke all on owob.flags,owob.audit,owob.requests from public,anon,authenticated;

create or replace function owob.network(op text, arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); home_id bigint; place_id bigint; who text; role_name text;
 pid bigint; p owob.posts%rowtype; target_id uuid;
 msg text:=btrim(coalesce(arg->>'message','')); typ text:=arg->>'kind';
 new_stage text; location text; weight numeric; slot timestamptz; selected bigint;
begin
 if uid is null then raise exception 'Sign in first'; end if;
 if op='profile' then
  insert into owob.wards(province,district,council,ward) values(
   btrim(arg->>'province'),regexp_replace(btrim(arg->>'district'),'[[:space:]]+',' ','g'),
   regexp_replace(btrim(arg->>'council'),'[[:space:]]+',' ','g'),regexp_replace(btrim(arg->>'ward'),'[[:space:]]+',' ','g'))
  on conflict (province,lower(district),lower(council),lower(ward)) do update set province=excluded.province returning id into place_id;
  insert into owob.people values(uid,btrim(arg->>'name'),place_id)
   on conflict(id) do update set name=excluded.name, home=excluded.home;
  return jsonb_build_object('wardId',place_id);
 end if;
 select home,name into home_id,who from owob.people where id=uid;
 if home_id is null then
   if op='feed' then return '{"needsProfile":true}'::jsonb; end if;
   raise exception 'Finish your profile first';
 end if;
 selected:=coalesce((arg->>'area')::bigint,home_id);
 select role into role_name from owob.staff where area=selected and person=uid;
 if selected<>home_id and role_name is null then raise exception 'No access to this ward'; end if;
 if op='feed' then
  return jsonb_build_object(
   'managed',exists(select from owob.staff where area=selected and role='admin'),
   'requested',exists(select from owob.requests where person=uid and area=selected),
   'area',(select to_jsonb(w) from owob.wards w where w.id=selected),
   'profile',(select to_jsonb(w)||jsonb_build_object('name',who) from owob.wards w where w.id=home_id),
   'role',coalesce(role_name,'resident'),
   'roles',(select coalesce(jsonb_agg(to_jsonb(w)||jsonb_build_object('role',s.role)),'[]'::jsonb) from owob.staff s join owob.wards w on w.id=s.area where s.person=uid),
   'team',(select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',u.name,'role',s.role) order by u.name),'[]'::jsonb) from owob.people u join owob.staff s on s.person=u.id where s.area=selected and role_name='admin'),
   'posts',(select coalesce(jsonb_agg(to_jsonb(q) order by q.id desc),'[]'::jsonb) from (
    select x.*,
    exists(select from owob.flags z where z.post=x.id and z.reporter=uid and not z.closed) flagged,
    case when role_name='admin' then (select coalesce(jsonb_agg(z.reason),'[]'::jsonb) from owob.flags z where z.post=x.id and not z.closed) else '[]'::jsonb end reasons,
    coalesce(a.name,'Former member') as name,c.name as crew_name,
    exists(select 1 from owob.follows f where f.person=uid and f.target=x.author) as following,
    (select count(*) from owob.marks m where m.post=x.id and m.kind='like') as likes,
    exists(select 1 from owob.marks m where m.person=uid and m.post=x.id and m.kind='like') as liked,
    exists(select 1 from owob.marks m where m.person=uid and m.post=x.id and m.kind='save') as saved,
    (select coalesce(jsonb_agg(jsonb_build_object('kind',e.kind,'note',e.note,'name',v.name,'created',e.created) order by e.id),'[]'::jsonb) from owob.events e left join owob.people v on v.id=e.actor where e.post=x.id) as history
    from owob.posts x left join owob.people a on a.id=x.author left join owob.people c on c.id=x.crew
    where x.area=selected and (not x.hidden or role_name='admin') order by x.id desc limit 500) q),
   'alerts',(select coalesce(jsonb_agg(to_jsonb(n) order by n.id desc),'[]'::jsonb) from (select id,post,info,created,seen from owob.alerts where person=uid order by id desc limit 50)n)
  );
 end if;
 if op='requestAdmin' then
  if selected<>home_id or exists(select from owob.staff where area=selected and role='admin') then raise exception 'Only unmanaged home wards are eligible';end if;
  insert into owob.requests(person,area) values(uid,selected) on conflict do nothing;
  return '{}'::jsonb;
 end if;
 if op in ('publish','comment','flag') then
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  if (select count(*) from owob.audit where actor=uid and created>now()-interval '1 minute')>=12 then raise exception 'Please wait a minute before posting again';end if;
  insert into owob.audit(area,actor,event) values(selected,uid,op);
 end if;
 if op='read' then update owob.alerts set seen=true where person=uid and id<=(arg->>'through')::bigint;return '{}'::jsonb;end if;
 if op='crew' then
  if role_name is distinct from 'admin' then raise exception 'Ward administrator required';end if;
  target_id:=(arg->>'target')::uuid;
  if not exists(select 1 from owob.people where id=target_id and home=selected) then raise exception 'Member must first join this ward';end if;
  if arg->>'checked' is distinct from 'yes' then raise exception 'Confirm crew identity first';end if;
  insert into owob.audit(area,actor,event,item) values(selected,uid,op,target_id::text);
  insert into owob.staff values(target_id,selected,'crew') on conflict do nothing;
  return '{}'::jsonb;
 end if;
 if op='removeCrew' then
  if role_name is distinct from 'admin' then raise exception 'Ward administrator required';end if;
  target_id:=(arg->>'target')::uuid;
  if exists(select 1 from owob.posts where area=selected and crew=target_id and stage='Assigned') then raise exception 'Reassign open work first';end if;
  insert into owob.audit(area,actor,event,item) values(selected,uid,op,target_id::text);
  delete from owob.staff where person=target_id and area=selected and role='crew';
  return '{}'::jsonb;
 end if;
 if op='publish' then
  location:=nullif(arg->>'media','');
  if location is not null and (split_part(location,'/',1)<>uid::text or location !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webm|mp4)$' or not exists(select 1 from storage.objects where bucket_id='ward-media' and name=location and owner_id=uid::text)) then raise exception 'Invalid media';end if;
  insert into owob.posts(area,author,kind,message,media) values(selected,uid,typ,msg,location) returning id into pid;
  insert into owob.alerts(person,post,info) select f.person,pid,who||' shared a post' from owob.follows f join owob.people u on u.id=f.person where f.target=uid and u.home=selected;
  return jsonb_build_object('id',pid);
 end if;
 pid:=(arg->>'id')::bigint;
 select * into p from owob.posts where id=pid and area=selected for update;
 if not found then raise exception 'Report unavailable';end if;
 if p.hidden and role_name is distinct from 'admin' then raise exception 'Report unavailable';end if;
 if op='flag' then
  if length(msg) not between 3 and 400 then raise exception 'Give a reason in 3–400 characters';end if;
  insert into owob.flags(post,reporter,reason) values(pid,uid,msg)
   on conflict(post,reporter) do update set reason=excluded.reason,closed=false,created=now();
 elsif op in ('hide','restore','dismiss') then
  if role_name is distinct from 'admin' then raise exception 'Ward administrator required';end if;
  if length(msg) not between 3 and 500 then raise exception 'Record a decision reason';end if;
  if op<>'dismiss' then update owob.posts set hidden=(op='hide') where id=pid;end if;
  update owob.flags set closed=true where post=pid;
  insert into owob.audit(area,actor,event,item,note) values(selected,uid,op,pid::text,msg);
  if p.author is not null and op<>'dismiss' then insert into owob.alerts(person,post,info) values(p.author,pid,'Post #'||pid||case when op='hide' then ' hidden by moderator' else ' restored by moderator' end);end if;
 elsif op in ('like','save') then
  delete from owob.marks where person=uid and post=pid and kind=op;
  if not found then insert into owob.marks values(uid,pid,op);end if;
 elsif op='follow' then
  if p.author=uid or p.author is null then raise exception 'Choose a different member';end if;
  delete from owob.follows where person=uid and target=p.author;
  if not found then insert into owob.follows values(uid,p.author);end if;
 elsif op='comment' then
  if msg='' then raise exception 'Write a comment';end if;
  insert into owob.events(post,actor,kind,note) values(pid,uid,'Comment',msg);
  if p.author<>uid then insert into owob.alerts(person,post,info) values(p.author,pid,who||' commented on your post');end if;
 elsif op='delete' then
  if role_name is distinct from 'admin' and (p.author is distinct from uid or p.stage<>'Reported') then raise exception 'Deletion not permitted';end if;
  insert into owob.audit(area,actor,event,item) values(selected,uid,op,pid::text);
  delete from owob.posts where id=pid;
 else
  if p.kind<>'Issue' or p.version is distinct from (arg->>'version')::int then raise exception 'Refresh this report';end if;
  if op='assign' and role_name='admin' and p.stage in ('Reported','Assigned') then
   target_id:=(arg->>'crew')::uuid;
   if not exists(select 1 from owob.staff where role='crew' and person=target_id and area=selected) then raise exception 'Select a crew member';end if;
   slot:=(arg->>'scheduled')::timestamptz;
   if slot is null or slot<now()-interval '5 minutes' then raise exception 'Choose a future collection time';end if;
   new_stage:='Assigned';
   update owob.posts set crew=target_id,scheduled=slot where id=pid;
   msg:=to_char(slot at time zone 'Asia/Kolkata','DD Mon YYYY HH24:MI')||' IST';
   insert into owob.alerts(person,post,info) values(target_id,pid,'Collection assigned for '||msg);
  elsif op='collect' and role_name='crew' and p.crew=uid and p.stage='Assigned' then
   weight:=(arg->>'kg')::numeric; location:=btrim(arg->>'destination');
   if weight is null or weight not between 0.01 and 999999 or location is null or length(location) not between 2 and 100 then raise exception 'Enter weight and destination';end if;
   new_stage:='Collected';msg:=weight::text||' kg · '||location;
   update owob.posts set kg=weight,destination=location where id=pid;
  elsif op='verify' and role_name='admin' and p.stage='Collected' and msg<>'' then
   new_stage:='Verified';
  elsif op='reopen' and role_name='admin' and p.stage in ('Verified','Collected','Assigned') and msg<>'' then
   new_stage:='Reported';
   update owob.posts set crew=null,scheduled=null,kg=null,destination=null where id=pid;
  else raise exception 'Not permitted for this role or stage';end if;
  update owob.posts set stage=new_stage,version=version+1 where id=pid;
  insert into owob.events(post,actor,kind,note) values(pid,uid,new_stage,msg);
  insert into owob.alerts(person,post,info)
   select distinct r,pid,'Issue #'||pid||' · '||new_stage from (select p.author r union select person from owob.marks where post=pid and kind='save') t where r is not null and r<>uid;
 end if;
 return '{}'::jsonb;
end $$;
create or replace function owob.media_allowed(object_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from owob.posts x join owob.people u on u.id=auth.uid() where x.media=object_name and (not x.hidden or exists(select from owob.staff m where m.person=u.id and m.area=x.area and m.role='admin')) and (u.home=x.area or exists(select 1 from owob.staff s where s.person=u.id and s.area=x.area)))
$$;
create index audit_recent on owob.audit(actor,created);
create function owob.approve_ward(member_id uuid,ward_id bigint,check_note text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if length(btrim(coalesce(check_note,'')))<5 then raise exception 'Record independent verification';end if;
 perform 1 from owob.wards where id=ward_id for update;
 if exists(select from owob.staff where area=ward_id and role='admin') or not exists(select from owob.requests r join owob.people u on u.id=r.person where r.person=member_id and r.area=ward_id and u.home=ward_id) then raise exception 'Request not eligible';end if;
 insert into owob.staff values(member_id,ward_id,'admin');
 insert into owob.audit(area,actor,event,item,note) values(ward_id,member_id,'ownerApproved',member_id::text,check_note);
 delete from owob.requests where area=ward_id;
end $$;
revoke all on function owob.approve_ward(uuid,bigint,text) from public,anon,authenticated;
