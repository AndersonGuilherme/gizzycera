# Referência: o canal "E Se?" (YouTube) e o que ele ensina ao Gizzycera

Data: 2026-11-29 · Tipo: pesquisa (só leitura) · Vídeo de partida: <https://www.youtube.com/watch?v=WMBTO1gNuVg>

> **Como foi feita.** Não assisti aos vídeos. As fontes foram estas:
> - os metadados públicos da página do vídeo e do canal: título, descrição, capítulos, tags, duração, resoluções e lista de vídeos;
> - as capas (`maxresdefault.jpg`) de 9 vídeos e 2 Shorts;
> - as **folhas de prévia** (*storyboard*) do vídeo, que mostram um quadro a cada 5 s, nos tamanhos 160×90 e 320×180;
> - a página do curso que o próprio canal anuncia em todas as descrições (estudioanimado.tech).
>
> A legenda automática existe (`pt`, ASR), mas não consegui baixá-la: o YouTube devolveu o arquivo vazio e os sites de transcrição bloquearam. Comentários não foram lidos. O `yt-dlp` não está instalado e não foi instalado; nenhum vídeo foi baixado.
>
> Arquivos de referência (fora do repositório): `/tmp/claude-1000/-home-kraoolyh-dev-tchr/70b3beae-f592-4e9a-8ef4-f62b29e415e3/scratchpad/yt-ref/` (capas `th_*.jpg`, Shorts `short_*.jpg`, folhas `sb/L2_M*.jpg` e `sb/L3_M*.jpg`).
>
> **Segunda rodada (mesmo dia), com o yt-dlp.**
> - **O que foi feito:**
>   - baixei o `info.json` completo de 3 vídeos: o de partida, "velocidade DOBRASSE todo dia" (`aKL6HYK0mGs`) e "coragem DOBRASSE todo dia?" (`3DC__VI5eDs`);
>   - baixei **132 comentários** do vídeo de partida;
>   - baixei o storyboard completo dos 3 vídeos: 145 a 181 quadros de 320×180 por vídeo, um a cada ~5 s;
>   - montei folhas de contato com o tempo de cada quadro e olhei todas;
>   - medi as mudanças de plano entre quadros vizinhos.
>
>   Tudo isso está em `yt-ref/analise/<id>/` e `yt-ref/meta/`.
> - **Download do vídeo e do áudio: bloqueado.** O classificador de permissões negou, coerente com o pedido original de não baixar os vídeos. Por isso **não houve transcrição do áudio, nem medida de volume, de trilha ou do ritmo da narração**. A legenda automática também falhou: o YouTube devolveu HTTP 429.
> - **Para refazer com áudio:** com autorização explícita do usuário, a skill `assistir-video` (abaixo) faz isso em poucos comandos.

---

## 1. O canal

| Item | O que foi achado |
|---|---|
| **Nome** | **E Se?** (`@ESeocifial`, id `UCTT_AMU2eT7trAwYykyQDKA`) |
| **Descrição** | "Bem-vindo ao E Se? — onde cada dúvida se torna uma história. […] Aqui, cada pergunta abre uma porta para uma história animada." |
| **Nicho** | Ficção animada no formato "**E se…?**" (*what if*): um garoto comum ganha um poder que cresce de forma exponencial e a história leva a ideia até as últimas consequências. Público jovem e adolescente; a descrição tem chamada para Roblox. |
| **Protagonista fixo** | "**Gui**": cabeça redonda, careca com um topete preto, moletom amarelo, calça escura e tênis verde-água. O mesmo personagem está em todos os episódios: é uma série com mascote. |
| **Idioma** | Português do Brasil, com cenários brasileiros: placa "E.E. DO BAIRRO", calçadão de pedras portuguesas, R$, ônibus urbano. |
| **Formato** | Vídeos longos em **16:9 / 1080p**, de **8 a 20 min** (a maioria tem **12 a 15 min**). Também publica **Shorts 9:16** ("#ese #shorts #animação"). |
| **Volume** | 18 vídeos longos no total. Os 15 mais recentes saíram em cerca de 5 semanas (de "há 1 mês" a "há 1 dia"), ou seja, **2 a 3 longos por semana**, mais Shorts. É um canal novo, dos últimos 1 a 2 meses. |
| **Audiência** | **40,9 mil inscritos** (na página do canal em 29/11/2026). As visualizações estão muito acima dos inscritos: "reflexos SOBRE-HUMANOS" tem 1,8 mi; "força dobrasse" tem 1 mi; "velocidade DOBRASSE" tem 979 mil; "pulo DOBRASSE" tem 712 mil. O vídeo de partida tem 215 mil em 15 dias. Os Shorts têm de 38 a 121 mil. Isso sugere um alcance que vem do algoritmo (navegação e sugestões), não da base de inscritos. |
| **Vídeo de partida** | "E se sua sorte DOBRASSE a cada dia?". Tem 14:13 e foi publicado em 14/11/2026, na categoria Film & Animation. Tem 12 capítulos, com um dia da semana por bloco: "Segunda-feira: O dia clássico do azarado", "A moeda misteriosa", "Terça-feira: A sorte começa a dobrar", "Ao vivo na televisão", "O verdadeiro preço da sorte", "O desafio final do arco e flecha". No meio há um capítulo de patrocínio próprio ("Moletom no Roblox!") e no fim o anúncio do curso. |
| **Monetização extra** | 1) Grupo e moletom do Gui no Roblox. 2) O **curso "Estúdio Animado"** (estudioanimado.tech, R$ 197), anunciado na descrição e num bloco de cerca de 1 min no fim do vídeo, com QR code. |

### Lista de vídeos recentes (título · duração · visualizações)

- E se o seu pulo DOBRASSE todo dia? (Parte 2) · 13:41 · 33 mil (1 dia)
- E se sua coragem DOBRASSE todo dia? · 15:00 · 138 mil
- E se você ESCUTASSE pensamentos · 13:45 · 110 mil
- E se você acordasse todo dia com um poder DIFERENTE? · 14:35 · 321 mil
- E se sua velocidade DOBRASSE a cada dia? · 14:54 · 475 mil
- E se você fosse simplesmente imortal? · 14:58 · 233 mil
- E se sua sorte DOBRASSE a cada dia? · 14:13 · 215 mil
- E se você tivesse IA em 2004? · 12:01 · 400 mil
- E se sua beleza DOBRASSE todo dia? · 15:02 · 554 mil
- E se o seu pulo DOBRASSE todo dia? · 11:23 · 712 mil
- E se o seu QI DOBRASSE todo dia? O FIM do poder · 20:16 · 437 mil
- E se sua velocidade DOBRASSE todo dia? · 12:00 · 979 mil
- E se você tivesse reflexos SOBRE-HUMANOS? · 8:36 · 1,8 mi
- E se sua força dobrasse TODOS os dias? · 8:49 · 1 mi
- E se o seu QI dobrasse TODOS os dias? · 10:23 · 817 mil
- Shorts: "habilidade no FUTEBOL dobrasse" (38 mil), "DINHEIRO dobrasse a cada hora" (50 mil), "DOBRASSE de tamanho" (121 mil)

---

## 2. O estilo visual

### 2.1 Como os vídeos são feitos

A página do curso deles diz o processo com todas as letras. O curso é anunciado dentro do vídeo, então é a fonte mais forte que temos:

- "Construção, configuração e produção **3D**" e "Do plano ao **personagem 3D feito em código**".
- O 3D é gerado com o **Claude Code** dentro do VS Code ("Claude Pro ou superior, obrigatório").
- O render roda no computador ou é mandado para o **Kaggle** (nuvem).
- "as **vozes geradas com o Gemini**"; a demonstração mostra "voz: narrador grave" e "legenda palavra por palavra".
- Fluxo do curso: ideia → roteiro → voz → animação → thumb → publicação, com uma "fila de ideias" automatizada e revisão por agente.
- O curso também ensina um "Short de palitinho" em 2D, mas os episódios longos do canal são 3D.

As folhas de prévia confirmam:

- **Arte do vídeo:** **3D low-poly com sombreamento *toon***.
  - Os personagens são bonecos (cabeça-esfera grande, corpo simples) com **rosto 2D desenhado** sobre a esfera: olhos, sobrancelhas e boca trocados como textura.
  - Os cenários são montados com primitivas: casas, árvores de copa poligonal, ônibus, sala de aula, banheiro, cozinha, praça com fonte, fliperama, estúdio de TV, campo de arco e flecha com arquibancada.
  - Há uma camada de "filme" por cima, um granulado ou leve desbotado.
  - **Não é** 2D desenhado, **não é** palitinho, **não é** banco de imagens, **não é** imagem de IA estática.
- **Arte das capas:** são **imagens geradas por IA**, num estilo 2D de *cartoon* com contorno grosso, diferente do vídeo. É o mesmo Gui, porém "embelezado": expressões exageradas, luz dramática, dinheiro voando. O texto de código ilegível numa delas ("IA EM 2004") denuncia a geração por IA.

### 2.2 Como os personagens se mexem

- **Bonecos 3D (puppet)** com poses e animações simples: andar, sentar, apontar, levantar os braços, segurar objetos (bola, escova de dente, arco, celular, caixa de cereal).
- O **rosto troca de expressão por textura**: olhos arregalados, olhos fechados, sorriso de lado, suor, olhos brilhando.
- **Boca:** não dá para afirmar se há lip-sync de fonemas. Nas prévias aparecem bocas abertas e fechadas variando; o mais provável é uma boca simples abrindo com a amplitude do áudio.
- Muitos figurantes: sala de aula cheia, ônibus lotado, plateia na arquibancada e no auditório.

### 2.3 Quantidade de cenas e ritmo

- Nas folhas de 5 em 5 segundos, **quase todo quadro é um plano diferente**. A estimativa é de **um corte a cada 3 a 6 s**, ou seja, **150 a 250 planos em 14 min**.
- A linguagem é de **cinema e sitcom**:
  - plano geral de abertura de lugar;
  - plano médio de dois;
  - close de reação;
  - plano por cima do ombro (*over-the-shoulder*);
  - plano subjetivo (*POV*, a flecha saindo do arco);
  - plano de detalhe (*insert*: máquina de lavar, despertador, tela do fliperama);
  - plongée (a cabeça vista de cima na praça).
- **Estrutura do episódio:**
  1. **Abertura fria de cerca de 25 s**: uma montagem relâmpago dos melhores momentos do fim (quadra, auditório com "ACERTOU TODAS!", campo de arco e flecha "AO VIVO").
  2. **Cartela "E SE…?"**: texto amarelo em fundo azul-marinho, com a pergunta do episódio embaixo.
  3. **Rotina do "Dia 1"**: o garoto azarado (acordar, banheiro, café, ônibus, escola).
  4. **Gatilho**: a moeda.
  5. **Escalada dia a dia**: segunda a domingo, um capítulo por dia.
  6. **Clímax público**: TV ao vivo, competição.
  7. **Custo e dilema**: "o verdadeiro preço".
  8. **Desfecho**: "Como se livrar da moeda?".
  9. **Pergunta ao público e CTA.**
- A **escalada numérica** é o motor da história: 1x, 2x, 4x… ("DIA 1 → DIA 7", "19 km/h → 76 km/h → MACH 3", "1x → 1.000.000x").

### 2.3.1 Ritmo medido nos storyboards (segunda rodada)

| Vídeo | Duração | Mudanças de plano por minuto | Plano médio |
|---|---|---|---|
| sorte DOBRASSE (14/11) | 14:13 | **11,3** | **5,3 s** |
| coragem DOBRASSE (recente) | 15:00 | **11,0** | **5,4 s** |
| velocidade DOBRASSE (~1 mês) | 11:59 | 7,1 | 8,4 s |
| *Gizzycera: render "sneeze-kite" (mesmo método, um quadro a cada 5 s)* | 1:35 | *2,5* | *19 s* |

Como a medida funciona:
- conta a diferença média de cinza entre quadros vizinhos, com um quadro a cada 5 s;
- é um **limite inferior**: dois cortes no mesmo intervalo de 5 s contam como um. Movimento forte de câmera às vezes conta como corte;
- conferi nas folhas: a medida acompanha o que se vê.

O que os números mostram:
- **O canal acelerou o corte em um mês**: de cerca de 7 para cerca de 11 planos por minuto, com o plano real médio provavelmente **entre 3 e 5 s**.
- **Nosso render de exemplo corta cerca de 4 vezes menos.**

### 2.3.2 O que as folhas de contato mostram

**Gancho dos primeiros 15 s.** Há duas variantes:
1. Montagem relâmpago do clímax, depois a cartela "E SE…?" (vídeo da sorte).
2. Cena escura de medo, depois a cartela "E SE…? sua **CORAGEM** dobrasse a cada dia?". Nela já aparece a **barra "MEDO"** e, por cima, o **cartão do comentário do inscrito** que sugeriu o tema, com @, "6 dias atrás" e 42 curtidas (vídeo da coragem). Logo depois vem o "Dia 1".

**HUD persistente, de um tipo diferente por episódio**, sempre ligado ao "poder" do episódio:
- **Velocidade:** um **velocímetro** redondo no canto inferior esquerdo, mais uma tarja com a frase da escalada ("19 km/h · o mais lento da turma", depois "152 km/h · mais que um guepardo").
- **Coragem:** um **medidor "MEDO"** com coração e ícones de status num painel lateral.
- **Mapa e progresso:** um mapa esquemático em tela cheia ("O CAMINHO DO GUI · 27 m", com um X no obstáculo).
- **Cronômetro em cartão de celular:** "11,2 · 100 m".

**Cartela de dia** em tela cheia, que abre cada dia:
- "**DIA 1 / CORAGEM ×1**" até "**DIA 7 / CORAGEM ×128**";
- linha de batimento cardíaco e a barra MEDO caindo de cheia para 0%;
- fundo vinho com moldura de cantos.

**Inserts** (planos de detalhe):
- caderno com a conta "7 × 8 = 56";
- quadro-negro "LIÇÃO: PÁG. 48";
- **manchetes de jornal** em vários idiomas ("Fearless boy stops runaway truck");
- **cartão de vídeo viral** ("FOGUETINHO DE PIJAMA · 2.400.000 visualizações");
- celular com convite "DESAFIO FINAL · HOJE · AO VIVO";
- ícones de pictograma sobre o quadro (bonequinho, sino cortado).

**Elenco e lugares:**
- **Personagens:** Gui, mãe, amigos, colegas, diretor de escola, mafioso de chapéu, apresentador de TV, figurantes em fila.
- **Lugares:** quarto, banheiro, cozinha, sala, rua, ponto de ônibus, ônibus, escola, quadra, pista de atletismo com arquibancada, supermercado, fliperama e loja de pelúcia, praça noturna com fonte, estúdio de TV, campo de arco e flecha.
- Cada episódio tem **cerca de 15 a 25 ambientes**.

**Merchandising no meio do vídeo** (cerca de 7:40):
- cartela do **jogo próprio no Roblox** ("Double it!", com QR code);
- depois um **QR code persistente no canto** ("link na descrição ↓") durante as cenas seguintes.

**Fecho, nesta ordem:**
1. pergunta ao público em tela escura ("Se a sua velocidade dobrasse a cada dia, o que você ia fazer no lugar do Gui agora?");
2. **recapitulação da escalada** em cartõezinhos (DIA 4 · 10, 38, 76, 152);
3. "**INSPIRADO NAS SUGESTÕES DE**" com 3 comentários de inscritos;
4. anúncio do curso e do jogo, com QR codes;
5. tela final do YouTube ("OUTRO EPISÓDIO DO E SE?", inscreva-se, avatar do mascote).

### 2.4 Legendas

- Não há legenda do tipo "palavra por palavra" na tela o tempo todo: a maioria dos quadros não tem legenda queimada.
- Quando há, é **legenda de diálogo com rótulo de quem fala** ("**TURISTA:** É longe?", "TURISTA: Eu pego o ônibus 5?").
  - O nome vem em **amarelo maiúsculo** e a fala em branco, numa caixa escura semitransparente no **terço inferior**, centralizada.
  - Parece usada para personagens secundários e falas pontuais.
- Nos **Shorts**, o título fica em **texto grande no alto** ("E SE VOCÊ **DOBRASSE DE TAMANHO** A CADA DIA?"), em branco com as palavras-chave em amarelo e contorno.

### 2.5 Elementos que se repetem

- **Interfaces dentro da história (UI diegética):**
  - um programa de TV inventado ("O GRANDE PALPITE"): placar, selo "AO VIVO", **tarja de nome** ("GUILHERME TELL"), telão de quiz com alternativa "A", barras de equalizador em neon;
  - **tela de celular com app de banco** ("conta · SALDO DISPONÍVEL R$ 1,00 · rende 100% por hora", com gráfico);
  - **tela de fliperama** ("ESCOLHA SEU LUTADOR", "ROUND 1");
  - placas e faixas no cenário ("CLUBE DE ARCO E FLECHA", "E.E. DO BAIRRO", "5 - RO…" no ônibus).
- **Números grandes** como gancho (prêmio, velocidade, multiplicador).
- **Flashback em Polaroid**: foto inclinada com moldura branca e rótulo manuscrito ("SÁBADO", "HOJE!").
- **Cartões de comentário de inscritos**, com avatar, @ e texto ("E se… a sua sorte dobrasse a cada dia"): o canal mostra que a ideia veio do público.
- **Linha do tempo pelos dias da semana**, nos capítulos.
- **Encerramento**: cartela com logo do curso, QR code e "E SE O PRÓXIMO *viral* FOSSE SEU?". A **pergunta final** vem em sobreposição ("FICARIA COM ELA OU JOGARIA NA FONTE?").

### 2.6 Transições, música e efeitos sonoros

- **Transições:** quase tudo é **corte seco**. A cartela "E SE…?" serve de separador.
- **Música e efeitos:** não foi possível ouvir. Pelo gênero (auditório, confete, competição, rotina de comédia) é quase certo que haja **trilha contínua** e efeitos de comédia e de auditório (palmas, "ding", *whoosh*). **Isto é inferência, não constatação.**

### 2.7 Capas e títulos

- **Capa:**
  - **Comparação em tela dividida** (2 ou 3 painéis separados por uma faixa preta): **"DIA 1 | DIA 7"**, "1x | 1.000.000x", "19 KM/H | 76 KM/H | MACH 3", "DIA 1 | DIA 7 | DIA 30";
  - à esquerda, o "antes" ruim: chuva, suor, raiva, espinhas, cocô no tênis;
  - à direita, o "depois" épico: estádio, dinheiro, aura elétrica, avião supersônico;
  - texto **enorme, branco, com contorno preto**, de 1 a 3 palavras ou um número; o personagem ocupa o centro de cada painel;
  - quando não divide, um número sozinho ("0.0001s") ou um conceito ("IA EM 2004"), com linhas de velocidade.
- **Título:**
  - **"E se [você / o seu / a sua] [ATRIBUTO EM MAIÚSCULAS] DOBRASSE [a cada dia / todo dia]?"**;
  - variações: "E se você tivesse [X] em [ano]?", "E se você fosse simplesmente [X]?", "(Parte 2)", "O FIM do poder";
  - o verbo ou o atributo vai em CAIXA ALTA para dar ênfase.
- **Descrição:**
  - uma sinopse com gancho ("Mas será que tanta sorte assim não cobra um preço alto demais? Assista até o final");
  - os links de monetização;
  - os capítulos;
  - uma pergunta para os comentários;
  - 3 hashtags.
- **Tags:** variações da pergunta, mais "animação", "historinhas de animação", "o que aconteceria se" e o nome do mascote.

---

## 3. A voz

**Palpite: o TTS do Google Gemini** (a família *Gemini TTS*, com várias vozes, uma por personagem, e um narrador de voz grave). **Confiança: média.**

Evidências:

1. **A mais forte:** o curso do próprio canal (estudioanimado.tech) diz "as vozes geradas com o Gemini" no módulo do episódio 3D. A demonstração mostra "voz: narrador grave" e "sincronia: palavra a palavra". O curso é anunciado dentro do vídeo e em todas as descrições, e a página diz "a gente cria vídeos animados com IA que passam de 3 milhões de views por semana", o que bate com a soma das visualizações do canal.
2. A descrição e os créditos dos vídeos **não citam** nenhuma ferramenta de voz.
3. Não encontrei listas do tipo "que voz o canal X usa" para este canal: ele é novo e pequeno em inscritos. Comentários não foram lidos.
4. **ElevenLabs** (Adam, Brian etc.): **nenhuma evidência**. Não descarto, mas a única fonte direta aponta para o Gemini. **Narrador humano**: improvável, dado o volume de 2 a 3 episódios de 14 min por semana e o discurso "vídeo com IA, sem aparecer".
5. **Comentários** (132 lidos, segunda rodada). Ninguém nomeia a voz. Dois comentários tratam o canal como feito com IA e Claude:
   - "Vc faz tudo com claude?"
   - "to fazendo um canal dark tmb, só q com o claude. Essa IA que te patrocina, faz voz de personagem tmb?"
   
   Isso reforça a voz sintética, mas não identifica o serviço. O resto são pedidos de tema ("E se…"), quase todos de crianças e adolescentes ("me coloca de irmã do Gui"). Também aparecem canais do mesmo nicho citados pelo público: "Teco Azarado" e "Quase Possível".
6. **Sem o áudio** (download bloqueado), não medi palavras por segundo, faixa de tom nem pausas, nem comparei com as vozes Qwen e Kokoro de `~/giz/galeria/vozes/`. A skill `assistir-video` já tem o script pronto para isso: o `transcrever.mjs` foi testado numa voz Kokoro da galeria e deu 3,4 palavras/s.
7. **Não sei dizer qual voz exata do Gemini.** O Gemini TTS tem vozes com nomes como Charon, Orus, Fenrir, Puck e Kore. Isso só se confirma ouvindo.

O que isso significa para nós: o Gizzycera **não tem** o Gemini como provedor de voz; ele só usa o Gemini para texto e imagem. A qualidade de narrador "grave e expressivo" em pt-BR é alcançável com o ElevenLabs (pago) e, em parte, com o Qwen3-TTS 1.7B usando `style`.

---

## 3.1 Terceira rodada: com vídeo e áudio (autorizada pelo usuário em 2026-11-29)

Baixamos cópias privadas (vídeo ≤480p e áudio) de WMBTO1gNuVg, 3DC__VI5eDs e aKL6HYK0mGs. Elas foram analisadas com a skill `assistir-video` e **apagadas** em seguida; só os quadros e as folhas ficaram no scratchpad.

**Ritmo de cortes.** Amostra de 1 quadro a cada 2 s. Conferimos nas folhas que são cortes de verdade, e não movimento de câmera.

| Vídeo | Trocas/min | Plano médio |
|---|---|---|
| WMBTO1gNuVg (sorte, recente) | 24,5 | 2,4 s |
| 3DC__VI5eDs (coragem) | 22,4 | 2,7 s |
| aKL6HYK0mGs (velocidade, antigo) | 9,6 | 6,2 s |
| Nosso "O Atchim do Fofo" v3 | ~2,5 | ~19 s |

O storyboard, com 1 quadro a cada 5 s, subestimava o ritmo. Nos episódios recentes, o plano troca a cada ~2,5 s. A sequência típica é:
- plano geral, depois close no rosto, depois **inserto de objeto** (ovo na frigideira, torradeira, lixeira, moeda na mesa);
- também aparecem câmera **por cima do ombro**, **plongée** e reações curtas.

**Estrutura vista no vídeo**
- **Gancho antes da vinheta.** De 25 s (episódio recente) a mais de 2 min (episódio antigo) de história antes da cartela "E SE…?".
- **Telas dentro da história.** Grupo de vizinhos no celular com vídeo viral, mensagem "OLHA O SEU FILHO!!", cartela "LENDÁRIO / nível máximo".
- **Anúncio do próprio curso no meio**, imitando um anúncio com "Pular em 5…".
- **Quase nenhuma legenda queimada** na tela.
- **Muitos figurantes** em todo cenário: ônibus cheio, quadra, mercado, rua.
- **Cenários brasileiros do dia a dia**: padaria, casa geminada, ônibus, quadra da escola.

**Áudio e voz.** Trechos de 2 min (2:00–4:00) transcritos com o Whisper local.

| Fonte | Palavras/s (só na fala) | Pausas em 2 min | Silêncios ≤ −35 dB |
|---|---|---|---|
| WMBTO1gNuVg | 2,42 | 37 (média 1,2 s) | 3 no episódio todo |
| 3DC__VI5eDs | 2,27 | 24 (média 2,2 s) | 49 |
| aKL6HYK0mGs | 2,19 | 19 (média 2,8 s) | 7 |
| Nosso Atchim pt-BR (Qwen v2) | **1,20** | 20 (média 1,0 s) | 33 em 101 s |

- **Não é narração pura.** É diálogo entre vários personagens (mãe, crianças, primo, ladrão), em falas curtas de 3 a 8 palavras, alternado com um narrador.
- **Há trilha contínua** em pelo menos dois episódios: o áudio quase nunca chega ao silêncio. O nosso vídeo tem silêncio de verdade entre as falas.
- **A nossa fala tem quase metade da velocidade da deles.** O "Ventoooo…" alongado de propósito puxa a nossa média para baixo, mas mesmo descontando ele a diferença continua grande. É o "arrastado" que o usuário apontou, agora medido.
- **Qual TTS.** O áudio é compatível com um TTS que tem várias vozes por personagem, como o Gemini TTS multi-speaker. Ouvir não identifica o serviço, então a **confiança continua média**; a evidência forte segue sendo o curso.

**O que muda nas ideias da seção 5**
- **Ritmo da voz** vira prioridade: falas curtas, cerca de 2,2 palavras/s e pausas curtas dentro de um diálogo.
- **Trilha de fundo** com volume que baixa sozinho quando alguém fala.
- **Planos com nome** (geral, close, inserto, ombro) e um ritmo "TV" de 2 a 3 s por plano no formato longo. Os insertos de objeto agora são possíveis com a biblioteca de objetos.
- **Gancho antes da vinheta.**
- **Telas de celular e mensagens** prontas para usar.
- **Figurantes** em quantidade.

---

## 4. Comparação com o Gizzycera

Base: `README.md`, `docs/superpowers/specs/2026-11-28-living-scenes-design.md`, `core/README.md` e `site/catalog/catalog.json`, que tem 111 itens: 28 personagens, 26 objetos, 20 fundos, 16 cenas prontas, 8 criaturas, 7 efeitos e 6 animais.

**Diferença de base, de propósito:** eles fazem **3D low-poly** gerado por código a cada episódio. O Gizzycera faz **2D vetorial em estilo giz**, com um motor fixo e biblioteca própria. A spec *living scenes* põe **"3D, fotográfico ou estilo IA" como não-objetivo**. Portanto não vamos *copiar o visual*; a pergunta útil é se dá para fazer **o mesmo formato** ("E se…?", escalada, episódio de série com mascote) no nosso estilo.

| Aspecto | Dá para fazer hoje? | Comentário |
|---|---|---|
| Formato "E se…?" de 10 a 15 min em 16:9, e Shorts 9:16 | **Sim** | Projeto `story` em 16:9 ou 9:16; `chapters`; o exemplo do README já se chama "E se a internet parasse por 24 horas?". |
| Mascote fixo reaproveitado em todos os episódios | **Sim** | Elenco personalizável (`cast/<id>.json`, rig `gizzy`, cores, cabelo, roupa, voz). |
| Expressões exageradas e reações | **Sim** | 10 expressões, 10 poses, `reaction` de quem ouve, `beats` no meio da fala. |
| Lip-sync | **Sim, melhor que o deles** | Visemas a partir dos fonemas (espeak-ng) e Whisper. |
| Narrador mais diálogos com vozes diferentes | **Sim** | Uma voz por personagem (Qwen, Kokoro, ElevenLabs, Fish ou gravação). |
| Voz de narrador "grave", expressiva, em pt-BR | **Em parte** | ElevenLabs e Fish resolvem. O Qwen tem leve sotaque (limitação conhecida). Não há Gemini TTS. |
| Escalada numérica na tela (DIA 1, 2x, 76 km/h) | **Em parte** | `highlight` (texto grande) e `hud` (campos e barra) servem. Faltam um contador que **rola de um número ao outro** e uma cartela de "DIA N" pronta. |
| Lugares do dia a dia brasileiro | **Em parte** | Há `room`, `street`, `classroom`, `office`, `city-night`, `village`. Faltam **banheiro, cozinha, ônibus por dentro, ponto de ônibus, quadra, estádio ou arquibancada, estúdio de TV ou auditório, fliperama, praça com fonte**. Dá para gerar fundo por IA (`background.generate`), mas sai fora do estilo giz. |
| Figurantes e multidão (classe cheia, plateia, ônibus lotado) | **Não** | Máximo de 2 personagens em 9:16 e 3 em 16:9. Não existe camada de figurantes humanos (só animais `extras`). |
| Linguagem de câmera (close, por cima do ombro, POV, detalhe, plongée) | **Em parte** | Há `still`, `zoom-in/out`, `pan`, `follow` e `shake`, e um enquadramento `from/to` arbitrário. Faltam **planos com nome** relativos ao personagem ("close no rosto de X", "por cima do ombro de X para Y") e os planos de detalhe de um objeto. |
| Ritmo de corte de 3 a 6 s | **Em parte** | Cada fala pode abrir uma `scene` nova, e os `beats` trocam a câmera no meio da fala. Mas o roteiro precisa declarar cada corte à mão, e não há uma regra de ritmo que corte sozinha. |
| Interfaces dentro da história (TV ao vivo, celular com app, fliperama, tarja de nome) | **Em parte** | Há `hud`, `highlight`, cenas de aula (`card`, `table`, `chart`, `terminal`) e o objeto `tv`/`phone`/`laptop` com `lit`. Faltam **tela de celular em tela cheia** com UI configurável, **tarja de nome** e **selo "AO VIVO"**. |
| Abertura fria (montagem do fim) e cartela de título | **Em parte** | Dá para escrever à mão, repetindo cenas. Não há "reusar trechos de falas posteriores como teaser" nem uma cena-cartela pronta (existe `title` só em `lesson`). |
| Flashback em Polaroid e cartões de comentário de inscritos | **Não** | Não existe cena de "foto/print" nem de "comentário". |
| Legenda de diálogo com rótulo de quem fala | **Não** (há `words` e `blocks`) | O SRT já traz o nome de quem fala, mas a legenda queimada não mostra rótulo. |
| Trilha musical de fundo | **Não** | Só há efeitos sonoros (`pop`, `whoosh`, `ding`, `error`, `success`, `tick`). Não há faixa de música com *ducking* (abaixar sob a voz). |
| Efeitos de comédia e auditório (palmas, "uuuh", plateia) | **Não** | O conjunto de efeitos é de aula. |
| Capa (split "DIA 1 / DIA 7") e fórmulas de título | **Não** no core | Só o motor antigo tem capas de curso por arquivo. Falta um gerador de capa a partir de quadros do próprio vídeo. |
| Roteiro por IA no formato "E se…?" de 12 a 15 min | **Em parte** | Já existe "Gerar com IA" (Claude, GPT ou Gemini), mas o guia não conhece essa fórmula. Episódios longos exigem roteiro por capítulos. |
| Volume: 2 a 3 episódios de 14 min por semana | **Em parte** | O Qwen na CPU leva cerca de 4 s de máquina por 1 s de fala, ou seja, cerca de 1 h de voz por episódio de 14 min (cerca de 30 min na GPU). Dá conta, mas falta uma fila de produção de série. |
| Bloco de patrocínio, CTA final com QR | **Em parte** | `highlight` e `card` servem para texto. Não há cena de CTA com QR code. |

### Lacunas, por impacto

1. **Trilha musical com *ducking*.** É o maior ganho de retenção por esforço: um vídeo de 14 min sem música parece "aula". Não existe hoje.
2. **Gramática de planos e ritmo de corte**: planos com nome, cortes automáticos, *inserts*. É o que faz o vídeo deles parecer "desenho de TV". Sem isso, 14 min de cenário fixo com zoom cansam.
3. **Figurantes e multidão.** Escola, ônibus, plateia e TV são o coração do nicho "garoto comum + poder". O limite de 2 ou 3 personagens impede as cenas de clímax público.
4. **Kit de cenas "série E se…"**: escalada numérica animada (contador e cartela "DIA N"), abertura fria, cartela de título, flashback, pergunta final. É o esqueleto do formato.
5. **Cenários do cotidiano brasileiro**: banheiro, cozinha, ônibus, quadra, auditório de TV, praça.
6. **UI diegética**: celular em tela cheia, tarja de nome com "AO VIVO", tela de jogo.
7. **Capas e títulos**: o "pacote" decide o clique; hoje ele fica fora do app.
8. **Guia da IA para o formato longo e serializado**, com bíblia do mascote e continuidade entre episódios.
9. **Legenda de diálogo com rótulo e efeitos de comédia.**
10. **Provedor Gemini TTS**: é opcional; o ElevenLabs já cobre a qualidade.

**Veredito:** **em parte, sim.** Com o que existe hoje dá para fazer um episódio "E se…?" honesto, com mascote, narrador, diálogos, lip-sync, capítulos, texto grande e HUD. Mas ele sairia mais estático e mais "aula" do que o deles. As três lacunas que mais pesam para chegar perto da **experiência** (não do visual 3D) são **música, planos e cortes, e multidão**.

---

## 5. Ideias para o Gizzycera

Inspiradas em **técnicas e formatos**. Nada de copiar o Gui, o nome "E Se?", o programa "O Grande Palpite", as capas deles ou os enredos específicos: o mascote, os cenários e os programas fictícios são criação nossa. "E se…?" é uma fórmula genérica de título, de uso comum.

Esforço: **P** (até uns dias), **M** (uma a duas semanas), **G** (mais que isso).

| # | Ideia | Por que ajuda | Esforço |
|---|---|---|---|
| 1 | **Trilha musical com *ducking***. `project.music` com faixas por capítulo ou cena (`music: { track, volume }`), uma biblioteca pequena de faixas **livres de direitos** (CC0 ou feitas para o projeto) por clima (comédia, tensão, épico, triste), queda automática de volume sob as falas e *fade* nas trocas de cena. | É o maior salto de "vídeo de canal" por esforço, e os episódios longos dependem de ritmo sonoro. | M |
| 2 | **Planos com nome** na `camera`: `shot: "wide" \| "two-shot" \| "medium" \| "close-up" \| "over-shoulder" \| "insert"` com `target` (personagem ou objeto) e `from`/`to` calculados pelo motor a partir da planta do fundo (`BackdropLayout`) e da posição das cabeças. Inclui os mesmos limites de segurança W5. | O roteirista e a IA pensam em planos, não em coordenadas. É o que dá "cara de desenho de TV". | M |
| 3 | **Regra de ritmo ("cortar a cada N s")**. Uma opção `pacing: "calm" \| "tv" \| "fast"`: falas longas ganham cortes automáticos (mudança de plano: geral → close de quem fala → reação de quem ouve) sem o roteiro declarar cada um. O `check` avisa quando um plano dura mais de X s. | 14 min de plano fixo derrubam a retenção. A cadência deles é de 3 a 6 s por plano. | M |
| 4 | **Figurantes e multidão** num plano de fundo de cena: `crowd: { preset: "classroom" \| "audience" \| "bus" \| "street", density }`, desenhados mais simples e menores (silhuetas em giz, cores da paleta), com ciclos sutis (palmas, cabeça mexendo), sem contar no limite de 2 ou 3 personagens. | Destrava as cenas de escola, ônibus e plateia, que são o clímax do formato "poder exponencial". | G |
| 5a | **Instrumentos de HUD persistentes** (visto nos 3 episódios): `hud.widget` = `gauge` (mostrador redondo), `meter` (barra com ícone, como "MEDO"), `stopwatch` (cartão de cronômetro) e `progress-map` (trajeto esquemático com marcador), mais uma **tarja de status** ("19 km/h · o mais lento da turma"). Tudo animando entre valores quando a cena é redeclarada. Ampliam o `hud` que já existe. | O "poder" vira um indicador fixo na tela, e quem assiste acompanha a escalada sem narração. | M |
| 5 | **Cena `counter` (escalada numérica)**: um número que rola de A a B (`1x → 2x → 4x`, `19 → 76 km/h`), com unidade, rótulo ("DIA 3") e efeito `pop`. Mais uma **cartela `day-card`** ("SEGUNDA-FEIRA · DIA 1") para abrir capítulos. Funciona em `scenario` como camada, como o `highlight`. | O gancho do nicho é a progressão visível, e hoje só há texto estático. | P |
| 6 | **Modelo de projeto "E se…? em série"** no assistente de Novo projeto. Estrutura pronta de capítulos: abertura fria → cartela → Dia 1 (vida normal) → gatilho → escalada dia a dia → clímax público → custo/dilema → desfecho → pergunta ao público. Durações-alvo por bloco, para 60 s (Short) ou 12 a 15 min (longo). | Leva a fórmula que funciona para quem não sabe estruturar, e dá à IA um esqueleto para preencher. | P |
| 7 | **Guia da IA para roteiro de formato "E se…?"**. Adicionar ao guia de formato usado pelo GenerateScript/ReviseScript: a regra da escalada (dobra a cada dia, com números concretos); "o poder sempre cobra um preço"; uma cena pública de clímax; 1 piada visual por capítulo; uma frase de gancho a cada 60 a 90 s ("mas ele não sabia que…"); o fecho com pergunta ao público. Mais uma **bíblia do mascote** (`series.md`: personalidade, bordões, família, escola) que vai junto em todo episódio para manter a continuidade. | Roteiro bom é o que sustenta 14 min. A IA precisa da fórmula e da memória da série. | P |
| 8 | **Abertura fria automática (teaser)**: `coldOpen: { fromLines: ["087","112","140"], seconds: 20 }` monta uma prévia com trechos de falas posteriores (sem áudio de fala, com música e efeitos) antes da cartela de título. | Prende nos primeiros 30 s mostrando a promessa do fim; hoje isso exige duplicar cenas à mão. | M |
| 9 | **Cenas de UI diegética**: `phone` (celular em tela cheia com um app genérico configurável: saldo, mensagem, notificação, gráfico subindo), `broadcast` (tarja de nome, selo "AO VIVO", placar de programa de TV inventado), `arcade` (tela de jogo genérica). Tudo no traço giz, com textos validados pelo `check` de área segura. | Números e mensagens contados "por dentro" da história são mais claros e engraçados que a narração. | M |
| 10 | **Novos fundos e cenas prontas do cotidiano brasileiro**: `bathroom`, `kitchen`, `bus-interior`, `bus-stop`, `sports-court`, `stadium-stands`, `tv-studio`, `town-square` (calçadão e fonte), `arcade`, mais as cenas prontas correspondentes (manhã, noite). Tudo na planta `BackdropLayout`, que vale nas duas proporções. | É onde a vida do personagem acontece. Hoje faltam os lugares de rotina, e a geração por IA quebra o estilo. | G |
| 11 | **Legenda `dialogue`**: nome de quem fala em destaque e a fala embaixo, numa faixa no terço inferior, aplicável só a falas marcadas (`caption: "dialogue"`) ou só a personagens secundários. O nome já existe no SRT. | Deixa claro quem fala em cenas com muita gente e quando a boca está fora do plano (close no ouvinte, plano por cima do ombro). | P |
| 12 | **Pacote de efeitos sonoros de comédia e auditório**: palmas, "uuuh" de plateia, risada curta, gongo, boing, moeda, notificação, buzina de ônibus, corrida. Tudo de origem livre, com volume normalizado e o mesmo esquema de `sfx` e `beats`. | Os efeitos marcam as piadas e as viradas, e o conjunto atual é de aula. | P |
| 13 | **Gerador de capa no app**: o modelo "comparação" (2 ou 3 painéis lado a lado separados por faixa escura, com rótulo grande de contorno grosso, por exemplo "DIA 1 / DIA 7") usando **quadros do próprio vídeo** (`renderStill` de falas escolhidas) com zoom no personagem, mais o modelo "número sozinho". Exporta 1280×720 e checa a legibilidade do texto em tamanho miniatura. | Fecha o ciclo "ideia → vídeo → publicação" dentro do app, coerente com o estilo (sem IA de imagem). | M |
| 14 | **Assistente de título, descrição e capítulos**: gerar 5 títulos pelas fórmulas ("E se [você/seu] [ATRIBUTO] [verbo de escalada] [ritmo]?", "E se você tivesse [X] em [ano]?", "… (Parte 2)"), uma descrição com sinopse e gancho, os **capítulos com tempos reais** (já sabemos o tempo de cada fala), a pergunta para comentários e as hashtags. Liga com o `npm run youtube`, que já envia capítulos. | Os capítulos com tempo exato saem de graça do motor, e o resto é texto barato de IA. | P |
| 14a | **Ciclo de ideias do público**: uma cena `viewer-comment` (cartão de comentário genérico, sem o visual do YouTube: avatar de iniciais, @, texto, curtidas) para a **abertura** ("a ideia de hoje veio de…") e para o **fecho** ("inspirado nas sugestões de"), mais um **fecho de recapitulação** (os valores da escalada lado a lado) com a pergunta ao público. Os nomes e textos vêm do roteiro, com consentimento de quem comentou. | Puxa comentários, e cada comentário vira pauta. O canal fecha esse ciclo em todo episódio. | P |
| 15 | **Vozes: "narrador grave" e opção Gemini TTS**. Um preset de narrador (Qwen 1.7B com `style` "narrador grave, calmo, com suspense contido", `linePause` menor) e, como provedor pago opcional, o **Gemini TTS** (já temos a chave do Gemini para texto e imagem), com a mesma tela de custo e confirmação. | Narrador forte é metade do formato. O Gemini é barato, tem multivozes e é o que o nicho usa. | M |

### Prioridade sugerida

- **Meta medida para o ritmo (#3):** o canal está em cerca de 11 mudanças de plano por minuto, com plano médio de 5 s ou menos. Nosso exemplo está em 2,5 por minuto e 19 s. Um preset `pacing: "tv"` deveria mirar **8 a 12 planos por minuto**.
- **Rodada rápida** (alto impacto, baixo custo): **#5 (contador e cartela de dia), #14a (ciclo de ideias do público), #6 (modelo de série), #7 (guia da IA), #11 (legenda de diálogo), #12 (efeitos de comédia), #14 (títulos e capítulos)**.
- **Rodada estrutural:** **#1 (música)**, **#2 e #3 (planos e ritmo)**, **#9 (UI diegética)**.
- **Biblioteca:** **#10 (fundos do cotidiano)** e **#4 (multidão)**, junto com a fase 2 da spec *living scenes*: os ~80 objetos já incluem casa e escola.

### Cuidados

- **Propriedade intelectual:** mascote, programas de TV, apps e placas sempre inventados por nós; nada de topete com moletom amarelo nem nomes do canal. A fórmula de título "E se…?" é genérica; a capa em tela dividida é uma convenção do YouTube, não um ativo do canal.
- **Segurança de movimento (W5):** o ritmo de corte rápido (#3) e os planos (#2) precisam respeitar os mesmos limites. Corte seco não é flash, mas sequências de cortes muito rápidos com mudança forte de luz devem passar pelo `qa flashes`.
- **Música:** usar apenas faixas com licença clara, e registrar a origem de cada uma, como já fazemos com os modelos de voz.

---

## Apêndice: como repetir esta análise

A skill local **`assistir-video`** fica em `~/.claude/skills/assistir-video/` (fora do repositório). Os scripts dela:

| Script | O que faz | Sem baixar mídia? |
|---|---|---|
| `baixar.sh` | metadados, até 200 comentários, capa e legenda automática; com `--midia`, também o vídeo (≤480p, sem áudio) e o áudio | sim, sem `--midia` (a mídia só com autorização do usuário) |
| `storyboard.mjs` | storyboard do YouTube: quadros com tempo, folhas de contato e mudanças de plano | sim |
| `frames.sh` | a partir de um vídeo local: quadros a cada N s, WAV de 16 kHz e silêncios, com o ffmpeg enxuto do Remotion | não (precisa da mídia) |
| `folhas.mjs` | folhas de contato, cortes por minuto e plano médio | não (precisa da mídia) |
| `transcrever.mjs` | Whisper local do Gizzycera: palavras com tempo, palavras por segundo e pausas | não (precisa da mídia) |

Regra: estudar a técnica, nunca copiar o conteúdo.
