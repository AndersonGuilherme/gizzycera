# Como lançar uma versão do Gizzycera

O app segue o [versionamento semântico](https://semver.org/lang/pt-BR/) (`MAIOR.MENOR.CORREÇÃO`). A versão do app
(`studio/package.json`) é a que ele compara com a última release do GitHub para avisar que há atualização; o
`core/package.json` (e `gizzy version`) acompanha o mesmo número.

## Passo a passo

1. **Escolha o número.** Correção sem mudança visível: `0.2.1`. Novidades: `0.3.0`. Quebra de compatibilidade
   (projetos antigos deixam de abrir, por exemplo): `1.0.0`.
2. **Suba a versão** nos dois pacotes (o lockfile acompanha):
   ```bash
   (cd studio && npm version 0.3.0 --no-git-tag-version)
   # core: edite "version" em core/package.json e no topo de core/package-lock.json (as duas entradas)
   ```
3. **Escreva as novidades** no `CHANGELOG.md`, em português e para quem usa o app: uma seção
   `## [0.3.0] — AAAA-MM-DD` no topo, com "Novidades" e "Correções". Ela vira o texto da release e o "o que mudou"
   do aviso dentro do app (os primeiros itens da lista).
   Confira: `node studio/scripts/releaseNotes.ts v0.3.0`.
4. **Verifique** (`npm run verify` em `core/` e em `studio/`) e, se quiser, gere os instaladores localmente:
   `cd studio && npm run make` (saem em `studio/out/make/`).
5. **Faça o commit** da versão e do CHANGELOG na `main`.
6. **Crie e envie a tag** (isto publica o código e dispara o build; só com autorização):
   ```bash
   git tag -a v0.3.0 -m "Gizzycera 0.3.0"
   git push origin main v0.3.0
   ```
7. **O GitHub Actions** (`.github/workflows/release.yml`) roda o verify, gera os instaladores de Windows, macOS e
   Linux e cria uma **release em rascunho** com os arquivos e o texto do CHANGELOG. O job falha se a tag não for a
   versão do `studio/package.json` ou se o CHANGELOG não tiver a seção da versão.
8. **Revise e publique** o rascunho em
   [Releases](https://github.com/AndersonGuilherme/gizzycera/releases). Só depois de publicada ela vira a
   "latest": a partir daí o app de quem tem uma versão anterior mostra o aviso
   "Nova versão X disponível" com o botão **Baixar atualização**.

## Como o aviso funciona

- Ao abrir, o app pergunta uma vez à API pública do GitHub
  (`/repos/AndersonGuilherme/gizzycera/releases/latest`), sem conta, com o User-Agent genérico `Gizzycera-App` e
  no máximo 5 s. Rascunhos e pré-releases (`v0.3.0-beta.1`) nunca são oferecidos.
- Sem internet, ou se o GitHub recusar: o app não diz nada.
- **Baixar atualização** abre o instalador do sistema (`gizzycera-windows-x64-setup.exe`,
  `gizzycera-macos-arm64.dmg`) ou, no Linux, a página da release. **Lembrar depois** esconde o aviso até a próxima
  vez que o app abrir.
- Instalar a versão nova por cima mantém tudo: os dados ficam fora da pasta do programa (veja abaixo).
- `GIZZY_NO_UPDATE_CHECK=1` desliga a consulta.

## Onde o app guarda os dados (sobrevivem a atualizações)

| O quê | Windows | macOS | Linux |
|---|---|---|---|
| Configurações do app (`studio.json`), chaves criptografadas (`keys.json`), Whisper | `%APPDATA%\gizzycera` | `~/Library/Application Support/gizzycera` | `~/.config/gizzycera` |
| Configuração compartilhada com a linha de comando (`gizzycera.config.json`) e chaves em arquivo da CLI | `%USERPROFILE%\.config\gizzycera` | `~/.config/gizzycera` | `~/.config/gizzycera` |
| Modelos de voz baixados | `%USERPROFILE%\.cache\gizzycera` | `~/.cache/gizzycera` | `~/.cache/gizzycera` |
| Programa (trocado a cada versão) | `%LOCALAPPDATA%\gizzycera\app-<versão>` | `/Applications/Gizzycera.app` | pacote do sistema |

As chaves são criptografadas pelo sistema (DPAPI no Windows, Keychain no macOS, libsecret/kwallet no Linux). Sem
chaveiro no Linux, o app avisa e guarda a chave num arquivo legível só pelo seu usuário.

## Atualização automática (ainda não)

O Squirrel (Windows) e o `update.electronjs.org` poderiam baixar e instalar sozinhos, e a release já leva os
arquivos `RELEASES` e `.nupkg` que eles usam. Ficou de fora por enquanto: no macOS exige o app assinado, e trocaria
o app sem a pessoa decidir. Para ligar depois: `update-electron-app` no processo principal, sem mudar a release.
