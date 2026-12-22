// Adds one 'Pioneer' row per unit holder in the PIONEER sheet to saccoInvestors (safe to re-run).
// The target comes from the sheet; the portal works out what is paid from the member's live shares.
import fs from 'fs'; import crypto from 'crypto'; import {createRequire} from 'module'
const X=createRequire(import.meta.url)('xlsx'); const WRITE=process.argv.includes('--write')
const env=Object.fromEntries(fs.readFileSync('.env','utf8').split(/\r?\n/).filter(l=>l.includes('=')).map(l=>[l.slice(0,l.indexOf('=')).trim(),l.slice(l.indexOf('=')+1).trim().replace(/^["']|["']$/g,'')]))
const U=env.VITE_SUPABASE_URL+'/rest/v1/',H={apikey:env.VITE_SUPABASE_ANON_KEY,Authorization:'Bearer '+env.VITE_SUPABASE_ANON_KEY,'Content-Type':'application/json'}
const get=async q=>{const r=await fetch(U+q,{headers:H});if(!r.ok)throw Error(await r.text());return r.json()}
const uid=s=>{const h=crypto.createHash('sha256').update(s).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`}
const members=await get('saccoMembers?select=id,name,category,sheetSource&sheetSource=in.("Financial Year 1","Financial Year 2","Financial Year 3")&order=sheetSource&limit=1000')
const shares=Object.fromEntries((await get('saccoShares?select=memberId,shareCount&limit=1000')).map(s=>[s.memberId,s.shareCount*1e5]))
const ALIAS={'JB HALERA':['HALERA JOHN BAHATI'],'MIRRIAM HALERA':['HALERA MIRIAM'],'SAM TUKAMUSHABA':['SAMUEL TUKAMUSHABA'],'SIMON SEGIRINYA':['SSEGIRINYA SIMON'],'SIGOWA GEOFREY':['SIGOWA GEOFFREY'],
 'ASHABA SHEILLA  / NABACHWA AGENES':['ASHABA SHEILA NABACWA GRACE'],'KABAALE GEOFFREY MWESIGWA':['KABAALE GEOFREY MWESIGWA'],'MUKULU WINSTON ELISHA':['WINSTON ELISHA MUKULU'],'NAMAKULA HASIFA':['NAMAKULA HASIFAH'],'NANTALE BUSHIRA':['NANTALE BUSHIRAH'],
 'BATAMULIZA JOVIA /BAMULIGIRE ANNET':['BATAMULIZA JOVIA BAMULIGIRE ANNET'],'KIZITO JOVAN PATRICK/ KALAMULA JONAH ERIC':['KIZITO JOVAN PATRICK KALAMULA JONAH ERIC'],
 'ANDREW SSEKITO & MUGISHA KAITESI RACHEAL':['SSEKITO ANDREW','MUGISHA KAITESI RACHEAL'],'KOBUSINGE JOYCE & NATUKUNDA DAPHINE':['KOBUSINGE JOYCE','NATUKUNDA DAPHINE'],'NAMUGGA ROSE & MUGOMBA SIMON':['ROSE NAMUGGA','MUGOMBA SIMON']}
const rows=X.utils.sheet_to_json(X.readFile('New sacco data for members.xlsx').Sheets.PIONEER,{header:1}).filter(r=>typeof r[0]==='number')
const out=[],tagged=new Set();let sheetPaid=0,sheetBal=0
for(const r of rows){
  const raw=String(r[1]).trim(),names=ALIAS[raw]||[raw],paid=Number(r[2])||0,bal=Number(r[4])||0;sheetPaid+=paid;sheetBal+=bal
  const ms=names.map(n=>members.find(m=>m.name===n));if(ms.some(m=>!m)){console.log('NO MEMBER',raw);process.exitCode=1;continue}
  ms.forEach(m=>tagged.add(m.id))
  const live=Math.min(paid+bal,ms.reduce((s,m)=>s+(shares[m.id]||0),0))
  if(raw==='SAM TUKAMUSHABA'){console.log('skipped (withdrew all shares 24/09/2026)',raw);continue}
  if(live!==paid)console.log('sheet/live paid differ',raw,paid,live)
  const target=paid+bal
  out.push({id:uid('inv|Pioneer|'+raw),memberId:ms[0].id,name:names.join(' & '),category:'Pioneer Member',investorType:'Pioneer Member',investmentPhase:'Pioneer',marketingStrategy:false,programAmount:target,investmentAmount:live,balance:target-live,moneyMakerAmount:0,cowsPerYear:0,status:live>=target?'CLEARED':'PENDING',createdAt:'2026-12-21T06:20:00.000Z'})
}
const wrong=members.filter(m=>m.category.includes('Pioneer Member')&&!tagged.has(m.id)),missing=members.filter(m=>tagged.has(m.id)&&!m.category.includes('Pioneer Member'))
console.log('sheet',sheetPaid,sheetBal,'rows',out.length,'| wrong tag',wrong.map(m=>m.name),'missing tag',missing.map(m=>m.name))
if(WRITE&&!process.exitCode){
  const r=await fetch(U+'saccoInvestors?on_conflict=id',{method:'POST',headers:{...H,Prefer:'resolution=merge-duplicates'},body:JSON.stringify(out)});if(!r.ok)throw Error(await r.text())
  for(const [m,c] of [...wrong.map(m=>[m,['Saving Member']]),...missing.map(m=>[m,['Saving Member','Pioneer Member']])]){const q=await fetch(U+'saccoMembers?id=eq.'+m.id,{method:'PATCH',headers:H,body:JSON.stringify({category:c})});if(!q.ok)throw Error(await q.text())}
  const back=await get('saccoInvestors?select=id,investmentPhase&limit=1000');console.log('after',back.reduce((a,x)=>(a[x.investmentPhase]=(a[x.investmentPhase]||0)+1,a),{}))
}
