# SIGA HUB V2 — frontend inicial 0.7

Next.js App Router, React, TypeScript e CSS. Sem hub_state, sem dados fictícios. Use Node 20+. Copie .env.example para .env.local e preencha URL e chave publishable (ou anon legada) do NOVO projeto Supabase. Nunca use service_role. Execute npm install, npm run dev; para deploy, npm run build e configure as mesmas variáveis na Vercel. Convide usuários pelo Supabase e ative os perfis conforme as migrations.

Inclui login por senha, sessão no navegador, navegação por perfil, dashboard, consultas e formulários básicos para tabelas principais. RLS do banco é a autoridade; filtros de menu não são segurança. Não há recuperação de senha nem fluxo de aceitação de convite implementado. O dashboard usa o ciclo ativo mais recente acessível. Notificações e auditoria dependem da migration 008; antes dela exibem erro da API. Não há integração real testada, nem build validado neste ambiente. Campos de views precisam ser conferidos no catálogo real (especialmente mensalidades). Consultas limitadas a 1000 registros, sem paginação.

Pendentes: atribuição múltipla, dependências, itens de checklist, itens de orçamento/cotações/compras, variantes/movimentações, participação por ciclo, RPCs de frequência e financeiro, upload e publicação de materiais, comprovantes, notificações lidas, recuperação de senha, convites, calendário completo, testes RLS, tipos gerados do Supabase e homologação. Formulários são básicos; não cobrem todas as regras de negócio. Logo tipográfico provisório; fonte Oferta do Dia usa fallback Archivo até instalação local autorizada. CSS próprio, não Tailwind. Não inclui dados nem credenciais.

## Atualização 0.8
Execute migrations/011_budget_models.sql no Supabase antes do deploy. Modelos e grades são planejamento separado das alocações existentes; preços por tamanho e sincronização automática da quantidade ainda não implementados. Quantidades desconhecidas ficam nulas. Não execute novamente a migration após sucesso. Build e integração precisam ser testados no ambiente real.

## Atualização v0.9
Execute PACOTE_01_orcamentos_v2.sql e depois migrations/016_save_budget_model.sql no Supabase antes de publicar. O cadastro de grades usa RPC transacional e variantes relacionais. Preços específicos e distribuição usam as tabelas do pacote 01. Não inclui credenciais, logo ou fonte proprietária. Teste login, cadastro de grade e compra em ambiente de teste antes de usar em produção.

## Revisão de formulários 05/12
Formulários de tarefa e orçamento revisados. Exclusão lógica por archived_at; exige permissões RLS de UPDATE. Responsável usa tasks.responsible_id e profiles ativos de produção: confirme o campo no banco antes de publicar. Foto por URL (não upload Storage). Seleção de cotação é comparação local, não aprovação persistida. U é exibido para a chave UNICO existente. Nenhuma migration foi aplicada. Validação sintática TSX e PostCSS realizada; build completo e integração Supabase pendentes.
