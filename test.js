const {test}=require('node:test')
const assert=require('node:assert/strict')
const {graph,eligible}=require('./graph')
const parse=obj=>graph(new Map(Object.entries(obj)))
test('TS imports, re-export and directory index',()=>{
 const g=parse({'main.ts':"import './a'; export {foo} from './ui'; import './a'",'a.ts':'','ui/index.tsx':"import '../a.js'"})
 assert.deepEqual(g.edges,[['main.ts','a.ts'],['main.ts','ui/index.tsx'],['ui/index.tsx','a.ts']])
 assert.deepEqual(g.levels,[0,2,1])
})
test('CommonJS and literal dynamic imports',()=>{
 const g=parse({'a.cjs':"require('./b'); import('./b');require('fs')",'b.js':"require('./a')"})
 assert.equal(g.edges.length,2)
 assert.deepEqual(g.cycles,[['a.cjs','b.js']])
})
test('relative and absolute Python imports',()=>{
 const g=parse({'pkg/a.py':'from . import b','pkg/b.py':'import pkg.a as a','main.py':'from pkg.a import run'})
 assert.deepEqual(g.cycles,[['pkg/a.py','pkg/b.py']])
 assert.equal(g.edges.length,3)
})
test('self import',()=>assert.deepEqual(parse({'a.js':"import './a'"}).cycles,[['a.js']]))
test('unresolved paths and comments',()=>{
 const g=parse({'a.js':"// import './a'\n/* require('./q') */\nimport './missing'; import '../../outside'"})
 assert.deepEqual(g.unresolved,[['a.js','missing']])
 assert.equal(g.edges.length,0)
})
test('filters',()=>{
 for(const p of ['node_modules/a.js','x/.git/b.py','.venv/x.py','dist/x.js','secret.env','x.d.ts'])assert.ok(!eligible(p))
 assert.ok(eligible('src/widgets/main.tsx'))
})
test('empty folder',()=>assert.deepEqual(graph(new Map()).nodes,[]))
test('400 node chain',()=>{
 const files=new Map(Array.from({length:400},(_,i)=>[i+'.js',i?"import './"+(i-1)+"'":'']))
 const g=graph(files)
 assert.equal(g.edges.length,399)
 assert.equal(Math.max(...g.levels),399)
})


const {scan,limits}=require('./graph')
test('10000 files in one deep cycle',()=>{
 const size=10000
 const items=new Map(Array.from({length:size},(_,i)=>[i+'.js',"import './"+((i+1)%size)+"'"]))
 const g=graph(items)
 assert.equal(g.cycles.length,1)
 assert.equal(g.cycles[0].length,size)
})
test('directed acyclic chain with 10000 levels',()=>{
 const g=graph(new Map(Array.from({length:10000},(_,i)=>[i+'.js',i===9999?'':"import './"+(i+1)+"'"])))
 assert.equal(g.levels[0],9999)
 assert.deepEqual(g.cycles,[])
})
test('scan counts excluded, unreadable and oversized files',async()=>{
 const f={size:1,name:'file.js',text:async()=>''}
 const g=await scan([f,{...f,name:'.env'},{...f,name:'big.ts',size:limits.each+1},{...f,name:'bad.js',text:async()=>{throw Error()}}])
 assert.equal(g.scan.skipped,2)
 assert.equal(g.scan.ignored,1)
 assert.ok(g.scan.partial)
 assert.equal(await scan([f],()=>{},()=>true),null)
})
test('scan 10001 files and report truncation',async()=>{
 const g=await scan(Array.from({length:10001},(_,i)=>({name:i+'.js',size:1,text:async()=>''})))
 assert.equal(g.nodes.length,10000)
 assert.equal(g.scan.skipped,1)
})
test('ignore inline comments',()=>assert.deepEqual(parse({'a.js':"let a=1 // require('./a')"}).cycles,[]))

test("browser privacy defaults",()=>{
 const html=require("node:fs").readFileSync(require("node:path").join(__dirname,"index.html"),"utf8")
 for(const directive of ["default-src 'none'","base-uri 'none'","form-action 'none'","connect-src 'none'","no-referrer"])assert.ok(html.includes(directive),directive)
 assert.doesNotMatch(html,/<script(?! src="[\w.-]+\.js")/i)
})
test('reject ambiguous paths and limit repeated file reads',async()=>{
 const {scan,limits}=require('./graph')
 for(const path of ['../a.js','src/../a.js','a//b.js','src/\u202efile.ts','C:/a.py','a\n.js'])assert.equal(eligible(path),false)
 let calls=0
 const item={name:'one.js',size:1,text:async()=>{calls++;return ''}}
 const result=await scan([item,item,{...item,name:'two.js',size:-1}])
 assert.equal(calls,1)
 assert.equal(result.scan.skipped,2)
 const unreadable={name:'bad.js',size:limits.each,text:async()=>{throw Error()}}
 const bad=await scan(Array(70).fill(unreadable))
 assert.equal(bad.scan.bytes,limits.bytes)
})

test('skip binary, inconsistent or ambiguous input without parsing it',async()=>{
 const file={name:'a.ts',size:3,text:async()=>'x\0y'}
 const g=await scan([file,{...file,name:'b.js',text:async()=>'long'},
   {...file,webkitRelativePath:'../outside.js'}, {...file,webkitRelativePath:'/absolute.py'},
   {...file,name:'real.js',text:async()=>'abc'}])
 assert.equal(g.scan.skipped,4)
 assert.deepEqual(g.nodes,['real.js'])
})

test('browser entry points keep untrusted text out of HTML sinks and token storage',()=>{
 const fs=require('node:fs')
 for(const file of ['graph.js', 'app.js']){
   const code=fs.readFileSync(require.resolve('./'+file),'utf8')
   assert.doesNotMatch(code,/\b(?:innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|eval)\b|document\.write\s*\(/,file)
 }
})
