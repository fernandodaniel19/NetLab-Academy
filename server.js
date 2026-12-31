'use strict'
const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {randomBytes,scrypt,timingSafeEqual,createHash}=require('node:crypto')
const derive=require('node:util').promisify(scrypt)
const db=new DatabaseSync(process.env.NETLAB_DB||'netlab.db')
db.exec(`CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,hash TEXT,progress TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER);`)
const files={'/':'text/html','/index.html':'text/html','/net.css':'text/css','/engine.js':'text/javascript','/course.js':'text/javascript','/net.js':'text/javascript'}
const digest=token=>createHash('sha256').update(token).digest('hex')
const valid=p=>p&&['done','labs'].every((k,i)=>Array.isArray(p[k])&&p[k].length<=16*(i+1)&&new Set(p[k]).size===p[k].length&&p[k].every(v=>Number.isInteger(v)&&v>=0&&v<16*(i+1)))&&Array.isArray(p.history)&&p.history.length<=30&&p.history.every(h=>h&&Number.isInteger(h.score)&&h.score>=0&&h.score<=100&&typeof h.date==='string'&&Number.isFinite(Date.parse(h.date)))
const limits=new Map()
const server=http.createServer(async(req,res)=>{
  const url=req.url.split('?')[0]
  function reply(code,data){
    res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify(data))
  }
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  try{
    if(req.method==='GET'&&Object.hasOwn(files,url)){
      res.writeHead(200,{'Content-Type':files[url]+'; charset=utf-8'})
      return res.end(fs.readFileSync(path.join(__dirname,url.slice(1)||'index.html')))
    }
    const token=digest(req.headers.cookie?.match(/(?:^|; )nl=([a-f0-9]{64})/)?.[1]||'')
    const user=db.prepare('SELECT users.name,progress FROM users JOIN sessions USING(name) WHERE token=? AND expires>?').get(token,Date.now())
    if(req.method==='GET'&&url==='/api/me')return reply(200,{netlab:true,user:user?.name,progress:user&&JSON.parse(user.progress)})
    if(req.method!=='POST'||req.headers['content-type']!=='application/json')return reply(404,{error:'Ruta inválida'})
    if(req.headers.origin&&req.headers.origin!==(process.env.ORIGIN||'http://'+req.headers.host))return reply(403,{error:'Origen inválido'})
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){raw+=chunk;if(raw.length>12000)return reply(413,{error:'Solicitud demasiado grande'})}
    const body=JSON.parse(raw)
    if(url==='/api/logout'){
      db.prepare('DELETE FROM sessions WHERE token=?').run(token)
      res.setHeader('Set-Cookie','nl=; Max-Age=0; HttpOnly; Path=/; SameSite=Strict')
      return reply(200,{ok:true})
    }
    if(url==='/api/progress'){
      if(!user)return reply(401,{error:'Sesión caducada'})
      if(!valid(body))return reply(422,{error:'Progreso inválido'})
      db.prepare('UPDATE users SET progress=? WHERE name=?').run(JSON.stringify(body),user.name)
      return reply(200,{ok:true})
    }
    if(!['/api/login','/api/register'].includes(url))return reply(404,{error:'Ruta inválida'})
    const key=req.socket.remoteAddress
    const attempts=(limits.get(key)||[]).filter(t=>Date.now()-t<60000)
    if(attempts.length>=12)return reply(429,{error:'Espera un minuto antes de volver a intentar'})
    limits.set(key,[...attempts,Date.now()])
    const name=typeof body?.name==='string'?body.name.toLowerCase():'',pass=body?.password
    if(!/^[a-z0-9_]{3,30}$/.test(name)||typeof pass!=='string'||pass.length<12||pass.length>128)return reply(422,{error:'Verifica usuario y contraseña'})
    const row=db.prepare('SELECT * FROM users WHERE name=?').get(name)
    const salt=row?.salt||randomBytes(16).toString('hex')
    const hash=await derive(pass,salt,64)
    if(url==='/api/register'){
      const result=db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)').run(name,salt,hash.toString('hex'),JSON.stringify({done:[],labs:[],history:[]}))
      if(!result.changes)return reply(409,{error:'Usuario no disponible'})
    }else if(!row||!timingSafeEqual(Buffer.from(row.hash,'hex'),hash))return reply(401,{error:'Datos incorrectos'})
    const id=randomBytes(32).toString('hex')
    db.prepare('DELETE FROM sessions WHERE expires<=? OR token=?').run(Date.now(),token)
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(id),name,Date.now()+28800000)
    res.setHeader('Set-Cookie','nl='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800'+(process.env.ORIGIN?.startsWith('https:')?'; Secure':''))
    reply(200,{ok:true})
  }catch(err){reply(err instanceof SyntaxError?400:500,{error:'No se pudo procesar la solicitud'})}
})
module.exports=server
if(require.main===module)server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1')
