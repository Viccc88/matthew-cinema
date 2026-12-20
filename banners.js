import * as f from './assets/services.js?v=invite'
import {resize,zoomable} from './bar.js?v=invite'
const pages={home:'Главная',seats:'Выбор места',bar:'Кинобар',tickets:'Билеты'}
const original={birthday:'День рождения под ключ',ricco:'Mr. Ricco',candidate:'Выборы 2024',service:'Служба по контракту'}
const defaults=Object.fromEntries(Object.entries(original).map(([id,title])=>[id,{title,active:true,pages:Object.keys(pages)}]))
const directory=db=>f.doc(db,'public/banners')
const picture=(db,id)=>f.doc(db,'bannerImages',id)
export const read=s=>s.data()?.entries??defaults
export const local=id=>Object.hasOwn(original,id)
let stop,stopPhoto,lastScreen,chosen,dismissed
export function closeBanners(){
 stop?.();stopPhoto?.()
 stop=stopPhoto=null
}
function loadImage(db,id,img,live=false){
 if(local(id)){img.src='assets/promos/'+id+'.jpeg';return}
 const show=s=>{if(s.data()?.image)img.src=s.data().image}
 const error=()=>{img.alt='Изображение недоступно'}
 if(live)stopPhoto=f.onSnapshot(picture(db,id),show,error)
 else f.getDoc(picture(db,id)).then(show).catch(error)
}
export function displayBanner(db,screen,parent){
 if(screen!==lastScreen){lastScreen=screen;chosen=null;dismissed=false}
 if(dismissed)return
 const block=document.createElement('section')
 block.className='promos promo-'+screen
 block.innerHTML='<div><small>Реклама</small><button aria-label="Скрыть рекламу">×</button></div><img decoding="async" alt="">'
 const img=block.querySelector('img')
 zoomable(img)
 block.querySelector('button').onclick=()=>{dismissed=true;block.remove();closeBanners()}
 stop=f.onSnapshot(directory(db),s=>{
   const banners=read(s)
   const eligible=Object.keys(banners).filter(id=>banners[id].active&&banners[id].pages.includes(screen))
   if(!eligible.length){block.remove();stopPhoto?.();chosen=null;return}
   if(!eligible.includes(chosen)){
     const seen=(sessionStorage.mcPromoCycle||'').split(',').filter(id=>banners[id]?.active)
     let pool=eligible.filter(id=>!seen.includes(id))
     if(!pool.length){
       pool=eligible.filter(id=>id!==seen.at(-1))
       if(!pool.length)pool=eligible
       seen.splice(0,seen.length,...seen.filter(id=>!eligible.includes(id)))
     }
     chosen=pool[Math.floor(Math.random()*pool.length)]
     sessionStorage.mcPromoCycle=[...seen,chosen].join(',')
   }
   img.alt=banners[chosen].title
   if(img.dataset.id!==chosen){
     stopPhoto?.()
     img.removeAttribute('src')
     img.dataset.id=chosen
     loadImage(db,chosen,img,true)
   }
   if(block.isConnected)return
   if(screen==='home')parent.querySelector('.movie').append(block)
   else if(screen==='seats')parent.prepend(block)
   else if(screen==='bar')parent.querySelector('#products').before(block)
   else parent.append(block)
 },()=>block.remove())
}
export function bannerAdmin(db){
 const root=document.querySelector('main')
 root.innerHTML=`<a href="admin.html" class="back">← Управление кинотеатром</a>
 <h1>Рекламные баннеры</h1>
 <p>Баннеры для главной попадают в верхнюю ленту. В боковом блоке показывается один из них.</p>
 <div class="banner-layout"><form id="banner-editor">
 <h3>Новый баннер</h3>
 <label>Название<input name="titleText" maxlength="80" required placeholder="Например, акция кинобара"></label>
 <label>Изображение<input type="file" accept="image/jpeg,image/png,image/webp" required></label>
 <small>JPG, PNG или WebP до 20 МБ. Рекомендуем формат 3:4.</small>
 <img hidden class="banner-preview" alt="Предпросмотр баннера">
 <fieldset><legend>Где показывать</legend>${Object.entries(pages).map(([id,title])=>`<label class="available"><input type="checkbox" name="screen" value="${id}" checked>${title}</label>`).join('')}</fieldset>
 <label class="available"><input type="checkbox" name="active" checked>Включить показ</label>
 <div class="row"><button class="primary">Добавить баннер</button><button type="reset">Сбросить</button></div>
 <output aria-live="polite"></output></form>
 <section><h3 id="count">Баннеры</h3><div id="banner-list">Загрузка…</div></section></div>`
 const form=root.querySelector('form'),file=form.querySelector('[type=file]'),preview=form.querySelector('img'),save=form.querySelector('.primary'),out=form.querySelector('output'),list=root.querySelector('#banner-list')
 let editing=null,upload='',version=0
 function clear(){
   version++;editing=null;upload='';preview.hidden=true;preview.removeAttribute('src')
   file.required=true;save.disabled=false
   form.querySelector('h3').textContent='Новый баннер'
   save.textContent='Добавить баннер';out.textContent=''
 }
 form.onreset=clear
 file.onchange=async()=>{
   if(!file.files.length)return
   const v=++version
   save.disabled=true;out.textContent='Подготовка фото…'
   try{
     const data=await resize(file.files[0])
     if(version!==v)return
     upload=data;preview.src=data;preview.hidden=false;out.textContent=''
   }catch{
     if(version===v){file.value='';out.textContent='Не удалось загрузить фото. Проверьте размер и формат.'}
   }finally{if(version===v)save.disabled=false}
 }
 async function change(id,old,next,data=''){
   const ref=directory(db)
   await f.runTransaction(db,async tx=>{
     const entries={...read(await tx.get(ref))}
     if((old&&!entries[id])||(!old&&entries[id])||(old&&entries[id].revision!==old.revision))throw Error('changed')
     if(!next||data){
       if(!local(id)&&old)tx.delete(picture(db,id))
       delete entries[id]
     }
     if(next){
       const key=data&&old?crypto.randomUUID():id
       if(data)tx.set(picture(db,key),{image:data})
       entries[key]={...next,revision:crypto.randomUUID()}
     }
     tx.set(ref,{entries})
   })
 }
 form.onsubmit=async e=>{
   e.preventDefault()
   if(save.disabled)return
   const title=form.elements.titleText.value.trim(),screens=new FormData(form).getAll('screen')
   if(!title||!screens.length||(!editing&&!upload)){out.textContent='Укажите название, фото и хотя бы одну страницу.';return}
   save.disabled=true
   out.textContent='Сохранение…'
   try{
     await change(editing?.id||crypto.randomUUID(),editing?.item,{title,pages:screens,active:form.elements.active.checked},upload)
     form.reset();out.textContent='Баннер сохранён.';out.className='good'
   }catch{out.className='';out.textContent='Не удалось сохранить. Обновите список и попробуйте снова.'}
   finally{save.disabled=false}
 }
 stop=f.onSnapshot(directory(db),snap=>{
   const entries=Object.entries(read(snap))
   root.querySelector('#count').textContent='Включено '+entries.filter(([,b])=>b.active).length+' из '+entries.length
   list.replaceChildren()
   if(!entries.length)list.textContent='Баннеров пока нет.'
   for(const [id,item] of entries){
     const card=document.createElement('article')
     card.className='banner-card'
     card.innerHTML='<img><div><b></b><small></small><div class="actions"><button>Изменить</button><button></button><button class="remove">Удалить</button></div></div>'
     const img=card.querySelector('img')
     img.alt=item.title;loadImage(db,id,img);zoomable(img)
     card.querySelector('b').textContent=item.title
     card.querySelector('small').textContent=(item.active?'Включён':'Отключён')+' · '+item.pages.map(p=>pages[p]).join(', ')
     const [edit,toggle,remove]=card.querySelectorAll('button')
     edit.onclick=()=>{
       form.reset();editing={id,item}
       form.querySelector('h3').textContent='Изменить баннер'
       form.elements.titleText.value=item.title
       form.elements.active.checked=item.active
       for(const el of form.elements.screen)el.checked=item.pages.includes(el.value)
       file.required=false;preview.hidden=false
       if(img.getAttribute('src'))preview.src=img.src
       save.textContent='Сохранить изменения'
       form.scrollIntoView({block:'start'})
     }
     toggle.textContent=item.active?'Отключить':'Включить'
     async function modify(next){
       toggle.disabled=remove.disabled=true
       try{await change(id,item,next);if(editing?.id===id)form.reset()}
       catch{alert('Изменения не сохранены. Обновите страницу.')}
       finally{toggle.disabled=remove.disabled=false}
     }
     toggle.onclick=()=>modify({...item,active:!item.active})
     remove.onclick=()=>{if(confirm('Удалить баннер «'+item.title+'» из показа и списка?'))modify(null)}
     list.append(card)
   }
 },()=>{list.textContent='Не удалось загрузить список баннеров.'})
}
