'use strict'
const ext=['.js','.jsx','.ts','.tsx','.mjs','.cjs','.mts','.cts']
function join(parts){
 const out=[]
 for(const p of parts.join('/').split('/')){
   if(p==='..'){if(!out.length)return null;out.pop()}
   else if(p && p!=='.')out.push(p)
 }
 return out.join('/')
}
function imports(file,src){
 const base=file.split('/').slice(0,-1)
 const out=new Set()
 if(file.endsWith('.py')){
   function py(name){
     const dots=name.match(/^\.+/)?.[0].length||0
     if(dots>base.length+1)return
     const dir=dots?base.slice(0,base.length-dots+1):[]
     const path=join([...dir,name.slice(dots).replaceAll('.','/')])
     if(path)out.add('py:'+path)
   }
   for(const line of src.split('\n')){
     const match=line.trim().match(/^(?:from\s+([\w.]+)\s+)?import\s+([^#;]+)/)
     if(!match)continue
     const prefix=match[1]||''
     if(prefix&&!prefix.endsWith('.'))py(prefix)
     for(const part of match[2].replace(/[()]/g,'').split(',')){
       const name=part.trim().split(/\s/)[0]
       if(name&&name!=='*')py(prefix+(prefix&&!prefix.endsWith('.')?'.':'')+name)
     }
   }
 }else{
   const clean=src.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,s=>s.startsWith('/')?' ':s)
   const re=/\b(?:import\s*(?:\(\s*)?|require\s*\(\s*|from\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g
   for(const [,name] of clean.matchAll(re)){
     const path=join([...base,name])
     if(path!==null)out.add('js:'+path)
   }
 }
 return out
}
function resolveImport(ref,files){
 const path=ref.slice(3)
 if(ref.startsWith('py:'))return [path+'.py',path+'/__init__.py'].find(p=>files.has(p))
 const candidates=[path,...ext.map(e=>path+e),...ext.map(e=>(path?path+'/':'')+'index'+e)]
 if(/\.[cm]?jsx?$/.test(path))candidates.push(path.replace(/js(x?)$/,'ts$1'),path.replace(/\.js$/,'.tsx'))
 return candidates.find(p=>files.has(p))
}
// Tarjan's algorithm groups mutually reachable files.
function components(nodes,adj){
 const order=new Map(),low=new Map(),stack=[],active=new Set(),groups=[]
 const frames=[]
 function enter(v){
   low.set(v,order.size);order.set(v,order.size);active.add(v);stack.push(v)
   frames.push({v,next:adj.get(v).values()})
 }
 for(const root of nodes){
   if(order.has(root))continue
   enter(root)
   while(frames.length){
     const {v,next}=frames.at(-1)
     const {done,value:w}=next.next()
     if(!done){
       if(!order.has(w))enter(w)
       else if(active.has(w))low.set(v,Math.min(low.get(v),order.get(w)))
       continue
     }
     frames.pop()
     if(frames.length){
       const parent=frames.at(-1).v
       low.set(parent,Math.min(low.get(parent),low.get(v)))
     }
     if(order.get(v)===low.get(v)){
       const group=[]
       let member
       do{member=stack.pop();active.delete(member);group.push(member)}while(member!==v)
       groups.push(group.sort())
     }
   }
 }
 return groups
}
const limits={files:10000,bytes:128*1024*1024,each:2*1024*1024,refs:100000}
async function scan(files,progress=()=>{},cancelled=()=>false){
 const refs=new Map()
 let bytes=0,skipped=0,ignored=0,examined=0,count=0
 for(const file of files){
   if(cancelled())return null
   const full=file.webkitRelativePath||file.name
   if(typeof full!=='string'||full.startsWith('/')||full.split('/').some(p=>p==='.'||p==='..')){
     skipped++;continue
   }
   const path=file.webkitRelativePath?full.slice(full.indexOf('/')+1):full
   if(!eligible(path)){ignored++;continue}
   if(refs.has(path) || !Number.isSafeInteger(file.size) || file.size<0 || file.size>limits.each||bytes+file.size>limits.bytes||refs.size>=limits.files){skipped++;continue}
   try{
     bytes+=file.size
     const source=await file.text()
     if(typeof source!=='string'||source.length>file.size||source.includes('\0')){skipped++;continue}
     if(cancelled())return null
     const parsed=imports(path,source)
     if(cancelled())return null
     if(count+parsed.size>limits.refs){skipped++;continue}
     count+=parsed.size
     refs.set(path,parsed)
   }catch{skipped++}
   if(++examined%100===0){
     progress(refs.size)
     await new Promise(resolve=>setTimeout(resolve,0))
   }
 }
 if(cancelled())return null
 const result=graph(refs)
 result.scan={bytes,ignored,skipped,partial:skipped>0}
 return result
}
function graph(files){
 const nodes=[...files.keys()].sort()
 const edges=[],adj=new Map(),unresolved=[]
 for(const file of nodes){
   const deps=new Set()
   const source=files.get(file)
   for(const ref of typeof source==='string'?imports(file,source):source){
     const dep=resolveImport(ref,files)
     if(dep)deps.add(dep)
     else if(ref.startsWith('js:'))unresolved.push([file,ref.slice(3)])
   }
   adj.set(file,deps)
   for(const dep of deps)edges.push([file,dep])
 }
 const groups=components(nodes,adj)
 const cycles=groups.filter(g=>g.length>1||adj.get(g[0]).has(g[0]))
 const level=new Map()
 for(const group of groups){
   let depth=0
   for(const v of group)for(const d of adj.get(v))if(level.has(d))depth=Math.max(depth,level.get(d)+1)
   for(const v of group)level.set(v,depth)
 }
 return {nodes,edges,cycles,unresolved,levels:nodes.map(n=>level.get(n))}
}
function eligible(path){
  if(typeof path!=='string' || path.length>4096 || /[\\:\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(path) ||
     path.split('/').some(part=>!part || part==='.' || part==='..'))return false
 return !/(^|\/)(node_modules|target|dist|build|coverage|vendor|venv|__pycache__|\.([^/]+))\//i.test(path)&&
 !/(\.min\.js|\.d\.ts)$/.test(path)&&[...ext,'.py'].some(e=>path.endsWith(e))
}
if(typeof module!=='undefined')module.exports={graph,eligible,scan,limits}
