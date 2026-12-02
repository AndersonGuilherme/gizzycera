# Modelo de episódio

Copie para `episodes/epNNN-<titulo>/roteiro-pt-BR.md` e preencha. O roteiro do EP002
(`episodes/ep002-o-bolo-torto/roteiro-pt-BR.md`) é o exemplo completo.

```markdown
# <Título> — roteiro literário (pt-BR)

Gizzycera · EPNNN · versão 1

- **Protagonista:** … **Quem segura as regras:** Nini ou Andy (por quê).
- **Desejo:** … **Necessidade:** …
- **Tema:** … (pilar). **Secundário:** … (opcional).
- **Motor:** … **Lugares (no máximo dois):** …
- **Conflito (tipo):** … **Camada do adulto:** …
- **Plantado → colhido:** pelo menos dois pares.

## Como ler este roteiro

- `**Nome:** (direção) Fala.` A direção diz a intenção e a música da fala. Toda ação que quem assiste precisa ver
  para entender está numa linha `> Cena:`.
- `*[som: …]*` é efeito sonoro; `*[pausa X s]*` é um momento sem fala.
- `[pron.: …]` onde a voz pode errar. Andy [pron.: Éndi].
- No máximo dois personagens com corpo por cena.

## Gancho (10 a 20 s)
> Cena: …
## Abertura
> A abertura fixa. **Objeto do episódio:** …
## Cartão de título
> Cena: …
## Parte 1 — <nome> (75 a 90 s)
> Cena: … (quem fala é nomeado no primeiro plano)
## Parte 2 — … ## Parte 3 — … ## Parte 4 — … ## Parte 5 — …
## Fecho (25 a 35 s)
> A última batida, a pergunta leve para quem assiste e o epílogo sem fala.
```

## Antes de chamar de pronto

1. `gizzy qa craft <pasta>` sem medição reprovada (frases, reticências, partes, quem fala, tradução, pausa, planos).
2. O checklist de revisão da base (`core/knowledge/checklist.json`) item por item, com as lições da série.
3. As duas leituras G2.5 (`docs/roteiros/primeira-leitura.md`), uma delas independente.
4. Os portões G0 a G7 de `../fofo-e-a-turma/quality-gates.md`, em ordem.

## Depois de assistir

`gizzy learn template <pasta>` cria a `retrospectiva.md`; cada coisa que funcionou ou não vira uma lição com
`gizzy learn retro <pasta>/retrospectiva.md --serie <series.pt-BR.json>`.
