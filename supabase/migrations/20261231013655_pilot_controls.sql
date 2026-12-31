-- Private ward resources. All access goes through authenticated RPCs.
alter table owob.challenges add column source text,add column purpose text;
alter table owob.people add column bio text default '' check(length(bio)<=240),add column avatar text;
alter table owob.posts add column stream text default 'Unspecified',add column starts timestamptz,add column after_photo text,add column edited timestamptz;
alter table owob.events add column parent bigint references owob.events on delete set null;
create index event_parent on owob.events(parent);
create table owob.preferences(person uuid references owob.people on delete cascade,target uuid references owob.people on delete cascade,kind text check(kind in ('block','mute')),primary key(person,target),check(person<>target));
create table owob.attendees(person uuid references owob.people on delete cascade,post bigint references owob.posts on delete cascade,primary key(person,post));
create table owob.bans(area bigint references owob.wards, person uuid references owob.people on delete cascade,reason text not null,primary key(area,person));
create table owob.cases(id bigint generated always as identity primary key,area bigint references owob.wards,person uuid references owob.people on delete cascade,topic text,detail text,response text,created timestamptz default now());
create table owob.resources(id bigint generated always as identity primary key,area bigint references owob.wards,kind text not null,title text not null,detail text not null,slot timestamptz,capacity text,updated timestamptz default now());
create table owob.shifts(id bigint generated always as identity primary key,area bigint references owob.wards,person uuid references owob.people on delete cascade,started timestamptz default now(),finished timestamptz);
create unique index active_shift on owob.shifts(person) where finished is null;
create index resources_area on owob.resources(area);
create index cases_area on owob.cases(area);
create index cases_person on owob.cases(person);
create index shifts_area on owob.shifts(area);
create index shifts_person on owob.shifts(person);
create index attendees_post on owob.attendees(post);
create index bans_person on owob.bans(person);
create index prefs_target on owob.preferences(target);
create table owob.uploads(path text primary key,person uuid references auth.users on delete cascade,bytes integer,created timestamptz default now());
create index upload_member on owob.uploads(person,created);
create table owob.snapshots(day date primary key, content jsonb not null);
alter table owob.preferences enable row level security;
revoke all on owob.preferences from public,anon,authenticated;
alter table owob.attendees enable row level security;
revoke all on owob.attendees from public,anon,authenticated;
alter table owob.bans enable row level security;
revoke all on owob.bans from public,anon,authenticated;
alter table owob.cases enable row level security;
revoke all on owob.cases from public,anon,authenticated;
alter table owob.resources enable row level security;
revoke all on owob.resources from public,anon,authenticated;
alter table owob.shifts enable row level security;
revoke all on owob.shifts from public,anon,authenticated;
alter table owob.uploads enable row level security;
revoke all on owob.uploads from public,anon,authenticated;
alter table owob.snapshots enable row level security;
revoke all on owob.snapshots from public,anon,authenticated;
-- Check active sessions, including immediately after sign-out.
create function owob.active_member() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.sessions where user_id=auth.uid() and id=(auth.jwt()->>'session_id')::uuid and (not_after is null or not_after>now()))
$$;
revoke all on function owob.active_member() from public,anon;
grant execute on function owob.active_member() to authenticated;
create function owob.owns_upload(pathname text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from owob.uploads where person=auth.uid() and path=pathname)
$$;
revoke all on function owob.owns_upload(text) from public,anon,authenticated;
-- Trigger delivery only for relevant follows.
create function owob.can_interact(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from owob.preferences where kind='block' and ((person=a and target=b) or (person=b and target=a)))
$$;
revoke all on function owob.can_interact(uuid,uuid) from public,anon,authenticated;

create or replace function owob.network(op text, arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); home_id bigint; place_id bigint; who text; role_name text;
 pid bigint; p owob.posts%rowtype; target_id uuid;
 msg text:=btrim(coalesce(arg->>'message','')); typ text:=arg->>'kind';
 new_stage text; location text; weight numeric; slot timestamptz; selected bigint;
begin
 if uid is null or not owob.active_member() then raise exception 'Sign in first'; end if;
 if op<>'feed' then
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if (select count(*) from owob.audit where actor=uid and created>now()-interval '1 minute')>=40 then raise exception 'Please slow down';end if;
 insert into owob.audit(area,actor,event) values(0,uid,left(op,32));
 end if;
 if op='profile' then
  insert into owob.wards(province,district,council,ward) values(
   btrim(arg->>'province'),regexp_replace(btrim(arg->>'district'),'[[:space:]]+',' ','g'),
   regexp_replace(btrim(arg->>'council'),'[[:space:]]+',' ','g'),regexp_replace(btrim(arg->>'ward'),'[[:space:]]+',' ','g'))
  on conflict (province,lower(district),lower(council),lower(ward)) do update set province=excluded.province returning id into place_id;
  insert into owob.people(id,name,home) values(uid,btrim(arg->>'name'),place_id)
   on conflict(id) do update set name=excluded.name, home=excluded.home;
  if arg?'avatar' and (not owob.owns_upload(arg->>'avatar') or (arg->>'avatar') !~ '\.(jpg|png)$') then raise exception 'Choose your own photo';end if;
  update owob.people set bio=coalesce(arg->>'bio',bio),avatar=case when arg->>'removePhoto'='yes' then null else coalesce(arg->>'avatar',avatar) end where id=uid;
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
   'muted',(select coalesce(jsonb_agg(jsonb_build_object('id',r.target,'name',u.name,'kind',r.kind)),'[]') from owob.preferences r join owob.people u on u.id=r.target where r.person=uid),
   'bans',(select coalesce(jsonb_agg(jsonb_build_object('id',b.person,'name',u.name,'reason',b.reason)),'[]') from owob.bans b join owob.people u on u.id=b.person where b.area=selected and role_name='admin'),
   'restricted',exists(select from owob.bans where area=selected and person=uid),
   'cases',(select coalesce(jsonb_agg(to_jsonb(k)-'person' order by k.id desc),'[]') from owob.cases k where k.area=selected and (k.person=uid or role_name='admin')),
   'resources',(select coalesce(jsonb_agg(to_jsonb(z) order by z.slot,z.id desc),'[]') from owob.resources z where z.area=selected),
   'shifts',(select coalesce(jsonb_agg(to_jsonb(q) order by q.started desc),'[]') from (select s.started,s.finished,s.person,u.name from owob.shifts s join owob.people u on u.id=s.person where s.area=selected and (role_name='admin' or s.person=uid) order by s.started desc limit 100) q),
   'devices',(select coalesce(jsonb_agg(jsonb_build_object('current',id=(auth.jwt()->>'session_id')::uuid,'created',created_at,'agent',left(user_agent,120))),'[]') from auth.sessions where user_id=uid),
   'recentActions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select event,created from owob.audit where area=selected and role_name='admin' order by id desc limit 25) x),
   'managed',exists(select from owob.staff where area=selected and role='admin'),
   'requested',exists(select from owob.requests where person=uid and area=selected),
   'area',(select to_jsonb(w) from owob.wards w where w.id=selected),
   'profile',(select to_jsonb(w)||jsonb_build_object('name',who,'bio',(select bio from owob.people where id=uid),'avatar',(select avatar from owob.people where id=uid)) from owob.wards w where w.id=home_id),
   'role',coalesce(role_name,'resident'),
   'roles',(select coalesce(jsonb_agg(to_jsonb(w)||jsonb_build_object('role',s.role)),'[]'::jsonb) from owob.staff s join owob.wards w on w.id=s.area where s.person=uid),
   'team',(select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',u.name,'role',s.role) order by u.name),'[]'::jsonb) from owob.people u join owob.staff s on s.person=u.id where s.area=selected and role_name='admin'),
   'posts',(select coalesce(jsonb_agg(to_jsonb(q) order by q.id desc),'[]'::jsonb) from (
    select x.*,a.avatar,a.bio,
    exists(select from owob.attendees j where j.person=uid and j.post=x.id) joined,
    (select count(*) from owob.attendees j where j.post=x.id) participants,
    exists(select from owob.flags z where z.post=x.id and z.reporter=uid and not z.closed) flagged,
    case when role_name='admin' then (select coalesce(jsonb_agg(z.reason),'[]'::jsonb) from owob.flags z where z.post=x.id and not z.closed) else '[]'::jsonb end reasons,
    coalesce(a.name,'Former member') as name,c.name as crew_name,
    exists(select 1 from owob.follows f where f.person=uid and f.target=x.author) as following,
    (select count(*) from owob.marks m where m.post=x.id and m.kind='like') as likes,
    exists(select 1 from owob.marks m where m.person=uid and m.post=x.id and m.kind='like') as liked,
    exists(select 1 from owob.marks m where m.person=uid and m.post=x.id and m.kind='save') as saved,
    (select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'mine',e.actor=uid,'parent',e.parent,'kind',e.kind,'note',e.note,'name',v.name,'created',e.created) order by e.id),'[]'::jsonb) from owob.events e left join owob.people v on v.id=e.actor where e.post=x.id and (e.kind<>'Comment' or role_name='admin' or (owob.can_interact(uid,e.actor) and not exists(select from owob.preferences where person=uid and target=e.actor)))) as history
    from owob.posts x left join owob.people a on a.id=x.author left join owob.people c on c.id=x.crew
    where x.area=selected and (role_name='admin' or x.crew=uid or (owob.can_interact(uid,x.author) and not exists(select from owob.preferences where person=uid and target=x.author))) and (not x.hidden or role_name='admin') order by x.id desc limit 500) q),
   'alerts',(select coalesce(jsonb_agg(to_jsonb(n) order by n.id desc),'[]'::jsonb) from (select id,post,info,created,seen from owob.alerts where person=uid order by id desc limit 50)n)
  );
 end if;
 if op not in ('case','read','unmute') and exists(select from owob.bans where area=selected and person=uid) then raise exception 'Posting suspended in this ward. Use Safety to appeal.';end if;
 if op='case' then
  if length(msg) not between 5 and 800 or coalesce(typ,'') not in ('Privacy','Complaint','Appeal','Account help') then raise exception 'Provide a topic and 5–800 characters';end if;
  insert into owob.cases(area,person,topic,detail) values(selected,uid,typ,msg);
  return '{}'::jsonb;
 end if;
 if op='respond' then
  if role_name is distinct from 'admin' or length(msg) not between 3 and 500 then raise exception 'Administrator response required';end if;
  update owob.cases set response=msg where area=selected and id=(arg->>'item')::bigint and response is null returning person into target_id;
  if not found then raise exception 'Request unavailable';end if;
  insert into owob.alerts(person,info) values(target_id,'A coordinator replied in Safety');
  return '{}'::jsonb;
 end if;
 if op='restoreMember' then
  if role_name is distinct from 'admin' then raise exception 'Administrator required';end if;
  delete from owob.bans where area=selected and person=(arg->>'target')::uuid;
  return '{}'::jsonb;
 end if;
 if op='unmute' then
  delete from owob.preferences where person=uid and target=(arg->>'target')::uuid;
  return '{}'::jsonb;
 end if;
 if op='shift' then
  if role_name is distinct from 'crew' then raise exception 'Crew required';end if;
  if arg->>'state'='start' then
   insert into owob.shifts(area,person) values(selected,uid);
  else
   update owob.shifts set finished=now() where area=selected and person=uid and finished is null;
   delete from owob.trucks where person=uid;
  end if;
  return '{}'::jsonb;
 end if;
 if op in ('resource','retire') then
  if role_name is distinct from 'admin' then raise exception 'Administrator required';end if;
  if op='retire' then delete from owob.resources where area=selected and id=(arg->>'item')::bigint;
  else
   if coalesce(typ,'') not in ('Bin','Vehicle','Route','Recycling centre','Collection','Organisation') or length(btrim(coalesce(arg->>'title',''))) not between 2 and 80 or length(msg) not between 2 and 400 then raise exception 'Check entry details';end if;
   if typ='Collection' and nullif(arg->>'when','') is null then raise exception 'Time required';end if;
   insert into owob.resources(area,kind,title,detail,slot) values(selected,typ,btrim(arg->>'title'),msg,nullif(arg->>'when','')::timestamptz);
  end if;
  return '{}'::jsonb;
 end if;
 if op='capacity' then
  if coalesce(typ,'') not in ('Empty','Half full','Full','Overflowing') then raise exception 'Invalid level';end if;
  update owob.resources set capacity=typ,updated=now() where area=selected and kind='Bin' and id=(arg->>'item')::bigint;
  if not found then raise exception 'Bin unavailable';end if;
  if typ='Overflowing' then insert into owob.alerts(person,info) select person,'Overflow report for bin #'||(arg->>'item')::bigint from owob.staff where area=selected and role='admin';end if;
  return '{}'::jsonb;
 end if;

 if op='requestAdmin' then
  if selected<>home_id or exists(select from owob.staff where area=selected and role='admin') then raise exception 'Only unmanaged home wards are eligible';end if;
  insert into owob.requests(person,area) values(uid,selected) on conflict do nothing;
  return '{}'::jsonb;
 end if;
 if op in ('publish','comment','flag') then
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  if (select count(*) from owob.audit where actor=uid and area<>0 and created>now()-interval '1 minute')>=12 then raise exception 'Please wait a minute before posting again';end if;
  insert into owob.audit(area,actor,event) values(selected,uid,op);
 end if;
 if op='read' then update owob.alerts set seen=true where person=uid and id<=(arg->>'through')::bigint;return '{}'::jsonb;end if;
 if op='crew' then
  if role_name is distinct from 'admin' then raise exception 'Ward administrator required';end if;
  target_id:=(arg->>'target')::uuid;
  if exists(select from owob.bans where area=selected and person=target_id) or not exists(select 1 from owob.people where id=target_id and home=selected) then raise exception 'Member must first join this ward';end if;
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
  update owob.shifts set finished=now() where person=target_id and area=selected and finished is null;
  delete from owob.staff where person=target_id and area=selected and role='crew';
  return '{}'::jsonb;
 end if;
 if op='publish' then
  location:=nullif(arg->>'media','');
  if location is not null and (split_part(location,'/',1)<>uid::text or location !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webm|mp4)$' or not exists(select 1 from storage.objects where bucket_id='ward-media' and name=location and owob.owns_upload(location))) then raise exception 'Invalid media';end if;
  insert into owob.posts(area,author,kind,message,media) values(selected,uid,typ,msg,location) returning id into pid;
  if arg->>'stream' in ('Wet','Dry','Sanitary','Special','Mixed') then update owob.posts set stream=arg->>'stream' where id=pid; end if;
  if typ='Cleanup' and nullif(arg->>'starts','') is not null then update owob.posts set starts=(arg->>'starts')::timestamptz where id=pid;end if;
  insert into owob.alerts(person,post,info) select f.person,pid,who||' shared a post' from owob.follows f join owob.people u on u.id=f.person where f.target=uid and u.home=selected;
  return jsonb_build_object('id',pid);
 end if;
 pid:=(arg->>'id')::bigint;
 select * into p from owob.posts where id=pid and area=selected for update;
 if not found then raise exception 'Report unavailable';end if;
 if p.hidden and role_name is distinct from 'admin' then raise exception 'Report unavailable';end if;
 if op in ('comment','like','follow','attend') and not owob.can_interact(uid,p.author) then raise exception 'Interaction unavailable';end if;
 if op in ('block','mute','ban') then
  if p.author=uid or p.author is null then raise exception 'Choose another participant';end if;
  if op='ban' then
   if role_name is distinct from 'admin' or length(msg) not between 3 and 400 or exists(select from owob.staff where area=selected and person=p.author) then raise exception 'Admin and reason required. Staff require a role review.';end if;
   insert into owob.bans(area,person,reason) values(selected,p.author,msg) on conflict(area,person) do update set reason=excluded.reason;
  else
   insert into owob.preferences(person,target,kind) values(uid,p.author,op) on conflict(person,target) do update set kind=excluded.kind;
   delete from owob.follows where person=uid and target=p.author or (op='block' and person=p.author and target=uid);
  end if;
 elsif op='attend' then
  if p.kind<>'Cleanup' or p.starts is null or p.starts<now() then raise exception 'No upcoming cleanup'; end if;
  delete from owob.attendees where person=uid and post=pid;
  if not found then insert into owob.attendees values(uid,pid);end if;
 elsif op='editPost' then
  if p.author is distinct from uid or p.stage<>'Reported' or msg='' or p.version is distinct from (arg->>'version')::int then raise exception 'Cannot edit this post'; end if;
  update owob.posts set message=msg,edited=now(),version=version+1 where id=pid;
 elsif op='editComment' then
  if msg='' then raise exception 'Write a comment';end if;
  update owob.events set note=msg where post=pid and actor=uid and kind='Comment' and id=(arg->>'item')::bigint;
  if not found then raise exception 'Comment unavailable';end if;
 elsif op='escalate' then
  if p.stage<>'Assigned' or p.scheduled>=now() or p.author is distinct from uid then raise exception 'Only the reporter can escalate a late pickup';end if;
  if exists(select from owob.events where post=pid and kind='Escalated' and created>now()-interval '12 hours') then raise exception 'Already escalated in the last 12 hours';end if;
  insert into owob.events(post,actor,kind,note) values(pid,uid,'Escalated','Missed appointment');
  insert into owob.alerts(person,post,info) select person,pid,'Overdue pickup #'||pid from owob.staff where area=selected and role='admin';
 elsif op='after' then
  if (p.author is distinct from uid and role_name is distinct from 'admin') or not owob.owns_upload(arg->>'photo') or (arg->>'photo') !~ '\.(jpg|png)$' then raise exception 'Choose your own uploaded photo';end if;
  update owob.posts set after_photo=arg->>'photo' where id=pid;
 elsif op='flag' then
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
  if arg->>'parent' is not null and not exists(select from owob.events e where e.id=(arg->>'parent')::bigint and e.post=pid and e.kind='Comment' and owob.can_interact(uid,e.actor)) then raise exception 'Reply unavailable';end if;
  insert into owob.events(post,actor,kind,note,parent) values(pid,uid,'Comment',msg,(arg->>'parent')::bigint);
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
create or replace function owob.pulse(mode text,ward bigint,lat numeric,lng numeric,job bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare member uuid:=auth.uid();
begin
 if member is null or not owob.active_member() then raise exception 'Sign in first';end if;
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
 if mode='trucks' then return (select coalesce(jsonb_agg(jsonb_build_object('lat',t.lat,'lng',t.lng,'at',t.updated,'job',t.job)),'[]') from owob.trucks t join owob.posts p on p.id=t.job join owob.staff s on s.area=p.area and s.person=t.person where (t.person=member or exists(select from owob.staff me where me.person=member and me.area=ward and me.role='admin')) and p.area=ward and p.crew=t.person and s.role='crew' and p.stage='Assigned' and not p.hidden and t.updated>now()-interval '2 minutes');end if;
 if mode='scores' then return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
 select w.id,w.province,w.district,w.council,w.ward,count(*) total,count(*) filter(where p.stage='Verified') resolved,round(100.0*count(*) filter(where p.stage='Verified')/count(*)) score
 from owob.posts p join owob.wards w on w.id=p.area
 where p.kind='Issue' and not p.hidden and p.created>=now()-interval '30 days'
 and exists(select from owob.staff a where a.area=w.id and a.role='admin')
 group by w.id having count(*)>=5 order by score desc,total desc,w.id limit 20)q);end if;
 raise exception 'Unknown operation';
end $$;

create or replace function owob.return_pickup(job bigint, expected integer, reason text)
returns void language plpgsql security definer set search_path='' as $$
declare worker uuid:=auth.uid(); item owob.posts%rowtype;
begin
 if not owob.active_member() then raise exception 'Sign in first';end if;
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

create or replace function owob.media_allowed(object_name text) returns boolean language sql stable security definer set search_path='' as $$
 select owob.active_member() and (owob.owns_upload(object_name) or exists(
 select from owob.posts x join owob.people a on a.id=x.author join owob.people u on u.id=auth.uid()
 where object_name in (x.media,x.after_photo,a.avatar) and (
 (not x.hidden and owob.can_interact(u.id,x.author) and (u.home=x.area or exists(select from owob.staff s where s.person=u.id and s.area=x.area))) or exists(select from owob.staff s where s.person=u.id and s.area=x.area and s.role='admin'))))
$$;
drop policy if exists ward_upload on storage.objects;
drop policy if exists ward_remove on storage.objects;
drop policy if exists ward_read on storage.objects;
create policy ward_read on storage.objects for select to authenticated using(bucket_id='ward-media' and owob.media_allowed(name));
-- Staff-only revocation, refusing to abandon current work.
create function owob.revoke_manager(member_id uuid,ward_id bigint,note text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if length(btrim(coalesce(note,'')))<5 then raise exception 'Reason required';end if;
 delete from owob.staff where person=member_id and area=ward_id and role='admin';
 if not found then raise exception 'No matching admin';end if;
 insert into owob.audit(area,actor,event,note) values(ward_id,member_id,'ownerRevoked',note);
end $$;
revoke all on function owob.revoke_manager(uuid,bigint,text) from public,anon,authenticated;
-- Private seven-day recovery copies. Exclude GPS, auth material and media bytes.
create function owob.capture_ward() returns void language plpgsql security invoker set search_path='' as $$
declare t text; doc jsonb:='{}'; rows_json jsonb;
begin
 delete from owob.trucks where updated<now()-interval '2 minutes';
 delete from owob.challenges where created<now()-interval '5 minutes';
 delete from owob.audit where created<now()-interval '90 days';
 delete from owob.alerts where created<now()-interval '90 days';
 delete from owob.snapshots where day<current_date-6;
 foreach t in array array['wards','people','posts','events','staff','resources','shifts','attendees','bans','marks','preferences','follows','flags','cases','requests','uploads'] loop
  execute format('select coalesce(jsonb_agg(to_jsonb(r)),''[]''::jsonb) from owob.%I r',t) into rows_json;
  doc:=doc||jsonb_build_object(t,rows_json);
 end loop;
 if pg_column_size(doc)>8388608 then raise exception 'Pilot snapshot size limit reached';end if;
 insert into owob.snapshots values(current_date,doc) on conflict(day) do nothing;
end $$;
revoke all on function owob.capture_ward() from public,anon,authenticated;

create extension if not exists pg_cron;
select cron.schedule('owob-daily','10 19 * * *','select owob.capture_ward()');
select cron.schedule('owob-route-expiry','*/5 * * * *',$job$delete from owob.trucks where updated<now()-interval '2 minutes'$job$);
select owob.capture_ward();
