# 自动化电气工程师 AI MCP 工具

一个本地 stdio MCP 入口可以调用 EPLAN、多品牌 PLC、威纶通 EasyBuilder Pro、西门子 WinCC Unified 和昆仑通态 MCGS。总控按需启动服务并复用会话。仓库自带汇川 InoProShop 服务，其余服务使用工作站已安装的版本。

## 安装

在装有 Node.js 的工作站执行以下命令。使用多品牌 PLC 工具包时按该包要求使用 Node.js 24+。

```sh
npm ci --ignore-scripts
npm run build
```

使用已构建的 `.tgz` 时，在本地工具目录运行 `npm install --ignore-scripts ./automation-electrical-engineer-ai-mcp-2.1.0.tgz` 安装依赖。此时下方配置中脚本的位置为该目录下的 `node_modules/automation-electrical-engineer-ai-mcp/dist/engineer.js`。

复制 [后端配置示例](config/engineer.example.json) 到本机，例如 `C:/Tools/engineer.local.json`。只填写已经安装的服务，并将各服务实际的 stdio `command`、`args`、`env` 及可选 `cwd` 填入。示例中的路径需要替换为实际绝对路径。在 MCP 客户端注册总控，例如 Codex 配置如下。

```toml
[mcp_servers.electrical-engineer]
command = "node"
args = ["C:/Tools/automation-electrical-engineer-ai-mcp/dist/engineer.js", "--config", "C:/Tools/engineer.local.json"]
tool_timeout_sec = 240
```

只有汇川软件时，后端配置也可只含 `services.inovance`。其值使用 [汇川配置示例](config/mcp.example.json) 中的 `command` 和 `args`，将脚本指向本仓库的 `dist/bin.js`。原有 `inoproshop-mcp` 命令和直接调用方式继续可用。[汇川使用手册与验证范围](INOPROSHOP.md)

## 使用随包技能

直接调用 `engineer_guide` 可读[跨工程联查流程](skills/electrical-engineer-mcp/SKILL.md)。传入 `service` 可查看对应操作指南。七个技能随安装包提供，读取指南时无需启动工程软件。Codex 用户也可在源码或安装包根目录运行 `.\Install-Skills.ps1`。默认保留本机改过的文件，按名称安装用 `-Name electrical-plc`，更新指定技能加 `-UpdateExisting`。

| 任务 | 直接调用 |
| --- | --- |
| 查看已配置服务 | `engineer_services` |
| 检查接入 | `engineer_check` 传入 service 检查一项，省略时并行检查所有已配置服务。ok 表示 MCP 端点及调用正常，工程连接与编辑器状态单列。 |
| 搜索工具 | `engineer_tools` 支持 query 和 compact。先用 compact 列名，再按名称取完整参数结构。按 nextCursor 继续查后续页。 |
| 读程序正文 | `engineer_read_program` 传入绝对 path，按返回的 object 读正文。需要本机 plc-mcp。 |
| 核对触摸屏 | 选择 [威纶通](skills/electrical-weintek/SKILL.md)、[WinCC Unified](skills/electrical-wincc/SKILL.md) 或 [MCGS](skills/electrical-mcgs/SKILL.md) 工作流。 |

## 用总控读本地工程

1. 调用 `engineer_services` 看已配置的服务。调用 `engineer_tools` 并传入 `{"service":"plc-mcp"}`，返回原生工具参数。若有 `nextCursor`，可传给 `cursor` 查看下一页。
2. 用 `engineer_call` 传入下方参数列出程序对象。把返回的对象名原样放入 `arguments.object` 再调一次即可读正文。大文件按返回的 `nextOffset` 翻页。

```json
{"service":"plc-mcp","tool":"plc_read_program","arguments":{"path":"D:/Projects/Line.L5X"}}
```

3. 要核对图纸，发现 `eplan` 的工具并调用 `eplan_status`，连接目标工程后读取对应页和端子。要核对触摸屏，发现 `weintek` 的工具，再用 `inspect_native_hmi` 读取工作区内指定工程的窗口和控件。用实际 PLC 符号、I/O 映射和 HMI 设备地址追踪同一信号。

每个后端独立排队。调用超时或连接断开后，先核对工程状态再继续修改。总控按所选后端及其现有权限转发调用，不向工程文件或硬件自动下发任务。

## PLC 平台与读取范围

以下是配套多品牌 PLC 服务中的平台。可通过总控调用 `plc_backends` 查询本机实际清单，调用 `plc_tools` 查询各平台提供的工具。

| 平台 | 后端 ID | 本地程序读取入口 |
| --- | --- | --- |
| 西门子 TIA Portal V21 | `tia` | 经 TIA Openness 后端访问工程，需匹配的博途环境 |
| 汇川 InoProShop | `inovance` | 经匹配的 IDE 和 Profile 读取 POU 声明与实现 |
| Rockwell Studio 5000 | `rockwell` | L5X 导出文件，支持 RLL、ST 和 AOI 例程；ACD 需另行导出 |
| 三菱 GX Works2 | `mitsubishi` | GXW，按对象读取 IL，部分程序返回解码覆盖报告 |
| 欧姆龙 Sysmac Studio | `omron` | 已解包的 Solution 目录，按实体 ID 读取 ST |
| 台达 ISPSoft | `delta` | ISP 工程内的 POU 源码；校验限于支持的容器布局 |
| 松下 FPWIN Pro | `panasonic` | 工程导出的 ASC 或 ST 文件 |
| 倍福 TwinCAT 3 | `beckhoff` | TcPOU，或从 plcproj 索引工程内引用的 TcPOU |
| CODESYS V3.5 | `codesys` | PLCopen TC6 XML；原生 .project 需匹配的 IDE 和 ScriptEngine |

公开仓库提供总控和汇川后端的源码。跨品牌能力依赖对应的本地服务，工程格式、CPU、软件版本和已有许可都会影响可读取的内容。
