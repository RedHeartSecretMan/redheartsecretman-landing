# 王昊的个人主页

这是王昊的个人主页，面向模型应用测试开发、推理系统、视觉算法和可复现的 AI 工具。整页由一块固定的 Three.js CRT 舞台驱动：滚动把镜头从首页房间推进显示器玻璃，Work 在屏幕内展开，About 和 Contact 以纸张页覆盖其上。

[访问主页](https://redheartsecretman.top/) · [查看 GitHub](https://github.com/RedHeartSecretMan) · [查看简历](https://me.redheartsecretman.top/)

![主页首屏预览](docs/preview.jpg)

## 快速开始

页面不需要构建工具。进入仓库后运行：

```bash
python3 -m http.server 4173
```

然后打开 <http://localhost:4173/>。需要查看完整 Three.js CRT 场景时，请使用 HTTP 预览，不要直接打开 `file://` 文件。

## 页面能力

- 打开页面先播放一段 CRT 开机画面，随后房间亮起，显示器立在雾气中。
- 继续滚动，镜头推进显示器玻璃；越过切换点后 Work 直接以全分辨率渲染，一段雪花遮住衔接。
- Work 以弯曲胶片带展示 `vllm-oxide`、`dag-skill`、`a-share-research-skill` 和 `any-translate`，支持拖拽、触摸、触控板横向滚动、方向键和圆点分页，没有箭头控件。
- About 和 Contact 是米色纸张页，从舞台上方滑入，页眉同时转为深色文字。
- 页面支持中英文切换，Résumé 入口统一指向 <https://me.redheartsecretman.top/>。
- 整屏输出统一经过 CRT 处理：桶形畸变、泛光、色差、扫描光带、暗角和颗粒。
- 没有 WebGL 时页面降级为可读的深色文档；`prefers-reduced-motion` 开启时跳过开机动画，仅在交互后重绘。

## 资产与实现

- `scene/stage.mjs`：组装房间、显示器、胶片带、镜头推进和渲染循环。
- `scene/post.mjs`：全屏 CRT 后期着色器。`scene/cards.mjs` 绘制项目胶片帧，`scene/textures.mjs` 生成星云与烟雾，`scene/type.mjs` 在画布上排版文字，`scene/timeline.mjs` 提供滚动与镜头数学。
- `crt-display.mjs`：将屏幕纹理映射到原始模型的曲面玻璃三角形，不创建悬浮覆盖屏。
- `assets/television_02/`：Poly Haven Television 02 的 CC0 glTF、二进制缓冲和 1K 纹理。
- `vendor/`：Three.js r169、GLTFLoader 及其依赖和许可证文件。
- `fonts/`：自托管的 STIX Two Text 与 VT323，附 SIL OFL 许可证；WebGL 画布无法使用外链字体。
- `docs/preview.jpg`：当前主页首屏的 README 预览图。
- `docs/research/shader.md`：参考站点结构、资产来源和本地实现映射。

## 验证

```bash
node --test tests/*.test.mjs
node --check redirect.js
git diff --check
```

测试覆盖原始曲面玻璃几何、UV 方向、屏幕边界、页面结构、项目与仓库链接、轮播输入、双语文案完整性、自托管字体与许可证、无 WebGL 降级，以及部署产物是否包含全部运行目录。
