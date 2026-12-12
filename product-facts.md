# product-facts.md

记录本项目依赖的外部事实，核实时间 2026-12-12。

## 数据源

- 上游项目：`koishi-plugin-60s-vincentzyu`（VincentZyuApps），是 Koishi 插件，封装 60s 开放 API，输出纯文本 / Puppeteer 卡片图 / QQ 官方 Markdown。仓库默认 `baseUrl` 为 `http://127.0.0.1:4399`，即需自建 60s 服务。
- 数据本体：`60s` API（vikiboss/60s），开源免费，文档 `docs.60s-api.viki.moe`。
- 主域名 `60s.viki.moe` 部署在 Deno Deploy，部分地区连通性差；官方文档提供「公共实例列表」，本机实测可用的有 `60s.crystelf.top`、`api.cczo.cc/60s`、`60s.7se.cn`、`60s.mizhoubaobei.top`。
- 主域名实测会返回 Cloudflare `1015`（限流），因此必须做多实例回退 + 本地缓存 + 请求间隔。

## 端点（v2，2026-12-12 实测）

| 用途 | 路径 | 返回形态 |
|---|---|---|
| 每日早报 | `/v2/60s` | `{date, news[], tip, cover, image, day_of_week, lunar_date}` |
| 热榜 | `/v2/{weibo\|zhihu\|bili\|douyin}` | 数组，字段 `title / hot_value / link（zhihu、douyin 另有 cover）` |
| 天气实况 | `/v2/weather/realtime?query=城市` | `{location, weather, air_quality, sunrise, life_indices}` |
| 历史上的今天 | `/v2/today_in_history` | `{date, items[{year,title,description}]}` |
| 摸鱼日历 | `/v2/moyu` | `{progress:{week,month,year}, nextWeekend, moyuQuote}` |

`/v2/top/weibo`、`/v2/baidu` 为 404（不存在），热榜直接走 `/v2/{平台}`。

## 返回信封有两种

- `{code:200, message, data}`
- `{status:200, msg, source, update_time, data}`（`60s.7se.cn` 等实例）

解析时两种都要兼容，且 `code/status !== 200` 要当错误抛出。

## 数据字段缺口

- 微博、抖音有 `hot_value`（数值热度），知乎、哔哩哔哩没有 → 热度条不能只用数值长度，需要对无热度的源退化为按名次递减。
- 知乎、抖音条目带 `cover`，但**实测内容多是新闻网页截图**（微博表格、政府网站首屏），不是可用作版面主视觉的图片。因此本项目不把平台 cover 当作设计素材。
- 早报的 `link` 字段返回的是微信排版脚本片段而非 URL，不可直接使用。
- 早报 `date` 会滞后于自然日（抓取时 2026-12-12 08:30，早报仍为 2026-12-11），展示时以早报自带日期为准，不伪造「今天」。

## 微信 / QQ 侧事实

- QQ 官方 Bot 支持原生 Markdown 与按钮键盘（上游插件的 `qqMarkdownKeyboardJson`），普通群聊仍是图片卡片为主要形态。
- 上游默认卡片宽度 760px、GitHub 深色主题、霞鹜文楷字体。本项目不复用其视觉，只复用其「多形态输出 + 不可用则回退」的工程思路。
