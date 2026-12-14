# 王昊的个人主页

[English](README.md) · 简体中文

这里记录了我在模型应用测试、推理系统、视觉算法和可复现 AI 工具方面的工作。页面不需要构建，浏览器直接加载 ES Module。滚动时依次经过四段内容：暗房里的 Macintosh 工作站、35mm 胶片环，以及一册竖向打开的硬质文件夹。文件夹的上半页是个人介绍，下半页是联系方式。

[Landing](https://redheartsecretman.top/) · [GitHub](https://github.com/RedHeartSecretMan) · [Google Scholar](https://scholar.google.com/citations?user=DSZT_oUAAAAJ&hl=zh-CN) · [Résumé](https://me.redheartsecretman.top/)

![首页预览](docs/preview.jpg)

## 快速开始

```bash
python3 -m http.server 4173
```

打开 <http://localhost:4173/>。页面有三段实时 3D 场景，必须通过 HTTP 访问；直接打开 `file://` 不会加载。

## 页面内容

- **Home**：程序化建模的 Macintosh 128K、M0110 键盘、M0100 鼠标和 3.5 英寸软驱。电源开关会让 CRT 像 1984 年那样收成一条亮线，软驱能弹出带虎纹「王」字标签的软盘。点击屏幕、键盘或鼠标，镜头沿视线推进，节奏与滚轮一致。
- **Work**：10 项作品放进一条 35mm 胶片环，其中 8 个开源仓库、2 篇光学期刊论文，每项都有 4K 实时画面。可以用拖拽、横向滚轮、方向键或圆点切换，点击胶片直接打开项目。
- **About**：黑布纹硬壳上叠着五张棉纸，自下而上是靛、金、铜、朱、象牙。象牙纸面写正文，书脊上的钛金属纸夹压住纸叠。点击档案信封后火漆脱开、封口展开，进入 Résumé。
- **Contact**：同一册文件夹的下半页，中间嵌一块钛金属铭牌，用编织绳吊在书脊纸夹下，随滚动、拖拽和鼠标扫动而摆动。
- **无障碍**：没有 WebGL 时页面退化成可读文档；系统开启“减少动态效果”时跳过开机和连续动画；中英文可以随时切换。

## 文件说明

| 文件 | 职责 |
| --- | --- |
| `index.html` | 页面结构、四段内容、三块 WebGL 画布和回退卡片 |
| `styles.css` | 自托管字体、纸张与硬壳版式、无 WebGL 时的回退样式 |
| `redirect.js` | 双语文案、轮播输入、滚动与舞台的同步、三段场景的启动 |
| `scene/stage.mjs` | 暗房、地台、雾场、CRT 和胶片环、穿屏过渡 |
| `scene/macintosh.mjs` | 程序化生成的 Macintosh 主机、曲面 CRT、键盘、鼠标、软驱 |
| `scene/post.mjs` | 泛光、穿屏混合、曲面暗角、色散和颗粒 |
| `scene/cards.mjs` | 10 项作品的 4K 实时画面 |
| `scene/textures.mjs`、`scene/type.mjs`、`scene/timeline.mjs` | 大理石与镶嵌贴图、画布排版、缓动数学 |
| `scene/paper-envelope.mjs` | 3D 档案信封、火漆与信纸展开、全屏墨色过渡 |
| `scene/metal-plaque.mjs` | 3D 钛金属铭牌、吊耳、编织挂绳、内嵌屏幕 |
| `fonts/`、`vendor/` | STIX Two Text 与 VT323 字体、Three.js 运行时 |

更细的模块关系、文件夹与纸叠尺寸、挂绳参数见 [docs/architecture.md](docs/architecture.md)。

## 缓存版本

`index.html` 给样式、`redirect.js` 和 `scene/stage.mjs` 加了 `?v=crt-stage-NN` 版本号。改动样式或场景后，把 `index.html` 和 `redirect.js` 里的版本号一起加一。`scene/*.mjs` 之间互相引用时不带版本号，避免同一模块被加载成两份。

## 验证

```bash
node --test tests/*.test.mjs
for f in redirect.js scene/*.mjs; do node --check "$f"; done
git diff --check
```

测试覆盖品牌徽章与 favicon、Macintosh 曲面 CRT 的几何与贴图方向、四段结构和简历入口、10 项作品与 Google Scholar 链接、轮播输入与动态标题、双语文案完整性、自托管字体与许可证、无 WebGL 降级，以及 GitHub Pages 的部署产物。

## 版本

当前版本 0.1.0，变更见 [更新记录](CHANGELOG.md)。

## 许可

- 字体 STIX Two Text 与 VT323 使用 SIL Open Font License，许可证文件在 `fonts/`。
- Three.js r169 使用 MIT 许可证，许可证文件是 `vendor/THREE-LICENSE.txt`。
- 虎纹「王」字徽章和所有 3D 场景都由本项目代码生成，没有使用第三方模型或贴图。
