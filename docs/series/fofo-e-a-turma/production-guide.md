# Guia de produção

Este guia descreve como o motor (Gizzycera, em `core/`) produz a série hoje. Os limites marcados aqui são **limites
atuais do motor**: mudam quando o motor mudar e nunca valem mais do que a segurança, o cânone ou a continuidade (veja a
hierarquia em `series-bible.md`).

## O processo

1. **Roteiro literário:** as falas, as direções e as notas de cena, num texto legível (`roteiro-<idioma>.md`).
2. **Roteiro técnico:** o `script.json` do projeto (falas, cenas, objetos, interações, medidores, música) e o
   `episode.json` (gancho, abertura, partes, fecho), checados com `gizzy check` nos dois formatos.
3. **Vozes de trabalho:** `gizzy voice` com a voz local (Qwen); falas lentas são reescritas e refeitas.
4. **Animatic e medição:** `gizzy build` e `gizzy episode status` (duração de cada parte), as cópias de teste e as
   folhas de contato.
5. **Animação final:** `gizzy episode part <pasta> <n>` (9:16) e `gizzy episode full <pasta>` (16:9), com
   `gizzy qa flashes` em cada vídeo.
6. **Voz final:** a voz paga, uma vez só, depois de aprovado (G7), e uma nova renderização das partes e do episódio.

Cada passo só começa quando o portão anterior passou (veja `quality-gates.md`).

## 16:9 e 9:16

- **O episódio completo (YouTube)** é 16:9: gancho, abertura, as partes e o fecho, numa linha do tempo contínua.
- **Cada parte (vídeos curtos)** é 9:16 e é um recorte exato das mesmas falas e vozes, com um cartão "Parte N" no
  começo e uma chamada no fim.
- **O motor encena o 9:16 com o próprio layout:** os personagens são reagrupados para o quadro vertical (o par que
  interage fica lado a lado; os outros, um à frente e outro atrás), não recortados do 16:9. Telas e medidores também
  têm posição própria em cada formato.
- **Cada parte precisa de um pequeno arco próprio** e de alguma recompensa para quem não viu as outras partes (uma
  piada que fecha, uma conquista, um momento bonito), não só de um gancho para a próxima.

### As partes do piloto

| Parte | Pequeno arco | Recompensa para quem chega agora |
|---|---|---|
| 1 — O convite | O Fofo arruma a banca, se esconde em casa e decide ir à festa | A amizade vence o medo ("Mesmo se você espirrar mil vezes!") e a piada do livro-escudo |
| 2 — Vento zero | Sem vento, três planos falham e o Fofo tem uma ideia | As três piadas físicas (a Nina passa a própria pipa, a página foge, a folha sobe e desce) |
| 3 — O grande atchim | A borboleta volta, o Fofo mira e as pipas sobem, mas se embolam | O espetáculo do espirro grande e o povo comemorando |
| 4 — Noite de pipas | O Fofo espera o espirro certo, desfaz o nó e as pipas brilham à noite | A contagem de 1 a 12, o "Agora existe." do Pino e o abraço |

## Limites atuais do motor

- **Sem `zoom`, `pan` ou `follow` nas cenas** enquanto os cortes automáticos estão ligados: um movimento de câmera
  desliga os cortes naquela cena. O tremor leve (`shake`) pode, só no espirro grande.
- **No máximo dois personagens com corpo por cena,** porque o episódio inteiro é checado também em 9:16.
- **Poses do rig:** as poses disponíveis são as do rig `gizzy` (neutro, explicar, apontar, acenar, braços para cima,
  pensar, dar de ombros, comemorar, mão na cabeça, mãos na boca, e o espirro no cotovelo). Um objeto segurado em
  certas poses cobre o rosto; o check avisa.
- **Objetos presos à cabeça contam como objetos na mão** (um chapéu ou um capacete de objeto cobre o rosto para o
  check). Por isso, no piloto, o "por precaução" do Pino é um livro-escudo segurado no peito.
- **Uma ação não alonga a fala:** a duração vem da voz. Um momento sem fala é feito com uma fala de reação curta
  ("Uau!") ou com o efeito sonoro de um espirro.
- **Só objetos, animais e fundos da biblioteca:** um lugar ou objeto novo precisa entrar na biblioteca antes de entrar
  no roteiro (veja `world.md`).
- **Movimentos suaves:** objetos e animais andam no máximo 0,6 da largura do quadro por segundo; nada de giros, luz
  piscando ou flashes (checado por `gizzy qa flashes`).
