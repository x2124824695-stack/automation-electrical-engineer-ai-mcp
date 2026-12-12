---
name: electrical-inoproshop
description: 用独立汇川 MCP 或多品牌 PLC 服务里的 inovance 后端核对工程会话、读取 POU、定位调用和回读修改。
---

# 汇川 InoProShop 工程会话

先确定使用独立 inovance 服务还是 plc-mcp 内的 inovance 后端，沿用已有会话。后者用 plc_tools 查询，再由 plc_call 转发。独立服务在总控中以 engineer_tools 发现工具。检查 get_capabilities 的模式、Profile、readOnly 和 attachExisting，结合 get_session_status 核对 watcher。

对已打开工程用 connect_to_open_project 核对 verified、目标路径和 PID。仅在返回需要接入脚本时按当前服务指示执行一次。按任务配置、程序实例和实际对象路径定位 get_pou_code，区分声明、实现和动作。保留当前 IDE 未保存版本的标识。

仅在修改任务里对命中的对象进行编辑。用读回内容的哈希核对 expectedHash。发生超时查询 get_command_status 并确认旧值与新值。编译核查诊断和错误数，保存后重新读取相关对象。会话归属冲突时先查原有会话。
