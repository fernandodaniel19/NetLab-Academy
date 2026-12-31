'use strict'
const $=id=>document.getElementById(id)
const esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const pages={inicio:['⌂','Inicio'],curso:['▤','Curso'],retos:['◎','Laboratorios'],red:['⌘','Simulador'],ip:['⊞','Subnetting'],comandos:['›_','Comandos'],examen:['◷','Evaluación'],tutor:['✧','Tutor'],cuenta:['◉','Progreso']}
const link=(id,text,primary=false)=>'<a class="btn '+(primary?'primary':'')+'" href="#'+id+'">'+text+'</a>'
const title=(label,h)=>'<small class="eyebrow">'+label+'</small><h1>'+h+'</h1>'
const app=$('app'),pad=n=>String(n).padStart(2,'0')
const empty=()=>({done:[],labs:[],history:[]})
let state=JSON.parse(localStorage.getItem('netlab-v1')||'null')||empty()
let net=JSON.parse(localStorage.getItem('topology-v1')||'null')||sample()
let current=net.nodes[0],user='',server=false,interval,quiz,log=[],pending=Promise.resolve()
const remember=()=>localStorage.setItem('topology-v1',JSON.stringify(net))
async function api(path,data){
  const res=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'})
  const body=await res.json()
  if(!res.ok)throw Error(body.error)
  return body
}
function save(){
  if(!user)localStorage.setItem('netlab-v1',JSON.stringify(state))
  else{
    const snapshot=structuredClone(state)
    pending=pending.then(()=>api('progress',snapshot)).then(()=>$('status').textContent='Sincronizado').catch(()=>$('status').textContent='Sin sincronizar')
  }
}
function mark(key,id){
  if(!state[key].includes(id)){state[key].push(id);save()}
}
const metrics=()=>`<div class="metrics">${[['Módulos',state.done.length,16],['Casos resueltos',state.labs.length,32],['Mejor nota',Math.max(0,...state.history.map(h=>h.score)),100]].map(([s,v,n])=>`<div class="card"><span>${s}</span><b>${v}<span> / ${n}</span></b><progress value="${v}" max="${n}" aria-label="${s}"></progress></div>`).join('')}</div>`
function home(){
  const next=course.findIndex((m,i)=>!state.done.includes(i))
  app.innerHTML=`<section class="hero"><div><small class="eyebrow">Laboratorio de redes</small><h1>Construye tu red.<br><span>Descubre cómo funciona.</span></h1><p>Configura equipos, sigue la ruta de un paquete y resuelve fallas de conectividad paso a paso.</p><div class="tools">${link('red','Abrir simulador →',true)}${link('curso','Ver curso')}</div></div>
  <svg viewBox="0 0 380 280" aria-label="Paquete en tránsito entre dos redes" role="img">
  <defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#315568"/></pattern></defs>
  <rect width="380" height="280" fill="url(#dots)"/>
  <path d="M50 222L102 135L153 222 M102 135L190 49L278 135L226 222 M278 135L330 222" stroke="#45bfae" stroke-width="2" fill="none"/>
  <path d="M102 135H278" stroke="#84a5ff" stroke-dasharray="5 5"/>
  ${[[190,49,'R1'],[102,135,'S1'],[278,135,'S2'],[50,222,'PC1'],[153,222,'PC2'],[226,222,'PC3'],[330,222,'PC4']].map(([x,y,id],i)=>`<g transform="translate(${x},${y})" stroke="${i<3?'#60efd4':'#98b9ff'}" fill="#132d44" stroke-width="2">${i===0?'<circle r="27"/><path d="M-16 0H16M0 -16V16M-10 -6L-16 0L-10 6M10 -6L16 0L10 6"/>':i<3?'<rect x="-31" y="-16" width="62" height="32" rx="8"/><path d="M-21 0H21" stroke-width="8" stroke-dasharray="5 4"/>':'<rect x="-19" y="-14" width="38" height="26" rx="4"/><path d="M0 12V18M-10 18H10"/>'}<text y="43" text-anchor="middle" stroke="none" fill="#c1d9f6" font-family="monospace" font-size="13">${id}</text></g>`).join('')}
  <circle class="packet" r="5" fill="white"><animateMotion dur="4s" repeatCount="indefinite" path="M50 222L102 135L190 49L278 135L330 222"/></circle></svg></section>
  ${metrics()}<h2>Tu siguiente práctica</h2><div class="grid">${tile(Math.max(0,next))}<a class="card tile" href="#ip"><small>Herramienta · IPv4</small><h3>Planifica una red con VLSM</h3><p>Distribuye un bloque /24 entre tres departamentos con distintos tamaños.</p></a></div>`
}
function tile(i){return `<a class="card tile" href="#curso/${i}"><small>${state.done.includes(i)?'✓ Completado':'Módulo '+pad(i+1)}</small><h3>${course[i][0]}</h3><p>${course[i][1]} →</p></a>`}
function learn(i){
  if(!course[i]){app.innerHTML=title('Ruta de aprendizaje','Curso de redes')+'<p>16 módulos de conmutación, enrutamiento y redes inalámbricas. Material independiente inspirado en SRWE.</p><div class="grid">'+course.map((m,j)=>tile(j)).join('')+'</div>';return}
  const m=course[i]
  app.innerHTML=title('Módulo '+pad(i+1)+' / 16',m[0])+`<p>${m[2]}</p><div class="card"><small>Verificación en equipo compatible</small><pre>${m[3]}</pre><p>${m[4]}</p><h3>Práctica guiada</h3><p>${m[5][0]}</p><details><summary>Ver razonamiento</summary><p>${m[5][4]}</p></details></div>
  <div class="tools"><button class="primary" id="complete">${state.done.includes(i)?'Completado ✓':'Marcar como estudiado'}</button>${link('retos/'+(i*2),'Resolver casos')}${link(i===15?'examen':'curso/'+(i+1),'Continuar →')}</div>${link('curso','← Todos los módulos')}`
  $('complete').onclick=()=>{mark('done',i);learn(i)}
}
const shuffle=items=>{
  const a=[...items]
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a
}
const cases=course.flatMap((m,i)=>m.slice(5).map(c=>({m:i,q:c[0],a:c.slice(1,4),why:c[4]})))
function question(item,then){
  $('question').innerHTML='<h3>'+item.q+'</h3>'+shuffle(item.a).map(a=>'<button class="answer">'+a+'</button>').join('')+'<div id="feedback" role="status"></div>'
  const buttons=[...document.querySelectorAll('.answer')]
  for(const b of buttons)b.onclick=()=>{
    const ok=b.textContent===item.a[0]
    for(const opt of buttons){opt.disabled=true;if(opt.textContent===item.a[0])opt.classList.add('yes')}
    if(!ok)b.classList.add('no')
    $('feedback').innerHTML='<div class="note">'+(ok?'Correcto. ':'Revisa la opción verde. ')+item.why+'</div>'
    then(ok)
  }
}
function labs(i){
  if(!cases[i]){
    app.innerHTML=title('32 casos de diagnóstico','Laboratorios')+'<p>Elige la causa o la reparación adecuada. Cada acierto registra un caso completado.</p><div class="grid">'+cases.map((c,k)=>`<a class="card tile" href="#retos/${k}"><small>${state.labs.includes(k)?'✓ ':''}${pad(k+1)} · ${course[c.m][0]}</small><p>${c.q}</p></a>`).join('')+'</div>';return
  }
  app.innerHTML=title('Caso '+pad(i+1),course[cases[i].m][0])+'<div class="card" id="question"></div><div class="tools">'+link('curso/'+cases[i].m,'Repasar teoría')+link('retos','Todos los casos')+'</div>'
  question(cases[i],ok=>{
    if(ok)mark('labs',i)
    $('feedback').insertAdjacentHTML('beforeend',ok?link(i===31?'retos':'retos/'+(i+1),'Continuar →',true):'<button id="retry">Reintentar</button>')
    if(!ok)$('retry').onclick=()=>labs(i)
  })
}
function bank(){
  const commands=course.map((m,i)=>({m:i,q:'¿Qué comando permite '+m[4].toLowerCase()+'?',a:[m[3],course[(i+4)%16][3],course[(i+8)%16][3]],why:m[2]}))
  const subnet=Array.from({length:56},(_,i)=>{
    const p=23+i%8,ip='172.16.'+(i*3+1)+'.'+(i*19%250+1)+'/'+p
    const [network,mask,first,last,broadcast,hosts]=plan(ip)[0]
    const idx=Math.floor(i/8)
    const tasks=[['la red',network.split('/')[0],first,last],['el primer host',first,broadcast,last],['el último host',last,first,broadcast],['el broadcast',broadcast,first,last],['la máscara',mask,ipText(2**32-2**(33-p)),ipText(2**32-2**(31-p))],['la cantidad de hosts utilizables',hosts,hosts+2,hosts+1],['la cantidad total de direcciones',hosts+2,hosts,hosts+1]]
    const [what,...answers]=tasks[idx]
    return {m:-1,q:'Para '+ip+', ¿cuál es '+what+'?',a:answers.map(String),why:'Red '+network+' · Máscara '+mask+' · Hosts '+first+' a '+last+' · Broadcast '+broadcast+'. Hay 2^'+(32-p)+' direcciones, con dos reservadas.'}
  })
  return [...cases,...commands,...subnet]
}
function exam(){
  if(!quiz){
    app.innerHTML=title('104 preguntas y ejercicios','Evaluación por estaciones')+'<p>Diez preguntas con retroalimentación inmediata. Se alternan cinco temas. Las respuestas pendientes al agotar el tiempo cuentan como errores.</p><button id="start" class="primary">Comenzar · 10 minutos</button>'
    $('start').onclick=()=>{
      const pool=bank()
      const groups=[[-1],[0,1,2,3,4,5],[6,7,8],[9,10,11,12],[13,14,15]]
      quiz={items:groups.flatMap(g=>shuffle(pool.filter(c=>g.includes(c.m))).slice(0,2)),i:0,correct:0,miss:[],end:Date.now()+600000}
      exam()
    };return
  }
  clearInterval(interval)
  const q=quiz
  function finish(){
    clearInterval(interval)
    const score=q.correct*10
    const topics=[...new Set([...q.miss,...q.items.slice(q.i).map(x=>x.m)])]
    state.history.unshift({score,date:new Date().toISOString()});state.history=state.history.slice(0,30);save()
    quiz=null
    app.innerHTML=title('Resultado',score+' / 100')+'<p>'+q.correct+' de 10 respuestas correctas.</p><div class="tools">'+topics.map(i=>link(i===-1?'ip':'curso/'+i,i<0?'Repasar IPv4':course[i][0])).join('')+'</div>'+link('cuenta','Ver progreso')+' <button id="again">Otra evaluación</button>'
    $('again').onclick=exam
  }
  if(q.i===10||Date.now()>=q.end)return finish()
  app.innerHTML=`<div class="row"><small>Estación ${1+Math.floor(q.i/2)} / 5</small><b id="timer"></b></div><h2>Pregunta ${q.i+1} de 10</h2><div class="card" id="question"></div>`
  const tick=()=>{const sec=Math.ceil((q.end-Date.now())/1000);if(sec<=0)return finish();$('timer').textContent=pad(Math.floor(sec/60))+':'+pad(sec%60)}
  interval=setInterval(tick,500);tick()
  question(q.items[q.i],ok=>{
    if(ok)q.correct++;else q.miss.push(q.items[q.i].m)
    q.i++
    $('feedback').insertAdjacentHTML('beforeend','<button class="primary" id="next">'+(q.i===10?'Ver resultado':'Siguiente →')+'</button>')
    $('next').onclick=exam
  })
}
function subnet(){
  app.innerHTML=title('IPv4 · CIDR /0 a /30','Calculadora VLSM')+`<p>Introduce una IP con prefijo y, si quieres dividirla, indica cuántos hosts necesita cada red. Se asigna primero el bloque más grande.</p><form class="tools" id="calc"><label>Dirección / prefijo<input id="cidr" value="192.168.10.45/24" required></label><label>Hosts por subred<input id="hosts" value="90, 48, 20" maxlength="160"></label><button class="primary">Calcular</button></form><div id="result" aria-live="polite"></div>`
  $('calc').onsubmit=e=>{
    e.preventDefault()
    try{
      const rows=plan($('cidr').value,$('hosts').value)
      $('result').innerHTML='<div class="scroll"><table><thead><tr>'+['Bloque','Red','Máscara','Primer host','Último host','Broadcast','Capacidad'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr><th>'+(i?'Red '+i:'Base')+'</th>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><div class="note">Para cada subred se reservan dos direcciones y se redondea el tamaño a la siguiente potencia de dos. Capacidad = 2 elevado a (32 − prefijo) menos 2.</div>'
    }catch(err){$('result').textContent=err.message}
  }
  $('calc').requestSubmit()
}
function commands(){
  app.innerHTML=title('Referencia de consulta','Comandos')+'<p>Comandos de verificación para equipos compatibles. El simulador implementa un subconjunto propio que puedes consultar con ?.</p><label>Buscar comando o tema<input id="search" placeholder="Ej. VLAN, DHCP, show ip"></label><div id="results"></div>'
  const render=()=>{
    $('results').innerHTML=course.filter(m=>m.slice(0,5).join(' ').toLowerCase().includes($('search').value.toLowerCase())).map(m=>'<details open><summary>'+m[0]+'</summary><code>'+m[3]+'</code><p>'+m[4]+'</p></details>').join('')||'Sin coincidencias'
  }
  $('search').oninput=render;render()
}
function tutor(){
  app.innerHTML=title('Asistente local · Recuperación de información','Tutor de redes')+`<p>Describe una falla. El tutor busca casos por similitud de términos TF-IDF y recomienda una verificación. Usa solo el material del curso y puede equivocarse.</p><form id="ask" class="tools"><label>Tu consulta<input id="query" required maxlength="350" placeholder="Los dos extremos LACP están en passive"></label><button class="primary">Consultar</button></form><div class="tools" id="suggest"></div><div id="reply" aria-live="polite"></div>`
  $('ask').onsubmit=e=>{
    e.preventDefault()
    const hits=match($('query').value,course).slice(0,2)
    $('reply').innerHTML=hits.map(({i,c})=>`<div class="card"><small>Módulo ${i+1} · ${course[i][0]}</small><h3>${c[0]}</h3><p>${c[4]}</p><strong>${c[1]}</strong><pre>${course[i][3]}</pre>${link('curso/'+i,'Repasar módulo')} ${link('retos/'+(2*i+course[i].indexOf(c)-5),'Practicar caso')}</div>`).join('<br>')||'Sin coincidencias. Prueba con el protocolo y el síntoma.'
  }
  for(const text of ['LACP passive','DHCP sin relay','Ruta de retorno']){
    const b=document.createElement('button');b.textContent=text;b.onclick=()=>{$('query').value=text;$('ask').requestSubmit()};$('suggest').append(b)
  }
}
function network(){
  app.innerHTML=title('Entorno simulado · Sin tráfico real','Topología de red')+`<p>Arrastra los equipos para moverlos. Selecciona uno y elige otro como destino. Prueba PC1 → PC3, apaga R1 y vuelve a probar.</p>
  <div class="tools"><button id="PC">+ PC</button><button id="Switch">+ Switch</button><button id="Router">+ Router</button><button id="reset">Restaurar ejemplo</button></div>
  <div class="map" id="map"></div>
  <div class="tools"><b id="origin"></b> → <select id="target" aria-label="Destino"></select><button class="primary" id="ping">Probar ping</button><button id="wire"></button><button id="toggle"></button><button id="remove">Quitar equipo</button></div>
  <div id="route" role="status"></div>
  <h2>Terminal de práctica</h2><div class="terminal"><pre id="log" aria-live="polite"></pre><form id="cli"><code id="prompt"></code><input aria-label="Comando" id="cmd" autocomplete="off" placeholder="?"><button>Enviar</button></form></div>
  <details><summary>Guía y límites de la simulación</summary><p>PC1 y PC2 usan VLAN 10. PC3 usa VLAN 20. S1, S2 y R1 admiten 1, 10 y 20. Solo los routers cambian de VLAN. Una PC representa también su puerto de acceso. G0/1 representa toda la conectividad del nodo. Se calcula una ruta lógica, sin emular paquetes, direcciones IP, STP ni procesos reales de IOS.</p><p>Selecciona PC3 y prueba un comando por línea para moverla a la VLAN 10.</p><pre>enable
configure terminal
interface g0/1
switchport access vlan 10
end
show running-config
ping PC1</pre><p>Escribe ? para descubrir comandos en cada modo. Para salir usa exit o end. Los cambios se guardan en este navegador.</p></details>`
  const get=id=>net.nodes.find(n=>n.id===id)
  function draw(path=[]){
    const lines=net.links.map(([a,b])=>{
      const x=get(a),y=get(b),active=path.some((p,i)=>p===a&&path[i+1]===b||p===b&&path[i+1]===a)
      return `<line x1="${x.x}%" y1="${x.y}%" x2="${y.x}%" y2="${y.y}%" stroke="${active?'#60fdd1':x.up&&y.up?'#48647f':'#b85c78'}" stroke-width="${active?4:2}" />`
    }).join('')
    $('map').innerHTML='<svg>'+lines+'</svg>'+net.nodes.map(n=>`<button class="device ${n===current?'selected':''} ${n.up?'':'down'}" style="left:${n.x}%;top:${n.y}%" data-id="${n.id}">${n.id}<br>${n.up?n.type==='PC'?'VLAN '+n.vlan:n.type:'OFF'}</button>`).join('')
    for(const b of $('map').querySelectorAll('button')){
      b.onclick=()=>{current=get(b.dataset.id);update()}
      b.onpointerdown=e=>{
        const n=get(b.dataset.id),r=$('map').getBoundingClientRect()
        b.setPointerCapture(e.pointerId)
        b.onpointermove=ev=>{
          n.x=Math.max(12,Math.min(88,(ev.clientX-r.left)*100/r.width))
          n.y=Math.max(11,Math.min(89,(ev.clientY-r.top)*100/r.height))
          b.style.left=n.x+'%';b.style.top=n.y+'%'
        }
        b.onlostpointercapture=()=>{b.onpointermove=null;current=n;update()}
      }
    }
  }
  const edge=()=>net.links.findIndex(l=>l.includes(current.id)&&l.includes($('target').value))
  function update(){
    const prev=$('target').value
    $('target').innerHTML=net.nodes.filter(n=>n!==current).map(n=>'<option>'+n.id+'</option>').join('')
    if(prev&&get(prev)&&prev!==current.id)$('target').value=prev
    $('origin').textContent=current.id
    $('wire').textContent=edge()<0?'Conectar':'Desconectar'
    $('toggle').textContent=current.up?'Apagar':'Encender'
    $('wire').disabled=$('ping').disabled=$('remove').disabled=net.nodes.length<2
    $('route').textContent=''
    $('prompt').textContent=current.id+modes[current.mode]
    $('log').textContent=log.join('\n')||'Escribe ? para ver los comandos disponibles.'
    $('log').scrollTop=$('log').scrollHeight
    draw();remember()
  }
  $('target').onchange=update
  $('ping').onclick=()=>{
    const path=trace(net,current.id,$('target').value)
    draw(path||[])
    $('route').textContent=path?'✓ '+path.join(' → '):'Sin ruta. Comprueba interfaces activas, enlaces y VLAN permitidas.'
  }
  $('wire').onclick=()=>{if(edge()<0)net.links.push([current.id,$('target').value]);else net.links.splice(edge(),1);update()}
  $('toggle').onclick=()=>{current.up=!current.up;update()}
  $('remove').onclick=()=>{net.nodes=net.nodes.filter(n=>n!==current);net.links=net.links.filter(l=>!l.includes(current.id));current=net.nodes[0];update()}
  $('reset').onclick=()=>{if(confirm('¿Reemplazar la topología por el ejemplo inicial?')){net=sample();current=net.nodes[0];log=[];update()}}
  for(const type of ['Router','Switch','PC'])$(type).onclick=()=>{
    if(net.nodes.length>=16){$('route').textContent='Máximo de 16 equipos.';return}
    const prefix=type==='PC'?type:type[0]
    let i=1
    while(get(prefix+i))i++
    current=node(prefix+i,type,20+net.nodes.length*17%60,26+net.nodes.length*11%44)
    net.nodes.push(current);update()
  }
  $('cli').onsubmit=e=>{
    e.preventDefault()
    const input=$('cmd').value.slice(0,150)
    log.push($('prompt').textContent+' '+input,cli(current,input,net));log=log.slice(-50)
    $('cmd').value='';update();$('cmd').focus()
  }
  update()
}
function account(){
  app.innerHTML=title('Seguimiento','Mi progreso')+metrics()+'<h2>Evaluaciones recientes</h2>'+ (state.history.map(h=>'<div class="row card">'+new Date(h.date).toLocaleString('es-BO')+' <strong>'+h.score+' / 100</strong></div>').join('')||'<p>Aún no terminaste una evaluación.</p>')+link('examen','Ir a evaluación')+'<h2>Almacenamiento</h2>'
  if(!server){
    app.insertAdjacentHTML('beforeend','<p>Modo local. Tu progreso se guarda en este navegador. Las cuentas requieren ejecutar la versión con servidor.</p><a class="btn" href="https://github.com/fernandodaniel19/NetLab-Academy">Instalación y código ↗</a>');return
  }
  if(user){
    app.insertAdjacentHTML('beforeend','<p>Cuenta activa · '+esc(user)+'. Los resultados se guardan en el servidor. La topología permanece en este dispositivo.</p><button id="logout">Cerrar sesión</button>')
    $('logout').onclick=async()=>{await pending;await api('logout',{});location.reload()};return
  }
  app.insertAdjacentHTML('beforeend',`<p>Los invitados guardan su progreso en este navegador. Cada cuenta comienza con un historial independiente.</p><form id="auth" class="card"><div class="tools"><label>Usuario<input name="name" pattern="[a-zA-Z0-9_]{3,30}" required autocomplete="username" placeholder="3 a 30 letras, números o _"></label><label>Contraseña<input type="password" name="password" minlength="12" maxlength="128" required autocomplete="current-password" placeholder="Mínimo 12 caracteres"></label></div><button value="login" class="primary">Entrar</button> <button value="register">Registrarme</button><p id="error" role="alert"></p></form>`)
  $('auth').onsubmit=async e=>{
    e.preventDefault()
    try{await api(e.submitter.value,Object.fromEntries(new FormData(e.target)));location.reload()}catch(err){$('error').textContent=err.message}
  }
}
function route(){
  clearInterval(interval)
  const [key,id]=location.hash.slice(1).split('/')
  const page=Object.hasOwn(pages,key)?key:'inicio'
  $('menu').innerHTML=Object.entries(pages).map(([k,[icon,text]])=>`<a href="#${k}" class="${page===k?'active':''}"><i aria-hidden="true">${icon}</i>${text}</a>`).join('')
  const render={inicio:home,curso:learn,retos:labs,ip:subnet,comandos:commands,red:network,tutor,examen:exam,cuenta:account}
  render[page](/^\d+$/.test(id)?Number(id):-1)
  window.scrollTo(0,0)
}
async function boot(){
  if(location.protocol.startsWith('http')&&!location.hostname.endsWith('.github.io')){
    try{
      const data=await api('me')
      server=data.netlab===true
      if(server&&data.user){user=data.user;state=data.progress;$('status').textContent=user}
    }catch{}
  }
  window.addEventListener('hashchange',route)
  route()
}
boot()
