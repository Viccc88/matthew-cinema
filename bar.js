import * as f from './cinema.js?v=invite'
let link
export function setPaymentLink(url){link=url}
const states={pending:'Ожидает оплаты',review:'На проверке',paid:'Оплачен',issued:'Выдан'}
const money=n=>n.toLocaleString('ru-RU')+' ₽'
const total=items=>items.reduce((sum,i)=>sum+i.qty*i.price,0)
const $=q=>document.querySelector(q)
let watching,detach,latest
export function watchPayment(db,auth){
 const uid=auth.currentUser?.emailVerified?auth.currentUser.uid:null
 if(uid===watching)return
 detach?.()
 watching=uid
 latest=null
 $('#paid-note')?.remove()
 if(!uid)return
 detach=f.onSnapshot(f.doc(db,'tickets',uid),snap=>{
   latest=snap.data()?.bar
   ticketStatus(latest)
   $('#paid-note')?.remove()
   if(!latest||!['paid','issued'].includes(latest.status))return
   const key='mc-payment-'+latest.id
   if(localStorage.getItem(key))return
   const note=node('div','','paid-note')
   note.id='paid-note'
   note.setAttribute('role','status')
   const a=node('a','✓ Оплата кинобара подтверждена · '+money(total(latest.items))+(latest.status==='issued'?' · Заказ выдан':' · Открыть заказ →'))
   a.href=f.url('vic.html')
   const close=btn('×',()=>{localStorage.setItem(key,'1');note.remove()})
   close.setAttribute('aria-label','Закрыть уведомление')
   note.append(a,close)
   document.body.append(note)
 },()=>{$('#paid-note')?.remove()})
}
export function ticketStatus(order=latest){
 const invite=$('.bar-invite')
 if(!invite)return
 invite.querySelector('p').textContent=order?'Кинобар · '+states[order.status]+' · '+money(total(order.items)):'Еда и напитки оплачиваются отдельно.'
 const a=invite.querySelector('a')
 a.textContent=order?'Мой предзаказ →':'Перейти в кинобар →'
 a.href=f.url(order?'vic.html':'bar.html')
}
const node=(tag,text,cls='')=>{
 const el=document.createElement(tag)
 el.textContent=text
 el.className=cls
 return el
}
const btn=(text,action,cls='')=>{
 const el=node('button',text,cls)
 el.type='button'
 el.onclick=async()=>{
   el.disabled=true
   try{await action()}catch{alert('Изменения не сохранены. Обновите страницу и проверьте заказ.')}
   finally{el.disabled=false}
 }
 return el
}
export function summary(order){
 return [states[order.status],...order.items.map(i=>i.name+' × '+i.qty+' — '+money(i.price*i.qty)), 'Итого '+money(total(order.items))].join('\n')
}
function orderBox(ref,t,db,admin){
 const order=t.bar
 const box=node('div','','bar-box')
 if(!admin){
   box.classList.add('vic-checkout')
   const logo=document.createElement('img')
   logo.src='assets/vic-pay.png';logo.alt='Vic Банк'
   box.append(logo)
 }
 box.append(node('b','Кинобар'),node('div',summary(order),'receipt'))
 const actions=node('div','','actions')
 function transition(title,status,question){
   actions.append(btn(title,async()=>{
     if(question&&!confirm(question))return
     await f.runTransaction(db,async tx=>{
       const current=(await tx.get(ref)).data()
       if(current?.code!==t.code||current.bar?.id!==order.id||current.bar.status!==order.status)throw Error()
       tx.update(ref,{bar:status?{...order,status}:null})
     })
   }))
 }
 if(admin){
   if(['pending','review'].includes(order.status))transition('Подтвердить оплату','paid','Поступление '+money(total(order.items))+' по заказу № '+t.code.slice(0,10).toUpperCase()+' проверено в Т-Банке?')
   if(order.status==='review')transition('Вернуть к оплате','pending','Вернуть заказ к оплате?')
   if(order.status==='paid')transition('Выдать заказ','issued','Заказ передан гостю?')
   if(order.status==='pending')transition('Отменить заказ',null,'Отменить неоплаченный заказ? Убедитесь, что деньги не поступали.')
 }else if(order.status==='pending'&&document.body.id!=='vic'){
   const pay=node('a','Перейти к оплате · Vic Банк →','bank-link')
   pay.href=f.url('vic.html')
   actions.append(pay)
 }else if(order.status==='pending'){
   box.append(node('p','Выберите один способ перевода. Если доступен комментарий, укажите номер заказа '+t.code.slice(0,10).toUpperCase()+'.'))
   const a=node('a','Перейти в Т-Банк ↗','bank-link')
   a.href=link;a.target='_blank';a.rel='noopener noreferrer'
   const methods=node('div','','actions')
   const details=node('div','','phone-details')
   details.hidden=true
   const phone=btn('Из другого банка по СБП',async()=>{
     details.hidden=!details.hidden
     phone.setAttribute('aria-expanded',!details.hidden)
     if(details.hidden)return
     details.textContent='Загрузка реквизитов…'
     try{
       const number=(await f.getDoc(f.doc(db,'private/barPayment'))).data().phone
       if(!/^7\d{10}$/.test(number))throw Error()
       const formatted=number.replace(/^7(\d{3})(\d{3})(\d\d)(\d\d)$/,'+7 $1 $2-$3-$4')
       const copy=btn('Скопировать номер',async()=>{
         try{await navigator.clipboard.writeText('+'+number);copy.textContent='Скопировано'}
         catch{copy.textContent='Выделите номер и скопируйте вручную'}
       })
       details.replaceChildren(node('b',formatted),copy,node('p','В приложении своего банка выберите перевод по СБП на этот номер. Банк получателя — Т‑Банк. Сумма — '+money(total(order.items))+'. Перед отправкой проверьте получателя и сумму.'))
     }catch{details.textContent='Номер недоступен. Обновите страницу и проверьте статус заказа.'}
   })
   phone.setAttribute('aria-expanded','false')
   methods.append(a,phone)
   box.append(methods,details,node('p','После перевода вернитесь сюда и нажмите «Я оплатил». Дождитесь подтверждения администратора.'))
   transition('Я оплатил','review','Отправить заказ на проверку оплаты?')
   transition('Отменить заказ',null,'Отменить заказ? Делайте это только если ещё не переводили деньги.')
 }else if(order.status==='review')box.append(node('p','Администратор проверит перевод. Повторно платить не нужно.'))
 else if(order.status==='paid')box.append(node('p','✓ Оплата подтверждена. Покажите билет при получении заказа.','good'))
 box.append(actions)
 return box
}
export function adminOrder(ref,t,db){return orderBox(ref,t,db,true)}
let unsubs=[]
export function closeBar(){unsubs.forEach(u=>u());unsubs=[]}
export function payment(db,auth){
 const ref=f.doc(db,'tickets',auth.currentUser.uid)
 $('main').innerHTML='<a href="'+f.url('bar.html')+'" class="back">← В кинобар</a><section id="payment"></section>'
 unsubs.push(f.onSnapshot(ref,s=>{
   const t=s.data(),el=$('#payment')
   if(!el)return
   el.replaceChildren()
   if(!t?.bar){el.textContent='У вас нет предзаказа. Выберите товары в кинобаре.';return}
   el.append(node('h1','Заказ № '+t.code.slice(0,10).toUpperCase()),orderBox(ref,t,db,false))
   const a=node('a','Открыть билет →');a.href=f.url('tickets.html');el.append(a)
 },()=>{$('#payment').textContent='Не удалось загрузить заказ.'}))
}
export async function resize(file){
 if(!file.type.startsWith('image/')||file.size>20000000)throw Error()
 const img=await createImageBitmap(file)
 const canvas=document.createElement('canvas')
 try{
   const longest=Math.max(img.width,img.height)
   for(let size=Math.min(1600,longest);size>=1;size=Math.floor(size*.75)){
     canvas.width=Math.max(1,Math.round(img.width*size/longest))
     canvas.height=Math.max(1,Math.round(img.height*size/longest))
     const ctx=canvas.getContext('2d')
     ctx.imageSmoothingQuality='high'
     ctx.drawImage(img,0,0,canvas.width,canvas.height)
     for(const quality of [.92,.84,.76]){
       const url=canvas.toDataURL('image/webp',quality)
       if(url.startsWith('data:image/')&&url.length<=700000)return url
       if(url.startsWith('data:image/png'))break
     }
   }
   throw Error()
 }finally{img.close()}
}
export function zoomable(img){
 img.tabIndex=0
 img.setAttribute('role','button')
 img.title='Увеличить фото'
 img.onclick=()=>{
   const dialog=document.createElement('dialog'),large=new Image()
   dialog.className='photo-view'
   dialog.setAttribute('aria-label',img.alt)
   large.src=img.src;large.alt=img.alt
   const close=node('button','×')
   close.setAttribute('aria-label','Закрыть фото')
   dialog.append(large,close)
   dialog.onclick=()=>dialog.close()
   dialog.onclose=()=>dialog.remove()
   document.body.append(dialog)
   dialog.showModal()
 }
 img.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();img.click()}
 }
}
export function shop(db,auth,admin){
 const user=auth.currentUser
 const owner=user?.emailVerified?f.doc(db,'tickets',user.uid):null
 let catalog=[],ticket,editing,loaded=false
 const cart=new Map()
 $('main').innerHTML=`<a class="back" href="${admin?'admin.html':'./'}">← ${admin?'К билетам и сканеру':'К расписанию'}</a>
 <h1>${admin?'Управление кинобаром':'Кинобар'}</h1>
 <p>${admin?'Цены в рублях. Предзаказы отображаются в карточках билетов.':'Билеты бесплатные. Еда и напитки оплачиваются отдельно реальным переводом через Т-Банк.'}</p>
 ${admin?`<form id="product"><h3>Новый товар</h3>
 <label>Название и объём<input id="name" maxlength="70" required placeholder="Например, попкорн 1 л"></label>
 <label>Цена, ₽<input id="price" type="number" min="1" max="100000" required step="1"></label>
 <label>Фотография<input type="file" id="photo" accept="image/*"></label>
 <img hidden id="thumb" alt="Фото товара">
 <label class="available"><input type="checkbox" checked id="active"> Есть в наличии</label>
 <div class="row"><button class="primary">Сохранить товар</button><button type="reset">Сбросить</button></div>
 <output></output></form>`:''}
 <div id="basket" aria-live="polite"></div><section id="products">Загрузка меню…</section>`
 if(admin){
   const form=$('#product'),photo=$('#photo'),thumb=$('#thumb')
   zoomable(thumb)
   let photoData='',version=0
   function preview(url){photoData=url;thumb.hidden=!url;thumb.src=url||'assets/poster.svg'}
   form.onreset=()=>{editing=null;version++;preview('');$('#product h3').textContent='Новый товар';$('output').textContent='';$('#product .primary').disabled=false}
   photo.onchange=async()=>{
     const file=photo.files[0]
     if(!file)return
     const v=++version
     $('#product .primary').disabled=true
     $('output').textContent='Подготовка фото…'
     try{
       const url=await resize(file)
       if(v===version){preview(url);$('output').textContent=''}
     }catch{if(v===version){photo.value='';$('output').textContent='Выберите другое фото JPEG, PNG или WebP до 20 МБ.'}}
     finally{if(v===version)$('#product .primary').disabled=false}
   }
   thumb.after(btn('Убрать фото',()=>{version++;photo.value='';preview('');$('#product .primary').disabled=false}))
   form.onsubmit=async e=>{
     e.preventDefault()
     const name=$('#name').value.trim()
     if(!name){$('output').textContent='Введите название.';return}
     const ref=editing?.ref||f.doc(db,'products',crypto.randomUUID())
     const product={name,price:+$('#price').value,active:$('#active').checked,photo:photoData}
     $('#product .primary').disabled=true
     try{await f.setDoc(ref,product);form.reset();$('output').textContent='Товар сохранён.'}
     catch{$('output').textContent='Не удалось сохранить товар.'}
     finally{$('#product .primary').disabled=false}
   }
   form.edit=d=>{
     form.reset();editing=d
     const p=d.data()
     $('#product h3').textContent='Изменить товар'
     $('#name').value=p.name;$('#price').value=p.price;$('#active').checked=p.active;preview(p.photo)
     form.scrollIntoView()
   }
 }
 function draw(){
   const products=$('#products'),basket=$('#basket')
   products.replaceChildren();basket.replaceChildren()
   const visible=catalog.filter(d=>admin||d.data().active)
   for(const id of cart.keys())if(!visible.some(d=>d.id===id))cart.delete(id)
   if(!admin){
     if(ticket?.bar){
       basket.append(node('h3','Заказ № '+ticket.code.slice(0,10).toUpperCase()),orderBox(owner,ticket,db,false))
     }else if(!ticket||ticket.used){
       const a=node('a',ticket?'Проход уже отмечен. Открыть билет':owner?'Для предзаказа оформите билет →':'Войти или оформить билет →','back')
       a.href=f.url(ticket||!owner?'tickets.html':'./#schedule')
       basket.append(a)
     }else if(cart.size){
       const items=visible.filter(d=>cart.has(d.id)).map(d=>({id:d.id,name:d.data().name,price:d.data().price,qty:cart.get(d.id)}))
       const box=node('div','','panel')
       box.append(node('h3','Ваш предзаказ'),node('div',summary({status:'pending',items}).split('\n').slice(1).join('\n'),'receipt'))
       const code=ticket.code
       box.append(btn('Оформить за '+money(total(items)),async()=>{
         const order={id:crypto.randomUUID(),items,status:'pending'}
         await f.runTransaction(db,async tx=>{
           const current=(await tx.get(owner)).data()
           if(current?.code!==code||current.used||current.bar)throw Error()
           tx.update(owner,{bar:order})
         })
         cart.clear();location.href=f.url('vic.html')
       },'primary'))
       basket.append(box)
     }
   }
   if(!visible.length)products.append(node('p',loaded?'В меню пока нет товаров.':'Загрузка меню…'))
   for(const d of visible){
     const p=d.data(),card=node('article','','product')
     if(p.photo){
       const img=document.createElement('img');img.src=p.photo;img.alt=p.name
       zoomable(img)
       card.append(img)
     }
     card.append(node('h3',p.name),node('b',money(p.price)+(p.active?'':' · Скрыт')))
     const controls=node('div','','actions')
     if(admin){
       controls.append(btn('Изменить',()=>$('#product').edit(d)),btn('Удалить',async()=>{
         if(confirm('Удалить из меню «'+p.name+'»? Уже оформленные заказы сохранятся.')){
           await f.runTransaction(db,async tx=>{tx.delete(d.ref)})
           if(editing?.id===d.id)$('#product').reset()
         }
       },'remove'))
     }else if(ticket&&!ticket.used&&!ticket.bar){
       const qty=cart.get(d.id)||0
       if(qty)controls.append(btn('−',()=>{if(qty===1)cart.delete(d.id);else cart.set(d.id,qty-1);draw()}),node('b',qty))
       if(qty<20)controls.append(btn(qty?'+':'Добавить',()=>{
         if(!qty&&cart.size>=8)return alert('В одном предзаказе доступно до 8 разных товаров.')
         cart.set(d.id,qty+1);draw()
       }))
     }
     card.append(controls);products.append(card)
   }
 }
 if(!admin&&owner)unsubs.push(f.onSnapshot(owner,s=>{ticket=s.data();draw()},()=>{$('#basket').textContent='Ошибка загрузки билета.'}))
 unsubs.push(f.onSnapshot(f.collection(db,'products'),s=>{loaded=true;catalog=s.docs.sort((a,b)=>a.data().name.localeCompare(b.data().name,'ru'));draw()},()=>{$('#products').textContent='Не удалось загрузить меню.'}))
}
