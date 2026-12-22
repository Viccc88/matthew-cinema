import {reel} from './reel.js?v=news'
import * as f from './cinema.js?v=news'
import {filmPage,closeFilm} from './film.js?v=news'
import {closeBanners} from './banners.js?v=news'
import {collection,doc} from './assets/services.js?v=comments'
const stops=[],live=[]
export function closeSchedule(){
 stops.splice(0).forEach(fn=>fn())
 live.splice(0).forEach(fn=>fn())
}
const fmt=(date,opts)=>new Date(date+'T12:00').toLocaleDateString('ru',opts)
function localDay(offset){
 const d=new Date()
 d.setDate(d.getDate()+offset)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export function schedule(db,auth,venue,promo){
 const root=document.querySelector('#schedule-grid')
 let stopReel
 stops.push(()=>stopReel?.())
 root.innerHTML=`<section class="reel" aria-label="Афиша и реклама"></section><aside id="urgent" hidden></aside><div class="date-head"><h1 id="schedule">Расписание сеансов</h1>
 <label class="calendar" title="Выбрать дату"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 11h18"/></svg><input aria-label="Выбрать дату" type="date"></label></div>
 <div class="date-row"><button aria-label="Предыдущие даты">←</button><div class="date-strip"></div><button aria-label="Следующие даты">→</button></div>
 <div class="lineup">Загружаем расписание…</div>`
 const strip=root.querySelector('.date-strip'),lineup=root.querySelector('.lineup'),picker=root.querySelector('input')
 const arrows=root.querySelectorAll('.date-row>button')
 let first,others,all=[],date='',last=''
 const reviewMode=location.hash==='#reviews'
 function scrolling(){
   arrows[0].hidden=strip.scrollLeft<2
   arrows[1].hidden=strip.scrollWidth-strip.clientWidth-strip.scrollLeft<2
 }
 strip.onscroll=scrolling
 const resize=new ResizeObserver(scrolling)
 resize.observe(strip)
 stops.push(()=>resize.disconnect())
 arrows.forEach((b,i)=>b.onclick=()=>strip.scrollBy({left:(i?1:-1)*strip.clientWidth*.8,behavior:'smooth'}))
 picker.onclick=()=>{try{picker.showPicker()}catch{}}
 picker.onchange=()=>{if(picker.value)select(picker.value)}
 function select(day){
   date=day;picker.value=date;sessionStorage.mcDay=date
   for(const tab of strip.children){
     const active=tab.dataset.day===date
     tab.setAttribute('aria-pressed',active)
     if(active)strip.scrollLeft=tab.offsetLeft-strip.offsetLeft-Math.max(0,(strip.clientWidth-tab.offsetWidth)/2)
   }
   scrolling()
   closeFilm();closeBanners();live.splice(0).forEach(fn=>fn())
   lineup.replaceChildren()
   const groups=new Map()
   for(const m of all.filter(m=>m.date===date)){
     const id=m.parent??m.id
     if(!groups.has(id))groups.set(id,[])
     groups.get(id).push(m)
   }
   if(!groups.size){
     lineup.textContent='На '+fmt(date,{day:'numeric',month:'long',year:'numeric'})+' сеансов нет.'
     return
   }
   for(const [id,sessions] of groups){
     const row=document.createElement('section')
     row.dataset.movie=id
     row.className='movie listing'
     row.innerHTML=`<img class="poster" src="assets/poster.svg" alt=""><div class="times-content"><h2></h2><small>Все места, включая VIP, бесплатные</small>
       <div class="times"></div><details class="film-reviews"><summary>Рецензии зрителей</summary><div></div></details></div>`
     row.querySelector('h2').textContent=sessions[0].title
     row.querySelector('img').alt='Постер фильма «'+sessions[0].title+'»'
     const times=row.querySelector('.times')
     for(const m of sessions){
       const b=document.createElement('button')
       b.className='show'
       b.innerHTML='<b></b><span>Зал 1</span><small></small>'
       b.querySelector('b').textContent=m.time
       b.disabled=!!m.closed
       b.querySelector('small').textContent=m.closed?'Продажи закрыты':'Бесплатно'
       b.onclick=()=>{location.href=f.url('./#seats',m.id)}
       times.append(b)
       if(!m.closed)live.push(f.onSnapshot(collection(db,m.id?'films/'+m.id+'/sold':'sold'),snap=>{
         const n=8-snap.docs.length
         b.disabled=n<=0
         b.querySelector('small').textContent=n<=0?'Мест нет':'Свободно '+n+' из 8'
       }))
     }
     lineup.append(row)
     const focus=reviewMode&&sessions.some(s=>s.id===f.filmId)
     filmPage(db,auth,row,id,sessions[0].id,focus)
   }
   promo('home')
 }
 function draw(){
   if(!first||!others)return
   const complete=f.combine(first,others)
   all=complete.filter(s=>s.active)
   const sig=JSON.stringify(all)
   if(sig===last)return
   last=sig
   stopReel?.()
   const rail=root.querySelector('.reel')
   rail.hidden=false
   stopReel=reel(db,rail,all,(date,id)=>{
     select(date)
     const row=[...lineup.children].find(r=>r.dataset.movie===id)
     row?.scrollIntoView({block:'center',behavior:'smooth'})
   })
   const days=[...new Set(all.map(m=>m.date))]
   strip.replaceChildren()
   for(const day of days){
     const tab=document.createElement('button')
     tab.dataset.day=day
     tab.className='day'
     tab.innerHTML='<b></b><span></span>'
     tab.querySelector('b').textContent=day===localDay(0)?'Сегодня':day===localDay(1)?'Завтра':fmt(day,{weekday:'long'})
     tab.querySelector('span').textContent=fmt(day,{day:'numeric',month:'long',...(day.slice(0,4)!==localDay(0).slice(0,4)?{year:'numeric'}:{})})
     tab.onclick=()=>select(day)
     strip.append(tab)
   }
   if(!days.length){
     closeFilm();closeBanners();live.splice(0).forEach(fn=>fn())
     lineup.textContent='В расписании пока нет сеансов.';scrolling();return
   }
   const direct=(reviewMode||f.filmId)?all.find(s=>s.id===f.filmId)?.date:null
   const preferred=date||direct||sessionStorage.mcDay
   select(days.includes(preferred)?preferred:days.find(d=>d>=localDay(0))||days[0])
 }
 const error=()=>lineup.textContent='Расписание недоступно. Обновите страницу.'
 stops.push(f.onSnapshot(f.screening(db,''),s=>{first=s;draw()},error))
 stops.push(f.onSnapshot(collection(db,'films'),s=>{others=s;draw()},error))
}
