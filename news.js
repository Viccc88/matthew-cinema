import * as f from './assets/services.js?v=comments'
export const categories=['Премьеры','Объявления','Кинобар','Акции','Новости','Закулисье']
export const articleLink=id=>'news.html?id='+encodeURIComponent(id)
export const stamp=at=>new Date(at).toLocaleString('ru',{timeZone:'Asia/Yekaterinburg',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})
export const seen=n=>localStorage.getItem('mcRead:'+n.id)===n.revision
let db,items=[],alertData,loaded=false
const listeners=new Set(),cache=new Map()
export function subscribeNews(cb){
 listeners.add(cb)
 if(loaded)cb(items)
 return ()=>listeners.delete(cb)
}
export function photo(n,img,done=src=>{img.src=src},key=n.cover){
 if(!key){done('assets/favicon.svg');return}
 const path='news/'+n.id+'/photos/'+key
 if(!cache.has(path))cache.set(path,f.getDoc(f.doc(db,path)).then(s=>s.data()?.image).catch(()=>null))
 cache.get(path).then(url=>done(url||'assets/favicon.svg'))
}
function badge(){
 const nav=document.querySelector('.news-link')
 const unread=items.filter(n=>!seen(n)).length
 nav.classList.toggle('unread',unread>0)
 nav.setAttribute('aria-label',unread?'Новости, непрочитанных '+unread:'Новости')
}
export function useDatabase(database){db=database}
export function watchNews(database){
 db=database
 let timer,epoch=0
 const records=new Map()
 f.onSnapshot(f.doc(db,'public/alert'),s=>{alertData=s.data();urgent()},()=>{alertData=null;urgent()})
 f.onSnapshot(f.collection(db,'newsIndex'),snap=>{
   const round=++epoch
   async function load(){
     clearTimeout(timer)
     const now=Date.now(),due=snap.docs.filter(d=>d.data().at<=now)
     let next=Math.min(...snap.docs.filter(d=>d.data().at>now).map(d=>d.data().at))
     const results=await Promise.all(due.map(async d=>{
       const old=records.get(d.id)
       if(old?.revision===d.data().revision)return old
       try{
         const n=(await f.getDoc(f.doc(db,'news',d.id))).data()
         if(n?.live&&n.at<=now)return {...n,id:d.id}
       }catch{next=Math.min(next,now+30000)}
     }))
     if(round!==epoch)return
     items=results.filter(Boolean).sort((a,b)=>Number(b.pin)-Number(a.pin)||b.at-a.at)
     records.clear()
     for(const n of items)records.set(n.id,n)
     loaded=true;badge();homeNews()
     listeners.forEach(cb=>cb(items))
     if(Number.isFinite(next))timer=setTimeout(load,Math.min(2147483000,Math.max(1000,next-Date.now()+500)))
   }
   load()
 },()=>{items=[];badge();homeNews();listeners.forEach(cb=>cb([]))})
 window.addEventListener('storage',badge)
}
function urgent(){
 const box=document.querySelector('#urgent')
 if(!box)return
 box.hidden=!alertData?.active
 box.textContent=alertData?.text||''
 box.dataset.tone=alertData?.tone||'red'
 box.setAttribute('role','status')
}
export function cards(root,rows){
 root.replaceChildren()
 for(const n of rows){
   const a=document.createElement('a')
   a.href=articleLink(n.id);a.className='news-card'
   a.innerHTML='<img alt=""><div><small></small><h3></h3><p></p><time></time></div>'
   a.querySelector('small').textContent=(n.pin?'Закреплено · ':'')+n.category
   a.querySelector('h3').textContent=n.title
   a.querySelector('p').textContent=n.lead
   a.querySelector('time').textContent=stamp(n.at)
   a.classList.toggle('unread',!seen(n))
   photo(n,a.firstChild)
   root.append(a)
 }
}
export function homeNews(){
 urgent()
 const box=document.querySelector('#headlines')
 if(!box)return
 box.hidden=!items.length
 box.innerHTML='<div class="row"><h2>Новости кинотеатра</h2><a href="news.html">Все новости →</a></div><div class="news-grid"></div>'
 cards(box.lastChild,items.slice(0,3))
}
export function videoSource(value){
 try{
   const url=new URL(value)
   if(url.protocol!=='https:')return
   const host=url.hostname.replace(/^www\./,''),path=url.pathname
   if(/\.(mp4|webm)$/i.test(path))return ['video',url.href]
   const yt=host==='youtu.be'?path.slice(1):host==='youtube.com'?url.searchParams.get('v')||path.split('/embed/')[1]:null
   if(yt&&/^[\w-]{11}$/.test(yt))return ['iframe','https://www.youtube-nocookie.com/embed/'+yt]
   const rt=path.match(/^\/(?:video|play\/embed)\/([a-f0-9]{32})/)
   if(host==='rutube.ru'&&rt)return ['iframe','https://rutube.ru/play/embed/'+rt[1]]
   const vk=path.match(/^\/video(-?\d+)_(\d+)/)
   if(['vk.com','vkvideo.ru'].includes(host)&&vk)return ['iframe','https://vkvideo.ru/video_ext.php?oid='+vk[1]+'&id='+vk[2]]
 }catch{}
}
export function story(root,n,local={}){
 root.innerHTML='<small></small><h1></h1><p class="lead"></p>'
 root.firstChild.textContent=n.category+' · '+stamp(n.at)
 root.querySelector('h1').textContent=n.title
 root.querySelector('p').textContent=n.lead
 function image(key){
   const img=new Image()
   img.alt=n.title
   if(local[key])img.src=local[key]
   else photo(n,img,undefined,key)
   root.append(img)
 }
 if(n.cover)image(n.cover)
 for(const line of n.body.split('\n')){
   const text=line.trim()
   if(!text)continue
   const pic=text.match(/^\[фото:([0-9a-f-]{36})\]$/)
   if(pic){image(pic[1]);continue}
   const video=text.match(/^\[видео:(.+)\]$/)
   if(video){
     const source=videoSource(video[1])
     if(!source)continue
     const el=document.createElement(source[0])
     el.src=source[1];el.title='Видео';el.allowFullscreen=true
     el.controls=true;el.playsInline=true;el.preload='metadata';el.loading='lazy'
     root.append(el);continue
   }
   const block=document.createElement(text.startsWith('## ')?'h2':text.startsWith('> ')?'blockquote':'p')
   for(const chunk of text.replace(/^(## |>[ ])/,'').split(/(\*\*.+?\*\*|_.+?_)/g)){
     const bold=chunk.startsWith('**')&&chunk.endsWith('**'),italic=chunk.startsWith('_')&&chunk.endsWith('_')
     if(bold||italic){
       const el=document.createElement(bold?'strong':'i')
       el.textContent=bold?chunk.slice(2,-2):chunk.slice(1,-1)
       block.append(el)
     }else block.append(chunk)
   }
   root.append(block)
 }
}
