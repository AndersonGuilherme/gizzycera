# Gizzycera em giz de cera: o motor — design

Data: 2026-12-01. Fonte da arte aprovada: `~/giz/galeria/gizzera/` (`LEIA-ME.md`, `fonte/crayon.mjs`,
`fonte/chars/*.mjs`, `teste-movimento/`). Objetivo: um projeto `gizzy` comum renderiza a série infantil
**Gizzycera** no visual de giz de cera, com Andy, Stella e Nini, sem mudar nenhum byte dos projetos que já existem.

## 1. Onde liga: `look.drawing` da série

- `SeriesLook` (`core/src/domain/series/Series.ts`) ganha `drawing?: 'chalk' | 'crayon'`. Sem ele, `chalk`: o motor de
  hoje. O `seriesLookSchema` (estrito) aceita o campo.
- `BuildTimeline` só escreve `drawing: 'crayon'` nas props quando a série pede. Sem série ou com `chalk`, as props não
  ganham a chave: `props.json` e todo baseline ficam iguais.
- No Remotion, `Video.tsx` põe o estilo num contexto React (`DrawingStyle`). Com `chalk`, nenhum componente novo entra
  na árvore: a marcação é a mesma de antes (os testes de marcação `*RenderBaseline.test.ts` provam).

## 2. O que muda com `crayon`

Tudo vem de `fonte/crayon.mjs`, portado para TSX em `presentation/drawing/crayon/`:

| Peça | Onde | O quê |
|---|---|---|
| Papel | `ScenarioView` | Retângulo creme `#fbf3e6` com fibra e pintinhas, por baixo de tudo. |
| Fundo | `BackgroundView` | Cada camada (trás, meio, frente) dentro do filtro de giz `background`, com semente própria e a hachura girada (−8° no céu, como o teste de movimento aprovou). |
| Paleta | `domain/drawing/CrayonPalette.ts` | Qualquer paleta de fundo é esquentada e clareada por uma regra só (mistura com o papel e puxa o matiz para o quente). A `village` tem a paleta afinada do protótipo por cima. Um fundo novo da biblioteca já sai em giz sem trabalho extra. |
| Contorno | `ChalkLine` | O giz branco (`#f3efe2`) vira o marrom `INK` `#4a2a1e`. |
| Personagens e objetos | `CharactersInScene`, `PropsLayer` | Cada personagem no filtro `character` (opaco: o furo do giz mostra papel, não o cenário); objetos por camada. |

Sementes fixas por camada e por personagem (hash do id): nada cintila de um quadro para outro.

**Desempenho.** Filtro ao vivo em tudo custa 2–4 s por quadro. O plano: (a) o fundo é desenhado numa camada própria do
Chrome (`will-change: transform`) que só muda quando a cena muda, então o filtro roda uma vez por cena e o resto do
tempo o compositor reaproveita a imagem; (b) o filtro dos personagens roda só na caixa de cada um. Se a medida mostrar
que o Chrome não reaproveita, o fundo é assado em PNG por plano antes do render. A medida (s/quadro) vai no ledger.

## 3. Rigs `andy`, `stella` e `nini`

O motor desenha uma vista 3/4 virada para a direita e espelha para a esquerda; poses, alcance, abraços e objetos na mão
dependem do esqueleto do `gizzy` (`measures.ts`, `GIZZY_ARMS`, `GIZZY_BODY`, `ArmGeometry`). Por isso os três rigs
**usam o mesmo esqueleto** e trocam só o desenho:

- a arte 3/4 aprovada (cabeça, tronco, pernas, rabo, cabelo, bolsa, avental) é portada de `fonte/chars/*.mjs` para
  dados de caminho em TS e encaixada no quadro do `gizzy` (cabeça no `HEAD`, ombros em `SHOULDERS`, pés em `FEET`);
- braço e antebraço em duas peças com o mesmo giro do `gizzy` (as 11 poses, o espirro no cotovelo, o alcance), com a
  manga e a mão de cada um;
- o rosto segue `FaceGeometry`: olho redondo branco com pupila preta (e cílios nas meninas), direção do olhar
  independente da expressão, pálpebras e piscada; sobrancelhas; a boca de fala vem de `MouthLayout` (visemas), como no
  `gizzy`;
- a Nini é desenhada 12 % maior a partir dos pés, e o corpo dela (âncoras, caixa da cabeça, altura) escala junto;
- o cabelo da Stella fica em duas camadas (cachos atrás do corpo, coroa na frente) e nunca cobre rosto nem pescoço;
- movimento secundário com sementes fixas: cachos da Stella, laço e cachos da Nini, rabo e cordões do Andy, bolsa da
  Stella. Osciladores amortecidos em função do tempo do vídeo, mais fortes quando o personagem anda ou fala (não é
  física de mola com memória: o rig só recebe o estado do quadro).

**Expressões.** O motor tem 12. Entram três novas no domínio, para todos os rigs: `sad`, `proud` e `embarrassed`
(o `gizzy` e o `lia-style` ganham a geometria delas). Mapa da folha: risadinha = `squint-happy`, quase espirrando =
`scrunch`, triste = `sad`. A sequência do espirro do Andy é `worried` → `scrunch` → pose `sneeze-elbow`.

## 4. Abertura, cartão de título e encerramento

Hoje o episódio não aceita vídeo pronto. A série ganha `clips` (opcional, só no episódio inteiro 16:9; os cortes 9:16
mantêm o cartão "Parte N"):

```json
"clips": {
  "opening": { "video": "abertura/abertura-16x9.mp4", "seconds": 12 },
  "titleCard": { "video": "abertura/titulo-16x9.mp4", "seconds": 4 },
  "closing": { "video": "abertura/encerramento-16x9.mp4", "seconds": 10 }
}
```

O caminho é relativo ao arquivo da série. Abertura e cartão tocam antes da primeira fala (no lead-in do relógio), o
encerramento depois do fim. A trilha da série e as legendas não tocam por cima do clipe; o som do clipe toca.

## 5. Voz

`voice.pitch` (semitons, −6 a 6) já existe e entra no hash só quando presente. Elenco: Andy `sohee` +3, Stella
`ono_anna` +2, Nini `vivian` +1, Qwen local.

## 6. Padaria

Fundo vetorial `bakery` na biblioteca, no estilo dos outros (três camadas, paleta em `domain`): balcão com vitrine,
forno de tijolo, prateleiras com pães, janela, saco de farinha. Em giz sai pela regra da paleta.

## 7. Prova

`core/examples/gizzycera-demo/pt-BR/`: duas cenas, 20–30 s, os três (no máximo dois corpos por cena), em giz,
renderizada em 16:9 e 9:16 em `~/giz/galeria/gizzera/engine-demo/`, passando `gizzy check` e `gizzy qa flashes`.
