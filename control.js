import {guestTools,linkTools} from './secret.js?v=news'
import {adminOrder,summary} from './bar.js?v=news'
import * as f from './cinema.js?v=news'
let stream,timer,epoch=0
let unsubscribe
export function stopControl(){
 unsubscribe?.()
 unsubscribe=null
 stopCamera()
}
export function stopCamera(){
 epoch++
 clearTimeout(timer)
 stream?.getTracks().forEach(t=>t.stop())
 stream=null
}
export function control(db,show,ref,label,address){
 const $=q=>document.querySelector(q)
 $('main').innerHTML=`<h1>Управление кинотеатром</h1>
 <div class="admin-links"><a class="primary" href="#news">Управление новостями →</a><a class="primary" href="#invite">Приглашения →</a><a class="primary" href="admin.html#films">Фильмы и сеансы →</a><a class="primary" href="#bar">Товары и фото кинобара →</a><a class="primary" href="#banners">Рекламные баннеры →</a></div><form><h3>Перенести сеанс</h3><label>Дата<input type="date" required></label><label>Время<input type="time" required></label>
 <p>Изменения появятся и в уже купленных билетах.</p><button class="primary">Сохранить</button><output></output></form>
 <details id="guest-tools" class="panel"></details>
 <details id="film-tools" class="panel"><summary>Постер и рецензии</summary></details>
 <section class="panel"><h2>Проверка билетов</h2><p class="scan-title"></p>
 <div class="stations"><button data-mode="bar" aria-pressed="false">Касса кинобара</button><button data-mode="hall" aria-pressed="false">Вход в зал</button></div>
 <p id="hint">Выберите, где сканируете билет.</p>
 <video muted playsinline hidden></video><output role="status"></output><button class="primary" id="scan" disabled>Сканировать QR</button>
 <p></p><label>Или загрузите фотографию QR-кода<input id="scan-file" type="file" accept="image/*" disabled></label></section>
 <section class="panel orders"><h2>Оформленные билеты</h2>
 <div class="filters" aria-label="Статус билета"></div>
 <output id="result" aria-live="polite"></output>
 <div id="list">Загрузка билетов…</div></section>`
 $('.scan-title').textContent=f.describe(show)
 const updateGuest=guestTools(db,show,ref,label,address)
 let records=[],filter=0
 const result=$('#result')
 const number=t=>'№ '+t.code.slice(0,10).toUpperCase()
 function draw(){
   const groups=[records,records.filter(d=>!d.data().used),records.filter(d=>d.data().used)]
   $('.filters').innerHTML=['Все','Активные','Использованные'].map((name,i)=>
     `<button aria-pressed="${filter===i}">${name} · ${groups[i].length}</button>`).join('')
   document.querySelectorAll('.filters button').forEach((b,i)=>b.onclick=()=>{filter=i;draw()})
   const list=$('#list')
   list.replaceChildren()
   if(!groups[filter].length)list.textContent=['Билетов пока нет.','Нет активных билетов.','Нет использованных билетов.'][filter]
   for(const record of groups[filter]){
     const t=record.data(),item=document.createElement('article')
     item.innerHTML=`<div class="row"><b>${label(t.seat)}</b><span class="${t.used?'':'good'}">${t.used?'Использован':'Активен'}</span></div>
       <small>Заказ ${number(t)} · ${(t.price??250).toLocaleString('ru-RU')} ₽</small>
       <div class="buyer" style="overflow-wrap:anywhere"></div>
       <div class="actions">${t.used?'':'<button>Отметить проход</button>'}<button class="remove">Удалить билет</button></div>`
     item.querySelector('.buyer').textContent=t.guest?'Секретный билет · без регистрации':t.email||'Почта не указана'
     item.querySelectorAll('button').forEach(b=>b.onclick=()=>change(record,b.classList.contains('remove'),b))
     if(t.guest&&!t.used)item.append(linkTools(record.id))
     if(t.bar)item.append(adminOrder(record.ref,t,db))
     list.append(item)
   }
 }
 async function change(record,remove,button){
   const t=record.data()
   if(remove&&t.bar&&t.bar.status!=='issued'){alert('Сначала завершите или отмените предзаказ кинобара.');return}
   const question=remove?'Удалить билет? Место снова поступит в продажу, а QR-код перестанет действовать. Отменить удаление нельзя.':'Отметить проход вручную? Повторный проход по QR-коду будет запрещён.'
   if(!confirm(`Билет ${number(t)} · ${label(t.seat)}\n${question}`))return
   button.disabled=true
   result.className=''
   result.textContent='Сохраняем…'
   try{
     await f.runTransaction(db,async tx=>{
       const current=(await tx.get(record.ref)).data()
       if(!current||current.code!==t.code||current.used!==t.used||current.seat!==t.seat)throw Error('changed')
       if(remove){
         tx.delete(record.ref)
         tx.delete(f.doc(db,'sold',t.seat))
       }else tx.update(record.ref,{used:true})
     })
     result.className='good'
     result.textContent=remove?`Билет ${number(t)} удалён. Место ${t.seat} свободно.`:`Проход по билету ${number(t)} отмечен.`
     out.textContent=''
   }catch(e){
     result.textContent=e.message==='changed'?'Билет изменён или уже удалён. Проверьте список.':'Изменения не сохранены. Проверьте подключение и права доступа.'
   }finally{button.disabled=false}
 }
 unsubscribe=f.onSnapshot(f.collection(db,'tickets'),snap=>{
   records=snap.docs.sort((a,b)=>a.data().seat-b.data().seat)
   updateGuest(records)
   draw()
 },()=>{$('#list').textContent='Не удалось загрузить билеты. Обновите страницу.'})
 $('[type=date]').value=show.date
 $('[type=time]').value=show.time
 $('form').onsubmit=async e=>{
   e.preventDefault()
   try{
     const date=$('[type=date]').value,time=$('[type=time]').value
     if((await f.allFilms(db)).some(m=>m.id!==f.filmId&&m.active&&m.date===date&&m.time===time)){
       $('form output').textContent='На это время уже назначен показ.';return
     }
     await f.setDoc(ref,{date,time},{merge:true})
     $('.scan-title').textContent=f.describe({...show,date,time})
     $('form output').textContent='Сохранено'
   }catch{$('form output').textContent='Не удалось сохранить дату.'}
 }
 let video=$('video'),out=$('[role=status]'),button=$('#scan'),file=$('#scan-file')
 const stations=[...document.querySelectorAll('.stations button')]
 let mode
 function stop(){stopCamera();video.hidden=true;button.textContent=mode==='bar'?'Сканировать для выдачи':'Сканировать для входа'}
 function lock(value){file.disabled=button.disabled=value;stations.forEach(b=>b.disabled=value)}
 stations.forEach(b=>b.onclick=()=>{
   mode=b.dataset.mode
   stop()
   stations.forEach(s=>s.setAttribute('aria-pressed',s===b))
   out.textContent=''
   $('#hint').textContent=mode==='bar'?'Сканирование покажет товары и отметит оплаченный заказ как выданный. Вход останется доступным.':'Сканирование отметит проход в зал. Статус выдачи в кинобаре не изменится.'
   lock(false)
 })
 async function validate(data){
   stop()
   out.className=''
   if(!/^MC1-[a-f0-9]{32}$/.test(data)){out.textContent='Чужой QR-код.';lock(false);return}
   lock(true)
   out.textContent='Проверяем билет…'
   try{
     const list=await f.getDocs(f.collection(db,'tickets'))
     const t=list.docs.find(d=>d.data().code===data.slice(4))
     if(!t){out.textContent='Билет не найден на этом сеансе. Проверьте выбранный фильм.';return}
     const result=await f.runTransaction(db,async tx=>{
       const item=(await tx.get(t.ref)).data()
       if(!item||item.code!==data.slice(4))throw Error('changed')
       if(mode==='bar'){
         if(!item.bar)return {item,message:'Нет предзаказа кинобара.'}
         if(item.bar.status==='issued')return {item,message:'Заказ уже выдан. Повторная выдача запрещена.'}
         if(item.bar.status!=='paid')return {item,message:'Оплата не подтверждена. Не выдавайте заказ.'}
         const bar={...item.bar,status:'issued'}
         tx.update(t.ref,{bar})
         return {item:{...item,bar},ok:true,message:'Выдача отмечена. Передайте товары гостю.'}
       }
       if(item.used)return {item,message:'Билет уже использован. Проход запрещён.'}
       tx.update(t.ref,{used:true})
       return {item,ok:true,message:'Проход разрешён'}
     })
     const {item,message,ok}=result
     out.className=ok?'good':''
     out.textContent=message+'\n'+number(item)+' · '+label(item.seat)+(item.bar?'\nКинобар · '+summary(item.bar):'')
   }catch{out.textContent='Проверка не выполнена. Проверьте подключение.'}
   finally{lock(false)}
 }
 function decode(image,w,h){
   if(!w||!h)return
   const c=document.createElement('canvas'),scale=Math.min(1,1400/Math.max(w,h))
   c.width=w*scale;c.height=h*scale
   const ctx=c.getContext('2d')
   ctx.drawImage(image,0,0,c.width,c.height)
   return f.jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data
 }
 function frame(){
   if(!stream)return
   const code=decode(video,video.videoWidth,video.videoHeight)
   if(code)validate(code)
   else timer=setTimeout(frame,180)
 }
 button.onclick=async()=>{
   out.textContent=''
   if(stream)return stop()
   const id=++epoch
   try{
     const cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
     if(epoch!==id){cam.getTracks().forEach(t=>t.stop());return}
     stream=video.srcObject=cam
     button.textContent='Остановить камеру'
     video.hidden=false
     await video.play()
     frame()
   }catch{stop();out.textContent='Камера недоступна. Разрешите доступ или загрузите фото.'}
 }
 file.onchange=async()=>{
   if(!file.files.length)return
   stop()
   lock(true)
   out.textContent=''
   out.className=''
   try{
     const img=await createImageBitmap(file.files[0])
     const code=decode(img,img.width,img.height)
     img.close()
     if(code)await validate(code)
     else out.textContent='Не удалось прочитать QR-код.'
   }catch{out.textContent='Не удалось открыть файл.'}
   file.value=''
   lock(false)
 }
}
