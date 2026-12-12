# 每日热度

每天早上把昨日的 15 条要闻和四平台热榜，做成能直接发出去的一组图。

一套内容，四份规格：微信组图、小红书轮播、抖音图文、QQ 群卡片。每条新闻末尾带来源小字，全部条目上版，页数由画布容量算出来而不是拍脑袋定。

---

## 出图

同一批真实数据（2026-12-11 早报），四个平台的封面：

| 微信 3:4 | 小红书 3:4 | 抖音 9:16 | QQ 1:1 |
|---|---|---|---|
| ![](platform-demos/shots/wechat-cover.png) | ![](platform-demos/shots/xhs-cover.png) | ![](platform-demos/shots/douyin-cover.png) | ![](platform-demos/shots/qq-cover.png) |

内页与外页见 `platform-demos/shots/`，或打开 `index.html` 逐个平台浏览、点图看原尺寸。

---

## 四个平台不是一个尺寸四个副本

每个数字都对应平台本身的硬约束：

| 平台 | 画布 | 正文 | 安全区（上/下/左/右） | 页数 | 为什么这么定 |
|---|---|---|---|---|---|
| 微信 | 1080×1440 | 36px | 60 / 48 / 68 / 68 | 3 | 公众号内嵌与朋友圈点开都是 3:4，不会被裁 |
| 小红书 | 1080×1440 | 36px | 64 / 56 / 76 / 76 | 3 | 轮播强制 3:4；序号做成色块，轮播时能靠颜色定位 |
| 抖音 | 1080×1920 | 44px | 180 / **340** / 72 / **170** | 4 | 图文模式 9:16；底部约 340px 被文案与操作栏遮挡，右侧 170px 是点赞按钮列，都不能压字 |
| QQ | 1080×1080 | 42px | 64 / 56 / 72 / 72 | 5 | 群卡片缩略到 200px 宽，标题必须缩了还认得出；天气在这种尺寸下不可读，省掉 |

抖音没有「今日头条」大标题：9:16 上一个大标题会吃掉半屏，剩不下内容。它靠字号而不是标题撑视觉，一屏五条。

---

## 两个核心决策

### 1. 来源标注：只写能核实的

60s API 只给纯文本，没有媒体署名。所以来源用两条**可验证**的线索补，不猜：

- **原文前缀**：`中央气象台：…`、`发改委：…`、`中汽协：…` 这类，截取冒号前的主体，原文里真实存在。
- **热榜交叉命中**：和四个平台热榜标题做中文 2-gram 比对，只有共享片段足够多才标 `微博热搜 #3`。阈值刻意偏保守，宁可漏标也不张冠李戴 —— 否则「女子列车上霸座」会被错配到「女子雨夜驾车逆行」。
- **两者都没有**：标 `60s 早报`，这是真实数据链路，不是编造的媒体名。

实测这批数据里 6 条有主体署名，9 条回落到 `60s 早报`，热榜一条都没命中。原因在数据本身：早报是宏观硬新闻，热榜是社交话题，两个池子几乎不重叠（最高相似度只有 0.18）。这不是阈值问题，所以没有为了「好看」而放松阈值。

### 2. 分页：先量，再切

固定「每页 5 条」在文案长度变化时必然溢出或留大片空白。所以分两步：

1. `src/measure.mjs` 用真实浏览器把每一页的可用高度、每条新闻的**真实像素高度**量出来（不是按字数估算）。
2. `paginateByHeight()` 按实测高度切页，并把剩余条目均分到各页，避免末页只剩一条。

改字号、改画布、换数据，分页都会自动跟着变。`src/check.mjs` 能复检每页是否溢出（含越界元素与内容挤压）。

---

## 快速开始

```bash
npm install

# 改成你自己机器上的 Chrome / Edge 路径不用配，脚本会自动找
npm run daily          # 抓数据 + 生成四平台图 + 预览页
npm run serve          # 打开 http://localhost:4321 浏览
```

单独执行：

```bash
npm run fetch          # 只抓数据，写 data/digest.json
npm run cards          # 只出四平台图（会先实测再分页）
npm run check          # 检查所有页面是否溢出画布
npm run shots          # 连同三个设计方向稿一起出图
```

依赖很轻：`playwright-core` 直接驱动本机已装的 Chrome 或 Edge，不下载浏览器。

---

## 抓取层

主域名 `60s.viki.moe` 在部分地区不通，且频繁触发 Cloudflare 限流（1015/429），所以 `src/lib/http.mjs` 挂了六个公共实例按顺序回退，失败进冷却，全部失败时用本地缓存兜底。

每条数据带 TTL（早报 30 分钟、热榜 10 分钟、历史 6 小时），并在 `digest.json` 的 `meta.sources` 里记录每个源这一轮是 `network` / `fresh` / `stale` / `failed`，方便判断图上的数据新鲜度。

早报的日期会滞后一天（凌晨抓到的仍是前一天的早报），版面上照实显示它的日期，不伪造成「今天」。

---

## 目录

```
src/
  cli.mjs              抓取入口，输出 data/digest.json
  measure.mjs          实测各平台可用高度与每条真实高度
  check.mjs            溢出 / 挤压复检
  web.mjs              生成 index.html 预览页
  serve.mjs            本地静态预览服务
  shoot.mjs            HTML → PNG（本机 Chrome/Edge）
  lib/
    http.mjs           多实例回退 + 缓存 + 退避
    api.mjs            端点封装与数据归一
    enrich.mjs         来源提取 + 热榜交叉匹配
    platforms.mjs      四平台规格 + 按高度分页
  render/
    kit.mjs            共用零件（页壳/来源注/页码），字号从 --body 派生
    build.mjs          渲染编排
    templates/
      platform.mjs     四平台成品
      headline.mjs     方向一 · 纸面头版
      dashboard.mjs    方向二 · 数据仪表
      cards.mjs        方向三 · 卡册
data/
  digest.json          归一后的当日数据
  measure.json         实测高度缓存
platform-demos/        四平台 HTML 与 PNG
design-demos/          三个设计方向稿
index.html             预览页
```

---

## 数据与边界

- 数据来自 [60s 开放 API](https://github.com/vikiboss/60s)，请遵守其使用条款，不要高频轮询。
- 热榜的 `cover` 字段实测是新闻网页截图（微博表格、工信部网站首屏），不是可用配图，所以卡片不拿它做主视觉。
- 字体用系统自带（宋体 / 黑体 / Georgia / 楷体），没有引入 webfont，所以图上不会出现字体替换导致的字重跳变，但也就没有更精细的字重层级。
- 页数会随当天文案长度浮动，`check.mjs` 是发布前应该跑的一步。

---

## 致谢

- 数据：[vikiboss/60s](https://github.com/vikiboss/60s)
- 设计流程：[huashu-design](https://github.com/alchaincyf/huashu-design)（MIT）
- 版式审计：[unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky（CC BY 4.0）。本项目的间距、颜色、文案与页脚处理按它的九轮法过了一遍。

MIT License.
