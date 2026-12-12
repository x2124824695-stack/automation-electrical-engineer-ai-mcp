---
name: electrical-mcgs
description: 用 mcgs 识别 McgsPro、McgsStu 和 MCGSE 工程，核对文件、控件和变量绑定。
---

# 昆仑通态 MCGS 工程检查

先用 mcgs_status 查 pro、embedded 子服务、skills 和 skill_python 的实际状态。对已保存的 Pro .MCP 或 Stu .MCS，给 mcgs_inspect_project_file 传绝对 path，读取版本和表结构。对照文件版本、工程软件和会话选择后端。

打开中的 Pro 用 mcgs_pro_get_project 确认工程路径，再查 mcgs_pro_get_window 与 mcgs_pro_get_device。Stu 原生组态和离线分析按本机 mcgs-engineering 能力执行。嵌入版先查 mcgs_embedded_get_capabilities、mcgs_embedded_detect_environment 和工程快照。HTML 设计稿先用 mcgs_check_html 核对。

检查控件时记录窗口、对象、变量、设备通道与脚本引用。编辑沿用同一目标副本，在同一会话中提交对应的计划，异步任务查回执。保存后回读变化，单列原厂软件重开和运行验证。
