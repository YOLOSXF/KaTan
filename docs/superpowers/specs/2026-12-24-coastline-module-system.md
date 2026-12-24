# 海岸模块接入（方案 B：连续轮廓 + 分层条带素材）

- 日期：2026-12-24
- 分支：`feat/island-coastline`
- 依据：`KatanPro_海岸模块接入说明.md`（方案 B）
- 素材：`ui/海岸透明分层素材.png`、`ui/海岸边缘模块.png`、`ui/双边转角模块.png`、`ui/三边转角模块.png`

## 与上一版的差异

上一版（9745de4）用程序化并集圆盘 + 生成纹理近似海岸；本版按接入说明改为
**程序生成连续轮廓 + 手绘分层条带素材落笔**：

1. 沙滩、浅海、浪花、深水四层全部改用从 `海岸透明分层素材.png` 裁出的
   原生笔触条带（`sand_layer / shallow_water_layer / foam_layer / water_bg`），
   不再用程序噪声模拟水彩边缘；
2. 素材条带本身不含木质边框（说明 §11：地形已有木框，海岸素材必须去框，
   避免双层木框）；
3. 绘制方式对齐说明 §7.1/§8：条带锚点在**边中点**、长轴与六边形边平行、
   画意顶部朝海；每条临海边一条完整条带（长 1.18L，向两端顶点外延形成
   连续叠压），凸转角再沿**角平分线**补一段短条带（0.95L、0.92 缩放），
   对应说明 §7.2 的转角衔接；三边连续场景由"三条边条带 + 两个转角补丁"
   自然组成，不重复叠加三边模块（说明 §7.3）；
4. 带宽按说明 §6 的比例收紧（以边长 L 计）：沙滩 [-.05,.075]、浪花
   [.02,.115]、浅海 [-.01,.17]、深水 [.13,.25]，总外延 0.25L，
   比上一版（0.31R）更窄，且各层宽度沿全轮廓一致；
5. 方向编号与邻接偏移与说明 §3 一致（pointy-top，dir0=右上斜边起顺时针；
   `COAST.neighborEdges` 即该表），并落档
   `public/assets/coastline/config/coastline_config.json`；
6. 图层顺序对齐说明 §8：海洋 → 深水 → 浅海 → 沙滩 → 浪花蕾丝 →
   原始地形（含木框）→ 港口/道路/村庄/数字/强盗。

## 实现要点（public/app.js）

- `COAST_LAYERS`：加载 `assets/coastline/layers/*.png` 四条带，onload 触发
  棋盘层重建；
- `shoreBands(s)`：各层径向区间（负值收进木框下方，由地形覆盖）；
- `getBoardLayer` 海岸段：
  - `openSet` 记录每块地形的临海边（拓扑自动判定，无手工 coastalEdges）；
  - `cornerPatches`：同一地块共享顶点且两侧边均临海 → 凸转角补丁；
  - 两条并集底衬（青绿微光 + 不透明金沙滩）保证条带间隙不露海色，
    并维持棋盘层对地块中心的全覆盖；
  - 四条 pass 顺序落笔：deep(.42) → water(1) → sand(1) → foam(.92)，
    每条边按 seeded 随机水平镜像，避免机械重复；
- `fitBoard` 用 `shoreBands().outer`（0.25L）预留海岸余量；
- 删除上一版遗留的 `terrain/{sand,shallow,foam}.webp` 与程序化水池/浪线/
  泡沫团代码（笔触已由素材本身提供）。

## 港口

码头与徽章仍绘制在海岸之上（说明 §10）：木栈桥自然压过沙滩与浅海条带，
徽章不被浪花遮挡；深水层透明度已调低，码头附近不产生额外碎浪。

## 涉及文件

- `public/app.js`：`COAST_LAYERS`、`shoreBands`、`getBoardLayer` 海岸段、`fitBoard`。
- `public/assets/coastline/layers/{sand_layer,shallow_water_layer,foam_layer,water_bg}.png`：
  由 `ui/海岸透明分层素材.png` 裁切（去标题、去标签、保 Alpha）。
- `public/assets/coastline/config/coastline_config.json`：方向/带宽/绘制顺序。
- `public/assets/terrain/{sand,shallow,foam}.webp`：删除。
- `test/ui-smoke.mjs`、`artifacts/coast-check.mjs`：断言改为新条带资源。
- `ui/海岸边缘模块.png`、`ui/双边转角模块.png`、`ui/三边转角模块.png`、
  `ui/海岸透明分层素材.png`：本次参考素材入库。

## 验收

- `node artifacts/coast-check.mjs`：19/30/37/61/73 × desktop/mobile/320/
  landscape/zoom 全通过；地块中心全覆盖、港口在视口内、无浏览器异常。
- `npm test` 111 项通过；`npm run test:ui` 通过。
- 对照模块图鉴：沙滩紧贴木框外侧、浪花为断续手绘蕾丝、浅海带宽一致、
  转角圆润衔接、外缘羽化无底板；内部相邻地块之间无海岸。

## 端口/转角收口（2026-12-24 追加）

真机放大后发现凸顶点存在多余条带：边条带 1.18L 外延与转角补丁 0.95L
在顶点外侧戳出"舌头"。修正为两道保险：

1. 转角补丁长度 0.95L → **0.62L**，只负责填角，不再越过相邻边条带的端头；
2. 四层条带统一 **裁剪到并集轮廓**（`unionPath(deep 外沿 + .02s, wobble .03)`）：
   直线边的条带完整保留，任何越过凸顶点的末端都被修剪成素材图鉴同款
   的圆弧转角；地峡、内海湾洞等凹角不受影响。

## 已知取舍

- 条带按边缩放，垂直方向有轻度拉伸（浅海约 1.6×），换取带宽与说明
  §6 比例一致；放大 3.5× 后笔触细节来自素材原分辨率。
- 说明 §7 建议转角模块仅作美术补丁；本实现用"平分线短条带"程序化补齐
  转角，未直接贴 `coast_corner2/3` 整图，避免与边条带重复叠加。
