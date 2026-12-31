-- Rehearse the public projection with synthetic records, rolling back all fixtures.
do $test$
declare
 u uuid:=gen_random_uuid(); place text:='QA '||left(u::text,8);
 w bigint; pid bigint; result jsonb; bag jsonb;
begin
 begin
  insert into auth.users(id) values(u);
  insert into auth.sessions(id,user_id) values(u,u);
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',u)::text,true);
  w:=(public.india_network('profile',jsonb_build_object('name','Private resident','province','Kerala','district','Test district','council',place,'ward','4'))->>'wardId')::bigint;
  perform public.india_network('publish',jsonb_build_object('kind','Issue','message',E'Not public\n📍 11.23000,75.82600'));
  if exists(select from jsonb_array_elements(public.waste_overview()) j where j->>'council'=place) then raise exception 'A private issue leaked';end if;
  begin
   perform public.india_network('publish','{"kind":"Issue","message":"Missing pin","mapPile":"yes"}');
   raise exception 'Missing pin accepted';
  exception when others then if sqlerrm not like 'Add a description%' then raise;end if;end;
  for idx in 1..2 loop
   pid:=(public.india_network('publish',jsonb_build_object('kind','Issue','mapPile','yes','message',E'Test rubbish near market\n📍 11.23924,75.82164'))->>'id')::bigint;
  end loop;
  perform public.india_network('requestAdmin');
  perform owob.approve_ward(u,w,'QA only');
  perform public.india_network('resource',jsonb_build_object('kind','Bin','title','Sample bin','message',E'Test details\n📍 11.20000,75.82000'));
  perform public.india_network('resource','{"kind":"Bin","title":"Test no pin","message":"Inventory only"}');
  select j into result from jsonb_array_elements(public.waste_overview()) j where j->>'council'=place;
  if jsonb_array_length(result->'bins') is distinct from 2 or jsonb_array_length(result->'piles') is distinct from 1 or result#>>'{piles,0,n}' is distinct from '2' then raise exception 'Inventory or duplicate error';end if;
  if (result#>>'{piles,0,pin,0}')::numeric is distinct from 11.239 or result::text like '%Private resident%' or result::text like '%Test rubbish%' or result::text like '%Test details%' or result::text like '%11.23924%' then raise exception 'Excess data';end if;
  update owob.posts set hidden=true where area=w and id<>pid;
  update owob.posts set stage='Collected' where id=pid;
  select j into bag from jsonb_array_elements(public.waste_overview()) j where j->>'council'=place;
  if bag->'piles' is distinct from '[]'::jsonb then raise exception 'Unpublished issue leaked';end if;
  if not public.withdraw_map_pin(pid) then raise exception 'Withdraw operation failed';end if;
  if exists(select from owob.posts where id=pid and (map_pile or stage<>'Collected')) then raise exception 'Consent withdrawal failed';end if;
  if public.withdraw_map_pin(pid) then raise exception 'Expected idempotent withdrawal';end if;
  raise exception 'rollback_fixture' using errcode='P0004';
 exception when sqlstate 'P0004' then if sqlerrm<>'rollback_fixture' then raise;end if;
 end;
end $test$;
select has_function_privilege('anon','public.waste_overview()','execute') as aggregate_available,
 has_function_privilege('anon','public.withdraw_map_pin(bigint)','execute') as anonymous_withdrawal,
 has_table_privilege('anon','owob.posts','select') as reads_private_posts,
 has_table_privilege('anon','owob.resources','select') as reads_private_resources;
