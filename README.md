# LinuxLab

Instale Node.js 24 ou superior. No diretório extraído, execute os comandos abaixo.

```sh
npm ci
npm start
```

Abra http://127.0.0.1:3000. O servidor compila o React ao iniciar. A primeira instalação requer internet. O uso local só precisa de internet para abrir referências externas.

## Administração

Acesse **Admin** e use a senha gerada no primeiro início em `data/admin.txt`. Para escolher outra, defina `ADMIN_PASSWORD` no ambiente antes de iniciar o servidor. A sessão administrativa dura oito horas.

Use **Criar conteúdo** para publicar guias, documentos ou posts com texto e anexo opcional de até 20 MB. Salve rascunhos para mantê-los privados. Para retirar uma publicação da biblioteca, edite e salve como rascunho.

## Armazenamento

O arquivo SQLite `data/linux.db` reúne respostas, progresso, publicações e anexos. Para fazer backup local, pare o servidor e copie a pasta data. O cookie do navegador identifica o histórico do aluno. Limpar cookies ou trocar de navegador inicia outro histórico. O login administrativo é independente.

A configuração padrão usa apenas a interface local. HOST, PORT e DATA_DIR definem endereço, porta e diretório de dados. Para uso por HTTPS, configure COOKIE_SECURE=1.

## Estudos

O roteiro de dez semanas é uma sugestão baseada nos [objetivos do LPI](https://www.lpi.org/pt-br/exam-101-102-objectives/). A porcentagem de acertos é uma medida de treino. O modo padrão sorteia 60 questões por prova com distribuição por tópico. Ao filtrar só o [questionário LCNSQR](https://lcnsqr.com/livros/certificacao-lpi-1-101-102/quest/index.php#101), a prova 101 tem 40 questões disponíveis. Os outros bancos incluem 120 questões de prática sobre os temas da apostila 4Linux e 60 questões do arquivo complementar.
