# 架构说明

这个站点不需要构建。浏览器直接加载 ES Module：`index.html` 负责四段页面结构，`styles.css` 负责排版和无 WebGL 样式，`redirect.js` 负责滚动、双语文案、默认语言和场景启动。所有 3D 模型与贴图都由本项目代码生成，没有第三方模型或贴图。没有 WebGL 时，页面退回可读的文档版式。

## 滚动与四段内容

`redirect.js` 在 `onScroll` 中把滚动位置换算成四个连续进度量，在 WebGL 舞台启用时直接写入目标叶子节点的非继承 `transform` / `opacity`（不向 `:root` 或 `#about` 写入会级联整棵子树样式重算的继承型 CSS 变量），同时同步给 Three.js 舞台：

| 进度量 | 取值范围 | 作用 |
| --- | --- | --- |
| `dolly` | 0 到 1 | 从暗房推进 Macintosh 屏幕，进入胶片环，同时渐隐并左移 `.hero-cue` |
| `workExit` | 1.08 到 2.20 倍视口高 | 把胶片环压平成整屏作品，淡出项目标题并暂停隐藏丝绸波浪，随后进入关于页 |
| `aboutEnter` | 关于页顶部从 0.90 倍视口高到 0 | 硬壳文件夹以纯 GPU `translate3d` 上移落位，落位后释放合成层（`.paper-settled`） |
| `cover` | 关于页顶部从 0.44 倍视口高到 0 | 舞台淡出让位给纸面；完全遮挡后清零默认帧缓冲并暂停渲染 |

首页中心在 0，项目在 1.04 倍视口高，关于页在自身未变换 `offsetTop`，联系页在页面底部。每个中心都有 165 毫秒间隔判定的滚轮阻尼点与收窄后的吸附半径，快速划过时短暂缓冲，停手或反向即可立刻脱离；从首页点击电脑或导航自动推镜进入项目时，中途可随时通过滚轮、触摸、点击空白处、`Escape` / 方向键 / 空格或拖动滚动条立即打断。

1. 首页使用 `#stage-canvas`，由 `scene/stage.mjs` 绘制暗房、Macintosh 工作站和悬浮标题。
2. 项目是同一舞台里的 35mm 胶片环，标题由 `redirect.js` 的丝带动画驱动（仅在项目 UI 可见时运行）。首页的 CRT 自动轮播换片时，会同步项目的当前项目和居中槽位；拖拽松手与横向快速滚轮通过 `releaseDrag` / `coastImpulse` 按解析指数能量衰减单调减速落位。
3. 关于页是硬质文件夹上半页，包含五层纸叠和书脊纸夹；档案信封由 `scene/paper-envelope.mjs` 绘制，初始化时一次挂载为视口级画布（`.is-viewport-stage`），静止时用 `camera.setViewOffset` 贴合卡槽并按 `#about` 边缘裁剪、同步 `[data-reveal]` 显现与位移，同时对信封与信纸文字施加负 Mipmap LOD 偏置确保细宋体笔画锐利；点击展开直接提升层级进入全屏动画（零 DOM 重挂载、零显存重建、异步预热信纸贴图与 C1 Hermite 水墨着色器），随后经 `data-dossier-theater` 暖纸晕影幕布过渡到简历页。
4. 联系页是下半页，使用 `[data-metal-canvas]`，由 `scene/metal-plaque.mjs` 绘制钛铭牌与挂绳。

滚动推进、分段锚点和点击电脑后的推进落点统一以 `.hero` 的 `100svh` 布局高度为基准（`stableViewportHeight()`），不随手机浏览器地址栏显隐变化。WebGL 舞台直接用 `ResizeObserver` 观察实际显示画布盒尺寸，并在同一帧内完成尺寸同步与重绘：画布始终贴合真实视口，高度变化先由临时相机缩放补偿再平滑回落到 1，同时纵横比以阻尼过渡切换竖屏/横屏构图；地址栏收起、旋转和桌面缩放都走同一套平顺自适应，不重建相机视锥或逻辑滚动进度的基准。

## 默认语言与缓存版本

默认语言先读取 `localStorage` 里的 `landing-language`，这个值只在用户点击右上角语言按钮时写入。没有手动偏好时，页面先用浏览器语言和时区给出即时兜底，同时匿名请求 `https://api.country.is/`（`credentials: 'omit'`、`referrerPolicy: 'no-referrer'`，1.2 秒超时），按 IP 国家码选择语言：`CN`、`HK`、`TW`、`MO` 为中文，其他为英文。IP 结果不写入手动偏好，也不会覆盖用户已经点击的切换；请求失败、超时或离线时保留浏览器语言兜底，缺少信号时用中文。

入口给样式、`redirect.js` 和预加载的场景模块（`scene/stage.mjs`，`#footer` 深链时为 `scene/metal-plaque.mjs`）加 `?v=crt-stage-NN`，`redirect.js` 动态导入三段场景时也带同一版本号。`scene/*.mjs` 之间互相引用不带版本号，避免同一模块被加载成两份。发布时同步更新 `VERSION`、`CHANGELOG.md`、中英文 README 的当前版本和开机画面里的 `vX.Y.Z`。

## 字体

页面只自带五份 WOFF2：STIX Two Text 正体与斜体、VT323、按当前页面用字裁剪的 LXGW Neo ZhiSong（霞鹜新致宋）子集（400 字重，约 73 KB）与 Sarasa Mono SC（等距更纱黑体）子集（约 11 KB，覆盖开机画面、软盘提示与铭牌 OLED 小屏的机器中文）。所有字体栈都由 `scene/type.mjs` 统一导出：拉丁使用 STIX Two Text、VT323 或 SFMono/Menlo，中文衬线使用 `LXGW Neo ZhiSong`，开机画面、软盘弹出提示和铭牌 OLED 小屏的机器中文使用 `MACHINE`（`Sarasa Mono SC`）。`LXGW Neo ZhiSong` 只有一个 400 字重，中文的 500 字重请求自然落到 400，与 macOS 上的 Songti SC 一致。`LXGW Neo ZhiSong` 依 IPA Font License 1.0 授权；`licenses.html` 提供中英文许可说明以及切回本机 IPA 原始字体（IPAexMincho / IPAmjMincho）的开关，页面顶部同时提供「返回首页」和「返回页尾」入口，字体子集覆盖页面全部中文字用字（含「返回页尾」），`#footer` 深链由 `redirect.js` 在首帧直接渲染最终的 Contact 与页脚排版（预留信封和铭牌的 3D 画布高度），不播放入场显露和标题摆动波，也不等待首屏 CRT 舞台；3D 铭牌就绪后淡入，离屏舞台在首次交互或空闲后启动。页面语言跟随 `landing-language` 或 `?lang=`，切换值保存在 `localStorage` 的 `landing-font-source`，CSS 的 `--serif` 与 `scene/type.mjs` 的字体栈同步切换。以后新增文案若出现子集里没有的汉字，会回退到 `Songti SC` / `Source Han Serif SC`，需要从源字体重新生成子集。`scene/type.mjs` 的 `loadFonts` 在舞台开始前加载拉丁与中文字体，`ensureDisplayFonts` 在信封和铭牌创建前加载同一套字体，开机画面、标题、铭牌和胶片因此不会先用系统字体落笔。

About 与 Contact 标题的逐字丝绸波动按当前字号相对 58px 等比缩放，手机端不改变动画语义，只收小幅值与景深；纸页落位后 `#about` 释放 `.paper` 的缩放合成层（`.paper-settled`），避免移动端逐字 3D 文本被二次栅格化而发虚。

## 首页舞台

暗房云雾由 `SMOKE_FIELD_GLSL` 中的 `smokeField` 驱动，采用 `scene/gpu-utils.mjs` 提供的 4 通道周期噪声查表纹理（`createNoiseLutTexture`），单次渲染到共享离屏缓冲 `smokeFieldTarget`（60Hz 刷新，并附加次级逆光丝缕通道）。全屏背景（开启 Early-Z 剔除）、后方烟幕和单平面三层解析合成地面薄雾共同采样 `tSmokeField`，共享同一时间 `smokeTime` 与 `backdropSmokeUv` 屏幕映射；雾的浓度在显示器、键盘和鼠标底部通过平滑的 `baseProx` 叠加 `flowWarp` 和 `contactEmission` 调制，让雾从机器底部连续涌出并向周围扩散。后期处理管线（`scene/post.mjs`）使用 3/4 级 Karis 抗闪烁 Progressive Dual-Kawase 降采样与 Jimenez Tent 升采样泛光金字塔，叠加 35mm 柯达暖琥珀红摄影光晕（halation）、丝绒暗部微反差曲线、三角分布 IGN 抖动与按需分配并预热的穿屏目标缓冲（保留 `autoClear` 以在 Apple Silicon 及移动端 TBDR GPU 上触发零带宽 `MTLLoadActionClear`）。Macintosh 静态机身经 `mergeStaticGeometries` 合批，60 枚 M0110 键帽合并为两组 `InstancedMesh`。

10 项作品胶片卡片采用静态/动态分离架构并按物理分辨率自适应匹配：1920px 以下屏幕使用 1920×1200，Retina 2K/2880px 屏幕统一自动匹配 2560×1600 静态底图（零 3840 冗余显存，且放大全屏依然锐利），3000px 以上原生 4K/5K 屏先以 2560×1600 极速分帧烘焙，并在项目区静止时按需把当前激活卡片无感精修到 3840×2400；右侧动态仪表区通过 `paintProjectCardLive` 绘制到紧凑画布 `livePanelCanvas`，在着色器中与当前激活卡片无缝合成，并叠加 35mm 醋酸纤维胶片高光与片门微景深，避免每帧重传整张 4K 贴图及重建 Mipmap。三段 WebGL 渲染器均关闭同步 `checkShaderErrors` 阻塞并在首屏启动后分片预热全部管线，避免首次交互或推进穿屏时的着色器同步卡顿。

悬浮标题和底部欢迎小字画在同一张画布贴图上，扩散层通过降采样 3 级高斯金字塔预烘焙。`scene/type.mjs` 的 `fitStack` 返回每行字墨的包围盒，`paintHero` 把最后一行小字的 UV 范围写入 `uNoteRect`。小字使用独立的波前进度 `noteM`，在更长的时间里连续完成暖白提亮、基于共享云场的边缘侵蚀、柔和烟团与渐隐。开机画面底部的版本文字位于 `paintBoot`，当前显示 `v0.1.2`。

常规宽屏（约 16:9 及以下）下悬浮标题贴近视口左缘；在手机横屏和 21:9 / 32:9 带鱼屏上，`layoutHero` 用 1.8 纵横比作为横向锚定宽度的上限，把标题平面固定在电脑旁的世界坐标里。标题与 Macintosh 的相对构图和普通显示器保持一致，多出的横向宽度对称成为两侧留白，旋转设备或调整窗口尺寸时随 `layoutAspect` 连续过渡。

软盘弹出且未插入时，`paintInsertDisk` 的「?」插盘提示接管 CRT 叠加层。此时重新开机，自检动画期间 `crtBootMix` 保持全量覆盖到自检结束，并在结束帧同步把 `diskPromptMix` 置为 1，直接从自检画面切到插盘提示，不经过正常轮播画面；已显示插盘提示时点击关机，`wantDiskPrompt` 在 `crtPower` 降到 0 之前保持有效，CRT 塌缩动画直接以插盘提示为画面。

## 画质档位

`scene/quality.mjs` 提供 4K、2K、1080p 三档，最低 1080p。得益于单次共享烟雾 FBO、Dual-Kawase 泛光、动静分离贴图与静态几何合批，三档均保持完整 5 阶烟雾、完整 Mipmap 与 1.0 倍信封/铭牌贴图清晰度，中低端设备也能以清晰原生 DPR 流畅浏览而不发糊。CRT 舞台与胶片墙、关于页纸信封、联系页钛铭牌都从这一模块读取档位，并写入各自画布的 `data-quality`。

| 档位 | 静态胶片 / 动态面板 | 舞台像素预算 | 最高像素比 | MSAA / 泛光层级 | 信封 DPR / 贴图倍率 / 阴影 | 铭牌 DPR / 贴图倍率 | 烟雾缓冲 / 迭代 / 动态面板刷新 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4K | 3840×2400 / 768×704 | 3840×2160 | 2.5 | 4（Retina 或原生 4K 下 2） / 4 | 2.5 / 1.0 / 1024 | 2.25 / 1.0 | 480×300 / 5 / 34ms |
| 2K | 2560×1600 / 768×704 | 3200×2000 | 2 | 4（Retina 下 2） / 3 | 2 / 1.0 / 1024 | 2 / 1.0 | 448×280 / 5 / 38ms |
| 1080p | 1920×1200（桌面 Retina 自动 2560×1600） / 704×640 | 2880×1800 | 2 | 2 / 3 | 2 / 1.0 / 1024 | 2 / 1.0 | 384×240 / 5 / 40ms |

自动选档规则：

| 设备 | 档位 |
| --- | --- |
| 手机、平板（含 iPadOS）、粗指针且短边 ≤820px、软件渲染 | 固定 1080p |
| macOS，M 系列 Pro / Max / Ultra 等高端 GPU，≥8 核且 ≥8GB | 4K |
| macOS，M 系列基础款或 GTX 级独显，≥4 核且 ≥8GB | 2K |
| macOS，集成显卡 | 1080p |
| macOS，GPU 字符串被隐藏 | 资源达标用 2K，否则 1080p |
| Windows / Linux / 其他桌面，RTX、Quadro、RX 6000 及以上、Arc A5 及以上，≥8 核且 ≥8GB | 4K |
| Windows / Linux / 其他桌面，GTX、RX 6000 以下或 Arc A3 等，≥4 核且 ≥8GB | 2K |
| Windows / Linux / 其他桌面，集成显卡、低端独显 | 1080p |
| Windows / Linux / 其他桌面，GPU 字符串被隐藏 | 资源达标用 2K，否则 1080p |

资源门槛读取 `navigator.hardwareConcurrency` 与 `navigator.deviceMemory`，值为 0 表示未知，不阻断低一档判断。地址参数 `?quality=4k|2k|1080p` 优先于自动规则，支持 `2160p`/`uhd`、`1440p`/`qhd`、`1080`/`fhd` 别名，`720p` 及更低请求按 1080p 处理。胶片贴图会按 GPU 的 `MAX_TEXTURE_SIZE` 收窄。舞台像素比取设备像素比、档位上限和像素预算折算值中的最小值，不再运行降低锐度的 0.68 倍动态降分辨率。桌面端在首页开机完成后分片预热关于页和联系页离屏场景；手机和平板延迟到滚动接近对应区域时才初始化。

## 文件夹、纸叠与书脊纸夹

`#about.paper` 是黑布纹硬壳，背景色 `#0d0c12`，叠一层 3px 双向细织纹，顶部两角圆角 8px。左右内边距 `--folio-rim` 为 `clamp(12px, 1.5vw, 24px)`。

`.folio-stack` 用绝对定位叠五张纸，只有象牙层留在文档流里并用 `flex: 1` 撑满，其余四层露出 6 到 7px 的切口：

| 纸层 | 颜色 | 上偏移 | 下偏移 |
| --- | --- | --- | --- |
| 靛 | `#3f527c` | 0 | 0 |
| 金 | `#ccb184` | 6px | 7px |
| 铜 | `#cd8651` | 12px | 14px |
| 朱 | `#b04035` | 18px | 21px |
| 象牙 | `#f0e8d8` | 文档流 | 文档流 |

纸面纹理与象牙纸共用一张启动时生成的棉纸贴图（`bakeCottonPaperTile()`，以短 `blob:` URL 写入 `--cotton-tile` 避免大段 base64 参与样式解析）。宽度 ≤760px 时 `--folio-rim` 降到 8px，纸层偏移收紧为 4px、8px、12px。

`.folio-spine` 高 46px，移动端 34px。`.folio-clip` 是 320×132 的内联 SVG，显示尺寸 304×126，绝对定位在书脊中心；上颚压住象牙纸约 11px，下颚探入联系页约 39px，并与联系页标题保留至少 58px 间距。夹子使用钢制扭簧和拉丝钢嵌条，接触阴影由径向渐变椭圆绘制；横梁正中嵌有顺时针旋转 90° 的微缩虎纹「王」钢印（`.clip-crest`），沿用页头和页脚的品牌轮廓。

金属夹子 DOM 位于联系页画布上方，因此 `.folio-spine` 在夹子 SVG 与 `.clip-cord-overlay` 之间放了一块 `.clip-rope-foreground` 画布（`z-index: 9`），只通过 `clip-path: inset(71.2% 0 1.1% 0)` 露出枢轴 `y=94` 到夹子下颚下方约 1 个 viewBox 单位的一段。它复用主场景的绳管几何和材质、独立环境贴图，每帧同步主场景全部灯光，并用带 `setViewOffset` 的复制相机把主画布中的对应区域投影出来，使夹子下缘前后的绳子颜色和粗细连续，并在空闲预热阶段随主场景一起通过 `compileAsync` 异步编译。`.clip-cord-overlay` SVG 负责固定金属件：绕杆绳圈、遮挡条、穿过 D 形扣的绳股、压线套筒与扣环；编织图案固定 `rotate(32)`，压线套筒随主绳出射方向绕枢轴 `(160, 94)` 旋转。夹子位于 `#about` 内，所以场景在滚动与尺寸变化时按实时矩形重新测量覆盖层、安全区和绳索锚点。

## 联系页铭牌与挂绳

铭牌尺寸为 5.42×2.66×0.24，前后两面都有倒角。默认展示带 3D 虎纹「王」浮雕的图案面；轻点铭牌翻到另一面，可以看到内凹铣削腔里的亚克力邮箱和 OLED 状态小屏。

铭牌表面静态拉丝金属与中性白内嵌亚克力贴图只在初始化及切换语言时绘制一次，通道高亮与邮箱悬停发光在 GPU 上做 `dt` 无关平滑着色；每秒跳动的上海时钟独立绘制在紧贴面板的 640×72 透明覆盖条上（零 Mipmap 重建），下方的点阵 OLED 状态小屏由自定义 GPU 着色器实时渲染像素点阵、扫描线与荧光泛光。前后 3D 虎纹「王」浮雕与 8 枚四角内六角螺钉经 `mergeStaticGeometries` 合批，射线拾取使用 16 个三角形的轻量代理盒/平面。`scene/plaque-text-layout.mjs` 把混排文本拆成中文、拉丁、空格和独立符号段，用 `measureText` 的 `actualBoundingBoxAscent` / `actualBoundingBoxDescent` 计算真实字墨中心：相对模式保留中文基线，把英文、数字、括号和 `·` 对齐到中文墨迹中心；纯中文或纯英文仍按原字符串一次绘制；OLED 状态行的左侧标签、中间正文和右侧信号图标统一对齐到同一条光学中线，`·` 与方块光标按单个字形分别居中。

挂绳由 `scene/plaque-cord.mjs` 计算，`scene/metal-plaque.mjs` 负责渲染和输入。整条链有 24 个质点：节点 0 固定在金属夹子下铰链横杆，节点 1 到 22 是绳珠，节点 23 是较重的铭牌吊耳。相邻节点由带柔度的距离约束连接，自然长度按下方承受的重量预紧，因此静止时自然竖直。每帧对重力、线性与二次空气阻力、弯曲平滑和距离约束迭代 8 次（最大步长 1/180 秒），没有强制回中或睡眠阈值；拖动铭牌时通过手部弹簧拉向指针，拖动绳索时对触点附近绳珠施加平滑的抓取偏移，让拉力沿绳子逐步传递，松手后保留动量继续摆动并逐渐衰减。撞到页面边界时按低恢复系数反弹。

编织绳渲染为 24 节点曲线转成的圆管，截面 52 段、周向 10 个顶点、半径 0.042，沿平行输运标架生成，拉伸时略微收细；物理数组和几何缓冲区只分配一次。绳索上端锚点取 `.folio-clip` 挂扣枢轴 `(160, 94)`，覆盖层和场景每帧按实时矩形同步锚点与安全区。编织颜色、凹凸和粗糙度三张贴图由 `createBraidedCordMaps()` 生成。

铭牌和绳索都可直接操作：

- 拖动铭牌中心：在联系页内按页面 XY 平面移动，范围限制在 `.contact-folio-frame` 内缘扣除布纹包边、底部 14px 壳边和夹子下颚后的安全区（拖出边界时自动贴壁滑动锚点，反向拉回零死区）；水平拖动通过 85ms 速度窗口与 `tanh` 软饱和带动绕竖直轴平滑偏转、停手即连续衰减不误翻，明确快速横向甩过侧立角度后松手翻到另一面。
- 拖动金属包边：射线命中范围覆盖 CNC 钛金属外框与倒角螺钉区，不移动位置，按铭牌未旋转真实投影宽度恒定 1:1 连续控制旋转与俯仰；慢速转动松手回落最近正/反面，快速轻拨松手则解除角度限制进入自由多圈旋停，经轴承粘性摩擦与空气二次阻力（$\dot{\omega}=-c_1\omega-c_2|\omega|\omega$）先快后慢单调耗能减速，直至低速无缝落定前方正/反面，中途再次抓取可原地接住。悬停在包边和面板上时指针为 `grab`（所有非拖拽射线拾取均合帧至 `requestAnimationFrame`，悬停摆角带角速度上限保持实心钛块稳重感）。
- 点击邮箱区域：在邮箱面点击亚克力邮箱打开邮件链接；在图案面或其他位置轻点铭牌会翻面。触摸设备在按住铭牌或绳索期间把 `touch-action` 设为 `none`。
- 拖动绳索：每帧把 24 个节点投影到屏幕，按 18px 阈值对折线做命中；指针按下监听挂在 `#contact` 上并跳过 `a`、`button`，绳索经过文字上方时也能抓住。快速拨动松手后动量沿绳链传到吊耳和铭牌。
- 指示灯与链接颜色：底部四个链接在悬停或键盘聚焦时，按顺序使用靛 `#3f527c`、金 `#ccb184`、铜 `#cd8651`、朱 `#b04035`，并与铭牌边框轮廓光和状态 LED 同步；常驻城市链接指向中文维基百科上海条目。

## 模块关系

```
index.html
└─ redirect.js
   ├─ scene/stage.mjs ── macintosh.mjs、post.mjs、cards.mjs、quality.mjs、gpu-utils.mjs、textures.mjs、type.mjs、timeline.mjs
   ├─ scene/paper-envelope.mjs ── quality.mjs、gpu-utils.mjs、type.mjs
   └─ scene/metal-plaque.mjs ── quality.mjs、gpu-utils.mjs、plaque-cord.mjs、plaque-text-layout.mjs、type.mjs
```

三段场景都由 `redirect.js` 动态导入。任意一段加载失败时，页面退回无 WebGL 的文档版式。

## 验证与约束

- `node --test tests/*.test.mjs` 覆盖品牌资产、版本一致性、Macintosh 曲面 CRT、四段结构、作品与论文链接、轮播输入、双语文案与默认语言、自托管字体与中文子集、无 WebGL 降级、三档画质与管线接入、胶片卡片版式、纸夹钢件与徽标、挂绳物理与交互、前景绳索衔接、铭牌混排光学居中、首页云雾与副标题消散、CRT 与胶片同步、缓存版本规则和部署产物。
- 入口、`licenses.html` 与动态导入使用 `?v=crt-stage-NN`；`scene/*.mjs` 内部互相引用不带版本号。
- 滚动过程中不要逐帧修改 `border-radius`、大范围 `box-shadow` 或继承型 CSS 自定义属性，也不要用实时 SVG 滤镜或全屏 `backdrop-filter` 动画。纸叠纹理只使用启动时生成一次的 `--cotton-tile` Blob URL。
