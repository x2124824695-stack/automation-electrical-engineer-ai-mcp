import { expect, it } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

it('discovers and calls the bundled InoProShop backend through the gateway', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'engineer-gateway-'));
  const config = join(dir, 'services.json');
  writeFileSync(config, JSON.stringify({ services: { inovance: {
    command: process.execPath,
    args: [resolve('dist/bin.js'), '--codesys-path', process.execPath, '--codesys-profile', 'TEST',
      '--workspace', dir, '--read-only', '--no-auto-launch'],
  } } }));
  const client = new Client({ name: 'gateway-test', version: '1' });
  const transport = new StdioClientTransport({ command: process.execPath,
    args: [resolve('dist/engineer.js'), '--config', config], stderr: 'ignore' });
  try {
    await client.connect(transport);
    const unconfigured = await client.callTool({ name: 'engineer_tools', arguments: { service: 'eplan' } });
    expect(unconfigured.isError).toBe(true);
    const tools = await client.callTool({ name: 'engineer_tools', arguments: { service: 'inovance' } });
    expect(tools.isError).not.toBe(true);
    expect(JSON.stringify(tools.content)).toContain('get_capabilities');
    const response = await client.callTool({ name: 'engineer_call', arguments: {
      service: 'inovance', tool: 'get_capabilities', arguments: {},
    } });
    expect(response.isError).not.toBe(true);
    expect(response.structuredContent?.result).toMatchObject({ readOnly: true });
    const invalid = await client.callTool({ name: 'engineer_call', arguments: { service: 'inovance', tool: 'missing_tool' } });
    expect(invalid.isError).toBe(true);
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
