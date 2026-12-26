# CHANGELOG.md

本项目遵循语义化版本。日期采用 `YYYY-MM-DD`。

## [Unreleased]

待完成：真实服务器集成测试、数据库增量迁移、SFTP 传输体验，以及 Electron 与构建工具链升级。

## [0.1.1] - 2026-12-27

### GitHub 首次公开发布

- 保持版本号 0.1.1，以 `v0.1.1` 发布 QueQiao SSH Windows x64 便携版与 SHA256 校验文件。
- 原创内容采用 MIT + NO CLAUDE（MITNC-1.0），保留第三方许可证及此前已经授予的权利；许可证随应用打包。
- 增加第三方许可证汇总及生成脚本，保留安装依赖中附带的原始声明。
- 增加 GitHub 下载、反馈和源码构建入口，说明未签名、真实服务器测试和数据目录等已知限制。
- 公开源码按文件清单从当前提交导出，内部协作文件、迁移记录和私有提交历史保留在原仓库。
- 在原有兼容版本范围内更新 Vue、nanoid、PostCSS、semver、source-map-js 及相关锁定依赖，修复生产 npm 依赖审计告警；完整审计中的 Electron 31 和工具链告警保留为已知限制，发布标记为预发布。

### 2026-12-26 项目迁移

- 项目更名为 Py2606_QueQiaoSSH，软件显示名为 QueQiao SSH（鹊桥 SSH）。
- 从 A_Key/sshTool 迁至 PythonTools 同名目录，SVN 沿用复制历史，Git 单独提取该目录历史。
- 更新软件标题、包名、应用 ID、preload API 与构建名称；保留旧版完整数据目录兼容。
- Windows 构建配置与既有 portable-only 发布约定保持一致，去除遗留 NSIS 目标。

### Added

- 增加目录迁移前准备文档，记录当前目录地图、迁移风险、备份方案、验证命令和功能回归清单。

### 待发布

- 真实 SSH/SFTP 集成测试与错误码整理。
- 数据库 migration runner。
- 连接分组和 SFTP 传输体验完善。

### Changed

- 后续 Windows 版本仅发布 portable 便携版，不再生成或发布 NSIS 安装版。

### 0.1.1 初始修复记录（2026-06-24）

### Fixed

- 修复选择私钥并保存连接时，Vue 响应式对象无法通过 Electron IPC 结构化克隆，出现 `An object could not be cloned.` 的问题。
- 连接配置在传入 preload 前会递归转换为普通数据，确保嵌套标签数组等字段不再保留 Vue Proxy。
- 同步修复端口转发、命令片段、全局设置和批量执行中潜在的同类 IPC 克隆问题。

### Tests

- 增加 Vue 嵌套 Proxy 转换及 `structuredClone` 回归测试。
- 重新执行类型检查、单元测试、生产构建和打包产物启动测试。

## [0.1.0] - 2026-06-24

### Added

- 创建 Electron + Vue 3 + TypeScript + electron-vite 项目骨架。
- 增加主进程、沙箱 preload、renderer 与共享类型分层。
- 增加 SQLite schema、连接/分组/设置/命令片段/known_hosts/端口转发 Repository。
- 增加基于 Electron `safeStorage` 的凭据存储，SQLite 仅保存引用键。
- 实现密码与私钥 SSH 登录、连接超时、keepalive、shell、输入输出、resize 和断线事件。
- 实现首次 Host Key 确认、指纹变化阻断与二次确认替换。
- 实现 xterm.js 多标签终端及标签关闭自动断开。
- 实现 SFTP 浏览、上传、下载、删除、重命名、新建目录、刷新和返回上级。
- 实现本地端口转发及会话断开自动停止。
- 实现命令片段、变量替换、发送与执行。
- 实现无 Agent Linux 轻量监控。
- 实现批量命令执行、并发限制、超时、结果展示和终止。
- 实现主题、终端、SSH、SFTP 与安全设置页面。
- 增加原创 QueQiao 图标生成脚本。
- 增加 NSIS 安装包与 portable 便携版构建配置。
- 增加 TypeScript 检查、Vitest 与打包后启动冒烟测试。

### Fixed

- 修复 ESM 主进程使用 `__dirname` 导致的启动失败。
- 修复沙箱 preload 输出为 ESM 导致 API 无法加载。
- 修复 ESM 对 CommonJS `ssh2` 具名导入失败。
- 修复 electron-builder Windows 产物 `${target}` 命名宏错误。
- 修复 Vue 响应式 Proxy 传入 Electron IPC 时出现 `An object could not be cloned.`。
- 修复批量任务取消后仍继续运行当前 SSH 命令。
- 使终端字体、字号、行高、光标、右键粘贴和选中复制设置实际生效。

### Security

- 启用 context isolation、renderer sandbox，禁用 node integration 与新窗口。
- IPC 增加 ID、端口、会话、远程路径和输入长度校验。
- SQL 全部使用参数化查询。
- 生产依赖审计结果为零已知漏洞（构建当日）。

### Known limitations

- Windows 安装包尚未配置代码签名。
- 当前 SFTP 只删除空目录，尚无递归传输、进度和取消。
- 尚未完成真实服务器集成测试矩阵。
- portable 数据目录策略仍需进一步明确。
