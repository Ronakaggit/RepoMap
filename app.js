'use strict'
const $=id=>document.getElementById(id)
const sample=new Map([
 ['main.ts',"import './ui'; import './store'; import './metrics'"],
 ['ui/index.ts',"export {Card} from './Card'; import '../store'"],
 ['ui/Card.tsx',"import '../format'"],['format.ts',''],
 ['store.ts',"import './cache'; import './api'"],['cache.ts',"import './store'"],
 ['api.ts',"import './format'"],['metrics.ts',"import './api'"]
])
let data,focusFile='',scale=1,serial=0,label='',note='',cycleIndex,visible
function html(parent,tag,value){
 const node=document.createElement(tag)
 node.textContent=value
 parent.append(node)
 return node
}
function fileButton(parent,path){
 const button=html(parent,'button',path)
 if(path===focusFile)button.className='active'
 else if(cycleIndex.has(path))button.className='warn'
 button.onclick=()=>{focusFile=path;draw()}
}
function listing(){
 const list=$('list')
 list.replaceChildren()
 const query=$('search').value.toLowerCase()
 for(const path of data.nodes)if(path.toLowerCase().includes(query))fileButton(list,path)
 if(!list.childElementCount)html(list,'small','No matching files')
}
function renderDetails(){
 const d=$('details')
 d.replaceChildren()
 html(d,'h2',focusFile||'Inspect a module')
 if(!focusFile)html(d,'p','Select a node or filename to isolate incoming and outgoing imports.')
 else{
   for(const [i,title] of ['Imports','Imported by'].entries()){
     const related=data.edges.filter(e=>e[i]===focusFile).map(e=>e[1-i])
     html(d,'h3',title+' · '+related.length)
     for(const path of related)fileButton(d,path)
   }
   const missing=data.unresolved.filter(e=>e[0]===focusFile)
   if(missing.length)html(d,'p','Unresolved relative paths: '+missing.map(e=>e[1]).join(', '))
 }
 for(const [i,group] of data.cycles.entries()){
   if(focusFile&&!group.includes(focusFile))continue
   html(d,'h3','Cycle group '+(i+1)).className='warn'
   for(const file of group)fileButton(d,file)
 }
}
function svgEl(parent,tag,attrs,text){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [key,val] of Object.entries(attrs))node.setAttribute(key,val)
 if(text!==undefined)node.textContent=text
 parent.append(node)
 return node
}
function zoom(amount){
 scale=Math.min(2,Math.max(.4,Math.round(amount*10)/10))
 const svg=$('canvas').firstChild
 svg.style.width=svg.viewBox.baseVal.width*scale+'px'
 svg.style.height=svg.viewBox.baseVal.height*scale+'px'
 $('zoom').textContent=Math.round(scale*100)+'%'
}
function draw(){
 listing();renderDetails()
 const canvas=$('canvas')
 canvas.replaceChildren()
 const edges=focusFile?data.edges.filter(e=>e.includes(focusFile)):data.edges
 const paths=focusFile?[...new Set([focusFile,...edges.flat()])]:data.nodes
 visible=paths.slice(0,60)
 const columns=new Map(),position=new Map()
 const outgoing=new Set(edges.filter(e=>e[0]===focusFile).map(e=>e[1]))
 for(const path of visible){
   const col=focusFile?(path===focusFile?1:outgoing.has(path)?2:0):-data.levels[data.nodes.indexOf(path)]
   if(!columns.has(col))columns.set(col,[])
   columns.get(col).push(path)
 }
 const height=Math.max(330,Math.max(0,...[...columns.values()].map(c=>c.length))*86+50)
 const width=Math.max(480,columns.size*234+10)
 const svg=svgEl(canvas,'svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 '+width+' '+height,width,height,role:'group','aria-label':'Local file imports'})
 const style=getComputedStyle(document.body),color=name=>style.getPropertyValue('--'+name).trim()
 const marker=svgEl(svgEl(svg,'defs',{}),'marker',{id:'tip',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto'})
 svgEl(marker,'path',{d:'M0 0 L10 5 L0 10 Z',fill:color('dim')})
 ;[...columns.keys()].sort((a,b)=>a-b).forEach((key,i)=>{
   const col=columns.get(key)
   col.forEach((path,j)=>position.set(path,[29+234*i,height/2+86*(j-(col.length-1)/2)]))
 })
 const drawn=edges.filter(([a,b])=>position.has(a)&&position.has(b))
 for(const [a,b] of drawn.slice(0,200)){
   const [x,y]=position.get(a),[u,v]=position.get(b)
   const cycle=cycleIndex.has(a)&&cycleIndex.get(a)===cycleIndex.get(b)
   let d
   if(a===b)d='M'+(x+60)+' '+(y-26)+'c-18 -28 66 -28 48 0'
   else if(x===u){
     const start=y<v?x+180:x, bend=y<v?start+30:start-30
     d=['M',start,y,'C',bend,y,bend,v,start,v].join(' ')
   }else{
     const start=x<u?x+180:x,end=x<u?u:u+180
     d=['M',start,y,'C',(start+end)/2,y,(start+end)/2,v,end,v].join(' ')
   }
   svgEl(svg,'path',{d,fill:'none',stroke:color(cycle?'warn':'dim'),'stroke-width':1.7,'marker-end':'url(#tip)'})
 }
 for(const [path,[x,y]] of position){
   const g=svgEl(svg,'g',{transform:'translate('+x+' '+y+')',tabindex:0,role:'button','aria-label':path})
   svgEl(g,'title',{},path)
   svgEl(g,'rect',{width:180,height:52,y:-26,rx:10,fill:color(path===focusFile?'soft':'panel'),stroke:color(cycleIndex.has(path)?'warn':'accent')})
   const name=path.split('/').pop(),dir=path.slice(0,-name.length)||'root'
   for(const [s,dy,size,tint] of [[name,-2,13,'ink'],[dir,15,11,'dim']])
     svgEl(g,'text',{x:11,y:dy,fill:color(tint),'font-family':'monospace','font-size':size},s.length>19?'…'+s.slice(-18):s)
   g.onclick=()=>{focusFile=path;draw()}
   g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.onclick()}}
 }
 const limited=paths.length>60||drawn.length>200
 $('notice').textContent=note+' '+(limited?'View limited to 60 files and 200 links. Select a file for its neighborhood.':'')
 $('stats').textContent=label+' · '+data.nodes.length+' files · '+data.edges.length+' imports · '+data.cycles.length+' cycle groups'
 zoom(scale)
 canvas.scrollLeft=0
 canvas.scrollTop=Math.max(0,(height*scale-canvas.clientHeight)/2)
}
function load(files,name,message=''){
 data=graph(files)
 cycleIndex=new Map()
 data.cycles.forEach((group,i)=>group.forEach(path=>cycleIndex.set(path,i)))
 focusFile='';label=name;note=message;scale=1;$('search').value=''
 draw()
}
$('pick').onclick=()=>$('folder').click()
$('folder').onchange=async e=>{
 const files=[...e.target.files]
 e.target.value=''
 if(!files.length)return
 const job=++serial,chosen=new Map()
 let bytes=0,skipped=0
 $('notice').textContent='Reading local files…'
 for(const file of files){
   if(job!==serial)return
   const path=file.webkitRelativePath.split('/').slice(1).join('/')
   if(!eligible(path))continue
   if(file.size>512000||bytes+file.size>12000000||chosen.size>=400){skipped++;continue}
   try{chosen.set(path,await file.text());bytes+=file.size}catch{skipped++}
 }
 if(job!==serial)return
 load(chosen,'Folder',(chosen.size?'':'No supported files read. ')+(skipped?skipped+' source files skipped due to limits or read errors.':''))
}
$('search').oninput=listing
$('demo').onclick=()=>{serial++;load(sample,'Demo')}
$('all').onclick=()=>{focusFile='';draw()}
$('theme').onclick=()=>{$('theme').textContent=document.body.classList.toggle('light')?'Dark mode':'Light mode';draw()}
$('plus').onclick=()=>zoom(scale+.2)
$('minus').onclick=()=>zoom(scale-.2)
$('zoom').onclick=()=>zoom(1)
function download(blob,ext){
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download='repomap.'+ext;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),5000)
}
$('export').onclick=async()=>{
 const ext=$('format').value.toLowerCase()
 if(ext==='json')return download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),ext)
 const svg=$('canvas').firstChild.cloneNode(true)
 svg.removeAttribute('style')
 const bg=document.createElementNS(svg.namespaceURI,'rect')
 bg.setAttribute('width','100%');bg.setAttribute('height','100%')
 bg.setAttribute('fill',getComputedStyle(document.body).getPropertyValue('--bg').trim());svg.prepend(bg)
 const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'})
 if(ext==='svg')return download(blob,ext)
 const image=new Image(),url=URL.createObjectURL(blob)
 try{
   image.src=url;await image.decode()
   const c=document.createElement('canvas')
   c.width=image.width;c.height=image.height
   c.getContext('2d').drawImage(image,0,0)
   const png=await new Promise(r=>c.toBlob(r))
   if(!png)throw Error()
   download(png,'png')
 }catch{$('notice').textContent='PNG export failed. Try SVG.'}finally{URL.revokeObjectURL(url)}
}
load(sample,'Demo')

