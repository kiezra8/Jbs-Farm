// node scratch/import_sacco.mjs            dry run (no writes)
// node scratch/import_sacco.mjs --write    replace leftover SACCO rows with the workbook data, then verify
import {createClient} from '@supabase/supabase-js';import fs from 'fs';import crypto from 'crypto';import {createRequire} from 'module';
const {parse,X}=createRequire(import.meta.url)('./sacco_parse.cjs');const WRITE=process.argv.includes('--write');
const env=Object.fromEntries(fs.readFileSync('.env','utf8').split(/\r?\n/).filter(l=>l.includes('=')).map(l=>[l.slice(0,l.indexOf('=')).trim(),l.slice(l.indexOf('=')+1).trim().replace(/^["']|["']$/g,'')]));
const sb=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY);
const P=parse('New sacco data for members.xlsx');const {MON,key,wb}=P;
const uid=s=>{const h=crypto.createHash('sha256').update('jbs-2026-12|'+s).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`};
const clean=n=>n.replace(/[\u200B-\u200D\uFEFF\u2060\u00A0]/g,'').replace(/[-–—]/g,' ').replace(/^(mr\.|mrs\.|ms\.|dr\.|mr|mrs|ms|dr)\b/gi,'').replace(/[.,()&:/;*?"']/g,' ').replace(/\b(and|with|or)\b/gi,' ').replace(/\s+/g,' ').trim();
const lev=(a,b)=>{const m=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=m[0];m[0]=i;for(let k=1;k<=b.length;k++){const t=m[k];m[k]=Math.min(m[k]+1,m[k-1]+1,p+(a[i-1]!==b[k-1]));p=t}}return m[b.length]};
const YR={'GENERAL MEMBERSHIP':['Financial Year 1','2026','Year 1 Contribution'],'JUNE MEMBERSHIP':['Financial Year 2','2026-2027','Year 2 Contribution'],'DEC 2027':['Financial Year 3','2027','Year 3 Contribution']};
const T0=Date.parse('2026-12-21T06:00:00Z');let seq=0;const stamp=()=>new Date(T0+1000*seq++).toISOString();
const out={saccoMembers:[],saccoShares:[],saccoSavings:[],saccoYearlySavings:[],saccoInvestors:[],saccoTransactions:[]};
const phoneOf=new Map(),numUse={};{const rows=X.utils.sheet_to_json(wb.Sheets['FARM LIST'],{header:1,defval:'',range:2}).filter(r=>typeof r[0]==='number'&&r[3]);
 rows.forEach(r=>numUse[r[3]]=(numUse[r[3]]||0)+1);rows.forEach(r=>{const n=String(r[1]),t=String(r[3]);if(/[(/]/.test(n)||numUse[r[3]]>1)return;const p=/^7\d{8}$/.test(t)?'+256'+t:/^(97|96)\d{10}$/.test(t)||/^316\d{8}$/.test(t)?'+'+t:null;if(p)phoneOf.set(key(n),p)})}
const members=P.members;members.forEach(m=>{m.id=(m.sheet==='GENERAL MEMBERSHIP'&&m.name==='AALIYAH SUMAYA')?'b0cf07ea-511a-4eb2-bed6-d1c15f8461df':uid(m.sheet+'|'+m.name);m.k=key(clean(m.name))});
// which member record a name belongs to: exact words, then small spelling differences, then all shorter-name words present
function find(name){const k=key(clean(name)),w=k.split(' ');const ex=members.filter(m=>m.k===k);if(ex.length)return ex[0];
 const nr=members.filter(m=>Math.abs(m.k.length-k.length)<=2&&lev(m.k,k)<=2);if(nr.length)return nr[0];
 const like=(a,b)=>a===b||(a.length>4&&b.length>4&&lev(a,b)<=1);
 const sub=members.filter(m=>{const v=m.k.split(' ');const [s,l]=w.length<=v.length?[w,v]:[v,w];return s.length>=2&&s.every(x=>l.some(y=>like(x,y)))});return sub.length&&new Set(sub.map(s=>s.k)).size===1?sub[0]:null}
const pion=new Set();const pionMiss=[];const ALIAS={'JB HALERA':'HALERA JOHN BAHATI','SAM TUKAMUSHABA':'SAMUEL TUKAMUSHABA'};
for(let r=5;r<=55;r++){const c=wb.Sheets['PIONEER']['B'+r];if(!c)continue;const raw=String(c.v).trim();const whole=find(ALIAS[raw]||raw);const hits=whole?[whole]:raw.split(/&|\//).map(x=>find(x)).filter(Boolean);hits.length?hits.forEach(h=>pion.add(h.id)):pionMiss.push(raw)}
let phones=0;
for(const m of members){const [src,yr,cat]=YR[m.sheet];const at=stamp();let ph=phoneOf.get(m.k)||'';if(!ph)for(const [k,p] of phoneOf)if(Math.abs(k.length-m.k.length)<=1&&lev(k,m.k)<=1)ph=p;if(ph)phones++;
 const months=Object.fromEntries(MON.map(x=>[x,m[x]]));
 out.saccoMembers.push({id:m.id,name:clean(m.name),phone:ph,nin:'',photo:'',category:pion.has(m.id)?['Saving Member','Pioneer Member']:['Saving Member'],correctBalance:m.correctBalance,...months,total:m.total,shares:m.shares,admin:m.admin,savings:m.savings,mandatory:m.mandatory,withdrawable:m.withdrawable,requested:m.requested,difference:m.difference,noOfShares:m.noOfShares,sheetSource:src,createdAt:at});
 out.saccoShares.push({id:uid('share|'+m.id),memberId:m.id,shareCount:m.noOfShares,createdAt:at});
 out.saccoSavings.push({id:uid('sav|'+m.id),memberId:m.id,savingAmount:m.savings,updatedAt:at});
 out.saccoYearlySavings.push({id:uid('yr|'+m.id),memberId:m.id,year:yr,...months,total:m.total,createdAt:at});
 if(m.correctBalance)out.saccoTransactions.push({id:uid('tx|open|'+m.id),date:'2026-01-30',type:'Income',source:'Import',category:'Opening Balance',amount:m.correctBalance,paymentMethod:'Brought forward',isBanked:false,description:`[mid:${m.id}] Balance brought forward as at 30 Jan 2026`,createdAt:at});
 addTx(m,m.id,cat,m.sheet,at)}
function addTx(o,mid,cat,label,at){o.entries.forEach((e,i)=>{const outg=e.amount<0;const note=e.note.replace(/\b\+?\d{9,12}\b/g,'').replace(/\s+/g,' ').trim();
 const d=[e.rpt?`Receipt ${e.rpt}`:'',mid?'':o.name,note,e.dated?'':`date not recorded (${e.month})`,e.was?'date corrected from the workbook':'',e.flag==='split'?'amount split between receipts estimated':''].filter(Boolean).join(' · ');
 const internal=e.method==='Internal Transfer';
 out.saccoTransactions.push({id:uid(`tx|${label}|${o.row}|${o.name}|${e.cell}|${i}`),date:e.date,type:outg?'Expense':'Income',source:e.method==='Bank'?'Bank':'Import',category:internal?(outg?'Transfer From Savings':cat):outg?'Withdrawal':cat,amount:Math.abs(e.amount),paymentMethod:e.method,isBanked:e.method==='Bank',description:(mid?`[mid:${mid}] `:'')+d,createdAt:at})})}
const unlinked=[];
for(const v of P.investors){const at=stamp();const m=find(v.name)||v.name.split(/&|\//).map(x=>find(x)).find(Boolean);if(!m)unlinked.push(v.phase+': '+v.name);else v.link=m.name;
 const c=(v.cat||v.inv?.cat||'').toUpperCase();const cat=v.phase==='Phase 4'?'Goat Project':/MONEY/.test(c)&&/FARM/.test(c)?'Money & Farmer':/FARM/.test(c)?'New Farmer':'Money Maker';
 const u=Math.max(1,Math.round(v.program/8e6));let mm=0,nf=0;if(v.phase==='Phase 3'){const same=v.inv&&(v.inv.cat||'').toUpperCase()===(v.cat||v.inv.cat||'').toUpperCase();if(same){mm=v.inv.mm;nf=v.inv.nf}else if(cat==='Money & Farmer'){mm=nf=1}else if(cat==='New Farmer')nf=u;else mm=u;if(!same)console.log('category differs PHASE 3 / investment:',v.name,'|',v.cat,'|',v.inv?.cat)}
 out.saccoInvestors.push({id:uid('inv|'+v.phase+'|'+v.name),memberId:m?m.id:'',name:v.name,category:cat,investorType:cat,investmentPhase:v.phase,marketingStrategy:false,programAmount:v.program,investmentAmount:v.paid,balance:v.balance,moneyMakerAmount:mm,cowsPerYear:nf,status:v.balance===0?'CLEARED':'PENDING',createdAt:at});
 addTx(v,m?.id||'',v.phase==='Phase 4'?'Phase 4 Goat Project':'Investment Club',v.phase,at)}
// ── checks on what will be written ──
const S=(a,f)=>a.reduce((t,r)=>t+Number(f(r)||0),0);
for(const [sh,[src]] of Object.entries(YR)){const a=out.saccoMembers.filter(m=>m.sheetSource===src);console.log(src,a.length,'total',S(a,r=>r.total),'shares',S(a,r=>r.shares),'admin',S(a,r=>r.admin),'savings',S(a,r=>r.savings))}
for(const p of ['Phase 3','Phase 4']){const a=out.saccoInvestors.filter(i=>i.investmentPhase===p);console.log(p,a.length,'program',S(a,r=>r.programAmount),'paid',S(a,r=>r.investmentAmount),'balance',S(a,r=>r.balance))}
const net=S(out.saccoTransactions,t=>t.type==='Expense'?-t.amount:t.amount),exp=S(out.saccoMembers,m=>m.total)+S(out.saccoInvestors,i=>i.investmentAmount);console.log('ledger net',net,'expected',exp,net===exp?'OK':'MISMATCH');
for(const [t,a] of Object.entries(out)){const n=new Set(a.map(r=>r.id)).size;console.log(t,a.length,n===a.length?'unique ids':'DUPLICATE IDS')}
console.log('phones',phones,'pioneers tagged',pion.size,'pioneer names unmatched',pionMiss,'\ninvestors without a member record',unlinked);
for(const v of P.investors)if(v.link&&key(clean(v.name))!==key(clean(v.link)))console.log('  link',v.name,'->',v.link);
const bank=out.saccoTransactions.filter(t=>t.paymentMethod==='Bank');console.log('bank credit',bank.length,S(bank,t=>t.amount));
const bad=out.saccoTransactions.filter(t=>!/^2026-/.test(t.date)||t.date>'2026-12-21');console.log('dates out of range',bad.length);
if(!WRITE)process.exit(0);
// ── write ──
const all=async t=>{let a=[];for(let f=0;;f+=1000){const{data,error}=await sb.from(t).select('*').order('id').range(f,f+999);if(error)throw new Error(t+': '+error.message);a.push(...data);if(data.length<1000)return a}};
const order=['saccoSavings','saccoShares','saccoYearlySavings','saccoInvestors','saccoTransactions','saccoMembers'];
const bf=fs.readdirSync('backups').filter(f=>f.startsWith('sacco-before-import-')).sort()[0];const old=JSON.parse(fs.readFileSync('backups/'+bf,'utf8'));
const probe=await sb.from('saccoInvestors').upsert(out.saccoInvestors.at(-1));if(probe.error)throw new Error('investor probe: '+probe.error.message);
for(const t of order){const cur=await all(t),mine=new Set(out[t].map(r=>r.id)),saved=new Set(old[t].map(r=>r.id));const extra=cur.filter(r=>!mine.has(r.id)&&!saved.has(r.id));if(extra.length)throw new Error(`${t}: ${extra.length} rows are not in the backup, stopping`)}
for(const t of order){const mine=new Set(out[t].map(r=>r.id));const ids=old[t].map(r=>r.id).filter(i=>!mine.has(i));for(let i=0;i<ids.length;i+=150){const{error}=await sb.from(t).delete().in('id',ids.slice(i,i+150));if(error)throw new Error('delete '+t+': '+error.message)}
 for(let i=0;i<out[t].length;i+=300){const{error}=await sb.from(t).upsert(out[t].slice(i,i+300),{onConflict:'id'});if(error)throw new Error('write '+t+': '+error.message)}console.log('wrote',t,out[t].length,'removed old',ids.length)}
// ── read back ──
for(const t of order){const cur=new Map((await all(t)).map(r=>[r.id,r]));let miss=0,diff=0;for(const r of out[t]){const c=cur.get(r.id);if(!c){miss++;continue}for(const k in r)if(k!=='createdAt'&&k!=='updatedAt'&&JSON.stringify(c[k])!==JSON.stringify(r[k])&&!(k==='date'&&String(c[k]).slice(0,10)===r[k])){if(!diff)console.log(' first diff',t,k,c[k],r[k]);diff++;break}}
 console.log('verify',t,'in database',cur.size,'expected',out[t].length,'missing',miss,'different',diff)}
