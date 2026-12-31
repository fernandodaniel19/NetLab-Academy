const {test}=require('node:test')
const assert=require('node:assert/strict')
const {plan,trace,sample,cli,match}=require('./engine')
const lessons=require('./course')
test('VLSM ordena por tamaño y respeta direcciones de red',()=>{
  const rows=plan('192.168.10.45/24','20,90,48')
  assert.deepEqual(rows.map(r=>r[0]),['192.168.10.0/24','192.168.10.0/25','192.168.10.128/26','192.168.10.192/27'])
  assert.equal(plan('255.255.255.255/30')[0][4],'255.255.255.255')
  assert.equal(plan('1.1.1.1/0')[0][5],4294967294)
})
test('Rechaza prefijos, IP y demandas imposibles',()=>{
  for(const ip of ['1.2.3.256/24','1.1/2','0.0.0.0/33'])assert.throws(()=>plan(ip))
  assert.throws(()=>plan('10.0.0.0/24','150 200'))
})
test('La ruta entre VLAN depende del router',()=>{
  const net=sample(),r=net.nodes[0]
  assert.deepEqual(trace(net,'PC1','PC3'),['PC1','S1','R1','S2','PC3'])
  for(const cmd of ['enable','configure terminal','interface g0/1','shutdown'])cli(r,cmd,net)
  assert.equal(trace(net,'PC1','PC3'),null)
  assert.ok(trace(net,'PC1','PC2'))
  cli(r,'no shutdown',net)
  assert.ok(trace(net,'PC1','PC3'))
})
test('La terminal cambia el puerto simulado',()=>{
  const net=sample(),pc=net.nodes[5]
  net.nodes[0].up=false
  assert.match(cli(pc,'shutdown',net),/^%/)
  for(const s of ['enable','configure terminal','interface g0/1','switchport access vlan 10','end'])cli(pc,s,net)
  assert.match(cli(pc,'ping PC1',net),/^!!!!!/)
})
test('Cobertura del curso y tutor',()=>{
  assert.equal(lessons.length,16)
  for(const m of lessons)for(const c of m.slice(5))assert.equal(new Set(c.slice(1,4)).size,3)
  assert.equal(match('LACP passive',lessons)[0].i,5)
  assert.equal(match('DHCP relay',lessons)[0].i,6)
  assert.equal(match('zzzz',lessons).length,0)
})
test('Generador de evaluación',()=>{
  const vm=require('node:vm')
  const source=require('node:fs').readFileSync(__dirname+'/net.js','utf8')
  const questions=vm.runInNewContext(source.slice(source.indexOf('const cases='),source.indexOf('function exam()'))+';bank()',{course:lessons,plan,ipText:n=>[24,16,8,0].map(k=>Math.floor(n/2**k)%256).join('.')})
  assert.equal(questions.length,104)
  for(const q of questions)assert.equal(new Set(q.a).size,3)
})
test('Registro, aislamiento, validación, cierre y persistencia',async t=>{
  process.env.NETLAB_DB=':memory:'
  const server=require('./server')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const call=(route,data,cookie='')=>fetch('http://127.0.0.1:'+server.address().port+route,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify(data)})
  const account={name:'student',password:'random-test-only'}
  const p={done:[1],labs:[2],history:[]}
  const res=await call('/api/register',account)
  assert.equal(res.status,200)
  const cookie=res.headers.get('set-cookie').split(';')[0]
  assert.equal((await call('/api/register',account)).status,409)
  assert.equal((await call('/api/progress',p)).status,401)
  assert.equal((await call('/api/progress',{...p,done:[45]},cookie)).status,422)
  assert.equal((await call('/api/progress',p,cookie)).status,200)
  await call('/api/logout',{},cookie)
  assert.equal((await call('/api/progress',p,cookie)).status,401)
  const login=await call('/api/login',account)
  assert.deepEqual((await (await call('/api/me',undefined,login.headers.get('set-cookie').split(';')[0])).json()).progress,p)
  for(const file of ['/','/engine.js','/net.css','/course.js','/net.js'])assert.equal((await call(file)).status,200)
  assert.equal((await call('/netlab.db')).status,404)
})
