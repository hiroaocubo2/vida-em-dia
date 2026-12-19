<?php
declare(strict_types=1);
function defaults(int $fid): void {
 foreach(['salary','deliveries','cleaning','construction','other_income'] as $key)insert('categories',['family_id'=>$fid,'name'=>$key,'locale_key'=>'categories.'.$key,'kind'=>'income']);
 foreach(['housing','groceries','food','gas','transport','utilities','health','shopping','work','giving','fees','brazil','other_expense'] as $key)insert('categories',['family_id'=>$fid,'name'=>$key,'locale_key'=>'categories.'.$key,'kind'=>'expense']);
 insert('accounts',['family_id'=>$fid,'name'=>'Conta principal','type'=>'checking','opening_cents'=>0]);
}
function validate_entry(array $d,array $u): array {
 $fid=(int)$u['family_id'];$kind=choice($d['kind']??null,['income','expense','transfer','card_payment']);$account=own('accounts',(int)($d['account_id']??0),$fid);$target=null;$cat=null;
 if(in_array($kind,['transfer','card_payment'])){$target=(int)($d['target_account_id']??0);$t=own('accounts',$target,$fid);if($target===(int)$account['id'])fail('same_account');if($kind==='card_payment'&&($t['type']!=='credit'||$account['type']==='credit'))fail('invalid_account');}
 else{$cat=(int)($d['category_id']??0);$c=own('categories',$cat,$fid);if($c['kind']!==$kind)fail('invalid_category');}
 $person=empty($d['person_id'])?null:(int)$d['person_id'];if($person){$p=own('users',$person,$fid);if($p['status']!=='active')fail('invalid_person');}
 $date=day($d['date']??'');$status=choice($d['status']??null,['confirmed','planned']);if($date>date('Y-m-d')&&$status==='confirmed')fail('future_confirmed');
 return ['family_id'=>$fid,'kind'=>$kind,'amount_cents'=>cents($d['amount_cents']??null),'description'=>text_value($d['description']??'',160),'category_id'=>$cat,'account_id'=>(int)$account['id'],'target_account_id'=>$target,'person_id'=>$person,'status'=>$status,'date'=>$date];
}
function add_entry(array $d,array $u): int {return transaction(function()use($d,$u){$key=text_value($d['request_key']??'',64);$prior=one('SELECT id FROM entries WHERE family_id=? AND request_key=?',[$u['family_id'],$key]);if($prior)return (int)$prior['id'];$v=validate_entry($d,$u);$id=insert('entries',$v+['created_by'=>$u['id'],'updated_by'=>$u['id'],'created_at'=>now(),'updated_at'=>now(),'request_key'=>$key]);audit('entry.created',(int)$u['family_id'],(int)$u['id'],$id);return $id;});}
function recurrence_dates(string $start,string $frequency,string $until,?string $from=null): array {
 $s=new DateTimeImmutable(day($start));$end=new DateTimeImmutable(day($until));$out=[];$fromDate=new DateTimeImmutable($from??$start);$diffDays=max(0,(int)$s->diff($fromDate)->format('%r%a'));$diffMonths=max(0,((int)$fromDate->format('Y')-(int)$s->format('Y'))*12+(int)$fromDate->format('m')-(int)$s->format('m'));$skip=match($frequency){'daily'=>$diffDays,'weekly'=>intdiv($diffDays,7),'biweekly'=>intdiv($diffDays,14),'semimonthly'=>$diffMonths*2,'yearly'=>intdiv($diffMonths,12),default=>$diffMonths};
 for($i=$skip;$i<$skip+400;$i++){
  if($frequency==='daily')$d=$s->modify("+$i days");
  elseif($frequency==='weekly')$d=$s->modify('+'.($i*7).' days');
  elseif($frequency==='biweekly')$d=$s->modify('+'.($i*14).' days');
  elseif($frequency==='semimonthly'){$base=$s->modify('first day of this month')->modify('+'.intdiv($i,2).' months');$n=$i%2===0?1:15;$d=$base->setDate((int)$base->format('Y'),(int)$base->format('m'),$n);if($d<$s)continue;}
  else{$months=$frequency==='yearly'?$i*12:$i;$base=$s->modify('first day of this month')->modify("+$months months");$d=$base->setDate((int)$base->format('Y'),(int)$base->format('m'),min((int)$s->format('d'),(int)$base->format('t')));}
  if($d>$end)break;if($d<$fromDate)continue;$out[]=$d->format('Y-m-d');
 }return $out;
}
function materialize(array $s,string $until): int {
 $end=$s['end_date']&&$s['end_date']<$until?$s['end_date']:$until;$p=json_decode($s['payload'],true,512,JSON_THROW_ON_ERROR);$count=0;
 foreach(recurrence_dates($s['start_date'],$s['frequency'],$end,max($s['start_date'],date('Y-m-d',strtotime('-1 day')))) as $date){if(one('SELECT id FROM entries WHERE series_id=? AND date=?',[$s['id'],$date]))continue;
 insert('entries',$p+['date'=>$date,'status'=>'planned','series_id'=>$s['id'],'created_by'=>$s['created_by'],'updated_by'=>$s['created_by'],'created_at'=>now(),'updated_at'=>now(),'request_key'=>'series-'.$s['id'].'-'.$date]);$count++;}return $count;
}
function account_balances(int $fid): array {
 $ac=rows('SELECT * FROM accounts WHERE family_id=? ORDER BY id',[$fid]);$sums=rows("SELECT account_id, SUM(CASE WHEN kind='income' THEN amount_cents ELSE -amount_cents END) AS amount FROM entries WHERE family_id=? AND status='confirmed' GROUP BY account_id",[$fid]);$incoming=rows("SELECT target_account_id AS account_id,SUM(amount_cents) AS amount FROM entries WHERE family_id=? AND status='confirmed' AND target_account_id IS NOT NULL GROUP BY target_account_id",[$fid]);$map=[];foreach(array_merge($sums,$incoming) as $s)$map[$s['account_id']]=($map[$s['account_id']]??0)+(int)$s['amount'];foreach($ac as &$a)$a['balance_cents']=(int)$a['opening_cents']+($map[$a['id']]??0);return $ac;
}
function summary(int $fid,string $month,?int $person=null): array {
 if(!preg_match('/^20\d\d-(0[1-9]|1[0-2])$/',$month))fail('invalid_date');$start=$month.'-01';$end=(new DateTimeImmutable($start))->modify('last day of this month')->format('Y-m-d');$where='family_id=? AND date BETWEEN ? AND ?';$args=[$fid,$start,$end];if($person){own('users',$person,$fid);$where.=' AND person_id=?';$args[]=$person;}
 $s=rows("SELECT kind,status,SUM(amount_cents) AS total FROM entries WHERE $where AND status<>'void' GROUP BY kind,status",$args);$totals=['income'=>0,'expense'=>0,'pending_income'=>0,'pending_expense'=>0];foreach($s as $r){$k=($r['status']==='planned'?'pending_':'').$r['kind'];if(isset($totals[$k]))$totals[$k]=(int)$r['total'];}
 $cats=rows("SELECT category_id,SUM(amount_cents) AS amount FROM entries WHERE $where AND kind='expense' AND status='confirmed' GROUP BY category_id ORDER BY amount DESC",$args);
 $accounts=account_balances($fid);$cash=0;$debt=0;foreach($accounts as $a){if($a['type']==='credit')$debt+=max(0,-$a['balance_cents']);else $cash+=$a['balance_cents'];}
 return $totals+['cash'=>$cash,'debt'=>$debt,'categories'=>$cats,'accounts'=>$accounts,'pending_cash_out'=>(int)(one("SELECT COALESCE(SUM(e.amount_cents),0) AS total FROM entries e JOIN accounts a ON a.id=e.account_id AND a.family_id=e.family_id WHERE e.family_id=? AND e.date BETWEEN ? AND ? AND e.status='planned' AND e.kind IN ('expense','card_payment') AND a.type<>'credit'",[$fid,$start,$end])['total'])+array_sum(array_column(credit_bills($fid,$month),'amount_cents')),'reserved'=>(int)(one('SELECT COALESCE(SUM(amount_cents),0) AS total FROM contributions WHERE family_id=?',[$fid])['total'])];
}
