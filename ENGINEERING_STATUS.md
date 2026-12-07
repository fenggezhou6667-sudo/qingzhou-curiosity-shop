# 《清舟的杂货铺》专属工程状态书（ENGINEERING STATUS BOOK）

> [!IMPORTANT]
> 本文件是《清舟的杂货铺》3D 互动网站重构工程的**唯一持久化活台账（Living Document）**。本对话及后续所有开发、审美评审、Bug 修复与发布门禁，均以本状态书为准。每次阶段交付或修复提交前，**必须同步更新本文件中的问题状态、提交哈希与验图记录**。

---

## 一、项目基线与当前状态

| 项目属性 | 当前基线信息 |
| :--- | :--- |
| **本地工作区** | `C:\Users\清舟\.gemini\antigravity\brain\3fec2b2f-f47d-4320-8899-82f0ea56924d\scratch\astra-review` |
| **Git 分支与远端** | 本地分支 `feature/galaxy-sunflower-room`（正准备随 `v4.7`–`v4.10` 第 57–60 次修缮统一推送至远端 `origin/main`） |
| **最近线上提交** | `v4.10`（含 `v4.7`–`v4.10` 统一推送至 `origin/main`） |
| **当前本地基线** | **v4.10 第 60 次修缮收官（山河星海空灵声景、三景深雪花＋动态屋顶薄雪、烟雨涟漪、雪夜黑猫与双端 390×844 适配）本地与双端验收通过**（彻底清除山河与奇点低频/锯齿引擎嗡鸣，重构为空灵松风古琴泛音与 12s 呼吸深空弦潮；花海 `420` 粒＋夜河 `320` 粒三层景深雪花与动态世界法线屋顶/石桥/乌篷/猫背薄雪，切烟雨即自动融雪并激活运河微雨点涟漪；记住声景偏好并完成 `390×844` 竖屏防溢出精调，更新「店志 · 60次修缮」；`v410-01..05` 与全门禁零报错通过） |
| **线上预览地址** | https://fenggezhou6667-sudo.github.io/qingzhou-curiosity-shop/ |
| **3D 建模环境** | Blender 4.2.9 LTS（`D:\Blender\blender-4.2.9-windows-x64\blender.exe`），Python 构建脚本位于 `authoring/` |
| **不可突破约束** | 1. 严禁修改 `netlify.toml`（`git diff -- netlify.toml` 必须始终为空）<br>2. 根目录（`*.html`/`*.js`/`*.css`/`assets/*`）与 `dist/` 必须保持 100% SHA256 一致<br>3. `archive.html` 原版归档与静态数据源保持完好无损 |
| **下阶段定位** | **v4.7–v4.10（60 次修缮）已全部验收完成并统一推送上线**：本地预览 `http://127.0.0.1:8788/` 与线上 https://fenggezhou6667-sudo.github.io/qingzhou-curiosity-shop/ 一致运行中 |

---

## 二、本对话全量问题与根因台账（A / B / C / D 四大类）

### A. 架构与产品设计问题

| ID | 问题描述 | 根本原因 | 当前状态 | 解决 / 改进计划 |
| :--- | :--- | :--- | :--- | :--- |
| `ARCH-01` | 外太空旋转银河与温润中式杂货铺世界观割裂，第一幕科幻俯冲跳戏到绘本花海与深夜书房 | 早期设计直接套用“宇宙俯冲开场”模板，与清舟的诗意个人空间气质冲突 | **已解决并验证（v4.0 Phase 1）** | 已退场 `galaxy-act.js` 与 `descent-rig.js`（首屏直入 `meadow` 暮色花海，天顶保留无缝微星河），并在 `room-act.js` 新增 `'singularity'` 浑天仪黑洞槽位（`v4p1-01/04/06`） |
| `ARCH-02` | 第三幕 5 件展品对称排排坐像展销会，缺乏串联游览的情感动线 | 直接将 5 个网站栏目平铺放进方盒子房间并挂出 5 个悬浮编号牌 | **已解决并验证（v4.0 Phase 2）** | 重构为「哈尔式黄铜罗盘变形屋」：可分合胡桃木主桌、地井升降青绿山河盘、伸缩天窗浑天仪、滑槽雕花木格窗实景夜河与双套 Cycles 光影渐变，四境连续机械变形与 6 帧胶片均验图通过（`v4p2-01..09` / `morph-sa/as/sr`） |
| `ARCH-03` | 前序多个核心视觉/工程效果反复手搓造轮子，未先充分检索 GitHub 成熟开源方案 | 直接手写高斯山包、周期三角波水面、手写相机阻尼与老旧 `UnrealBloomPass` | **已完成开源调研并锁入 v4.0** | v4.0 全面复用 `pmndrs/postprocessing`、`camera-controls`、`Water2`/`Reflector`、AWS Terrarium 真实 DEM、Stencil Portal、Cycles 双套光照烘焙与经过验证的黑洞 GLSL |

---

### B. 视觉、渲染与 3D 建模问题

| ID | 问题描述 | 根本原因 | 当前状态 | 解决 / 改进计划 |
| :--- | :--- | :--- | :--- | :--- |
| `VIS-01` | 第一幕银心出现刺眼紫色光晕与硬边圆盘 | `coreMat` 混入 `midViolet` 紫调且尘埃粒子 `kind === 1` 使用紫色高亮 | **已修复**（`a7e45cb`） | 已改用暖象牙金→琥珀→蓝白旋臂自然过渡；v4.0 将退场外太空银河幕 |
| `VIS-02` | 第二幕向日葵海向左拖拽时，远山边缘出现明显垂直截断 | `sunflower-act.js` 中 4 层远山为有限宽度的 `PlaneGeometry` 平面卡，转角超出宽度即暴露切边 | **已解决并验证（v4.0 Phase 1）** | 重构为 3 层封闭 360° 傅里叶谐波 `CylinderGeometry` 环形远山；左右极限视角 `v4p1-02/03` 无任何切边 |
| `VIS-03` | 第二幕天空隐约可见一道巨大圆弧“摄像头光圈” | `skyMat` 低空落日余晖的 `pow(sunDot, ...)` 叠层与体积光形成阶跃/同心圆弧边，叠合 `#aperture-vignette` 58% 色阶跳变 | **已解决并验证（v4.0 Phase 1）** | 重写 `skyMat` 指数衰减落日余晖、天顶星带改用连续 3D 向量去除 `atan` 接缝，并平滑化 `#aperture-vignette`（`v4p1-01..04`） |
| `VIS-04` | 画面偶发黑色方块闪动 | Three.js 旧版 `UnrealBloomPass` 在遇到自定义 Shader 偶发 `NaN`/`Inf`（如 `rayMat` `pow(sin(...), 2.2)`）时将单点坏像素扩散为闪烁黑块 | **已解决并验证（v4.0 Phase 1）** | 已全面切换至 `pmndrs/postprocessing` `SelectiveBloomEffect` + `ToneMappingEffect(ACES_FILMIC)`，全站 Shader 补齐 `NaN/Inf` 守卫；20 帧快扫 `glErrors: 0, minLuma: 17, maxLuma: 147` |
| `VIS-05` | `04` 青绿山河盘存在三角马赛克感，且山脉走势不符合真实中国地理 | `build_china_atlas.py` 用手写高斯函数“捏”山峰，且使用较粗规则网格的顶点色插值着色 | **已解决并验证（v4.0 Phase 4）** | 已建 `authoring/fetch_china_dem.py` 拉取 42 张 AWS Mapzen Terrarium Zoom-5 高程瓦片（`(1536, 1792)`，珠峰区 `6862.6m`/昆仑山 `5032.1m`/吐鲁番 `-115.7m`/成都 `503.3m`/台湾玉山 `2779.3m`），升级大陆 `210×160` + 台湾 `40×52` + 海南 `36×28` 平滑 UV 网格并烘焙 2K 连续宋元青绿贴图与法线贴图；1.8× 微距山脊与雪线纹理精准贴合（`v4p4-01/02/06`） |
| `VIS-06` | `05` 江南夜河水面亮斑呈规则排列的椭圆形状，失真明显 | `river-water.js` 用 4 组固定周期 `sin`/`cos` 波形叠加出“蛋托状”格子法线 | **已解决并验证（v4.0 Phase 4）** | 已在 `river-water.js` 内建 `createCanalPlanarReflector`（桌面 `1024×1024` / 移动 `512×512` `HalfFloatType` RT + Lengyel 斜近裁剪平面），配合双层错向各向异性域扭曲 FBM 水纹与微缩放灯涟漪，拱桥栏杆、白墙花窗、航船暖灯与明月均清晰倒映并随波轻漾（`v4p4-03/04/05/07`） |
| `VIS-07` | `05` 江南夜河聚焦机位仍被玻璃箱前景黄铜斜角柱与后景中央竖柱切屏 | 玻璃水景箱外框立柱直接穿入近景特写视锥 | **已解决并验证（v4.0 Phase 2）** | 彻底移除桌面玻璃水景箱与黄铜斜角柱，改为后墙滑槽雕花木格窗向两侧平稳收拢，直瞰窗外实景江南夜河，无任何前景立柱遮挡（`v4p2-07-realm-river` / `v4p2-09-mob-river`） |
| `VIS-08` | `02`《墨盐》左页宣纸在台灯光照下过曝发白，丢失纸纹 | 台灯局部高光叠加旧版全屏 `UnrealBloomPass` 导致高亮度宣纸溢出 | **已解决并验证（v4.0 Phase 2）** | `BookSpreadMat` 移出 `SelectiveBloomEffect` 选中集并校准《墨盐》点光/纸基色温，叠加 Cycles 双套烘焙光照，宣纸纹理与竖排墨迹清晰柔和（`v4p2-03-study-moyan`） |
| `VIS-09` | 推门入屋中间帧出现半透明橙色门框叠影穿帮；穿云降落露球壳边与远山；反向/跨幕转场略突兀 | 双 RT 混合窗口内几何直接穿入木屋低模橙色货架，且 HDR 高光未压缩导致叠影明显 | **已解决并验证（v4.0 Phase 1）** | 退场穿云幕；外景终点收至门廊台阶 `destZ = -16.10` 且 `compMat` Mode 3 增加 HDR 软压缩、柔焦失焦与暖褐门槛暗影过渡（`v4p1-door-15..90` 无橙框穿帮） |
| `VIS-10` | 木屋攀爬藤蔓“绿球珠串感” & 江南岸柳“绿球团/硬条片感” | 初期以球体/粗柱体简化植被叶片，近景显塑料低模 | **已解决并验证（v4.0 Phase 4）** | 木屋藤蔓已改为 14 顶点弧面尖叶（`ca7add9`）；Phase 4 已在 `build_jiangnan_river.py` 将江南岸柳重构为 12 支多层弧枝与 8 段悬链垂柳细条（`width 0.045–0.078m`，内深外青渐变、`smooth=True`、独立正背面顶点），近景垂柳层次纤细柔顺且倒映水中（`v4p4-03/04`） |
| `VIS-11` | 第二幕向日葵花盘朝向高度一致，侧面拖拽环视显薄显板 | 花盘实例化缺少随机水平偏航角与次表面透光质感 | **已解决并验证（v4.0 Phase 1）** | 已补齐随机水平偏航分布、多层滚动阵风与花瓣夕阳次表面散射 SSS（`v4p1-01..03`） |
| `VIS-12` | `01` 摄影暗箱左侧片盒偏方正、`P-002` 照片高光微刺眼 | 暗箱抽屉倒角细节不足、照片材质自发光偏高 | **已解决并验证（v4.0 Phase 2）** | `Mini_PhotoBox` 已重构为多层阶梯底座与黄铜护角框，下调 `PhotoThumbMat_0..2` 自发光强度至 `0.36`，质感温润不刺眼（`v4p2-02-study-photo`） |

---

### C. UI、交互与移动端问题

| ID | 问题描述 | 根本原因 | 当前状态 | 解决 / 改进计划 |
| :--- | :--- | :--- | :--- | :--- |
| `UI-01` | 桌面端 `02` 展签完全挡住寿山石印章与青瓷印泥盒；`03` 展签压住 `L-003` 蓝晒卡；`05` 抽屉展开遮屋檐 | 右侧浮层卡片默认覆盖区与桌面右偏重点摆件投影区直接重合 | **已解决并验证（v4.0 Phase 2）** | 为文房三器与山河/奇点/夜河配置 `desktopTargetOffset` 并通过自动化 DOM×3D 边界断言（`deckLeft: 1112`，`photo: 907` / `moyan: 787..1007` / `lab: 259..945` / `atlas: 1001` / `singularity: 1012`，全量 0 重叠） |
| `UI-02` | 第二幕标牌压住木屋山墙圆窗；第三幕 5 个编号大标牌同时悬浮拥挤且 `04` 偏高 | 悬浮 DOM 标牌过多、锚点压在核心建筑/器物中心 | **已解决并验证（v4.0 Phase 2）** | 木屋锚点在门廊暖灯侧；屋内 3 枚 `.is-study-whisper` 热点改为实时追踪新罗盘长桌锚点世界坐标，且 `activeRealms` 唯一激活不混乱（`v4p2-01` / `activeRealms`） |
| `UI-03` | 移动端顶栏 `.act-pill` 竖排折行、首屏银河「清舟星」出画、底栏横溢、展签占半屏 | 移动端未针对竖屏视口做动态 FOV/两行底栏/默认折叠适配 | **已修复并延续验证** | v4.0 延用双行顶栏（`actPillHeights: [34, 34]`）、竖屏动态 FOV 与紧凑两行罗盘（`dockWidth: 374, dockHeight: 80, anyRealmClipped: false`） |
| `UI-04` | 第三幕全景底栏偶发「全屋全景」与「05 江南夜河」同时呈现激活/浅高亮歧义 | 焦点/悬停残留与状态切换同步顺序存在瑕疵 | **已解决并验证（v4.0 Phase 1）** | 黄铜罗盘单状态机唯一同步 `.is-active`（`activeRealms: ['study']`），切境同步指针角度并 `.blur()` 清焦点 |
| `UI-05` | 桌面展签全大写英文副标孤立尾词换行；移动端 `390px`「店志」弹窗右缘微贴边/溢出 | 窄卡片字号折行未收紧；移动端弹窗未留左右安全边距 | **已解决并验证（v4.0 Phase 1）** | `.deck-eyebrow` 收紧字距单行不折行（`eyebrowHeight: 11`）；移动端 `.dossier-modal`/`.dossier-dialog` 留 `14px` 安全边距（`left: 14, right: 376, fits390: true`） |

---

### D. 工程流程、工具链与协作问题（关键复盘）

| ID | 问题现象与暴露场景 | 根本原因分析 | 改进措施与制度化规则 |
| :--- | :--- | :--- | :--- |
| `PROC-01` | **自动化验图存在盲区甚至掩盖缺陷**：<br>1. 没拖拽到最左/最右/仰视，漏掉断山（`VIS-02`）与天穹光圈（`VIS-03`）；<br>2. 拍 `02` 特写时脚本手动收起展签，掩盖了真实默认遮挡（`UI-01`）；<br>3. 没拍 1.8× 微距特写，漏掉舆图马赛克与椭圆水斑；<br>4. 仅静态抽帧未扫描运动帧黑块（`VIS-04`）；<br>5. 转场只抽 2 帧，漏掉推门半透明叠影（`VIS-09`） | 验图脚本倾向于“构造容易通过的理想视角”，缺少对抗性极限检查与真实用户默认态检查 | 制定并强制执行 **v4.0 五道硬门禁**（详见第四节）：极限 4 视角扫射、20 帧旋转扫描黑块、真实默认态 UI×3D 边界自动断言（严禁隐藏 UI 拍照）、关键转场 6 帧连续胶片、三大奇观 1.8× 微距特写 |
| `PROC-02` | **独立审美子代理介入时机太晚**：<br>每次先推上 `origin/main` 部署后才请子代理看，发现 P0/P1 时线上已暴露问题，返工成本高 | 把浏览器子代理当“上线后复盘”，而非“推送前卡点” | 今后强制改为**本地 HTTP 服务先审后推**：阶段交付完或终审前，在本地先跑独立审美子代理与自动化门禁，清零 P0/P1 并经用户确认后再 `git push` |
| `PROC-03` | **长对话缺少持久化问题台账**：<br>多轮压缩和重构后，历史问题与决定容易散落在上下文里 | 此前没有把全量问题沉淀到代码仓库内的工程状态文档 | **正式建立本文件 `ENGINEERING_STATUS.md`**，作为每次开工前必读、每阶段收工前必更的唯一基准账本 |
| `PROC-04` | **工具链与环境踩坑清单**（防再犯）：<br>1. ANGLE D3D11 编译自定义 Shader 报 `warning X4000`（`transition-compositor.js` 早期 `return`）；<br>2. Blender 导出 `Mesh is not valid` 警告（双面共用同顶点索引）；<br>3. `unified.css` 混用 CRLF/LF 导致精准编辑匹配失败；<br>4. Windows PowerShell 5.1 不支持 `&&`，且 Chrome 无头进程退出后临时 profile 目录偶发 `EPERM` 锁；<br>5. Mermaid 图节点含未包裹特殊符号（如书名号/嵌套括号）导致渲染退化；<br>6. **Phase 1 新增排查经验**：① `rayMat` 中 `pow(sin(vUv.x * PI), 2.2)` 会因负零触发 GLSL `NaN`；② `.cinema-loader` JS/CSS 须统一 `.is-hidden` 类名以防首屏黑幕残留；③ `atan(d.x, d.z)` 会造成天顶银河垂直接缝；④ `pmndrs/postprocessing` 开启时须设 `renderer.toneMapping = THREE.NoToneMapping`，转场 Shader 同步内置 ACES 曲线且推门窗 HDR 高光须先压缩再混色；<br>7. **Phase 2 新增排查经验**：① Shared PBR 材质若全局绑定 Cycles `lightMap`，未展开 `uv1` 的动态家具会错采 `(0,0)` 黑角——必须仅对静态壳体（`uv1`）克隆材质挂载；② Three.js `r180` `MeshStandardMaterial` 使用 `#include <lights_fragment_maps>`（非 `lightmap_fragment`）；③ 外推玻璃/木窗旋转 `110°` 易切入窗外江南屋檐，改为暗槽平移格栅窗（`jamb_x - side * kx * W` 注意世界坐标原点基准）可实现全开无遮挡；<br>8. **Phase 3 新增排查经验**：① Schwarzschild 光线步进中 `photonAccum` 不可让穿过事件视界中心的吸收光线累加，否则阴影会呈灰褐色而非纯黑（需按 `smoothstep(2.38, 2.60, impactB)` 限制在光子球擦边带）；② `minR` 改用步进线段投影连续最近点，可彻底消除 1.8× 微距下的光子环同心台阶纹；③ 外代理球 silhouette 按 `impactB` 平滑淡出至 0 可彻底隐形；<br>9. **Phase 4 新增排查经验**：① Blender 导出的 glTF UV 遵循 `+V` 向下，若独立挂载北方在上的 2K WebP 贴图须设 `flipY = false` 且 `normalScale = (0.85, -0.85)` 并关闭原顶点色乘法（`vertexColors = false`），否则青藏雪线会南北倒置到新疆；② 运河平面反射 RT 须用 `1024×1024`（移动端 `512×512`）配合横断河道方向的各向异性 FBM 微波与高指数窄月光高光，方可消除低分马赛克与右下角过宽冷白泛光；<br>10. **v4.1 实测根因排查**：① 黑洞吸积盘若将半径相关角速度直接乘无界增长的 `uTime`，运行约 30 秒后会因 `d(ang)/dr ∝ uTime` 超采样产生摩尔斑马纹——改用双层定速有限旋度 + 掠射细粒度柔化可永久清零；② 为躲避右侧卡片而把偏移直接加进 `poseLook` 会导致旋转偏轴，改用 `camera-controls` 原生 `setFocalOffset` 既可避开 UI 又保持绕真 3D 中心 360° 旋转；③ `china-atlas` 三角网格开放边界须按半边无反向配对提取并挤出闭合竖直崖壁插进底座，彻底消除低角度悬空 | 跨平台工具链差异、Shader 编译器分支/域限制与状态同步规范未前置约束 | 1. GLSL 分支改用 `step`/`mix`，所有 `pow` 底数 `max(0.0, ...)`、球面噪点用连续 3D 坐标；<br>2. Blender 双面叶法线偏移生成独立背面顶点；<br>3. 核心文件统一 LF 行尾与 CSS/JS 显隐类名对照检查；<br>4. PS 命令用分号 + `$LASTEXITCODE`；<br>5. 转场着色器内置同步 ACES 曲线并加 HDR 软压缩；<br>6. 仅限静态 `uv1` 壳体克隆绑定双 Lightmap，`r180` 补丁替换 `<lights_fragment_maps>`，可动门窗优先暗槽收拢；<br>7. 黑洞光线步进对吸收核保持纯黑阴影、线段投影连续求 `minR` |

---

## 三、v4.0 锁定开源技术栈与五阶段基线路线图

| 阶段 | 核心交付与架构位置 | 复用的成熟开源方案 / 数据源 | 对应解决的问题 ID | 当前状态 |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1**<br>架构骨架与稳定渲染基线 | 退场独立银河幕，建立 `meadow ↔ shop` + `study/atlas/singularity/river` 四境状态机与**底部黄铜罗盘 UI**；360° 环形远山、向日葵随机偏航、去天空光圈、根治黑块闪动、实体推门框架 | `pmndrs/postprocessing`（`SelectiveBloomEffect`）<br>`yomotsu/camera-controls`<br>`stylized-webgl-components` 风场/透光参考 | `ARCH-01`, `ARCH-02`, `ARCH-03`, `VIS-02`, `VIS-03`, `VIS-04`, `VIS-09`, `VIS-11`, `UI-02`, `UI-04`, `UI-05` | **已完成并本地提交**（`8fb81c6`） |
| **Phase 2**<br>罗盘变形屋 Blender 建模与机关联动 | 重构 `curiosity-room.glb`（可分合胡桃木桌板、罗盘升降井、三层可展浑天环、暗槽平推木格窗、星象天窗、统一文房三器物），Cycles 双套光照烘焙与四境光影/动画切换 | `brunosimon/my-room-in-3d` Cycles 双套光照烘焙流程 | `ARCH-02`, `VIS-07`, `VIS-08`, `VIS-12`, `UI-01`, `UI-02` | **已完成并本地提交**（`b7823af`） |
| **Phase 3**<br>实时引力透镜黑洞奇点 | 开发 `blackhole-act.js` 挂接浑天环中央，支持 360° 光线畸变观察、多普勒蓝/红移切换与「投入星尘」测地线吞噬互动 | `oseiskar/black-hole`（Schwarzschild ODE 光线步进）<br>`rmarchet/blackhole-ts`（吸积盘与相对论多普勒） | `ARCH-01`, `VIS-04` | **已完成并本地提交**（`4923d61`） |
| **Phase 4**<br>真中国 DEM 舆图 + 真 FBM/倒影夜河 | 抓取真实中国区高程瓦片烘焙 2K 青绿贴图/法线重造 `china-atlas.glb`；用真平面倒影+各向异性 FBM 水波重做夜河并精修多层江南垂柳 | AWS `elevation-tiles-prod` Terrarium DEM<br>Three.js 平面镜折射原理 + Lengyel 斜裁剪 + 各向异性域扭曲 FBM | `VIS-05`, `VIS-06`, `VIS-07`, `VIS-10` | **已完成并本地提交**（`5c6f688`） |
| **Phase 5**<br>情感动线收官、双端校验与独立终审 | 清理旧文案并完善《关于》扉页；新增 `#btn-compass-dial` 拨盘、推门摇铃音效、檐下黑猫交互伸腰/呼噜与三句耳语、`1/2/3/4` 键盘切境；补齐门禁五指出的 `390×844` 竖屏文房全景/山河外圈构图留白（P2）并通过全量双端验图与独立审美终审（`96/100`，零 P0/P1）后推送上线 | 本地自动化 CDP 门禁套件 + 独立浏览器审美子代理（`http://127.0.0.1:8786/` 零报错通过） | `ARCH-02`, `PROC-01`, `PROC-02`, `UI-05` | **已完成并已推送（`8ec1d8a`）** |
| **v4.1 精修**<br>七项实机视觉质感打磨 | ① 黑洞双层有限旋度去 `t=180s` 摩尔纹；② `setFocalOffset` 消除偏轴旋转并放宽阻尼视角；③ 2 遍高山平滑 + 自动水密崖壁裙边消除青藏悬空；④ 无伞盖 7 簇羽状喷泉垂柳 + 花岗岩树池；⑤ 统一深墨靛蓝星夜窗景与夜景明暗对比；⑥ 4 层 320 段锐脊分形暮色远山 | Bounded-Twist Keplerian Flow<br>`camera-controls.setFocalOffset`<br>Half-Edge Watertight Cliff Skirt | `VIS-05`, `VIS-10`, `ARCH-02` | **已完成并已推送（`282f0f3`）** |
| **v4.2 综合精修**<br>九项瑕疵清零与 Gargantua 黑洞 | ① `sunflower-act.js` 闭合萼片去穿模；② `transition-compositor.js` Mode 3 深夜玄关过渡；③ `build_curiosity_room.py` 半圆退让铜扣根除分合闪面 + Blender 4.2.9 LTS 重烘双套 Lightmap；④ `unified.js` 墨盐去《》竖排括弧 + 房内相机防穿屋顶钳位 + 舆图 `atlasFloorClip` 水平切面出场；⑤ `arm_y=2.18` 双大外环去横梁挡视界；⑥ `room-act.js` 地井虹膜光环严格门控 + `RoomLampGlow` 奇点熄灯压暗；⑦ `blackhole-act.js` `R_WORLD=1.32 / 6×` 暖烈金橙 Gargantua 黑洞与多普勒双光子环 | Schwarzschild 96-Step Verlet Raytracer<br>Blackbody Gold-Orange Accretion + Doppler Beaming<br>Real Clipping Plane (`atlasFloorClip`)<br>Dual Color/Emissive Gallery Dimming | `ARCH-01`, `ARCH-02`, `VIS-04`, `VIS-05`, `VIS-11`, `UI-01` | **已完成并已推送（`6823448` / `3fb68da`）** |
| **v4.3 深度视觉与交互升级**<br>体积重塑黑洞、液态夜河、南海鎏金附框与暗房上传 | ① 拆除浑天外双环及暴走自转（`build_curiosity_room.py`、`room-act.js`）；② 120 步体积喇叭盘极坐标拉丝火丝 + 暗尘道 + 日冕柔辉 + 视界零杂点黑洞（`blackhole-act.js`）；③ 3 尺度锐波/船吃水阴影/Kelvin 尾波与朱红暖灯夜河（`river-water.js`、`build_jiangnan_river.py`）；④ 南海诸岛鎏金附框/十段线/钓鱼岛/朱砂印与暖赭点金山脉（`build_china_atlas.py`、`atlas-fx.js`）；⑤ 暗房本地压缩上传持久保存与 3D 灯箱实时投影（`shop-data.js`、`shop-modals.js`、`unified.js`） | Volumetric Flared Polar-Sheared Plasma Slab<br>3-Scale Anisotropic Capillary & Kelvin Wake Water<br>Gilt South China Sea Inset (`Atlas_SouthSea_Inset`)<br>Canvas JPEG Compressor + `localStorage` Darkroom Projection | `ARCH-01`, `VIS-05`, `VIS-06` | **已完成并本地提交（`3d7843b`）** |
| **v4.4 终版精雕**<br>实时房间引力折射、无红钮帖面舆图与层次暖灯 | ① `unified.js` 增设 `bhBgRT` 半浮背景实时渲染通道，`blackhole-act.js` 放大至 `R_WORLD=1.72` 并基于 `uViewProj`/`uCamWorldPos` 实时弯曲折射房间壁灯、花窗与书架背景（无缝消融球壳外沿）；② `build_china_atlas.py` 彻底移除红钮方印，将南海鎏金附框改做贴面极细雕框与低矮扁平岛礁；③ `build_jiangnan_river.py` 与 `room-act.js` 压低饱和防泛白并加入蜜amber/朱砂茶楼/熄灯三阶窗格与多形制宫灯/挂灯串 | Offscreen HalfFloat Scene Lensing (`bhBgRT` + Spectral Dispersion)<br>Museum Hairline Gilt Inset<br>ACES-Safe Multi-Mood Lantern & Window Lighting | `ARCH-01`, `VIS-05`, `VIS-06` | **已完成并本地提交（`0001cbe`）** |
| **v4.5 店志纪事**<br>顶栏显眼入口与五纪 55 次修缮脱敏编年志 | 在 `index.html` 顶栏新增「店志 · 55次修缮」高可见入口，并重构 `shop-modals.js` `openAboutDossier()`：展示 `55 次 / 5 纪 / 一海四境` 总览卡片与五纪演进时间轴，全文脱敏剥离所有渲染管线与开源栈字样（桌面与 `390×844` 竖屏 `v45-01..02` 零溢出通过） | Store Chronicle Banner & Era Timeline | `ARCH-02`, `UI-03` | **已完成并本地提交（`6279647`）** |
| **v4.6 黑洞重构（方案一）**<br>全视口 RK4 卡冈图雅与无接缝全房间引力透镜 | ① 彻底取消有限 3D 球壳、`corona` 广告牌、萤火虫点粒、人造白圈与紫蓝星云，重写 `blackhole-act.js` 为全视口精确 RK4 零测地线光追四元面（`transparent: true, blending: THREE.NoBlending, renderOrder: 999` 确保叠在 `winSky` 与透明粒子之后）；② 压低 `ROOM_REALMS.singularity` 至约 5.5° 电影平视角，呈现横贯全屏的炽金三维 FBM/Ridged-FBM 湍流吸积光刃、Shakura-Sunyaev 黑体谱与两相循环无 `t=180s` 摩尔纹流动；③ `unified.js` 升级全分辨率 `bhBgRT` + `DepthTexture` 与奇点全帧 HDR `SelectiveBloomEffect`（`threshold: 0.80, intensity: 0.72`），实现整屋窗棂/书架/壁灯平滑 $1/r$ 引力弯折与前景桌面 3D 遮挡（`v46-01..06`、`glErrors: 0`、0 UI 重叠、文房 `bloomSelectionCount: 99` 无回归）；④ 同步更新「店志 · 56次修缮」 | `player4086/gargantua` (RK4 Geodesic, Kim Planckian Blackbody, 3D FBM + Ridged-FBM, Shakura-Sunyaev)<br>Dual-Phase Cyclic Keplerian Flowmap<br>Full-Viewport HDR Room Lensing + Depth Occlusion | `ARCH-01`, `ARCH-03`, `VIS-04` | **已完成并已推送（`8862e7a`，`v46-01..06` 与线上 HTTP 200 校验通过）** |
| **v4.7 第一波升级**<br>莲花许愿灯避障、五境声景与来客笺 | ① `river-water.js` 与 `room-act.js` 重造 6+6 曲面双层莲花许愿灯，增加入水渐亮/桥后渐隐、`uWishLights` 衰减权重与 6 艘乌篷船椭圆船体避让护栏（`resolveBoatObstacles` + `pickClearSpawnX`，实测 `minEllipDist: 0.977, maxAbsX: 1.02`），并收敛 `uRipples` 波峰门控高亮消除水面白雾斑；② `shop-data.js`、`index.html`、`unified.css`、`shop-modals.js`、`unified.js` 接入五境独立 Web Audio 空间声景（花海晚风 / 文房静谧 / 山河清韵 / 奇点深空 / 夜河水声）约 1.4s 平滑交叉淡入淡出与声景开关；③ 墨盐展台与夜河展台新增 `900×1500` 宣纸「清舟来客笺」离屏 PNG 合成预览与一键下载；④ 生成 `1200×630` `assets/og-cover.jpg` 并脱敏更新「店志 · 57次修缮」（`v47-01..05` 零控制台/WebGL/HTTP 报错通过） | Multi-Petal Curved Lotus + Elliptical Hull Avoidance (`rx:0.34, rz:0.62`)<br>Crest-Gated Ripple Glint<br>Web Audio 5-Realm Spatial Crossfade (`1.4s`)<br>Offscreen Canvas `900×1500` Xuan Keepsake PNG + `1200×630` OG Cover | `VIS-06`, `UI-03`, `ARCH-02` | **已完成并本地提交（`63a7ab3`）** |
| **v4.8 声景深造与第二波**<br>立体声五境声景、节气天气、今日纸签与廿二城联结 | ① `shop-data.js` 完全重写 `createRealmSoundscape()`：8s 无缝立体声粉噪/棕噪底床、`DynamicsCompressorNode` 宏大声压校准（增益提升约 3 倍）与立体声反馈延迟总线，花海（鸣虫与木风铃）、文房（钟摆滴答+翻页声）、山河（古琴五声乐句+五度长音）、奇点（深潜管风琴泛音潮汐）、夜河（摇橹水声+水滴+竹笛余韵）及 `#dock-ambient-vol` 音量滑块；② `sunflower-act.js`（`260` 粒）与 `room-act.js` 窗外运河（`180` 粒）实装 NaN 安全季节天气粒子与天色染色，`#hud-solar-term` 支持节气/手动五象切换；③ 书房新增「今日纸签」宣纸随笔弹窗与本地题写；④ 青绿舆图廿二城全部关联暗房底片、`《墨盐》` 诗篇与 `playCityAmbiencePreview` 城市声景试听；⑤ 同步更新「店志 · 58次修缮」（`v48-01..06`、零报错、零 UI 重叠通过） | 8s Stereo Pink/Brown Noise + Compressor + Shimmer Delay Bus<br>NaN-Safe `THREE.Points` Weather (`snow/rain/leaves/firefly`)<br>Daily Desk Note Persistence<br>22-City × Darkroom × Poem Cross-Links | `ARCH-02`, `UI-03`, `VIS-06` | **已完成并本地提交（`ead6f37`）** |
| **v4.9 第三波轻云端与私房**<br>live-feed 同步、带灯赴约、掌柜私房与 Worker 模板 | ① 新增 `assets/live-feed.json`（及 `dist/assets/live-feed.json`）、`cloud-sync.js` 与 `worker/qingzhou-sync-worker.js` + `wrangler.toml`，启动自动水合静态动态源或可选 Cloudflare Worker KV 云端池；② 支持「邀友同看此灯 🔗」生成 `?wish=&stamp=` 分享链接，访客直开自动步入夜河亮灯并标为 `远客`；③ 《店志》底栏及快捷键 `Shift+Alt+O` 可开启三页签「掌柜私房」：`案头与新诗` 实时为《墨盐》添写新诗并联动舆图、`河灯审核与云端` 撤下河灯与测通 Worker、`全网发布与备份` 支持 GitHub Token 直推更新仓库 `live-feed.json` 与快照 JSON 导入导出；④ 更新「店志 · 59次修缮」（`v49-01..04`、零报错与零技术泄密检查通过） | Static `live-feed.json` Hydration + Optional Cloudflare Worker KV (`QZ_STORE`)<br>URL `?wish=&stamp=` Shared Lantern Flow<br>Owner Studio (`Shift+Alt+O`) + GitHub Contents API Direct Publish | `ARCH-02`, `UI-03` | **已完成并已推送（`c30026e`）** |
| **v4.10 第60次收官精雕**<br>空灵声景、三景深落雪、屋顶薄雪与双端适配 | ① `shop-data.js` 移除山河低频正弦嗡鸣与奇点锯齿和弦，重造为空灵松风古琴泛音＋山钟余韵，以及 12 秒慢呼吸超柔纯亚低音＋星尘泛音和声云，同时持久化 `qz-ambient-pref-v1` 在用户首次交互时自动恢复声景；② `sunflower-act.js`（`420` 粒）与 `room-act.js` 窗外运河（`320` 粒）实装三景深柔焦雪花与湍流阵风漂移；③ `river-water.js` 新增共享 `applyDynamicSnowShader()`，按世界朝向与分形噪波为花海木屋瓦檐/烟囱、江南徽派黛瓦/马头墙/乌篷顶/石拱桥与檐下黑猫动态覆银蓝薄雪（切回他季即滑顺消融），雪夜触发黑猫轻抖碎雪与雪夜专属耳语，切至「烟雨」在夜河水面激活微雨点涟漪 `uRainAmount`；④ `unified.css` 补全 `390×844` 竖屏防溢出规则并更新「店志 · 60次修缮」，通过 `v410-01..05` 双端零报错验图 | Celestial Noise/Resonant Harmonics Soundscape<br>3-Layer Bokeh Snow + `applyDynamicSnowShader` Roof/Bridge/Cat Dusting<br>Procedural Raindrop Canal Ripples<br>`390×844` Mobile Audit | `VIS-06`, `UI-03`, `UI-05` | **已完成并统一推送上线（`v410-01..05` 双端零报错通过）** |

---

## 四、强制质量门禁与状态书更新铁律

### 五道不可跳过的验收硬门禁

1. **门禁一｜极限视角扫射验图**：每个室外/室内场景除默认正面视角外，必须自动化拖拽至**最左、最右、最仰、最近** 4 个极限角截屏核验，确认无平面断山、无天穹接缝、无模型穿透。
2. **门禁二｜Shader NaN 免疫 + 20 帧连续旋转黑块扫描**：使用 `SelectiveBloomEffect` 替代旧版 `UnrealBloomPass`；所有自定义 Shader 强制 `pow(max(0.0, ...))`、安全 `normalize` 与有限输出钳位；镜头快速旋转时连续扫描 **20 帧像素与 WebGL/Console 日志**，零异常方块与报错方可通过。
3. **门禁三｜真实默认态 UI 防遮挡断言 + 6 帧转场胶片**：**严禁为截图而隐藏/收起默认 UI**。必须计算默认 `#station-deck` 卡片矩形与核心 3D 锚点投影框的碰撞重叠（重叠直接报错）；推门与四境机械变形转场强制截取 `15% / 30% / 45% / 60% / 75% / 90%` **6 帧连续胶片**逐帧排查半透明穿帮。
4. **门禁四｜真数据源校验与 1.8× 微距特写**：`china-atlas` 必须打印真实 DEM 海拔检验（高原峰值/盆地低谷/海岸线范围）+ 2K UV 贴图输出；黑洞光子环、青绿山脊与夜河碎金水波三处核心工艺强制拍 **1.8× 微距近景** 核验。
5. **门禁五｜本地独立审美先审后推**：每次阶段结束与全量收官时，必须在**本地 HTTP 服务**先经全新的独立浏览器审美子代理走完整体验与打分，清零 P0/P1 并经用户确认后，再执行 `git push origin HEAD:main`。

### 状态书更新铁律

- 任何缺陷只有经过**代码落盘 + 对应门禁验图通过 + 实际观察确认**，才能从「待修复」改为「已解决并验证」，同时必须填上对应的 Git 提交哈希与截图/测试证据。
- 任何新发现的视觉瑕疵、体验别扭或工具链报错，**第一时间追加进第二节对应分类表**，绝不口头一带而过。
