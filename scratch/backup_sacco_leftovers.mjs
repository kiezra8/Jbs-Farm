import {createClient} from '@supabase/supabase-js';import fs from 'fs';
const env=Object.fromEntries(fs.readFileSync('.env','utf8').split(/\r?\n/).filter(l=>l.includes('=')).map(l=>[l.slice(0,l.indexOf('=')).trim(),l.slice(l.indexOf('=')+1).trim().replace(/^["']|["']$/g,'')]));
const s=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY);
const out={};for(const t of ['saccoMembers','saccoShares','saccoInvestors','saccoTransactions','saccoSavings','saccoYearlySavings','memberAccounts','finances']){let a=[],f=0;for(;;){const{data,error}=await s.from(t).select('*').order('id').range(f,f+999);if(error){console.log(t,error.message);break}a.push(...data);if(data.length<1000)break;f+=1000}out[t]=a;console.log(t,a.length)}
const d='backups/sacco-before-import-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';fs.writeFileSync(d,JSON.stringify(out));console.log(d);
const g=(a,k)=>a.reduce((o,r)=>{const x=k(r);o[x]=(o[x]||0)+1;return o},{});
console.log('tx',g(out.saccoTransactions,r=>r.source+'/'+r.category+'/'+(r.createdAt||'null').slice(0,10)));
for(const r of out.saccoTransactions.filter(r=>r.source!=='Import'))console.log(r.date,r.type,r.source,r.category,r.amount,r.paymentMethod,r.isBanked,r.description,r.createdAt);
console.log('inv',g(out.saccoInvestors,r=>r.investmentPhase+'/'+r.investorType+'/'+(r.createdAt||'null').slice(0,10)));
console.log('sav',g(out.saccoSavings,r=>(r.savingAmount?'nonzero':'zero')+'/'+(r.updatedAt||'null').slice(0,10)));
console.log('shares',g(out.saccoShares,r=>(r.createdAt||'null').slice(0,10)));console.log('yearly',g(out.saccoYearlySavings,r=>r.year+'/'+(r.updatedAt||r.createdAt||'null').slice(0,10)));
console.log('yearly cols',Object.keys(out.saccoYearlySavings[0]||{}));
