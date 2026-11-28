# OrbitCheck — plano de implementação

## Objetivo e escopo
Reconstruir o OrbitCheck como um app web novo, em português brasileiro, responsivo para inspeções pelo celular e gestão por computador. A referência é a documentação anexada; não há código original disponível. A entrega cobre módulos operacionais e persistência; não inclui envio de e-mail, Google Calendar, jobs semanais em produção ou publicação do site em produção. A publicação solicitada é do código no GitHub, em repositório privado, por meio da confirmação oficial do proprietário.

## Implementação e arquitetura
- Base: template `web-db-user` React + TypeScript, Express + tRPC, Drizzle ORM e MySQL gerenciado, com servidor e banco habilitados.
- Autenticação própria explicitamente solicitada no documento: usuário e senha, sem e-mail obrigatório como login, senha protegida com hash bcrypt; primeiro administrador criado em configuração fechada e cadastro público desabilitado. Sessão segura, logout e autorização no servidor por papel (`administrador`, `supervisor`, `operacional`). Não simular identidade nem usar contas demo.
- Persistência relacional para usuários, setores, modelos e itens de checklist, execuções, respostas, inspeções/achados, inconformidades, tarefas, comentários e parâmetros de pontuação. Migrações aditivas com Drizzle.
- Evidências de fotos usarão armazenamento persistente da plataforma somente por chamadas de servidor autenticadas e autorização por dono/execução. Chaves/URLs temporárias nunca vão ao navegador ou aos logs. Upload deve ter limite e vínculo no banco; fotos não serão incluídas no Git.
- Frontend organizado em `client/src/components`, `client/src/pages`, `client/src/lib` e estilos, com rotas principais e manifesto `public/manus-routes.json`. Backend separado em `server/routers`, serviços/repositórios e validação Zod; schema/migrações em `drizzle/`.
- Relatórios com escolha explícita de formato (somente fotos e observações; completo; detalhado), filtros por período/responsável/setor/checklist, exportação Word com `docx` e impressão do navegador para PDF. Compartilhamento externo dependerá do navegador/dispositivo e não é integração de e-mail.
- Rotinas programadas documentadas serão representadas apenas por configurações/indicadores onde couber; agendamento e entrega automática não serão habilitados nesta fase.

## Estrutura prevista
- `client/src/pages/`: login/configuração inicial, painel, checklists, execução/histórico, inspeções, inconformidades, tarefas, relatórios, equipe e configurações.
- `client/src/components/`: navegação, formulários reutilizáveis, estados, tabelas, filtros e componentes para checklist/foto.
- `client/src/lib/`: cliente tRPC, estado de sessão, autorização visual e utilitários de datas/relatórios.
- `server/`: routers tRPC por domínio, validação e autorização por papel, serviços de uploads e relatórios, repositórios de dados e autenticação/sessões.
- `drizzle/`: schema MySQL e migrações versionadas.
- `public/manus-routes.json`: manifesto de rotas atualizado.
- `plan.md` e `TODO.md`: decisões e critérios de produto.

## Direção visual
Três alternativas consideradas: **industrial/editorial** (0,06), **minimalista clínica** (0,04), **dashboard escuro futurista** (0,03). Escolhida: industrial/editorial.

- **Movimento de design:** software operacional de chão de fábrica reinterpretado com hierarquia editorial e precisão de instrumento.
- **Princípios:** leitura rápida em movimento; alto contraste sem ruído; gravidade expressa por estados e cor; formulários mobile-first.
- **Filosofia de cor:** azul-marinho/carvão sustenta confiança; papel claro e cinza mineral reduzem fadiga; âmbar marca atenção e prazo; vermelho fica reservado a risco/não conformidade.
- **Paradigma de layout:** navegação lateral compacta no desktop, barra móvel no celular; painel assimétrico com cabeçalhos editoriais e listas de ação antes de gráficos.
- **Elementos assinatura:** faixa lateral âmbar para itens urgentes; chips de estado codificados; numeração monoespaçada para itens e execuções.
- **Interação e animação:** controles com áreas de toque generosas; feedback imediato após salvar; transições curtas de 120–180 ms; sem animação em fluxos de preenchimento ou estados reduzidos de movimento.
- **Tipografia:** sans de alta legibilidade (Inter/system sans) para interface, com números/tabular em monospace somente para IDs e métricas; hierarquia por escala e peso, sem fontes decorativas.
- **Essência:** “inspeção confiável e rastreável para equipes operacionais”; personalidade precisa, confiável, ágil.
- **Voz:** rótulos curtos, instruções objetivas, sem jargão desnecessário. Exemplos: “Registre o que encontrou.”; “Evidência vinculada à execução.”
- **Marca:** wordmark OrbitCheck com símbolo circular orbital segmentado em torno de uma marca de verificação, desenhado em SVG próprio.
- **Cor de assinatura:** azul-petróleo profundo, combinado ao âmbar de atenção.

## Limites e segurança
O app novo não é conectado ao banco, bucket, URL de produção ou código do projeto Floot existente. Não migrar dados reais. Sem segredos enviados por chat. Sem apagar registros operacionais para resolver falhas. Não publicar o site em produção sem autorização posterior. O repositório GitHub será privado e criado apenas no fluxo oficial de confirmação do proprietário, na conta correta.