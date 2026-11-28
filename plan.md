# OrbitCheck — plano de revisão e implementação

## Objetivo e escopo
Revisar o OrbitCheck já reconstruído, corrigindo a experiência visual e a navegação lateral, e implementar uma galeria privada de fotos que reúna evidências de checklists, inspeções e inconformidades. O relatório “somente fotos” deve conter apenas fotos do intervalo selecionado e, quando aplicáveis, dos filtros de responsável, setor e checklist. A retenção solicitada é de 30 dias por foto e exige a exclusão física do objeto armazenado, não apenas o desaparecimento do registro no banco. O código continua sincronizado na branch `orbitcheck` do GitHub e o app é mantido no hosting privado já usado pelo proprietário.

## Implementação e arquitetura
- Base existente: React/TypeScript, Express/tRPC, Drizzle e MySQL gerenciado. Alterações devem ser aditivas e preservar os dados atuais.
- Identidade, papéis e autorização permanecem no servidor. A galeria consulta o índice `oc_evidence` com os respectivos registros-pai; usuários operacionais veem suas evidências, e administrador/supervisor seguem as permissões já aplicadas pelo backend.
- Evidências de checklist são associadas a respostas e execuções; evidências de inspeções e inconformidades são associadas a achados. A galeria e o relatório de fotos agrupam as três origens e filtram pelo instante de criação da evidência, com datas inclusivas no fuso IANA `America/Sao_Paulo`, inclusive em períodos históricos com horário de verão.
- A exportação “somente fotos” deve omitir respostas, checklist e achados sem fotos; cada imagem pode incluir sua legenda e contexto do registro. Exportação Word e impressão/PDF continuam protegidas por autenticação.
- Para retenção de 30 dias, o caminho planejado é um callback idempotente via Heartbeat do projeto (`POST /api/scheduled/...`) com validação do JWT de plataforma, resolução da identidade por `GetUserInfoWithJwt` e associação ao registro de agendamento persistido. A API runtime de storage só permite upload/download: não permite excluir objetos. Portanto, não remover metadados nem alegar exclusão automática até haver uma operação física de storage oficialmente suportada e autorizada no runtime. A exclusão de banco sozinha não satisfaz o requisito.
- A interface continua responsiva. No desktop, a sidebar possui controle para recolher/expandir e preserva a escolha; no celular, mantém a navegação móvel existente.

## Estrutura do projeto
- `client/src/pages/`: login/configuração inicial, painel, checklists, execução/histórico, inspeções, inconformidades, tarefas, galeria de fotos, relatórios, equipe e configurações.
- `client/src/components/`: navegação, formulários reutilizáveis, estados, tabelas, filtros e componentes de evidências fotográficas.
- `client/src/lib/`: cliente tRPC, estado da sessão, autorização visual e utilitários de datas/relatórios.
- `server/`: rotas tRPC por domínio, autorização por papel, upload/leitura de fotos e exportação.
- `drizzle/`: schema MySQL e migrações versionadas; não alterar dados operacionais para fins de demonstração.
- `client/public/manus-routes.json`: manifesto de rotas, sincronizado com as telas da aplicação.
- `plan.md` e `TODO.md`: decisões e critérios de produto.

## Direção visual revisada
Três alternativas consideradas: **oficina editorial em papel e carvão** (0,07), **minimalismo azul-aço** (0,05), **painel âmbar de alto contraste** (0,03). Escolhida: oficina editorial em papel e carvão, com terracota como cor proprietária de ação.

- **Movimento de design:** software operacional editorial, inspirado em pranchetas de inspeção e sinalização industrial contemporânea.
- **Princípios:** hierarquia tipográfica evidente; superfície clara e quente; poucos acentos com semântica consistente; legibilidade e toque fácil em movimento.
- **Filosofia de cor:** papel mineral e carvão substituem a paleta verde/menta rejeitada; terracota identifica ações principais e azul-aço informa navegação; âmbar alerta prazos e risco; vermelho é reservado a falhas graves.
- **Paradigma de layout:** sidebar escura recolhível no desktop, navegação em gaveta no celular; painel com indicadores legíveis, gráfico de tendência e coluna de prioridades; listas de ação antes de detalhes analíticos.
- **Elementos assinatura:** barra terracota de estado; chips de severidade por cor; identificadores e métricas tabulares.
- **Interação e animação:** controles com áreas de toque generosas; feedback imediato; transições de 120–180 ms; respeitar `prefers-reduced-motion`.
- **Tipografia:** Inter/system sans para interface, com números/tabular mono para métricas e IDs; hierarquia por escala e peso.
- **Essência:** “inspeção confiável e rastreável para equipes operacionais”; personalidade precisa, confiável e direta.
- **Voz:** rótulos curtos e instruções objetivas. Exemplos: “Registre o que encontrou.”; “Evidência vinculada à execução.”
- **Marca:** wordmark OrbitCheck com símbolo orbital segmentado em torno de uma marca de verificação, preservado no SVG existente.
- **Cor de assinatura:** terracota profunda, equilibrada por carvão, papel mineral e azul-aço.

## Limites e segurança
O banco de desenvolvimento é compartilhado com a publicação; validações não devem inserir nem apagar registros reais. Não criar fotos ou usuários fictícios. Não migrar dados externos. Armazenamento privado nunca deve ser tornado público. Não declarar a limpeza de 30 dias concluída enquanto o runtime não puder apagar fisicamente os objetos; não usar remoção de metadados como substituto.
