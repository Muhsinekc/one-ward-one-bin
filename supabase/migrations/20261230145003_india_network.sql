-- Shared opt-in workspace. No copying of the local pilot database.
create schema if not exists owob;
revoke all on schema owob from public,anon,authenticated;
grant usage on schema owob to authenticated;
create table owob.wards(
 id bigint generated always as identity primary key,
 province text not null check(province in ('Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal')),
 district text not null check(length(district) between 2 and 64),
 council text not null check(length(council) between 2 and 64),
 ward text not null check(length(ward) between 1 and 64)
);
create unique index ward_key on owob.wards(province,lower(district),lower(council),lower(ward));
create table owob.people(
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null check(length(name) between 1 and 48), home bigint not null references owob.wards
);
create table owob.staff(
 person uuid references owob.people on delete cascade,
 area bigint references owob.wards on delete cascade,
 role text not null check(role in ('admin','crew')),primary key(person,area)
);
create table owob.posts(
 id bigint generated always as identity primary key,
 area bigint not null references owob.wards,
 author uuid references owob.people on delete set null,
 kind text not null check(kind in ('Issue','Cleanup','Discussion','Idea')),
 message text not null check(length(message) between 1 and 1500),
 media text unique, created timestamptz default now() not null,
 stage text not null default 'Reported',
 crew uuid references owob.people on delete set null,
 scheduled timestamptz,kg numeric(10,2),destination text,version int not null default 0
);
create table owob.events(id bigint generated always as identity primary key,post bigint not null references owob.posts on delete cascade,
 actor uuid references owob.people on delete set null,kind text not null,note text not null check(length(note)<=500),created timestamptz not null default now());
create table owob.marks(person uuid references owob.people on delete cascade, post bigint references owob.posts on delete cascade,kind text check(kind in ('like','save')), primary key(person,post,kind));
create table owob.follows(person uuid references owob.people on delete cascade,target uuid references owob.people on delete cascade,primary key(person,target),check(person<>target));
create table owob.alerts(id bigint generated always as identity primary key, person uuid not null references owob.people on delete cascade,post bigint references owob.posts on delete cascade,info text not null,created timestamptz default now(),seen boolean default false);
create index on owob.posts(area,created desc);
create index on owob.posts(crew);
create index on owob.events(post,id);
create index on owob.marks(post);
create index on owob.alerts(person,id desc);
create index on owob.follows(target);
create index on owob.staff(area);
alter table owob.wards enable row level security;
alter table owob.people enable row level security;
alter table owob.staff enable row level security;
alter table owob.posts enable row level security;
alter table owob.events enable row level security;
alter table owob.marks enable row level security;
alter table owob.follows enable row level security;
alter table owob.alerts enable row level security;
revoke all on all tables in schema owob from public,anon,authenticated;

create function owob.network(op text, arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
   'area',(select to_jsonb(w) from owob.wards w where w.id=selected),
   'profile',(select to_jsonb(w)||jsonb_build_object('name',who) from owob.wards w where w.id=home_id),
   'role',coalesce(role_name,'resident'),
   'roles',(select coalesce(jsonb_agg(to_jsonb(w)||jsonb_build_object('role',s.role)),'[]'::jsonb) from owob.staff s join owob.wards w on w.id=s.area where s.person=uid),
   'team',(select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',u.name,'role',s.role) order by u.name),'[]'::jsonb) from owob.people u join owob.staff s on s.person=u.id where s.area=selected and role_name='admin'),
   'posts',(select coalesce(jsonb_agg(to_jsonb(q) order by q.id desc),'[]'::jsonb) from (
    select x.*,coalesce(a.name,'Former member') as name,c.name as crew_name,
    exists(select 1 from owob.follows f where f.person=uid and f.target=x.author) as following,
    (select count(*) from owob.marks m where m.post=x.id and m.kind='like') as likes,
    exists(select 1 from owob.marks m where m.person=uid and m.post=x.id and m.kind='like') as liked,
    exists(select 1 from owob.marks m where m.person=uid and m.post=x.id and m.kind='save') as saved,
    (select coalesce(jsonb_agg(jsonb_build_object('kind',e.kind,'note',e.note,'name',v.name,'created',e.created) order by e.id),'[]'::jsonb) from owob.events e left join owob.people v on v.id=e.actor where e.post=x.id) as history
    from owob.posts x left join owob.people a on a.id=x.author left join owob.people c on c.id=x.crew
    where x.area=selected order by x.id desc limit 500) q),
   'alerts',(select coalesce(jsonb_agg(to_jsonb(n) order by n.id desc),'[]'::jsonb) from (select id,post,info,created,seen from owob.alerts where person=uid order by id desc limit 50)n)
  );
 end if;
 if op='read' then update owob.alerts set seen=true where person=uid and id<=(arg->>'through')::bigint;return '{}'::jsonb;end if;
 if op='crew' then
  if role_name is distinct from 'admin' then raise exception 'Ward administrator required';end if;
  target_id:=(arg->>'target')::uuid;
  if not exists(select 1 from owob.people where id=target_id and home=selected) then raise exception 'Member must first join this ward';end if;
  insert into owob.staff values(target_id,selected,'crew') on conflict do nothing;
  return '{}'::jsonb;
 end if;
 if op='removeCrew' then
  if role_name is distinct from 'admin' then raise exception 'Ward administrator required';end if;
  target_id:=(arg->>'target')::uuid;
  if exists(select 1 from owob.posts where area=selected and crew=target_id and stage='Assigned') then raise exception 'Reassign open work first';end if;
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
 if op in ('like','save') then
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
revoke all on function owob.network(text,jsonb) from public,anon;
grant execute on function owob.network(text,jsonb) to authenticated;
create function public.india_network(op text,arg jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$ select owob.network(op,arg) $$;
revoke all on function public.india_network(text,jsonb) from public,anon;
grant execute on function public.india_network(text,jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('ward-media','ward-media',false,31457280,array['image/png','image/jpeg','video/mp4','video/webm']);
create function owob.media_allowed(object_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from owob.posts x join owob.people u on u.id=auth.uid() where x.media=object_name and (u.home=x.area or exists(select 1 from owob.staff s where s.person=u.id and s.area=x.area)))
$$;
revoke all on function owob.media_allowed(text) from public,anon;
grant execute on function owob.media_allowed(text) to authenticated;
create policy ward_upload on storage.objects for insert to authenticated with check(bucket_id='ward-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy ward_read on storage.objects for select to authenticated using(bucket_id='ward-media' and (owner_id=(select auth.uid())::text or owob.media_allowed(name)));
create policy ward_remove on storage.objects for delete to authenticated using(bucket_id='ward-media' and owner_id=(select auth.uid())::text);
