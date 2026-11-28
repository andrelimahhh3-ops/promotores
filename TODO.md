# OrbitCheck — resultados e critérios

> Status validado em 27/11/2026. O banco compartilhado permaneceu sem dados de teste e sem conta OrbitCheck criada. `pnpm check`, `pnpm test` (8 testes) e `pnpm build` passaram; o build mantém aviso de bundle JavaScript >500 kB.

## 1. Contas, autenticação e permissões — Implementado
- O app permite login por nome de usuário e senha; e-mail não é obrigatório para autenticar.
- Senhas são armazenadas somente como hashes fortes; sessão é encerrada no logout e a aplicação não usa usuários simulados.
- Cadastro público fica desabilitado; a criação inicial do administrador ocorre apenas no fluxo de configuração inicial e deixa de estar disponível após a primeira conta administrativa.
- Há papéis administrador, supervisor e operacional, e o servidor aplica autorização por papel além de ocultar ações não permitidas na interface.
- Administrador gerencia contas, perfis e credenciais; criação de usuários e redefinição de senha ficam sob gestão administrativa.

## 2. Navegação, painel e setores — Implementado
- A aplicação está em português brasileiro, responsiva, orientada à execução em celular e gestão em computador.
- O painel apresenta indicadores e gráficos de execução, produtividade e situação operacional com dados persistidos.
- Setores/áreas podem ser consultados e usados nos filtros e registros operacionais.

## 3. Modelos, execução e histórico de checklists — Implementado
- Administrador/supervisor cria e edita modelos, itens e subitens e pode duplicar um modelo.
- Tipos de resposta disponíveis incluem confirmação, conformidade, texto curto/longo, escolha, número, data/hora, foto, avaliação e assinatura (assinatura textual com nome do responsável).
- Cada item aceita configurações de obrigatório, observação, foto e exigência de evidência em caso de não conformidade.
- Uma execução identifica o tipo abertura, fechamento ou avulso; respostas por item e usuário são salvas de forma persistente.
- O histórico mostra data/hora, responsável, checklist e respostas da execução.
- Usuário operacional pode executar checklists permitidos e consultar o próprio progresso; perfis administrativos podem acompanhar a equipe.

## 4. Inspeções e inconformidades — Implementado
- Uma inspeção geral registra setor, verificações, achados, observações e evidências fotográficas.
- Uma inconformidade pode ser registrada de forma independente com descrição, setor/local, gravidade, fotos e indicação visual de círculo ou seta na foto.
- Fotos privadas são exibidas apenas a usuários autenticados autorizados; falha de imagem não torna público o armazenamento.

## 5. Tarefas e pontuação — Parcial; bônus e avaliação de qualidade ainda sem interface
- Usuário autorizado cria tarefas, atribui responsável, prazo e prioridade; comentários são vinculados à tarefa.
- Estados são pendente, feita e inconclusa, e a conclusão/inconclusão é registrada.
- A tolerância padrão para conclusão após o prazo é de três dias corridos e é configurável por administrador.
- Pontuação diferencia conclusão no prazo, conclusão atrasada e inconclusão; o sistema oferece suporte a pontos extras e avaliação de qualidade de checklist. (Pontuação básica e rota de avaliação de qualidade existem; concessão de bônus e avaliação ainda não estão disponíveis em fluxo de interface.)

## 6. Relatórios e evidências — Implementado
- Filtros permitem selecionar período, usuário, setor e checklist.
- O usuário escolhe um dos conteúdos: (a) somente fotos e observações, com cada foto acompanhada da observação correspondente; (b) completo, incluindo respostas, estados conforme/não conforme/não se aplica/sem resposta, observações e fotos; (c) detalhado, com o conteúdo completo e contexto da execução (checklist, responsável, setor, data e horário).
- O relatório pode ser exportado em Word e impresso/salvo como PDF pelo navegador.
- A exclusão de documento gerado, se existir, não apaga execução, resposta ou foto de origem. (Arquivos são gerados sob demanda e não são armazenados como documentos persistentes no app.)

## 7. Equipe, configurações e integrações — Implementado
- Administrador gerencia equipe, acessos, parâmetros de tarefas e parâmetros de pontuação.
- O app mostra claramente que e-mail semanal e Google Calendar não estão conectados nesta entrega; não afirma que jobs automáticos foram publicados.
- Rotinas automáticas documentadas (marcação de atraso, limpeza e resumo semanal) não são ativadas sem configuração e publicação apropriadas.

## 8. Entrega e segurança operacional — Em andamento; checkpoint e conexão GitHub aguardam confirmação do proprietário
- O app tem um manifesto JSON de rotas sincronizado com as rotas do código. (12 rotas validadas com HTTP 200.)
- Tipagem, testes/build aplicáveis são executados e erros relevantes corrigidos antes da entrega. (Verificação de tipos, 8 testes e build passaram; bundle produz aviso de tamanho.)
- Nenhum banco, fotos ou dado real do Floot são importados ou alterados. (Migração aditiva aplicada; nenhum usuário OrbitCheck ou registro de demonstração criado.)
- Não há chaves, senhas, tokens, DSNs nem dados pessoais reais no repositório. (Varredura textual do código e revisão dos arquivos a incluir concluídas; arquivos `.env` ignorados.)
- Código só é enviado a um repositório GitHub privado após confirmação do proprietário no fluxo oficial e após verificar a conta de destino. (Ainda não iniciado; a solicitação de confirmação oficial ao titular é o próximo passo após checkpoint.)
- Publicação web em produção não faz parte desta aprovação. (Auto-publicação desligada; não publicar site.)
