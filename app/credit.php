<?php
declare(strict_types=1);
function credit_date(string $month,int $day): string {
 $base=new DateTimeImmutable(day($month.'-01'));
 return $base->format('Y-m-').str_pad((string)min($day,(int)$base->format('t')),2,'0',STR_PAD_LEFT);
}
function credit_statement(int $fid,int $id,string $month,?array $balances=null): array {
 $a=own('accounts',$id,$fid);if($a['type']!=='credit')fail('invalid_account');
 $p=one('SELECT * FROM credit_profiles WHERE account_id=? AND family_id=?',[$id,$fid]);if(!$p)fail('credit_setup');
 $due=credit_date($month,(int)$a['due_day']);$closeMonth=(int)$p['closing_day']>=(int)$a['due_day']?(new DateTimeImmutable($month.'-01'))->modify('-1 month')->format('Y-m'):$month;
 $close=credit_date($closeMonth,(int)$p['closing_day']);$priorMonth=(new DateTimeImmutable($closeMonth.'-01'))->modify('-1 month')->format('Y-m');$start=(new DateTimeImmutable(credit_date($priorMonth,(int)$p['closing_day'])))->modify('+1 day')->format('Y-m-d');
 $asof=min($close,date('Y-m-d'));$initial=$p['opening_date']<=$asof?(int)$a['opening_cents']:0;
 $r=one("SELECT COALESCE(SUM(CASE WHEN account_id=? THEN CASE WHEN kind='income' THEN amount_cents ELSE -amount_cents END ELSE amount_cents END),0) AS total FROM entries WHERE family_id=? AND status='confirmed' AND date<=? AND (account_id=? OR target_account_id=?)",[$id,$fid,$asof,$id,$id]);
 $balance=$initial+(int)$r['total'];
 $paid=(int)one("SELECT COALESCE(SUM(amount_cents),0) AS total FROM entries WHERE family_id=? AND target_account_id=? AND status='confirmed' AND date>?",[$fid,$id,$asof])['total'];
 $remaining=max(0,-$balance-$paid);$current=array_values(array_filter($balances??account_balances($fid),fn($x)=>(int)$x['id']===$id))[0];
 $planned=(int)one("SELECT COALESCE(SUM(amount_cents),0) AS total FROM entries WHERE family_id=? AND target_account_id=? AND kind='card_payment' AND status='planned' AND date BETWEEN ? AND ?",[$fid,$id,$month.'-01',(new DateTimeImmutable($month.'-01'))->modify('last day of this month')->format('Y-m-d')])['total'];
 return ['account'=>$a,'profile'=>$p,'start'=>$start,'closing_date'=>$close,'due_date'=>$due,'closed'=>$close<date('Y-m-d'),'statement_cents'=>max(0,-$balance),'paid_after_closing_cents'=>min(max(0,-$balance),$paid),'remaining_cents'=>$remaining,'unscheduled_cents'=>max(0,$remaining-$planned),'debt_cents'=>max(0,-(int)$current['balance_cents']),'credit_cents'=>max(0,(int)$current['balance_cents']),'available_cents'=>max(0,(int)$p['limit_cents']+(int)$current['balance_cents']),'over_limit_cents'=>max(0,-(int)$current['balance_cents']-(int)$p['limit_cents'])];
}
function credit_bills(int $fid,string $month): array {
 day($month.'-01');$out=[];$profiles=rows('SELECT account_id FROM credit_profiles WHERE family_id=? ORDER BY account_id LIMIT 50',[$fid]);if(!$profiles)return []; $balances=account_balances($fid);
 foreach($profiles as $p){$b=credit_statement($fid,(int)$p['account_id'],$month,$balances);if(!$b['unscheduled_cents'])continue;
 $out[]=['id'=>'bill-'.$p['account_id'],'virtual_card'=>true,'card_id'=>(int)$p['account_id'],'description'=>'Fatura · '.$b['account']['name'],'amount_cents'=>$b['unscheduled_cents'],'date'=>$b['due_date'],'kind'=>'card_payment','status'=>'planned','estimated'=>!$b['closed']];}return $out;
}
function credit_save(array $d,array $u): array {
 $fid=(int)$u['family_id'];$id=(int)($d['id']??0);$closing=(int)($d['closing_day']??0);$due=(int)($d['due_day']??0);
 if($closing<1||$closing>31||$due<1||$due>31)fail('invalid_date');
 $limit=cents($d['limit_cents']??0,true);$minimum=cents($d['minimum_cents']??0,true);$debt=cents($d['debt_cents']??0,true);if(min($limit,$minimum,$debt)<0)fail('invalid_amount');
 $opening=day($d['opening_date']??'');if($opening>date('Y-m-d'))fail('future_confirmed');$name=text_value($d['name']??'',100);
 return transaction(function()use($u,$fid,$id,$closing,$due,$limit,$minimum,$debt,$opening,$name){
 if($id){$a=own('accounts',$id,$fid);if($a['type']!=='credit')fail('invalid_account');$old=one('SELECT * FROM credit_profiles WHERE account_id=?',[$id]);
 if(one('SELECT id FROM entries WHERE family_id=? AND (account_id=? OR target_account_id=?) LIMIT 1',[$fid,$id,$id])&&((int)$a['opening_cents']!==-$debt||($old&&$old['opening_date']!==$opening)))fail('credit_opening_locked');
 query('UPDATE accounts SET name=?,due_day=?,minimum_cents=?,opening_cents=? WHERE id=? AND family_id=?',[$name,$due,$minimum,-$debt,$id,$fid]);
 }else{if((int)one("SELECT COUNT(*) AS n FROM accounts WHERE family_id=? AND type='credit'",[$fid])['n']>=50)fail('invalid_field');$id=insert('accounts',['family_id'=>$fid,'name'=>$name,'type'=>'credit','opening_cents'=>-$debt,'due_day'=>$due,'minimum_cents'=>$minimum]);}
 if(one('SELECT account_id FROM credit_profiles WHERE account_id=?',[$id]))query('UPDATE credit_profiles SET closing_day=?,limit_cents=?,opening_date=? WHERE account_id=? AND family_id=?',[$closing,$limit,$opening,$id,$fid]);else insert('credit_profiles',['account_id'=>$id,'family_id'=>$fid,'closing_day'=>$closing,'limit_cents'=>$limit,'opening_date'=>$opening]);audit('credit.configured',$fid,(int)$u['id'],$id);return ['id'=>$id];});
}
