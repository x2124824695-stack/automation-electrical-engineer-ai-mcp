---
name: electrical-eplan
description: 用 EPLAN MCP 发现原生操作，按工程路径、页号、位号和接点核对电气图纸、PLC I/O 和跨页引用。
---

# EPLAN 原生图纸核对

先调用 eplan_status 查看 connected 和 api_loaded。需要连接时用 eplan_versions、eplan_servers 选择实际实例。连接后用 ProjectLinkFilePath 确认目标工程。查阅已打开工程时先取页表，再按完整位号、功能和端子定位。

在 discovery 模式用 eplan_tools_search 传 query，再用 eplan_tools_describe 传 names 数组，按结果向 eplan_tools_call 传 name 和 arguments。服务工具列表的分页和原生操作搜索分别处理。读 I/O 时保留模块、通道、地址、实际两端接点、页号及电位，跨页时查两端引用。

制作或返修图纸时优先沿用本机 eplan-drawing-agent 及其原理图、安装布局规范。按本次资料核实器件针脚和原生符号。先验证代表页。保存后检查原生 Connection 和同版导出图。遇到超时先查 in_flight_action 和原生对象，确认修改结果后再决定后续动作。
