# 碎 / SHATTER — Phase 5–7 Storyboard Build

当前版本在稳定 Phase 1–4 的基础上，按照用户提供的 Phase 5–7 分镜实现青花离瓷、入境与万物归瓷。

每只已完成器物包含六个独立 PatternLayer。第四只新增黑釉荷花长颈瓶，并使用花、叶、茎的分层展开进入荷境。

黑釉荷花瓶使用 11 张独立分镜素材：3 张碎裂/离瓷、3 张平面展开/空间化、5 张归平/回瓶；相邻帧不复用同一图片。

每个图层都执行：瓶身纹样 → 碎片纹样 → 离瓷 → 2.5D 山水空间 → 压回原纹样位置。

实现使用 Three.js + GSAP。Three.js、GSAP 会构建进本地 `bundle.js`，所以构建后仍可直接双击打开。

## 运行
直接打开 `index.html`。

修改源码后重新构建：

```bash
npm install
npm run extract:pine
npm run check
```

`extract:patterns` 只从当前 `meiping.png` 及其人工裁片做确定性的透明度分离，不生成、补绘或引入新山水内容。

## 当前交互
1. 左右拖动 / 横向 Trackpad：切换器型（前四只已有独立视觉与动效）
2. 点击中央梅瓶：裂纹出现
3. 自动进入完整碎裂
4. 碎裂完成后：**纵向滚轮 / Trackpad 上下滑动，穿过碎片的 2.5D 深度空间**
5. 鼠标移动：碎片产生轻微视差
6. ↑ / ↓、PageUp / PageDown：键盘穿越
7. Esc：回到 Collection
8. 松树成为环境前景后继续向下：松树压回瓷面并返回 Collection

## Phase 4 新增
- 深度 Journey 状态
- 滚轮惯性和平滑 camera-like progress
- 前景碎片放大、掠过、失焦
- 中景保持清晰
- 远景轻雾化
- pointer parallax
- scroll velocity 驱动轻微 drift / tilt / breath
- 背景 atmosphere 与同一个 depth progress 同步变化

## QA 快捷方式
如果通过本地 HTTP server 运行，可使用：
- `?debug=crack`
- `?debug=shatter`
- `?debug=journey`
- `?debug=pine-release`
- `?debug=pine-world`
- `?debug=pine-return`

十五个分镜验收入口：

```text
?frame=5-1 … ?frame=5-5
?frame=6-1 … ?frame=6-5
?frame=7-1 … ?frame=7-5
```

## 尚未实现
- 第五只瓶的最终视觉资产及 PatternLayer
- 更高分辨率的专业手工蒙版

分镜图中出现但原瓶没有的鸟、桥、额外亭子没有实现，以遵守“不新增视觉元素”的约束。
