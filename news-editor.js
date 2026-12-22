import * as f from './assets/services.js?v=comments'
import {categories,articleLink,story,stamp,videoSource} from './news.js'
import {resize} from './bar.js?v=news'
function local(at){
 return new Date(at+5*3600000).toISOString().slice(0,16)
}
export async function newsEditor(db){
 const root=document.querySelector('main')
 root.innerHTML=`<a class="back" href="admin.html">← Управление кинотеатром</a><h1>Управление новостями</h1>
 <details class="panel" id="notice"><summary>Срочное объявление</summary>
 <form><label>Полоска над расписанием<textarea name="message" rows="2" maxlength="300"></textarea></label>
 <select name="tone"><option value="red">Красная</option><option value="amber">Янтарная</option><option value="blue">Синяя</option></select>
 <label><input type="checkbox" name="active"> Показывать на главной</label>
 <button class="primary">Сохранить объявление</button><output></output></form></details>
 <div class="desk"><form id="article-editor">
 <h2>Новая публикация</h2>
 <label>Заголовок<input name="headline" required maxlength="140"></label>
 <label>Категория<select name="category">${categories.map(c=>'<option>'+c+'</option>').join('')}</select></label>
 <label>Краткое описание<textarea name="lead" rows="2" maxlength="300"></textarea></label>
 <label>Обложка<input name="cover" type="file" accept="image/*"></label>
 <div id="cover-box" hidden><img alt="Обложка"><button type="button">Убрать обложку</button></div>
 <div class="actions tools"><button type="button">Жирный</button><button type="button">Курсив</button><button type="button">Подзаголовок</button><button type="button">Цитата</button><button type="button">+ Фото</button><button type="button">+ Видео</button></div>
 <input type="file" name="image" hidden accept="image/*">
 <label>Текст статьи<textarea name="body" rows="10" maxlength="40000"></textarea></label>
 <small>Видео по ссылке на YouTube, Rutube, VK Видео или прямой ссылке на MP4 и WebM. До 8 фото в тексте.</small>
 <label>Доступ<select name="audience"><option value="closed">По приглашению кинотеатра</option><option value="public">Публичная ссылка без входа</option></select></label>
 <label>Дата и время публикации по Екатеринбургу<input type="datetime-local" name="date"></label><small>Оставьте пустым для публикации сразу.</small>
 <label><input type="checkbox" name="pin"> Закрепить в начале списка</label>
 <label><input type="checkbox" name="banner"> Добавить в верхнюю ленту</label>
 <label><input type="checkbox" name="comments" checked> Разрешить комментарии</label>
 <div class="actions"><button type="button" id="preview">Предпросмотр</button><button value="draft">В черновики</button><button value="publish" class="primary">Опубликовать</button></div>
 <output aria-live="polite"></output></form>
 <div><div class="row"><h2>Публикации</h2><button class="primary" id="fresh">+ Новая</button></div><div id="library"></div></div></div>
 <dialog id="proof"><button>Закрыть ×</button><article class="story"></article></dialog>`
 const q=s=>root.querySelector(s),form=q('#article-editor'),el=form.elements,out=form.querySelector('output')
 const urgent=q('#notice form'),msg=urgent.querySelector('output'),alertRef=f.doc(db,'public/alert')
 const alert=(await f.getDoc(alertRef)).data()
 urgent.elements.active.checked=!!alert?.active
 urgent.elements.message.value=alert?.text||''
 urgent.elements.tone.value=alert?.tone||'red'
 urgent.onsubmit=async e=>{
   e.preventDefault()
   const text=urgent.elements.message.value.trim(),active=urgent.elements.active.checked
   if(active&&!text){msg.textContent='Введите объявление.';return}
   try{
     await f.setDoc(alertRef,{text,active,tone:urgent.elements.tone.value})
     msg.textContent=active?'Объявление опубликовано.':'Объявление выключено.'
   }catch{msg.textContent='Не удалось сохранить объявление.'}
 }
 let current,cover='',photos={},busy=false
 const box=q('#cover-box')
 function showCover(){
   box.hidden=!cover
   if(cover)box.querySelector('img').src=photos[cover]
 }
 box.querySelector('button').onclick=()=>{cover='';showCover()}
 const now=()=>el.date.value?Date.parse(el.date.value+':00+05:00'):Date.now()
 function button(){
   q('[value=publish]').textContent=now()>Date.now()?'Запланировать':current?.live?'Сохранить':'Опубликовать'
 }
 el.date.oninput=button
 function reset(n){
   current=n
   form.reset()
   photos={};cover=n?.cover||''
   form.querySelector('h2').textContent=n?'Редактирование':'Новая публикация'
   out.textContent=''
   if(n){
     el.headline.value=n.title;el.lead.value=n.lead;el.body.value=n.body
     el.category.value=n.category;el.audience.value=n.open?'public':'closed'
     if(n.at)el.date.value=local(n.at)
     for(const k of ['comments','pin','banner'])el[k].checked=n[k]
   }
   button();showCover()
 }
 q('#fresh').onclick=()=>{if(!busy){reset();form.scrollIntoView()}}
 function insert(left,right='',fallback=''){
   const t=el.body,a=t.selectionStart,b=t.selectionEnd
   t.setRangeText(left+(right?t.value.slice(a,b)||fallback:'')+right,a,b,'end')
   t.focus()
 }
 const tools=[()=>insert('**','**','Текст'),()=>insert('_','_','Текст'),()=>insert('\n## ','\n','Подзаголовок'),()=>insert('\n> ','\n','Цитата'),()=>el.image.click(),()=>{
   const value=prompt('Вставьте ссылку на видео')?.trim()
   if(!value)return
   if(!videoSource(value)){out.textContent='Не удалось распознать ссылку на видео.';return}
   insert('\n[видео:'+value+']\n')
 }]
 q('.tools').querySelectorAll('button').forEach((b,i)=>b.onclick=tools[i])
 for(const input of [el.cover,el.image])input.onchange=async()=>{
   if(!input.files.length||busy)return
   busy=true;out.textContent='Готовим фото…'
   try{
     const key=crypto.randomUUID()
     photos[key]=await resize(input.files[0])
     if(input===el.cover){cover=key;showCover()}
     else insert('\n[фото:'+key+']\n')
     out.textContent=''
   }catch{out.textContent='Выберите изображение до 20 МБ.'}
   finally{input.value='';busy=false}
 }
 function read(live){
   return {title:el.headline.value.trim(),category:el.category.value,lead:el.lead.value.trim(),body:el.body.value.trim(),cover,open:el.audience.value==='public',pin:el.pin.checked,banner:el.banner.checked,comments:el.comments.checked,live,at:!live&&!el.date.value?0:now(),revision:crypto.randomUUID()}
 }
 q('#proof button').onclick=()=>q('#proof').close()
 q('#preview').onclick=()=>{story(q('#proof article'),read(true),photos);q('#proof').showModal()}
 q('#proof').onclose=()=>q('#proof article').replaceChildren()
 const path=id=>'news/'+id
 const doc=id=>f.doc(db,path(id))
 const index=id=>f.doc(db,'newsIndex',id)
 async function library(){
   const list=q('#library')
   const rows=(await f.getDocs(f.collection(db,'news'))).docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>b.at-a.at)
   list.replaceChildren()
   if(!rows.length)list.textContent='Публикаций пока нет.'
   for(const n of rows){
     const item=document.createElement('article')
     item.innerHTML='<small></small><h3></h3><time></time><div class="actions"><button>Изменить</button><a target="_blank" rel="noopener">Открыть ↗</a><button class="remove">Удалить</button></div>'
     item.querySelector('small').textContent=(!n.live?'Черновик':n.at>Date.now()?'Запланировано':'Опубликовано')+' · '+(n.open?'Публичная':'По приглашению')+(n.pin?' · Закреплено':'')
     item.querySelector('h3').textContent=n.title
     item.querySelector('time').textContent=n.at?stamp(n.at):''
     item.querySelector('a').href=articleLink(n.id)
     item.querySelector('button').onclick=async()=>{
       if(busy)return
       busy=true
       try{
         const images=await f.getDocs(f.collection(db,path(n.id)+'/photos'))
         reset(n)
         for(const d of images.docs)photos[d.id]=d.data().image
         showCover();form.scrollIntoView()
       }catch{out.textContent='Не удалось открыть публикацию.'}
       finally{busy=false}
     }
     item.querySelector('.remove').onclick=async()=>{
       if(busy||!confirm('Удалить «'+n.title+'» вместе с комментариями и реакциями?'))return
       busy=true
       try{
         const batch=f.writeBatch(db)
         batch.delete(doc(n.id));batch.delete(index(n.id))
         await batch.commit()
         if(current?.id===n.id)reset()
         item.remove()
         for(const name of ['photos','reactions','vlogComments','vlogAuthors']){
           const refs=(await f.getDocs(f.collection(db,path(n.id)+'/'+name))).docs
           while(refs.length){
             const part=f.writeBatch(db)
             for(const d of refs.splice(0,300))part.delete(d.ref)
             await part.commit()
           }
         }
         out.textContent='Публикация удалена.'
       }catch{out.textContent='Не удалось завершить удаление. Обновите список.'}
       finally{busy=false}
     }
     list.append(item)
   }
 }
 form.onsubmit=async e=>{
   e.preventDefault()
   if(busy)return
   const n=read(e.submitter?.value==='publish'),id=current?.id||crypto.randomUUID()
   if(!n.title||n.live&&!n.body){out.textContent='Укажите заголовок и текст статьи.';return}
   const keys=new Set([...n.body.matchAll(/\[фото:([a-f0-9-]{36})\]/g)].map(m=>m[1]))
   if(keys.size>8){out.textContent='В статье можно разместить до 8 фотографий.';return}
   if(cover)keys.add(cover)
   if([...keys].some(k=>!photos[k])){out.textContent='Проверьте вставленные фотографии.';return}
   busy=true;out.textContent='Сохраняем…'
   try{
     const batch=f.writeBatch(db)
     if(n.live)batch.set(index(id),{at:n.at,revision:n.revision})
     else if(current?.live)batch.delete(index(id))
     for(const key of keys)batch.set(f.doc(db,path(id)+'/photos',key),{image:photos[key]})
     for(const old of current?.images||[])if(!keys.has(old))batch.delete(f.doc(db,path(id)+'/photos',old))
     batch.set(doc(id),{...n,images:[...keys]})
     await batch.commit()
     reset()
     out.textContent=!n.live?'Черновик сохранён.':n.at>Date.now()?'Запланировано на '+stamp(n.at):'Новость опубликована.'
     await library()
   }catch{out.textContent='Не удалось сохранить статью. Проверьте соединение и права доступа.'}
   finally{busy=false}
 }
 await library()
}
