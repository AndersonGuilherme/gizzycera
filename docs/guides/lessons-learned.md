# Lições aprendidas (atualizado a cada aula)

> Estas lições também estão no livro de lições do app (`core/knowledge/lessons.json`, com os tipos `course` e
> todos), que o gerador de roteiros lê. Uma lição nova entra lá com `gizzy learn add` ou `gizzy learn retro`.

Toda aula nova começa lendo este arquivo. Cada item veio de um problema real, medido ou apontado na revisão humana.

## Ritmo e didática
1. **Código precisa de tempo de leitura** (revisão, aula 01). O motor já cria a pausa "Leia o código" sozinho quando
   uma cena de código nova aparece (~0,35 s/linha, 4–9 s). Não narre por cima; a fala seguinte traz a consequência.
   Se o mesmo arquivo reaparece logo depois, use `read: 2` ou `read: 3` (o aluno acabou de ler).
2. **Duração: 5 a 7 minutos.** As aulas 02–04 ficaram entre 3 e 4 min por falta de profundidade, não por ritmo.
   Mire em 700–950 palavras de fala + pausas. Profundidade = um segundo exemplo, um contraexemplo, um caso de borda,
   uma pergunta difícil do Téo — nunca enchimento.
3. **Uma descoberta a cada 10–20 s** (troca de cena, revelação, teste falhando/passando). Mediana medida: 8–14 s.
4. **Variar o gancho.** Nas aulas 01–04 todo gancho foi "um bug/incidente". Alterne com: uma pergunta polêmica, um
   desafio ("qual dessas duas classes é melhor?"), um número surpreendente, uma decisão de produto, um "e se…".
5. **Mistério fechado explicitamente** no fim ("agora os três mil e-mails fazem sentido").

## Voz (Qwen3-TTS + ouvido automático)
6. **Perguntas de sim/não**: confira com `scripts/pitch-check.ts` se a voz sobe o tom no fim. Se cair, o motor pode
   elevar o final por PSOLA (`QRISE_YN=10 QRISE_WH=3`). Mesmo assim, **ajude pelo texto**: perguntas curtas, com a palavra-chave no fim
   ("Tudo isso num método só?"), ou com marcador ("Será que…?", "…, né?", "E se…?"). Evite pergunta longa com
   vírgulas no meio.
7. **Palavras em inglês**: prefira o termo em português quando existir. Se precisar do inglês, use `say` com a grafia
   que soa certo, ou confira no laboratório (`scripts/lexicon-lab.ts`). Já testado: "e-mail(s)" fica melhor ESCRITO
   NORMAL; "OrderService" → "órder sérvis"; "checkout" → "chéquiaute".
8. **Nomes de código na fala** (`method.price`, `dryRun`): fale em português no `say` ("o preço do método",
   "dry run") e deixe o nome técnico na legenda/tela.
9. **Números**: escreva por extenso na fala ("duzentos e dez reais"); na tela, use dígitos.
10. **Controle de qualidade** de toda aula: `node scripts/asr-check.ts <aula>` (erro de palavras e perguntas
    percebidas) e `node scripts/pitch-check.ts <aula>` (subida do tom nas perguntas).

## Técnica
11. Tudo que aparece em terminal na tela vem de uma execução real (copie a saída).
12. Regra de negócio usada no raciocínio é dita e escrita no código (ex.: frete grátis sobre o subtotal).
13. Em zsh, lista de ids em variável precisa de `${=VAR}` para virar argumentos separados.

## Do lote das aulas 05–24 (2026-11-19)
14. **Medir antes de corrigir.** O ouvido automático inflava o erro em ~3 pontos: números falados × dígitos
    ("trinta e cinco reais" × "R$ 35") e grafias fonéticas do `say`. Agora a referência é a legenda e números
    são normalizados. Mesma aula 07, mesmo áudio: 9,2% → 5,8%.
15. **Erro que importa é o que se repete entre aulas** (`scripts/asr-aggregate.ts`). Corrigidos pelo laboratório:
    "checkout" → "chéc-áuti" (a grafia antiga "chéquiaute" ERA o problema), "SOLID" → "sólidi",
    "Postgres" → "pôust grés". Não são defeito: "olha"→"olhe" (Whisper), "frete", "pera aí", "Pix" (acaso de contexto).
16. **Grafia fonética não é sempre melhor.** "imêius", "cômites", "chéquiaute" pioraram palavras que saíam certas
    escritas normalmente. Teste no laboratório antes de colocar no dicionário ou no `say`.
17. **Renumeração com busca-e-troca é perigosa**: trocou ids de nós de um grafo (aula 12) e quebrou o render. O
    build agora valida setas do grafo; e destaques de código que não acham linha devem ser conferidos.
18. **Caractere invisível** (espaço inseparável depois de "R$") não casa com destaque escrito como `u00a0`.
19. **Tabela longa** (8+ linhas) estourava o painel: a cena agora encolhe as linhas para caber.
20. **Duração**: com a regra dos 700–950 palavras, todas as aulas 05–24 ficaram entre 5:13 e 7:08.

## Do curso "IA para Criar Software de Verdade" (2026-11-19)
21. **Siglas soltas no meio da frase embolam** ("Hoje a IA planeja" virou "Ouja aí a planeja"). Ponha a forma falada
    no `pronuncia.json` do curso ("IA" → "inteligência artificial"). Cuidado: o dicionário ignora maiúsculas, então
    "IA" também casa com o verbo "ia" ("não ia pro ar") — reescreva essas frases.
22. **Tabela: `columns` são só as colunas das células.** A coluna do `label` não tem cabeçalho; um nome a mais
    desloca todos os títulos.
23. **Grafo: nós alinhados na vertical e próximos escondem a seta** (só a ponta aparece). Prefira vizinhos à
    esquerda/direita ou na diagonal do nó central.
24. **Pergunta com palavra-chave no meio perde a entonação.** "Então a IA não serve?" saiu como afirmação;
    "Será que…?" e "…, é isso?" ajudam, mas ainda falham às vezes — confira no `asr-check`.

25. **Gere cada fala inteira, nunca frase a frase.** Gerar cada frase (ou cada trecho entre `<pausa>`) separadamente e colar deixa entonação de fim de frase no meio da fala — soa picotado, "bêbado". Agora o motor gera a fala de uma vez (temperatura 0.7), e `<pausa>` não insere mais silêncio: o ritmo vem da pontuação. Quer uma pausa? Termine a frase com ponto ou use vírgula.

26. **Personagens contidos: gesto forte só em pico de emoção.** Trocar de pose a cada fala, mão pro alto em toda pergunta e cara de euforia por nada deixam a Lia e o Téo "animados demais", sem sentido. Padrão: `explain`/`point`/`think`/`neutral` e expressão `happy`/`neutral`/`thinking`. `surprised`, `concerned` e `confused` só quando a fala pede. `celebrate` e `excited` quase nunca. No motor, `raise` virou mão na altura do ombro ("peraí"), `celebrate` abre os braços sem erguer, e a transição entre poses não tem mais quique de mola.

27. **Abertura silenciosa de 1,5 s.** Quando a primeira fala começa colada no play, a pessoa perde o começo. O build agora abre a primeira cena 1,5 s antes da primeira fala (`LEAD_IN_SEC`, pode mudar por variável de ambiente). As legendas e o `legendas.srt` acompanham o deslocamento.

28. **Sotaque brasileiro vem da instrução de estilo.** As vozes do Qwen3-TTS não são nativas de português, e `language: portuguese` não diferencia Brasil de Portugal: sem instrução, a fala puxa para o português de Portugal. No modelo 1.7B, começar o estilo com "Fale em português do Brasil, com sotaque brasileiro de São Paulo, ..." deixa a fala brasileira e natural (comparado de ouvido com 3 alternativas, inclusive instruções em inglês). Virou o padrão do `npm run setup`.

29. **"Arrastado" vem do que está em volta das palavras, não só da velocidade.** No "O Atchim do Fofo" v4 a voz já falava 2,6 palavras por segundo falado, mais rápido que o canal de referência (2,2 a 2,4), e mesmo assim o vídeo soava arrastado. O tempo estava em três lugares:
    - **pausas de 0,6 a 0,9 s entre falas**: o canal responde em ~0,3 s. Com `audience`, a pausa base agora é 0,2 s (geral) ou 0,25 s (infantil);
    - **reticências de efeito**, que fazem a voz hesitar: num projeto com `audience`, elas não pedem mais hesitação;
    - **falas escritas como narração**: elas ficam melhores como troca curta e direta entre os personagens.

    Depois de cada render, meça a velocidade da fala, as pausas entre falas e as palavras por segundo do vídeo inteiro. O ritmo de quem assiste também vem da imagem e do som: cortes a cada 2 ou 3 s e trilha contínua.
