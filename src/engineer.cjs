#!/usr/bin/env node
const { readFileSync } = require('node:fs');
const { join, isAbsolute } = require('node:path');
const { Command } = require('commander');
const { z } = require('zod');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { SerialQueue } = require('./serial');

const adapters = {
  eplan: { guide: 'electrical-eplan', probe: 'eplan_status', required: ['eplan_tools_search', 'eplan_tools_describe', 'eplan_tools_call'] },
  'plc-mcp': { guide: 'electrical-plc', probe: 'plc_backends', required: ['plc_read_program', 'plc_tools', 'plc_call'] },
  inovance: { guide: 'electrical-inoproshop', probe: 'get_capabilities', required: ['get_pou_code'] },
  weintek: { guide: 'electrical-weintek', probe: 'environment', required: ['inspect_native_hmi', 'visual_design_catalog'] },
  'wincc-unified': { guide: 'electrical-wincc', probe: 'wincc_status', required: ['wincc_attach', 'wincc_snapshot', 'wincc_read_screen_bindings'] },
  mcgs: { guide: 'electrical-mcgs', probe: 'mcgs_status', required: ['mcgs_inspect_project_file'] },
};
const service = z.enum(Object.keys(adapters));
const launch = z.object({
  command: z.string().min(1),
  args: z.array(z.string()).optional(),
  cwd: z.string().optional(),
  env: z.record(z.string()).optional(),
  timeoutMs: z.number().int().positive().max(2147483647).default(180000),
}).strict();
const settings = z.object({ services: z.record(service, launch)
  .refine(value => Object.keys(value).length > 0, 'Configure at least one service') }).strict();
const version = require('../package.json').version;

// Some WinCC transfer tools use JSON Schema's boolean form. The JS SDK
// expects an object at this depth. Preserve both schema meanings.
class WinCCTransport extends StdioClientTransport {
  async start() {
    const receive = this.onmessage;
    this.onmessage = (message, extra) => {
      if (Array.isArray(message.result?.tools)) {
        for (const tool of message.result.tools) {
          const properties = tool?.outputSchema?.properties;
          if (properties?.result === true) properties.result = {};
          if (properties?.result === false) properties.result = { not: {} };
        }
      }
      receive(message, extra);
    };
    await super.start();
  }
}

function json(value) {
  return { content: [{ type: 'text', text: JSON.stringify(value) }] };
}

function guide(id) {
  const name = id ? adapters[id].guide : 'electrical-engineer-mcp';
  return readFileSync(join(__dirname, '..', 'skills', name, 'SKILL.md'), 'utf8');
}

function summarize(id, result) {
  const text = result.content.find(item => item.type === 'text')?.text;
  const data = text ? JSON.parse(text) : result.structuredContent;
  if (!data || data.ok === false) throw new Error('Backend status check failed');
  switch (id) {
    case 'plc-mcp': return { backends: data.map(item => item.id) };
    case 'eplan': return { designerConnected: data.connected, apiLoaded: data.api_loaded };
    case 'weintek': return { editorExists: data.editor_exists, version: data.version };
    case 'wincc-unified': return { apiAvailable: data.tia_probe_ok, instances: data.tia?.instances?.length, attached: data.tia?.connected };
    case 'mcgs': return { backends: data.backends, skills: data.skills, skillPython: data.skill_python };
    case 'inovance': return { readOnly: data.readOnly, mode: data.mode };
  }
}

async function main() {
  const cli = new Command().requiredOption('--config <file>', 'local stdio service configuration');
  cli.parse();
  const { services } = settings.parse(JSON.parse(readFileSync(cli.opts().config, 'utf8').replace(/^\uFEFF/, '')));
  const server = new McpServer({ name: 'automation-electrical-engineer-ai-mcp', version }, {
    instructions: 'Start with engineer_services and engineer_guide. Use engineer_check for read-only diagnostics, engineer_read_program for local PLC source, or engineer_tools then engineer_call in the same session. Verify project state after a timeout or disconnect.',
  });
  const clients = new Map();
  const discovered = new WeakMap();
  const queues = new Map(service.options.map(id => [id, new SerialQueue()]));
  let closing = false;

  async function connect(id) {
    const config = services[id];
    if (!config) throw new Error('Service is not configured: ' + id);
    if (closing) throw new Error('Gateway is closing');
    const current = clients.get(id);
    if (current) return current;
    const client = new Client({ name: 'electrical-engineer-' + id, version });
    const Transport = id === 'wincc-unified' ? WinCCTransport : StdioClientTransport;
    const transport = new Transport({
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

  async function list(id, cursor, signal) {
    signal.throwIfAborted();
    const client = await connect(id);
    const page = await client.listTools({ cursor }, { timeout: services[id].timeoutMs, signal });
    const names = discovered.get(client) ?? new Set();
    for (const tool of page.tools) names.add(tool.name);
    discovered.set(client, names);
    return page;
  }

  async function invoke(id, tool, args, signal) {
    signal.throwIfAborted();
    const client = clients.get(id);
    if (!client || !discovered.get(client)?.has(tool)) {
      throw new Error('Use engineer_tools to discover ' + tool + ' in this session. Verify context after a disconnect.');
    }
    const result = await client.callTool({ name: tool, arguments: args }, undefined,
      { timeout: services[id].timeoutMs, signal });
    if (!Array.isArray(result.content)) throw new Error('Backend did not return MCP tool content');
    return result;
  }

  async function inventory(id, signal) {
    const names = new Set();
    const seen = new Set();
    let cursor;
    do {
      if (seen.has(cursor)) throw new Error('Backend repeated its tools cursor');
      seen.add(cursor);
      const page = await list(id, cursor, signal);
      for (const tool of page.tools) names.add(tool.name);
      cursor = page.nextCursor;
    } while (cursor);
    return names;
  }

  server.tool('engineer_guide', '读取随包的调用技能。省略 service 获取跨工程核对流程。',
    { service: service.optional() }, ({ service: id }) => ({ content: [{ type: 'text', text: guide(id) }] }));

  server.tool('engineer_check', '只读检查指定服务或所有已配置服务的工具清单和运行状态。', {
    service: service.optional(),
  }, async ({ service: id }, { signal }) => {
    const targets = id ? [id] : Object.keys(services);
    const reports = await Promise.all(targets.map(key => queues.get(key).run(async () => {
      try {
        const names = await inventory(key, signal);
        const { probe, required } = adapters[key];
        const missing = [probe, ...required].filter(name => !names.has(name));
        if (!names.has(probe)) return { service: key, ok: false, missing };
        const status = await invoke(key, probe, {}, signal);
        if (status.isError) throw new Error(probe + ' failed');
        return { service: key, ok: missing.length === 0, count: names.size, missing, ...summarize(key, status) };
      } catch (error) {
        return { service: key, ok: false, error: error.message };
      }
    })));
    return { ...json(reports), isError: reports.some(report => !report.ok) };
  });

  server.tool('engineer_read_program', '读取 PLC 本地程序。先传绝对路径列对象，再原样传 object 读取正文，用 nextOffset 续读。', {
    path: z.string().refine(isAbsolute, 'Provide an absolute local project path'),
    object: z.string().min(1).optional(), encoding: z.string().min(1).optional(),
    offset: z.number().int().nonnegative().optional(),
  }, (args, { signal }) => queues.get('plc-mcp').run(async () => {
    const id = 'plc-mcp';
    const client = clients.get(id);
    if (!client || !discovered.get(client)?.has('plc_read_program')) await inventory(id, signal);
    return invoke(id, 'plc_read_program', args, signal);
  }));

  server.tool('engineer_tools', '发现原生工具。query 按名称或说明筛选当前页，compact 仅返回名称。即使当前页无匹配也须检查 nextCursor。', {
    service, cursor: z.string().optional(), query: z.string().optional(), compact: z.boolean().optional(),
  }, ({service: id, cursor, query, compact}, { signal }) => queues.get(id).run(async () => {
    const page = await list(id, cursor, signal);
    const filter = query?.trim().toLowerCase();
    if (filter) page.tools = page.tools.filter(tool =>
      (tool.name + ' ' + (tool.description ?? '')).toLowerCase().includes(filter));
    if (compact) page.tools = page.tools.map(({ name }) => ({ name }));
    return json(page);
  }));

  server.tool('engineer_call', '在同一后端会话调用已发现的工具。参数及读写权限由对应服务定义。', {
    service, tool: z.string().min(1), arguments: z.record(z.unknown()).optional(),
  }, ({service: id, tool, arguments: args}, { signal }) =>
    queues.get(id).run(() => invoke(id, tool, args ?? {}, signal)));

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
