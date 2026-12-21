# 王昊的个人主页

[English](README.md) · 简体中文

这里记录了我在模型应用测试、推理系统、视觉算法和可复现 AI 工具方面的工作。页面不需要构建，浏览器直接加载 ES Module。滚动时依次经过四段内容：暗房里的 Macintosh 工作站、35mm 胶片环，以及一册竖向打开的硬质文件夹。文件夹的上半页是个人介绍，下半页是联系方式。

[首页](https://redheartsecretman.top/) · [GitHub](https://github.com/RedHeartSecretMan) · [Google Scholar](https://scholar.google.com/citations?user=DSZT_oUAAAAJ&hl=zh-CN) · [简历](https://me.redheartsecretman.top/)

![首页预览](docs/preview-zh-CN.jpg)

## 快速开始

```bash
python3 -m http.server 4173
```

打开 <http://localhost:4173/>。页面有三段实时 3D 场景，必须通过 HTTP 访问；直接打开 `file://` 不会加载。

## 页面内容

- **首页**：程序化建模的 Macintosh 128K、M0110 键盘、M0100 鼠标和 3.5 英寸软驱。电源开关会让 CRT 像 1984 年那样收成一条亮线，软驱能弹出带虎纹「王」字标签的软盘。点击屏幕、键盘或鼠标会沿视线平滑推进，中途可随时通过滚轮、触摸、点击、拖动滚动条或按 `Escape` 打断停驻或反向退回。暗房背景和地面薄雾共用同一套云场，雾气从机器底部连续涌出；大标题和欢迎小字一起化成暖色云雾消散。
- **项目**：10 项作品放进一条 35mm 胶片环，其中 8 个开源仓库、2 篇光学期刊论文，每项都有与当前画质档位匹配的实时画面。可以用拖拽、横向滚轮、方向键或圆点切换，点击胶片直接打开项目。首页的 CRT 和胶片环共用当前项目。
- **关于**：黑布纹硬壳上叠着五张棉纸，自下而上是靛、金、铜、朱、象牙。象牙纸面写正文，书脊上的钢制扭簧钛金属纸夹压住纸叠，横梁嵌有顺时针旋转 90° 的微缩虎纹「王」钢印。点击档案信封后火漆脱开、封口展开，进入简历。
- **联系**：同一册文件夹的下半页，中间嵌一块钛金属铭牌，用编织绳吊在书脊纸夹下。拖动铭牌面可以移动或倾斜，轻点或甩动翻面，拖动金属包边可以慢速转动查看侧边或快速轻拨触发多圈自由旋停，也可以直接拉拽整条绳；悬停底部四个链接时，铭牌对应通道的轮廓灯会同步亮起。
- **默认语言与画质**：没有保存过选择时，按 IP 地区选择语言（中国大陆、香港、台湾、澳门为中文，其他为英文），接口不可用时用浏览器语言兜底；点击右上角切换后会记住选择。画质按设备、GPU、核心数和内存自动选择 4K、2K 或 1080p（最低 1080p），可用 `?quality=4k|2k|1080p` 覆盖；手机和平板滚动接近关于页、联系页时才加载对应场景。中文衬线使用内置的 LXGW Neo ZhiSong（霞鹜新致宋）子集，开机画面、软盘弹出提示和铭牌小屏的机器中文使用内置 Sarasa Mono SC（等距更纱黑体）等宽子集，手机、平板和桌面显示同一套字形。
- **无障碍**：没有 WebGL 时页面退化成可读文档；系统开启“减少动态效果”时跳过开机和连续动画；中英文可以随时切换。

## 文件说明

| 文件 | 职责 |
| --- | --- |
| `index.html` | 页面结构、四段内容、三块 WebGL 画布和回退卡片 |
| `styles.css` | 自托管字体、纸张与硬壳版式、无 WebGL 时的回退样式 |
| `redirect.js` | 双语文案、默认语言、轮播输入、滚动与舞台的同步、场景启动 |
| `scene/stage.mjs` | 暗房、地台、雾场、CRT 和胶片环、悬浮标题、穿屏过渡 |
| `scene/macintosh.mjs` | 程序化生成的 Macintosh 主机、曲面 CRT、键盘、鼠标、软驱 |
| `scene/post.mjs` | 泛光、穿屏混合、曲面暗角、色散和颗粒 |
| `scene/cards.mjs` | 10 项作品的实时画面 |
| `scene/quality.mjs` | 4K / 2K / 1080p 画质档位和设备自动选档 |
| `scene/gpu-utils.mjs` | 共享周期噪声 LUT、IGN 抖动着色器片段与静态几何合批工具 |
| `scene/textures.mjs`、`scene/type.mjs`、`scene/timeline.mjs` | 大理石与镶嵌贴图、画布排版、缓动数学 |
| `scene/paper-envelope.mjs` | 3D 档案信封、火漆与信纸展开、全屏墨色过渡 |
| `scene/metal-plaque.mjs` | 3D 钛金属铭牌、吊耳、编织挂绳、包边旋转、内嵌屏幕 |
| `scene/plaque-cord.mjs` | 挂绳的弹性约束物理 |
| `scene/plaque-text-layout.mjs` | 铭牌中英文数字混排的光学对齐 |
| `fonts/`、`vendor/` | STIX Two Text、VT323、LXGW Neo ZhiSong 与 Sarasa Mono SC 子集字体、Three.js 运行时 |
| `licenses.html` | 中英文许可说明，以及切回本机 IPA 原始字体的开关 |

更细的模块关系、文件夹与纸叠尺寸、画质规则和挂绳参数见 [docs/architecture.md](docs/architecture.md)。

## 缓存版本

`index.html` 给样式、`redirect.js` 和预加载的场景模块（`scene/stage.mjs`，`#footer` 深链时为 `scene/metal-plaque.mjs`）加 `?v=crt-stage-NN`，`redirect.js` 动态导入三段场景时使用同一个版本号。`scene/*.mjs` 之间互相引用不带版本号，避免同一模块被加载成两份。改动样式或场景后递增版本号；发布时同步更新文档、`VERSION` 和开机画面的版本号。

## 验证

```bash
node --test tests/*.test.mjs
for f in redirect.js scene/*.mjs; do node --check "$f"; done
git diff --check
```

测试覆盖品牌徽章与 favicon、发布版本一致性、Macintosh 曲面 CRT 的几何与贴图方向、四段结构和简历入口、10 项作品与 Google Scholar 链接、轮播输入与动态标题、双语文案与默认语言、自托管字体与许可证、无 WebGL 降级、三档画质与全部渲染管线、胶片卡片版式、纸夹钢件与徽标、挂绳物理与铭牌交互、前景绳索衔接、铭牌混排光学居中、首页云雾与副标题消散、CRT 与胶片同步、缓存版本规则和 GitHub Pages 部署产物。

## 版本

当前版本 0.1.2，变更见 [更新记录](CHANGELOG.md)。

## 许可

- 字体 STIX Two Text、VT323 与 Sarasa Mono SC 使用 SIL Open Font License 1.1；按页面用字裁剪的 LXGW Neo ZhiSong 子集使用 IPA Font License 1.0。许可文件在 `fonts/`，[licenses.html](licenses.html) 同时提供切回本机 IPA 原始字体的开关。
- Three.js r169 使用 MIT 许可证，许可证文件是 `vendor/THREE-LICENSE.txt`。
- 虎纹「王」字徽章和所有 3D 场景都由本项目代码生成，没有使用第三方模型或贴图。
