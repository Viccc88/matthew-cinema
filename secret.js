import * as f from './cinema.js?v=invite'
import {seats} from './data/hall.js'
const random=()=>crypto.randomUUID().replaceAll('-','')
function link(key){
 const target=new URL(f.url('guest.html'),location.href)
 target.hash=key
 return target.href
}
export function guestTools(db,show,ref,label,address){
 const panel=document.querySelector('#guest-tools')
 panel.innerHTML=`<summary>Секретные билеты</summary>
 <p></p><p>Выберите свободное место. Билет создаётся сразу, даже при закрытых продажах. Ссылка открывает один билет без регистрации. Перешлите её только гостю.</p>
 <div class="guest-seats"></div>
 <button class="primary" disabled>Создать билет</button>
 <output aria-live="polite"></output><div class="guest-result"></div>`
 const title=panel.querySelector('p'),grid=panel.querySelector('.guest-seats')
 const create=panel.querySelector('.primary'),out=panel.querySelector('output'),result=panel.querySelector('.guest-result')
 let selected='',pending=false
 title.textContent=f.describe(show)
 function sync(){
   create.disabled=pending||!selected
   for(const b of grid.children)b.setAttribute('aria-pressed',b.value===selected)
 }
 function update(records){
   const taken=new Set(records.map(r=>r.data().seat))
   if(taken.has(selected))selected=''
   grid.replaceChildren()
   for(const seat of seats){
     const b=document.createElement('button')
     b.value=String(seat.n);b.disabled=taken.has(b.value)
     b.textContent=label(b.value)+(b.disabled?' · Занято':'')
     b.onclick=()=>{selected=b.value;sync()}
     grid.append(b)
   }
   sync()
 }
 create.onclick=async()=>{
   if(!selected||pending)return
   const seat=selected,key='guest_'+random(),ticket=f.doc(db,'tickets',key),sold=f.doc(db,'sold',seat)
   pending=true;sync();out.textContent='Создаём билет…';result.replaceChildren()
   try{
     const code=random()
     await f.runTransaction(db,async tx=>{
       const current=(await tx.get(ref)).data()||f.original
       if(current.date!==show.date||current.time!==show.time)throw Error('changed')
       if((await tx.get(sold)).exists())throw Error('taken')
       tx.set(ticket,{guest:true,seat,code,used:false,price:0,address,title:show.title,date:show.date,time:show.time})
       tx.set(sold,{taken:true})
     })
     selected=''
     out.textContent='Билет создан · '+label(seat)
     result.append(linkTools(key))
   }catch(e){
     out.textContent=e.message==='taken'?'Место уже занято. Выберите другое.':e.message==='changed'?'Сеанс перенесён. Обновите страницу.':'Билет не создан. Проверьте соединение и список билетов.'
   }finally{pending=false;sync()}
 }
 return update
}
export function linkTools(key){
 const row=document.createElement('div')
 row.className='actions'
 row.innerHTML='<a target="_blank" rel="noopener noreferrer">Открыть билет ↗</a><button>Скопировать ссылку</button>'
 const a=row.querySelector('a'),copy=row.querySelector('button')
 a.href=link(key)
 copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(a.href);copy.textContent='Ссылка скопирована'}
   catch{prompt('Скопируйте ссылку на билет',a.href)}
 }
 return row
}
