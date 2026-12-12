---
name: electrical-engineer-mcp
description: 通过统一 MCP 入口核对 EPLAN、PLC 与三类 HMI 的设备、程序、变量和控件。用于同一工站的跨工程追踪、接入排查和任务分派。
---

# 自动化电气工程师 AI MCP 总控

单项工作直接选对应技能。客户端有 engineer_services 时先看已配置的服务，按需用 engineer_check 指定 service 检查。ok 表示工具齐备且状态调用成功。另看设计器连接、编辑器、API、工程附着和每个子后端状态。诊断不需要打开工程。

使用 engineer_guide 传 service 取得下表的操作说明。先用 engineer_tools 传 service 和 query 查看工具入参。compact 为 true 时仅列名称。即使本页为空也按 nextCursor 续查。用 engineer_call 传 service、tool 和 arguments。已直接注册原生 MCP 时可直接使用同名原生工具。连续操作保持同一会话，断开后重新发现并核对路径、PID 和当前版本。修改超时后先回读，避免重复提交。

| 服务 | 任务 |
| --- | --- |
| eplan | [原生图纸与接线](../electrical-eplan/SKILL.md) |
| plc-mcp | [九个平台的本地程序读取](../electrical-plc/SKILL.md) |
| inovance | [独立汇川服务](../electrical-inoproshop/SKILL.md) |
| weintek | [威纶通 EasyBuilder Pro](../electrical-weintek/SKILL.md) |
| wincc-unified | [西门子 Unified](../electrical-wincc/SKILL.md) |
| mcgs | [昆仑通态 Pro、Stu、嵌入版](../electrical-mcgs/SKILL.md) |

## 联查同一工站

优先沿用户指出的信号取证。以电机启动为例，分别定位触摸屏按钮写入的命令、PLC 接收和执行条件、输出端子以及运行反馈。HMI 内部变量需要从宏或地址表找到映射，PLC 内部命令可以没有物理端子。只凭名称相似保留待确认。

每个信号用一行列出工站与设备、信号用途、EPLAN 页和端子、控制器与 PLC 例程及符号、HMI 窗口与控件、读写方向、证据或差异。核对位宽、偏移、类型、缩放和版本。标明未覆盖的文件或离线快照。仅要求查阅时返回原文与位置。修改后分别交代保存回读、编译和运行验证。
