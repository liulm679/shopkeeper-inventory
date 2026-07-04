#!/bin/bash
# 小老板识货 Cloudflare Pages 一键部署
# 用法:
#   1. 设置环境变量: export CLOUDFLARE_API_TOKEN=xxx
#   2. 运行: ./deploy.sh

set -e

cd "$(dirname "$0")"

# 检查 token
if [ -z "$CLOUDFLARE_API_TOKEN" ]; then
  echo "❌ 请先设置 CLOUDFLARE_API_TOKEN 环境变量"
  echo "   export CLOUDFLARE_API_TOKEN=你的token"
  exit 1
fi

WRANGLER="/home/lm/.npm-global/bin/wrangler"
export CLOUDFLARE_API_TOKEN
export CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-}"

echo "🚀 部署小老板识货到 Cloudflare Pages..."
echo "📁 项目目录: $(pwd)"
echo ""

# 第一次部署 → 创建项目
echo "📦 步骤 1/3: 部署前端 + Functions"
"$WRANGLER" pages deploy public --project-name xiaolaoban --commit-dirty=true

echo ""
echo "🔑 步骤 2/3: 配置 AGNES_API_KEY secret"
# 从 ~/.openclaw/openclaw.json 读 agnes key
AGNES_KEY=$(python3 -c "
import json
try:
    c = json.load(open('/home/lm/.openclaw/openclaw.json'))
    print(c['models']['providers']['agnes']['apiKey'])
except Exception as e:
    print('')
" 2>/dev/null)

if [ -n "$AGNES_KEY" ]; then
  echo "$AGNES_KEY" | "$WRANGLER" pages secret put AGNES_API_KEY --project-name xiaolaoban
  echo "✅ AGNES_API_KEY 已配置"
else
  echo "⚠️  未找到 agnes key，跳过 secret 配置（将使用 mock 模式）"
fi

echo ""
echo "🌐 步骤 3/3: 验证部署"
sleep 5
URL="https://xiaolaoban.pages.dev"
echo "测试 URL: $URL"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$URL" || echo "000")
if [ "$HTTP_CODE" = "200" ]; then
  echo "✅ $URL 返回 200，部署成功！"
  echo ""
  echo "📱 测试 API:"
  curl -s "$URL/analyze" | head -c 300
  echo ""
else
  echo "⚠️  HTTP $HTTP_CODE，可能需要等几秒让 Cloudflare 同步"
fi

echo ""
echo "🎉 完成！公网 URL: $URL"