import {doc as rawDoc} from './assets/services.js'
import * as f from './cinema.js'
import {encode} from './film.js?v=movies'
export async function manageFilms(db){
 const main=document.querySelector('main')
 main.innerHTML=`<a class="back" href="admin.html">← Управление кинотеатром</a>
 <h1>Фильмы</h1><p>У каждого фильма свой сеанс, билеты и рецензии. Все показы в зале 1.</p>
 <div class="banner-layout"><form id="movie-editor">
 <h3>Новый фильм</h3>
 <label>Название фильма<input name="titleText" maxlength="120" required></label>
 <label>Дата сеанса<input type="date" name="date" required></label>
 <label>Время начала<input type="time" name="time" required></label>
 <label>Постер<input type="file" accept="image/png,image/jpeg,image/webp"></label>
 <small>До 20 МБ. Если постера пока нет, оставьте поле пустым.</small>
 <img class="banner-preview" hidden alt="Предпросмотр постера">
 <label class="available"><input type="checkbox" name="active" checked> Показывать в расписании</label>
 <div class="row"><button class="primary">Добавить фильм</button><button type="reset">Сбросить</button></div>
 <output aria-live="polite"></output></form>
 <section><h3>Все фильмы</h3><div id="movie-list">Загрузка…</div></section></div>`
 const form=main.querySelector('form'),fields=form.elements,list=main.querySelector('#movie-list'),file=form.querySelector('[type=file]'),save=form.querySelector('.primary'),out=form.querySelector('output'),img=form.querySelector('img')
 let current=null,photo='',version=0
 const poster=id=>rawDoc(db,id?'films/'+id+'/public/poster':'public/poster')
 form.onreset=()=>{
   version++;current=null;photo='';img.hidden=true;file.required=false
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
 async function refresh(){
   const movies=await f.allFilms(db)
   list.replaceChildren()
   for(const m of movies){
     const card=document.createElement('article')
     card.className='banner-card'
     card.innerHTML='<img alt=""><div><b></b><small></small><div class="actions"><button>Изменить</button><a>Билеты и сканер</a><a>Постер и рецензии</a></div></div>'
     card.querySelector('b').textContent=m.title
     card.querySelector('small').textContent=m.date.split('-').reverse().join('.')+' · '+m.time+(m.active?' · В расписании':' · Скрыт')
     const thumb=card.querySelector('img')
     thumb.src='assets/poster.svg'
     f.getDoc(poster(m.id)).then(d=>{if(d.data()?.image)thumb.src=d.data().image}).catch(()=>{})
     const links=card.querySelectorAll('a')
     links[0].href=f.url('admin.html',m.id)
     links[1].href=f.url('admin.html#poster',m.id)
     card.querySelector('button').onclick=()=>{
       form.reset();current=m
       fields.titleText.value=m.title;fields.date.value=m.date;fields.time.value=m.time;fields.active.checked=m.active
       img.src=thumb.src;img.hidden=false
       form.querySelector('h3').textContent='Изменить фильм'
       save.textContent='Сохранить изменения'
       form.scrollIntoView()
     }
     list.append(card)
   }
 }
 form.onsubmit=async e=>{
   e.preventDefault()
   if(save.disabled)return
   const data={title:fields.titleText.value.trim(),date:fields.date.value,time:fields.time.value,active:fields.active.checked}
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
       if(previous&&['title','time','date','active'].some(k=>previous[k]!==old?.[k]))throw Error('changed')
       if(!previous){
         const bank=await tx.get(f.doc(db,'private','barPayment'))
         if(bank.exists())tx.set(f.doc(db,'films/'+id+'/private/barPayment'),bank.data())
       }
       tx.set(ref,data)
       if(image)tx.set(poster(id),{image})
     })
     form.reset();out.className='good'
     out.textContent=data.active?'Фильм опубликован.':'Фильм сохранён и скрыт из расписания.'
     await refresh()
   }catch{out.textContent='Не удалось сохранить изменения. Обновите страницу и проверьте список.'}
   finally{save.disabled=false}
 }
 await refresh()
}
