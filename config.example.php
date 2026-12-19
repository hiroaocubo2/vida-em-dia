<?php
// Copy to config.local.php only for your own deployment. Never commit secrets.
return [
 'env'=>'local',
 'base_url'=>'http://127.0.0.1:8787',
 'dsn'=>'sqlite:'.__DIR__.'/storage/app.sqlite',
 'db_user'=>null, 'db_password'=>null,
 'mail_from'=>'demo@example.test',
 'mail_transport'=>'outbox',
 'timezone'=>'America/New_York',
 'registration_enabled'=>true,
];
