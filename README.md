# Codex DeepSeek Switch Kit

Use Codex with either:

- the built-in OpenAI / ChatGPT authentication already configured in `C:\Users\<you>\.codex`
- DeepSeek through Moon Bridge at `http://127.0.0.1:38440/v1`

This project does not store your DeepSeek key in the repo. The key is written to your local Moon Bridge config under your Codex home.

## Tested Environment

- Windows PowerShell
- Codex App / Codex CLI
- Moon Bridge cloned to `C:\Users\<you>\.codex\moon-bridge`
- Portable Go 1.26.3 at `.tools\go\bin\go.exe`

The scripts prefer portable Go from this repo. If it is missing, they fall back to `go` on `PATH`.

## Do Not Commit

Before uploading to GitHub, make sure these are not committed:

- `.tools/` - portable Go runtime
- `.tmp/` - downloaded installers and zip files
- `C:\Users\<you>\.codex\moon-bridge\config.yml` - contains your DeepSeek API key
- any copied `auth.json`, token file, or API key

This repo includes `.gitignore` entries for local runtime/cache folders.

## Prerequisites

1. DeepSeek API key from `https://platform.deepseek.com`
2. Moon Bridge source cloned locally:

```powershell
git clone https://github.com/ZhiYi-R/moon-bridge.git "$env:USERPROFILE\.codex\moon-bridge"
```

Apply the local compatibility patch for Codex tool lists:

```powershell
.\bin\patch-moonbridge.cmd
```

3. Go 1.25 or newer.

Check portable Go:

```powershell
.\.tools\go\bin\go.exe version
```

If you use a system Go install instead:

```powershell
go version
```

## One-Time DeepSeek Setup

Run in PowerShell from this repo:

```powershell
cd 'D:\Tools\Codex-use-Deepseek'
$env:DEEPSEEK_API_KEY = "<your-deepseek-api-key>"
.\bin\setup-moonbridge.cmd
```

This writes:

```text
C:\Users\<you>\.codex\moon-bridge\config.yml
```

Do not commit that file. It contains your DeepSeek key.

## Start Moon Bridge

Run:

```powershell
cd 'D:\Tools\Codex-use-Deepseek'
.\bin\start-moonbridge.cmd
```

Keep this terminal open while using DeepSeek.

Expected success lines:

```text
Moon Bridge listening on 127.0.0.1:38440
HTTP server listening addr=127.0.0.1:38440
```

Depending on Moon Bridge language settings, the same lines may appear in Chinese.

Persistence or metrics warnings can be ignored for this use case. They do not block request forwarding.

## Switch Codex To DeepSeek

In a second PowerShell window:

```powershell
cd 'D:\Tools\Codex-use-Deepseek'
.\bin\codex-use-deepseek.cmd
.\bin\codex-provider-status.cmd
```

Expected status:

```text
model: "deepseek-v4-pro"
model_provider: "moonbridge"
```

Restart Codex App after switching. Existing App sessions may keep the old model/provider until restart or a new session.

## Switch Back To OpenAI / ChatGPT

Run:

```powershell
cd 'D:\Tools\Codex-use-Deepseek'
.\bin\codex-use-openai.cmd
.\bin\codex-provider-status.cmd
```

Expected status:

```text
model: "gpt-5.5"
model_provider: (built-in OpenAI default)
```

Then restart Codex App. You can close the Moon Bridge terminal after switching back.

## What The Scripts Change

`codex-use-deepseek.cmd` updates:

```text
C:\Users\<you>\.codex\config.toml
C:\Users\<you>\.codex\moon-bridge\models_catalog.json
```

It adds:

```toml
model = "deepseek-v4-pro"
model_provider = "moonbridge"

[model_providers.moonbridge]
name = "Moon Bridge"
base_url = "http://127.0.0.1:38440/v1"
wire_api = "responses"
```

`codex-use-openai.cmd` removes the Moon Bridge provider override and restores the previously saved OpenAI model, usually:

```toml
model = "gpt-5.5"
```

The scripts do not modify `auth.json`; your existing ChatGPT/OpenAI login remains intact.

Backups are stored under:

```text
C:\Users\<you>\.codex\deepseek-switch\backups
```

## Troubleshooting

### Go Dependency Download EOF

If you see errors like:

```text
unexpected EOF
https://proxy.golang.org/...
```

the start script sets:

```text
GOPROXY=https://goproxy.cn,direct
```

You can pre-download dependencies manually:

```powershell
$env:GOPROXY = 'https://goproxy.cn,direct'
& '.\.tools\go\bin\go.exe' mod download
```

Run that from:

```powershell
cd "$env:USERPROFILE\.codex\moon-bridge"
```

### 502 Empty Tool Name

If DeepSeek returns:

```text
Invalid 'tools[n].function.name': empty string
```

Moon Bridge may be forwarding a Codex tool with an empty name. Apply the included patch:

```powershell
.\bin\patch-moonbridge.cmd
```

The patch skips nameless tools in Moon Bridge's Anthropic adapter before sending requests upstream.

After patching Moon Bridge, restart:

```powershell
.\bin\start-moonbridge.cmd
```