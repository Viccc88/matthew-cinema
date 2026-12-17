// Декоративный пиксельный пейзаж
function landscape(canvas){
 const c=canvas.getContext('2d')
 let seed=298
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 function box(x,y,w,h,color){
   c.fillStyle=color
   c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))
 }
 const sky=c.createRadialGradient(252,88,0,252,88,145)
 ;['#e1f9a4','#84b696','#416b69','#22373e','#121924','#0a0c10'].forEach((color,i)=>sky.addColorStop(i/5,color))
 box(0,0,400,160,sky)
 for(let i=0;i<350;i++)box(random()*400,random()*90,1,1,'rgba(239,255,201,'+random()*.7+')')
 for(let i=0;i<42;i++){
   let x=random()*400,y=random()*80
   for(let j=0;j<6;j++)box(x+random()*30,y+random()*5,random()*24,random()*3,'#b8e4ce0c')
 }
 function ridge(points,color,size){
   let y=0
   for(let x=0;x<400;x+=2){
     const k=points.findIndex(p=>p[0]>x),[a,b]=points[k-1],[d,e]=points[k]
     y=(b+(e-b)*(x-a)/(d-a)+Math.sin(x*.17)*2+random()*3)|0
     box(x,y,2,160,color)
     if(size && random()<.48){
       let h=Math.floor(size*(.22+random()*.78))
       box(x,y-h,1,h+6,color)
       for(let i=1;i<h;i++){
         let w=Math.floor(i*(.1+random()*.17))
         box(x-w,y-h+i,2*w+1,2,color)
       }
     }
   }
 }
 ridge([[0,40],[125,50],[173,28],[198,58],[215,45],[241,80],[284,64],[358,25],[400,50]],'#426962',0)
 ridge([[0,40],[130,38],[185,77],[202,70],[243,98],[281,79],[330,67],[380,42],[400,28]],'#284943',8)
 ridge([[0,30],[139,70],[203,96],[233,115],[270,104],[350,65],[400,57]],'#142e2d',17)
 ridge([[0,40],[140,87],[217,133],[264,122],[368,79],[400,72]],'#0c1a1b',30)
 ridge([[0,65],[165,117],[235,152],[324,125],[400,80]],'#090e10',48)
 for(let i=0;i<74;i++)box(130+random()*270,50+random()*99,1,1,'#daff86aa')
}
