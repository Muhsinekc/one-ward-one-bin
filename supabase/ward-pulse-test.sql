-- Test project only. Fixture changes roll back inside the exception handler.
do $test$
declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();c uuid:=gen_random_uuid();
 w bigint;pid bigint;r jsonb; u uuid;
begin
 begin
 foreach u in array array[a,b,c] loop
  insert into auth.users(id) values(u);insert into auth.sessions(id,user_id) values(u,u);
  perform set_config('request.jwt.claim.sub',u::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',u)::text,true);
  w:=(public.india_network('profile','{"name":"QA","province":"Maharashtra","district":"Pune","council":"Test Council","ward":"QA-15439"}')->>'wardId')::bigint;
 end loop;
 perform set_config('request.jwt.claim.sub',a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',a)::text,true);
perform public.india_network('requestAdmin');
if public.india_network('feed')->>'role'<>'resident' then raise exception 'Self approval';end if;
perform owob.approve_ward(a,w,'QA only');
perform set_config('request.jwt.claim.sub',c::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'session_id',c)::text,true);
 pid:=(public.india_network('publish','{"kind":"Issue","message":"Temporary record"}')->>'id')::bigint;
 begin perform public.india_network('crew',jsonb_build_object('target',b));raise exception 'resident escalation';exception when others then if sqlerrm<>'Ward administrator required' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',a)::text,true);
 perform public.india_network('crew',jsonb_build_object('target',b,'checked','yes'));
 perform set_config('request.jwt.claim.sub',b::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'session_id',b)::text,true);
 perform public.india_network('flag',jsonb_build_object('id',pid,'message','QA flag'));
 begin perform public.india_network('hide',jsonb_build_object('id',pid,'message','QA hide'));raise exception 'crew abuse';exception when others then if sqlerrm<>'Ward administrator required' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',a)::text,true);
 if public.india_network('feed')#>>'{posts,0,reasons,0}' is distinct from 'QA flag' then raise exception 'Missing reason';end if;
 perform public.india_network('hide',jsonb_build_object('id',pid,'message','QA hide'));
 perform set_config('request.jwt.claim.sub',c::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'session_id',c)::text,true);
 if jsonb_array_length(public.india_network('feed')->'posts')<>0 then raise exception 'Hidden leaked';end if;
 perform set_config('request.jwt.claim.sub',a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',a)::text,true);
 perform public.india_network('restore',jsonb_build_object('id',pid,'message','QA restore'));
 perform public.india_network('comment',jsonb_build_object('id',pid,'message','test'));
 perform public.india_network('assign',jsonb_build_object('id',pid,'crew',b,'scheduled',now()+interval '1 day','version',0));
 perform set_config('request.jwt.claim.sub',b::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'session_id',b)::text,true);
 if not exists(select from public.ward_signal where person=b) then raise exception 'No signal';end if;
 perform public.ward_pulse('share',w,18.52555,73.85555,pid);
 if public.ward_pulse('trucks',w)#>>'{0,lat}' is distinct from '18.526' then raise exception 'Position';end if;
 perform public.india_network('save',jsonb_build_object('id',pid));
 perform public.india_network('like',jsonb_build_object('id',pid));
 perform public.india_network('follow',jsonb_build_object('id',pid));
 perform public.india_network('collect',jsonb_build_object('id',pid,'version',1,'kg',5,'destination','Test sorting site'));
 perform set_config('request.jwt.claim.sub',a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',a)::text,true);
 if public.ward_pulse('trucks',w)<>'[]' then raise exception 'Location retained';end if;
 begin perform public.ward_pulse('share',w,18,73,pid);raise exception 'Invalid access';exception when others then if sqlerrm not like 'Active crew%' then raise;end if;end;
 perform public.india_network('verify',jsonb_build_object('id',pid,'version',2,'message','Receipt checked'));
 r:=public.india_network('feed');
 if r#>>'{posts,0,stage}' is distinct from 'Verified' or r#>>'{posts,0,likes}' is distinct from '1' then raise exception 'Bad result';end if;
 for i in 1..4 loop perform public.india_network('publish','{"kind":"Issue","message":"QA"}');end loop;
 if not exists(select from jsonb_array_elements(public.ward_pulse('scores',w)) el where (el->>'id')::bigint=w and el->>'score'='20') then raise exception 'Bad score';end if;
 perform public.india_network('reopen',jsonb_build_object('id',pid,'version',3,'message','test'));
 perform set_config('request.jwt.claim.sub',c::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'session_id',c)::text,true);
 perform public.india_network('profile','{"name":"QA","province":"Gujarat","district":"Pune","council":"Test Council","ward":"QA-15439"}');
 if jsonb_array_length(public.india_network('feed')->'posts')<>0 then raise exception 'cross ward';end if;
 raise exception 'rollback_fixture' using errcode='P0004';
 exception when sqlstate 'P0004' then if sqlerrm<>'rollback_fixture' then raise;end if;
 end;
end $test$;
select (select count(*) from owob.wards) wards, (select count(*) from owob.posts) posts, has_function_privilege('anon','public.india_network(text,jsonb)','EXECUTE') anon_access;
