# 数字生命控制台 · Digital Life Simulator

仿照你外接屏上的 DeepSeek 数字生命控制台风格做的**原创 Web 壁纸程序**（HTML + CSS + Canvas，无任何外部依赖、无联网、零安装）。

## 它长什么样

> **中央主体开关**：`app.js` 顶部 `const SHOW_CENTER = false;` —— 当前默认为 `false`，中间清空（只保留 HUD 面板与背景）；改成 `true` 则显示《如我所书》书本。

- **中央**：一本会发光的《如我所书》魔法书（崩坏：星穹铁道翁法罗斯意象，Canvas 手绘原创）：书页上有「如我所书 / AMPHOREUS」标题、章节、横线与书签、羽毛笔，书底下有柔和金光和飘散的金粉，整体会呼吸浮动；鼠标移动时书本会轻轻倾斜；点击书本 → 翻页动画 + 闪光 + 说话气泡 + 好感度上升，右侧日志记录 `page turned`。当前默认关闭（中间清空）。
- **左侧 SYSTEM CORE / 550W**：COMPUTE LOAD、MEMORY POOL 进度条，GPU（自动识别）、CPU 核心数、系统、会话运行时长、本地时间；LOCAL WEATHER 当地天气六栏（天气/气温/体感/湿度/风速/高低温，IP 自动定位 + Open-Meteo，每 10 分钟刷新，失败用缓存）；IPV6 ROOT / BEIJING 节点、CORE TEMP、COOLANT、SYNC STATUS。
- **右侧 DEEPSEEK / RUNNING**：滚动日志、COGNITION 认知状态（RECOGNITION / DEDUCTION / SUBJECT / SCENE / THINKING / STATE）、BEHAVIOR PARAMETERS 四条行为参数（好奇/信任/能量/好感）、SYSTEM CONFIDENCE。
- **顶部**：品牌标识、550W MEMORY POOL、QUANTUM ARRAY 条码、SYSTEM LINK ONLINE、ALERTS、SESSION ELAPSED、⚙ 设置按钮。
- **底部**：SYSTEM TIME 实时日期时钟（含星期）、DAYTIME CAPACITY 当日进度条、ELAPSED RATIO、FPS。
- **交互**：鼠标移动书本倾斜；点击《如我所书》翻页；按 `H` 隐藏/显示 HUD；`Esc` 关闭设置；⚙ 设置面板可调：HUD 面板开关、底部时钟开关、浮游粒子、网格背景、角色大小 70–130%、帧率上限 30–60、主题色五选一。设置保存在 localStorage。

## 三种用法

### 1. 直接在浏览器里全屏（最快）
双击 `启动-外接屏全屏.bat`：用 Chrome 以无边框应用模式在外接屏（1920×1080，位置 0,0）全屏打开。或手动把 `index.html` 拖进 Chrome / Edge，按 F11。

### 2. 作为 Wallpaper Engine 壁纸（推荐，和外接屏现在这张一样）
1. 打开 Wallpaper Engine → 壁纸库 → 已安装 → 「打开壁纸目录」/ 或运行 `安装到壁纸引擎.bat`（会自动把项目复制到 `wallpaper_engine\projects\myprojects\digital-life-console`）。
2. 重启 Wallpaper Engine，在「已安装」里找到 **数字生命控制台 · Digital Life Simulator**，分配给你的外接屏。
3. 在它的属性面板里可调：显示 HUD 面板 / 底部时钟 / 浮游粒子 / 网格背景 / 角色大小 / 帧率上限 / 主题色。

在 VS Code 中打开目录 `E:\2\digital-life-console` 即可继续改：`index.html`（结构）、`style.css`（HUD 样式）、`app.js`（鲸鱼绘制与交互逻辑）、`project.json`（WE 壁纸属性）。

### 3. 放进 GitHub 仓库
GitHub Desktop → Add Local Repository → 选择 `E:\2\digital-life-console` → Publish repository（公开/私有均可）。

## 文件说明

| 文件 | 作用 |
|---|---|
| `index.html` | HUD 结构 + Wallpaper Engine 属性桥接 |
| `style.css` | 深海 HUD 视觉样式、面板、响应式 |
| `app.js` | 鲸鱼 Canvas 动画、鼠标跟随、摸头互动、时钟、指标漂移、日志、设置持久化 |
| `project.json` | Wallpaper Engine Web 壁纸清单与可调属性 |
| `preview.png` | 1920×1080 预览图（WE 壁纸缩略图） |
| `assets/fonts/*` | Oxanium / Barlow Condensed 开源字体（OFL 许可，复制自本机 WE 壁纸） |
| `启动-外接屏全屏.bat` | Chrome 无边框全屏启动（外接屏 0,0 1920×1080） |
| `安装到壁纸引擎.bat` | 复制到 WE 本地项目目录 |
