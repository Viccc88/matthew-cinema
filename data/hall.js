export const hall='Зал 1'
export const seats=[
 {n:1,row:1,x:19,y:48},{n:8,row:1,x:81,y:48},
 {n:2,row:2,x:19,y:65},{n:7,row:2,x:81,y:65},
 ...[3,4,5,6].map((n,i)=>({n,row:3,x:20+20*i,y:85,vip:true}))
]
