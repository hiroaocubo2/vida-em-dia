// Deterministic parsers for the statement layouts validated with local examples.
// No PDF data leaves the device until selected, reviewed transactions are submitted.
export function textLines(items){
 const lines=[];for(const item of items){if(!item.str?.trim())continue;const y=item.transform[5];let line=lines.find(l=>Math.abs(l.y-y)<2);if(!line){line={y,items:[]};lines.push(line)}line.items.push(item)}
 return lines.sort((a,b)=>b.y-a.y).map(l=>l.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ').replace(/\s+/g,' ').trim());
}
const cash=s=>{s=s.replace(/[$,\s]/g,'');if(!/^-?\d+\.\d{2}$/.test(s))throw Error('Valor do extrato não reconhecido.');const neg=s.startsWith('-');const [a,b]=s.replace('-','').split('.');return (Number(a)*100+Number(b))*(neg?-1:1)};
const moneyPattern='-?\\$?[\\d,]+\\.\\d{2}';
const moneyTail=new RegExp('('+moneyPattern+')\\s*$');
const twoTail=new RegExp('('+moneyPattern+')\\s+('+moneyPattern+')\\s*$');
const md=(m,d,y)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const months=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
function newAccount(label,key){return {label,key,opening:null,closing:null,entries:[],issues:[]}}
export function parseStatement(pages){
 const lines=pages.flat(),all=lines.join('\n');let bank,year,start,end;
 if(/Digital Federal Credit Union|dcu\.org/i.test(all))bank='DCU';else if(/all-onecu\.com|All.?One Credit Union/i.test(all))bank='All One Credit Union';else if(/bankofamerica\.com|Bank of America/i.test(all))bank='Bank of America';else throw Error('Banco ou modelo ainda não reconhecido. Use um PDF original do Bank of America, DCU ou All One.');
 let match;if(bank==='DCU'){match=all.match(/(\d{2})-(\d{2})-(\d{2})\s+to\s+(\d{2})-(\d{2})-(\d{2})/i);if(match){start=md(match[1],match[2],2000+Number(match[3]));end=md(match[4],match[5],2000+Number(match[6]));year=Number(end.slice(0,4))}}
 else if(bank==='All One Credit Union'){match=all.match(/Statement For:\s*(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2})\/(\d{2})\/(\d{4})/i);if(match){start=md(match[1],match[2],match[3]);end=md(match[4],match[5],match[6]);year=Number(match[6])}}
 else{const m=all.match(/for ([A-Za-z]+) (\d{1,2}), (20\d{2}) to ([A-Za-z]+) (\d{1,2}), (20\d{2})/);if(m){start=md(months.indexOf(m[1].slice(0,3).toUpperCase())+1,m[2],m[3]);end=md(months.indexOf(m[4].slice(0,3).toUpperCase())+1,m[5],m[6]);year=Number(m[6])}}
 if(!year)throw Error('Não foi possível identificar o período do extrato.');
 const accounts=[];let a=null,section='',last=null;
 const findAccount=(label,key)=>{let x=accounts.find(x=>x.key===key);if(!x){x=newAccount(label,key);accounts.push(x)}return x};
 for(const line of lines){
  if(bank==='DCU'){
   const h=line.match(/^(.+?)\s+ACCT\s*#\s*(\d+)\s*$/i);if(h){a=findAccount(h[1],h[2]);section='account';last=null;continue}
   if(/^(DEPOSITS,|WITHDRAWALS,|USED VEHICLE|.*LOAN#|INTEREST RATE|Direct general)/.test(line)){section='';last=null}
   if(section!=='account'||!a)continue;
   if(/^PREVIOUS BALANCE/.test(line)){const v=line.match(moneyTail);if(v)a.opening=cash(v[1]);continue}
   const t=line.match(/^([A-Z]{3})(\d{2})\s+(.+)/);if(t){if(/NEW BALANCE/.test(t[3])){a.closing=cash(t[3].match(moneyTail)[1]);last=null;section='';continue}
    const vals=t[3].match(twoTail);if(!vals){a.issues.push('Uma linha com data não pôde ser lida.');last=null;continue}
    const mon=months.indexOf(t[1])+1;let yr=year;if(mon>Number(end.slice(5,7)))yr--;last={date:md(mon,t[2],yr),description:t[3].slice(0,vals.index).trim(),signed_cents:cash(vals[1]),balance_cents:cash(vals[2])};a.entries.push(last);
   }else if(last&&!/^(DATE |\*|Account Statement|MEMBER|Call:|Page |\d+ of |[A-Z][a-z]{2} ~|\d+ ~)/.test(line))last.description+=' '+line;
  }else if(bank==='All One Credit Union'){
   const h=line.match(/^(.+?)\s+ID\s+(\d{4})\s+(Beginning Balance|Continued from previous page)/i);if(h){a=findAccount(h[1],h[2]);section='account';last=null;if(/Beginning Balance/.test(h[3])){const v=line.match(moneyTail);if(v)a.opening=cash(v[1])}continue}
   if(/^(BEFORE\s?YOU|OUTSTANDING|THEN:|Account Statement|Statement For:|Your Account Balances|TOTAL |Total for)/i.test(line)){last=null;if(!/^Statement For/.test(line))section=''}
   if(!a||section!=='account')continue;
   if(/^Ending Balance/.test(line)){const v=line.match(moneyTail);if(v)a.closing=cash(v[1]);continue}
   if(/\bComment Waived\b/.test(line))continue;
   const t=line.match(/(?:^|\s)(\d{2})\/(\d{2})\s+((?:Withdrawal|Deposit|Card Purchase|Dividend|Interest).+)/);if(t){const vals=t[3].match(twoTail);if(!vals){a.issues.push('Uma linha com data não pôde ser lida.');last=null;continue}let yr=year;if(Number(t[1])>Number(end.slice(5,7)))yr--;last={date:md(t[1],t[2],yr),description:t[3].slice(0,vals.index).trim(),signed_cents:cash(vals[1]),balance_cents:cash(vals[2])};a.entries.push(last)}
   else if(last&&/^(Ref:|\d{3}-|Terminal|[A-Z]{2}\s+Ref:)/.test(line))last.description+=' '+line;
  }else{
   if(!a)a=findAccount('Conta do extrato','primary');
   if(/^Beginning balance on/.test(line)){const v=line.match(moneyTail);if(v)a.opening=cash(v[1]);continue}
   if(/^Ending balance on/.test(line)){const v=line.match(new RegExp('\\$('+'[\\d,]+\\.\\d{2}'+')'));if(v)a.closing=cash(v[1]);continue}
   if(/^(Deposits and other credits|Withdrawals and other debits|Service fees|Checks)(\s*\(continued\))?$/.test(line)){section=line;last=null;continue}
   if(/^(Total |Daily ledger|Account summary|Important Messages)/i.test(line)){section='';last=null}
   if(!section)continue;const t=line.match(/^(\d{2})\/(\d{2})\/(\d{2})\s+(.+)/);if(t){const vals=t[4].match(moneyTail);if(!vals){a.issues.push('Uma linha com data não pôde ser lida.');last=null;continue}let amount=cash(vals[1]);if(!/^Deposits/.test(section))amount=-Math.abs(amount);last={date:md(t[1],t[2],2000+Number(t[3])),description:t[4].slice(0,vals.index).trim(),signed_cents:amount};a.entries.push(last)}else if(last&&/^(ID:|CONTACT|INDN:|CO ID:)/.test(line))last.description+=' '+line;
  }
 }
 for(const x of accounts){let balance=x.opening;for(const e of x.entries){e.description=e.description.replace(/\s+/g,' ').slice(0,160);if(e.date<start||e.date>end)x.issues.push('Data fora do período do extrato.');if(balance!==null){balance+=e.signed_cents;if(e.balance_cents!==undefined&&balance!==e.balance_cents)x.issues.push('Saldo intermediário diferente do calculado.')}}x.calculated_closing=balance;x.reconciled=x.opening!==null&&x.closing!==null&&balance===x.closing&&x.issues.length===0;x.issues=[...new Set(x.issues)];if(!x.reconciled&&!x.issues.length)x.issues.push('Os saldos não conferem com os movimentos lidos.');}
 return {bank,start,end,accounts,notice:bank==='DCU'?'Empréstimos e faturas de cartão deste documento não são importados. Selecione uma conta de depósitos.':''};
}
