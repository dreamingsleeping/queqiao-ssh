# QueQiao SSH

鹊桥 SSH · 当前版本 **0.1.1** · Windows 10/11 x64

QueQiao SSH 是一款原创、轻量、local-first 的 Windows SSH/SFTP 桌面客户端。技术栈为 Electron、Vue 3、TypeScript、xterm.js、ssh2、SQLite、Pinia 与 Naive UI。

[下载 Windows 便携版](https://github.com/dreamingsleeping/queqiao-ssh/releases/tag/v0.1.1) · [用户手册](doc/用户手册.md) · [构建与运维](doc/运维文档.md) · [反馈问题](https://github.com/dreamingsleeping/queqiao-ssh/issues)

这是早期版本，尚未配置 Windows 代码签名，也未完成真实服务器及 Windows 10/11 的完整集成测试。SFTP 递归传输、进度和取消，以及数据库增量迁移仍待完善。下载后请核对 Release 附带的 SHA256；首次使用建议先连接测试服务器。

本次发布已修复生产 npm 依赖的审计告警；完整审计仍报告 Electron 31 和构建/测试工具的已知漏洞。Electron 虽列在 devDependencies 中，其运行时会随应用分发，因此生产依赖审计为零不代表整个应用无已知漏洞。本版作为早期测试版发布，运行时及工具链升级仍待验证。

## 许可证

本项目原创内容采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE)，许可证原文来自 [the-shop/mitnc 的 1.0 归档](https://github.com/the-shop/mitnc/tree/main/versions/MITNC-1.0)。它包含对 Anthropic 及许可证定义的相关主体的授权排除，因此属于源码公开（source-available），不等同于普通 MIT 或 OSI 定义的开源许可证。具体权利与限制以 LICENSE 为准。

Electron、Vue、xterm.js、ssh2 等第三方依赖仍遵循各自的许可证，声明与原文汇总见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)；本项目的许可证不替换第三方授权，也不撤回此前已经授予的权利。

## 下载与使用

在 Releases 下载 `QueQiao.SSH-0.1.1-x64-portable.exe`，直接运行即可，无需安装。GitHub 会将本机构建文件名中的空格转换为点，文件内容保持一致。便携版仍将连接数据保存在 `%APPDATA%\QueQiao SSH`，并不随 exe 一起移动；旧版 Northstar 数据目录可能被原位复用。迁移或备份前请先退出应用并备份完整数据目录。

```powershell
Get-FileHash '.\QueQiao.SSH-0.1.1-x64-portable.exe' -Algorithm SHA256
```

## 已实现能力

- SSH 连接管理：分组、搜索、收藏、最近连接、复制、密码/私钥认证。
- 安全终端：多标签、窗口 resize 同步、复制粘贴、断线与错误状态。
- Host Key：首次信任、变化阻断、二次确认替换、known_hosts 管理。
- SFTP：分页目录、上传、下载、删除、重命名、新建目录、刷新与返回上级。
- 本地转发、命令片段、Linux 轻量监控、批量执行与全局设置。
- Windows 打包：仅发布 portable 便携版。

## 目录结构

```text
queqiao-ssh/
├─ build/                         # 原创应用图标（由脚本生成）
├─ scripts/generate-icon.mjs      # 无外部素材的图标生成器
├─ src/
│  ├─ main/                       # Electron 主进程
│  │  ├─ batch/                   # 批量命令调度
│  │  ├─ database/                # SQLite schema 与 Repository
│  │  ├─ ipc/                     # 参数校验后的 IPC 注册
│  │  ├─ monitor/                 # 无 Agent 服务器采集
│  │  ├─ security/                # safeStorage 凭据与输入校验
│  │  ├─ sftp/                    # SFTP 文件操作
│  │  ├─ ssh/                     # SSHManager 与 Host Key 校验
│  │  ├─ tunnel/                  # 本地端口转发
│  │  └─ index.ts                 # 生命周期与安全窗口配置
│  ├─ preload/index.ts            # contextBridge 白名单 API
│  ├─ renderer/src/
│  │  ├─ components/              # xterm 等复用组件
│  │  ├─ pages/                   # 连接、终端、SFTP、设置等页面
│  │  └─ stores/                  # Pinia 连接与终端标签状态
│  └─ shared/types/               # 三端共享类型与 IPC 契约
├─ tests/                         # Vitest 测试
├─ electron.vite.config.ts
├─ electron-builder.yml
└─ package.json
```

新的 Repository、IPC 域和 renderer 页面可以分别承载云同步、堡垒机、远程转发与团队权限，无需把 `ssh2` 实例暴露到页面。

## 安装与启动

需要 Windows 10/11、Node.js 20 LTS 或更高版本及 npm 10+。

```powershell
git clone https://github.com/dreamingsleeping/queqiao-ssh.git
cd queqiao-ssh
npm ci
npm run dev
```

验证与构建：

```powershell
npm run typecheck
npm test
npm run build
npm run dist:win
```

`npm run dist:win` 在 `release/<version>/` 生成 portable 可执行文件。

## 数据与安全边界

- SQLite 位于 Electron `userData` 目录，启用 WAL、外键和参数化查询。
- SQLite 只保存 `secret_key`。密码与私钥口令由 Electron `safeStorage` 加密后写入独立凭据文件；Windows 下依赖当前登录用户的 DPAPI 安全边界。
- `contextIsolation=true`、`nodeIntegration=false`、`sandbox=true`，页面只能访问 preload 的窄接口。
- Host Key 未知时暂停握手；已知指纹变化时默认拒绝，只有二次确认才可替换。
- 当前方案防止数据库泄漏直接暴露密码，但无法抵御已控制当前 Windows 用户会话的恶意程序。后续可把 `SecretStore` 替换为 Windows Credential Manager、macOS Keychain 或 Linux Secret Service。

## 常见问题

- `Vite requires Node.js 18+`：升级到 Node.js 20 LTS，关闭并重新打开终端。
- `better-sqlite3 was compiled against a different Node.js version`：运行 `npm run rebuild`。
- Electron 下载超时：设置 `$env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'` 后重新安装。
- 连接一直等待：检查端口、防火墙与超时；首次连接还需要确认 Host Key 弹窗。
- 私钥失败：确认 OpenSSH PEM 格式、文件权限和口令；PPK 可先用 PuTTYgen 转换。
- SFTP 删除目录失败：当前只允许删除空目录，先清空目录内容。

## 回滚原则

代码按 `shared -> database/security -> SSH/IPC -> renderer -> extensions` 分层。每次变更先运行 `npm run typecheck && npm test && npm run build`；数据库新增字段应追加迁移，避免改写已发布 schema 的既有语义。
