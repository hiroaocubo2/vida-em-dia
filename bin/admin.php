<?php
require __DIR__.'/../app/bootstrap.php';
if(PHP_SAPI!=='cli')exit(1);
$name=getenv('ADMIN_USERNAME')?:'';$email=getenv('ADMIN_EMAIL')?:'';$pass=getenv('ADMIN_PASSWORD')?:'';
try {username($name);email_value($email);password_check($pass);unique_user($name,$email);$alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';$secret='';for($i=0;$i<32;$i++)$secret.=$alphabet[random_int(0,31)];insert('users',['name'=>'Administrador','username'=>$name,'email'=>$email,'password_hash'=>password_hash($pass,PASSWORD_DEFAULT),'role'=>'admin','totp_secret'=>$secret,'created_at'=>now()]);$path=ROOT.'/storage/admin-enrollment.txt';file_put_contents($path,"Add to your authenticator and then securely remove this file:\n".'otpauth://totp/'.rawurlencode('Vida em Dia:'.$name).'?secret='.$secret.'&issuer=Vida%20em%20Dia'."\n");chmod($path,0600);echo "Admin created. Private authenticator enrollment: storage/admin-enrollment.txt\n";}catch(Throwable $e){fwrite(STDERR,$e->getMessage()."\n");exit(1);}
