import { expect, it } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

it('normalizes boolean WinCC output schemas and preserves discovery cursors', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'engineer-wincc-'));
  const config = join(dir, 'services.json');
  const fixture = `
    require('node:readline').createInterface({input:process.stdin}).on('line', line => {
      const {id, method, params} = JSON.parse(line);
      if (id === undefined) return;
      const result = method === 'initialize'
        ? {protocolVersion: params.protocolVersion, capabilities:{tools:{}}, serverInfo:{name:'test',version:'1'}}
        : {tools:[{name:'wincc_transfer_test',inputSchema:{type:'object'},
            outputSchema:{type:'object',properties:{result:!params.cursor}}}],
            ...(params.cursor ? {} : {nextCursor:'second'})};
      console.log(JSON.stringify({jsonrpc:'2.0',id,result}));
    });`;
  writeFileSync(config, JSON.stringify({ services: { 'wincc-unified': {
    command: process.execPath, args: ['-e', fixture],
  } } }));
  const client = new Client({name:'schema-test', version:'1'});
  try {
    await client.connect(new StdioClientTransport({ command: process.execPath,
      args: [resolve('dist/engineer.js'), '--config', config] }));
    for (const cursor of [undefined, 'second']) {
      const response = await client.callTool({ name: 'engineer_tools', arguments: { service: 'wincc-unified', cursor } });
      expect(response.isError).not.toBe(true);
      const page = JSON.parse((response.content as {text: string}[])[0].text);
      expect(page.nextCursor).toBe(cursor ? undefined : 'second');
      expect(page.tools[0].outputSchema.properties.result).toEqual(cursor ? {not:{}} : {});
    }
  } finally {
    await client.close();
    rmSync(dir, {recursive:true, force:true});
  }
});

it('discovers and calls the bundled InoProShop backend through the gateway', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'engineer-gateway-'));
  const config = join(dir, 'services.json');
  writeFileSync(config, JSON.stringify({ services: { inovance: {
    command: process.execPath,
    args: [resolve('dist/bin.js'), '--codesys-path', process.execPath, '--codesys-profile', 'TEST',
      '--workspace', dir, '--read-only', '--no-auto-launch'],
  }, mcgs: { command: process.execPath, args: ['-e', 'process.exit(1)'] } } }));
  const client = new Client({ name: 'gateway-test', version: '1' });
  const transport = new StdioClientTransport({ command: process.execPath,
    args: [resolve('dist/engineer.js'), '--config', config], stderr: 'ignore' });
  try {
    await client.connect(transport);
    for (const service of [undefined, 'plc-mcp', 'inovance', 'eplan', 'weintek', 'mcgs', 'wincc-unified']) {
      const guide = await client.callTool({ name: 'engineer_guide', arguments: { service } });
      expect(guide.isError).not.toBe(true);
      expect(JSON.stringify(guide.content)).toContain('description:');
    }
    const relative = await client.callTool({ name: 'engineer_read_program', arguments: { path: 'line.l5x' } });
    expect(relative.isError).toBe(true);
    const status = await client.callTool({ name: 'engineer_check', arguments: {} });
    expect(status.isError).toBe(true);
    const reports = JSON.parse((status.content as { text: string }[])[0].text);
    expect(reports).toMatchObject([{ service: 'inovance', ok: true, readOnly: true }, { service: 'mcgs', ok: false }]);
    const filtered = await client.callTool({ name: 'engineer_tools',
      arguments: { service: 'inovance', query: 'GET_CAPABILITIES', compact: true } });
    expect(JSON.parse((filtered.content as { text: string }[])[0].text).tools)
      .toContainEqual({ name: 'get_capabilities' });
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
