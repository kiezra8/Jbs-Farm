// Turns the workbook into plain records. No network. Used by check + import scripts.
const X=require('xlsx');
const MON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const ci=X.utils.decode_col, cn=X.utils.encode_col;
const SPEC=[
 {sheet:'GENERAL MEMBERSHIP',r1:3,r2:323,bal:'C',m0:'D',m:MON,tail:['total','shares','admin','savings','mandatory','withdrawable','requested','difference','noOfShares']},
 {sheet:'JUNE MEMBERSHIP',r1:3,r2:202,m0:'C',m:MON,tail:['total','shares','admin','savings','mandatory','withdrawable','difference','requested','noOfShares']},
 {sheet:'DEC 2027',r1:3,r2:235,m0:'C',m:MON.slice(6),skip:6,tail:['total','shares','admin','savings','mandatory','withdrawable','requested','difference','noOfShares']}];
const DR=/(\d{1,2})\s*[\/.\\-]\s*(\d{1,3})\s*[\/.\\-]?\s*(\d{4}|\d\d\b)/;
const eom=m=>`2026-${String(m+1).padStart(2,'0')}-01`;
function method(t){const s=t.toLowerCase();
 if(/withdr/.test(s)){if(/phase|(to|for|buy)\s+shares/.test(s)&&!/withdraw 8m/.test(s))return 'Internal Transfer'}
 else if(/from\s*(the\s*)?(inves|sav|supply)|trans?fa?e?r|saving to shares|^savings \d/.test(s)&&!/ba+nk|airte|\bmm\b|cash/.test(s))return 'Internal Transfer';
 if(/ba+nk/.test(s))return 'Bank';if(/airte/.test(s))return 'Airtel MM';if(/\b[mn]m(?![a-z])|jb phone|mtn|mobile/.test(s))return 'MTN MM';if(/ca[sc]h/.test(s))return 'Cash';return 'Not stated'}
function segs(note){const out=[];let pre='';for(let l of note.split(/\r?\n/)){l=l.replace(/JBS SACCO:/g,'').replace('202+6','2026').trim();if(!l||/^hp:$/.test(l))continue;const d=l.match(DR);
  if(d){let day=+d[1],mo=+String(d[2]).replace(/^0+/,'').slice(0,2),y=+d[3];if(y<100)y+=2000;const ok=day>=1&&day<=31&&mo>=1&&mo<=12;
   const rp=l.match(/r[pt]{2}\.?\s*0*(\d{1,4})\b(?!\s*\/)/i);out.push({t:(pre+' '+l).trim(),date:ok?`${y}-${String(mo).padStart(2,'0')}-${String(day).padStart(2,'0')}`:null,rpt:rp?+rp[1]:null});pre=''}
  else if(out.length)out[out.length-1].t+=' '+l;else pre+=' '+l}
 return {out,rest:pre.trim()}}
function cell(ws,k){const z=ws[k];if(!z)return null;const v=typeof z.v==='number'?z.v:0;const note=z.c?z.c.map(q=>q.t).join('\n'):'';let terms=[v];
 if(z.f&&/^[\d+\-.\s]+$/.test(z.f)){const t=(z.f.replace(/\s/g,'').match(/[+-]?\d+(\.\d+)?/g)||[]).map(Number);if(Math.abs(t.reduce((a,b)=>a+b,0)-v)<1)terms=t}
 return {v,note,terms:terms.filter(t=>t)}}
function entries(ws,k,mi){const c=cell(ws,k);if(!c||!c.terms.length)return[];const {out:s,rest}=segs(c.note);
 const mk=(a,g,flag)=>({cell:k,amount:a,date:g&&g.date||(mi==null?null:eom(mi)),dated:!!(g&&g.date),method:method(g?g.t:rest),rpt:g?g.rpt:null,note:g?g.t:rest,flag});
 if(!s.length)return[mk(c.v,null,c.v?'undated':'')].filter(e=>e.amount);
 if(s.length===c.terms.length)return c.terms.map((t,i)=>mk(t,s[i],''));
 if(s.length===1)return c.terms.map(t=>mk(t,s[0],''));
 if(c.terms.length===1)return[mk(c.terms[0],s[0],'split')];
 return c.terms.map((t,i)=>mk(t,s[Math.min(i,s.length-1)],'split'))}
function parse(file){const wb=X.readFile(file,{cellFormula:true});const members=[],investors=[];
 for(const S of SPEC){const ws=wb.Sheets[S.sheet];for(let r=S.r1;r<=S.r2;r++){const nm=ws['B'+r],no=ws['A'+r];if(!nm||!String(nm.v).trim())continue;
  const n=k=>{const z=ws[k];return z&&typeof z.v==='number'?z.v:0};const m={sheet:S.sheet,row:r,no:no&&no.v,name:String(nm.v).replace(/\s+/g,' ').trim(),correctBalance:S.bal?n(S.bal+r):0,entries:[]};
  MON.forEach(x=>m[x]=0);S.m.forEach((x,i)=>{const k=cn(ci(S.m0)+i)+r;m[x]=n(k);m.entries.push(...entries(ws,k,MON.indexOf(x)).map(e=>({...e,month:x})))});
  const t0=ci(S.m0)+S.m.length+(S.skip||0);S.tail.forEach((x,i)=>m[x]=n(cn(t0+i)+r));m.sum=m.correctBalance+MON.reduce((a,x)=>a+m[x],0);members.push(m)}}
 let ws=wb.Sheets['PHASE 3'];const inv=wb.Sheets['investment'];const key=s=>String(s).toUpperCase().replace(/[^A-Z ]/g,' ').split(/\s+/).filter(Boolean).sort().join(' ');
 const iv=new Map();for(let r=4;r<=81;r++)iv.set(key(inv['B'+r].v),{cat:inv['C'+r]&&inv['C'+r].v,mm:+(inv['G'+r]&&inv['G'+r].v)||0,nf:+(inv['H'+r]&&inv['H'+r].v)||0,paid:inv['E'+r].v});
 for(let r=4;r<=81;r++)investors.push({phase:'Phase 3',row:r,no:ws['A'+r].v,name:String(ws['B'+r].v).replace(/\s+/g,' ').trim(),cat:ws['C'+r]&&ws['C'+r].v||'',program:ws['D'+r].v,paid:ws['E'+r].v,balance:ws['F'+r].v,inv:iv.get(key(ws['B'+r].v)),entries:entries(ws,'E'+r,null)});
 ws=wb.Sheets['PHASE 4'];for(let r=5;r<=45;r++)investors.push({phase:'Phase 4',row:r,no:ws['C'+r].v,name:String(ws['D'+r].v).replace(/\s+/g,' ').trim(),cat:'Goat Project',program:ws['E'+r].v,paid:ws['F'+r].v,balance:ws['G'+r].v,qty:ws['H'+r].v,entries:entries(ws,'F'+r,11)});
 return {wb,members,investors,key,entries,MON}}
// Dates mistyped in the notes, corrected using receipt order (receipts are numbered in date order)
const FIX={'GENERAL MEMBERSHIP!F161@2026-03-02':'2026-03-12','GENERAL MEMBERSHIP!F147@2002':'2026-03-16','GENERAL MEMBERSHIP!G298@2026-02-15':'2026-04-15','GENERAL MEMBERSHIP!G30@2025':'2026-04-30','GENERAL MEMBERSHIP!H161@2023':'2026-05-07','GENERAL MEMBERSHIP!H103@2025':'2026-05-27','GENERAL MEMBERSHIP!L68@2029':'2026-09-03','GENERAL MEMBERSHIP!O248@2026-11-03':'2026-12-03','GENERAL MEMBERSHIP!E242@2023':'2026-02-23','GENERAL MEMBERSHIP!H308@2006':'2026-05-08','JUNE MEMBERSHIP!H116@2006':'2026-06-01','Phase 3!E14@2026-06-01':'2026-07-01','Phase 3!E31@2026-06-01':'2026-07-01'};
function finish(P){const fixes=[];const groups=[...P.members.map(m=>[m.sheet,m]),...P.investors.map(i=>[i.phase,i])];
 for(const [sh,m] of groups){
  if(sh==='JUNE MEMBERSHIP'){const h=m.entries.filter(e=>e.cell==='H154');if(h.length===2){h[0].amount+=h[1].amount;m.entries=m.entries.filter(e=>e!==h[1])}}
  if(sh==='Phase 3'&&m.row===44)m.entries.forEach((e,i)=>{if(i<3)e.date='2026-06-09';e.flag=''});
  if(sh==='GENERAL MEMBERSHIP'&&m.row===151){const e=m.entries.find(x=>x.amount===-10000000);e.amount=-8000000;e.method='Internal Transfer';m.entries.push({...e,amount:-2000000,method:'Not stated'})}
  if(sh==='GENERAL MEMBERSHIP'&&m.row===156){m.entries.filter(e=>e.amount>0&&/withdr/i.test(e.note)).forEach(e=>{e.note='';e.date=e.date.slice(0,8)+'01';e.dated=false;e.flag='undated'})}
  if(sh==='GENERAL MEMBERSHIP'&&m.row===25){m.mar=-1700000;m.sum-=1700000;m.entries.push({cell:'V25',amount:-1700000,date:'2026-03-11',dated:true,method:'Cash',rpt:null,note:'11/03/2026 Withdraw 1.7M cash',month:'mar'})}
  if(sh==='GENERAL MEMBERSHIP'&&m.row===323&&!m.total){m.total=m.sum}
  if(sh==='GENERAL MEMBERSHIP'&&m.row===279)0;
  for(const e of m.entries){const f=FIX[sh+'!'+e.cell]||(FIX[sh+'!'+e.cell+'@'+(e.date||'')]||FIX[sh+'!'+e.cell+'@'+String(e.date).slice(0,4)]);if(f&&f!==e.date){fixes.push([m.name,sh,e.cell,e.date,f,e.note]);e.was=e.date;e.date=f;e.dated=true}}}
 // a withdrawal with no method, matching a "from savings" payment of the same size on the same day, never left the SACCO
 const all=groups.flatMap(([,m])=>m.entries);const inn=all.filter(e=>e.method==='Internal Transfer'&&e.amount>0);const used=new Set();
 for(const o of all.filter(e=>e.method==='Internal Transfer'&&e.amount<0)){const k=inn.find(i=>!used.has(i)&&i.amount===-o.amount&&Math.abs(Date.parse(i.date)-Date.parse(o.date))<=864e5);if(k)used.add(k)}
 for(const o of all.filter(e=>e.method==='Not stated'&&e.amount<0)){const k=inn.find(i=>!used.has(i)&&i.amount===-o.amount&&i.date===o.date);if(k){used.add(k);o.method='Internal Transfer'}}
 P.fixes=fixes;P.unmatchedIn=inn.filter(i=>!used.has(i));return P}
const parse0=parse;module.exports={parse:f=>finish(parse0(f)),X,entries,method,segs};
