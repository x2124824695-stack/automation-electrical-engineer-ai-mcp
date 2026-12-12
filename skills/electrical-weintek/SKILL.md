---
name: electrical-weintek
description: 用威纶通 MCP 读取 EasyBuilder Pro 工程，检查窗口、控件、地址及编译证据。
---

# 威纶通原生工程与画面核对

先用 environment 确认工作区和编辑器。查已有工程时，inspect_native_hmi 传工作区内的 path 列窗口，再传 window 查控件或传 address 查直接引用。宏、间接地址和本机 LB/LW 到 PLC 的映射分别取证。记录设备、地址、数据类型、量纲及按钮动作。

新建 1024×600 画面先读 visual_design_catalog 和适用设计指南，经 export_machine_profile、build_visual_hmi 后用 visual_page_preview 核对总览和密集页。800×480 本地变量工作流用 prepare_native_hmi 核对预览和可写点，把同版 plan_path 和 plan_sha256 传给 build_native_hmi 及 audit_native_hmi。使用新输出目录。

需要编译时先确认编辑器中的目标副本，再用 compile_project 读诊断。有对应计划和编译凭据时给 verify_native_build 传 evidence_path、path、plan_path、plan_sha256。报告原生回读、编译和运行验证各自的证据。
