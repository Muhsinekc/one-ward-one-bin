create index on owob.alerts(post);
create index on owob.events(actor);
create index on owob.people(home);
create index on owob.posts(author);
alter function public.ward_pickups(text,text,text,int,text,text) set schema ward_private;
grant usage on schema ward_private to anon;
create function public.ward_pickups(access_token text,area text,local_body text,ward_no int,reporter text default null,update_to text default null)
returns jsonb language sql security invoker set search_path='' as $$
select ward_private.ward_pickups(access_token,area,local_body,ward_no,reporter,update_to)
$$;
revoke all on function public.ward_pickups(text,text,text,int,text,text) from public,authenticated;
grant execute on function public.ward_pickups(text,text,text,int,text,text) to anon;
