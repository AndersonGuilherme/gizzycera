# Portões de qualidade

Cada episódio passa pelos portões em ordem. **Nenhum áudio final ou animação final é gerado enquanto um portão
anterior estiver reprovado.** Quando uma mudança mexe numa etapa anterior (uma fala nova, por exemplo), o episódio
volta ao portão daquela etapa.

| Portão | Nome | Passa quando |
|---|---|---|
| **G0** | Ideia | A ideia passa no filtro da essência (`series-bible.md`); o motor, o protagonista e o tema não repetem os últimos episódios (`episodes-index.md`); o problema se entende olhando |
| **G1** | Estrutura | Gancho sem entregar a solução, abertura com pergunta, partes de 60 a 90 s com arco e recompensa próprios, fecho com callback; o protagonista toma a decisão-chave |
| **G2** | Roteiro literário | Falas com a voz de cada personagem e o triângulo em jogo; direção com intenção em cada fala; mostrar, não contar; sem reticências de efeito; plantar e colher |
| **G2.5** | Primeira leitura | Duas leituras independentes pelo olhar de quem nunca viu nada (`docs/roteiros/primeira-leitura.md`): todo personagem é apresentado antes de falar como conhecido, toda referência tem preparação, todo motivo aparece antes da ação, todo salto no tempo é marcado, toda fala em outra língua tem tradução; nenhum achado "bloqueia" ou "confunde" em aberto |
| **G3** | Segurança e continuidade | Nenhuma regra de `safety-guide.md` quebrada; nada contradiz `continuity.md`; o poder do Fofo respeita os limites de `world.md` |
| **G4** | Roteiro técnico | `script.json` e `episode.json` passam no `gizzy check` em 16:9 e 9:16 sem erros e sem avisos; só itens da biblioteca; partes estimadas entre 60 e 90 s |
| **G5** | Áudio e animatic | Vozes locais (Qwen) geradas sem falas lentas; renderização de trabalho com as vozes locais; ritmo medido (palavras por segundo, pausas, duração das partes e do episódio) |
| **G6** | Animação | As partes 9:16 e o episódio 16:9 renderizados; `gizzy qa flashes` sem flashes acima do limite; folhas de contato revisadas (rostos livres, medidores no canto, cortes contidos) |
| **G7** | Revisão final | A pessoa responsável assiste ao episódio inteiro e aprova; o registro em `episodes-index.md` e os fatos em `continuity.md` estão atualizados |

## No nosso processo

- **G5** é a renderização com a voz local (Qwen): serve de animatic para julgar ritmo, cortes e encenação.
- **A voz paga (Gemini) só entra depois do G7,** uma vez só; as partes e o episódio são renderizados de novo com ela, e
  as falas que não mudaram mantêm a gravação.
- Um portão reprovado gera uma lista de correções; o episódio só segue quando ela está fechada.
