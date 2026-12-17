// Два жилых дома в вечернем свете
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
let seed=79
const rand=()=> (seed=seed*16807%2147483647)/2147483647
function rect(x,y,w,h,color){
 ctx.fillStyle=color
 ctx.fillRect(x,y,w,h)
}
let glow=ctx.createRadialGradient(690,495,15,710,470,510)
;['#f37c5f','#bc4343','#602835','#231d28','#141517'].forEach((v,i)=>glow.addColorStop(i/4,v))
rect(0,0,1200,900,glow)
for(let i=0;i<600;i++)rect(rand()*1200,rand()*680,rand()*2,1.5,'#ffdedb77')
for(let i=0;i<80;i++){
 let x=rand()*1200,y=500+rand()*200
 rect(x,y,30+rand()*80,450,'#321f28')
}
function tower(x,y,k){
 ctx.save()
 ctx.translate(x,y)
 ctx.scale(k,k)
 rect(-53,-52,2,70,'#14151b')
 rect(-55,-56,6,6,'#ff5448')
 for(let side of [-1,1]){
   ctx.save()
   ctx.transform(side,side===1?.36:.52,0,1,0,0)
   const light=side===-1,w=light?158:224
   rect(0,0,w,1000,light?'#674047':'#26232f')
   rect(0,4,w,3,light?'#ff8b67':'#a95455')
   rect(w-9,15,17,1000,light?'#9b504b':'#342733')
   for(let r=0;r<24;r++){
     let yy=21+r*44
     rect(0,yy,w,2,'#170f19aa')
     rect(0,yy+7,w,24,light?'#75383a':'#381f28')
     for(let j=0;j<(light?5:10);j++){
       let xx=light?12+j*29:11+j*20
       if(light&&j===1)continue
       let on=rand()<.22
       rect(xx-2,yy+5,21,28,light?'#ba6256':'#51414b')
       rect(xx,yy+7,17,24,on?(rand()<.4?'#ffe1a0':'#ee9263'):(light?'#382736':'#131721'))
       rect(xx+7,yy+7,1,24,'#1c1824bb')
       if(on)rect(xx-4,yy+4,25,28,'#ffba6726')
       if(rand()>.6)rect(xx,yy+7,17,rand()*20,'#160d2488')
     }
   }
   ctx.restore()
 }
 ctx.restore()
}
tower(898,287,.75)
tower(555,102,1.12)
for(let i=0;i<45000;i++)rect(rand()*1200,rand()*900,2,2,rand()>.5?'#ffffff0d':'#0000001a')
