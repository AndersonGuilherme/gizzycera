# Novidades do Gizzycera

Cada versão do app, da mais nova para a mais antiga. Os números seguem o
[versionamento semântico](https://semver.org/lang/pt-BR/): `MAIOR.MENOR.CORREÇÃO`.

Para atualizar, baixe o instalador da versão nova e instale por cima da que você tem: seus projetos,
configurações, chaves e modelos de voz continuam onde estão. O app avisa quando sai uma versão nova.

## [0.2.0] — 2026-12-01

### Novidades
- **Visual de giz de cera**: uma série pode pedir o desenho em giz de cera, com textura nos personagens e no cenário.
- **Elenco novo do Gizzycera**: Andy, Stella e Nini, com expressões novas (triste, orgulhoso, envergonhado) e poses
  novas para todos os personagens (mão no bolso, braços de goleiro, na ponta dos pés, cabeça inclinada).
- **Séries**: escolha ou crie uma série ao começar um projeto; a série guarda o elenco, o visual e os
  marcadores, e pode ter abertura, cartela de título e encerramento próprios.
- **Episódios longos em partes**: o painel do episódio mostra as partes, o que mudou e o que já foi publicado;
  renderize uma parte (9:16) ou o episódio inteiro (16:9). A IA escreve a próxima parte a partir das anteriores e
  das sugestões que você colar.
- **Interações entre personagens**: toques, "toca aqui", mãos dadas e abraços, com reação de quem é tocado.
- **Texto nos objetos**: o rótulo de um objeto e o crachá de um personagem; textos grandes podem ficar centralizados.
- **Telas na história**: celular, mensagem e notícia, além de documentos com colunas, itens riscados e anotações.
- **Traduções na legenda**: uma fala em outra língua mostra a tradução embaixo.
- **Cortes de câmera**: o vídeo corta entre planos nos momentos certos, com o ritmo escolhido por projeto
  (calmo, animado ou TV), sem cobrir rostos nem textos.
- **Música**: trilha de fundo livre de direitos, escolha por fala, ou sua própria música (com aviso de direitos).
- **Efeitos sonoros e ritmo**: espirros e efeitos sintetizados, falas sem voz para momentos de ação, e vozes no ritmo
  certo para o público do vídeo.
- **Voz Gemini**: escolha uma das vozes do Gemini para o projeto, cada uma com uma descrição curta (animada, firme,
  calorosa…), em Configurações e no Elenco. Sem a chave do Gemini, a voz grátis do computador fala no lugar.
- **IA só onde você quiser**: em Contas de IA, cada uso (textos, imagens, vozes) tem a sua caixa. Desmarcada, o app
  usa o caminho grátis: você escreve o roteiro, usa fundos da biblioteca e a voz do seu computador. Dá para não usar
  IA nenhuma.
- **Voz grátis no lugar da paga**: sem a chave do serviço de voz do projeto (ou com a IA para vozes desligada), as
  falas e as amostras saem com a voz grátis do computador, com um aviso; quando a chave chega, as falas são refeitas
  com a voz paga.
- **Como conseguir cada chave**: cada serviço em Contas de IA tem o passo a passo, um botão que abre a página oficial
  da chave e, quando existe, o aviso do nível gratuito (Gemini, ElevenLabs).
- **Preço explicado**: junto de cada estimativa, o aviso de que as assinaturas (ChatGPT Plus, Claude Pro, Gemini)
  não incluem o uso por outros apps (o uso aqui é cobrado pela API do serviço, por chamada) e qual é a opção grátis.
- **Placa de vídeo automática**: não há mais etapa para ela. O app encontra a placa NVIDIA, prepara o suporte em
  segundo plano (com progresso) e passa a usá-la; sem placa, a voz usa o processador. O estado aparece em
  Configurações › Modelo de voz local. Por enquanto a placa é usada no Linux (WSL incluído).
- **Placa de vídeo no Windows**: a voz local também usa a placa de vídeo no Windows (NVIDIA, AMD ou Intel, pelo
  DirectML), sem baixar nada; se a placa falhar, a voz volta sozinha para o processador.
- O resumo das etapas na tela inicial agora conta como prontas as falas feitas pela voz local grátis no lugar de
  uma voz paga, como já faziam as etapas Vozes e Vídeo; e pedir à IA para revisar o roteiro de um episódio de série
  não falha mais por não achar o arquivo da série.
- **Biblioteca maior**: muitos objetos e cenários novos (como a padaria de brincadeira), roupas de época
  e multidões medievais.
- **Base de conhecimento**: as lições de produção dos episódios e os guias de narrativa, comédia e emoção do
  Gizzycera, para a IA escrever roteiros melhores.
- **Aviso de atualização**: ao abrir, o app avisa quando há uma versão nova, mostra o que mudou e leva ao instalador.
  A versão em uso aparece em Configurações.
- **Novo projeto mais visual**: escolha cenas e fundos clicando em cartões com a imagem de cada um (vários de uma
  vez, na ordem escolhida); a duração é livre, em minutos, sem o limite de 15 minutos; tom e público têm listas
  prontas, com "Outro…" para escrever o seu.
- **Guia "Como escrever um bom roteiro"**: no roteiro e no novo projeto, o passo a passo, a estrutura, os pilares
  da história, falas e ritmo, dicas para crianças e o checklist de revisão, para ler sem IA.
- **Navegação entre fases**: cada fase tem, no pé da tela, "← Fase anterior" e "Próxima fase →" com o nome da fase.
- **Roteiro explicado**: o que são os beats (com exemplo), o que são e o que fazem os capítulos, e para que serve
  a fase Cenários.
- **Prévia do som no roteiro**: ouça cada fala, ouça "fala → pausa → próxima", veja a pausa depois da fala e ajuste
  a pausa entre falas do projeto; sem voz ainda, gere uma prévia grátis com a voz local.
- **Rosto de quem fala**: as falas mostram o rosto do personagem no lugar da inicial, e o fundo da cena tem prévia
  em imagem.
- **Gravar a sua voz ficou mais claro**: a fala a ler aparece grande, com quem fala, como dizer e dicas; ouça a
  gravação antes de aprovar ou grave de novo.
- **Botão "Gerar vídeo"**: em destaque na fase Vídeo, desligado com os motivos listados (quais vozes faltam, erros
  da verificação) até tudo estar pronto.
- **Adicionar na cena**: em cada fala, um menu "Objeto / Efeito sonoro / Interação / Música" leva direto ao lugar
  certo, com explicação. Objetos da biblioteca por imagem, com tamanho, texto escrito neles e quem segura; efeitos
  sonoros com ▶ para ouvir antes; interações (segurar, dar, jogar, apontar, tocar, abraçar…) com ícone.
- **Música do vídeo no roteiro**: escolha a trilha (ouvindo cada uma), o volume ou uma música sua ao lado do roteiro;
  a música abaixa sozinha enquanto alguém fala. Troque ou desligue numa cena pela fala onde ela começa.
- **Revisão automática**: depois de "Gerar com IA", o roteiro mostra o que a revisão da IA deixou em aberto, em
  destaque, e o que ela já corrigiu.

### Correções
- **A configuração inicial não recomeça mais do zero**: se você fechar o app no meio, ele volta na etapa em que
  você parou, com o que já foi feito (pasta, modelos, chaves) marcado como feito.
- **As chaves não se perdem mais**: uma chave digitada é salva ao avançar, ao pular a etapa ou ao sair de
  Configurações, e uma chave colada é salva na hora. As chaves ficam guardadas no seu computador, criptografadas
  pelo sistema (Windows, macOS ou o chaveiro do Linux). Sem chaveiro no Linux, o app avisa que a chave fica num
  arquivo só seu.
- As chaves que você já tinha configurado para a linha de comando (`gizzy`) passam a ser guardadas também no
  chaveiro do app, uma vez.
- O vídeo e as opções da tela de vídeo cabem na janela; desfazer e refazer funcionam nas partes geradas pela IA.
- **Falas gravadas contam como prontas**: gravar uma fala num projeto com voz paga sem chave salvava a gravação mas
  não a usava, e a fase Vídeo dizia que faltavam todas as vozes. Agora a gravação vira a voz da fala na hora e só as
  falas sem voz contam como faltando.
- A primeira fala do roteiro não oferece mais "continua a anterior" (não há fala antes dela): ela abre a primeira
  cena.
- Um erro na fase Vozes fica na tela até você fechá-lo.
- O passo "Modelos de voz" agora se chama **Modelo de voz local** e explica que essa voz roda no seu computador,
  sem serviço de IA nem chave, de graça, e que o download (com o tamanho) acontece uma vez só.
- Na configuração inicial, as caixas de textos, imagens e vozes agora podem ficar desmarcadas.

## [0.1.0] — 2026-11-28

Primeira versão: escreva (ou gere) um roteiro e receba um vídeo animado (9:16 ou 16:9), com personagens,
cenários, vozes locais e grátis e legendas. App para Windows, macOS e Linux, e a linha de comando `gizzy`.
