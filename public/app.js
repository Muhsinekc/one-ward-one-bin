const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const icon=name=>'<i data-lucide="'+name+'"></i>'
const icons=()=>lucide.createIcons()
const avatar=name=>'<span class="avatar">'+esc(name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase())+'</span>'
const modal=$('#modal')
const kinds={Cleanup:'leaf',Issue:'flag',Idea:'lightbulb',Discussion:'messages-square'}
const views={Community:'house','My ward':'map-pin','Issue tracker':'flag',Saved:'bookmark','My posts':'user-round',Hidden:'eye-off'}
modal.addEventListener("close",()=>{if(!modal.open)modal.replaceChildren()})
let posts=[],user=null,view='Community',tab='All posts',opened=new Set(),timer
async function api(route,body){
 const opts=body instanceof FormData?{method:'POST',body}:body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}
 const r=await fetch('/api/'+route,opts)
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Could not complete that request.')
 return data
}
function notice(msg){
 clearTimeout(timer)
 $('#notice').textContent=msg
 $('#notice').hidden=false
 timer=setTimeout(()=>$('#notice').hidden=true,3500)
}
async function refresh(){
 const data=await api('feed')
 posts=data.posts
 user=data.user
 render()
}
function time(t){
 const mins=Math.floor((Date.now()-t)/60000)
 return mins<1?'Just now':mins<60?mins+'m ago':mins<1440?Math.floor(mins/60)+'h ago':Math.floor(mins/1440)+'d ago'
}
function media(p){
 if(!p.media)return ''
 return /\.(mp4|webm)$/.test(p.media)?`<video class="media" controls preload="metadata" playsinline src="${p.media}"></video>`:
 `<img class="media" alt="${p.demo?'Illustrative canal cleanup in Kerala':'Community photo from '+esc(p.ward)}" src="${p.media}" data-do="photo" tabindex="0" role="button">`
}
function article(p){
 const marked=a=>p.marks.includes(a)?'picked':''
 return `<article class="card" id="post-${p.id}" data-id="${p.id}">
 <div class="line"><div class="author">${avatar(p.name)}
 <div><strong>${esc(p.name)}</strong><div class="meta">${icon('map-pin')}${esc(p.ward)} · ${time(p.created)}${p.demo?' · Sample':''}</div></div></div>
 <div class="row"><span class="badge ${p.kind}">${icon(kinds[p.kind])}${p.kind}</span>
 <button data-do="more" aria-label="Post options">${icon('ellipsis')}</button></div></div>
 <p>${esc(p.body)}</p>
 ${media(p)}
 ${p.status?`<div class="line"><p class="meta">Resident update · ${p.status}</p>${p.mine?'<button class="quiet" data-do="status">Update status</button>':''}</div>`:''}
 <div class="actions">
 <button data-do="like" class="${marked('like')}" aria-label="Like" aria-pressed="${!!marked('like')}">${icon('heart')}${p.likes}</button>
 <button data-do="comments" aria-label="Comments">${icon('message-circle')}${p.comments.length}<span class="word">Comments</span></button>
 <button data-do="share">${icon('share-2')} Share</button>
 <button data-do="save" class="${marked('save')}" aria-label="Save" aria-pressed="${!!marked('save')}">${icon('bookmark')}<span class="word">${marked('save')?'Saved':'Save'}</span></button>
 </div>
 ${opened.has(p.id)?`<div class="comments">${p.comments.map(c=>'<p><strong>'+esc(c.name)+'</strong> '+esc(c.body)+'</p>').join('')}
 <form class="row" data-comment="${p.id}"><input aria-label="Comment" name="body" maxlength="500" placeholder="Add a comment…" required><button class="primary">Send</button></form></div>`:''}
 </article>`
}
function render(){
 $('#account').innerHTML=user?`<button data-do="profile">${avatar(user.name)}${esc(user.name.split(' ')[0])}${icon('chevron-down')}</button>`:
 '<button data-do="login">Log in</button><button class="lime" data-do="join">Join community</button>'
 $('#nav').innerHTML=Object.entries(views).map(([name,i])=>`<button class="${name===view?'chosen':''}" data-view="${name}">${icon(i)}${name}</button>`).join('')+
 '<hr><button data-do="report">'+icon('circle-alert')+'Report an issue</button><button data-do="about">'+icon('info')+'About the pilot</button><small>One Ward One Bin<br>Kerala · Local preview</small>'
 $('#title').textContent=view
 const tabs=view==='Issue tracker'?['All posts','Reported','In progress','Resolved']:['All posts','Videos','Cleanup','Issue','Idea','Discussion']
 $('#tabs').innerHTML=tabs.map(t=>`<button class="${tab===t?'active':''}" data-tab="${t}">${t==='Issue'?'Issues':t==='Idea'?'Ideas':t==='Cleanup'?'Cleanups':t==='Discussion'?'Discussions':t}</button>`).join('')
 const q=$('#search').value.trim().toLowerCase()
 const visible=posts.filter(p=>p.marks.includes('hide')===(view==='Hidden'))
 const found=visible.filter(p=>({
 'Community':true,'Issue tracker':p.kind==='Issue','My posts':p.mine,'My ward':p.ward.toLowerCase()===user?.ward.toLowerCase(),Saved:p.marks.includes('save'),Hidden:true
 })[view]&&(tab==='All posts'||tab===p.kind||tab===p.status||(tab==='Videos'&&/\.(webm|mp4)$/.test(p.media)))&&[p.body,p.name,p.ward,p.kind].join(' ').toLowerCase().includes(q))
 $('#feed').innerHTML=(view==='My ward'?'<p class="side">'+esc(user.ward)+'</p>':'')+ (found.map(article).join('')||`<div class="card empty"><h2>No posts here yet</h2><p>${q?'Try a different search.':tab==='Videos'?'Share an MP4 or WebM video from your area.':'Browse the community or share a local update.'}</p><button data-view="Community" class="primary">Show all posts</button></div>`)
 $('#stats').innerHTML=[['messages-square','Posts',posts.length],['flag','Open issues',posts.filter(p=>p.status&&p.status!=='Resolved').length],['circle-check','Resolved',posts.filter(p=>p.status==='Resolved').length]].map(([i,label,n])=>`<div class="line">${icon(i)}${label}<b>${n}</b></div>`).join('')
 $('#topics').innerHTML=Object.keys(kinds).map(k=>`<button data-topic="${k}">#${k}</button>`).join('')
 icons()
}
function go(v,t='All posts'){
 if(!user&&!['Community','Issue tracker'].includes(v))return auth(false)
 view=v;tab=t;$('#search').value=''
 history.replaceState(null,'','/')
 render();window.scrollTo(0,0)
}
function popup(title,html){
 modal.innerHTML=`<div class="line"><h2>${esc(title)}</h2><button data-do="close" aria-label="Close">${icon('x')}</button></div>${html}<div role="alert" id="error"></div>`
 icons()
 if(!modal.open)modal.showModal()
}
const input=(label,name,type='text',max=90,value='')=>`<label>${label}<input name="${name}" type="${type}" maxlength="${max}" required value="${esc(value)}"></label>`
function auth(register){
 popup(register?'Join the community':'Welcome back',`<form data-form="${register?'join':'login'}">
 <small>Local pilot account. Use a test email and a unique password.</small>
 ${register?input('Display name','name','text',48)+input('Ward or locality','ward'):''}
 ${input('Email','email','email',180)}${input('Password · 8+ characters','password','password',128)}
 <button class="primary">${register?'Create account':'Log in'}</button>
 <button type="button" class="quiet" data-do="${register?'login':'join'}">${register?'Already registered? Log in':'New here? Join the community'}</button></form>`)
}
function compose(issue){
 popup(issue?'Report an issue':'Create post',`<form data-form="post">
 <label>Post type<select name="kind">${['Discussion','Cleanup','Idea','Issue'].map(k=>'<option '+(k===(issue?'Issue':tab)?'selected':'')+'>'+k+'</option>').join('')}</select></label>
 ${input('Ward or locality','ward','text',90,user.ward)}
 <label>Message<textarea required rows="4" name="body" maxlength="1500" placeholder="What’s happening in your area?"></textarea></label>
 <label>Photo or video · up to 30 MB<input type="file" name="media" accept="image/jpeg,image/png,video/mp4,video/webm"></label>
 <small>Visible to everyone on this server. Avoid private addresses, faces and identifying details. Reports stay here and are not sent to officials.</small>
 <button class="primary">Publish</button></form>`)
}
async function act(b){
 if(b.dataset.view)return go(b.dataset.view)
 if(b.dataset.tab){tab=b.dataset.tab;render();return}
 if(b.dataset.topic)return go('Community',b.dataset.topic)
 const a=b.dataset.do,p=posts.find(x=>x.id===Number(b.closest('[data-id]')?.dataset.id))
 if(a==='close')return modal.close()
 if(a==='join'||a==='login')return auth(a==='join')
 if(a==='about')return popup('About the pilot','<p>One Ward One Bin is a place for Kerala residents to share ideas, organise cleanups and track local waste issues.</p><p>Sample posts and the AI-generated cleanup image are illustrative. Resident updates are unverified. This local pilot has no connection to official complaint systems.</p><p>Only share media you have permission to publish. Location metadata is not removed.</p>')
 if(a==='comments'){opened.has(p.id)?opened.delete(p.id):opened.add(p.id);render();return}
 if(a==='photo')return popup(p.ward,media(p))
 if(a==='share'){await navigator.clipboard.writeText(location.origin+'/#post-'+p.id);return notice('Link copied · works on this local server')}
 if(!user)return auth(false)
 if(a==='profile')return popup(user.name,'<p>'+esc(user.ward)+'</p><button data-do="logout" class="deep">Log out</button>')
 if(a==='logout'){await api('logout',{});modal.close();view='Community';tab='All posts';opened.clear();return refresh()}
 if(a==='post'||a==='report')return compose(a==='report')
 if(a==='more')return popup('Post options',`<div class="row" data-id="${p.id}"><button class="quiet" data-do="hide">${p.marks.includes('hide')?'Unhide':'Hide'} post</button>${p.mine?'<button class="quiet" data-do="confirm">Delete post</button>':''}</div>`)
 if(a==='confirm')return popup('Delete this post?',`<p>Its media and comments will also be removed.</p><div data-id="${p.id}"><button class="deep" data-do="delete">Delete permanently</button></div>`)
 if(a==='status')return popup('Resident update',`<form data-form="status" data-id="${p.id}"><select name="body" aria-label="Issue status">${['Reported','In progress','Resolved'].map(s=>'<option '+(s===p.status?'selected':'')+'>'+s+'</option>').join('')}</select><button class="primary">Update status</button></form>`)
 if(['delete','like','save','hide'].includes(a)){
  await api('posts/'+p.id,{action:a})
  modal.close();await refresh()
 }
}
function fail(e){
 if(modal.open)$('#error').textContent=e.message
 else notice(e.message)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do],[data-tab],[data-view],[data-topic]')
 if(b)act(b).catch(fail)
})
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('img'))e.target.click()})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,d=new FormData(f),a=f.dataset.form,b=f.querySelector('button')
 b.disabled=true
 try{
  if(f.dataset.comment){
   if(!user)return auth(false)
   await api('posts/'+f.dataset.comment,{action:'comment',body:d.get('body')})
  }else if(a==='post'){
   if(!d.get('media').size)d.delete('media')
   await api('posts',d);view='Community';tab='All posts';$('#search').value='';window.scrollTo(0,0)
  }else if(a==='status')await api('posts/'+f.dataset.id,{action:'status',body:d.get('body')})
  else await api('auth',{...Object.fromEntries(d),register:a==='join'})
  modal.close();await refresh()
  if(a==='post')notice('Published to the community')
 }catch(e){fail(e)}finally{b.disabled=false}
})
$('#search').oninput=render
function linked(){if(/^#post-\d+$/.test(location.hash))document.getElementById(location.hash.slice(1))?.scrollIntoView()}
refresh().then(linked).catch(fail)
window.onhashchange=linked
