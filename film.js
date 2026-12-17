import * as raw from './assets/services.js?v=invite'
import * as f from './cinema.js?v=invite'
const fallback='assets/poster.svg'
const observers=[]
export function closeFilm(){observers.splice(0).forEach(stop=>stop())}
function watchPoster(db,preview,active,id=f.sharedId){
 observers.push(f.onSnapshot(raw.doc(db,id?'films/'+id+'/public/poster':'public/poster'),s=>{
   if(active())preview.src=s.data()?.image||fallback
 },()=>{if(active())preview.src=fallback}))
}
function reviews(root,db,user,admin,id=f.sharedId){
 const path=id?'films/'+id+'/reviews':'reviews'
 root.innerHTML=`<div class="row"><h2>Рецензии зрителей</h2><strong class="rating"></strong></div>
 ${admin?'':user?`<details class="composer"><summary>Написать рецензию</summary>
 <form><label>Имя или псевдоним<input name="author" required maxlength="36" placeholder="Как вас подписать?"></label>
 <fieldset><legend>Ваша оценка</legend><div class="stars">
 ${[1,2,3,4,5].map(i=>`<label><input type="radio" name="score" value="${i}" required aria-label="${i} из 5"><span>★</span></label>`).join('')}
 </div></fieldset>
 <label>Рецензия<textarea name="review" required maxlength="2000" rows="5" placeholder="Что запомнилось после просмотра?"></textarea></label>
 <p>Ваше имя, оценку и текст увидят все посетители.</p>
 <button class="primary" disabled>Опубликовать</button></form></details>`:
 '<a href="#reviews" class="primary">Войти и написать рецензию</a>'}
 <output aria-live="polite"></output><div class="opinions">Загрузка…</div>`
 const q=s=>root.querySelector(s),form=q('form'),out=q('output'),list=q('.opinions')
 let dirty=false
 if(form){
   form.oninput=()=>{dirty=true}
   form.onsubmit=async e=>{
     e.preventDefault()
     const data=new FormData(form)
     const review={name:data.get('author').trim(),rating:Number(data.get('score')),body:data.get('review').trim()}
     if(!review.name||!review.body){out.textContent='Заполните имя и текст рецензии.';return}
     form.querySelector('button').disabled=true
     try{
       await f.setDoc(raw.doc(db,path,user.uid),review)
       dirty=false
       q('details').open=false
       out.textContent='Рецензия опубликована.'
     }catch{out.textContent='Не удалось сохранить рецензию. Попробуйте ещё раз.'}
     finally{form.querySelector('button').disabled=false}
   }
 }
 observers.push(f.onSnapshot(raw.collection(db,path),snap=>{
   const docs=snap.docs
   const avg=docs.reduce((v,d)=>v+d.data().rating,0)/docs.length
   q('.rating').textContent=docs.length?'★ '+avg.toLocaleString('ru',{minimumFractionDigits:1,maximumFractionDigits:1})+' / 5 · '+docs.length:''
   if(form){
     const mine=docs.find(d=>d.id===user.uid)?.data()
     if(!dirty){
       form.reset()
       if(mine){
         form.elements.author.value=mine.name
         form.elements.score.value=mine.rating
         form.elements.review.value=mine.body
       }
     }
     q('summary').textContent=mine?'Изменить мою рецензию':'Написать рецензию'
     q('form button').textContent=mine?'Сохранить изменения':'Опубликовать'
     q('form button').disabled=false
   }
   list.replaceChildren()
   if(!docs.length)list.textContent='Пока нет рецензий.'
   for(const d of docs){
     const r=d.data(),entry=document.createElement('article')
     entry.innerHTML='<div class="row"><b></b><span class="rating"></span></div><p></p>'
     entry.querySelector('b').textContent=r.name
     entry.querySelector('span').textContent='★ '+r.rating+' / 5'
     entry.querySelector('p').textContent=r.body
     if(admin||d.id===user?.uid){
       const del=document.createElement('button')
       del.textContent='Удалить рецензию'
       del.onclick=async()=>{
         if(!confirm('Удалить рецензию автора «'+r.name+'»?'))return
         dirty=false
         try{
           await f.runTransaction(db,async tx=>{tx.delete(d.ref)})
           out.textContent='Рецензия удалена.'
         }catch{out.textContent='Не удалось удалить рецензию.'}
       }
       entry.append(del)
     }
     list.append(entry)
   }
 },()=>{list.textContent='Не удалось загрузить рецензии.'}))
}
export function filmPage(db,auth,row,id,session,focus){
 watchPoster(db,row.querySelector('.poster'),()=>true,id)
 const details=row.querySelector('.film-reviews'),root=details.querySelector('div')
 const user=auth.currentUser
 reviews(root,db,user?.emailVerified?user:null,false,id)
 const link=root.querySelector('a')
 if(link)link.href=f.url('./#reviews',session)
 if(focus){
   details.open=true
   root.querySelector('details').open=true
   details.scrollIntoView()
 }
}
export async function encode(file){
 if(file.size>20*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error()
 const img=await createImageBitmap(file)
 try{
   const c=document.createElement('canvas')
   const scale=Math.min(1,1000/img.width,1500/img.height)
   c.width=Math.max(1,Math.round(img.width*scale))
   c.height=Math.max(1,Math.round(img.height*scale))
   const ctx=c.getContext('2d')
   ctx.fillStyle='#141517';ctx.fillRect(0,0,c.width,c.height)
   ctx.drawImage(img,0,0,c.width,c.height)
   for(const quality of [.91,.82,.7,.55,.4]){
     const image=c.toDataURL('image/jpeg',quality)
     if(image.length<=800000)return image
   }
   throw Error()
 }finally{img.close()}
}
export function filmAdmin(db){
 const tools=document.querySelector('#film-tools')
 tools.insertAdjacentHTML('beforeend',`<div class="poster-edit"><img class="poster" src="${fallback}" alt="Предпросмотр постера">
 <div><label>Выбрать постер<input type="file" accept="image/png,image/jpeg,image/webp"></label>
 <p>JPG, PNG или WebP до 20 МБ. Рекомендуем пропорции 2:3.</p>
 <button class="primary" disabled>Опубликовать постер</button>
 <button class="restore">Вернуть заглушку</button><output aria-live="polite"></output></div></div><section class="moderation"></section>`)
 const q=s=>tools.querySelector(s),input=q('input'),img=q('img'),save=q('.primary'),reset=q('.restore'),out=q('output')
 let preview=''
 const lock=busy=>{input.disabled=reset.disabled=busy;save.disabled=busy||!preview}
 watchPoster(db,img,()=>!preview&&!input.disabled)
 input.onchange=async()=>{
   if(!input.files.length)return
   lock(true)
   out.textContent='Подготовка постера…'
   try{
     preview=await encode(input.files[0])
     img.src=preview
     out.textContent='Проверьте изображение перед публикацией.'
   }catch{out.textContent='Не удалось открыть фото. Проверьте формат и размер.'}
   finally{input.value='';lock(false)}
 }
 async function publish(image){
   lock(true)
   out.textContent='Сохранение…'
   try{
     await f.setDoc(f.doc(db,'public/poster'),{image})
     img.src=image||fallback
     preview=''
     out.textContent=image?'Постер опубликован.':'Заглушка восстановлена.'
   }catch{out.textContent='Не удалось сохранить постер. Попробуйте ещё раз.'}
   finally{lock(false)}
 }
 save.onclick=()=>publish(preview)
 reset.onclick=()=>{if(confirm('Заменить текущий постер заглушкой?'))publish('')}
 reviews(q('.moderation'),db,null,true)
 if(location.hash==='#poster'){tools.open=true;tools.scrollIntoView()}
}
