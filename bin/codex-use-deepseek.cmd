@echo off
setlocal
set "CODEX_NODE=%LOCALAPPDATA%\OpenAI\Codex\bin\node.exe"
if not exist "%CODEX_NODE%" set "CODEX_NODE=node"
"%CODEX_NODE%" "%~dp0..\scripts\switch-codex-provider.mjs" deepseek
