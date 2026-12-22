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

