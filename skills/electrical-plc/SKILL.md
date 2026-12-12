---
name: electrical-plc
description: 从本地 PLC 工程或导出文件取回程序正文，按平台选择文件、后端或原生 IDE，保留对象位置与解码范围。
---

# PLC 本地程序读取

先确认绝对路径和文件扩展名。总控可直接用 engineer_read_program，原生服务用 plc_read_program。首轮传 {"path":"D:/Projects/Line.L5X"}。再传 {"path":"D:/Projects/Line.L5X","object":"MainProgram/MainRoutine"}，对象名取自上轮结果。目录翻页按对象计数，正文翻页按字符计数。把 nextOffset 原样传给 offset，切换对象时从 0 开始。返回空页或重复游标时检查文件版本和对象选择，避免重复拼接。

| 平台 | 首选输入和结果 |
| --- | --- |
| rockwell | Studio 5000 的 L5X，按程序或 AOI 选例程，保留 RLL 梯级号或 ST。ACD 需导出。 |
| mitsubishi | GX Works2 的 GXW。按原生对象选 IL。若返回 decoder report，列出覆盖率和缺失部分。 |
| omron | Sysmac Studio 已解包的 Solution 目录，按正文实体 ID 取 ST。检查同名 POU 和作用域。 |
| delta | ISPSoft 的 ISP，读容器内 POU。WPLSoft DVP 另需匹配的导出。 |
| panasonic | FPWIN Pro 导出 ASC 或 ST，乱码时按实际来源指定 encoding，例如 gbk 或 cp932。 |
| beckhoff | TwinCAT 的 TcPOU 或 plcproj 内显式引用的 TcPOU。外链成员单独提供文件。 |
| codesys | PLCopen TC6 XML 的 POU、Action、Transition。图形语言保留节点和连线。原生 .project 走 IDE。 |
| tia | 博途经匹配版本的 Openness，确认工程、PLC 名和块路径后读取。 |
| inovance | 经 InoProShop Profile 和工程会话读取，[汇川工作流](../electrical-inoproshop/SKILL.md)。 |

涉及原生 IDE 时先调用 plc_backends，再用 plc_tools 按 backend 和 query 取参数，用 plc_call 传 backend、tool 和 arguments。按后端实际返回的工具范围操作。读取交付应给出实际例程、语言和源码片段，说明图形表示、加密块或未解码部分。
