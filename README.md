# 自动化电气工程师 AI MCP 工具

一个本地 stdio MCP 入口可以调用 EPLAN、PLC 和威纶通 EasyBuilder Pro。总控从配置中启动所需服务，读取其工具定义，并在同一客户端会话里复用后端连接。仓库自带汇川 InoProShop 服务；EPLAN、多品牌 PLC 和威纶通服务使用工作站已安装的版本。

## 安装

在装有 Node.js 的工作站执行以下命令。使用多品牌 PLC 工具包时按该包要求使用 Node.js 24+。

```sh
npm ci --ignore-scripts
npm run build
```

也可在 [GitHub Releases](https://github.com/x2124824695-stack/automation-electrical-engineer-ai-mcp/releases) 下载已构建的 `.tgz`。在本地工具目录运行 `npm install --ignore-scripts ./automation-electrical-engineer-ai-mcp-2.0.0.tgz` 安装依赖。此时下方配置中脚本的位置为该目录下的 `node_modules/automation-electrical-engineer-ai-mcp/dist/engineer.js`。

复制 [后端配置示例](config/engineer.example.json) 到本机，例如 `C:/Tools/engineer.local.json`。只填写已经安装的服务，并将各服务实际的 stdio `command`、`args`、`env` 及可选 `cwd` 填入。示例中的路径需要替换为实际绝对路径。在 MCP 客户端注册总控，例如 Codex 配置如下。

```toml
[mcp_servers.electrical-engineer]
command = "node"
args = ["C:/Tools/automation-electrical-engineer-ai-mcp/dist/engineer.js", "--config", "C:/Tools/engineer.local.json"]
tool_timeout_sec = 240
```

只有汇川软件时，后端配置也可只含 `services.inovance`。其值使用 [汇川配置示例](config/mcp.example.json) 中的 `command` 和 `args`，将脚本指向本仓库的 `dist/bin.js`。原有 `inoproshop-mcp` 命令和直接调用方式继续可用。[汇川使用手册与验证范围](INOPROSHOP.md)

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
