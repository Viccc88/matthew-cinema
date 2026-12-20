import * as f from './cinema.js?v=invite'
import config from './data/cloud.js'
import {seats,hall} from './data/hall.js'
const main=document.querySelector('main')
const key=location.hash.slice(1)
const app=f.initializeApp(config),db=f.getFirestore(app),auth=f.getAuth(app)
function unavailable(){
 main.innerHTML='<h1>Билет недоступен</h1><p>Проверьте ссылку и подключение к интернету или обратитесь к организатору.</p>'
}
async function open(){
 if(!/^guest_[a-f0-9]{32}$/.test(key))return unavailable()
 const ref=f.doc(db,'tickets',key)
 const initial=(await f.getDoc(ref)).data()
 if(!initial?.guest)return unavailable()
 await auth.authStateReady()
 if(!auth.currentUser)await f.signInAnonymously(auth)
 const session=f.filmId||'main'
 await f.setDoc(f.doc(db,'guestViews/'+auth.currentUser.uid+'/sessions/'+session),{key})
 let ticket=initial,show
 function draw(){
   if(!ticket||!show)return unavailable()
   const seat=seats.find(s=>s.n===+ticket.seat)
   const qr=f.qrcode(0,'M')
   qr.addData('MC1-'+ticket.code);qr.make()
   main.innerHTML=`<article class="panel"><b>Matthew Cinema · Гостевой билет</b>
   <h1></h1><p class="when"></p><p class="where"></p>
   <b>Ряд ${seat.row} · Место ${seat.n}${seat.vip?' VIP':''}</b>
   <div class="qr">${qr.createSvgTag(6,24)}</div>Заказ № ${ticket.code.slice(0,10).toUpperCase()}
   <p>${ticket.used?'Проход уже отмечен. Повторный вход невозможен.':'Покажите QR-код при входе. Не пересылайте эту ссылку другим людям.'}</p>
   </article><button class="primary">Распечатать билет</button>`
   main.querySelector('h1').textContent=show.parent!==undefined?ticket.title:show.title||ticket.title
   main.querySelector('.when').textContent=f.describe({...show,title:hall})
   main.querySelector('.where').textContent=ticket.address
   main.querySelector('button').onclick=()=>window.print()
 }
 f.onSnapshot(ref,s=>{ticket=s.data();if(show)draw()},()=>{ticket=null;unavailable()})
 f.onSnapshot(f.screening(db,f.filmId),s=>{show=s.data()||initial;draw()},()=>{show=null;unavailable()})
}
window.onhashchange=()=>location.reload()
window.onpageshow=e=>{if(e.persisted)location.reload()}
open().catch(unavailable)
