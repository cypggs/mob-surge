# Mob Surge · 移动端交互与自动化测试规范

> 负责人：移动端交互与自动化测试 Agent
> 上位规范：`MobControl-Agent.md`（竖屏优先、单指左右拖动选道、炮台在底部约 18%、竞技场宽度占屏约 92%、红海占顶部约 30%、蓝/红视觉上限各 2600、桌面 60fps 目标 + 移动端自动降质、bot 打完整局 + 与录屏同场景截图对比）
> 本文只定参数与接口契约，不改玩法数值本身；所有数值均为首版默认值，须经真机/模拟拖动实测后回填修订。

---

## 1. 单指拖动手感（P0）

### 1.1 输入模型：相对拖动（relative drag），不是绝对定位

玩家在屏幕**任意位置**按下并左右拖动即可控制炮台，不要求手指压住炮台本体。理由：炮台在底部 18%，绝对定位会让手指遮挡炮台与出生小兵，且拇指够不到对侧边缘。

```
pointerdown:  记录 startPointerX（CSS px）、startCannonX（世界坐标）
pointermove:  targetX = clamp(
                startCannonX + (pointerX - startPointerX) * gain * worldPerPixel,
                -arenaHalfWidth + cannonRadius,
                 arenaHalfWidth - cannonRadius)
worldPerPixel = arenaWidth / (0.92 * canvasCssWidth)   // 竞技场占屏 92% 反推
```

- `gain`（跟随增益）：触摸 **1.25**，鼠标 **1.10**，触控笔 1.15。增益 >1 使拇指在屏幕中段小幅滑动即可让炮台横贯全场（单手可达），代价是过冲，靠 §1.2 平滑与限速吸收。若实测过冲明显，先降到 1.15，不要先加平滑（加平滑会变"黏"）。
- 纵向移动完全忽略（炮台只沿 X 轴），但纵向位移 > 60px 时不取消拖动，避免玩家斜划时断控。
- 拖动中手指滑出画布/屏幕边缘：靠 `setPointerCapture` 继续接收事件，`targetX` 被 clamp 到边界即可，不要结束拖动。

### 1.2 平滑与限速：指数趋近 + 速度钳制

炮台实际位置 `x` 不直接等于 `targetX`，每帧：

```
alpha = 1 - exp(-dt / tau)          // tau = 0.055s（触摸）/ 0.040s（鼠标）
x += (targetX - x) * alpha
vel = (x - prevX) / dt              // 供倾斜反馈与音效用，须再做一阶低通（tau_v = 0.08s）
```

- `tau=55ms` 的手感含义：约 3·tau≈165ms 内跟上 95% 位移，快而不瞬移；<30ms 会抖，>90ms 明显"拖泥带水"。这是本项目最重要的一个手感参数，验收时用 §5 的 bot 阶跃响应测试锁定（见 §5.4 A3）。
- 最大速度钳制：`|vel| ≤ arenaWidth * 2.2 /s`（横贯全场约 0.45s）。防止增益+快速甩指造成炮台瞬移穿门、跳过选道决策。
- `dt` 钳制到 `[0, 0.05s]`：切后台/卡顿回来时不产生位置跳变（与 §3 的暂停逻辑共用）。

### 1.3 死区与抖动抑制

| 项 | 值 | 说明 |
|---|---|---|
| 位移死区 | 2 CSS px | `|pointerX - lastAcceptedX| < 2px` 不更新 `targetX`，消除手指静止微颤 |
| 速度死区 | `arenaWidth * 0.02 /s` | 低于此速度视为静止：倾斜回正、不触发移动音效/扬尘 |
| 边界吸附 | 无 | 不要做车道吸附（lane snap）：选道是连续位置决策，吸附会毁掉"擦门边"的策略与手感。仅在边界 clamp |
| 松手行为 | `targetX` 保持松手位置 | 炮台停在原地继续发射，**不回中**。回中是同类游戏最招骂的设计 |

### 1.4 炮台倾斜与反馈（把"拖动"做成可见的物理感）

全部为程序动画，输入量是 §1.2 的低通速度 `vel` 与加速度 `acc`：

| 反馈 | 公式（首版） | 上限 |
|---|---|---|
| 侧倾 roll（绕前进轴） | `roll = clamp(-vel * 0.35, -12°, +12°)`（vel 以 arenaWidth/s 为单位归一化） | ±12° |
| 偏航 yaw（炮口朝移动方向） | `yaw = clamp(vel * 0.5, -18°, +18°)`，小兵出生方向随 yaw 微偏（±6° 内），让"甩炮"能撒兵 | ±18° |
| 俯仰 pitch（加减速点头） | `pitch = clamp(acc * 0.15, -6°, +6°)` | ±6° |
| 回正 | 松手后 roll/yaw 以 tau=0.12s 指数回 0 | — |
| 发射后坐 | 每发炮口沿 -Z 退 0.06 单位、车身 squash 3%，80ms 恢复；射速 6–10/s 时形成持续颤动而非逐发跳动 | — |
| 符文台 | 拖动中符文环转速 ×2、亮度 +30%，地面投射一条半透明选道光带到当前瞄准的门（帮助判断"兵会进哪扇门"） | — |
| 触感 | 穿倍增门 `navigator.vibrate(10)`；Boss 跳砸落地 `vibrate(30)`；受击/红潮压线 `vibrate([15,40,15])`。全局节流 ≥120ms 一次，且提供设置开关、默认开（iOS Safari 不支持 vibrate，静默降级） | — |

倾斜方向约定：向右拖 → 车身向右倾（roll 为负，视坐标系而定，验收以截图为准：**倾斜方向与移动方向一致**，像压弯，不像被推倒）。

### 1.5 Pointer Events 统一触摸/鼠标/笔

只写一套 Pointer Events，不写 touch/mouse 双路：

```js
canvas.addEventListener('pointerdown', onDown);
canvas.addEventListener('pointermove', onMove);
canvas.addEventListener('pointerup', onUp);
canvas.addEventListener('pointercancel', onUp);   // 系统手势/来电打断必须走同一清理路径
```

硬性要求：

1. **单指针锁定**：只认第一个 `pointerdown` 的 `pointerId`（记为 `activePointerId`），其余指针（第二根手指、掌触）一律忽略，直到它 `up/cancel`。双指误触是移动端第一大手感杀手。
2. `canvas.setPointerCapture(pointerId)`，保证滑出画布仍跟随；`up` 时 `releasePointerCapture`。
3. CSS：`touch-action: none`（禁用浏览器滚动/缩放手势接管）、`user-select: none`、`-webkit-user-select: none`、`-webkit-touch-callout: none`、`overscroll-behavior: none`。这是 Pointer Events 能完整拿到拖动序列的前提，缺一不可。
4. `pointermove` 里用 `getCoalescedEvents()` 取合并事件的**最后一个**点即可（我们要最新位置，不要轨迹）；高刷屏（120Hz）下事件频率高于帧率，只存最新 `targetX`，在 rAF 里消费，禁止在事件回调里直接改场景。
5. 区分输入类型调参数：`e.pointerType` ∈ `touch/mouse/pen`，分别套 §1.1/§1.2 的 gain 与 tau；鼠标额外支持"不按下、移动即跟随"的桌面模式？**不支持**——桌面也必须按住拖，与移动端肌肉记忆一致，且避免鼠标悬停误控。桌面在开始界面明示"按住拖动"。
6. 页面级防误触：`contextmenu` preventDefault（长按不弹菜单）、双击缩放由 `touch-action:none` + viewport `user-scalable=no` 双保险。
7. 首次教学：开局前 3 秒若无输入，炮台上方播一次半透明手指左右滑动动画 + "拖动选道"字样；首次有效拖动后永久关闭（localStorage 标记）。不做强制教学关卡。

---

## 2. 竖屏布局与安全区

### 2.1 视口与画布

```html
<meta name="viewport" content="width=device-width, initial-scale=1,
      maximum-scale=1, user-scalable=no, viewport-fit=cover">
```

- 画布尺寸用 `visualViewport` / `resize` + `orientationchange` 监听，CSS 尺寸用 `100dvh`（不用 `100vh`，避免移动浏览器地址栏伸缩跳动）；每次 resize 重算 `worldPerPixel`、相机与 §1 参数中的归一化量。
- 设计基准宽高比 **9:19.5**（现代全面屏）。相机策略：**保竞技场宽度占屏 92% 不变**，按实际宽高比调 FOV/相机高度——屏幕越长（19.5:9 以上）多露出纵深（红海与 Boss 更早入画，是优势不惩罚）；屏幕越方（平板 4:3、桌面窗口）则抬高相机俯角保全场可见，竞技场两侧留白用场景延伸（沙地/雾）填充，不拉伸模型。
- 桌面端：画布居中，最大宽高比钳制 9:16，两侧填充深色背景+游戏名/操作说明，不做横屏专属布局。横屏手机：不强制旋转，同一策略适配（竞技场占高），但在开始界面提示"竖屏体验最佳"；禁止用 CSS rotate 假装竖屏。

### 2.2 安全区与 HUD

- 所有 HUD 容器加 `padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)`；刘海/灵动岛下方不放关键数字。
- 布局锚点（与录屏一致，验收截图按此量）：炮台静止位在屏幕高度 **底部约 18%**（且不低于 `safe-area-inset-bottom + 72px`，避开 Home 指示条与拇指误触系统手势区）；红海/敌方出生区占**顶部约 30%**；Boss 血条在顶部安全区下第一行，粗白字黑描边，与桶血/Boss 血数字同一字体规范。
- 可点控件（暂停、静音、重开、关卡选择）最小触达 **48×48 CSS px**，间距 ≥8px，全部放在屏幕上半部或四角——下半部是拖动区，放按钮必误触。拖动区内不放任何可点元素。
- 数字可读性：场上计数（蓝方总数、桶血、Boss 血）在 390px 宽屏上字号 ≥16px 等效、描边 ≥2px；颜色只用蓝/红/金/紫四色语义（蓝=我方、红=敌方、金=+99 高回报、紫=倍增），不引入第五种功能色。

### 2.3 中断与恢复

- `visibilitychange` hidden / `pagehide`：暂停主循环、停 WebAudio、记录状态；visible 后 dt 钳制（§1.2）自然防跳变，不弹"已暂停"遮罩（休闲游戏切回即玩），但 Boss 战中切回给 0.5s 慢动作（timeScale 0.3→1）防暴毙。
- 来电/系统手势触发的 `pointercancel` 按松手处理（§1.5），切回后不残留"幽灵拖动"。

---

## 3. 自动降质策略

### 3.1 档位表（High → Potato，共 4 档）

| 项 | High | Medium | Low | Potato |
|---|---|---|---|---|
| DPR 上限 | 2.0 | 1.5 | 1.25 | 1.0 |
| 蓝/红视觉实例上限（各） | 2600 | 1800 | 1200 | 800 |
| 粒子池倍率 | 1.0 | 0.6 | 0.35 | 0.15 |
| 阴影 | PCFSoft 2048 | PCF 1024 | 仅 Boss/炮台 blob 影 | 全关（保留地面 AO 贴花） |
| 后处理（bloom/暗角） | 开 | 仅暗角 | 关 | 关 |
| 门光柱/裂纹贴花 | 全开 | 全开 | 光柱减半 | 关光柱 |
| 小兵动画 | 全骨骼程序动画 | 全 | 远距离小兵降为 15Hz 更新 | 全部 15Hz + 关手臂摆动 |

约束：降质只动**表现层**，逻辑计数、碰撞、胜负判定在任何档位完全一致（视觉上限以下用"批量代表"逻辑计数，见上位规范 §3）；同一局内降档不改变已出生小兵的逻辑存亡，只减少渲染实例。

### 3.2 触发与回升（防抖动是核心）

- 采样：rAF 帧时长环形缓冲 120 帧，算 EMA（α=0.05）与滚动平均 fps；每 0.5s 评估一次。
- **降档**：滚动平均 fps < 50 持续 3s → 降一档；< 28 持续 1s → 直接降两档（救火）。每次降档后冷却 5s 不再评估。
- **升档**：仅在关卡开始/结算界面评估；局内 fps > 58 持续 10s 只记录"可升"标记，下一关开局升一档。局内绝不升档（升档的卡顿比低画质更伤手感）。
- **初始档位**：按 `devicePixelRatio`、`navigator.hardwareConcurrency`、`navigator.deviceMemory`（若有）与 GPU renderer 字符串粗分：桌面独显/近三年旗舰手机 → High；中端手机 → Medium；其余 → Low。开局前 3 秒实测 fps 若与初始档不符，按降档规则快速修正。用户可在设置里手动锁定档位（锁定后自动策略停用，测试时也靠这个固定档位，见 §5）。
- 降档动作本身不得造成 >100ms 卡顿：DPR 变化走 `renderer.setPixelRatio` + 一次 resize；阴影切换只改材质/灯光开关，不重建场景。档位变化不弹窗、不打断操作（设置页可见当前档位即可）。

### 3.3 性能红线（验收口径）

- 桌面 High 档、人潮总量 3000+（蓝+红逻辑计数）时 **p95 帧时长 ≤ 16.7ms**（即 60fps），p99 ≤ 33ms。
- 中端手机 Medium 档同场景 **p95 ≤ 33ms**（30fps 底线），且拖动响应（pointermove 到炮台开始移动）≤ 2 帧。
- 任何档位单帧逻辑更新（人群分离+流场）预算 ≤ 6ms（桌面）/ ≤ 10ms（移动），超限先降人群更新频率（隔帧更新一半小兵），不动渲染档位。

---

## 4. `window.__game` 状态钩子（测试契约）

游戏须在 `?test=1` 或任意环境下挂载只读为主的钩子（生产环境保留无妨，它不提供作弊收益之外的风险；但写操作仅 `test=1` 时启用）。Leader 集成时以此表为准命名，各 Agent 不得自造别名。

```js
window.__game = {
  ready: false,            // 首帧渲染完成且可交互后置 true
  version: 'x.y.z',
  state(),                 // 返回下表快照（纯数据，可 JSON 序列化）
  startLevel(n, seed),     // test 模式：直达关卡 n（1..3），固定随机种子
  setCannonTargetX(norm),  // test 模式：norm ∈ [-1,1]，等价一次拖动目标（走 §1.2 平滑管线，非瞬移）
  dragBy(dxCssPx),         // test 模式：模拟相对拖动增量（走 gain/死区全管线）
  step(dtSeconds),         // test 模式：固定步长推进一帧逻辑（确定性回放用）
  setQuality(tier),        // 'high'|'medium'|'low'|'potato'|'auto'
  metrics(),               // { fpsAvg, frameMsP50, frameMsP95, frameMsP99, longFrames, drawCalls, instancesBlue, instancesRed }
  scenario(name),          // test 模式：摆拍场景（见 §6 机位清单），冻结 AI/计时供截图
}
```

`state()` 快照字段（断言清单 §5.4 逐项对应）：

| 字段 | 类型 | 含义 |
|---|---|---|
| `phase` | `'menu'\|'playing'\|'boss'\|'won'\|'lost'` | 游戏阶段 |
| `level` | 1..3 | 当前关卡 |
| `timeSec` | number | 本局已用时 |
| `cannonX` / `cannonTargetX` / `cannonVel` | number | 炮台世界坐标/目标/速度 |
| `cannonNormX` | [-1,1] | 炮台归一化位置（-1 左边缘，+1 右边缘） |
| `blueCount` / `redCount` | int | 逻辑小兵数（可超视觉上限） |
| `instancesBlue` / `instancesRed` | int | 实际渲染实例数（≤ 当前档上限） |
| `frontLineZ` | number | 蓝红战线纵深（推线进度） |
| `gates` | `[{id,type:'add'\|'mul',value,x,z,alive}]` | 场上门 |
| `barrels` | `[{id,hp,x,z,alive}]` | 火焰桶 |
| `boss` | `{type:'skeleton'\|'giant',hp,maxHp,x,z,state} \| null` | Boss（state: approach/attack/stomp/enrage/dead） |
| `qualityTier` | string | 当前画质档 |
| `seed` | int | 本局随机种子 |

---

## 5. 自动化测试方案

### 5.1 环境与工具

- **无头 Chromium**：Playwright（首选，`chromium.launch({args:['--use-gl=angle','--enable-unsafe-swiftshader']})` 保证 WebGL2 可用）驱动本地静态服务（`npx serve` 或等价），测试脚本放 `tests/`，截图落 `artifacts/shots/`，参考帧在 `artifacts/frames/ref-*.jpg`。
- 两个固定视口：**手机 390×844、DPR 3、isMobile+hasTouch**（验安全区/占屏比/DPR 钳制）与 **桌面 1280×720、DPR 1**（验 60fps 与鼠标拖动）。截图对比一律用手机视口（与录屏同为竖屏）。
- 确定性：所有用例带 `?test=1&seed=<固定值>`；音频在 test 模式默认静音（不测 WebAudio 输出，只断言不抛错）；`scenario()` 摆拍时冻结随机与计时。
- 无头环境是软件渲染，**fps 数字只作相对回归**（同机同场景前后对比），绝对性能结论必须来自真机/桌面独显实测并写入测试报告，禁止拿无头 fps 宣称达标（§3.3 红线在有 GPU 的机器上验）。

### 5.2 Bot 拖动打完整局（核心用例）

Bot 不是随机乱拖，而是读 `__game.state()` 的策略玩家，验证"可玩、可赢、可输、无软锁"：

```
每 200ms 决策一次：
  候选目标 = 所有 alive 的门（按 value 估收益：mul 门收益 ∝ 当前 blueCount，
             add 门固定收益；被红潮正面压制的门打折）∪ 桶后金门（桶 hp 低时加权）
  目标 normX = 收益最高者的 x 归一化；Boss 阶段目标 = Boss x（集火）与躲跳砸落点之间切换
拖动执行：用 page.mouse / CDP Input.dispatchTouchEvent 发真实指针序列
  （down → 多步 move（每步 ≤40px、间隔 16ms，模拟手指速度）→ up），
  不直接调 setCannonTargetX——后者只用于单元级断言，整局必须走真实事件管线
终止：phase ∈ {won,lost} 或超时 240s（判软锁失败）
```

用例矩阵（每关至少跑通一局胜、一局负）：

| 用例 | 关卡 | Bot 策略 | 期望 |
|---|---|---|---|
| B1 | 1 沙漠骷髅桥 | 贪心选门 | won，Boss hp 归零 |
| B2 | 2 红潮竞技场 | 贪心选门（含打桶拿 +99、穿 ×100） | won |
| B3 | 3 熔火王座 | 贪心选门 | won 或 lost（记录结果，不强制胜，但不得软锁） |
| B4 | 2 | 全程贴左边缘不动（消极玩家） | lost（红潮淹没或 Boss 到线），证明失败路径真实 |
| B5 | 1 | 随机拖动（seed 固定） | won/lost 任一，不得崩溃/NaN/软锁 |
| B6 | 2 | 中途 `pointercancel` + 切后台 2s 再回来 | 继续可玩，炮台位置无跳变（位移 < arenaWidth*0.05） |

每局记录：用时、峰值 blueCount/redCount、穿门次数、Boss 击杀耗时、fps 分位（§5.3）、终局截图。录像：Playwright `recordVideo` 或逐帧截图合成，交付"试玩录像"即 B2 全程。

### 5.3 fps 采样方法

- 游戏内采样（`__game.metrics()`）：rAF 帧时长环形缓冲 600 帧，输出 avg fps、p50/p95/p99 帧时长、>33ms 与 >50ms 长帧计数、drawCalls、蓝/红实例数。采样窗口按阶段切分（开局/人潮峰值/Boss 战），不许只报全程平均掩盖峰值卡顿。
- 测试侧采样：bot 局中每 1s 拉一次 `metrics()` 存时间序列，报告里画/列"时间-帧时长 p95-人潮总数"三列，证明 3000+ 人潮时帧率（上位规范 §5.3 要求实测记录）。
- 拖动延迟专项：脚本发 `pointermove` 后轮询 `state().cannonX` 开始变化的帧数，断言 ≤2 帧（§3.3）。
- 回归门槛：同环境同 seed 下 p95 帧时长劣化 >15% 视为回归，须在报告中说明。

### 5.4 断言清单（`__game` 钩子逐项）

| # | 断言 | 方法 |
|---|---|---|
| A1 | `ready===true` 且首帧非纯色（截图方差 > 阈值） | 加载后轮询 + 截图像素统计 |
| A2 | 炮台不出界：任意拖动后 `cannonNormX ∈ [-1,1]` | bot 全程每 200ms 采样 |
| A3 | 阶跃响应：`setCannonTargetX(0.8)` 后 cannonX 在 165±40ms 内达到目标 95%（验 tau=55ms），且无过冲 >2% | test 模式 step 推进或真实时间采样 |
| A4 | 死区：`dragBy(1)`（1px）不改变 cannonTargetX；`dragBy(100)` 改变且方向正确 | test 模式直调 |
| A5 | 松手不回中：拖到 0.6 松手，2s 后 `|cannonNormX-0.6|<0.02` | 真实指针序列 |
| A6 | 双指忽略：第二指针 down+move 期间炮台只跟第一指针 | CDP 双触点事件 |
| A7 | 发射与计数：playing 10s 后 `blueCount>0` 且随穿 ×N 门近似倍增（误差容忍碰撞损耗，断言穿门后 1s 内 blueCount ≥ 穿门前×N×0.7） | B1/B2 局内采样 |
| A8 | 实例上限：`instancesBlue/Red ≤ 当前档上限`，且 blueCount 可 > instancesBlue（批量代表生效） | 人潮峰值采样 |
| A9 | Boss 扣血单调：boss 阶段 hp 采样序列非递增，最终 won 时 hp≤0 | B1/B2 |
| A10 | 胜负可达：B1/B2=won、B4=lost，phase 终局后 state 不再变化（除结算动画） | 用例矩阵 |
| A11 | 无 NaN/无抛错：全程 console error=0，state() 所有数值 `Number.isFinite` | Playwright console 监听 + 采样校验 |
| A12 | 降质生效：`setQuality('low')` 后 DPR≤1.25、实例上限=1200；`auto` 下人工注入长帧（test 钩子或 CPU 节流 CDP `Emulation.setCPUThrottlingRate`）触发降档且局内不升档 | 直调 + 节流 |
| A13 | 安全区/占屏：手机视口截图量测竞技场宽度占屏 92%±3%、炮台中心在底部 18%±3%（用 state 投影坐标或截图标定点） | 截图 + state |
| A14 | 进度存档：won 后 reload，localStorage 星级/解锁关卡保留 | B1 后重载页面 |
| A15 | 中断恢复：B6 场景下无崩溃、无位置跳变、音频上下文不报错 | 用例 B6 |

---

## 6. 与录屏同场景对比：截图机位清单

参考帧：`artifacts/frames/ref-{1,3,14,20,27,35,43,52,58,63}s.jpg`。我方截图用手机视口 390×844、High 档、`scenario(name)` 摆拍冻结后等 30 帧稳定再截，命名 `artifacts/shots/shot-<编号>-<场景>.png`，与对应 ref 并排拼图进测试报告。对比是**构图与信息层级对齐**（占屏比、色块分布、数字可读性、压迫感），不是像素级复刻——原作为原创实现，不抄素材。

| 编号 | 场景（scenario 名） | 对照 ref | 摆拍要点 | 对比验收点 |
|---|---|---|---|---|
| S01 | `boss-bridge` 沙漠桥骷髅 Boss 全景 | ref-1s / ref-3s | 关1 Boss 阶段，Boss 居中占屏、蓝流蛇形涌向、+99 门在肋骨区 | Boss 占屏 >60% 高度；顶部 Boss 血数字粗白描边可读；蓝流成"河"不断线 |
| S02 | `boss-enrage` 骷髅低血狂暴 | ref-14s | Boss hp<15%、燃火、地面裂纹、震屏定格帧 | 裂纹/火光可见；压迫感不靠血条靠体型与俯身 |
| S03 | `arena-overview` 竞技场全景（核心机位） | ref-27s / ref-35s | 关2 中期：左 +1 列、中 ×3/×4、右 999 桶、顶 ×100+红海、蓝红战线居中 | 竞技场占屏 92%±3%；炮台底部 18%±3%；红海占顶部 ~30%；四色语义一眼可分 |
| S04 | `gate-burst` 穿 ×4 门爆发瞬间 | ref-43s | 蓝流正穿紫门、数量翻倍、白烟对冲 | 穿门前后密度差肉眼可见；门光柱/粒子不遮挡战线 |
| S05 | `barrel-break` 火焰桶 999 将破 | ref-35s 附近 | 桶 hp<100、蓝流集火、金色 +99 门露出 | 桶血数字跳动可读；金门高回报暗示明确 |
| S06 | `x100-reversal` 穿 ×100 蓝海反淹 | ref-52s | 蓝海漫过 ×100 门压向红海 | 蓝/红面积比反转一眼可见；实例上限下仍显"海量"（密度而非个体） |
| S07 | `giant-approach` 黄巨人自红海走出 | ref-58s | 关2 Boss 出现、占屏递增、血条 3000 量级 | Boss 与小兵体型比 ≥30 倍观感；从红海"浮出"的层次 |
| S08 | `giant-stomp` 巨人跳砸定格 | ref-63s 前 | 跳砸落地帧：震屏、裂纹、蓝兵被震飞 | 冲击可读：裂纹+飞散+顿帧，不糊成一团 |
| S09 | `cannon-drag` 炮台拖动倾斜特写 | （录屏无特写，自验） | 炮台以最大速度右移定格 | roll 方向与移动一致、符文台光带指向目标门、手指不遮炮台（相对拖动验证） |
| S10 | `menu-levels` 主菜单/选关 | （自验） | 三关入口、星级、设置（画质/震动/静音） | 48px 触达、安全区内、竖屏信息层级 |

每轮迭代（上位规范 §5）：重跑 S01–S08 与 ref 并排，差距按"构图占比 → 色彩饱和/对比 → 模型轮廓 → 特效密度"顺序列清单，先修占比再修细节；截图与差距清单进当轮测试报告，不许只报"已优化"。

---

## 7. 交付物与验收口径（本 Agent 负责部分）

1. 手感参数表（§1）落地为代码常量集中配置（单文件导出，方便调参），A3/A4/A5/A6 断言全过。
2. Bot 用例矩阵 B1–B6 全跑，B2 录像 + 每局指标（用时/峰值人潮/fps 分位）进测试报告。
3. S01–S10 截图与 ref 并排对比图 + 差距清单。
4. 真机（至少一台中端 Android 或 iPhone）单指实玩一局的记录：拖动跟手性、误触、发热降档是否触发——无头与模拟器结论不替代真机。
5. 未达标项明说：哪条红线（§3.3）没达到、实测值多少、下一轮怎么修。禁止用平均 fps 掩盖 p95、禁止用无头 fps 冒充真机性能。
