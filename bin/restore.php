<?php
require __DIR__.'/../app/bootstrap.php';require ROOT.'/app/backup.php';
if(PHP_SAPI!=='cli'||empty($argv[1]))exit("Usage: BACKUP_KEY=... APP_DSN=... php bin/restore.php backup.vida\n");
restore_backup($argv[1]);echo "Restored to empty database. Existing sessions revoked.\n";
