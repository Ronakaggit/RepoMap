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
   const clean=src.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/[^\n]*/gm,'')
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
 function visit(v){
   low.set(v,order.size);order.set(v,order.size);active.add(v);stack.push(v)
   for(const w of adj.get(v)){
     if(!order.has(w)){visit(w);low.set(v,Math.min(low.get(v),low.get(w)))}
     else if(active.has(w))low.set(v,Math.min(low.get(v),order.get(w)))
   }
   if(order.get(v)===low.get(v)){
     const group=[]
     let w
     do{w=stack.pop();active.delete(w);group.push(w)}while(w!==v)
     groups.push(group.sort())
   }
 }
 for(const v of nodes)if(!order.has(v))visit(v)
 return groups
}
function graph(files){
 const nodes=[...files.keys()].sort()
 const edges=[],adj=new Map(),unresolved=[]
 for(const file of nodes){
   const deps=new Set()
   for(const ref of imports(file,files.get(file))){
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
 return !/(^|\/)(node_modules|dist|build|coverage|vendor|venv|__pycache__|\.([^/]+))\//i.test(path)&&
 !/(\.min\.js|\.d\.ts)$/.test(path)&&[...ext,'.py'].some(e=>path.endsWith(e))
}
if(typeof module!=='undefined')module.exports={graph,eligible}

