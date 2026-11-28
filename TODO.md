# OrbitCheck — resultados e critérios

> Status em 28/11/2026. O app está publicado no hosting do Manus em acesso privado ao proprietário, e o código de backup está em `andrelimahhh3-ops/promotores`, branch `orbitcheck`; a branch `main` e `controle_promotores.html` foram preservados. A revisão da identidade visual, galeria e relatórios fotográficos está implementada e validada. A exclusão física automática após 30 dias ainda não está disponível no runtime. O banco compartilhado não recebeu dados fictícios nem foi alterado para teste.

## 1. Contas, autenticação e permissões — Implementado
- O app permite login por nome de usuário e senha; e-mail não é obrigatório para autenticar.
- Senhas são armazenadas somente como hashes fortes; sessão é encerrada no logout e a aplicação não usa usuários simulados.
- Cadastro público fica desabilitado; a criação inicial do administrador ocorre apenas no fluxo de configuração inicial e deixa de estar disponível após a primeira conta administrativa.
- Há papéis administrador, supervisor e operacional, e o servidor aplica autorização por papel além de ocultar ações não permitidas na interface.
- Administrador gerencia contas, perfis e credenciais; criação de usuários e redefinição de senha ficam sob gestão administrativa.

## 2. Navegação, painel e setores — Revisão visual concluída
- A aplicação está em português brasileiro, responsiva, orientada à execução em celular e gestão em computador.
- O painel apresenta indicadores, gráfico de execução e acompanhamento de prioridades com dados persistidos; os cartões, grades e gráficos têm hierarquia visual própria e não aparecem quebrados.
- A paleta verde/menta foi substituída por papel mineral e carvão, com terracota e azul-aço; a tela de acesso e a marca usam os mesmos acentos. Manter alto contraste e semântica de severidade.
- A navegação lateral desktop pode ser recolhida e expandida por um controle visível, conserva a escolha do usuário e não remove rótulos acessíveis/tooltip; o menu móvel existente continua funcional.
- Setores/áreas podem ser consultados e usados nos filtros e registros operacionais.

## 3. Modelos, execução e histórico de checklists — Implementado
- Administrador/supervisor cria e edita modelos, itens e subitens e pode duplicar um modelo.
- Tipos de resposta disponíveis incluem confirmação, conformidade, texto curto/longo, escolha, número, data/hora, foto, avaliação e assinatura (assinatura textual com nome do responsável).
- Cada item aceita configurações de obrigatório, observação, foto e exigência de evidência em caso de não conformidade.
- Uma execução identifica o tipo abertura, fechamento ou avulso; respostas por item e usuário são salvas de forma persistente.
- O histórico mostra data/hora, responsável, checklist e respostas da execução.
- Usuário operacional pode executar checklists permitidos e consultar o próprio progresso; perfis administrativos podem acompanhar a equipe.

## 4. Inspeções, inconformidades e galeria — Galeria implementada
- Uma inspeção geral registra setor, verificações, achados, observações e evidências fotográficas.
- Uma inconformidade pode ser registrada de forma independente com descrição, setor/local, gravidade, fotos e indicação visual de círculo ou seta na foto.
- Fotos privadas são exibidas apenas a usuários autenticados autorizados; falha de imagem não torna público o armazenamento.
- A galeria reúne fotos ligadas a respostas de checklists e a registros de inspeção/inconformidade, mostra o respectivo contexto e respeita os mesmos limites de acesso por perfil e responsável.
- A galeria e relatórios de fotos filtram a data de criação da foto por um período inclusivo, inclusive quando só uma data é informada; a filtragem e a autorização são executadas no servidor com o fuso `America/Sao_Paulo`.

## 5. Tarefas e pontuação — Parcial; bônus e avaliação de qualidade ainda sem interface
- Usuário autorizado cria tarefas, atribui responsável, prazo e prioridade; comentários são vinculados à tarefa.
- Estados são pendente, feita e inconclusa, e a conclusão/inconclusão é registrada.
- A tolerância padrão para conclusão após o prazo é de três dias corridos e é configurável por administrador.
- Pontuação diferencia conclusão no prazo, conclusão atrasada e inconclusão; o sistema oferece suporte a pontos extras e avaliação de qualidade de checklist. (Pontuação básica e rota de avaliação de qualidade existem; concessão de bônus e avaliação ainda não estão disponíveis em fluxo de interface.)

## 6. Relatórios e evidências — Implementado
- Filtros permitem selecionar período, usuário, setor e checklist.
- O usuário escolhe um dos conteúdos: (a) somente fotos e observações, com cada foto acompanhada da observação correspondente; (b) completo, incluindo respostas, estados conforme/não conforme/não se aplica/sem resposta, observações e fotos; (c) detalhado, com o conteúdo completo e contexto da execução (checklist, responsável, setor, data e horário).
- O relatório “somente fotos” contém apenas fotos registradas no intervalo selecionado, sem respostas/checklist sem foto, e abrange evidências de checklists, inspeções e inconformidades; aplica também os filtros compatíveis de responsável, setor e checklist.
- O relatório pode ser exportado em Word e impresso/salvo como PDF pelo navegador, mantendo a autorização de leitura das fotos privadas.
- A exclusão de documento gerado, se existir, não apaga execução, resposta ou foto de origem. (Arquivos são gerados sob demanda e não são armazenados como documentos persistentes no app.)

## 7. Equipe, configurações, integrações e retenção — Retenção física pendente
- Administrador gerencia equipe, acessos, parâmetros de tarefas e parâmetros de pontuação.
- O app mostra claramente que e-mail semanal e Google Calendar não estão conectados nesta entrega; não afirma que jobs automáticos foram publicados.
- Fotos precisam ser apagadas fisicamente do armazenamento ao completarem 30 dias desde sua criação, e seus registros de índice só podem ser removidos depois da confirmação da exclusão do objeto. Um callback programado deve ser autenticado pela identidade de Heartbeat, idempotente e limitado a fotos expiradas; apagar apenas a linha no banco ou esconder a foto não satisfaz este critério.
- Retenção física ainda não pode ser marcada como concluída: a API runtime da plataforma documenta upload/leitura, mas não exclusão; as operações de operador exigem chave com escopo de storage que não está disponível no ambiente. A rotina permanece pendente de método de exclusão física oficialmente suportado/autorizado; nenhum objeto ou índice foi removido.

## 8. Entrega e segurança operacional
- O app tem um manifesto JSON de rotas sincronizado com as rotas do código.
- Tipagem, 12 testes unitários, build de produção e `git diff --check` passaram; os testes de limites de data são puros e não acessam o banco. O build mantém aviso de bundle JavaScript acima de 500 kB.
- Nenhum banco, fotos ou dado real do Floot foram importados ou alterados; nenhuma conta, checklist ou foto fictícia foi criada.
- Não há chaves, senhas, tokens, DSNs nem dados pessoais reais no repositório; credenciais de storage, caso futuramente autorizadas, são fornecidas apenas pelo fluxo seguro de segredo.
- As alterações devem ser salvas como novo checkpoint do Manus e publicadas manualmente no hosting já usado, preservando o acesso privado existente.
- O código desta revisão deve atualizar apenas a branch `orbitcheck` do repositório público `andrelimahhh3-ops/promotores`; não alterar a `main` nem apagar `controle_promotores.html`.
