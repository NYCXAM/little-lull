/** Stone bridges, and trees and haze round the foot of the pagodas. */
// Build the arch openings, voussoirs and parapets from the same profile.
export function stoneBridge(k,x,y,scale,kind){
 const {wrap,path,line,repeat,circle,grad,rect}=k
 const winter=kind==='snow', canal=kind==='canal'
 const half=canal?176:160,rise=winter?45:canal?51:42
 const holes=canal?[[-105,31,23],[0,51,40],[105,31,23]]:winter?[[0,58,39]]:[[0,39,36]]
 const crest=u=>-13-rise*(1-(u/half)**2)**1.6
 const curve=offset=>Array.from({length:65},(_,i)=>{
  const u=-half+2*half*i/64
  return (i?'L':'M')+u+' '+(crest(u)+offset).toFixed(2)
 }).join('')
 const stone=winter?['#c8cece','#a2aeb1','#778990']:canal?['#bbad93','#94816e','#6a6257']:['#d9cfb5','#b1a58e','#897e6e']
 const rim=winter?'#f2f7fa':canal?'#e3c898':'#e8deca'
 const opening=holes.map(([cx,r,h])=>`M${cx-r} 1a${r} ${h} 0 0 1 ${2*r} 0Z`).join('')
 const face=curve(0)+`V0H${-half}Z`+opening
 const key=k.id+'masonry'
 let a=`<defs><clipPath id="${key}"><path d="${face}" clip-rule="evenodd"/></clipPath></defs>`+
 path(face,grad(stone),'fill-rule="evenodd"')+
 `<g clip-path="url(#${key})">`+repeat(11,j=>{
  const v=-j*6
  return line(`M-180 ${v}h360`,'#4a504c',.65,'opacity=".42"')+
  repeat(18,n=>line(`M${-180+n*21+j%2*10} ${v}v-6`,'#575246',.7,'opacity=".42"'))
 })+'</g>'
 for(const [cx,r,h] of holes){
  const arc=(rx,ry)=>`M${cx-rx} 0a${rx} ${ry} 0 0 1 ${rx*2} 0`
  a+=path(arc(r,h)+`h-4a${r-4} ${h-5} 0 0 0 ${-2*(r-4)} 0Z`,'#4d514e')+
  line(arc(r+3.5,h+3.5),rim,7)+line(arc(r+7,h+7),stone[2],1)+
  repeat(21,j=>{const t=j*Math.PI/20;return line(`M${cx+r*Math.cos(t)} ${-h*Math.sin(t)}l${7*Math.cos(t)} ${-7*Math.sin(t)}`,stone[2],.9)})+
  path(`M${cx-5} ${-h-9}h10l-2 10h-6Z`,stone[1])+circle(cx,-h-5,1.6,rim)
 }
 a+=line(curve(1),stone[2],4)+line(curve(-1),rim,winter?5:3)+line(curve(-9),stone[0],2.2)+line(curve(-5),stone[1],1.15)
 const n=canal?24:20
 a+=repeat(n+1,j=>{
  const u=-half+2*half*j/n,v=crest(u)
  return rect(u-1.7,v-12,3.4,12,stone[0])+line(`M${u+1} ${v-10}v9`,stone[2],.8)+
   rect(u-2.6,v-13,5.2,2,rim)+circle(u,v-14,1.8,rim)
 })
 if(winter)a+=line(curve(-10),'#ffffff',2)+line('M-153-11q35-6 68-24M85-35q33 18 68 24','#fbffff',2.4)
 if(canal)a+=line(curve(4),'#f6c070',1.6)+repeat(10,j=>k.lit(-153+34*j,crest(-153+34*j)+5,9,'#ffba48',.55))
 return wrap(x,y,a,scale)
}

export function softenTowers(k){
 for(const key of ['baochu','leifeng']){
  const draw=k[key]
  k[key]=(x,y,s,opts)=>{
   const fine=key==='baochu'
   const trees=k.repeat(39,j=>{
    const dx=j*3-57+Math.sin(j*28)*2
    return k.oval(x+dx,y+8+Math.abs(dx)*.22+Math.sin(j*2)*5,5+j%4,6+j%5,['#577775','#658781','#77918a'][j%3])
   })
   return k.path(`M${x-128} ${y+46}q104 -70 248 -7v21h-248Z`,'#6e8e89')+
    `<g opacity="${fine?.57:.89}">${draw(x,y+5,s*(fine?.85:1),opts)}</g>`+trees+
    k.wrap(x,y+5,k.lit(0,0,113,k.tone('#e0efea'),fine?.44:.19),[1,.28])
  }
 }
}
