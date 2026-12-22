import * as f from './assets/services.js?v=comments'
const key='mc-invitation:'+new URL('.',location.href).pathname
const pattern=/^[a-f0-9-]{36}$/
const token=location.hash.startsWith('#invite=')?location.hash.slice(8):''
if(token)history.replaceState(null,'',location.pathname+location.search)
window.addEventListener('hashchange',e=>{
 if(location.hash.startsWith('#invite=')){
   e.stopImmediatePropagation()
   location.reload()
 }
})
const invite=db=>f.doc(db,'private/invite')
const venue=db=>f.doc(db,'private/venue')

export function restricted(error){
 document.body.classList.add('locked')
 document.title='Matthew Cinema'
 document.querySelector('main').innerHTML='<section class="panel gate"><h1>'+
 (error?'Нет связи с кинотеатром':'Доступ ограничен')+'</h1><p>'+
 (error?'Проверьте подключение и повторите попытку.':'Откройте действующую ссылку-приглашение от организатора показа.')+
 '</p>'+(error?'<button class="primary">Повторить</button>':'<a class="back" href="admin.html">Вход для администратора →</a>')+'</section>'
 if(error)document.querySelector('.gate button').onclick=()=>location.reload()
}
export async function enter(db,auth){
 await auth.authStateReady()
 const user=auth.currentUser
 let admin=false
 if(user?.emailVerified){
   try{admin=(await f.getDoc(f.doc(db,'private/admin'))).exists()}
   catch(e){if(e.code!=='permission-denied')throw e}
 }
 if(!admin){
   const value=token||sessionStorage.getItem(key)||localStorage.getItem(key)
   if(!pattern.test(value))return null
   if(token)sessionStorage.setItem(key,token)
   if(!user)await f.signInAnonymously(auth)
   const uid=auth.currentUser.uid
   if(token||sessionStorage.getItem(key)||localStorage.getItem(key+'-uid')!==uid){
     try{await f.setDoc(f.doc(db,'passes',uid),{token:value})}
     catch(e){
       if(e.code!=='permission-denied')throw e
       sessionStorage.removeItem(key)
       return null
     }
   }
   localStorage.setItem(key,value)
   localStorage.setItem(key+'-uid',uid)
   sessionStorage.removeItem(key)
 }
 const uid=auth.currentUser.uid
 auth.onAuthStateChanged(u=>{if(u?.uid!==uid&&!document.body.dataset.registering)location.reload()})
 return new Promise((resolve,reject)=>{
   let opened=false
   f.onSnapshot(venue(db),{includeMetadataChanges:true},snap=>{
     if(snap.metadata.fromCache)return
     if(!snap.exists())return reject(Error('Missing venue'))
     opened=true
     resolve(snap.data())
   },e=>{
     if(e.code!=='permission-denied')return reject(e)
     if(auth.currentUser?.uid!==uid)return
     localStorage.removeItem(key)
     localStorage.removeItem(key+'-uid')
     if(opened)location.reload()
     else resolve(null)
   })
 })
}
export async function invitations(db){
 const main=document.querySelector('main')
 main.innerHTML='<a class="back" href="admin.html">← Управление кинотеатром</a><h1>Приглашения</h1><section class="panel"><p>Отправьте ссылку друзьям. Любой, кто её получит, сможет открыть кинотеатр. Для билета потребуется подтверждённая почта.</p><label>Ссылка для гостей<input readonly></label><div class="row"><button class="primary">Скопировать ссылку</button><button>Заменить ссылку</button></div><output role="status"></output></section>'
 const input=main.querySelector('input'),out=main.querySelector('output')
 const [copy,rotate]=main.querySelectorAll('button')
 const set=t=>input.value=new URL('./#invite='+t,location.href).href
 copy.disabled=rotate.disabled=true
 let current=(await f.getDoc(invite(db))).data().token
 set(current)
 copy.disabled=rotate.disabled=false
 copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(input.value);out.textContent='Ссылка скопирована.'}
   catch{input.select();out.textContent='Скопируйте выделенную ссылку.'}
 }
 rotate.onclick=async()=>{
   if(!confirm('Старая ссылка перестанет работать. Всем гостям, включая владельцев билетов, понадобится новая. Заменить ссылку?'))return
   copy.disabled=rotate.disabled=true
   try{
     const next=crypto.randomUUID()
     await f.runTransaction(db,async tx=>{
       if((await tx.get(invite(db))).data().token!==current)throw Error('changed')
       tx.set(invite(db),{token:next})
       tx.update(venue(db),{revision:crypto.randomUUID()})
     })
     set(current=next)
     out.textContent='Старая ссылка отключена. Отправьте гостям новую.'
   }catch{out.textContent='Обновите страницу и проверьте текущую ссылку.'}
   finally{copy.disabled=rotate.disabled=false}
 }
}

