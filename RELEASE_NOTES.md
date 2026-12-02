# Fireki Studio 1.0.0

面向 Fireki 社区的简体中文版本。

## 本版更新

- **Fork 说明**：本项目基于 [GTAW Log Studio](https://github.com/create-tools/GTAW-Log-Studio)（作者 Altay，MIT License）二次开发，由 Fireki 社区维护。
- **KOOK OAuth2 登录**：新增 KOOK 一键授权登录，标题栏显示头像与昵称，支持退出登录。
- **截图工坊权限**：截图工坊与全部截图入口仅对完成 KOOK 登录的用户开放；未登录点击会弹出登录窗口，登录成功后自动继续原操作。
- **PHP 登录后台**：新增 `server/`（MySQL）后台，含 OAuth2 授权码流程、登录态校验、心跳、使用人数统计看板，以及可选的 KOOK 机器人登录通知。
- **网站 OAuth2 登录**：`https://studio.ayko.cn` 使用 KOOK OAuth2 登录，提供个人中心与使用统计，不再使用账号密码。
- **站点与管理后台**：公开首页改为产品落地页；后台提供控制台、机器人、欢迎、DeepSeek AI、在玩状态、GitHub 推送与运行日志，支持深夜/白天主题。
- **KOOK 机器人**：欢迎新成员、DeepSeek 角色扮演回复、机器人“在玩”状态、GitHub push/PR/issues 推送，全部可在后台自定义。
- **品牌替换**：GTAW Log Studio 全面更名为 **Fireki Studio**，启用全新 Fireki 风格图标与横幅。
- **简体中文化**：界面仅保留简体中文，移除英语、土耳其语、俄语、法语、西班牙语。
- **链接更新**：论坛入口改为 `https://forum.ls-rp.cn`，UCP 入口改为 `https://ucp.ls-rp.cn`。
- **移除 Facebrowser**：标题栏入口与设置项均已删除。
- **本地化细节**：场次、频道、无线电、截图工坊、导出、提示音等文案全部汉化；导出文件名改为 `lsrp_*`。
- **数据目录**：新版本使用 `Fireki-Log-Studio` 数据目录，首次启动会自动迁移旧版设置与本地缓存。

## 功能概览

- FiveM 聊天实时捕获与场次归档
- IC / `/me` / `/do` / 无线电 / 电话短信 / PM / OOC 频道解析
- 纯净 RP 筛选、发言人过滤、时间窗口、正则搜索
-截图工坊：透明聊天框、场景拆分、黑底抠图、手机样机、打码
- 论坛 BBCode / 纯文本 / JSON 导出
- 自动备份、AFK 声音提醒、系统托盘

## 安装

- 安装版：`Fireki Studio Setup 1.0.0.exe`
- 便携版：`Fireki Studio 1.0.0.exe`

## 说明

本软件为独立开源社区工具，并非 GTA World、FiveM 或 Rockstar Games 官方产品。
