import {subscribeNews,articleLink,photo} from './news.js'
import {doc,onSnapshot} from './assets/services.js?v=comments'
import {zoomable} from './bar.js?v=news'
import {read,local} from './banners.js?v=news'

export function reel(db,root,films,choose){
 const movies=new Map()
 for(const m of films){
   const id=m.parent??m.id
   if(!movies.has(id)||movies.get(id).closed&&!m.closed)movies.set(id,m)
 }
 const titles=[...movies].sort(([a],[b])=>Number(!!a)-Number(!!b))
 root.innerHTML=`<div class="stage">
 <button class="prev" aria-label="Предыдущий баннер">←</button>
 <button class="next" aria-label="Следующий баннер">→</button></div>
 <div class="pager"></div>`
 const stage=root.firstElementChild,pager=root.lastElementChild
 let slides=[],current=0,timer,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,visible=true,start
 const entries=new Map()
 function tile(key,html){
   const item=document.createElement(key==='short'||key.startsWith('news:')?'a':'div')
   item.className='feature'
   item.innerHTML=html
   stage.prepend(item)
   entries.set(key,item)
   item.key=key
   return item
 }
 function art(item,url){
   for(const img of item.querySelectorAll('img.art'))img.src=url||'assets/poster.svg'
 }
 const short=tile('short','<div class="snow-title"><small>Короткометражный фильм · 8 мин</small><strong>Мой день <i>на ёлке</i></strong><span>▶ &nbsp; Смотреть бесплатно</span><b class="ai-credit"><img src="assets/openai.svg" alt="" width="18" height="18">Создано с помощью ИИ OpenAI</b></div>')
 short.href='vlog.html'
 short.classList.add('winter')
 for(const [id,m] of titles){
   const item=tile('film'+id,`<img class="art haze" alt=""><img class="art focus" alt=""><div class="copy">
    <div class="reel-date"></div><strong></strong><span>К сеансам →</span></div>`)
   item.classList.add('cinema-slide')
   const title=item.querySelector('strong')
   title.textContent=m.title
   if(/^6 комнат в майнкрафте/i.test(m.title)){
     item.classList.add('rooms')
     title.innerHTML='<i>6</i><b>Комнат</b><small>в Майнкрафте</small>'
     const suffix=m.title.slice('6 комнат в майнкрафте'.length).trim()
     if(suffix){
       item.classList.add('finale')
       const sub=document.createElement('em')
       sub.textContent=suffix
       title.append(sub)
     }
   }else if(/^Артем Бреславский,/i.test(m.title)){
     item.classList.add('front')
     title.innerHTML='Артем Бреславский<b>Нет пути на фронт</b>'
   }
   item.querySelector('.reel-date').textContent=new Date(m.date+'T12:00').toLocaleDateString('ru',{day:'numeric',month:'long'})+'  ·  '+m.time
   item.setAttribute('role','button');item.tabIndex=0
   item.setAttribute('aria-label',m.title+' — к сеансам')
   item.onclick=()=>choose(m.date,id)
   item.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();item.click()}}
   item.stop=onSnapshot(doc(db,id?'films/'+id+'/public/poster':'public/poster'),s=>art(item,s.data()?.image),()=>art(item))
 }
 const videoSlide=tile('vic-film','<video muted playsinline poster="assets/vic-cover.jpg" preload="none" src="assets/vic-silent.mp4"></video><img class="bank-mark" alt="Vic Банк" src="assets/vic-brand.svg"><small>Реклама</small>')
 videoSlide.classList.add('spot')
 const video=videoSlide.querySelector('video')
 video.muted=true
 function play(){
   clearTimeout(timer)
   if(paused||!visible||document.hidden){video.pause();return}
   if(slides[current]===videoSlide){
     video.play().catch(()=>{if(slides[current]===videoSlide&&!paused&&visible)timer=setTimeout(()=>move(1),6000)})
   }else timer=setTimeout(()=>move(1),6500)
 }
 function move(step){
   if(!slides.length)return
   current=(current+step+slides.length)%slides.length
   if(slides[current]!==videoSlide){
     video.pause()
     if(video.currentTime)video.currentTime=0
     if(slides[current+1]===videoSlide)video.preload='metadata'
   }
   slides.forEach((item,i)=>{
     let pos=(i-current+slides.length)%slides.length
     if(pos>slides.length/2)pos-=slides.length
     item.style.setProperty('--pos',pos)
     item.inert=pos!==0
     item.style.visibility=Math.abs(pos)>1?'hidden':'visible'
     pager.children[i].setAttribute('aria-pressed',i===current)
     if(Math.abs(pos)<=1)item.load?.()
   })
   play()
 }
 function refresh(){
   const selected=slides[current]
   slides=[...entries.values()]
   current=Math.max(0,slides.indexOf(selected))
   pager.replaceChildren()
   slides.forEach((item,i)=>{
     const dot=document.createElement('button')
     dot.setAttribute('aria-label','Баннер '+(i+1))
     dot.onclick=()=>move(i-current)
     pager.append(dot)
   })
   const pause=document.createElement('button')
   pause.className='toggle'
   function sync(){
     pause.textContent=paused?'▶':'Ⅱ'
     pause.setAttribute('aria-label',paused?'Продолжить показ':'Приостановить показ')
   }
   pause.onclick=()=>{paused=!paused;sync();play()}
   sync();pager.append(pause)
   move(0)
 }
 refresh()
 const stopNews=subscribeNews(news=>{
   for(const [key,item] of entries)if(key.startsWith('news:')){item.remove();entries.delete(key)}
   for(const n of news.filter(n=>n.banner)){
     const a=tile('news:'+n.id,'<img alt="" class="art haze"><img alt="" class="art focus"><div class="copy"><small></small><strong></strong><span>Читать →</span></div>')
     a.classList.add('news-slide')
     a.href=articleLink(n.id)
     a.querySelector('small').textContent=n.category
     a.querySelector('strong').textContent=n.title
     photo(n,a.querySelector('.focus'),src=>art(a,src))
   }
   refresh()
 })
 const ads=onSnapshot(doc(db,'public/banners'),snap=>{
   for(const [key,item] of entries)if(key.startsWith('ad:')){
     item.stop?.();item.remove();entries.delete(key)
   }
   for(const [id,b] of Object.entries(read(snap))){
     if(!b.active||!b.pages.includes('home'))continue
     const item=tile('ad:'+id,'<img class="art haze" alt=""><img class="art creative" alt=""><div class="copy"><small>Реклама</small><strong></strong><span>Увеличить ↗</span></div>')
     item.classList.add('ad-slide')
     item.querySelector('strong').textContent=b.title
     const img=item.querySelector('.creative')
     img.alt=b.title
     zoomable(img)
     item.querySelector('.copy').onclick=()=>img.click()
     item.load=()=>{
       delete item.load
       if(local(id))art(item,'assets/promos/'+id+'.jpeg')
       else item.stop=onSnapshot(doc(db,'bannerImages',id),s=>art(item,s.data()?.image),()=>art(item))
     }
   }
   refresh()
 })
 video.onended=()=>move(1)
 video.onclick=()=>{paused=!video.paused;play();const toggle=pager.querySelector('.toggle');toggle.textContent=paused?'▶':'Ⅱ';toggle.setAttribute('aria-label',paused?'Продолжить показ':'Приостановить показ')}
 stage.querySelector('.prev').onclick=()=>move(-1)
 stage.querySelector('.next').onclick=()=>move(1)
 stage.ontouchstart=e=>{start=e.touches[0].clientX}
 stage.ontouchend=e=>{
   const dx=e.changedTouches[0].clientX-start
   if(Math.abs(dx)>45)move(dx<0?1:-1)
 }
 const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play()})
 observer.observe(root)
 document.addEventListener('visibilitychange',play)
 return ()=>{
   stopNews();ads();observer.disconnect();document.removeEventListener('visibilitychange',play)
   paused=true;clearTimeout(timer);video.pause()
   for(const item of entries.values())item.stop?.()
   root.replaceChildren()
 }
}
