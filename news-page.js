import * as f from './assets/services.js?v=comments'
import config from './data/cloud.js'
import {enter,restricted} from './invite.js?v=news'
import {categories,articleLink,story,cards,subscribeNews,watchNews,useDatabase} from './news.js'
const app=f.initializeApp(config),db=f.getFirestore(app),auth=f.getAuth(app)
const main=document.querySelector('main'),id=new URLSearchParams(location.search).get('id')
useDatabase(db)
await auth.authStateReady()
const access=await enter(db,auth).catch(()=>null)
if(access){
 document.body.classList.remove('locked')
 watchNews(db)
 const logout=document.querySelector('#logout')
 logout.hidden=!auth.currentUser?.email
 logout.onclick=async()=>{await f.signOut(auth);location.href='./'}
}
if(!id){
 if(!access)restricted(false)
 else{
   main.innerHTML='<h1>Новости кинотеатра</h1><div class="filters"></div><div class="news-grid">Загрузка…</div>'
   const filters=main.querySelector('.filters'),grid=main.querySelector('.news-grid')
   let category='Все',items=[]
   function update(){
     for(const b of filters.children)b.setAttribute('aria-pressed',category===b.textContent)
     cards(grid,items.filter(n=>category==='Все'||n.category===category))
     if(!grid.children.length)grid.textContent='Здесь пока нет публикаций.'
   }
   for(const name of ['Все',...categories]){
     const b=document.createElement('button')
     b.textContent=name;b.onclick=()=>{category=name;update()};filters.append(b)
   }
   subscribeNews(news=>{items=news;update()})
 }
}else if(/^[a-f0-9-]{36}$/.test(id)){
 let rev
 const unavailable=()=>{main.innerHTML='<h1>Новость недоступна</h1><p>Проверьте ссылку. Для закрытых новостей сначала откройте приглашение кинотеатра.</p>'}
 f.onSnapshot(f.doc(db,'news',id),snap=>{
   if(snap.metadata.fromCache&&!snap.exists())return
   const n=snap.data()
   if(!n)return unavailable()
   if(rev===n.revision)return
   if(rev)return location.reload()
   rev=n.revision
   const preview=!n.live||n.at>Date.now()
   if(!preview)localStorage.setItem('mcRead:'+id,rev)
   document.title=n.title+' — Matthew Cinema'
   main.innerHTML='<div class="news-reader"><div class="row"><a href="news.html">← Все новости</a><button class="share">Поделиться</button></div><article class="story"></article><div class="emojis"></div></div>'
   const reader=main.firstChild
   if(!access)reader.querySelector('a').remove()
   const share=reader.querySelector('.share')
   share.onclick=async()=>{
     const url=new URL(articleLink(id),location.href).href
     try{await navigator.clipboard.writeText(url);share.textContent='Ссылка скопирована'}
     catch{prompt('Ссылка на статью',url)}
   }
   story(reader.querySelector('article'),{...n,id})
   if(preview){share.hidden=true;reader.querySelector('article').prepend('Предпросмотр · ');return}
   const emojis=reader.querySelector('.emojis')
   f.onSnapshot(f.collection(db,'news/'+id+'/reactions'),s=>{
     emojis.replaceChildren()
     for(const emoji of ['❤️','🔥','👍','😂']){
       const b=document.createElement('button')
       const chosen=s.docs.some(d=>d.id===auth.currentUser?.uid&&d.data().emoji===emoji)
       b.textContent=emoji+' '+s.docs.filter(d=>d.data().emoji===emoji).length
       b.setAttribute('aria-pressed',chosen)
       b.onclick=async()=>{
         b.disabled=true
         try{
           const user=auth.currentUser||(await f.signInAnonymously(auth)).user
           const ref=f.doc(db,'news/'+id+'/reactions',user.uid)
           if(chosen)await f.runTransaction(db,async tx=>tx.delete(ref))
           else await f.setDoc(ref,{emoji})
         }catch{alert('Не удалось сохранить реакцию. Повторите попытку.')}
         finally{b.disabled=false}
       }
       emojis.append(b)
     }
   },()=>emojis.replaceChildren())
   if(n.comments){
     reader.append(document.querySelector('#comments-template').content.cloneNode(true))
     document.querySelector('#discussion').dataset.path='news/'+id+'/'
     import('./comments.js?v=news')
   }
 },unavailable)
}else restricted(false)
