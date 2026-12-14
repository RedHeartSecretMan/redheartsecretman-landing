# 王昊的个人主页

这是王昊的个人主页，面向模型应用测试开发、推理系统、视觉算法与可复现的 AI 工具。整页由一块固定的 Three.js 暗房 CRT 舞台驱动：经典 Macintosh 128K 工作站立于无接缝黑金大理石虎纹「王」字镶嵌地面与流动冷雾之中，屏幕实时轮播 10 项精选作品与论文并向桌面投射物理漫反射光；滚轮或点击硬件即可沿视线丝滑穿屏进入 10 格 4K 电影胶片环，继续下滑展开纸张档案风格的 About 与深黑 Contact 收尾页。

[访问主页](https://redheartsecretman.top/) · [查看 GitHub](https://github.com/RedHeartSecretMan) · [Google Scholar](https://scholar.google.com/citations?user=DSZT_oUAAAAJ&hl=zh-CN) · [查看简历](https://me.redheartsecretman.top/)

![主页首屏预览](docs/preview.jpg)

## 快速开始

页面采用零构建纯静态 ESM 架构。进入仓库后运行：

```bash
python3 -m http.server 4173
```

然后打开 <http://localhost:4173/>。需要查看完整 Three.js 4K CRT 场景时，请通过本地 HTTP 服务访问，不要直接打开 `file://` 文件。

## 页面能力

- **经典 Macintosh WH-84 暗房舞台**：打开或刷新始终稳定停留在 Home 首屏；完整建模的 Macintosh 128K 主机、58 键 M0110 机械键盘、M0100 单键鼠标、翠绿电源状态灯、实体电源开关与 3.5 英寸软驱均支持真实物理交互。
- **硬件联动交互**：
  - 点击电源开关触发 1984 经典 CRT 收缩关机，熄灭暗房屏幕投射光；再次开机或推进作品区时在显示器内部原生播放开机信号同步动画，不打断暗房空间。
  - 点击 3.5 英寸软驱（忠实还原 1984 麦金塔原厂右侧应急退盘孔，无多余驱动器灯）可真实弹出/吸入带虎纹「王」字档案标签的实体软盘，弹出时 CRT 显示复古 Mac 问号软盘提示，重新插入时自动载入下一帧作品。
  - 点击屏幕、键盘或鼠标以柔和正弦-三次曲线沿视线缓缓推进屏幕内部，与滚轮节奏一致。
- **10 格 4K（`3840×2400`）精选作品胶片环**：零重复收录 8 个真实开源仓库（`vllm-oxide`、`vllm-dsf-rearguard`、`dag-skill`、`dsh-plugins`、`agent-recipes`、`a-share-research-skill`、`clash-pooling`、`any-translate`）与 2 篇代表性光学期刊论文（`Speckle-Transformer`、`Aberration-PRDCNN`），每项配备专属 4K 实时动态画面与独立色温辉光；支持拖拽、横向滚轮、方向键、圆点分页与点击胶片直达，继续下滑单网格平滑展平为无重影 4K 全屏展示。
- **档案纸张 About 与剪裁信封简历入口**：无死区衔接进入纸张展页，点击档案信封后剪刀裁开封口并弹出信件，随后顺畅跳转至 <https://me.redheartsecretman.top/>；完整支持中英文无缝切换。
- **无障碍与降级**：无 WebGL 时自动降级为清晰可读的深色文档；开启 `prefers-reduced-motion` 时跳过开机与连续动画。

## 资产与实现

- `scene/macintosh.mjs`：程序化建模的 Macintosh 128K 主机、曲面玻璃 CRT、58 键 M0110 键盘、M0100 鼠标、翠绿电源灯及可插拔 3.5 英寸软盘。
- `scene/stage.mjs`：暗房大理石地台与虎纹「王」字金属镶嵌、多层干冰雾场、物理前向 CRT 聚光照明、10 格 35mm 胶片环与 4K 纹理管线。
- `scene/cards.mjs`：10 项精选开源工程与光学论文的真 4K（`3840×2400`）实时动画绘制。
- `scene/post.mjs`：HDR 泛光、光学穿屏混合、曲面暗角、色散与胶片颗粒后期管线。
- `scene/textures.mjs` / `scene/type.mjs` / `scene/timeline.mjs`：大理石与镶嵌 PBR 贴图、自托管画布排版与缓动数学工具。
- `favicon.svg`：原创虎纹「王」字几何徽章。
- `vendor/` / `fonts/`：自托管 Three.js r169 与 STIX Two Text / VT323 字体及对应开源许可证。

## 验证

```bash
node --test tests/*.test.mjs
node --check redirect.js
git diff --check
```

测试覆盖虎纹「王」字品牌资产、Macintosh 曲面 CRT 几何与 UV 方向、10 项作品与 Google Scholar 链接、无 UX 提示文案的轮播交互、双语文案完整性、自托管字体与许可证、无 WebGL 降级以及 GitHub Pages 部署产物完整性。
