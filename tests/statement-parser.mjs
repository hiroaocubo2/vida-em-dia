import assert from 'node:assert/strict';
import {parseStatement,textLines} from '../public/assets/statement-parser.mjs';
const cases=[
 [['Bank of America bankofamerica.com','for August 1, 2026 to August 31, 2026','Beginning balance on August 1, 2026 $10.00','Ending balance on August 31, 2026 $25.00','Deposits and other credits','08/01/26 Depósito fictício 20.00','Total deposits and other credits $20.00','Withdrawals and other debits','08/02/26 Despesa fictícia -5.00','Total withdrawals and other debits -$5.00']],
 [['Digital Federal Credit Union','08-01-26 to 08-31-26','FREE CHECKING ACCT# 2','PREVIOUS BALANCE 10.00','AUG01 EFT ACH 20.00 30.00','Detalhes fictícios','AUG02 EFT ACH -5.00 25.00','AUG31 NEW BALANCE 25.00','DEPOSITS, DIVIDENDS AND OTHER CREDITS','AUG01 20.00','USED VEHICLE LOAN# 1','AUG02 LOAN PAYMENT 10.00 -9.00 99.00']],
 [['all-onecu.com','Statement For: 08/01/2026 - 08/31/2026','BUSINESS BASIC ID 2000 Beginning Balance $10.00','Ending Balance $25.00','UNQ 08/01 Deposit ACH Fictício 20.00 30.00','08/02 Comment Waived Non-Sufficient Funds Charge -3.00','1/1 08/02 Withdrawal ACH Fictício -5.00 25.00']]
];
for(const pages of cases){const r=parseStatement(pages);assert.equal(r.accounts[0].entries.length,2);assert.equal(r.accounts[0].reconciled,true);const broken=structuredClone(pages);broken[0]=broken[0].filter(l=>!l.includes('-5.00'));assert.equal(parseStatement(broken).accounts[0].reconciled,false)}
assert.throws(()=>parseStatement([['Scanned empty statement']]),/Banco/);
assert.deepEqual(textLines([{str:'B',transform:[1,0,0,1,20,100]},{str:'A',transform:[1,0,0,1,10,100]},{str:'C',transform:[1,0,0,1,10,90]}]),['A B','C']);
console.log('3 modelos sintéticos + rejeição de leitura incompleta + ordenação de colunas: OK');
