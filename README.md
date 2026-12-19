# Vida em Dia

Organização financeira em família para brasileiros nos Estados Unidos: interface em português, valores em USD e uso em celular, tablet ou computador. Esta edição independente usa PHP e SQLite, com demonstração fictícia local.

## Executar a demonstração

Requisitos: PHP 8.3+ com PDO SQLite, mbstring, sodium e zlib. Python 3 é usado nos testes funcionais; Node.js 20+ nos testes do parser. Não há instalação npm nem credenciais de nuvem necessárias.

```sh
sh bin/serve.sh
```

Abra http://127.0.0.1:8787. Use **Explorar demonstração**, ou `ana.demo` e a senha pública de demonstração `Demonstracao123!`. O outro membro fictício é `carlos.demo`, com a mesma senha. O botão administrativo funciona apenas no ambiente local. Esses acessos são deliberadamente públicos e nunca devem ser usados em hospedagem acessível pela internet.

Para selecionar seu PHP: `PHP_BIN=/caminho/para/php sh bin/serve.sh`.

O primeiro início cria `storage/app.sqlite` com dados inventados. E-mails locais ficam em `storage/outbox.log`, sem envio externo. Nenhum extrato, saldo bancário ou cadastro da instalação original acompanha o projeto.

## Funcionalidades desta edição

- Receitas, despesas, transferências e recorrências com autoria e valores em centavos.
- Conta familiar, permissões, convites e administração de acessos.
- Agenda, previsões e contas, metas, reservas e limites por categoria.
- Cartões, lançamentos e simulação de quitação semanal/mensal.
- Gráfico mensal, exportação JSON, ajuda e interface PWA.
- Prévia de importação de PDFs textuais de modelos Bank of America, DCU e All One, com conferência e prevenção de duplicidade.

O PDF é lido no navegador; somente os movimentos selecionados são enviados ao backend da sua instalação. PDFs escaneados/OCR e todos os modelos bancários não são suportados. Confira valores antes de importar. Os testes usam apenas linhas de extratos sintéticos.

Esta edição PHP não é a cópia da instalação Cloudflare e não promete equivalência com todas as funcionalidades dessa instalação. Cloudflare/D1, cobrança SaaS/Stripe, AWS, integrações operacionais e atualização automática de versículos não estão incluídos. O cache de versículo é vazio; o link para a fonte permanece opcional. Inglês, espanhol e conexão bancária automática são possibilidades futuras.

## Testes

```sh
python3 tests/integration.py
node tests/statement-parser.mjs
node --check public/assets/app.js
```

`PHP_BIN` também seleciona o PHP nos testes. Execute os testes em uma cópia de desenvolvimento, sem dados reais: eles criam um banco descartável em `storage/` e podem gerar e-mails fictícios e sessões locais. A porta 8788 deve estar livre.

## Configuração e hospedagem própria

`config.example.php` contém somente exemplos. Para configuração própria, copie para `config.local.php`, que não deve entrar no Git. Configure sua URL, banco e transporte de e-mail. O document root deve ser **somente `public/`**; `storage/`, `app/`, `database/` e configuração nunca devem ficar expostos.

O servidor embutido e as credenciais fictícias servem somente para localhost. Antes de hospedar dados reais, configure `env=production`, HTTPS, contas próprias sem seed de demonstração, e-mail, controles de acesso, backups e restauração verificada. Não execute `bin/serve.sh` em produção porque ele cria a demonstração. Para inicializar um banco vazio, use `php bin/migrate.php`. Reveja a política de senha para sua implantação.

Backups por CLI: `bin/backup.php` e `bin/restore.php` usam uma chave privada fornecida pelo operador. A chave não acompanha esta edição e precisa ser guardada separadamente; restaure primeiro em banco vazio isolado. Consulte o código e faça seu próprio ensaio antes de depender dele.

## Licença e contribuição

Código próprio sob MIT; componentes de terceiros mantêm suas licenças, listadas em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). A licença MIT não relicencia bibliotecas, marcas bancárias ou conteúdo de serviços externos.

Não envie dados pessoais, extratos, backups, tokens ou senhas em issues ou contribuições. Use cenários fictícios reproduzíveis. Veja [SECURITY.md](SECURITY.md).

Não há métricas públicas auditadas de adoção ou benefício financeiro. Testes automatizados demonstram comportamento técnico, não uso por beneficiários reais.
