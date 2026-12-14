# 架构说明

零构建静态站点：三个 `<canvas>`、一份滚动映射、两份场景材质管线。本文件说明各部分的职责与关键数值，便于修改时不破坏既有构图。

## 滚动模型

`redirect.js` 把 `scrollY` 归一化为 `--dolly`（`scrollY / 视口高`），再派生两段过渡：

| 变量 | 区间 | 含义 |
| --- | --- | --- |
| `--dolly` | `0 → 1` | 从暗房推进 Macintosh 屏幕，进入胶片环 |
| `--work-exit` | `scrollY 1.08vh → 2.20vh` | 从胶片环压平为整屏作品，再进入 About |
| `--about-enter` | About 顶部 `0.90vh → 0` | 硬壳文件夹上移落位，同时从 `0.93` 放大到 `1` |
| `--cover` | About 顶部 `0.44vh → 0` | 舞台淡出，让位于纸面 |

各段中心有阻尼锚点（`getSectionAnchors`）：Home `0`、Work `1.04vh`、About 顶部、Contact 底部。跨过锚点时吸收同一次手势的惯性，停顿 `245ms` 后释放。

## 段落构成

`index.html` 的四段各自独立，只有 Home/Work 依赖固定舞台：

1. **Home** `#home`：`#stage-canvas`（`scene/stage.mjs`）。
2. **Work** `#work`：同一舞台的胶片环；标题由 `redirect.js` 的 60fps 丝带引擎驱动。
3. **About** `#about.folio`：上半页硬壳 + 五层纸叠 + 书脊纸夹。
4. **Contact** `#contact`：下半页硬壳 + `[data-metal-canvas]`（`scene/metal-plaque.mjs`）。

About 内部还有 `[data-envelope-canvas]`（`scene/paper-envelope.mjs`），墨染全屏交接由 `data-dossier-theater` 承担。

## 硬壳文件夹与纸叠

- `#about.paper` 是黑布纹硬壳：`background #0d0c12` + 3px 双向细织纹，`border-radius 8px 8px 0 0`，左右内边距 `--folio-rim`（`clamp(12px, 1.5vw, 24px)`）。
- `.folio-stack` 用绝对定位叠五张纸，**只有象牙层在文档流内**（`flex: 1`），其余四层以 `top/bottom` 露出 6–7px 切口：
  - 靛 `#3f527c`：`top 0 / bottom 0`
  - 金 `#ccb184`：`6 / 7`
  - 铜 `#cd8651`：`12 / 14`
  - 朱 `#b04035`：`18 / 21`
  - 象牙 `#f0e8d8`：文档流，`box-shadow` 上亮下暗
- 所有纸层左右对齐（无横向错位），层间只靠上一张投下的柔和投影分隔；每层都与象牙纸共用同一张 `--cotton-tile` 棉纸纹理（由 `redirect.js` 的 `bakeCottonPaperTile()` 一次性烘焙）。
- 移动端（`≤760px`）`--folio-rim` 降为 `8px`，纸层偏移收紧为 4/8/12。

## 书脊与纸夹

- `.folio-spine` 高 `46px`（移动端 `34px`），宽度铺满硬壳左右外边距，内含两条压槽与中央对折暗谷。
- `.folio-clip` 是内联 SVG（`viewBox 0 0 320 132`，显示尺寸 `304×126`），绝对定位在书脊中心：
  - 上颚压住象牙纸约 `11px`，下颚空置探入 Contact 约 `39px`；
  - 双圆柱铰链轴、裸露黄铜扭簧、内六角沉头螺丝与斜切桥座全部由 SVG 渐变/路径绘制，不引入位图。
- 与 Contact 的 `#contact-title` 保持 ≥`58px` 间距，避免遮挡。

## Contact 下半页

- `#contact` 与 About 共用 `--folio-rim`，`padding` 末尾加 `--folio-rim`，底部 `border-radius 8px 8px` 落在页脚之上。
- `.contact-folio-frame`（`pointer-events: none`）用 `border-left/right/bottom` 画出同源布纹包边与 `14px` 底边，并叠加内凹展示槽的阴影；它不参与命中测试，3D 铭牌的射线拾取不受影响。
- 铭牌由 `scene/metal-plaque.mjs` 渲染，挂在 `[data-metal-slot]` 的视觉位置上。

## 3D 铭牌与挂绳

- 铭牌：`5.42 × 2.66 × 0.24` 的 CNC 钛金属块，前后双层倒角、内凹铣削腔、内嵌亚克力邮箱与 OLED 屏。
- 吊耳：`bailGroup` 固定在铭牌顶边中点，`bailAnchor` 位于吊环内侧顶点，作为挂绳下端的世界坐标锚点。
- 挂绳：`ROPE_NODES = 18`、`ROPE_TUBE_SEGS = 44`、`ROPE_RADIAL = 10`、半径 `0.042`。
  - 每帧 Verlet 积分（重力 `18.5`、阻尼 `0.984`）+ `12` 轮 Gauss–Seidel 距离约束；
  - 上端锚点由 `.folio-clip` 的屏幕矩形反投影到 `z = 0` 平面，随窗口尺寸重算；
  - 管状网格用 Bishop 平行传输标架原地更新，`Float32Array` 预分配，零 GC；
  - 与滚动惯性、铭牌倾斜/拖拽/翻转、环境气流和鼠标扫拂耦合。
- 纹理：`createBraidedCordMaps()` 程序化生成菱形斜纹编织的 albedo / bump / roughness 三张画布贴图。

## 模块图

```
index.html
└─ redirect.js
   ├─ scene/stage.mjs ── macintosh.mjs / post.mjs / cards.mjs / textures.mjs / type.mjs / timeline.mjs
   ├─ scene/paper-envelope.mjs
   └─ scene/metal-plaque.mjs
```

`redirect.js` 用动态 `import()` 启动三段场景，任一失败时退回无 WebGL 文档版式。

## 验证与约束

- `node --test tests/*.test.mjs`：品牌资产、Macintosh 曲面 CRT、四段结构、作品与论文链接、轮播输入、双语文案、字体许可、无 WebGL 降级、部署产物。
- 入口文件带 `?v=crt-stage-NN`；修改样式或场景后同步加一。场景内部引用不带版本号。
- 滚动过程中避免逐帧修改 `border-radius`、大范围 `box-shadow` 或实时 SVG 滤镜；纸叠纹理必须走一次性烘焙的 `--cotton-tile`。
