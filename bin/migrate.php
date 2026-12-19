<?php
require_once __DIR__.'/../app/bootstrap.php';
if(PHP_SAPI!=='cli')exit(1);
$sql=file_get_contents(ROOT.'/database/schema.sql');$mysql=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql';
foreach(explode(';',$sql) as $statement){$statement=trim($statement);if(!$statement)continue;if($mysql){$statement=str_replace('INTEGER PRIMARY KEY AUTOINCREMENT','INTEGER PRIMARY KEY AUTO_INCREMENT',$statement);if(str_starts_with($statement,'CREATE INDEX IF NOT EXISTS')){$statement=str_replace('CREATE INDEX IF NOT EXISTS','CREATE INDEX',$statement);try{db()->exec($statement);}catch(PDOException $e){if(($e->errorInfo[1]??0)!==1061)throw $e;}continue;}if(str_starts_with($statement,'CREATE TABLE'))$statement.=' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';}db()->exec($statement);}
$columns=$mysql?rows('SHOW COLUMNS FROM accounts'):rows('PRAGMA table_info(accounts)');$names=array_map(fn($c)=>$mysql?$c['Field']:$c['name'],$columns);if(!in_array('balance_date',$names,true))db()->exec('ALTER TABLE accounts ADD COLUMN balance_date VARCHAR(10) NULL');
echo "Schema ready\n";
