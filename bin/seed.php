<?php
require __DIR__.'/../app/bootstrap.php';
if(PHP_SAPI!=='cli'||cfg('env')!=='local'){exit("Local demo only\n");}
if(one("SELECT id FROM users WHERE username='ana.demo'"))exit("Demo already exists\n");
transaction(function(){
 $fid=insert('families',['name'=>'Família Oliveira','member_limit'=>4,'created_at'=>now()]);
 $ana=insert('users',['family_id'=>$fid,'name'=>'Ana Oliveira','username'=>'ana.demo','email'=>'ana@example.test','password_hash'=>password_hash('Demonstracao123!',PASSWORD_DEFAULT),'role'=>'owner','color'=>'purple','icon'=>'flower','created_at'=>now()]);
 $carlos=insert('users',['family_id'=>$fid,'name'=>'Carlos Oliveira','username'=>'carlos.demo','email'=>'carlos@example.test','password_hash'=>password_hash('Demonstracao123!',PASSWORD_DEFAULT),'role'=>'member','color'=>'blue','icon'=>'star','created_at'=>now()]);
 insert('users',['name'=>'Administração local','username'=>'admin.local','email'=>'admin@example.test','password_hash'=>password_hash(bin2hex(random_bytes(24)),PASSWORD_DEFAULT),'role'=>'admin','totp_secret'=>'JBSWY3DPEHPK3PXP','created_at'=>now()]);
 defaults($fid);$ac=one('SELECT * FROM accounts WHERE family_id=?',[$fid]);query('UPDATE accounts SET opening_cents=?,name=? WHERE id=?',[200000,'Conta do casal',$ac['id']]);$save=insert('accounts',['family_id'=>$fid,'name'=>'Poupança do casal','type'=>'savings','opening_cents'=>35000]);$card=insert('accounts',['family_id'=>$fid,'name'=>'Cartão da família','type'=>'credit','opening_cents'=>-240000,'due_day'=>10,'minimum_cents'=>6000]);
 $cats=rows('SELECT * FROM categories WHERE family_id=?',[$fid]);$map=array_column($cats,'id','name');$u=one('SELECT * FROM users WHERE id=?',[$ana]);
 $base=date('Y-m-01');$date=fn($n)=>date('Y-m-').str_pad((string)min((int)date('d'),$n),2,'0',STR_PAD_LEFT);
 foreach([
 ['income',90000,'Pagamento da semana','salary',$ac['id'],$carlos,$date(1)],
 ['income',35000,'Entregas e Uber','deliveries',$ac['id'],$ana,$date(2)],
 ['expense',40000,'Aluguel — primeira parte','housing',$ac['id'],null,$date(1)],
 ['expense',8500,'Mercado da semana','groceries',$ac['id'],$ana,$date(3)],
 ['expense',5500,'Combustível para trabalhar','gas',$ac['id'],$carlos,$date(3)],
 ['expense',9000,'Seguro do carro','transport',$ac['id'],null,$date(2)],
 ['expense',8000,'Dízimos e ofertas','giving',$ac['id'],null,$date(4)],
 ['expense',9000,'Alimentação da semana','food',$ac['id'],null,$date(4)],
 ['expense',4500,'Compra de mercado no cartão','groceries',$card,$ana,$date(4)],
 ] as [$kind,$amount,$desc,$cat,$account,$person,$day])insert('entries',['family_id'=>$fid,'kind'=>$kind,'amount_cents'=>$amount,'description'=>$desc,'category_id'=>$map[$cat],'account_id'=>$account,'person_id'=>$person,'date'=>$day,'status'=>'confirmed','created_by'=>$ana,'updated_by'=>$ana,'created_at'=>now(),'updated_at'=>now(),'request_key'=>uuid()]);
 foreach([['expense',18000,'Seguro do carro','transport',9],['expense',12500,'Internet e telefone','utilities',15],['income',70000,'Próximo pagamento','salary',11],['income',20000,'Serviço de limpeza','cleaning',12]] as [$kind,$amount,$desc,$cat,$n])insert('entries',['family_id'=>$fid,'kind'=>$kind,'amount_cents'=>$amount,'description'=>$desc,'category_id'=>$map[$cat],'account_id'=>$ac['id'],'person_id'=>$kind==='income'?$carlos:null,'date'=>date('Y-m-').str_pad((string)$n,2,'0',STR_PAD_LEFT),'status'=>'planned','created_by'=>$ana,'updated_by'=>$ana,'created_at'=>now(),'updated_at'=>now(),'request_key'=>uuid()]);
 insert('entries',['family_id'=>$fid,'kind'=>'card_payment','amount_cents'=>24000,'description'=>'Pagamento do cartão','account_id'=>$ac['id'],'target_account_id'=>$card,'date'=>date('Y-m-10'),'status'=>'planned','created_by'=>$ana,'updated_by'=>$ana,'created_at'=>now(),'updated_at'=>now(),'request_key'=>uuid()]);
 $g=insert('goals',['family_id'=>$fid,'name'=>'Nossa reserva de emergência','target_cents'=>100000]);foreach([[$ana,15000],[$carlos,20000]]as[$p,$amount])insert('contributions',['family_id'=>$fid,'goal_id'=>$g,'account_id'=>$save,'person_id'=>$p,'amount_cents'=>$amount,'date'=>$date(2),'created_by'=>$ana,'created_at'=>now(),'request_key'=>uuid()]);
 insert('goals',['family_id'=>$fid,'name'=>'Manutenção do carro','target_cents'=>60000,'target_date'=>date('Y-m-d',strtotime('+90 days'))]);insert('budgets',['family_id'=>$fid,'category_id'=>$map['groceries'],'month'=>date('Y-m'),'amount_cents'=>45000]);
 $inv=insert('invites',['token_hash'=>hash('sha256','demo-palestra'),'label'=>'Palestra · Comunidade brasileira','expires_at'=>gmdate('Y-m-d H:i:s',time()+30*86400),'max_uses'=>20,'uses'=>1,'created_at'=>now()]);insert('applications',['invite_id'=>$inv,'name'=>'Mariana Santos','email'=>'mariana@example.test','username'=>'mariana.demo','password_hash'=>password_hash('Demonstracao123!',PASSWORD_DEFAULT),'status'=>'pending','created_at'=>now()]);audit('entry.created',$fid,$ana,1);
});
echo "Fictional demo ready. Local buttons provide access.\n";
