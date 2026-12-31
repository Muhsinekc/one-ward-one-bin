import sys,pathlib,json,collections,re,zipfile,math
import duckdb
root=pathlib.Path(sys.argv[1])
conn=duckdb.connect(config={'threads':3})
for name in ['states','districts','pri_local_body_wards','urban_local_body_wards','gp_mapping','statewise_ulbs_coverage','urban_local_bodies']:
 conn.read_parquet(str(root/(name+'.parquet'))).create_view(name)
def data(query):return conn.execute(query).fetchall()

# Only administrative names, numbers and approximate viewport centres. No contacts or polygons.
out=pathlib.Path('docs/places')
out.mkdir(exist_ok=True)
def save(name,x):
 (out/(str(name)+'.json')).write_text(json.dumps(x,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf8')
def norm(n):return re.sub('[^a-z0-9]','',str(n).lower())
def clean(x):return ' '.join((x or '').split())
def bounds(polys):
 pts=[p for poly in polys for ring in poly for p in ring]
 y,x=zip(*[(p[1],p[0]) for p in pts])
 return [round((max(y)+min(y))/2,4),round((max(x)+min(x))/2,4)]
centres={}
with zipfile.ZipFile(root/'kerala-dir.zip') as z:
 for f in z.namelist():
  if not f.endswith('.geojson'):continue
  for feat in json.load(z.open(f))['features']:
   p=feat['properties']
   if not feat.get('geometry') or not p.get('name'):continue
   key=(norm(p.get('DistName')),norm(p['name']),norm(p.get('Ward Eng','')))
   centres[key]=bounds(feat['geometry']['coordinates'])
def compact(a):
 seq=sorted(a,key=lambda n:(int(n) if n.isdecimal() else 999999,n))
 if seq and all(str(i)==n for i,n in enumerate(seq,1)):return len(seq)
 return seq
# A body is counted only once. Prefer the most frequent district in the LGD coverage mapping.
conn.execute("""create view link as
 select local_body_code, district_code from
 (select local_body_code,district_code,count(*) n from
 (select local_body_code,district_code from gp_mapping union all select local_body_code,district_code from statewise_ulbs_coverage)
 where district_code<>'' group by 1,2)
 qualify row_number() over (partition by local_body_code order by n desc,district_code)=1""")
bodies=collections.defaultdict(list)
q="""with all_wards as (
select state_code,local_body_code,local_body_name,'P' typ,ward_number,ward_name
from pri_local_body_wards where lower(local_body_type_name) in ('gram panchayat','grama panchayat','village panchayat','gaon panchayat','halqa panchayat')
union all
select w.state_code,w.local_body_code,w.local_body_name,if(u.local_body_type_code='4','C','M'),w.ward_number,w.ward_name
from urban_local_body_wards w left join urban_local_bodies u on w.local_body_code=u.local_body_code)
select d.district_code,d.district_name,a.state_code,a.local_body_code,a.local_body_name,a.typ,
list(a.ward_number order by a.ward_number),list(if(a.state_code='32',a.ward_name,'') order by a.ward_number)
from all_wards a join link b using(local_body_code) join districts d on b.district_code=d.district_code and a.state_code=d.state_code
where length(trim(a.ward_number)) between 1 and 20 and length(trim(a.local_body_name)) between 2 and 64
group by 1,2,3,4,5,6 order by 1,lower(a.local_body_name),a.local_body_code"""
for d,district,state,code,name,typ,nums,names in data(q):
 name=clean(name)
 ward={clean(n):clean(w) for n,w in zip(nums,names) if clean(n)}
 item=[name,typ,compact(ward),code]
 if state=='32':
  loc=(norm(district),norm(name))
  details={}
  for n,label in ward.items():
   label=re.sub(r'(?i)\s*-?\s*ward no[. ]*\d+$','',label).strip()
   pt=centres.get((*loc,norm(label))) if label else None
   details[n]=[label]+(pt or [])
  item.extend([centres.get((*loc,'')),details])
 bodies[d].append(item)
idx={}
scopes=0
for d,s,state,district in data('select district_code,state_code,state_name,district_name from districts order by district_name'):
 if s=='38':state='Dadra and Nagar Haveli and Daman and Diu'
 state=state.replace(' And ',' and ').replace(' Of ',' of ')
 rows=bodies[d]
 counts=collections.Counter(norm(x[0]) for x in rows)
 for row in rows:
  if counts[norm(row[0])]>1:row[0]=row[0][:48]+' ('+str(row[3])+')'
 total=sum(r[2] if isinstance(r[2],int) else len(r[2]) for r in rows)
 scopes+=total
 if rows:save(d,rows)
 idx.setdefault(state,[]).append([d,clean(district),len(rows),total])
save('index',idx)
print(len(idx),sum(len(x) for x in idx.values()),sum(len(x) for x in bodies.values()),scopes)
print('Kerala',idx.get('Kerala'))
print('sample', [x[:5] for x in bodies['470']][:2])
print('matched centres',sum(1 for group in bodies.values() for r in group if len(r)>4 for val in r[5].values() if len(val)>1))
