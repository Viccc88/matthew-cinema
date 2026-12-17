import * as f from './assets/services.js'
let stream,timer,epoch=0
export function stopCamera(){
 epoch++
 clearTimeout(timer)
 stream?.getTracks().forEach(t=>t.stop())
 stream=null
}
export function control(db,show,ref,label){
 const $=q=>document.querySelector(q)
 $('main').innerHTML=`<h1>Управление кинотеатром</h1>
 <form><h3>Перенести премьеру</h3><label>Дата<input type="date" required></label><label>Время<input type="time" required></label>
 <p>Изменения появятся и в уже купленных билетах.</p><button class="primary">Сохранить</button><output></output></form>
 <section class="panel"><h2>Проверка билетов</h2><p>После сканирования действительный билет будет погашен.</p>
 <video muted playsinline hidden></video><output role="status"></output><button class="primary" id="scan">Сканировать QR</button>
 <p></p><label>Или загрузите фотографию QR-кода<input type="file" accept="image/*"></label></section>`
 $('[type=date]').value=show.date
 $('[type=time]').value=show.time
 $('form').onsubmit=async e=>{
   e.preventDefault()
   try{
     await f.setDoc(ref,{date:$('[type=date]').value,time:$('[type=time]').value})
     $('form output').textContent='Сохранено'
   }catch{$('form output').textContent='Не удалось сохранить дату.'}
 }
 let video=$('video'),out=$('[role=status]'),button=$('#scan'),file=$('[type=file]')
 function stop(){stopCamera();video.hidden=true;button.textContent='Сканировать QR'}
 async function validate(data){
   stop()
   out.className=''
   if(!/^MC1-[a-f0-9]{32}$/.test(data)){out.textContent='Чужой QR-код. Проход запрещён.';return}
   file.disabled=button.disabled=true
   out.textContent='Проверяем билет…'
   try{
     const list=await f.getDocs(f.collection(db,'tickets'))
     const t=list.docs.find(d=>d.data().code===data.slice(4))
     if(!t){out.textContent='Билет не найден. Проход запрещён.';return}
     const ok=await f.runTransaction(db,async tx=>{
       const item=(await tx.get(t.ref)).data()
       if(item.used)return false
       tx.update(t.ref,{used:true})
       return true
     })
     out.className=ok?'good':''
     out.textContent=(ok?'Проход разрешён':'Билет уже использован. Проход запрещён.')+'\n'+label(t.data().seat)
   }catch{out.textContent='Проверка не выполнена. Проверьте подключение.'}
   finally{file.disabled=button.disabled=false}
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
   out.className=''
   try{
     const img=await createImageBitmap(file.files[0])
     const code=decode(img,img.width,img.height)
     img.close()
     if(code)await validate(code)
     else out.textContent='Не удалось прочитать QR-код.'
   }catch{out.textContent='Не удалось открыть файл.'}
   file.value=''
 }
}
