# Segurança

Esta edição é uma demonstração local de software que trata dados financeiros. Não possui certificação ou garantia de prontidão para produção.

Não publique vulnerabilidades com dados de usuários, credenciais ou extratos. Após a criação do repositório, o mantenedor deve configurar um canal privado de reporte (por exemplo, GitHub Private Vulnerability Reporting) antes de receber relatos sensíveis. Nenhum canal privado está declarado como ativo nesta cópia.

Nunca exponha o modo local nem suas credenciais de demonstração à internet. Use somente `public/` como document root, TLS e configuração própria. Revise dependências, autenticação, autorização, privacidade, cópias de segurança, restauração e retenção antes de usar dados reais. Não habilite saídas de debug em produção.

`storage/`, configurações locais, backups e arquivos de chave são privados e ignorados pelo Git; `.gitignore` não substitui revisão de conteúdo e histórico antes de publicar.
