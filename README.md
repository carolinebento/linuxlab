# LinuxLab

Instale Node.js 24 ou superior. No diretório extraído, execute os comandos abaixo.

```sh
npm ci
npm start
```

Abra http://127.0.0.1:3000. O servidor compila o React ao iniciar. A primeira instalação requer internet. O uso local só precisa de internet para abrir referências externas.

## Administração

Acesse diretamente **http://127.0.0.1:3000/admin** e use a senha gerada no primeiro início em `data/admin.txt`. Para escolher outra, defina `ADMIN_PASSWORD` no ambiente antes de iniciar o servidor. A sessão administrativa dura oito horas.

Use **Criar conteúdo** para publicar guias, documentos ou posts com texto e anexo opcional de até 20 MB. Salve rascunhos para mantê-los privados. Para retirar uma publicação da biblioteca, edite e salve como rascunho.

## Armazenamento

O arquivo SQLite `data/linux.db` reúne respostas, progresso, publicações e anexos. Para fazer backup local, pare o servidor e copie a pasta data. No modo visitante, um cookie identifica o histórico local. Em **Entrar → Criar conta**, cadastre e-mail e senha. Ao cadastrar ou entrar, marque a transferência para mover as tentativas e combinar o progresso do visitante com a conta. Sem essa opção, os dados do visitante voltam a aparecer ao sair. As sessões de aluno duram 30 dias e são revogadas ao sair. Senhas usam scrypt com salt individual. As tabelas users e sessions são criadas no primeiro início da atualização. O login administrativo é independente.

A configuração padrão usa apenas a interface local. HOST, PORT e DATA_DIR definem endereço, porta e diretório de dados. Para uso por HTTPS, configure COOKIE_SECURE=1.

## Estudos

O roteiro de dez semanas é uma sugestão baseada nos [objetivos do LPI](https://www.lpi.org/pt-br/exam-101-102-objectives/). A porcentagem de acertos é uma medida de treino. O modo padrão sorteia 60 questões por prova com distribuição por tópico. Ao filtrar só o [questionário LCNSQR](https://lcnsqr.com/livros/certificacao-lpi-1-101-102/quest/index.php#101), a prova 101 tem 40 questões disponíveis. Os outros bancos incluem 120 questões de prática sobre os temas da apostila 4Linux e 60 questões do arquivo complementar.


## Linux Essentials

Selecione **Linux Essentials** em Início, Simulados ou Plano de estudos. O banco fornecido para o exame 010-160 tem 321 questões com gabarito comentado. Cada simulado sorteia 40 questões em 60 minutos, distribuídas proporcionalmente ao tamanho dos cinco tópicos do DOCX (7, 9, 9, 8 e 7). O plano sugere uma semana por tópico.

A Biblioteca oferece links para os PDFs em português das versões 010-160 e 010-200. O [LPI](https://www.lpi.org/pt-br/our-certifications/linux-essentials-overview/) informa que a versão atual é a 010-200 e que a anterior fica disponível até abril de 2027.

## Atualizações

Crie uma branch por atualização a partir da main atualizada. A primeira alteração está em `feat/linux-essentials-usuarios`. Para atualizar uma instalação existente, pare o servidor, faça uma cópia de data, troque de branch e execute `npm start`. Esta atualização usa as dependências já instaladas.


## Deploy no Serverless da Master da Web

No [Serverless](https://masterdaweb.com/serverless), escolha o repositório e a branch desta atualização e faça o build pelo Dockerfile da raiz. A imagem usa Node.js 24, compila o React durante o build e escuta em 0.0.0.0 na porta PORT (padrão 3000). Use a rota / para a verificação de saúde.

1. Configure o HTTPS e preserve o cabeçalho Host original no proxy. A aplicação compara a origem das gravações com o domínio usado no acesso.
2. Monte um volume persistente em `/data` com permissão de gravação para o usuário node (UID 1000). Mantenha uma única instância com acesso ao SQLite. Ao migrar dados locais, pare o servidor antigo, faça backup e copie o arquivo linux.db para o volume antes de iniciar a aplicação. Sem o volume, um novo deploy pode apagar os dados.
3. Defina as variáveis abaixo no painel do serviço. Guarde a senha no gerenciador de segredos da hospedagem.

| Variável | Valor |
| --- | --- |
| ADMIN_PASSWORD | Senha exclusiva e aleatória com pelo menos 16 caracteres |
| DATA_DIR | /data (padrão da imagem) |
| NODE_ENV | production (padrão da imagem) |

4. Abra /admin para gerenciar publicações. O painel só consulta rascunhos pela API autenticada. A troca de ADMIN_PASSWORD invalida as sessões administrativas anteriores.
5. Se a plataforma encaminhar o IP real por proxy, configure TRUST_PROXY com os endereços ou redes CIDR confiáveis informados pelo provedor. Sem isso, a limitação de tentativas considera o IP da conexão e pode ser compartilhada por usuários do mesmo proxy.

O LinuxLab autentica alunos e administradores localmente. As sessões administrativas expiram em oito horas. O servidor limita as tentativas de login e cadastro por endereço IP. Para uso local com HTTP, deixe NODE_ENV sem definição.

## Contribuições da comunidade

Após entrar com uma conta de aluno, escolha **Contribuir**. Envie um artigo, guia, documento, livro ou outro material. Os anexos podem ter até 20 MB em PDF, DOC, DOCX, ODT, PPTX, TXT ou MD. Para comentar, abra um artigo do blog na Biblioteca. Acompanhe a decisão e a mensagem do administrador em **Meus envios**.

Para questões, baixe o [modelo JSON](public/modelo-questoes.json). Envie até 50 questões por arquivo de até 1 MB. Cada conta pode ter até 50 itens pendentes. Use tópicos de 1 a 5 para Linux Essentials e de 101 a 110 para LPIC-1. Em `corretas`, use números a partir de 1. Para preenchimento, deixe `alternativas` vazio e liste em `corretas` os textos aceitos. Se algum item for inválido, o arquivo inteiro é recusado antes da gravação.

Em **/admin → Contribuições pendentes**, abra cada envio, confira o conteúdo e os anexos e escolha **Aprovar e publicar** ou **Recusar**. Cada questão recebe uma decisão individual. Questões aprovadas entram na prática por tópico e nos sorteios da certificação correspondente. Para LPIC-1, selecione **Todos os bancos**. Os comentários usam um identificador público de participante. O e-mail fica disponível para a moderação.

A aplicação cria a tabela de contribuições no SQLite durante a inicialização. Use o volume persistente existente e uma única instância.
