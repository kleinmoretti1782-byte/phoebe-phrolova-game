# 菲比啾比 & 弗诺诺：没头脑与不高兴的协奏大冒险

PC 优先（兼容键鼠与后续移动端拓展）的 **2D Canvas 动作肉鸽 × 124 BPM 节拍合击网页游戏**，内置零漂移 Web Audio 程序化音乐引擎、双人情绪共鸣弦物理、12 枚透明底表情包动态互动、好友同种子挑战与 900×1200 杂志风战绩海报生成。

## 本地运行

```bash
npm install
npm run dev
```

打开浏览器访问 `http://localhost:5173`。

## 重新预处理美术素材

源图片位于 `raw_asset/`（支持 `raw_assets/`）：

```bash
npm run process-assets
```

脚本 `scripts/process_assets.py` 采用 **四边泛洪填充（Border-Seeded Flood Fill）+ 1px 抗锯齿羽化与白边去溢色**，不会误抠菲比啾比的白色草帽、白色裙子与眼睛高光；并对弗诺诺侧面/背面发辫环绕的闭合背景空隙做精确清理，输出 6 张脚底对齐三视图精灵与 12 张透明底居中表情包至 `public/assets/`。

## 构建生产包

```bash
npm run build
npm run preview
```

## 操作说明

- `WASD` / 方向键：控制菲比啾比 360° 移动
- `Shift`：大草帽滑铲冲刺（无敌帧 + 圣光尾迹）
- 鼠标移动 + 按住 `左键`：牵引弗诺诺并发射音符指挥波
- `空格` / `鼠标右键`：在第 4 拍绯红重拍（或获得「歪掉的谱架」后任意主拍）踩响指挥重击，引爆彼岸花印记并破除 Boss 护盾
- `Q` / `E`：双情绪槽均满时激活 12 秒「双人协奏过载」
- `1` ~ `6`：随时在角色头顶弹出对应表情包气泡（方便截图整活）
- `Esc` / `P`：暂停

## 部署到 Vercel

1. 将项目推送至 GitHub 仓库。
2. 在 Vercel 点击 **Add New Project** 导入该仓库。
3. Framework 选择 `Vite`，Build Command 填 `npm run build`，Output Directory 填 `dist`。
4. 点击 **Deploy** 即可获得可分享的 HTTPS 链接（支持 `?seed=XXXX&mode=challenge` 好友同种子挑战）。

## 部署到 GitHub Pages

1. `vite.config.ts` 已预设 `base: './'`，可直接兼容任意子路径。
2. 在 GitHub 仓库 **Settings → Pages → Build and deployment** 选择 **GitHub Actions**，推送 `.github/workflows/deploy.yml` 即可自动构建发布（也可将 `dist/` 内容部署至 `gh-pages` 分支）。
