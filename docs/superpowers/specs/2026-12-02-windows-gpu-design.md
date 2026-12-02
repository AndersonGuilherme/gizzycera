# Placa de vídeo no Windows: DirectML (2026-12-02)

## Problema

O app no Windows dizia "Placa de vídeo: não encontrada, usando o processador" mesmo com placa NVIDIA. A preparação
da GPU no core (`core/src/infrastructure/gpu/`) só existia para Linux x64: provider CUDA do NuGet
`Microsoft.ML.OnnxRuntime.Gpu.Linux` + bibliotecas da NVIDIA (CUDA runtime, cuBLAS, cuRAND, cuDNN), ~2,1 GB.

## O que existe para win32-x64 (verificado nesta máquina)

- `onnxruntime-node@1.31.1` (a versão do core; integridade do lockfile igual à do registro npm) já traz em
  `bin/napi-v6/win32/x64/`: `onnxruntime.dll` (30,3 MB), `DirectML.dll` (17,7 MB), `dxcompiler.dll` (17,2 MB) e
  `onnxruntime_binding.node`. A pruning do Studio (`studio/scripts/stage/pruning.ts`) mantém esses arquivos.
- O binding do Windows só reconhece os providers `cpu`, `dml` e `webgpu` (strings do `onnxruntime_binding.node`); o
  texto `cuda` nem aparece nele. O `onnxruntime.dll` contém o `DmlExecutionProvider`.
- A página oficial do binding Node (https://onnxruntime.ai/docs/get-started/with-javascript/node.html) lista
  DirectML para Windows x64 e CUDA só para Linux x64.
- O pacote NuGet `Microsoft.ML.OnnxRuntime.Gpu.Windows` 1.31.1 existe (160,4 MB, sha512 publicado no NuGet), mas
  traz um `onnxruntime.dll` próprio e o provider CUDA para a API C/C#; o binding Node do npm não sabe pedir `cuda`.
  Usar CUDA no Windows exigiria compilar nosso próprio binding, além de ~1,5 GB de bibliotecas NVIDIA para Windows.

## Decisão

- **Windows x64: DirectML.** Funciona com qualquer placa DirectX 12 (NVIDIA Kepler+, AMD GCN+, Intel Haswell+), já
  vem no app, **0 bytes de download**, nada para instalar nem para quebrar. CUDA no Windows foi descartado: o binding
  não suporta, e o download seria grande.
- **Linux x64: CUDA**, como antes (download único de ~2,1 GB na pasta dos modelos, por usuário).
- Whisper (verificação de pronúncia) continua na CPU: é o modelo q8 (quantizado), que o DirectML executa mal, e é curto.
- WebGPU fica de fora por enquanto (mais novo; DirectML é o caminho documentado).

## Como funciona

- `gpuDevice.ts`: `gpuDeviceOf()` → `cuda` (Linux x64), `dml` (Windows x64) ou `null`. `gpuReadyOf`: DirectML está
  sempre pronto; CUDA depois do download.
- `gpuDetection.ts`: Linux pergunta ao `nvidia-smi`; Windows lê `Win32_VideoController` pelo PowerShell (CIM, em
  JSON, sem janela, assíncrono, uma vez por processo). Adaptadores básicos/virtuais (Microsoft Basic Display, Remote,
  Hyper-V, Parsec…) não contam; a placa que desenha a tela vem primeiro, porque o DirectML usa o adaptador padrão
  (`deviceId: 0`). Qualquer falha → sem placa → processador.
- `QwenSessions`: `dml` → providers `[dml, cpu]` com `enableMemPattern: false` e execução sequencial (exigências do
  DirectML).
- Queda silenciosa para a CPU: device indisponível (`usableDevice`), falha ao abrir as sessões na GPU
  (`withCpuFallback`: driver antigo, sem DirectX 12…) e falha do vocoder na GPU (reabre só ele na CPU). Cada queda
  deixa um `AVISO:` no log.
- Studio: `GpuStatus.device` diz qual caminho a máquina tem; no Windows `ready` é imediato e `bytes` é 0, então o
  `gpuAuto` passa a voz para `dml` logo que a placa é encontrada. Nada é baixado para dentro de `app-<versão>`.

## Limites conhecidos (só um Windows real confirma)

- Velocidade: o Qwen3-TTS é autorregressivo (muitos passos pequenos); o ganho do DirectML sobre a CPU não foi medido.
- Notebook com duas placas: o DirectML usa o adaptador padrão (em geral a integrada, que liga a tela); o status mostra
  essa placa.
- Falha no meio de uma geração (não na abertura) no decoder/preditor não cai para a CPU; só o vocoder tem essa queda.
- `memoryMiB` no Windows vem de `AdapterRAM` (32 bits): placas com 4 GB ou mais aparecem com 4095 MiB.
