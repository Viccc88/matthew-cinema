import * as api from './assets/services.js'
import {premiere} from './data/schedule.js?v=bar'
export * from './assets/services.js'
export const original={...premiere,title:'6 комнат в майнкрафте',active:true}
const param=new URLSearchParams(location.search).get('film')
export const filmId=/^[a-f0-9-]{36}$/.test(param)?param:''
export const seatKey='mcSeat'+filmId
export function url(path,id=filmId){
 if(!id)return path
 const [base,hash]=path.split('#')
 return base+(base.includes('?')?'&':'?')+'film='+id+(hash?'#'+hash:'')
}
// Preserve original booking paths. Additional films use independent subcollections.
export let sharedId=filmId
export function setShared(id){sharedId=id}
function scope(path){
 if(path==='reviews'||path==='public/poster')return sharedId?'films/'+sharedId+'/'+path:path
 return filmId&&['tickets','sold','reviews','public/poster','private/barPayment'].includes(path)?'films/'+filmId+'/'+path:path
}
export const doc=(db,path,...rest)=>api.doc(db,scope(path),...rest)
export const collection=(db,path)=>api.collection(db,scope(path))
export const screening=(db,id)=>api.doc(db,id?'films/'+id:'public/show')
export const escapeTitle=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const describe=s=>s.title+' · '+new Date(s.date+'T12:00').toLocaleDateString('ru',{day:'numeric',month:'long',year:'numeric'})+' · '+s.time
export async function allFilms(db){
 const [first,others]=await Promise.all([api.getDoc(screening(db,'')),api.getDocs(api.collection(db,'films'))])
 return combine(first,others)
}
export function combine(first,others){
 const rows=[{...original,...first.data(),id:''},...others.docs.map(d=>({...d.data(),id:d.id}))].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
 const titles=new Map(rows.map(m=>[m.id,m.title]))
 for(const row of rows)row.title=titles.get(row.parent??row.id)||row.title
 return rows
}
export async function chooser(db,auth,target,kind){
 try{
   let films=await allFilms(db)
   if(kind==='home')films=films.filter(m=>m.active)
   if(kind==='tickets'||kind==='bar'){
     if(!auth.currentUser?.emailVerified)return
     const uid=auth.currentUser.uid
     const owned=await Promise.all(films.map(async m=>(await api.getDoc(api.doc(db,m.id?'films/'+m.id+'/tickets':'tickets',uid))).exists()))
     films=films.filter((_,i)=>owned[i])
   }
   if(!target.isConnected)return
   if(!films.length){if(kind==='home')target.textContent='Сейчас нет открытых сеансов.';return}
   if(films.length===1&&films[0].id===filmId&&kind!=='admin'&&kind!=='bar')return
   const heading=document.createElement('h3')
   heading.textContent={admin:'Сеанс для проверки и управления',tickets:'Мои билеты',home:'Выберите фильм',bar:'Заказ к билету'}[kind]
   const row=document.createElement('div')
   row.className='film-picks'
   for(const m of films){
     const a=document.createElement('a')
     a.href=url({home:'./',admin:'admin.html',tickets:'tickets.html',bar:'bar.html'}[kind],m.id)
     a.textContent=describe(m)+(m.active?'':' · Скрыт')
     if(m.id===filmId)a.setAttribute('aria-current','page')
     row.append(a)
   }
   target.replaceChildren(heading,row)
 }catch{target.textContent='Не удалось загрузить список фильмов. Обновите страницу.'}
}
export function addChooser(db,auth,kind,before){
 const box=document.createElement('div')
 box.className='film-picker'
 before.before(box)
 chooser(db,auth,box,kind)
}
