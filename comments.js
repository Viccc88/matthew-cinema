import * as f from './assets/services.js?v=comments'
import config from './data/cloud.js'
const app=f.initializeApp(config),db=f.getFirestore(app),auth=f.getAuth(app)
const path=document.querySelector('#discussion').dataset.path||''
const form=document.querySelector('#comment-form'),submit=form.querySelector('button')
const list=document.querySelector('#comments'),out=document.querySelector('#feedback'),more=document.querySelector('#earlier')
const ref=id=>f.doc(db,path+'vlogComments',id)
const owner=id=>f.doc(db,path+'vlogAuthors',id)
let moderator=false,own=new Set(),rows=[],size=30,stop,stopOwners,ready=false
const date=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})
function draw(){
 if(!ready)return
 list.replaceChildren()
 more.hidden=rows.length<=size
 if(!rows.length)list.textContent='Здесь пока нет комментариев. Поделитесь первым впечатлением!'
 for(const d of rows.slice(0,size)){
   const r=d.data(),entry=document.createElement('article')
   entry.innerHTML='<div class="comment-info"><b></b><small></small><time></time></div><p></p>'
   entry.querySelector('b').textContent=r.name
   if(r.rating)entry.querySelector('small').textContent='★ '+r.rating+' / 5'
   entry.querySelector('time').textContent=date.format(r.at.toDate())
   entry.querySelector('p').textContent=r.body
   if(moderator||own.has(d.id)){
     const button=document.createElement('button')
     button.textContent='Удалить'
     button.onclick=async()=>{
       if(!confirm('Удалить комментарий?'))return
       button.disabled=true
       try{
         const batch=f.writeBatch(db)
         batch.delete(d.ref)
         batch.delete(owner(d.id))
         await batch.commit()
         out.textContent='Комментарий удалён.'
       }catch{out.textContent='Не удалось удалить комментарий.';button.disabled=false}
     }
     entry.append(button)
   }
   list.append(entry)
 }
}
function load(){
 stop?.()
 stop=f.onSnapshot(f.query(f.collection(db,path+'vlogComments'),f.orderBy('at','desc'),f.limit(size+1)),snap=>{
   rows=snap.docs.filter(d=>d.data().at)
   ready=true
   draw()
 },()=>{list.textContent='Не удалось загрузить комментарии. Обновите страницу.'})
}
more.onclick=()=>{size+=30;load()}
load()
auth.onAuthStateChanged(async user=>{
 stopOwners?.()
 own.clear()
 moderator=false
 draw()
 if(!user)return
 stopOwners=f.onSnapshot(f.query(f.collection(db,path+'vlogAuthors'),f.where('uid','==',user.uid)),snap=>{
   own=new Set(snap.docs.map(d=>d.id));draw()
 })
 if(user.emailVerified){
   const admin=await f.getDoc(f.doc(db,'private/admin')).catch(()=>null)
   if(user.uid===auth.currentUser?.uid&&admin?.exists()){moderator=true;draw()}
 }
})
await auth.authStateReady()
submit.disabled=false
form.onsubmit=async e=>{
 e.preventDefault()
 if(submit.disabled)return
 const name=form.elements.nickname.value.trim(),body=form.elements.body.value.trim(),rating=Number(form.elements.rating.value)
 if(!name||!body){out.textContent='Введите имя и текст комментария.';return}
 submit.disabled=true
 out.textContent='Публикуем…'
 try{
   const user=auth.currentUser||(await f.signInAnonymously(auth)).user
   const id=crypto.randomUUID(),batch=f.writeBatch(db),at=f.serverTimestamp()
   batch.set(ref(id),{name,body,rating,at})
   batch.set(owner(id),{uid:user.uid})
   batch.set(f.doc(db,'vlogCooldown',user.uid),{at,id})
   await batch.commit()
   form.elements.body.value=''
   form.elements.rating.value='0'
   out.textContent='Комментарий опубликован.'
 }catch(err){
   out.textContent=err.code==='permission-denied'?'Не удалось опубликовать. Между комментариями должно пройти 30 секунд.':'Не удалось опубликовать. Проверьте подключение и повторите попытку.'
 }finally{submit.disabled=false}
}
