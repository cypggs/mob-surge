# Mob Surge · 人潮大作战 🌊

单指拖动炮台选道，小兵穿门倍增成潮，蓝红人海对冲，围殴巨型 Boss 的 3D 休闲游戏。
原创实现，玩法灵感来自 Mob Control 类广告录屏（机制与手感参数见 `MobControl-Agent.md`），
不含原作素材/代码/商标。

**在线试玩：https://mob.cypggs.loc.cc**（备用 https://mob-surge.pages.dev）

## 玩法
- 👆 左右拖动（触摸/鼠标/方向键）移动底部炮台，炮台持续自动出兵
- 🔵 +1 门安全叠加 · 🟣 ×3/×4/×5 爆发翻倍 · 🟡 打爆 999 火焰桶打开 +99 通道 · 🟠 ×100 终局人潮决堤
- 🔴 红潮从顶部涌下与蓝潮对冲同归于尽；红兵淹到炮台扣耐久
- 💀 巨型 Boss 从红海深处逼近（骷髅王 / 黄色巨人），跳砸碾碎人潮，低血狂暴
- 胜：Boss 血归零；负：Boss 踩碎炮台或红潮淹没炮台。3 关 + 星级 + 本地进度

## 技术
- Three.js（vendored 本地副本，零 CDN 依赖，国内可直连）+ WebGL2
- 人潮：InstancedMesh 单 draw call/阵营（蓝/红各上限 2600）+ 空间哈希对冲 + 黄金角螺旋倍增生成
- Boss：程序化层级骨骼建模（骷髅肋骨笼+金核心 / 黄巨人），走路/挥臂/跳砸/怒吼/狂暴程序动画
- 粒子池（白烟/火花/爆炸/纸屑）、震屏、顿帧、裂地贴花、WebAudio 全合成音效与 BGM
- 移动端：Pointer Events 单指相对拖动、竖屏优先、安全区适配、自动降质（DPR/阴影）

## 本地运行
```bash
python3 -m http.server 8791   # 打开 http://127.0.0.1:8791
```
调试参数：`?auto=1&level=2&speed=3`（bot 自动试玩加速）、`window.__game.snapshot()`

## 自动化测试
```bash
PYTHONPATH=~/.local/lib/python3.12/site-packages python3 tests/playtest.py http://127.0.0.1:8791 2 3 70
```
Playwright 无头 Chromium（SwiftShader 软件渲染）截图 + bot 打完整局 + 状态断言，产物在 `artifacts/`。

## 部署
```bash
python3 deploy.py   # Cloudflare Pages Direct Upload + 自定义域名
```

## 目录
- `index.html` UI/HUD/菜单 · `src/main.js` 游戏模拟与主循环 · `src/world.js` 场景/角色/Boss 建模 · `src/audio.js` 合成音效
- `MobControl-Agent.md` 系统级执行规范与录屏分析 · `docs/` 多 Agent 设计文档 · `tests/` 自动化试玩
