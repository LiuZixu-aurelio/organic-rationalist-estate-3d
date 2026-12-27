# Organic Rationalist Estate 3D · 10,000㎡ 有机理性主义庄园

一个基于 **Three.js + Vite + Tailwind CSS + Lucide** 构建的 10,000㎡ 有机理性主义庄园 3D 交互式建筑可视化与 2D CAD 建筑平面图系统。

An interactive 3D architectural visualization and 2D CAD floorplan explorer for a 10,000㎡ Organic Rationalist Estate, featuring a 68-bay subterranean collector garage, 80+ refined functional rooms across 7 levels (B2–5F + Roof), dual-character open & Chinese winding gardens, 18 animated staff roles, and a first-person walkthrough mode.

## 核心特性 (Features)

- **全尺度 3D 建筑建模**：地上 5 层（5,000㎡）+ 屋顶花园 + 地下 2 层（各 8,280㎡，合计 16,560㎡），包含 B1 层 68 车位全域收藏级地库、旋转展车台、下沉坡道巡航车辆及 B2 层 12 大地下功能设施。
- **双性格 10,000㎡ 园林**：开阔南向礼仪草坪泳池区 + 北/西北中式曲径私密园林（360m 环院散步道、竹林隐私屏障、九曲水桥、锦鲤荷塘、叠石假山与幽亭）。
- **多模式交互**：
  - **分层拆解与地下透视**：支持 7 层+屋顶垂直爆炸拆解、地面透明透视地库、外立面玻璃幕墙剖切。
  - **2D CAD 建筑平面图模式 (`P`)**：全楼层矢量 SVG 平面图，支持拖拽平移、滚轮缩放与房间点击详情。
  - **第一视角沉浸漫游 (`V`)**：WASD / 方向键行走、拖拽环视、Shift 加速、Q/E 调节视角高度、楼层一键传送。
  - **光影时段与动态要素**：日间 / 黄昏 / 夜景实时光照切换、人车分流 3D 动线粒子、18 名庄园职员实时巡检动画。

## 目录结构 (Project Structure)

```text
.
├── .github/workflows/ci.yml    # GitHub Actions 自动构建检查
├── index.html                  # 应用 HTML 入口
├── package.json                # 依赖与构建脚本
├── vite.config.js              # Vite 构建配置（支持相对路径静态部署）
├── tailwind.config.js          # Tailwind CSS 配置
├── postcss.config.js           # PostCSS 配置
└── src/
    ├── main.js                 # 主入口：装配模块、键盘快捷键与渲染循环
    ├── styles/
    │   └── main.css            # Tailwind 指令与玻璃拟态 HUD 样式
    ├── core/
    │   ├── scene.js            # Three.js 场景、相机、渲染器与自适应
    │   ├── materials.js        # 程序化纹理（草坪/石材/木纹/68车位地库）与共享材质
    │   ├── lighting.js         # 日间/黄昏/夜景光照系统
    │   └── state.js            # 全局应用状态、2D 平面图状态与第一视角状态
    ├── data/
    │   ├── floorMetadata.js    # 各楼层面积、定位与功能房清单元数据
    │   ├── labelsData.js       # 3D 空间标签与房间面积标注点位
    │   └── cadFloorplans.js    # 全楼层 2D CAD 平面图几何与门窗数据
    ├── world/
    │   ├── courtyard.js        # 10,000㎡ 庭院、中式园林、门楼、水景与锦鲤
    │   ├── flowLines.js        # 人车分流与地库动线动画
    │   ├── buildingHelpers.js  # 墙体/门洞/曲面墙/螺旋中庭/家具/车辆构建工具
    │   ├── basement.js         # B2 地下设施层 & B1 68车位地库与员工翼
    │   ├── aboveGround.js      # 1F–5F 主体空间与屋顶花园
    │   ├── interiorDetails.js  # 精细室内家具与建筑景观泛光灯
    │   └── staff.js            # 18 名庄园职员 3D 角色与巡检路径动画
    ├── controls/
    │   ├── orbitControls.js    # 平滑阻尼轨道相机与预设机位
    │   └── firstPerson.js      # 第一视角漫游控制器与楼层传送
    └── ui/
        ├── hud.js              # 右侧空间检查器、楼层切换与控制面板
        ├── labels.js           # 3D 投影标签与屏幕防重叠避让算法
        └── planView.js         # 2D CAD 平面图 SVG 渲染与交互
```

## 快速开始 (Quick Start)

环境要求：Node.js `>= 18`（推荐 Node.js 22）。

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 构建生产静态产物（输出至 dist/）
npm run build

# 4. 本地预览生产构建
npm run preview
```

## 常用快捷键 (Keyboard Shortcuts)

| 快捷键 | 功能 |
| --- | --- |
| `0` / `1`–`5` / `R` / `B` / `N` | 切换全景 / 1F–5F / 屋顶 / B1 / B2 |
| `P` | 切换 2D CAD 建筑平面图模式 |
| `V` / `ESC` | 进入 / 退出第一视角漫游 |
| `WASD` / 方向键 / `Shift` / `Q` `E` | 第一视角移动 / 加速 / 升降视角高度 |
| `Space` | 开启 / 暂停自动环绕漫游 |
| `F` | 显示 / 隐藏人车动线 |
| `H` | 展开 / 收起全部 HUD 面板 |

## License

[MIT](./LICENSE)
