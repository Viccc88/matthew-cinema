import {watchNews,homeNews} from './news.js'
import {newsEditor} from './news-editor.js'
import {enter,restricted,invitations} from './invite.js?v=news'
import {setPaymentLink} from './bar.js?v=news'
import {schedule,closeSchedule} from './schedule.js?v=news'
import {displayBanner,bannerAdmin,closeBanners} from './banners.js?v=news'
import {manageFilms} from './movies.js?v=news'
import {filmPage,filmAdmin,closeFilm} from './film.js?v=news'
import {seats,hall} from './data/hall.js'
import config from './data/cloud.js'
import * as f from './cinema.js?v=news'
import {control,stopControl} from './control.js?v=news'
import {shop,closeBar,watchPayment,ticketStatus,payment} from './bar.js?v=news'
const $=q=>document.querySelector(q), main=$('main')
let film
const app=f.initializeApp(config),auth=f.getAuth(app),db=f.getFirestore(app)
auth.languageCode='ru'
const back='<a class="back" href="./#schedule">← К расписанию</a>'
function login(){
 const user=auth.currentUser?.isAnonymous?null:auth.currentUser
 main.innerHTML=back+(user?`<form><h2>Подтвердите почту</h2><p>Откройте письмо для <strong style="overflow-wrap:anywhere"></strong>, перейдите по ссылке и вернитесь сюда. Если письма нет, проверьте адрес и папку «Спам».</p>
 <button class="primary" id="check">Я подтвердил почту</button><output role="status"></output><button type="button" id="again">Отправить письмо ещё раз</button></form>`:
 `<form><h2>Вход по почте</h2><label>Электронная почта<input type="email" required autocomplete="email"></label>
 <label>Пароль<input type="password" minlength="6" required autocomplete="current-password" placeholder="Минимум 6 символов"></label>
 <div class="row"><button class="primary">Войти</button><button id="new">Регистрация</button></div><output></output><button type="button" id="reset">Забыли пароль?</button></form>`)
 const out=$('form output')
 const statusKey=uid=>'mc-verify-'+uid
 const messages={
   accepted:'Сервис принял запрос на отправку. Доставка может занять несколько минут.',
   'auth/too-many-requests':'Слишком много попыток. Попробуйте позже.',
   'auth/quota-exceeded':'Исчерпан лимит отправки писем. Попробуйте позже.',
   'auth/network-request-failed':'Не удалось проверить отправку. Проверьте интернет и повторите попытку.',
   failed:'Сервис не подтвердил отправку. Попробуйте ещё раз позже.'
 }
 function showStatus(){
   const status=JSON.parse(sessionStorage.getItem(statusKey(user.uid))||'null')
   if(!status)return
   out.textContent=messages[status.code]||messages.failed
   out.classList.toggle('good',status.code==='accepted')
   const button=$('#again')
   function countdown(){
     if(!button.isConnected)return
     const left=Math.ceil((status.until-Date.now())/1000)
     button.disabled=left>0
     button.textContent=left>0?'Повторить через '+left+' с':'Отправить письмо ещё раз'
     if(left>0)setTimeout(countdown,1000)
   }
   countdown()
 }
 let working=false
 async function run(action){
   if(working)return
   working=true
   out.classList.remove('good')
   out.textContent='Подождите…'
   try{await action()}catch(e){
     out.textContent=({'auth/email-already-in-use':'Этот адрес уже зарегистрирован. Войдите с паролем.','auth/invalid-credential':'Проверьте почту и пароль.','auth/too-many-requests':'Слишком много попыток. Попробуйте позже.','auth/network-request-failed':'Нет связи с сервисом входа.'})[e.code]||'Не удалось выполнить запрос. '+e.code
   }finally{working=false}
 }
 async function send(){
   const target=auth.currentUser
   let code='accepted'
   try{await f.sendEmailVerification(target)}
   catch(e){code=e.code||'failed'}
   const wait=code==='accepted'||code==='auth/too-many-requests'?60000:0
   sessionStorage.setItem(statusKey(target.uid),JSON.stringify({code,until:Date.now()+wait}))
   if(user)showStatus()
 }
 if(user){
   $('form strong').textContent=user.email
   showStatus()
   $('#again').onclick=()=>run(send)
 }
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
       sessionStorage.removeItem(statusKey(user.uid))
     }else{
       const args=[auth,$('input').value.trim(),$('input[type=password]').value]
       if(e.submitter.id==='new'){
         document.body.dataset.registering='1'
         try{await f.createUserWithEmailAndPassword(...args)}
         catch(e){delete document.body.dataset.registering;throw e}
         await send()
         location.reload()
         return
       }
       await f.signInWithEmailAndPassword(...args)
     }
     location.reload()
   })
 }
}
let access
try{access=await enter(db,auth)}
catch{restricted(true)}
if(access===null){
 if(document.body.id==='admin'&&!auth.currentUser?.emailVerified){
   login()
   document.querySelector('#new')?.remove()
   document.querySelector('#logout').hidden=!auth.currentUser?.email
   document.querySelector('#logout').onclick=async()=>{await f.signOut(auth);location.reload()}
 }else{
   restricted(false)
   if(auth.currentUser?.email){
     document.querySelector('#logout').hidden=false
     document.querySelector('#logout').onclick=async()=>{await f.signOut(auth);location.reload()}
   }
 }
}
if(access){
document.body.classList.remove('locked')
watchNews(db)
Object.assign(f.original,{date:access.date,time:access.time,title:access.title})
setPaymentLink(access.link)
const address=f.escapeTitle(access.address)
const venue=`<div class="venue"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>${address}</div>`
const showRef=f.screening(db,f.filmId)
let show={...f.original}, busy=new Set(), ready=false, selected=Number(sessionStorage[f.seatKey]), page=0
const info=()=>new Date(show.date+'T12:00').toLocaleDateString('ru',{day:'numeric',month:'long',year:'numeric'})+' · '+show.time+' · '+hall
const label=n=>{
 const i=seats.find(s=>s.n===+n)
 return 'Ряд '+i.row+' · Место '+i.n+(i.vip?' VIP':'')
}
const mine=()=>f.doc(db,'tickets',auth.currentUser.uid)
const rates='Все места, включая VIP, бесплатные'

const promo=(screen,parent=main)=>displayBanner(db,screen,parent)
function home(){
 main.innerHTML=`<section id="schedule-grid"></section>${venue}
 <section id="headlines" hidden></section><section class="partners"><h3>Спонсоры показа</h3><div>
 <b><img class="vic-brand" src="assets/vic-brand.svg" alt="Vic Банк"></b>
 <b><img src="assets/openai.svg" alt="">OpenAI</b>
 <b><img src="assets/favicon.svg" alt=""><span>Matthew Cinema</span></b>
 <b><img src="assets/kb.ico" alt=""><span>Красное &amp; Белое</span></b>
 <b><img src="assets/tbank.png" alt="">ТБанк</b>
 <b><img src="assets/anthropic.svg" alt="">Anthropic</b>
 </div></section>`
 schedule(db,auth,venue,promo)
 homeNews()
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
   sessionStorage[f.seatKey]=selected
   document.querySelectorAll('.seat').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===selected))
   $('.summary').innerHTML=selected?`<b>${label(selected)}<br>Бесплатно</b><a class="primary" href="#pay">Оформить →</a>`:busy.size===8?'Все билеты проданы':'Выберите одно место'
 }
 document.querySelectorAll('.seat').forEach(b=>b.onclick=()=>{selected=selected===+b.dataset.n?0:+b.dataset.n;update()})
 update()
 promo('seats',$('aside'))
}
function ticket(t,duplicate=false){
 if(!t){main.innerHTML=back+'<h1>Билеты</h1><p>У вас нет билета на фильм «'+film+'».</p>';return promo('tickets')}
 const qr=f.qrcode(0,'M')
 qr.addData('MC1-'+t.code)
 qr.make()
 const notice=duplicate?'<div role="status" class="ticket-limit"><h1>У вас уже есть билет</h1><p>На этот сеанс можно иметь только 1 билет. Вот ваш билет с QR-кодом.</p></div>':''
 const invite=location.hash==='#booked'&&!t.bar&&!t.used?`<section class="panel welcome"><h1>Билет оформлен!</h1><h3>Попкорн и напитки к сеансу?</h3><p>Оформите предзаказ в кинобаре. Еда и напитки оплачиваются отдельно.</p><div class="row"><a class="primary" href="${f.url('bar.html')}">Перейти в кинобар →</a><a href="${f.url('tickets.html')}">Только билет</a></div></section>`:''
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
 <section class="panel"><h3>Способ оплаты</h3><p>Демонстрационная оплата без списания денег</p><div class="methods"><a href="${f.url('vic.html?ticket')}"><img src="assets/vic.png" alt="Vic Банк"></a><button class="primary" id="aura">Aura Pay</button></div><output></output></section>`
 $('#aura').onclick=async e=>{
   e.currentTarget.disabled=true
   const seat=String(selected),ref=f.doc(db,'sold',seat),owner=mine(),code=crypto.randomUUID().replaceAll('-','')
   const original=info()
   try{
     const existing=await f.runTransaction(db,async tx=>{
       const previous=await tx.get(owner)
       if(previous.exists())return previous.data()
       if((await tx.get(ref)).exists())throw Error('Место уже куплено.')
       const now=(await tx.get(showRef)).data()||f.original
       if(now.active===false||now.closed||original!==info()||now.date!==show.date||now.time!==show.time)throw Error('Сеанс перенесён.')
       tx.set(owner,{seat,code,used:false,email:auth.currentUser.email,price:0})
       tx.set(ref,{taken:true})
     })
     sessionStorage.removeItem(f.seatKey)
     if(existing)return ticket(existing,true)
     location.replace(f.url('tickets.html#booked'))
   }catch(err){
     if(show.closed||!show.active)return render()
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
 closeSchedule();closeBanners();stopControl();closeBar();closeFilm();watchPayment(db,auth)
 const id=document.body.id,hash=location.hash
 $('#logout').hidden=!auth.currentUser?.email
 if(id==='index'&&hash==='#reviews'&&!auth.currentUser?.emailVerified)return login()
 if(id==='index'&&!['#pay','#seats'].includes(hash))return home()
 if(id==='index'&&(!show.active||show.closed)){
   main.innerHTML=back+'<h1>Продажи закрыты</h1><p>'+film+' · '+info()+'</p><a class="primary" href="'+f.url('tickets.html')+'">Мои билеты</a>'
   return
 }
 if(id==='index'&&hash==='#seats')return map()
 if(id==='bar'){shop(db,auth,false);f.addChooser(db,auth,'bar',$('#basket'));return promo('bar')}
 if(id==='vic'&&new URLSearchParams(location.search).has('ticket')){
   main.innerHTML='<section class="panel bank"><img src="assets/vic.png" alt="Vic Банк"><p>лица признанные иностранными агентами не могут пользоваться услугами Vic Банка.</p><a class="primary" href="'+f.url('./#pay')+'">Вернуться к оплате</a></section>'
   return
 }
 if(!auth.currentUser?.emailVerified)return login()
 if(id==='vic')return payment(db,auth)
 main.textContent='Проверяем данные…'
 try{
   if(id==='admin'){
     await f.getDoc(f.doc(db,'private/admin'))
     if(current===page){if(hash==='#news')await newsEditor(db);else if(hash==='#invite')await invitations(db);else if(hash==='#films')await manageFilms(db);else if(hash==='#banners')bannerAdmin(db);else if(hash==='#bar')shop(db,auth,true);else {control(db,show,showRef,label,access.address);filmAdmin(db);f.addChooser(db,auth,'admin',main.querySelector('form'))}}
   }else{
     const t=(await f.getDoc(mine())).data()
     if(current!==page)return
     if(id==='tickets'||t){ticket(t,id!=='tickets');if(id==='tickets')f.addChooser(db,auth,'tickets',main.querySelector('article')||main.querySelector('h1'))}
     else pay()
   }
 }catch(e){if(current===page)main.innerHTML=back+'<p>'+(e.code==='permission-denied'?'Доступ запрещён.':'Не удалось получить данные. Обновите страницу.')+'</p>'}
}
$('#logout').onclick=async()=>{await f.signOut(auth);location.href='./'}
window.onhashchange=()=>{scrollTo(0,0);render()}
window.onpageshow=e=>{if(e.persisted)location.reload()}
window.onpagehide=()=>{closeSchedule();closeBanners();stopControl();closeBar();closeFilm()}
function refresh(){
 if($('#schedule-grid'))return
 if($('#free')){$('#free').textContent='Свободно мест — '+(8-busy.size)+' из 8';return}
 if(location.hash==='#reviews')return
 if(document.body.id==='index'&&location.hash!=='#pay')render()
}
function applyShow(data){
 Object.assign(show,data)
 film=f.escapeTitle(show.title)
 if(document.body.id==='index')document.title=show.title+' — Matthew Cinema'
}
for(const a of document.querySelectorAll('header .mine,header .snacks,footer a'))a.href=f.url(a.getAttribute('href'))
await auth.authStateReady()
const initial=await f.getDoc(showRef).catch(()=>null)
if(!initial||(f.filmId&&!initial.exists())){
 main.innerHTML=back+'<p>Сеанс недоступен. Проверьте подключение или выберите другой фильм.</p>'
 throw Error('Screening unavailable')
}
const base=initial.data()||f.original
f.setShared(base.parent??f.filmId)
let sharedTitle
if(base.parent!==undefined){
 const parent=await f.getDoc(f.screening(db,base.parent))
 sharedTitle=parent.data()?.title||f.original.title
}
applyShow({...base,title:sharedTitle||base.title||f.original.title})
render()
f.onSnapshot(showRef,s=>{
 if(!s.exists())return
 const changed=['date','time','active','closed'].some(k=>k in s.data()&&show[k]!==s.data()[k])||(!sharedTitle&&s.data().title&&show.title!==s.data().title)
 applyShow({...s.data(),title:sharedTitle||s.data().title||f.original.title})
 if(document.body.id==='index'&&changed&&!$('#schedule-grid')&&!$('#aura:disabled')&&(!show.active||show.closed||!$('form')))render()
 if(document.body.id==='tickets'&&changed&&!$('form'))render()
})
f.onSnapshot(f.collection(db,'sold'),snap=>{
 busy=new Set(snap.docs.map(d=>+d.id))
 ready=true
 refresh()
})

}
