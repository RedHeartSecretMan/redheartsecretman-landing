# 架构说明

这个站点不需要构建。页面里有三个 canvas、一套滚动映射和两份 3D 材质管线。下面说明各部分负责什么，以及改动时不要碰坏的数值。

## 滚动怎么驱动画面

`redirect.js` 把 `scrollY` 除以视口高度，得到 `--dolly`，再由它算出另外两个变量：

| 变量 | 取值范围 | 作用 |
| --- | --- | --- |
| `--dolly` | 0 到 1 | 从暗房推进 Macintosh 屏幕，进入胶片环 |
| `--work-exit` | 页面滚动到 1.08 倍视口高开始，2.20 倍结束 | 把胶片环压平成整屏作品，随后进入 About |
| `--about-enter` | About 顶部从 0.90 倍视口高移动到 0 | 硬壳文件夹上移落位，同时从 0.93 放大到 1 |
| `--cover` | About 顶部从 0.44 倍视口高移动到 0 | 舞台淡出，让位给纸面 |

每一段的中心还有一个阻尼点：Home 在 0，Work 在 1.04 倍视口高，About 在自身顶部，Contact 在页面底部。滚轮快速划过中心时会被吸住，停手 245 毫秒后放开，所以一次猛滑不会直接冲过整段。

## 四段内容

`index.html` 把页面分成四段，只有 Home 和 Work 共用固定舞台：

1. Home 使用 `#stage-canvas`，由 `scene/stage.mjs` 绘制。
2. Work 是同一个舞台里的胶片环，标题由 `redirect.js` 的丝带动画逐帧驱动。
3. About 是硬质文件夹的上半页，包含五层纸叠和书脊纸夹。
4. Contact 是下半页，使用 `[data-metal-canvas]`，由 `scene/metal-plaque.mjs` 绘制。

About 里还嵌着 `[data-envelope-canvas]`，由 `scene/paper-envelope.mjs` 绘制档案信封。信封展开后的全屏墨色过渡由 `data-dossier-theater` 承担。

## 文件夹与纸叠

`#about.paper` 是黑布纹硬壳，背景色 `#0d0c12`，叠一层 3px 的双向细织纹，顶部两角圆角 8px。左右内边距由 `--folio-rim` 控制，取值是 `clamp(12px, 1.5vw, 24px)`。

`.folio-stack` 用绝对定位叠五张纸，只有象牙层留在文档流里，用 `flex: 1` 撑满。其余四层靠 `top` 和 `bottom` 露出 6 到 7px 的切口：

| 纸层 | 颜色 | 上偏移 | 下偏移 |
| --- | --- | --- | --- |
| 靛 | `#3f527c` | 0 | 0 |
| 金 | `#ccb184` | 6px | 7px |
| 铜 | `#cd8651` | 12px | 14px |
| 朱 | `#b04035` | 18px | 21px |
| 象牙 | `#f0e8d8` | 文档流 | 文档流 |

五张纸左右对齐，层与层之间只靠上一张投下的柔和阴影分开。纸面纹理和象牙纸共用同一张棉纸贴图，由 `redirect.js` 里的 `bakeCottonPaperTile()` 在启动时生成一次。

屏幕宽度不超过 760px 时，`--folio-rim` 降到 8px，纸层偏移收紧为 4px、8px、12px。

## 书脊与纸夹

`.folio-spine` 高 46px，移动端 34px，宽度铺满硬壳的左右外边距。里面有两条压槽和一条中央对折暗谷。

`.folio-clip` 是内联 SVG，画布坐标 320 × 132，显示尺寸 304 × 126，绝对定位在书脊中心。上颚压住象牙纸约 11px，下颚空着探入 Contact 约 39px。两个圆柱铰链轴、裸露的黄铜扭簧、内六角沉头螺丝和斜切桥座都由路径与渐变画出，没有引用位图。

纸夹与 Contact 标题之间至少留 58px，避免遮挡文字。

## 联系页下半页

`#contact` 和 About 共用 `--folio-rim`，左右内边距在 `--gutter` 基础上再加一层。底部圆角 8px，落在页脚之上。

`.contact-folio-frame` 用左右和底部三条边框画出同源的布纹包边，底部边框 14px，再叠一层内凹展示槽的阴影。它设了 `pointer-events: none`，不参与命中测试，所以 3D 铭牌的鼠标拾取不受影响。

## 铭牌与挂绳

铭牌尺寸 5.42 × 2.66 × 0.24，前后两面都有倒角，内凹铣削腔里嵌着亚克力邮箱和一块小屏幕。吊耳固定在铭牌顶边中点，吊环内侧顶点是挂绳下端的世界坐标锚点。

挂绳由 18 个质点组成，圆管截面 44 段，周向 10 个顶点，半径 0.042。每一帧先按重力和上一帧的位置推算质点的新位置，再用 12 轮距离约束把相邻质点拉回固定绳长；这种逐步修正的算法通常叫 Verlet 积分。圆管截面沿绳子方向平滑生成，不会扭转。所有向量和数组在初始化时分配好，运行时不新建对象。

挂绳上端锚点来自 `.folio-clip` 的屏幕矩形，换算到 z 为 0 的平面上，窗口尺寸变化时重新计算。绳子会响应滚动惯性、铭牌倾斜、拖拽、180 度翻转、环境气流和鼠标扫动。

编织纹理由 `createBraidedCordMaps()` 生成，一次画出颜色、凹凸和粗糙度三张贴图。

## 模块关系

```
index.html
└─ redirect.js
   ├─ scene/stage.mjs ── macintosh.mjs、post.mjs、cards.mjs、textures.mjs、type.mjs、timeline.mjs
   ├─ scene/paper-envelope.mjs
   └─ scene/metal-plaque.mjs
```

三段场景都由 `redirect.js` 动态导入。任意一段加载失败时，页面退回无 WebGL 的文档版式。

## 验证与约束

- `node --test tests/*.test.mjs` 覆盖品牌资产、Macintosh 曲面 CRT、四段结构、作品与论文链接、轮播输入、双语文案、字体许可、无 WebGL 降级和部署产物。
- 入口文件带 `?v=crt-stage-NN` 版本号，改动样式或场景后同步加一。场景内部互相引用不带版本号。
- 滚动过程中不要逐帧修改 `border-radius`、大范围 `box-shadow`，也不要用实时 SVG 滤镜。纸叠纹理只走启动时生成一次的 `--cotton-tile`。
