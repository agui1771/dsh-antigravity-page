# Antigravity 页面包（Tdsh / DSH 侧边栏里用 Antigravity）

在 Tdsh App 的 DSH 左侧栏加一个 **Antigravity** 入口：点开是整页的中文聊天界面，
支持历史会话抽屉、Markdown、复制、思考强度、执行模式、自动允许工具、token 用量显示。

> 姐妹项目：[dsh-codex-page](https://github.com/agui1771/dsh-codex-page)（同样的套路，接 Codex CLI）。
> 本页只调用官方 Antigravity CLI（`agy`）的 `-p --conversation` 接口，不代理模型请求。

## 包里有什么

- `plugin/` — DSH 侧边栏页面插件（`@dsh-local/antigravity-page`）。宿主侧会在 DSH 启动时
  自动拉起本地聊天服务（端口 4401 没在听才会拉）。
- `server/` — 本地聊天服务：`server.mjs`（调用 Antigravity CLI、读取会话历史）、
  `page.html`（聊天界面）。
- `install.sh` — 一键安装（会生成随机 token，并写进页面插件里）。

## 前提

1. 手机上是 **Tdsh / DSH**（DSH profile `web`），有 Node.js。
2. **Antigravity CLI 已经装好并登录**（`antigravity` 在 PATH 里，或者用
   `ANTIGRAVITY_CLI=/路径/antigravity` 指定；本机原来是
   `/root/antigravity/cli/antigravity`）。
3. 能连上 Google（**代理/VPN 要开着**；没开的话 CLI 会报
   `authentication failed or timed out`，这是 Antigravity CLI 自己的问题，不是页面坏了）。

## 安装

```bash
bash install.sh
# 若 antigravity 不在 PATH / 默认路径：
ANTIGRAVITY_CLI=/你的/antigravity bash install.sh

# 想把服务装在别处：
ANTIGRAVITY_PAGE_HOME=/sdcard/dsh/antigravity-chat bash install.sh
```

装完**重启 Tdsh / 重开 App**，左侧栏出现 **Antigravity**。

脚本做的事：
- 把服务复制到 `~/antigravity-chat`（可改），生成 `token.txt` 与 `start.sh`
- 把页面插件装进当前 DSH profile 的 `created-plugins/antigravity-page`，
  把 token 填进 `client.js`，并登记到 `package.json` ／ `dsh.profile.bundles`
- 不改 Antigravity CLI 本身，也不含任何账号/凭据

## 用起来

- 左侧栏 **Antigravity** → 聊天页；抽屉里是历史会话（标题 + 时间）
- 左下角模型按钮 → **思考强度**（轻 / 中 / 高 / 极高）、**执行模式**
  （默认 / 计划 / 自动 / 自动改）、**自动允许工具**开关
- 每条回复下面的小字：续聊/新线、耗时、模式、token 用量（含思考 token）
- 斜杠命令、技能之类：CLI 默认支持，直接在输入框里写即可

## 常用排错

| 现象 | 看什么 |
| --- | --- |
| `authentication failed or timed out` | 开代理/VPN；再不行重登 `antigravity login`（CLI 自己的登录） |
| 页面 403 / 空白 | `token.txt` 和插件里填的 token 是否一致；重跑 `bash install.sh` 会保留旧 token |
| 历史读不到 | 会话库在 `~/.gemini/antigravity-cli/conversations/*.db`；CLI 版本改结构会读不到 |
| 侧栏没入口 | 重启 App；看 `~/.dsh/profiles/web/package.json` 的 `dsh.profile.bundles` |
| 回复很慢/超时 | CLI 单次最长 300s；没网/代理慢也会超时 |

## 卸载

```bash
pkill -f antigravity-chat/server.mjs || true
node -e '
const fs=require("fs"),p=process.env.HOME+"/.dsh/profiles/web/package.json";
const d=JSON.parse(fs.readFileSync(p,"utf8"));
delete d.dependencies["@dsh-local/antigravity-page"];
d.dsh.profile.bundles=d.dsh.profile.bundles.filter(x=>x!=="@dsh-local/antigravity-page");
fs.writeFileSync(p,JSON.stringify(d,null,2)+"\n");'
rm -rf ~/.dsh/profiles/web/created-plugins/antigravity-page ~/.dsh/profiles/web/node_modules/@dsh-local/antigravity-page
rm -rf ~/antigravity-chat
```

重启 App 后入口消失。
