<?php
declare(strict_types=1);
function admin_overview(array $d): array {
 admin();
 $section=in_array($d['section']??'', ['families','users','applications','invites','audit'],true)?$d['section']:'families';
 $page=max(1,min(100000,(int)($d['page']??1)));$offset=($page-1)*25;
 $search=mb_substr(trim((string)($d['q']??'')),0,100);$like='%'.$search.'%';
 $filter=(string)($d['status']??'');
 $spec=[
 'families'=>['families f','f.*, (SELECT COUNT(*) FROM users u WHERE u.family_id=f.id AND u.status=\'active\') AS members','f.name','f.status'],
 'users'=>['users f','f.id,f.name,f.username,f.email,f.role,f.status,f.family_id,(SELECT name FROM families WHERE id=f.family_id) AS family_name',"f.name LIKE ? OR f.username LIKE ? OR f.email LIKE ?",'f.status'],
 'applications'=>['applications f LEFT JOIN invites i ON i.id=f.invite_id','f.id,f.name,f.email,f.username,f.status,f.created_at,i.label',"f.name LIKE ? OR f.email LIKE ? OR i.label LIKE ?",'f.status'],
 'invites'=>['invites f','f.id,f.label,f.expires_at,f.max_uses,f.uses,f.active','f.label',''],
 'audit'=>['audit f JOIN users actor ON actor.id=f.actor_id', 'f.id,f.action,f.entity_id,f.family_id,f.created_at,actor.name AS actor_name',"f.action LIKE ? OR actor.name LIKE ?",'']
 ];
 $result=['families'=>[],'users'=>[],'applications'=>[],'invites'=>[],'audit'=>[]];
 [$from,$cols,$searchSql,$statusCol]=$spec[$section];$where=['1=1'];$args=[];
 if($section==='users')$where[]="f.role<>'admin'";
 if($section==='invites')$where[]='f.family_id IS NULL';
 if($section==='audit')$where[]="actor.role='admin'";
 if($search!==''){if(!str_contains($searchSql,'?'))$searchSql.=' LIKE ?';$where[]='('.$searchSql.')';$args=array_fill(0,substr_count($searchSql,'?'),$like);}
 if($filter!==''&&$statusCol!==''){$where[]="$statusCol=?";$args[]=$filter;}
 if($section==='invites'&&in_array($filter,['active','expired','revoked'],true)){
  $where[]=match($filter){'active'=>"f.active=1 AND f.expires_at>? AND f.uses<f.max_uses",'expired'=>"f.active=1 AND (f.expires_at<=? OR f.uses>=f.max_uses)",'revoked'=>'f.active=0'};
  if($filter!=='revoked')$args[]=now();
 }
 $clause=implode(' AND ',$where);$total=(int)one("SELECT COUNT(*) AS n FROM $from WHERE $clause",$args)['n'];
 $result[$section]=rows("SELECT $cols FROM $from WHERE $clause ORDER BY f.id DESC LIMIT 25 OFFSET $offset",$args);
 $result['pagination']=['page'=>$page,'total'=>$total,'pages'=>max(1,(int)ceil($total/25))];
 $result['stats']=['families'=>(int)one('SELECT COUNT(*) AS n FROM families')['n'],'users'=>(int)one("SELECT COUNT(*) AS n FROM users WHERE role<>'admin' AND status='active'")['n'],'pending'=>(int)one("SELECT COUNT(*) AS n FROM applications WHERE status='pending'")['n'],'suspended'=>(int)one("SELECT COUNT(*) AS n FROM families WHERE status='suspended'")['n']];
 $result['registration']=(one("SELECT value FROM settings WHERE id='registration'")['value']??'1')==='1';return $result;
}
