<?php
declare(strict_types=1);
const ROOT = __DIR__ . '/..';
$config = ['env'=>'local','base_url'=>'http://127.0.0.1:8787','dsn'=>'sqlite:'.ROOT.'/storage/app.sqlite','db_user'=>null,'db_password'=>null,'mail_from'=>'acesso@example.test','mail_transport'=>'outbox','timezone'=>'America/New_York','registration_enabled'=>true];
if (!file_exists(ROOT.'/config.local.php') && !in_array(PHP_SAPI,['cli','cli-server'])) { http_response_code(503); exit('Configuração de produção necessária.'); }
if (file_exists(ROOT.'/config.local.php')) $config=array_replace($config,require ROOT.'/config.local.php');
if (getenv('APP_DSN')) $config['dsn']=getenv('APP_DSN');
date_default_timezone_set($config['timezone']);if(is_dir(ROOT.'/storage'))chmod(ROOT.'/storage',0700);
function cfg(string $key): mixed {global $config;return $config[$key]??null;}
function db(): PDO {static $db; if (!$db) {$db=new PDO(cfg('dsn'),cfg('db_user'),cfg('db_password'),[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);if($db->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite'){$db->exec('PRAGMA foreign_keys=ON');$db->exec('PRAGMA busy_timeout=5000');$path=substr(cfg('dsn'),7);if(is_file($path))chmod($path,0600);}}return $db;}
function query(string $sql,array $args=[]): PDOStatement {$s=db()->prepare($sql);$s->execute($args);return $s;}
function one(string $sql,array $args=[]): ?array {return query($sql,$args)->fetch()?:null;}
function rows(string $sql,array $args=[]): array {return query($sql,$args)->fetchAll();}
function insert(string $table,array $data): int {$keys=array_keys($data);query('INSERT INTO '.$table.' ('.implode(',',$keys).') VALUES ('.implode(',',array_fill(0,count($keys),'?')).')',array_values($data));return (int)db()->lastInsertId();}
function transaction(callable $fn): mixed {db()->beginTransaction();try{$r=$fn();db()->commit();return $r;}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}}
class AppError extends RuntimeException {public function __construct(public string $key, public int $status=422){parent::__construct($key);}}
function fail(string $key,int $status=422): never {throw new AppError($key,$status);}
function now(): string {return gmdate('Y-m-d H:i:s');}
function uuid(): string {return bin2hex(random_bytes(16));}
function text_value(mixed $v,int $max=120): string {$s=trim((string)$v);if($s===''||mb_strlen($s)>$max)fail('invalid_field');return $s;}
function day(mixed $value): string {$s=(string)$value;$d=DateTimeImmutable::createFromFormat('!Y-m-d',$s);if(!$d||$d->format('Y-m-d')!==$s||$s<'2000-01-01'||$s>'2100-12-31')fail('invalid_date');return $s;}
function cents(mixed $value,bool $signed=false): int {if(!is_int($value)&&!(is_string($value)&&preg_match('/^-?\d+$/',$value)))fail('invalid_amount');$n=(int)$value;if(abs($n)>10000000000||(!$signed&&$n<=0))fail('invalid_amount');return $n;}
function choice(mixed $v,array $allowed): string {if(!in_array($v,$allowed,true))fail('invalid_field');return $v;}
function audit(string $action,?int $fid=null,?int $uid=null,?int $entity=null): void {insert('audit',['family_id'=>$fid,'actor_id'=>$uid,'action'=>$action,'entity_id'=>$entity,'created_at'=>now()]);}
function boot_session(): void {if(session_status()!==PHP_SESSION_ACTIVE){session_name('vida_session');session_save_path(ROOT.'/storage/sessions');if(!is_dir(ROOT.'/storage/sessions'))mkdir(ROOT.'/storage/sessions',0700,true);ini_set('session.use_strict_mode','1');ini_set('session.gc_maxlifetime','28800');session_set_cookie_params(['httponly'=>true,'secure'=>cfg('env')==='production','samesite'=>'Lax','path'=>'/']);session_start();}if(!isset($_SESSION['csrf']))$_SESSION['csrf']=bin2hex(random_bytes(32));}
function csrf(): void {if(!hash_equals($_SESSION['csrf']??'',$_SERVER['HTTP_X_CSRF_TOKEN']??''))fail('csrf',403);}
function public_user(array $u): array {return array_intersect_key($u,array_flip(['id','family_id','name','username','email','role','color','icon','locale','must_change','status']));}
function user(bool $changeAllowed=false): array {$id=$_SESSION['user_id']??0;$u=one('SELECT * FROM users WHERE id=?',[$id]);if(!$u||$u['status']!=='active'||(int)$u['session_version']!==($_SESSION['version']??-1))fail('unauthorized',401);if(time()-($_SESSION['last_seen']??0)>3600*8)fail('unauthorized',401);$_SESSION['last_seen']=time();if($u['family_id']){$f=one('SELECT status FROM families WHERE id=?',[$u['family_id']]);if(!$f||$f['status']!=='active')fail('suspended',403);}if(!$changeAllowed&&$u['must_change'])fail('change_password',403);return $u;}
function family_user(bool $write=false): array {$u=user();if(!$u['family_id'])fail('family_required',403);if($write&&$u['role']==='viewer')fail('forbidden',403);return $u;}
function owner(): array {$u=family_user(true);if($u['role']!=='owner')fail('forbidden',403);return $u;}
function admin(): array {$u=user();if($u['role']!=='admin')fail('forbidden',403);return $u;}
function own(string $table,int $id,int $fid): array {$r=one("SELECT * FROM $table WHERE id=? AND family_id=?",[$id,$fid]);if(!$r)fail('not_found',404);return $r;}
function password_check(string $p): void {if(mb_strlen($p,'UTF-8')<6||strlen($p)>72)fail('password_length');}
function rate(string $scope,int $max=10,int $window=900): void {$hash=hash('sha256',$scope.'|'.($_SERVER['REMOTE_ADDR']??'cli'));transaction(function()use($hash,$max,$window){$r=one('SELECT * FROM rate_limits WHERE id=?',[$hash]);$start=time()-$window;if(!$r){query('INSERT INTO rate_limits(id,hits,started) VALUES(?,1,?)',[$hash,time()]);}elseif((int)$r['started']<$start){query('UPDATE rate_limits SET hits=1,started=? WHERE id=?',[time(),$hash]);}elseif((int)$r['hits']>=$max){fail('rate_limit',429);}else{query('UPDATE rate_limits SET hits=hits+1 WHERE id=?',[$hash]);}});}
function send_mail(string $to,string $subject,string $body): void {if(cfg('mail_transport')==='outbox'&&cfg('env')==='local'){file_put_contents(ROOT.'/storage/outbox.log',json_encode(['to'=>$to,'subject'=>$subject,'body'=>$body],JSON_UNESCAPED_UNICODE)."\n",FILE_APPEND|LOCK_EX);chmod(ROOT.'/storage/outbox.log',0600);return;}if(cfg('mail_transport')!=='mail'||!filter_var(cfg('mail_from'),FILTER_VALIDATE_EMAIL)||!mail($to,$subject,$body,'From: '.cfg('mail_from')))fail('mail_unavailable',503);}
require_once __DIR__.'/finance.php';
require_once __DIR__.'/auth.php';

require_once __DIR__.'/credit.php';
