#!/usr/bin/env node
const { readFileSync } = require('node:fs');
const { Command } = require('commander');
const { z } = require('zod');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { SerialQueue } = require('./serial');

const service = z.enum(['eplan', 'plc-mcp', 'weintek', 'inovance']);
const launch = z.object({
  command: z.string().min(1),
  args: z.array(z.string()).optional(),
  cwd: z.string().optional(),
  env: z.record(z.string()).optional(),
  timeoutMs: z.number().int().positive().max(2147483647).default(180000),
}).strict();
const settings = z.object({ services: z.record(service, launch) }).strict();
const version = require('../package.json').version;

function json(value) {
  return { content: [{ type: 'text', text: JSON.stringify(value) }] };
}

async function main() {
  const cli = new Command().requiredOption('--config <file>', 'local stdio service configuration');
  cli.parse();
  const { services } = settings.parse(JSON.parse(readFileSync(cli.opts().config, 'utf8').replace(/^\uFEFF/, '')));
  const server = new McpServer({ name: 'automation-electrical-engineer-ai-mcp', version }, {
    instructions: 'Use engineer_services, then engineer_tools for the native schema. Call only the tool needed for the requested operation. Read local PLC source with plc_read_program. A disconnected engineering session or a timeout requires checking the project state before repeating a write.',
  });
  const clients = new Map();
  const queues = new Map(service.options.map(id => [id, new SerialQueue()]));
  let closing = false;

  async function connect(id) {
    const config = services[id];
    if (!config) throw new Error('Service is not configured: ' + id);
    if (closing) throw new Error('Gateway is closing');
    const current = clients.get(id);
    if (current) return current;
    const client = new Client({ name: 'electrical-engineer-' + id, version });
    const transport = new StdioClientTransport({
      command: config.command, args: config.args, cwd: config.cwd, env: config.env, stderr: 'inherit',
    });
    clients.set(id, client);
    client.onclose = () => { if (clients.get(id) === client) clients.delete(id); };
    try {
      await client.connect(transport, { timeout: config.timeoutMs });
      return client;
    } catch (error) {
      if (clients.get(id) === client) clients.delete(id);
      await client.close().catch(() => undefined);
      throw error;
    }
  }

  server.tool('engineer_services', '列出本地已配置的工程服务和当前 MCP 会话状态。', {}, () =>
    json(Object.keys(services).map(id => ({ service: id, session: clients.has(id) ? 'started' : 'idle' }))));

  server.tool('engineer_tools', '发现所选服务的原生工具、参数及下一页游标。', {
    service, cursor: z.string().optional(),
  }, ({service: id, cursor}) => queues.get(id).run(async () => {
    const client = await connect(id);
    return json(await client.listTools({ cursor }, { timeout: services[id].timeoutMs }));
  }));

  server.tool('engineer_call', '在同一后端会话调用已发现的工具。参数及读写权限由对应服务定义。', {
    service, tool: z.string().min(1), arguments: z.record(z.unknown()).optional(),
  }, ({service: id, tool, arguments: args}) => queues.get(id).run(async () => {
    const client = clients.get(id);
    if (!client) throw new Error('Discover this service with engineer_tools first; verify context after a disconnect.');
    const result = await client.callTool({ name: tool, arguments: args ?? {} },
      undefined, { timeout: services[id].timeoutMs });
    if (!Array.isArray(result.content)) throw new Error('Backend did not return MCP tool content');
    return result;
  }));

  const stop = async () => {
    if (closing) return;
    closing = true;
    await Promise.allSettled([...clients.values()].map(client => client.close()));
    await server.close();
  };
  server.server.onclose = () => { void stop(); };
  process.stdin.once('end', () => { void stop(); });
  process.once('SIGINT', () => { void stop(); });
  process.once('SIGTERM', () => { void stop(); });
  await server.connect(new StdioServerTransport());
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
