# 小老板识货 (shopkeeper-inventory)

AI 拍照分析库存 + 补货预警 — 为小型超市 / 便利店 / 小商家设计。

## 部署方式

### 选项 1: GitHub Pages
推送到 `gh-pages` 分支即可。

### 选项 2: Cloudflare Pages
1. 在 Cloudflare Dashboard 连接此仓库
2. Build command: (留空)
3. Build output directory: `public`
4. 设置 secret: `AGNES_API_KEY`

### 选项 3: 本地 wrangler
```bash
export CLOUDFLARE_API_TOKEN=你的token
./deploy.sh
```

## 技术栈
- 前端：纯 HTML/JS/CSS（PWA，离线可用）
- 后端：Cloudflare Pages Functions
- AI：Agnes API（拍照识别库存）

## 当前状态
- ✅ PWA 前端
- ✅ Cloudflare Functions 后端
- ✅ Mock 数据兜底（无 API key 也能跑）
- ✅ 离线支持（sw.js）
