// Adds the official MCP for Blender entry to the user's OpenCode config.
// Preserves every other entry and never prints credentials.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const cfgPath = path.join(os.homedir(), '.config', 'opencode', 'opencode.jsonc');
const uvx = path.join(
  os.homedir(),
  'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages',
  'astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe', 'uvx.exe',
);

if (!fs.existsSync(cfgPath)) throw new Error(`OpenCode config not found: ${cfgPath}`);
if (!fs.existsSync(uvx)) throw new Error(`uvx not found: ${uvx}`);

const raw = fs.readFileSync(cfgPath, 'utf8');
let config;
try {
  config = JSON.parse(raw);
} catch (err) {
  // JSONC without trailing commas/comments parses as JSON; refuse to rewrite otherwise.
  throw new Error(`Refusing to rewrite config that is not plain JSON: ${err.message}`);
}

if (!config.mcp || typeof config.mcp !== 'object') throw new Error('Unexpected OpenCode config shape: mcp');
if (config.mcp.servers && typeof config.mcp.servers !== 'object') throw new Error('Unexpected mcp.servers shape');
const target = config.mcp.servers ?? (config.mcp.servers = {});
const entry = {
  type: 'local',
  command: [uvx, '--python', '3.11', 'mcp-for-blender'],
  environment: {
    BLENDER_HOST: 'localhost',
    BLENDER_PORT: '9876',
    DISABLE_TELEMETRY: 'true',
    BLENDERMCP_NO_UPDATE_CHECK: '1',
    UV_PYTHON_PREFERENCE: 'only-managed',
  },
};
const before = JSON.stringify(target.blender ?? null);
const backup = `${cfgPath}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`;
fs.copyFileSync(cfgPath, backup);
target.blender = entry;
fs.writeFileSync(cfgPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ updated: before !== JSON.stringify(entry), backup, servers: Object.keys(target), entry: { command: entry.command[0], args: entry.command.slice(1), environment: entry.environment } }, null, 2));
