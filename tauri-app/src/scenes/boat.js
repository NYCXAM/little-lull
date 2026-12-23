/** The awning boat on the canal, with its boatman. */
export function canalBoat(k,x,y,scale){
 const {wrap,path,line,rect,oval,circle,grad,lit,repeat}=k
 const wood=grad(['#a9683e','#563329','#281f20'])
 const fabric=grad(['#928973','#494f4b','#26363a','#182829'])
 const light=grad(['#ffe290','#df7027','#af3925'],{lit:true})
 const lantern=(u,v)=>wrap(u,v,line('M0-11V8','#5b3929',1.4)+lit(0,0,14,'#ff9d35',.9)+
  oval(0,0,4.5,6,light)+line('M-3-5h6m-6 10h6','#5c2f23',1.1)+line('M0 6v4','#f7ab47',1))
 const roof=path('M-31-22Q-29-55 10-57Q42-59 54-39L42-25Z',fabric)+
 repeat(8,j=>line(`M${-27+j*9} -25Q${-25+j*9} -47 ${3+j*6} ${-56+j*.55}`,'#ad9874',1,'opacity=".57"'))+
 path('M-31-20V-29Q-20-59 12-43Q25-37 26-20Z','#1a272b')+
 line('M-32-20V-29Q-20-59 12-43Q25-37 27-20','#c1a073',3.4)+
 path('M-23-15V-28Q-9-49 11-35L19-17Z','#764729')+
 rect(-17,-31,28,16,'#3d3231')+
 repeat(3,j=>rect(-14+j*8,-29,6,11,light,'opacity=".74"'))+
 path('M24-26L54-39 51-19 26-10Z','#593721')+
 repeat(4,j=>line(`M${27+j*7} ${-25-j*3}v13`,'#d18a49',2.6))+
 line('M25-25L54-38M26-10L54-23','#30282b',2.4)
 const rower=wrap(-7,-13,
 path('M-9-2Q-9-16-4-17H4Q8-14 9-2Z','#3a5966')+
 path('M-7-14L-1-10 4-16 6-13 0-6Z','#e0c5a2')+
 circle(0,-20,4.6,'#edbd87')+circle(2,-19.5,.8,'#332922')+
 path('M-11-21L0-27 12-21Z','#dcac5f')+line('M-10-21H11','#936133',1.6)+
 line('M-6-11L-9-6 2-5M6-12L11-9 17-5','#648292',3.8)+circle(17,-5,2,'#e8bc8c'))
 const hull=path('M-52-18Q-5-6 57-29Q51-11 14 0Q-25 7-43-3Z',wood)+
 path('M-51-17L-29-26 54-29Q3-10-51-17Z','#362920')+
 line('M-51-17Q-5-6 57-29','#c48a50',2.7)+line('M-43-7Q-16 3 46-18','#a66537',1.7)+
 repeat(7,j=>circle(-38+j*11,-8-j*j*.17,1.1,'#d6ad75'))+
 line('M-46-17L-42-28M-42-27L-23-29M35-23V-32','#563727',2.3)
 const oar=line('M-16-26L48 5','#472d22',3.2)+line('M-16-27L46 3','#b98254',1.2)+
 path('M39 2L44 0 68 9 62 12Z','#865138')
 const boat=roof+hull+rower+lantern(-33,-21)+lantern(28,-25)+oar
 return wrap(x,y,k.mirror(boat,3,.29,.58)+oval(-3,3,48,4,'#132c39','opacity=".52"')+
  '<g class="ripple">'+boat+'</g>'+
  line('M-65 0q23 11 54 6M21 6l23-3M50 12q12 4 26-1M-49 13h24','#f0d2a5',1.4,'opacity=".67"')+
  repeat(9,j=>line(`M${-34+j*7} ${8+j%4*5}h${5+j%3*4}`,j%2?'#d19b59':'#354552',1.6,'opacity=".7"')),scale)
}
