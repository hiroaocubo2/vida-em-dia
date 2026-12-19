<?php
declare(strict_types=1);
// Estimates use one full period of simple APR interest before each payment.
function payoff_schedule(int $debt,float $apr,string $frequency,string $mode,int $payment,int $periods,string $first): array {
 if($debt<=0||!is_finite($apr)||$apr<0||$apr>100)fail('plan_values');
 choice($frequency,['weekly','monthly']);choice($mode,['amount','term']);day($first);
 $limit=$frequency==='weekly'?520:120;$rate=$apr/100/($frequency==='weekly'?52:12);
 if($mode==='term'){
  if($periods<1||$periods>$limit)fail('plan_values');
  // Binary search honors cent rounding, including very small balances.
  $lo=1;$hi=(int)ceil($debt*(1+$rate));
  while($lo<$hi){$mid=intdiv($lo+$hi,2);$balance=$debt;for($i=0;$i<$periods&&$balance>0;$i++)$balance+=(int)round($balance*$rate)-$mid;if($balance<=0)$hi=$mid;else $lo=$mid+1;}
  $payment=$lo;
 }
 if($payment<=0||$payment<=(int)round($debt*$rate))fail('plan_insufficient');
 $balance=$debt;$rows=[];$total=0;$interestTotal=0;$start=new DateTimeImmutable($first);
 for($i=0;$i<$limit&&$balance>0;$i++){
  $interest=(int)round($balance*$rate);$paid=min($payment,$balance+$interest);$balance=$balance+$interest-$paid;
  $date=$frequency==='weekly'?$start->modify('+'.($i*7).' days')->format('Y-m-d'):credit_date($start->modify('first day of this month')->modify("+$i months")->format('Y-m'),(int)$start->format('d'));
  $rows[]=['date'=>$date,'payment_cents'=>$paid,'interest_cents'=>$interest,'principal_cents'=>$paid-$interest,'balance_cents'=>$balance];$total+=$paid;$interestTotal+=$interest;
 }
 if($balance>0)fail('plan_too_long');
 return ['debt_cents'=>$debt,'payment_cents'=>$payment,'total_cents'=>$total,'interest_cents'=>$interestTotal,'count'=>count($rows),'end_date'=>$rows[count($rows)-1]['date'],'rows'=>$rows];
}
function credit_plan_rows(int $fid,int $id): array {return rows("SELECT id,date,amount_cents,description,version FROM entries WHERE family_id=? AND target_account_id=? AND kind='card_payment' AND status='planned' AND request_key LIKE 'payplan-%' ORDER BY date,id",[$fid,$id]);}
function credit_plan_revision(int $fid,int $id): string {return hash('sha256',json_encode(credit_plan_rows($fid,$id)));}
function credit_plan_preview(array $d,array $u): array {
 $fid=(int)$u['family_id'];$id=(int)($d['id']??0);$a=own('accounts',$id,$fid);if($a['type']!=='credit')fail('invalid_account');
 $debt=0;foreach(account_balances($fid) as $b)if((int)$b['id']===$id)$debt=max(0,-(int)$b['balance_cents']);
 $first=day($d['first_date']??'');if($first<date('Y-m-d'))fail('plan_date');
 $apr=$d['apr']??null;if(!is_numeric($apr))fail('plan_values');
 $p=payoff_schedule($debt,(float)$apr,$d['frequency']??'',$d['mode']??'',cents($d['payment_cents']??0,true),(int)($d['periods']??0),$first);
 $p['revision']=credit_plan_revision($fid,$id);$p['minimum_cents']=(int)$a['minimum_cents'];return $p;
}
function credit_plan_save(array $d,array $u): array {
 return transaction(function()use($d,$u){
  $fid=(int)$u['family_id'];$id=(int)($d['id']??0);own('accounts',$id,$fid);query('UPDATE accounts SET name=name WHERE id=? AND family_id=?',[$id,$fid]);
  $key=$d['request_key']??'';if(!is_string($key)||!preg_match('/^[a-f0-9-]{36}$/D',$key))fail('invalid_field');
  if(one('SELECT id FROM entries WHERE family_id=? AND request_key=?',[$fid,'payplan-'.$key.'-0']))return ['ok'=>true];
  $p=credit_plan_preview($d,$u);if($p['debt_cents']!==(int)($d['expected_debt']??-1)||$p['revision']!==($d['revision']??''))fail('conflict',409);
  // Keep unrelated scheduled payments; require review to avoid overlapping forecasts.
  if(one("SELECT id FROM entries WHERE family_id=? AND target_account_id=? AND kind='card_payment' AND status='planned' AND (request_key IS NULL OR request_key NOT LIKE 'payplan-%') LIMIT 1",[$fid,$id]))fail('plan_existing');
  $items=[];foreach($p['rows'] as $i=>$row)$items[]=validate_entry(['kind'=>'card_payment','account_id'=>$d['account_id']??0,'target_account_id'=>$id,'person_id'=>$u['id'],'amount_cents'=>$row['payment_cents'],'date'=>$row['date'],'status'=>'planned','description'=>'Plano do cartão · '.($i+1).'/'.$p['count'].' · APR '.$d['apr'].'%'], $u);
  query("UPDATE entries SET status='void',version=version+1,updated_by=?,updated_at=? WHERE family_id=? AND target_account_id=? AND status='planned' AND request_key LIKE 'payplan-%'",[$u['id'],now(),$fid,$id]);
  foreach($items as $i=>$v)insert('entries',$v+['request_key'=>'payplan-'.$key.'-'.$i,'created_by'=>$u['id'],'updated_by'=>$u['id'],'created_at'=>now(),'updated_at'=>now()]);
  audit('credit.plan_saved',$fid,(int)$u['id'],$id);return ['ok'=>true,'count'=>$p['count']];
 });
}
