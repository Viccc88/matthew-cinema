import {premiere} from './data/schedule.js?v=bar'
import {filmPage,filmAdmin,closeFilm} from './film.js'
import {seats,hall} from './data/hall.js'
import config from './data/cloud.js'
import * as f from './assets/services.js'
import {control,stopControl} from './control.js?v=gallery'
import {shop,closeBar,watchPayment,ticketStatus,payment,zoomable} from './bar.js?v=gallery'
const $=q=>document.querySelector(q), main=$('main')
const film='6 комнат в майнкрафте'
const address='Геологоразведчиков, 44А, офис 150'
const venue=`<div class="venue"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>${address}</div>`
const app=f.initializeApp(config),auth=f.getAuth(app),db=f.getFirestore(app)
auth.languageCode='ru'
const showRef=f.doc(db,'public/show')
let show={...premiere}, busy=new Set(), ready=false, selected=Number(sessionStorage.mcSeat), page=0
const info=()=>new Date(show.date+'T12:00').toLocaleDateString('ru',{day:'numeric',month:'long',year:'numeric'})+' · '+show.time+' · '+hall
const label=n=>{
 const i=seats.find(s=>s.n===+n)
 return 'Ряд '+i.row+' · Место '+i.n+(i.vip?' VIP':'')
}
const mine=()=>f.doc(db,'tickets',auth.currentUser.uid)
const rates='Все места, включая VIP, бесплатные'
const back='<a class="back" href="./#schedule">← К расписанию</a>'
const posters={
 birthday:['День рождения под ключ','Торт появится после титров. Если доживёт до премьеры.'],
 ricco:['Mr. Ricco','С попкорном пробовали? Мы тоже не рискнули.'],
 candidate:['Выборы 2024','Обещает второй подлокотник каждому зрителю.'],
 service:['Служба по контракту','В контракте мелким шрифтом — собрать весь попкорн после сеанса.']
}
let lastScreen,creative,dismissed
function promo(screen,parent=main){
 if(lastScreen!==screen){
   lastScreen=screen
   dismissed=false
   const ids=Object.keys(posters)
   const seen=(sessionStorage.mcPromoCycle||'').split(',').filter(k=>ids.includes(k))
   const fresh=seen.length===ids.length?[]:seen
   const options=ids.filter(k=>!fresh.includes(k)&&k!==seen.at(-1))
   const preferred={home:'birthday',seats:'candidate',bar:'ricco',tickets:'service'}[screen]
   creative=options.includes(preferred)&&Math.random()<.75?preferred:options[Math.floor(Math.random()*options.length)]
   sessionStorage.mcPromoCycle=[...fresh,creative].join(',')
 }
 if(dismissed)return
 const [title,joke]=posters[creative]
 const block=document.createElement('section')
 block.className='promos'
 block.innerHTML=`<img loading="lazy" decoding="async" src="assets/promos/${creative}.jpeg" alt="${title}">
   <div><small>Шуточная реклама</small><b>${title}</b><p>${joke}</p></div>
   <button aria-label="Скрыть рекламу">×</button>`
 zoomable(block.querySelector('img'))
 block.querySelector('button').onclick=()=>{dismissed=true;block.remove()}
 parent.append(block)
}
function home(){
 let d=new Date(show.date+'T12:00')
 main.innerHTML=`<h1 id="schedule">Расписание сеансов</h1>
 <div class="day"><b>${d.toLocaleDateString('ru',{weekday:'long'})}</b>${d.toLocaleDateString('ru',{day:'numeric',month:'long',year:'numeric'})}</div>
 <section class="movie"><img class="poster" src="assets/poster.svg" alt="Постер фильма"><div><span class="tag">Премьера</span><h2>${film}</h2>
 <button class="show" aria-label="Выбрать сеанс ${show.time}"><b>${show.time}</b>Бесплатно<span>${hall}</span><span>→</span></button>
 <small>${rates}</small><br>
 <small id="free">${ready?'Свободно мест — '+(8-busy.size)+' из 8':'Один сеанс'}</small>${venue}</div></section>
 <section class="partners"><h3>Спонсоры показа</h3><div>
 <b>Vic Банк</b><b>OpenAI</b><b>Matthew Cinema</b><b>Красное &amp; Белое</b><b>ТБанк</b><b>Anthropic</b>
 </div></section><section id="reviews"></section>`
 filmPage(db,auth)
 promo('home')
 $('.show').onclick=()=>location.hash='seats'
}
function map(){
 if(busy.has(selected))selected=0
 main.innerHTML=back+`<h1>Выбор места</h1><h3>${film}</h3><p>${info()}<br>${rates}</p>
 ${venue}<div class="grid"><div><div class="panel"><div class="map"><div class="screen">ЭКРАН</div><div class="exit">← Выход</div><div class="vip"><span>VIP</span></div>
 ${seats.map(i=>`<button class="seat" aria-label="${label(i.n)}" data-n="${i.n}" style="left:${i.x}%;top:${i.y}%" ${busy.has(i.n)?'disabled':''}>${i.n}</button>`).join('')}</div>
 <div class="legend"><span>Свободно</span><span>Занято</span><span>Выбрано</span></div></div>
 <div class="row summary" aria-live="polite"></div><p>Один билет на подтверждённый адрес почты.</p></div>
 <aside><a href="assets/hall.png" target="_blank"><img src="assets/hall.png" alt="План зала">Открыть план зала ↗</a></aside></div>`
 function update(){
   sessionStorage.mcSeat=selected
   document.querySelectorAll('.seat').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===selected))
   $('.summary').innerHTML=selected?`<b>${label(selected)}<br>Бесплатно</b><a class="primary" href="#pay">Оформить →</a>`:busy.size===8?'Все билеты проданы':'Выберите одно место'
 }
 document.querySelectorAll('.seat').forEach(b=>b.onclick=()=>{selected=selected===+b.dataset.n?0:+b.dataset.n;update()})
 update()
 promo('seats',$('aside'))
}
function login(){
 const user=auth.currentUser
 main.innerHTML=back+(user?`<form><h2>Подтвердите почту</h2><p>Откройте ссылку из письма и вернитесь сюда. Проверьте также папку «Спам».</p>
 <button class="primary" id="check">Я подтвердил почту</button><output></output><button type="button" id="again">Отправить письмо ещё раз</button></form>`:
 `<form><h2>Вход по почте</h2><label>Электронная почта<input type="email" required autocomplete="email"></label>
 <label>Пароль<input type="password" minlength="6" required autocomplete="current-password" placeholder="Минимум 6 символов"></label>
 <div class="row"><button class="primary">Войти</button><button id="new">Регистрация</button></div><output></output><button type="button" id="reset">Забыли пароль?</button></form>`)
 const out=$('output')
 let working=false
 async function run(action){
   if(working)return
   working=true
   out.textContent='Подождите…'
   try{await action()}catch(e){
     out.textContent=({'auth/email-already-in-use':'Этот адрес уже зарегистрирован. Войдите с паролем.','auth/invalid-credential':'Проверьте почту и пароль.','auth/too-many-requests':'Слишком много попыток. Попробуйте позже.','auth/network-request-failed':'Нет связи с сервисом входа.'})[e.code]||'Не удалось выполнить запрос. '+e.code
   }finally{working=false}
 }
 async function send(){await f.sendEmailVerification(auth.currentUser);out.textContent='Письмо отправлено.'}
 if(user)$('#again').onclick=()=>run(send)
 else $('#reset').onclick=()=>run(async()=>{
   await f.sendPasswordResetEmail(auth,$('input').value.trim())
   out.textContent='Если адрес зарегистрирован, на него придёт письмо.'
 })
 $('form').onsubmit=e=>{
   e.preventDefault()
   run(async()=>{
     if(user){
       await user.reload()
       if(!user.emailVerified){out.textContent='Почта ещё не подтверждена.';return}
       await user.getIdToken(true)
     }else{
       const args=[auth,$('input').value.trim(),$('input[type=password]').value]
       if(e.submitter.id==='new'){
         await f.createUserWithEmailAndPassword(...args)
         try{await send();render()}catch{render();$('output').textContent='Письмо не отправлено. Повторите отправку.'}
         return
       }
       await f.signInWithEmailAndPassword(...args)
     }
     render()
   })
 }
}
function ticket(t,duplicate=false){
 if(!t){main.innerHTML=back+'<h1>Мои билеты</h1><p>Вы пока не купили билет.</p>';return promo('tickets')}
 const qr=f.qrcode(0,'M')
 qr.addData('MC1-'+t.code)
 qr.make()
 const notice=duplicate?'<div role="status" class="ticket-limit"><h1>У вас уже есть билет</h1><p>На этот сеанс можно иметь только 1 билет. Вот ваш билет с QR-кодом.</p></div>':''
 const invite=location.hash==='#booked'&&!t.bar&&!t.used?'<section class="panel welcome"><h1>Билет оформлен!</h1><h3>Попкорн и напитки к сеансу?</h3><p>Оформите предзаказ в кинобаре. Еда и напитки оплачиваются отдельно.</p><div class="row"><a class="primary" href="bar.html">Перейти в кинобар →</a><a href="tickets.html">Только билет</a></div></section>':''
 main.innerHTML=invite+back+notice+`<article class="panel"><b>Matthew Cinema</b><h2>${film}</h2><p>${info()}</p>
 ${venue}<b>${label(t.seat)}</b><div class="qr">${qr.createSvgTag(6,24)}</div>Заказ № ${t.code.slice(0,10).toUpperCase()}
 <p>${t.used?'Проход уже отмечен':'Покажите QR-код при входе в зал.'} При получении заказа покажите этот же код на кассе кинобара.</p></article><button class="primary">Распечатать билеты</button><div class="bar-invite" ${invite?'hidden':''}><a class="primary" href="bar.html">${t.bar?"Мой предзаказ":"Перейти в кинобар"} →</a><p>Еда и напитки оплачиваются отдельно.</p></div>`
 ticketStatus(t.bar)
 $('article+button').onclick=()=>window.print()
 promo('tickets')
}
function pay(){
 if(!selected||busy.has(selected)||!seats.some(i=>i.n===selected))return location.replace('#seats')
 main.innerHTML=`<a class="back" href="#seats">← Изменить место</a><h1>Ваш заказ</h1><section class="panel"><h3>${film}</h3><p>${info()}</p>${venue}<div class="row">${label(selected)}<b>Бесплатно</b></div></section>
 <section class="panel"><h3>Способ оплаты</h3><p>Демонстрационная оплата без списания денег</p><div class="methods"><a href="vic.html?ticket"><img src="assets/vic.png" alt="Vic Банк"></a><button class="primary" id="aura">Aura Pay</button></div><output></output></section>`
 $('#aura').onclick=async e=>{
   e.currentTarget.disabled=true
   const seat=String(selected),ref=f.doc(db,'sold',seat),owner=mine(),code=crypto.randomUUID().replaceAll('-','')
   const original=info()
   try{
     const existing=await f.runTransaction(db,async tx=>{
       const previous=await tx.get(owner)
       if(previous.exists())return previous.data()
       if((await tx.get(ref)).exists())throw Error('Место уже куплено.')
       const now=(await tx.get(showRef)).data()||premiere
       if(original!==info()||now.date!==show.date||now.time!==show.time)throw Error('Сеанс перенесён.')
       tx.set(owner,{seat,code,used:false,email:auth.currentUser.email,price:0})
       tx.set(ref,{taken:true})
     })
     sessionStorage.removeItem('mcSeat')
     if(existing)return ticket(existing,true)
     location.replace('tickets.html#booked')
   }catch(err){
     if(busy.has(selected)){
       location.replace('#seats')
       alert('Это место уже купили. Выберите другое.')
       return
     }
     if($('output'))$('output').textContent='Не удалось оформить билет. Проверьте подключение и свободные места.'
     if($('#aura'))$('#aura').disabled=false
   }
 }
}
async function render(){
 const current=++page
 stopControl();closeBar();closeFilm();watchPayment(db,auth)
 const id=document.body.id,hash=location.hash
 $('#logout').hidden=!auth.currentUser
 if(id==='index'&&hash==='#reviews'&&!auth.currentUser?.emailVerified)return login()
 if(id==='index'&&!['#pay','#seats'].includes(hash))return home()
 if(id==='index'&&hash==='#seats')return map()
 if(id==='bar'){shop(db,auth,false);return promo('bar')}
 if(id==='vic'&&new URLSearchParams(location.search).has('ticket')){
   main.innerHTML='<section class="panel bank"><img src="assets/vic.png" alt="Vic Банк"><p>лица признанные иностранными агентами не могут пользоваться услугами Vic Банка.</p><a class="primary" href="./#pay">Вернуться к оплате</a></section>'
   return
 }
 if(!auth.currentUser?.emailVerified)return login()
 if(id==='vic')return payment(db,auth)
 main.textContent='Проверяем данные…'
 try{
   if(id==='admin'){
     await f.getDoc(f.doc(db,'private/admin'))
     if(current===page){if(hash==='#bar')shop(db,auth,true);else {control(db,show,showRef,label);filmAdmin(db)}}
   }else{
     const t=(await f.getDoc(mine())).data()
     if(current!==page)return
     if(id==='tickets'||t)ticket(t,id!=='tickets')
     else pay()
   }
 }catch(e){if(current===page)main.innerHTML=back+'<p>'+(e.code==='permission-denied'?'Доступ запрещён.':'Не удалось получить данные. Обновите страницу.')+'</p>'}
}
$('#logout').onclick=async()=>{await f.signOut(auth);location.href='./'}
window.onhashchange=()=>{scrollTo(0,0);render()}
window.onpageshow=e=>{if(e.persisted)location.reload()}
window.onpagehide=()=>{stopControl();closeBar();closeFilm()}
function refresh(){
 if($('#free')){$('#free').textContent='Свободно мест — '+(8-busy.size)+' из 8';return}
 if(location.hash==='#reviews')return
 if(document.body.id==='index'&&location.hash!=='#pay')render()
}
await auth.authStateReady()
render()
f.onSnapshot(showRef,s=>{
 if(!s.exists())return
 const changed=show.date!==s.data().date||show.time!==s.data().time
 Object.assign(show,s.data())
 if(document.body.id!=='bar'&&changed&&!$('form')&&!$('#aura:disabled')&&!$('main h1:only-child'))render()
})
f.onSnapshot(f.collection(db,'sold'),snap=>{
 busy=new Set(snap.docs.map(d=>+d.id))
 ready=true
 refresh()
})
