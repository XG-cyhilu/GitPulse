# GitPulse

每天自动抓取 GitHub 仓库的 Star、Fork、Issue 和作者的贡献热力图，做成可视化面板。

## 启动

```powershell
cd D:\XGstudio\GitPulse
npm start
```

Electron 45.5.0 已复用 WebHub 的依赖，不用重装。

## 用法

1. 「仓库」页输入 `作者/仓库`，前缀自动补 `https://github.com/`，粘完整链接也行，会自动截成 owner/repo
2. 「概览」看 Star 总量走势、今日新增、7 天新增、仓库排行
3. 「贡献」填一个**个人** GitHub 用户名，抓过去一年的贡献热力图
4. 「设置」配 Token、代理、镜像地址、抓取间隔

## 数据怎么存

- 位置：`%APPDATA%\gitpulse\gitpulse-store.json`
- 结构：`repos` 仓库列表、`snapshots` 每仓库按日期存的 `{stars, forks, issues}`、`metas` 最近一次仓库信息、`contributions` 贡献日历缓存、`settings`
- 每次抓取会往当天写一条快照，同一日期重复抓取只更新不重复追加，所以历史是逐日累积起来的

## 网络

直连 GitHub 大概率不通，有三种走法：

1. **代理**：设置里填 `http://127.0.0.1:7890` 这类地址，主进程会 `session.setProxy`
2. **跟随系统**：代理留空，走系统代理（FastGitHub 把系统代理设好后留空即可）
3. **镜像地址**：把 API 地址和网页地址换成镜像域名

数据请求全部走 `net.fetch`（Chromium 网络栈），会用到系统代理与 PAC；Node 自带的 `fetch` 不吃系统代理，这也是为什么一开始会报 `fetch failed`。

## Token

- 不填：每小时 60 次请求，够几个仓库每天抓一次
- 填了：5000 次/小时，可读私有仓库，还能用 stargazers 的 `starred_at` 回填历史 Star 曲线

## 目录

```
src/main/main.js              窗口、IPC、代理
src/main/preload.js           contextBridge 白名单
src/main/services/storeService.js      本地存储
src/main/services/githubService.js     REST + 贡献页解析
src/main/services/collectorService.js  单仓库采集与批量刷新
src/main/services/scheduleService.js   定时检查（到点才跑）
src/frontend/index.html       四视图骨架
src/frontend/styles/*.css     Fluent 2 token 与各视图样式
src/frontend/logic/*.js       原生 JS：路由、图表、各视图
tools/*.js                    抓数据探测、播种、离屏截图
```

## 已知限制

- 组织账号（如 microsoft）没有贡献日历，只有个人账号有，页面会提示
- 无 Token 时无法回填历史 Star，曲线从添加当天开始累积；第一次只有一个点，画成虚线
- Star 走势依赖每日快照，抓取间隔设成 24 小时就是一天一个点

## 许可

Apache License 2.0，全文见 [LICENSE](LICENSE)。
