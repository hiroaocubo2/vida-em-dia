<?php
declare(strict_types=1);
function import_rows(array $d,array $u): array {
 $fid=(int)$u['family_id'];$account=own('accounts',(int)($d['account_id']??0),$fid);if(!in_array($account['type'],['checking','savings','cash'],true))fail('invalid_account');
 $list=$d['rows']??null;if(!is_array($list)||!count($list)||count($list)>400)fail('invalid_field');$out=[];
 foreach($list as $r){$v=validate_entry($r+['account_id'=>$account['id'],'status'=>'confirmed'],$u);if($v['account_id']!==(int)$account['id']||$v['status']!=='confirmed')fail('invalid_field');
 $key=text_value($r['request_key']??'',64);if(!preg_match('/^pdf-[a-f0-9]{60}$/',$key))fail('invalid_field');
 $prior=one('SELECT id,status FROM entries WHERE family_id=? AND request_key=?',[$fid,$key]);
 $match=one("SELECT id FROM entries WHERE family_id=? AND account_id=? AND date=? AND amount_cents=? AND description=? AND status<>'void' LIMIT 1",[$fid,$account['id'],$v['date'],$v['amount_cents'],$v['description']]);
 $out[]=['entry'=>$v,'request_key'=>$key,'already_imported'=>(bool)$prior,'possible_duplicate'=>(bool)$match,'before_balance'=>!empty($account['balance_date'])&&$v['date']<=$account['balance_date'],'include'=>!empty($r['include']),'keep_duplicate'=>!empty($r['keep_duplicate'])];
 }return $out;
}
function import_commit(array $d,array $u): array {
 return transaction(function()use($d,$u){$fid=(int)$u['family_id'];$id=(int)($d['account_id']??0);own('accounts',$id,$fid);query('UPDATE accounts SET name=name WHERE id=? AND family_id=?',[$id,$fid]);$items=import_rows($d,$u);$saved=0;$skipped=0;
 foreach($items as $r){if(!$r['include']||$r['already_imported']||$r['before_balance']||($r['possible_duplicate']&&!$r['keep_duplicate'])){$skipped++;continue;}
 // A preceding row in this same batch may have used the same stable key.
 if(one('SELECT id FROM entries WHERE family_id=? AND request_key=?',[$fid,$r['request_key']])){$skipped++;continue;}
 $id=insert('entries',$r['entry']+['created_by'=>$u['id'],'updated_by'=>$u['id'],'created_at'=>now(),'updated_at'=>now(),'request_key'=>$r['request_key']]);audit('entry.imported',$fid,(int)$u['id'],$id);$saved++;}
 return ['saved'=>$saved,'skipped'=>$skipped];});
}
