import {doc as rawDoc} from './assets/services.js?v=invite'
import * as f from './cinema.js?v=invite'
import {encode} from './film.js?v=invite'
export async function manageFilms(db){
 const main=document.querySelector('main')
 main.innerHTML=`<a class="back" href="admin.html">← Управление кинотеатром</a>
 <h1>Фильмы</h1><p>Добавьте фильм с первым сеансом или выберите «Добавить сеанс» у существующего фильма. Все показы в зале 1.</p>
 <div class="banner-layout"><form id="movie-editor">
 <h3>Новый фильм</h3>
 <label>Название фильма<input name="titleText" maxlength="120" required></label>
 <label>Дата сеанса<input type="date" name="date" required></label>
 <label>Время начала<input type="time" name="time" required></label>
 <div id="cover-edit"><label>Постер<input type="file" accept="image/png,image/jpeg,image/webp"></label>
 <small>До 20 МБ. Если постера пока нет, оставьте поле пустым.</small>
 <img class="banner-preview" hidden alt="Предпросмотр постера"></div>
 <label class="available"><input type="checkbox" name="sales" checked> Продажи открыты</label>
 <label class="available"><input type="checkbox" name="active" checked> Показывать в расписании</label>
 <div class="row"><button class="primary">Добавить фильм</button><button type="reset">Сбросить</button></div>
 <output aria-live="polite"></output></form>
 <section><h3>Все фильмы</h3><div id="movie-list">Загрузка…</div></section></div>`
 const form=main.querySelector('form'),fields=form.elements,list=main.querySelector('#movie-list'),file=form.querySelector('[type=file]'),save=form.querySelector('.primary'),out=form.querySelector('output'),img=form.querySelector('img')
 let parent=null,current=null,photo='',version=0
 const poster=id=>rawDoc(db,id?'films/'+id+'/public/poster':'public/poster')
 form.onreset=()=>{
   version++;parent=null;current=null;fields.titleText.readOnly=false;form.querySelector('#cover-edit').hidden=false;photo='';img.hidden=true;file.required=false
   save.textContent='Добавить фильм';save.disabled=false;out.textContent=''
   form.querySelector('h3').textContent='Новый фильм'
 }
 file.onchange=async()=>{
   if(!file.files.length)return
   const v=++version
   save.disabled=true
   try{
     const src=await encode(file.files[0])
     if(version!==v)return
     photo=img.src=src;img.hidden=false;out.textContent=''
   }catch{if(version===v){file.value='';out.textContent='Не удалось прочитать изображение.'}}
   finally{if(version===v)save.disabled=false}
 }
 function editSession(root,m){
   form.reset()
   current=m
   parent=m?.id===root.id?null:root.id
   fields.titleText.value=root.title
   fields.titleText.readOnly=parent!==null
   form.querySelector('#cover-edit').hidden=parent!==null
   fields.date.value=m?.date||root.date
   fields.time.value=m?.time||''
   fields.active.checked=m?.active??true
   fields.sales.checked=!m?.closed
   form.querySelector('h3').textContent=m?(parent===null?'Фильм и первый сеанс':'Изменить сеанс'):'Новый сеанс'
   save.textContent=m?'Сохранить изменения':'Добавить сеанс'
   form.scrollIntoView()
   if(!m)fields.time.focus({preventScroll:true})
 }
 async function refresh(){
   const movies=await f.allFilms(db)
   list.replaceChildren()
   for(const root of movies.filter(m=>m.parent===undefined)){
     const card=document.createElement('article')
     card.className='session-card'
     card.innerHTML='<header><img alt=""><div><h3></h3><button class="primary add-session">+ Добавить сеанс</button><a>Постер и рецензии</a></div></header>'
     card.querySelector('h3').textContent=root.title
     const thumb=card.querySelector('img')
     thumb.src='assets/poster.svg'
     f.getDoc(poster(root.id)).then(d=>{if(d.data()?.image)thumb.src=d.data().image}).catch(()=>{})
     card.querySelector('a').href=f.url('admin.html#poster',root.id)
     card.querySelector('.add-session').onclick=()=>editSession(root,null)
     for(const m of movies.filter(x=>(x.parent??x.id)===root.id)){
       const row=document.createElement('div')
       row.className='session-item'
       row.innerHTML='<div class="row"><b></b><small></small></div><div class="actions"><button>Изменить</button><button class="sales"></button><a>Билеты и сканер</a></div>'
       row.querySelector('b').textContent=m.date.split('-').reverse().join('.')+' · '+m.time
       row.querySelector('small').textContent=(m.active?'':'Скрыт · ')+(m.closed?'Продажи закрыты':'Продажи открыты')
       row.querySelector('a').href=f.url('admin.html',m.id)
       row.querySelector('button').onclick=()=>{
         editSession(root,m)
         if(parent===null){img.src=thumb.src;img.hidden=false}
       }
       const toggle=row.querySelector('.sales')
       toggle.textContent=m.closed?'Открыть продажи':'Закрыть продажи'
       toggle.onclick=async()=>{
         if(!confirm(toggle.textContent+'? '+f.describe(m)+'. Оформленные билеты сохранятся.'))return
         toggle.disabled=true
         try{
           const ref=f.screening(db,m.id)
           await f.runTransaction(db,async tx=>{
             const snap=await tx.get(ref)
             const before=snap.data()||{date:m.date,time:m.time}
             if(!!before.closed!==!!m.closed)throw Error('changed')
             tx.set(ref,{...before,closed:!m.closed})
           })
           if(current?.id===m.id){fields.sales.checked=!!m.closed;current.closed=!m.closed}
           await refresh()
         }catch{alert('Не удалось изменить продажи. Проверьте подключение.')}
         finally{toggle.disabled=false}
       }
       card.append(row)
     }
     list.append(card)
   }
 }
 form.onsubmit=async e=>{
   e.preventDefault()
   if(save.disabled)return
   const data={title:fields.titleText.value.trim(),date:fields.date.value,time:fields.time.value,active:fields.active.checked,closed:!fields.sales.checked}
   if(parent!==null)data.parent=parent
   out.className=''
   if(!data.title){out.textContent='Введите название фильма.';return}
   const id=current?.id??crypto.randomUUID(),image=photo,previous=current
   save.disabled=true;out.textContent='Сохранение…'
   try{
     const movies=await f.allFilms(db)
     if(data.active&&movies.some(m=>m.active&&m.id!==id&&m.date===data.date&&m.time===data.time)){
       out.textContent='На это время уже назначен показ. Выберите другое время.';return
     }
     const ref=f.screening(db,id)
     await f.runTransaction(db,async tx=>{
       const before=(await tx.get(ref)).data()
       const old=id?before:{...f.original,...before}
       if(previous&&((parent===null&&previous.title!==old?.title)||['time','date','active','closed'].some(k=>previous[k]!==old?.[k])))throw Error('changed')
       if(!previous){
         const bank=await tx.get(f.doc(db,'private','barPayment'))
         if(bank.exists())tx.set(f.doc(db,'films/'+id+'/private/barPayment'),bank.data())
       }
       tx.set(ref,data)
       if(image)tx.set(poster(id),{image})
     })
     form.reset();out.className='good'
     out.textContent=data.active?'Сеанс сохранён.':'Сеанс сохранён и скрыт из расписания.'
     await refresh()
   }catch{out.textContent='Не удалось сохранить изменения. Обновите страницу и проверьте список.'}
   finally{save.disabled=false}
 }
 await refresh()
}
