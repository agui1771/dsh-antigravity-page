#!/bin/bash
# Antigravity 页面包安装脚本
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
HOME_DIR="${HOME:-/root}"
PROFILE_DIR="${DSH_PROFILE_DIR:-$HOME_DIR/.dsh/profiles/web}"
SERVER_DIR="${ANTIGRAVITY_PAGE_HOME:-$HOME_DIR/antigravity-chat}"

echo "== 1/4 安装聊天服务到 $SERVER_DIR"
mkdir -p "$SERVER_DIR"
cp "$HERE/server/page.html" "$SERVER_DIR/page.html"
cp "$HERE/server/server.mjs" "$SERVER_DIR/server.mjs"
if [ ! -s "$SERVER_DIR/token.txt" ]; then
  node -e "console.log(require('crypto').randomBytes(8).toString('hex'))" > "$SERVER_DIR/token.txt"
fi
cat > "$SERVER_DIR/start.sh" <<'EOF'
#!/bin/bash
cd "$(dirname "$0")"
exec node server.mjs
EOF
chmod +x "$SERVER_DIR/start.sh"

echo "== 2/4 检查 Antigravity CLI"
AGY="${ANTIGRAVITY_CLI:-}"
if [ -z "$AGY" ]; then
  for c in "$HOME_DIR/antigravity/cli/antigravity" /root/antigravity/cli/antigravity "$(command -v antigravity 2>/dev/null || true)"; do
    if [ -n "$c" ] && [ -x "$c" ]; then AGY="$c"; break; fi
  done
fi
if [ -z "$AGY" ]; then
  echo "!! 没找到 antigravity CLI。请先安装 Antigravity CLI 并登录，"
  echo "   然后设置 ANTIGRAVITY_CLI=/路径/antigravity 再重跑本脚本。"
else
  echo "   使用 CLI: $AGY"
fi

echo "== 3/4 安装 App 侧边栏页面插件"
PLUGIN_DST="$PROFILE_DIR/created-plugins/antigravity-page"
mkdir -p "$PROFILE_DIR/created-plugins" "$PROFILE_DIR/node_modules/@dsh-local"
rm -rf "$PLUGIN_DST"; mkdir -p "$PLUGIN_DST"
cp -R "$HERE/plugin/." "$PLUGIN_DST/"
TOKEN="$(cat "$SERVER_DIR/token.txt")"
python3 - "$PLUGIN_DST/client.js" "$TOKEN" <<'PY'
import sys
p, token = sys.argv[1], sys.argv[2]
s = open(p, encoding='utf-8').read().replace('__AGY_TOKEN__', token)
open(p, 'w', encoding='utf-8').write(s)
PY
ln -sfn "../../created-plugins/antigravity-page" "$PROFILE_DIR/node_modules/@dsh-local/antigravity-page"
cp "$PROFILE_DIR/package.json" "$PROFILE_DIR/package.json.bak-antigravity-page-$(date +%Y%m%d%H%M%S)" 2>/dev/null || true
node - "$PROFILE_DIR/package.json" "$PROFILE_DIR" <<'NODE'
const fs = require('fs');
const [pkgPath, profile] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
d.dependencies = d.dependencies || {};
d.dependencies['@dsh-local/antigravity-page'] = 'link:' + profile + '/created-plugins/antigravity-page';
d.dsh = d.dsh || {};
d.dsh.profile = d.dsh.profile || {};
d.dsh.profile.bundles = d.dsh.profile.bundles || [];
if (!d.dsh.profile.bundles.includes('@dsh-local/antigravity-page')) d.dsh.profile.bundles.push('@dsh-local/antigravity-page');
fs.writeFileSync(pkgPath, JSON.stringify(d, null, 2) + '\n');
NODE

echo "== 4/4 完成"
echo "  页面地址: http://127.0.0.1:4401/?t=$TOKEN"
echo "  启动脚本: $SERVER_DIR/start.sh（DSH 加载插件时会自动拉起；也可手动跑）"
echo "  现在重启 Tdsh/DSH（或重开 App），左侧栏会出现 Antigravity。"
echo "  注意：Antigravity CLI 需要能连上 Google（代理/VPN）并已登录。"
