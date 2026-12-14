# 王昊的个人主页

面向模型应用测试开发、推理系统、视觉算法与可复现 AI 工具的个人主页。零构建、纯静态 ES Module，整页由滚动驱动的三段 Three.js 舞台与一层档案式版式组成：暗房里的 Macintosh 工作站（Home）、35mm 胶片环（Work）、竖向打开的硬质文件夹（About 与 Contact）。

[访问主页](https://redheartsecretman.top/) · [GitHub](https://github.com/RedHeartSecretMan) · [Google Scholar](https://scholar.google.com/citations?user=DSZT_oUAAAAJ&hl=zh-CN) · [交互简历](https://me.redheartsecretman.top/)

![主页首屏预览](docs/preview.jpg)

## 快速开始

```bash
python3 -m http.server 4173
```

打开 <http://localhost:4173/>。三段 WebGL 场景都需要经 HTTP 访问，直接打开 `file://` 不会加载。

## 页面结构

- **Home — 暗房工作站**：程序化建模的 Macintosh 128K、58 键 M0110 键盘、M0100 鼠标与 3.5 英寸软驱；电源开关触发 1984 式 CRT 收缩，软驱弹出带虎纹「王」字标签的软盘。点击屏幕、键盘或鼠标沿视线缓缓推进，与滚轮节奏一致。
- **Work — 35mm 胶片环**：10 项作品（8 个开源仓库 + 2 篇光学期刊论文）各配 4K 实时画面；支持拖拽、横向滚轮、方向键与圆点分页，点击胶片直达项目。
- **About — 硬质文件夹上半页**：黑布纹硬壳托着五层对齐的棉纸（自下而上靛、金、铜、朱、象牙），象牙纸面承载正文；书脊装有 CNC 钛金属双颚纸夹，上颚压住纸叠。点击档案信封，火漆封印脱开、V 形封口展开，随后进入交互简历。
- **Contact — 硬质文件夹下半页**：同一册文件夹的另一半外壳与内凹展示槽，3D CNC 钛金属铭牌通过 18 节点 Verlet 编织挂绳吊在书脊纸夹下，随滚动、拖拽、翻转与鼠标扫拂实时摆动。
- **无障碍与降级**：无 WebGL 时降级为可读文档；`prefers-reduced-motion` 跳过开机与连续动画；中英文可无缝切换。

## 实现地图

| 文件 | 职责 |
| --- | --- |
| `index.html` | 语义结构、四段内容、三块 WebGL 画布与回退卡片 |
| `styles.css` | 自托管字体、纸张/硬壳/书脊版式、无 WebGL 回退 |
| `redirect.js` | 双语文案、轮播与输入、滚动到舞台的桥接、三段场景启动 |
| `scene/stage.mjs` | 暗房、地台、雾场、CRT 与胶片环、穿屏过渡 |
| `scene/macintosh.mjs` | 程序化 Macintosh 主机、曲面 CRT、键盘、鼠标、软驱 |
| `scene/post.mjs` | HDR 泛光、光学混合、曲面暗角、色散与颗粒 |
| `scene/cards.mjs` | 10 项作品的 4K 实时画面 |
| `scene/textures.mjs` / `scene/type.mjs` / `scene/timeline.mjs` | 大理石与镶嵌贴图、画布排版、缓动数学 |
| `scene/paper-envelope.mjs` | 3D 档案信封、火漆与信纸展开、全屏墨染交接 |
| `scene/metal-plaque.mjs` | 3D 钛金属铭牌、吊耳、Verlet 编织挂绳、内嵌 OLED |
| `fonts/` / `vendor/` | STIX Two Text 与 VT323（SIL OFL）、Three.js（MIT） |

更细的模块关系、文件夹与纸叠尺寸、挂绳物理参数见 [docs/architecture.md](docs/architecture.md)。

## 版本与缓存

`index.html` 里的样式、`redirect.js` 与 `scene/stage.mjs` 入口带 `?v=crt-stage-NN` 版本号；改动样式或场景后把 `index.html` 与 `redirect.js` 中的版本号一起加一。`scene/*.mjs` 之间的内部引用不带版本号，避免出现多个互相失效的缓存键。

## 验证

```bash
node --test tests/*.test.mjs
for f in redirect.js scene/*.mjs; do node --check "$f"; done
git diff --check
```

测试覆盖品牌徽章与 favicon、Macintosh 曲面 CRT 几何与 UV、四段结构与简历入口、10 项作品与 Google Scholar 链接、轮播输入与动态标题、双语文案完整性、自托管字体与许可证、无 WebGL 降级、以及 GitHub Pages 部署产物完整性。

## 许可

- 字体：STIX Two Text、VT323，SIL Open Font License（见 `fonts/`）。
- Three.js r169：MIT（见 `vendor/THREE-LICENSE.txt`）。
- 虎纹「王」字徽章与全部 3D 场景均为本项目程序化生成，无第三方模型或贴图。
