const film='6 комнат в майнкрафте'
const $=q=>document.querySelector(q)
const main=$('main')
const prefix='matthew-cinema:v1:'+location.pathname.replace(/[^/]*$/,'')
const draftKey=prefix+'draft'
const orders=()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix+'order:')).map(k=>JSON.parse(localStorage[k])).sort((a,b)=>b.created-a.created)
const shows=schedule.flatMap(({date,shows})=>shows.map(([time,price,busy])=>({date,time,price,busy,hall,film,key:date+'T'+time})))
const format=(date,opts={day:'numeric',month:'long'})=>new Date(date+'T12:00').toLocaleDateString('ru',opts)
const money=n=>n+' ₽'
const occupied=s=>new Set([...s.busy,...orders().filter(o=>o.key===s.key).flatMap(o=>o.items.map(i=>i.n))])
const label=i=>'Ряд '+i.row+' · Место '+i.n+(i.vip?' VIP':'')
const details=s=>format(s.date,{day:'numeric',month:'long',year:'numeric'})+' · '+s.time+' · '+s.hall
let date=schedule[0].date
const arrow='<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 10h16m-7-7 7 7-7 7"/></svg>'
function home(){
 main.innerHTML=`<section class="hero"><canvas width="400" height="160" aria-hidden="true"></canvas>
 <div class="wrap feature"><div><div class="tag">Сейчас в кино</div>
 <h1>6 комнат<br>в майнкрафте</h1>
 <a class="primary" href="#schedule">Выбрать сеанс <span>↓</span></a></div>
 <img class="poster" src="assets/poster.svg" alt="Постер фильма «${film}»"></div></section>
 <section class="wrap" id="schedule"><h2>Расписание</h2><div class="days"></div><div class="shows"></div></section>`
 landscape($('canvas'))
 function times(){
   $('.days').innerHTML=schedule.map(d=>`<button aria-pressed="${d.date===date}">${format(d.date)}<small>${format(d.date,{weekday:'short'})}</small></button>`).join('')
   document.querySelectorAll('.days button').forEach((b,i)=>b.onclick=()=>{date=schedule[i].date;times()})
   $('.shows').innerHTML=shows.filter(s=>s.date===date).map(s=>`<button data-key="${s.key}" ${occupied(s).size>=seats.length?'disabled':''}><b>${s.time}</b><small>${hall}</small><strong>${occupied(s).size>=seats.length?'Продано':money(s.price)}</strong>${arrow}</button>`).join('')
   document.querySelectorAll('.shows button').forEach(b=>b.onclick=()=>{
     sessionStorage[draftKey]=JSON.stringify({key:b.dataset.key,chosen:[],id:crypto.randomUUID().slice(0,12).toUpperCase()})
     location.hash='seats'
   })
 }
 times()
 if(location.hash==='#schedule')$('#schedule').scrollIntoView()
}
function checkout(pay){
 const d=JSON.parse(sessionStorage[draftKey]||'null')
 const s=shows.find(v=>v.key===d?.key)
 if(!s)return location.replace('./#schedule')
 const orderKey=prefix+'order:'+d.id
 const receipt=()=>location.replace('tickets.html#'+d.id)
 if(localStorage[orderKey])return receipt()
 date=s.date
 const busy=occupied(s)
 d.chosen=d.chosen.filter(n=>!busy.has(n))
 const items=()=>seats.filter(i=>d.chosen.includes(i.n))
 if(pay&&!items().length)return location.replace('#seats')
 main.innerHTML=`<section class="wrap step"><a href="#${pay?'seats':'schedule'}">← ${pay?'Изменить места':'К расписанию'}</a>
 <h2>${pay?'Ваш заказ':'Выбор мест'}</h2><h3>${film}</h3><p>${details(s)} · ${money(s.price)} за место</p>
 ${pay?'':`<div class="grid"><div class="panel">
 <div class="map"><div class="screen">ЭКРАН</div><div class="entry">Вход →</div><div class="table"></div>
 ${seats.map(i=>`<button class="seat" data-n="${i.n}" aria-label="${label(i)}" style="left:${i.x}%;top:${i.y}%;rotate:${i.angle||0}deg" ${busy.has(i.n)?'disabled':''}>${i.n}</button>`).join('')}
 </div><center>VIP</center><div class="legend"><span>Свободно</span><span>Занято</span><span>Выбрано</span></div></div>
 <aside><a href="assets/hall.png" target="_blank"><img src="assets/hall.png" alt="Исходный план зала">Открыть план зала ↗</a></aside></div>`}
 <div class="summary panel" aria-live="polite"></div>
 ${pay?`<h3>Способ оплаты</h3><p>Демонстрационная оплата без списания денег</p><div class="methods"><a class="panel" href="vic.html">Vic Банк ${arrow}</a><button class="primary" id="aura">Aura Pay ${arrow}</button></div>`:''}</section>`
 function update(){
   sessionStorage[draftKey]=JSON.stringify(d)
   document.querySelectorAll('.seat').forEach(b=>b.setAttribute('aria-pressed',d.chosen.includes(+b.dataset.n)))
   $('.summary').innerHTML=`<div>${items().map(label).join('<br>')||'Выберите места на схеме'}</div><b>Итого ${money(items().length*s.price)}</b>${pay?'':d.chosen.length?'<a class="primary" href="#pay">К оплате →</a>':''}`
 }
 update()
 document.querySelectorAll('.seat').forEach(b=>b.onclick=()=>{
   const n=+b.dataset.n
   d.chosen=d.chosen.includes(n)?d.chosen.filter(v=>v!==n):[...d.chosen,n]
   update()
 })
 if(pay)$('#aura').onclick=async e=>{
   e.currentTarget.disabled=true
   function buy(){
     if(localStorage[orderKey])return receipt()
     if(items().some(i=>occupied(s).has(i.n))){
       alert('Часть мест уже занята. Проверьте выбор.')
       return location.replace('#seats')
     }
     try{
       localStorage[orderKey]=JSON.stringify({...s,id:d.id,created:Date.now(),items:items(),total:s.price*items().length})
     }catch{
       alert('Не удалось сохранить билеты. Проверьте доступ к хранилищу браузера.')
       return checkout(true)
     }
     main.innerHTML='<section class="panel bank" role="status"><h2>Оплата прошла</h2></section>'
     setTimeout(receipt,1100)
   }
   if(navigator.locks)await navigator.locks.request(prefix,buy)
   else buy()
 }
}
function tickets(){
 const list=orders().filter(o=>!location.hash||o.id===location.hash.slice(1))
 main.innerHTML=`<section class="wrap step"><a href="./#schedule">← К расписанию</a><h2>Мои билеты</h2>
 ${list.length?'<button class="primary" onclick="window.print()">Распечатать билеты</button>':'<p>Здесь появятся билеты после оплаты.</p>'}
 ${list.map(o=>o.items.map(i=>`<article class="panel"><strong>Matthew Cinema</strong><h3>${o.film}</h3><p>${details(o)}</p><b>${label(i)}</b><footer>Заказ № ${o.id}</footer></article>`).join('')).join('')}</section>`
}
function render(){
 if(location.hash!=='#schedule')window.scrollTo(0,0)
 if(document.body.id==='tickets')return tickets()
 if(['#pay','#seats'].includes(location.hash))checkout(location.hash==='#pay')
 else if(location.hash==='#schedule'&&$('#schedule'))$('#schedule').scrollIntoView({behavior:'smooth'})
 else home()
}
window.onhashchange=render
window.onpageshow=e=>{if(e.persisted)render()}
window.onstorage=e=>{if(e.key?.startsWith(prefix)&&!$('[role=status]'))render()}
render()

