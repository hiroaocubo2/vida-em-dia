"""Local-only integration tests against a disposable database and real PHP HTTP server."""
import os, pathlib, subprocess, tempfile, time, urllib.request, urllib.error, http.cookiejar, json, unittest, re
ROOT=pathlib.Path(__file__).resolve().parents[1];PHP=os.environ.get('PHP_BIN','php');TMP=tempfile.TemporaryDirectory(prefix='vida-tests-',dir=ROOT/'storage');env=dict(os.environ,APP_DSN='sqlite:'+TMP.name+'/test.sqlite')
for script in ['migrate.php','seed.php']:subprocess.run([PHP,str(ROOT/'bin'/script)],env=env,check=True,stdout=subprocess.DEVNULL)
log=open(TMP.name+'/server.log','w');server=subprocess.Popen([PHP,'-S','127.0.0.1:8788','-t',str(ROOT/'public')],env=env,stdout=log,stderr=log)
class Client:
 def __init__(self):
  self.opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()));self.csrf='';self.csrf=self.call('session')[1]['csrf']
 def call(self,action,data=None,params='',csrf=True):
  headers={'Content-Type':'application/json','X-CSRF-Token':self.csrf if csrf else 'bad'}
  req=urllib.request.Request('http://127.0.0.1:8788/api.php?action='+action+params,data=json.dumps(data).encode() if data is not None else None,headers=headers)
  try:
   with self.opener.open(req) as r:status=r.status;body=json.load(r)
  except urllib.error.HTTPError as r:status=r.code;body=json.load(r)
  if 'csrf'in body:self.csrf=body['csrf']
  return status,body
 def login(self,name='ana.demo',password='Demonstracao123!'):return self.call('login',{'login':name,'password':password})
def cli(code,extra=None):return subprocess.check_output([PHP,'-r',"require "+repr(str(ROOT/'app/bootstrap.php'))+";"+code],env=env if not extra else dict(env,**extra),text=True).strip()
for _ in range(50):
 try:urllib.request.urlopen('http://127.0.0.1:8788/api.php');break
 except Exception:time.sleep(.05)
class Tests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.owner=Client();assert cls.owner.login()[0]==200
  cls.admin=Client();assert cls.admin.call('demo',{'admin':True})[0]==200
  cls.data=cls.owner.call('bootstrap')[1];cls.account=cls.data['accounts'][0]['id'];cls.card=next(a['id']for a in cls.data['accounts']if a['type']=='credit');cls.incat=next(c['id']for c in cls.data['categories']if c['kind']=='income');cls.excat=next(c['id']for c in cls.data['categories']if c['kind']=='expense')
 def entry(self,**kwargs):
  d={'kind':'expense','amount_cents':1000,'description':'Teste funcional','category_id':self.excat,'account_id':self.account,'person_id':self.data['members'][1]['id'],'date':time.strftime('%Y-%m-%d'),'status':'confirmed','request_key':os.urandom(16).hex()};d.update(kwargs);return d
 def test_00_payment_plan(self):
  created=self.owner.call('credit.save',{'name':'Synthetic payoff card','debt_cents':120000,'opening_date':time.strftime('%Y-%m-%d'),'limit_cents':500000,'minimum_cents':1000,'closing_day':25,'due_day':10})
  self.assertEqual(created[0],200);card=created[1]['id']
  d={'id':card,'apr':'0','frequency':'monthly','mode':'term','periods':12,'payment_cents':0,'first_date':'2028-01-31','account_id':self.account}
  status,p=self.owner.call('credit.plan.preview',d);self.assertEqual(status,200);self.assertEqual(p['payment_cents'],10000);self.assertEqual(p['rows'][1]['date'],'2028-02-29');self.assertEqual(p['interest_cents'],0)
  w=dict(d,frequency='weekly',mode='amount',payment_cents=10000,apr='26');status,q=self.owner.call('credit.plan.preview',w);self.assertEqual(status,200);self.assertEqual(q['rows'][0]['interest_cents'],600);self.assertEqual(q['rows'][1]['date'],'2028-02-07');self.assertEqual(q['rows'][-1]['balance_cents'],0)
  self.assertEqual(self.owner.call('credit.plan.preview',dict(w,payment_cents=600))[0],422)
  self.assertEqual(Client().call('credit.plan.preview',d)[0],401)
  before=self.owner.call('summary')[1]['debt'];save=dict(d,request_key='12345678-1234-1234-1234-123456789012',expected_debt=p['debt_cents'],revision=p['revision'])
  self.assertEqual(self.owner.call('credit.plan.save',save)[0],200);self.assertEqual(self.owner.call('credit.plan.save',save)[0],200);self.assertEqual(self.owner.call('summary')[1]['debt'],before)
  b=self.owner.call('credit',params='&id='+str(card))[1];self.assertEqual(len(b['payoff_plan']),12)
  self.assertEqual(self.owner.call('credit.plan.save',dict(save,request_key='22345678-1234-1234-1234-123456789012'))[0],409)
  self.assertEqual(self.owner.call('credit.plan.stop',{'id':card,'revision':'stale'})[0],409)
  self.assertEqual(self.owner.call('credit.plan.stop',{'id':card,'revision':b['plan_revision']})[0],200)
  self.assertEqual(len(self.owner.call('credit',params='&id='+str(card))[1]['payoff_plan']),0)
  cli('query("DELETE FROM entries WHERE target_account_id=?",['+str(card)+']);query("DELETE FROM credit_profiles WHERE account_id=?",['+str(card)+']);query("DELETE FROM accounts WHERE id=?",['+str(card)+']);')
 def test_00b_delete_card(self):
  d={'name':'Disposable card','debt_cents':50000,'opening_date':time.strftime('%Y-%m-%d'),'limit_cents':100000,'minimum_cents':0,'closing_day':25,'due_day':10}
  status,r=self.owner.call('credit.save',d);self.assertEqual(status,200);card=r['id']
  payload={'id':card,'opening_cents':-50000,'confirmation':'EXCLUIR'}
  self.assertEqual(Client().call('credit.delete',payload)[0],401)
  self.assertEqual(self.owner.call('credit.delete',dict(payload,confirmation=''))[0],422)
  e=self.owner.call('entry.create',self.entry(kind='card_payment',target_account_id=card,category_id=None))[1]
  self.assertEqual(self.owner.call('credit.delete',payload)[0],422)
  self.owner.call('entry.void',{'id':e['id'],'version':1})
  self.assertEqual(self.owner.call('credit.delete',payload)[0],200)
  self.assertFalse(any(a['id']==card for a in self.owner.call('bootstrap')[1]['accounts']))
 def test_00c_aggregated_view(self):
  self.assertEqual(Client().call('view')[0],401)
  month=time.strftime('%Y-%m');code,r=self.owner.call('view',params='&view=home&month='+month)
  self.assertEqual(code,200);self.assertEqual(r['data'],self.owner.call('bootstrap')[1]);self.assertEqual(r['summary'],self.owner.call('summary',params='&month='+month)[1]);self.assertEqual(r['upcoming'],self.owner.call('upcoming',params='&expenses_only=1&month='+month)[1])
  day=month+'-01';code,r=self.owner.call('view',params='&view=agenda&month='+month+'&day='+day)
  self.assertEqual(code,200);self.assertEqual(r['calendar'],self.owner.call('calendar',params='&month='+month+'&day='+day)[1]);self.assertEqual(self.owner.call('view',params='&view=admin')[0],422)
 def test_01_anonymous_and_csrf(self):
  c=Client();self.assertEqual(c.call('bootstrap')[0],401);self.assertEqual(c.call('demo',{},csrf=False)[0],403)
 def test_02_integer_money_validation(self):
  self.assertEqual(self.owner.call('entry.create',self.entry(amount_cents=1.5))[0],422)
  self.assertEqual(self.owner.call('entry.create',self.entry(amount_cents=-1))[0],422)
 def test_03_idempotent_and_authorship(self):
  d=self.entry();a=self.owner.call('entry.create',d);b=self.owner.call('entry.create',d);self.assertEqual(a,b);self.assertEqual(a[0],200)
  x=json.loads(cli('echo json_encode(one("SELECT * FROM entries WHERE id=?",['+str(a[1]['id'])+']));'));self.assertEqual(x['created_by'],self.data['members'][0]['id']);self.assertEqual(x['person_id'],d['person_id'])
 def test_04_future_does_not_change_cash(self):
  before=self.owner.call('summary')[1]['cash'];self.assertEqual(self.owner.call('entry.create',self.entry(date='2099-01-01'))[0],422);self.assertEqual(self.owner.call('entry.create',self.entry(date='2099-01-01',status='planned'))[0],200);self.assertEqual(self.owner.call('summary')[1]['cash'],before)
 def test_05_credit_payment_not_double_expense(self):
  before=self.owner.call('summary')[1];self.owner.call('entry.create',self.entry(kind='card_payment',account_id=self.account,target_account_id=self.card,category_id=None,amount_cents=500));after=self.owner.call('summary')[1];self.assertEqual(after['expense'],before['expense']);self.assertEqual(after['cash'],before['cash']-500);self.assertEqual(after['debt'],before['debt']-500)
 def test_06_transfer_conserves_cash(self):
  target=next(a['id']for a in self.data['accounts']if a['type']=='savings');before=self.owner.call('summary')[1]['cash'];self.owner.call('entry.create',self.entry(kind='transfer',target_account_id=target,category_id=None));self.assertEqual(self.owner.call('summary')[1]['cash'],before)
 def test_07_cross_family_rejected(self):
  foreign=int(cli('$f=insert("families",["name"=>"Other","created_at"=>now()]);echo insert("accounts",["family_id"=>$f,"name"=>"Private","type"=>"checking","opening_cents"=>0]);'))
  self.assertEqual(self.owner.call('entry.create',self.entry(account_id=foreign))[0],404)
  self.assertEqual(self.owner.call('entry.create',self.entry(kind='transfer',target_account_id=foreign))[0],404)
 def test_08_viewer_cannot_write(self):
  status,r=self.owner.call('member.create',{'name':'Leitor','username':'viewer.test','password':'TestingPassword123','role':'viewer'});self.assertEqual(status,200);c=Client();self.assertEqual(c.login('viewer.test','TestingPassword123')[0],200);self.assertEqual(c.call('bootstrap')[0],403);self.assertEqual(c.call('password',{'current':'TestingPassword123','password':'NewPassword12345'})[0],200);self.assertEqual(c.call('entry.create',self.entry())[0],403);self.assertEqual(c.call('bootstrap')[0],200)
  self.owner.call('member.remove',{'id':r['id']});self.assertEqual(c.call('bootstrap')[0],401)
 def test_09_admin_password_and_no_finances(self):
  c=Client();self.assertEqual(self.owner.call('admin')[0],403);d=self.admin.call('admin')[1];self.assertNotIn('entries',d);self.assertNotIn('accounts',d)
  cli("query('UPDATE users SET password_hash=? WHERE username=?',[password_hash('AdminTesting12345',PASSWORD_DEFAULT),'admin.local']);");self.assertEqual(c.login('admin.local','wrong-password')[0],401)
  self.assertEqual(c.login('admin.local','AdminTesting12345')[0],200);self.assertEqual(c.call('admin')[0],200)
 def test_10_optimistic_concurrency(self):
  d=self.entry();r=self.owner.call('entry.create',d)[1];d.update(id=r['id'],version=1);self.assertEqual(self.owner.call('entry.update',d)[0],200);self.assertEqual(self.owner.call('entry.update',d)[0],409)
 def test_11_recurrence_month_end_and_leap(self):
  dates=json.loads(cli('echo json_encode(recurrence_dates("2024-01-31","monthly","2024-04-30"));'));self.assertEqual(dates,['2024-01-31','2024-02-29','2024-03-31','2024-04-30'])
  dates=json.loads(cli('echo json_encode(recurrence_dates("2024-02-29","yearly","2025-03-01"));'));self.assertEqual(dates,['2024-02-29','2025-02-28'])
 def test_12_recurring_not_double_generated(self):
  d=self.entry(status='planned',frequency='weekly');r=self.owner.call('series.create',d);self.assertEqual(r[0],200);sid=r[1]['id'];count=cli('echo one("SELECT COUNT(*) AS n FROM entries WHERE series_id=?",['+str(sid)+'])["n"];');cli('materialize(one("SELECT * FROM series WHERE id=?",['+str(sid)+']),date("Y-m-d",strtotime("+90 days")));');self.assertEqual(count,cli('echo one("SELECT COUNT(*) AS n FROM entries WHERE series_id=?",['+str(sid)+'])["n"];'));self.assertEqual(self.owner.call('series.stop',{'id':sid})[0],200)
 def test_13_goals_do_not_create_money(self):
  g=self.data['goals'][0]['id'];before=self.owner.call('summary')[1];d={'goal_id':g,'account_id':self.account,'amount_cents':1000,'request_key':os.urandom(16).hex()};self.assertEqual(self.owner.call('goal.contribute',d)[0],200);after=self.owner.call('summary')[1];self.assertEqual(before['cash'],after['cash']);self.assertEqual(after['reserved'],before['reserved']+1000)
  d.update(amount_cents=99999999,request_key=os.urandom(16).hex());self.assertEqual(self.owner.call('goal.contribute',d)[0],422)
 def test_14_invite_registration_and_approval(self):
  r=self.admin.call('admin.invite',{'label':'Test event','max_uses':1,'days':2});token=r[1]['url'].split('invite=')[1];c=Client();d={'token':token,'name':'Nova Família','email':'new@example.test','username':'new.test','password':'TestingPassword123'};self.assertEqual(c.call('register',d)[0],200);self.assertEqual(c.call('register',d)[0],404);self.assertEqual(c.login('new.test','TestingPassword123')[0],401)
  application=next(a for a in self.admin.call('admin',params='&section=applications')[1]['applications']if a['username']=='new.test')
  msg=next(json.loads(x)for x in reversed((ROOT/'storage/outbox.log').read_text().splitlines())if json.loads(x)['to']=='new@example.test');old_token=msg['body'].split('?verify=')[1]
  self.assertEqual(c.call('admin.resend',{'id':application['id']})[0],401)
  self.assertEqual(self.owner.call('admin.resend',{'id':application['id']})[0],403)
  self.assertEqual(self.admin.call('admin.resend',{'id':application['id']})[0],200)
  self.assertEqual(self.admin.call('admin.resend',{'id':application['id']})[0],429)
  self.assertEqual(c.call('verify',{'token':old_token})[0],422)
  # Read the local-only outbox generated by this test; never reads browser storage.
  lines=[json.loads(x) for x in (ROOT/'storage/outbox.log').read_text().splitlines()];msg=next(x for x in reversed(lines)if x['to']=='new@example.test');verify=msg['body'].split('?verify=')[1];self.assertEqual(c.call('verify',{'token':verify})[1]['status'],'pending');pending=next(a for a in self.admin.call('admin',params='&section=applications')[1]['applications']if a['username']=='new.test');self.assertEqual(self.admin.call('admin.application',{'id':pending['id'],'decision':'approved'})[0],200);self.assertEqual(c.login('new.test','TestingPassword123')[0],200);data=c.call('bootstrap')[1];self.assertNotEqual(data['family']['id'],self.data['family']['id']);self.assertEqual(c.call('entries')[1]['total'],0);self.assertEqual(c.call('entry.create',self.entry())[0],404)
 def test_15_member_invite_and_recovery(self):
  r=self.owner.call('member.invite',{'label':'Spouse test','email':'invite@example.test'});token=r[1]['url'].split('invite=')[1];c=Client();d={'token':token,'name':'Convidado','email':'wrong@example.test','username':'invite.test','password':'TestingPassword123'};self.assertEqual(c.call('register',d)[0],422);d['email']='invite@example.test';self.assertEqual(c.call('register',d)[0],200)
  msg=next(json.loads(x)for x in reversed((ROOT/'storage/outbox.log').read_text().splitlines())if json.loads(x)['to']=='invite@example.test');self.assertEqual(c.call('verify',{'token':msg['body'].split('?verify=')[1]})[1]['status'],'approved');self.assertEqual(c.login('invite.test','TestingPassword123')[0],200)
  self.assertEqual(c.call('forgot',{'email':'invite@example.test'})[0],200);msg=next(json.loads(x)for x in reversed((ROOT/'storage/outbox.log').read_text().splitlines())if json.loads(x)['to']=='invite@example.test');token=msg['body'].split('?reset=')[1];self.assertEqual(c.call('reset',{'token':token,'password':'RecoveredPassword123'})[0],200);self.assertEqual(c.call('reset',{'token':token,'password':'RecoveredPassword123'})[0],422);self.assertEqual(c.call('bootstrap')[0],401)
 def test_16_calendar_and_export_scope(self):
  self.assertEqual(self.owner.call('calendar')[0],200);e=self.owner.call('export')[1];self.assertTrue(all(x['family_id']==self.data['family']['id'] for x in e['entries']));self.assertNotIn('password_hash',e['members'][0])
 def test_16b_upcoming_month_boundaries(self):
  ids={}
  for date in ['2098-01-31','2098-02-01','2098-02-28','2098-03-01']:
   result=self.owner.call('entry.create',self.entry(date=date,status='planned'));self.assertEqual(result[0],200);ids[date]=result[1]['id']
  status,items=self.owner.call('upcoming',params='&month=2098-02');self.assertEqual(status,200)
  self.assertEqual({int(e['id'])for e in items},{ids['2098-02-01'],ids['2098-02-28']})
  self.assertEqual(self.owner.call('upcoming',params='&month=invalid')[0],422)
 def test_16bb_expand_expenses(self):
  ids=set()
  for n in range(25):
   status,r=self.owner.call('entry.create',self.entry(date='2097-07-15',status='planned'));self.assertEqual(status,200);ids.add(r['id'])
  income=next(c for c in self.data['categories'] if c['kind']=='income')
  self.assertEqual(self.owner.call('entry.create',self.entry(kind='income',category_id=income['id'],date='2097-07-01',status='planned'))[0],200)
  status,items=self.owner.call('upcoming',params='&month=2097-07&expenses_only=1');self.assertEqual(status,200)
  self.assertEqual({e['id'] for e in items},ids)
  mixed=self.owner.call('upcoming',params='&month=2097-07')[1];self.assertTrue(any(e['kind']=='income' for e in mixed))
 def test_16c_credit_cycle_payments_and_fees(self):
  d={'name':'Cartão teste','closing_day':25,'due_day':10,'opening_date':'2025-08-01','debt_cents':100000,'limit_cents':300000,'minimum_cents':2500}
  status,r=self.owner.call('credit.save',d);self.assertEqual(status,200);card=r['id']
  self.assertEqual(self.owner.call('entry.create',self.entry(account_id=card,date='2025-08-10',amount_cents=20000))[0],200)
  cash=self.owner.call('summary')[1]['cash']
  payment=self.owner.call('entry.create',self.entry(kind='card_payment',target_account_id=card,date='2025-08-28',amount_cents=15000));self.assertEqual(payment[0],200)
  self.assertEqual(self.owner.call('summary')[1]['cash'],cash-15000)
  self.assertEqual(self.owner.call('credit.fee',{'id':card,'date':'2025-08-29','description':'Juros teste','amount_cents':3000,'request_key':os.urandom(16).hex()})[0],200)
  status,b=self.owner.call('credit',params='&id='+str(card)+'&month=2025-09');self.assertEqual(status,200);self.assertEqual(b['closing_date'],'2025-08-25');self.assertEqual(b['due_date'],'2025-09-10');self.assertEqual(b['remaining_cents'],105000);self.assertEqual(b['debt_cents'],108000);self.assertEqual(b['available_cents'],192000)
  bills=self.owner.call('upcoming',params='&month=2025-09')[1];self.assertTrue(any(x.get('card_id')==card and x['amount_cents']==105000 for x in bills))
  self.assertEqual(self.owner.call('credit.save',dict(d,id=card,debt_cents=1))[1]['error'],'credit_opening_locked')
  self.assertEqual(Client().call('credit',params='&id='+str(card))[0],401)
  self.owner.call('entry.void',{'id':payment[1]['id'],'version':1});self.assertEqual(self.owner.call('credit',params='&id='+str(card)+'&month=2025-09')[1]['remaining_cents'],120000)
  self.assertEqual(cli('echo credit_date("2024-02",31);'),'2024-02-29')
  # Remove only isolated test card fixtures so later unrelated tests retain their baseline.
  cli('query("DELETE FROM entries WHERE account_id=? OR target_account_id=?",['+str(card)+','+str(card)+']);query("DELETE FROM credit_profiles WHERE account_id=?",['+str(card)+']);query("DELETE FROM accounts WHERE id=?",['+str(card)+']);')
 def test_16ca_credit_payment_reduces_forecast(self):
  plan=self.owner.call('entry.create',self.entry(kind='card_payment',target_account_id=self.card,status='planned',amount_cents=10000))[1]['id']
  d=self.entry(kind='card_payment',target_account_id=self.card,amount_cents=4000);d.update(planned_id=plan,planned_version=1)
  self.assertEqual(self.owner.call('credit.pay',d)[0],200);self.assertEqual(self.owner.call('credit.pay',d)[0],200)
  self.assertEqual(cli('echo one("SELECT amount_cents FROM entries WHERE id=?",['+str(plan)+'])["amount_cents"];'),'6000')
  self.assertEqual(self.owner.call('credit.pay',dict(d,request_key=os.urandom(16).hex()))[0],409)
 def test_16d_import_review_idempotency_and_validation(self):
  e=self.entry(amount_cents=321,date='2025-07-10',description='Importação fictícia',request_key='pdf-'+'a'*60);e['include']=True
  d={'account_id':self.account,'rows':[e]};self.assertEqual(Client().call('import.preview',d)[0],401)
  self.assertEqual(self.owner.call('import.preview',d)[1]['rows'][0]['already_imported'],False)
  before=self.owner.call('summary')[1]['cash'];r=self.owner.call('import.commit',d);self.assertEqual(r[1]['saved'],1);self.assertEqual(self.owner.call('summary')[1]['cash'],before-321)
  self.assertEqual(self.owner.call('import.commit',d)[1]['saved'],0)
  other=dict(e,request_key='pdf-'+'b'*60);self.assertTrue(self.owner.call('import.preview',{'account_id':self.account,'rows':[other]})[1]['rows'][0]['possible_duplicate']);self.assertEqual(self.owner.call('import.commit',{'account_id':self.account,'rows':[other]})[1]['saved'],0)
  bad=dict(e,request_key='pdf-'+'c'*60,amount_cents=-1);self.assertEqual(self.owner.call('import.commit',{'account_id':self.account,'rows':[dict(e,request_key='pdf-'+'d'*60),bad]})[0],422)
  self.assertEqual(cli('echo one("SELECT COUNT(*) AS n FROM entries WHERE request_key=?",["pdf-'+('d'*60)+'"])["n"];'),'0')
 def test_17_backup_restore(self):
  key='11'*32;file=TMP.name+'/backup.vida';target=TMP.name+'/restored.sqlite';e=dict(env,BACKUP_KEY=key);subprocess.run([PHP,str(ROOT/'bin/backup.php'),file],env=e,check=True,stdout=subprocess.DEVNULL);self.assertNotIn(b'Ana Oliveira',pathlib.Path(file).read_bytes());e['APP_DSN']='sqlite:'+target;subprocess.run([PHP,str(ROOT/'bin/migrate.php')],env=e,check=True,stdout=subprocess.DEVNULL);subprocess.run([PHP,str(ROOT/'bin/restore.php'),file],env=e,check=True,stdout=subprocess.DEVNULL);count=cli('echo one("SELECT COUNT(*) AS n FROM entries")["n"];');restored=cli('echo one("SELECT COUNT(*) AS n FROM entries")["n"];',{'APP_DSN':'sqlite:'+target});self.assertEqual(count,restored)
 def test_18_suspend_revokes_sessions(self):
  c=Client();c.login('carlos.demo');self.admin.call('admin.family',{'id':self.data['family']['id'],'status':'suspended','member_limit':4});self.assertEqual(c.call('bootstrap')[0],401);self.admin.call('admin.family',{'id':self.data['family']['id'],'status':'active','member_limit':4});self.assertEqual(c.call('bootstrap')[0],401);self.owner.login()
 def test_19_totp_known_vector(self):
  self.assertEqual(cli('echo totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",1);'),'287082')
 def test_20_delete_family_requires_password_and_removes_data(self):
  c=Client();self.assertEqual(c.login('new.test','TestingPassword123')[0],200);self.assertEqual(c.call('family.delete',{'password':'wrong','confirmation':'EXCLUIR'})[0],422);self.assertEqual(c.call('family.delete',{'password':'TestingPassword123','confirmation':'EXCLUIR'})[0],200);self.assertEqual(c.login('new.test','TestingPassword123')[0],401)
 def test_21_old_recurrence_generates_current_window(self):
  dates=json.loads(cli('echo json_encode(recurrence_dates("2020-01-01","daily","2026-09-10","2026-09-05"));'));self.assertEqual(len(dates),6);self.assertEqual(dates[0],'2026-09-05')
 def test_22_expired_and_revoked_invites(self):
  r=self.admin.call('admin.invite',{'label':'Revogar','days':1,'max_uses':2})[1];self.admin.call('admin.revoke',{'id':r['id']});self.assertEqual(Client().call('invite',params='&token='+r['url'].split('invite=')[1])[0],404)
 def test_24_admin_search_pagination_and_totals(self):
  cli('for($i=0;$i<28;$i++)insert("families",["name"=>"PaginationProbe ".$i,"created_at"=>now()]);')
  status,a=self.admin.call('admin',params='&section=families&q=PaginationProbe');self.assertEqual(status,200);self.assertEqual(a['pagination']['total'],28);self.assertEqual(len(a['families']),25)
  b=self.admin.call('admin',params='&section=families&q=PaginationProbe&page=2')[1];self.assertEqual(len(b['families']),3);self.assertFalse(set(x['id'] for x in a['families'])&set(x['id'] for x in b['families']));self.assertGreaterEqual(a['stats']['families'],28)
  self.assertEqual(self.owner.call('admin',params='&section=users&q=ana')[0],403)
 def test_25_admin_removed_user_and_limits(self):
  uid=int(cli('echo one("SELECT id FROM users WHERE username=?",["viewer.test"])["id"];'))
  self.assertEqual(self.admin.call('admin.user',{'id':uid,'status':'active'})[0],403)
  fid=int(cli('$f=insert("families",["name"=>"Limit test","created_at"=>now()]);for($i=0;$i<3;$i++)insert("users",["family_id"=>$f,"name"=>"Member","username"=>"limit.test".$i,"password_hash"=>"unused","role"=>"member","created_at"=>now()]);echo $f;'))
  self.assertEqual(self.admin.call('admin.family',{'id':fid,'status':'active','member_limit':2})[0],422)
  self.assertEqual(self.admin.call('admin.family',{'id':fid,'status':'active','member_limit':3})[0],200)
 def test_26_admin_audit_and_filters(self):
  self.assertEqual(self.admin.call('admin.registration',{'enabled':False})[0],200)
  a=self.admin.call('admin',params='&section=audit&q=registration.changed')[1];self.assertGreater(a['pagination']['total'],0);self.assertIn('actor_name',a['audit'][0]);self.assertNotIn('password_hash',str(a))
  self.assertEqual(self.admin.call('admin.registration',{'enabled':True})[0],200)
  a=self.admin.call('admin',params='&section=users&status=removed')[1];self.assertTrue(all(u['status']=='removed' for u in a['users']))
 def test_23_private_files_not_web_accessible(self):
  for path in ['/config.local.php','/storage/app.sqlite','/app/bootstrap.php','/database/schema.sql']:
   try:r=urllib.request.urlopen('http://127.0.0.1:8788'+path);self.fail(path+' exposed')
   except urllib.error.HTTPError as e:self.assertEqual(e.code,404)
try:
 suite=unittest.defaultTestLoader.loadTestsFromTestCase(Tests);result=unittest.TextTestRunner(verbosity=2).run(suite)
finally:server.terminate();server.wait();log.close()
if not result.wasSuccessful():print(pathlib.Path(TMP.name+'/server.log').read_text()[-5000:])
raise SystemExit(0 if result.wasSuccessful() else 1)
