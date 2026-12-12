---
name: electrical-wincc
description: 用 wincc-unified 服务绑定 TIA 实例，核对 HMI 画面、PLC 连接、变量和编译结果。
---

# WinCC Unified 工程与画面核对

wincc_status 检查 tia_probe_ok、已加载的 API、实例和各 profile 状态。从同一实例选取 PID 和完整工程路径给 wincc_attach 的 instance_id、project_path。没有运行中的实例时仅报告 API 与工具能力。多屏工程用 wincc_list_devices 选设备。

先取 wincc_snapshot，按实际画面路径向 wincc_read_screen_bindings 传 screen_path。结合 wincc_list_connections 和 wincc_list_tags 检查连接设备、类型和方向。PLC 端另由 plc-mcp 在同一工程路径下核对控制器和符号。两侧修改按次序执行，保存前核实同一工程内未保存内容。

修改后回读属性和绑定，用 wincc_check_layout 核对布局，再用 wincc_compile 看诊断，确认目标后调用 wincc_save_project。释放本次附着用 wincc_detach。布局预览、工程编译和 Runtime 验证分别记录。
