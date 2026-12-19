<?php
require __DIR__.'/../app/bootstrap.php';require ROOT.'/app/backup.php';
if(PHP_SAPI!=='cli'||empty($argv[1]))exit("Usage: BACKUP_KEY=... php bin/backup.php /private/path/backup.vida\n");
make_backup($argv[1]);echo "Encrypted backup created\n";
