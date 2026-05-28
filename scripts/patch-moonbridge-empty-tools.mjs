import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const moonBridgeDir = path.join(os.homedir(), ".codex", "moon-bridge");
const adapterPath = path.join(moonBridgeDir, "internal", "protocol", "anthropic", "adapter.go");
const testPath = path.join(moonBridgeDir, "internal", "protocol", "anthropic", "adapter_test.go");

if (!fs.existsSync(adapterPath)) {
  throw new Error(`Moon Bridge adapter not found: ${adapterPath}`);
}
if (!fs.existsSync(testPath)) {
  throw new Error(`Moon Bridge adapter test not found: ${testPath}`);
}

let adapter = fs.readFileSync(adapterPath, "utf8");
const guard = `\t\t\tif strings.TrimSpace(t.Name) == "" {\n\t\t\t\tcontinue\n\t\t\t}\n`;
const anchor = `\t\tfor _, t := range req.Tools {\n\t\t\tschema := cleanSchema(t.InputSchema)`;

if (!adapter.includes(guard)) {
  if (!adapter.includes(anchor)) {
    throw new Error("Could not find expected Moon Bridge tool conversion block.");
  }
  adapter = adapter.replace(anchor, `\t\tfor _, t := range req.Tools {\n${guard}\t\t\tschema := cleanSchema(t.InputSchema)`);
  fs.writeFileSync(adapterPath, adapter, "utf8");
  console.log(`Patched: ${adapterPath}`);
} else {
  console.log("Moon Bridge empty-tool-name patch already present.");
}

let test = fs.readFileSync(testPath, "utf8");
const testName = "TestFromCoreRequest_SkipsNamelessTools";
const testBlock = `
func TestFromCoreRequest_SkipsNamelessTools(t *testing.T) {
\tadapter := newTestAdapter()

\tcoreReq := &format.CoreRequest{
\t\tModel: "claude-sonnet-4",
\t\tMessages: []format.CoreMessage{
\t\t\t{Role: "user", Content: []format.CoreContentBlock{{Type: "text", Text: "call a tool"}}},
\t\t},
\t\tTools: []format.CoreTool{
\t\t\t{Name: "", Description: "invalid empty-name tool", InputSchema: map[string]any{"type": "object"}},
\t\t\t{Name: "get_weather", Description: "Get the weather", InputSchema: map[string]any{"type": "object"}},
\t\t},
\t}

\tresult, err := adapter.FromCoreRequest(context.Background(), coreReq)
\tif err != nil {
\t\tt.Fatal(err)
\t}
\tmsgReq := result.(*anthropic.MessageRequest)
\tif len(msgReq.Tools) != 1 {
\t\tt.Fatalf("got %d tools, want 1: %+v", len(msgReq.Tools), msgReq.Tools)
\t}
\tif msgReq.Tools[0].Name != "get_weather" {
\t\tt.Fatalf("tool name = %q, want get_weather", msgReq.Tools[0].Name)
\t}
}
`;

if (!test.includes(testName)) {
  const marker = "\nfunc TestFromCoreRequest_ImageMessage(t *testing.T) {";
  if (!test.includes(marker)) {
    throw new Error("Could not find expected insertion point in adapter_test.go.");
  }
  test = test.replace(marker, `${testBlock}${marker}`);
  fs.writeFileSync(testPath, test, "utf8");
  console.log(`Patched test: ${testPath}`);
} else {
  console.log("Moon Bridge empty-tool-name test already present.");
}

console.log("Done. Optional verification:");
console.log(`cd "${moonBridgeDir}"`);
console.log(`$env:GOPROXY = 'https://goproxy.cn,direct'`);
console.log(`& 'D:\\Tools\\Codex-use-Deepseek\\.tools\\go\\bin\\go.exe' test ./internal/protocol/anthropic`);

