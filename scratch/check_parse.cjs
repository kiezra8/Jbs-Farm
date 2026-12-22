const {parse}=require('./sacco_parse.cjs');const P=parse('New sacco data for members.xlsx');const W=P.wb;
const all=[...P.members.flatMap(m=>m.entries.map(e=>({...e,who:m.sheet+' '+m.name}))),...P.investors.flatMap(m=>m.entries.map(e=>({...e,who:m.phase+' '+m.name})))];
const g=(f)=>all.reduce((o,e)=>{const k=f(e);o[k]=o[k]||[0,0];o[k][0]++;o[k][1]+=e.amount;return o},{});
console.log(P.members.length,all.length,g(e=>e.method+(e.amount<0?' OUT':' IN')),'undated',all.filter(e=>!e.dated).length);
for(const m of P.members){const s=m.entries.reduce((a,e)=>a+e.amount,0);if(s+m.correctBalance!==m.sum)console.log('ENTRY SUM',m.name,s,m.sum);if(m.sum!==m.total)console.log('TOTAL',m.sheet,m.name,m.sum,m.total,m.shares,m.admin,m.savings)}
for(const i of P.investors)if(i.entries.reduce((a,e)=>a+e.amount,0)!==i.paid)console.log('INV',i.name,i.paid);
// receipt order
const rs=all.filter(e=>e.rpt&&e.dated).sort((a,b)=>a.rpt-b.rpt);const T=d=>Date.parse(d)/864e5;
console.log('\nRECEIPT/DATE OUTLIERS');rs.forEach((e,i)=>{const n=rs.slice(Math.max(0,i-7),i+8).map(x=>T(x.date)).sort((a,b)=>a-b);const med=n[n.length>>1];if(Math.abs(T(e.date)-med)>5)console.log(e.who,e.cell,e.date,'rpt',e.rpt,'expected ~',new Date(med*864e5).toISOString().slice(0,10),'|',e.note,'|',e.amount)});
console.log('\nMONTH MISMATCH / BAD DATE (no receipt)');const M=P.MON;all.forEach(e=>{if(e.date>'2026-12-21'||e.date<'2026-01-01'&&e.dated||(!e.rpt&&e.month&&e.dated&&+e.date.slice(5,7)-1!==M.indexOf(e.month)))console.log(e.who,e.cell,e.month,e.date,e.amount,e.note)});
console.log('\nSIGN');all.forEach(e=>{const w=/withdr/i.test(e.note);if(w!==(e.amount<0))console.log(e.who,e.cell,e.amount,e.method,'|',e.note)});
console.log('\nNOT STATED / SPLIT');all.filter(e=>e.method==='Not stated'||e.flag==='split').forEach(e=>console.log(e.who,e.cell,e.date,e.amount,e.method,e.flag,'|',e.note));
console.log('\nTRANSFERS');all.filter(e=>e.method==='Internal Transfer').forEach(e=>console.log(e.who,e.cell,e.date,e.amount,'|',e.note));
