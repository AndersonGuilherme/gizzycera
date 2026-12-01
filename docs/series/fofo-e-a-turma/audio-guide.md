# Guia de áudio

## Vozes

| Personagem | Voz de trabalho (Qwen local) | Estilo |
|---|---|---|
| Fofo | `aiden` | Doce, suave, de monstrinho tímido; hesitante quando inseguro, animado de verdade quando feliz |
| Nina | `ono_anna` (pt-BR), `vivian` (en) | Enérgica, curiosa e impulsiva, como uma menina de sete anos cheia de ideias |
| Pino | `ryan` (pt-BR), `eric` (en) | Precisa e um pouco robótica, levando muito a sério as coisas mais absurdas |
| Narradora | `vivian` (pt-BR), `serena` (en) | Calorosa, como uma contadora de histórias para crianças |

- O estilo fica no `voice.style` de cada `cast/*.json`. Nunca se pede à voz que fale devagar: o ritmo vem das pausas
  curtas entre as falas (0,25 s no público infantil).
- As vozes de trabalho são locais. A voz paga entra uma vez só, depois do portão G7 (veja `quality-gates.md`).

## Direção com intenção

Cada fala tem uma direção curta, escrita como intenção e jeito de dizer, nunca só como rótulo:

| Fala | Rótulo (evitar) | Direção (usar) |
|---|---|---|
| "Melhor eu ficar em casa." | triste | desanimado, evitando olhar para a Nina; pequena pausa antes |
| "Mesmo se eu espirrar no meio da festa?" | inseguro | inseguro, mas começando a recuperar a esperança |
| "Eu quero tentar!" | determinado | começa hesitante e termina determinado |
| "Pra casa. Eu só atrapalho todo mundo." | triste | voz baixa, triste, quase desistindo |
| "Ainda bem! Eu gosto de você do jeitinho que você é." | feliz | carinhosa, suave e sincera |

A hesitação vai na direção ou em falas curtas separadas, nunca em reticências (veja `story-guide.md`).

## Espirros

- **Todo espirro é efeito sonoro, nunca voz:** bem pequeno, pequeno ou grande, conforme o nível da escala de
  `world.md`. A legenda mostra a onomatopeia ("Atchinzinho!", "Atchim!", "ATCHIIIM!").
- A inspiração **"Ah! Ah!"** antes do espirro é falada pelo Fofo, com a direção de quem sente o espirro chegando.
- Nunca "baixinho" num espirro grande.

## Música por clima

| Clima | Trilha | Quando |
|---|---|---|
| Dia a dia, brincadeira | `hopping-chick` | A trilha da série, do começo do episódio |
| Virada, aventura, conquista | `off-to-adventure` | No grande momento (no piloto, o espirro que levanta as pipas) |
| Noite, carinho | `big-bunny-pal` | No fecho terno |
| Curiosidade, expectativa suave | Trilhas do pacote marcadas para o público infantil | Quando há um mistério leve |

Nunca trilha tensa, de suspense ou de terror. No máximo uma troca de música a cada 60 s, e nunca em duas falas
seguidas. A música sobe nos momentos musicais (como a contagem das pipas) e abaixa sob as falas.

## Efeitos e notas

- **Notas das pipas:** na contagem do piloto, cada pipa que se solta toca a sua nota (notas 1 a 12, subindo), para a
  criança contar junto com o som.
- **Rajada de vento:** um sopro curto quando a corrente de vento passa.
- **Efeitos da biblioteca** (ding, pop, notificação, tique) com moderação, no começo da fala que pede.
