# Blender estável + MCP for Blender

## Instalação

- **Blender 5.3.1** (estável na data, 08/12/2026), Windows x64, baixado do espelho oficial:
  `https://download.blender.org/release/Blender5.3/blender-5.3.1-windows-x64.zip`
- SHA-256 oficial conferido: `7545c1e6e505297e8ba63d2cd6939daeba6c90c91946a8f6b7ef741e334b8005` (bateu com `blender-5.3.1.sha256`).
- Instalado de forma portátil (sem admin) em:
  `C:\Users\User\Apps\Blender\blender-5.3.1-windows-x64\blender.exe`
- `blender --version` confirmou `Blender 5.3.1`, build de 2026-12-08.

## MCP for Blender

- Pacote oficial: **`mcp-for-blender`** no PyPI (antigo `blender-mcp`, do repositório `ahujasid/blender-mcp`/`mcp-for-blender`). Instalado/executado via `uvx --python 3.11 mcp-for-blender`; `uv` já estava instalado via WinGet (`astral-sh.uv 0.14.0`).
- Addon instalado em `C:\Users\User\AppData\Roaming\Blender Foundation\Blender\5.3\scripts\addons\blender_mcp.py`, habilitado em `blender_mcp` e preferências salvas.
- Versão do addon/protocolo: **2.11 / 23**; telemetria desligada (`DISABLE_TELEMETRY=true`, `telemetry_consent=false`); verificação de atualização desligada (`BLENDERMCP_NO_UPDATE_CHECK=1`).
- O listener TCP fica apenas em **localhost:9876** (`BLENDER_HOST=localhost`, sem bind remoto). Não há exposição pública; nunca configure `0.0.0.0`/Allow Remote Connections neste projeto.
- Entrada adicionada em `C:\Users\User\.config\opencode\opencode.jsonc`, dentro da estrutura existente `mcp.servers`:

```json
"blender": {
  "type": "local",
  "command": [
    "C:\\Users\\User\\AppData\\Local\\Microsoft\\WinGet\\Packages\\astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe\\uvx.exe",
    "--python", "3.11", "mcp-for-blender"
  ],
  "environment": {
    "BLENDER_HOST": "localhost",
    "BLENDER_PORT": "9876",
    "DISABLE_TELEMETRY": "true",
    "BLENDERMCP_NO_UPDATE_CHECK": "1",
    "UV_PYTHON_PREFERENCE": "only-managed"
  }
}
```

- Backup da configuração antes da edição: `opencode.jsonc.bak-2026-12-25T23-36-13-744Z` (na mesma pasta). Nenhum token/credencial foi impresso ou movido para o projeto.
- Nesta sessão o namespace `blender` ficou disponível sem reiniciar; em outra janela do OpenCode, saia completamente (bandeja do Windows) e reabra para carregar a entrada. O servidor MCP deve ser executado por um cliente só.

## Como conectar

1. Abra o Blender instalado (o addon inicia o servidor automaticamente ao abrir).
2. Mantenha o Blender aberto. O servidor MCP do OpenCode conecta em `localhost:9876`.
3. Diagnóstico: `get_addon_status` deve mostrar `protocol_version: 23`, `blender_version: "5.3.1"`, `warning: null`.
4. O addon executa Python arbitrário no Blender. Salve o `.blend` antes de operações destrutivas; o socket não tem autenticação.

## Teste real executado

Evidência: `reports/blender-mcp-test.json`.

| Ferramenta MCP | Resultado |
|---|---|
| `get_addon_status` | Handshake nativo OK; Blender 5.3.1; addon [2, 11]; protocolo 23; `up_to_date: true`; telemetria desligada; bibliotecas/geradores pagos desligados |
| `get_scene_info` | Cena lida (inicial e depois `Arm_Circles_Draft | greasepencil` + câmera ortográfica) |
| `execute_blender_code` | Executou `blender/arm_circles_draft.py` no Blender GUI; criou objeto Grease Pencil v3 com 5 camadas, 12 desenhos quadro a quadro, salvou `.blend` e renderizou 12 PNGs 352×352 |

Saídas locais (não versionadas por serem mídia/artefatos gerados):

- `blender/arm-circles-draft/arm-circles-draft.blend`
- `blender/arm-circles-draft/frames/frame_0001.png` … `frame_0012.png`
- `assets/generated/arm-circles/arm-circles-draft.gif` (37.865 bytes; 12 quadros; SHA-256 `413dc7fa91fa99fba403a6cad9c027081e07a4429770b76701b2beaac9ecd5c1`)

Folhas de revisão: `reports/arm-circles-draft-12.png` e `reports/arm-circles-draft-strip.png`. O rascunho é um **teste de produção real** (Círculos com os braços: figura cinza, ombros vermelhos, trapézio laranja, fundo claro, loop contínuo), porém simplificado; **não foi integrado ao HTML** e não conta como exercício concluído.

## Lições da API (Blender 5.3 / Grease Pencil v3)

- Material novo precisa de `bpy.data.materials.create_gpencil_data(mat)` antes de usar `.grease_pencil`; não use material comum sem conversão.
- Camadas com `layer.use_lights = False` preservam cores chapadas.
- Preenchimento usa `stroke.fill_id != 0`, `stroke.hide_stroke = True` e `cyclic = True`; para preenchimentos independentes, use `fill_id` único (ids iguais produzem furo por regra even-odd).
- O plano de desenho é XZ; câmera ortográfica em `(0, -10, 0)` com rotação `(90°, 0, 0)` olha para +Y. `scene.render.engine = 'BLENDER_EEVEE'` e `view_transform = 'Standard'`; cores GP são scene-linear.
- Código de referência: `blender/arm_circles_draft.py`.
- Durante sondas iniciais, tentar apagar datablocks de Grease Pencil em uso e copiar materiais de forma incorreta derrubou o Blender; a produção estável usa API documentada e não remove datablocks em uso.
- Renderizei os 12 quadros pelo Blender MCP e montei o GIF com ffmpeg (paleta de 64 cores) fora do Blender. O `.blend` permanece editável para iteração/refinamento.
