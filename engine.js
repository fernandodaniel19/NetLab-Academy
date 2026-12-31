'use strict'
function ipNum(s) {
  const a=s.split('.')
  if(a.length!==4 || a.some(v=>! /^(0|[1-9]\d{0,2})$/.test(v)||+v>255)) throw Error('IPv4 inválida')
  return a.reduce((n,x)=>n*256+Number(x),0)
}
const ipText=n=>[24,16,8,0].map(k=>Math.floor(n/2**k)%256).join('.')
function plan(cidr,list=''){
  const [ip,p,...extra]=cidr.trim().split('/')
  if(extra.length||!/^([0-9]|[12]\d|30)$/.test(p)) throw Error('Usa un prefijo entre /0 y /30')
  const size=2**(32-p),start=Math.floor(ipNum(ip)/size)*size
  let pos=start
  const sizes=list.trim()?list.trim().split(/[,\s]+/).map(Number).sort((a,b)=>b-a):[]
  function range(n,s){
    return [ipText(n)+'/'+(32-Math.log2(s)),ipText(2**32-s),ipText(n+1),ipText(n+s-2),ipText(n+s-1),s-2]
  }
  return [range(start,size),...sizes.map(h=>{
    if(!Number.isSafeInteger(h)||h<1) throw Error('Indica cantidades enteras positivas')
    const s=Math.max(4,2**Math.ceil(Math.log2(h+2)))
    if(pos+s>start+size)throw Error('Las subredes no caben en el bloque inicial')
    pos+=s
    return range(pos-s,s)
  })]
}
const node=(id,type,x,y,vlan=10)=>({id,type,x,y,vlan,up:true,vlans:[1,10,20],mode:0})
function sample(){
  return {nodes:[node('R1','Router',50,14),node('S1','Switch',25,46),node('S2','Switch',75,46),node('PC1','PC',14,82),node('PC2','PC',50,82),node('PC3','PC',86,82,20)],
    links:[['R1','S1'],['R1','S2'],['S1','S2'],['S1','PC1'],['S2','PC2'],['S2','PC3']]}
}
// A switch carries its allowed VLANs. A router can change VLAN context.
function trace(net,a,b){
  const get=id=>net.nodes.find(n=>n.id===id)
  if(!get(a)||!get(b)||!get(a).up||!get(b).up)return null
  const q=[[[a],get(a).vlan]],seen=new Set()
  while(q.length){
    const [path,v]=q.shift(),cur=get(path.at(-1)),key=cur.id+'-'+v
    if(seen.has(key))continue
    seen.add(key)
    if(cur.id===b)return path
    if(path.length>1&&cur.type==='PC')continue
    for(const pair of net.links.filter(e=>e.includes(cur.id))){
      const next=get(pair.find(id=>id!==cur.id))
      if(!next||!next.up)continue
      for(const tag of cur.type==='Router'?cur.vlans:[v]){
        if(next.type==='PC'?next.vlan!==tag:!next.vlans.includes(tag))continue
        q.push([[...path,next.id],tag])
      }
    }
  }
  return null
}
const modes=['>','#','(config)#','(config-if)#','(config-vlan)#']
function cli(n,input,net){
  const s=input.trim().toLowerCase().replace(/\s+/g,' ')
  const words=s.split(' '),v=Number(words.at(-1))
  const change=mode=>{n.mode=mode;return 'OK'}
  if(s==='?'||s==='help')return ['enable · ping PC2','configure terminal · show running-config · show vlan brief · show ip interface brief · ping PC2','interface g0/1 · vlan 20 · end','shutdown · no shutdown · switchport access vlan 20 · exit','exit · end'][n.mode]
  if(s==='exit')return change(n.mode>2?2:Math.max(0,n.mode-1))
  if(s==='end')return change(1)
  if(s==='enable'&&!n.mode)return change(1)
  if(s==='configure terminal'&&n.mode===1)return change(2)
  if(/^interface (g0\/1|gigabitethernet0\/1)$/.test(s)&&n.mode===2)return change(3)
  if(s==='show vlan brief'&&n.mode===1)return 'VLAN activas: '+n.vlans.join(', ')
  if(['show running-config','show ip interface brief'].includes(s)&&n.mode===1)return n.id+' G0/1 '+(n.up?'up':'administratively down')+' · VLAN '+n.vlan+' · permitidas '+n.vlans.join(',')
  if(n.mode===3&&['shutdown','no shutdown'].includes(s)){n.up=s.startsWith('no');return 'G0/1 '+(n.up?'up':'down')}
  if(n.mode===2&&/^vlan \d+$/.test(s)&&v>0&&v<4095){
    if(!n.vlans.includes(v))n.vlans.push(v)
    return change(4)
  }
  if(n.mode===3&&/^switchport access vlan \d+$/.test(s)&&v>0&&v<4095){
    if(n.type!=='PC')return '% En este modelo selecciona la PC para editar su puerto de acceso.'
    n.vlan=v;return 'VLAN '+v
  }
  if(s.startsWith('ping ')&&n.mode<=1){
    const path=trace(net,n.id,words[1].toUpperCase())
    return path?'!!!!! '+path.join(' → '):'..... Sin ruta simulada. Revisa enlaces, VLAN e interfaces.'
  }
  return '% Comando o modo no admitido. Escribe ? para ver opciones.'
}
const tokens=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]{3,}/g)?.filter(x=>!'que una con del los las para como por sin hay tengo esta este desde'.split(' ').includes(x))||[]
function match(query,lessons){
  const docs=lessons.flatMap((m,i)=>m.slice(5).map(c=>({i,c,terms:new Set(tokens([...m.slice(0,5),c[0],c[1],c[4]].join(' ')))})))
  const words=new Set(tokens(query))
  const weights=new Map([...new Set(docs.flatMap(d=>[...d.terms]))].map(w=>[w,(1+Math.log((docs.length+1)/(1+docs.filter(d=>d.terms.has(w)).length)))**2]))
  const sum=set=>[...set].reduce((s,w)=>s+(weights.get(w)||0),0)
  for(const d of docs)d.score=sum([...words].filter(w=>d.terms.has(w)))/Math.sqrt((sum(words)||1)*sum(d.terms))
  return docs.sort((a,b)=>b.score-a.score).filter(d=>d.score>0)
}
if(typeof module!=='undefined')module.exports={plan,sample,trace,cli,match}
