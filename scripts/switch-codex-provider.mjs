import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mode = (process.argv[2] || "status").toLowerCase();
const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
const configPath = path.join(codexHome, "config.toml");
const switchDir = path.join(codexHome, "deepseek-switch");
const backupDir = path.join(switchDir, "backups");
const statePath = path.join(switchDir, "state.json");
const catalogPath = path.join(codexHome, "moon-bridge", "models_catalog.json");

const managedTopLevelKeys = new Set([
  "model",
  "model_provider",
  "model_context_window",
  "model_max_output_tokens",
  "model_catalog_json",
]);

function nowStamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function ensureDirs() {
  fs.mkdirSync(backupDir, { recursive: true });
  fs.mkdirSync(path.dirname(catalogPath), { recursive: true });
}

function readText(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

function backupConfig(label) {
  ensureDirs();
  const backupPath = path.join(backupDir, `config.${label}.${nowStamp()}.toml`);
  fs.copyFileSync(configPath, backupPath);
  return backupPath;
}

function parseTopLevelValue(text, key) {
  const re = new RegExp(`^${key}\\s*=\\s*(.+)$`, "m");
  const match = text.match(re);
  return match ? match[1].trim() : null;
}

function loadState() {
  if (!fs.existsSync(statePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(statePath, "utf8"));
  } catch {
    return {};
  }
}

function saveState(state) {
  ensureDirs();
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), "utf8");
}

function removeManagedParts(text) {
  const lines = text.split(/\r?\n/);
  const out = [];
  let skippingTable = false;

  for (const line of lines) {
    const table = line.match(/^\s*\[(.+)]\s*$/);
    if (table) {
      const tableName = table[1].trim();
      skippingTable = tableName === "model_providers.moonbridge";
      if (skippingTable) continue;
    }
    if (skippingTable) continue;

    const keyMatch = line.match(/^([A-Za-z0-9_.-]+)\s*=/);
    if (keyMatch && managedTopLevelKeys.has(keyMatch[1])) continue;
    out.push(line);
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

function upsertTopLevel(text, entries) {
  const lines = text.split(/\r?\n/);
  let insertAt = lines.findIndex((line) => /^\s*\[/.test(line));
  if (insertAt < 0) insertAt = lines.length;
  const rendered = entries.map(([key, value]) => `${key} = ${value}`);
  lines.splice(insertAt, 0, ...rendered);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

function writeCatalog() {
  const catalog = {
    models: [
      modelInfo("deepseek-v4-pro", "DeepSeek V4 Pro"),
      modelInfo("deepseek-v4-flash", "DeepSeek V4 Flash"),
    ],
  };
  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), "utf8");
}

function modelInfo(slug, displayName) {
  return {
    slug,
    display_name: displayName,
    description: `${displayName} through Moon Bridge.`,
    default_reasoning_level: "high",
    supported_reasoning_levels: [
      { effort: "high", description: "High reasoning effort" },
      { effort: "xhigh", description: "Extra high reasoning effort" },
    ],
    shell_type: "unified_exec",
    visibility: "list",
    supported_in_api: true,
    priority: 0,
    additional_speed_tiers: [],
    availability_nux: null,
    upgrade: null,
    base_instructions: "",
    supports_reasoning_summaries: true,
    default_reasoning_summary: "auto",
    support_verbosity: false,
    default_verbosity: null,
    apply_patch_tool_type: "freeform",
    web_search_tool_type: "text",
    truncation_policy: { mode: "tokens", limit: 10000 },
    supports_parallel_tool_calls: true,
    supports_image_detail_original: false,
    context_window: 1000000,
    max_context_window: 1000000,
    auto_compact_token_limit: null,
    effective_context_window_percent: 95,
    experimental_supported_tools: [],
    input_modalities: ["text"],
    supports_search_tool: false,
  };
}

function useDeepSeek() {
  if (!fs.existsSync(configPath)) {
    throw new Error(`Codex config not found: ${configPath}`);
  }

  ensureDirs();
  const original = readText(configPath);
  const state = loadState();
  if (!state.openaiModel) state.openaiModel = parseTopLevelValue(original, "model") || '"gpt-5.5"';
  if (!state.savedAt) state.savedAt = new Date().toISOString();
  state.lastDeepSeekBackup = backupConfig("before-deepseek");
  saveState(state);

  writeCatalog();

  let next = removeManagedParts(original);
  next = upsertTopLevel(next, [
    ["model", '"deepseek-v4-pro"'],
    ["model_provider", '"moonbridge"'],
    ["model_context_window", "1000000"],
    ["model_max_output_tokens", "384000"],
    ["model_catalog_json", JSON.stringify(catalogPath)],
  ]);

  next += "\n[model_providers.moonbridge]\n";
  next += 'name = "Moon Bridge"\n';
  next += 'base_url = "http://127.0.0.1:38440/v1"\n';
  next += 'wire_api = "responses"\n';

  fs.writeFileSync(configPath, next, "utf8");
  console.log("Codex provider switched to DeepSeek via Moon Bridge.");
  console.log(`Config: ${configPath}`);
  console.log(`Catalog: ${catalogPath}`);
  console.log("Start Moon Bridge first: .\\bin\\start-moonbridge.cmd");
}

function useOpenAI() {
  if (!fs.existsSync(configPath)) {
    throw new Error(`Codex config not found: ${configPath}`);
  }

  const state = loadState();
  const original = readText(configPath);
  backupConfig("before-openai");

  let next = removeManagedParts(original);
  const openaiModel = state.openaiModel || '"gpt-5.5"';
  next = upsertTopLevel(next, [["model", openaiModel]]);
  fs.writeFileSync(configPath, next, "utf8");

  console.log("Codex provider switched back to built-in OpenAI / ChatGPT auth.");
  console.log(`Config: ${configPath}`);
}

function status() {
  const text = readText(configPath);
  const model = parseTopLevelValue(text, "model") || "(not set)";
  const provider = parseTopLevelValue(text, "model_provider") || "(built-in OpenAI default)";
  const bridgeConfig = path.join(codexHome, "moon-bridge", "config.yml");

  console.log(`CODEX_HOME: ${codexHome}`);
  console.log(`model: ${model}`);
  console.log(`model_provider: ${provider}`);
  console.log(`Moon Bridge config: ${fs.existsSync(bridgeConfig) ? bridgeConfig : "(missing)"}`);
  console.log(`Moon Bridge catalog: ${fs.existsSync(catalogPath) ? catalogPath : "(missing)"}`);
}

switch (mode) {
  case "deepseek":
    useDeepSeek();
    break;
  case "openai":
    useOpenAI();
    break;
  case "status":
    status();
    break;
  default:
    throw new Error("Usage: switch-codex-provider.mjs deepseek|openai|status");
}

