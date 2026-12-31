-- Publish only explicitly mapped, open waste piles and the administrator's bin inventory.
-- Older issues, photos, text, profiles, worker positions and exact report pins stay out of the public feed.
alter table owob.posts add column map_pile boolean not null default false;
create index public_pile_area on owob.posts(area,created desc) where map_pile and not hidden and stage in ('Reported','Assigned');
create index public_bin_area on owob.resources(area,updated desc) where kind='Bin';

create function owob.atlas_point(body text, digits integer) returns numeric[]
language sql immutable strict set search_path='' as $$
 with m as (select regexp_match(body,'📍 ([0-9]{1,2}[.][0-9]{5}),([0-9]{1,2}[.][0-9]{5})$') a)
 select case when a[1]::numeric between 6 and 37.6 and a[2]::numeric between 68 and 97.6
 then array[round(a[1]::numeric,digits),round(a[2]::numeric,digits)] end from m
$$;
revoke all on function owob.atlas_point(text,integer) from public,anon,authenticated;

create function owob.atlas_summary() returns jsonb language sql stable security definer set search_path='' as $$
 with sites as (
   select area,owob.atlas_point(message,3) pin,count(*) reports,
   max(coalesce(edited,created)) seen, count(*) filter(where stage='Assigned') assigned
   from owob.posts where map_pile and kind='Issue' and not hidden and stage in ('Reported','Assigned')
   group by area,owob.atlas_point(message,3)
 ), piles as (
    select area,jsonb_agg(jsonb_build_object('pin',pin,'n',reports,'assigned',assigned,'at',seen)
       order by reports desc, seen desc) items from sites where pin is not null group by area
 ), bins as (
    select area,jsonb_agg(jsonb_build_object('pin',owob.atlas_point(detail,5),'level',capacity,'at',updated)
       order by updated desc) items from owob.resources where kind='Bin' group by area
 )
 select coalesce(jsonb_agg(jsonb_build_object('province',w.province,'district',w.district,
 'council',w.council,'ward',w.ward,'bins',coalesce(b.items,'[]'::jsonb),'piles',coalesce(p.items,'[]'::jsonb))
 order by w.id),'[]'::jsonb)
 from owob.wards w left join bins b on w.id=b.area left join piles p on w.id=p.area
 where b.area is not null or p.area is not null or exists(select from owob.staff s where s.area=w.id and s.role='admin')
$$;
revoke all on function owob.atlas_summary() from public;
grant execute on function owob.atlas_summary() to anon, authenticated;
-- Binding at creation avoids granting anon USAGE on the private schema.
create function public.waste_overview() returns jsonb language sql stable security invoker set search_path=''
return owob.atlas_summary();
revoke all on function public.waste_overview() from public;
grant execute on function public.waste_overview() to anon,authenticated;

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
    (select count(*) from owob.marks m where m.post=x.id and m.kind='sighting') as sightings,
    exists(select from owob.marks m where m.person=uid and m.post=x.id and m.kind='sighting') as sighted,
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
  if arg->>'mapPile'='yes' and (typ is distinct from 'Issue' or owob.atlas_point(msg,3) is null or length(btrim(split_part(msg,'📍',1)))<2) then
   raise exception 'Add a description and choose a public landmark for the waste pile';
  end if;
  insert into owob.posts(area,author,kind,message,media,map_pile) values(selected,uid,typ,msg,location,coalesce(arg->>'mapPile'='yes',false)) returning id into pid;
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
 elsif op='sighting' then
  if p.hidden or p.kind<>'Issue' or p.author is null or p.author=uid or p.stage not in ('Reported','Assigned')
    or not owob.can_interact(uid,p.author) or p.version is distinct from (arg->>'version')::int
    or exists(select from owob.preferences where person=uid and target=p.author)
  then raise exception 'Check the current report before confirming';end if;
  if arg->'observed'='true'::jsonb then
   insert into owob.marks(person,post,kind) values(uid,pid,'sighting') on conflict do nothing;
  elsif arg->'observed'='false'::jsonb then
   delete from owob.marks where person=uid and post=pid and kind='sighting';
  else raise exception 'Choose whether you saw this issue';end if;
  return jsonb_build_object('sightings',(select count(*) from owob.marks where post=pid and kind='sighting'));
 elsif op='attend' then
  if p.kind<>'Cleanup' or p.starts is null or p.starts<now() then raise exception 'No upcoming cleanup'; end if;
  delete from owob.attendees where person=uid and post=pid;
  if not found then insert into owob.attendees values(uid,pid);end if;
 elsif op='editPost' then
  if p.author is distinct from uid or p.stage<>'Reported' or msg='' or p.version is distinct from (arg->>'version')::int then raise exception 'Cannot edit this post'; end if;
  delete from owob.marks where post=pid and kind='sighting';
  update owob.posts set message=msg,edited=now(),version=version+1,
  map_pile=map_pile and owob.atlas_point(msg,3) is not null and owob.atlas_point(msg,3)=owob.atlas_point(p.message,3) and coalesce(arg->>'removePin','')<>'yes'
  where id=pid;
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
   delete from owob.marks where post=pid and kind='sighting';
   update owob.posts set crew=null,scheduled=null,kg=null,destination=null where id=pid;
  else raise exception 'Not permitted for this role or stage';end if;
  update owob.posts set stage=new_stage,version=version+1 where id=pid;
  insert into owob.events(post,actor,kind,note) values(pid,uid,new_stage,msg);
  insert into owob.alerts(person,post,info)
   select distinct r,pid,'Issue #'||pid||' · '||new_stage from (select p.author r union select person from owob.marks where post=pid and kind='save') t where r is not null and r<>uid;
 end if;
 return '{}'::jsonb;
end $$;
