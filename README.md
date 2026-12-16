# MiniReel Web

独立的 React + TypeScript + Vite 前端，以及用于亲友自托管的 Node.js 24 / SQLite 服务。保留「柔光浅色 / 静谧暗色」，推荐与各页跳转共用同一个播放器。

## 亲友自部署

Linux Docker 安装、备份、升级和 HTTPS 反向代理示例见 [Linux Docker 部署指南](deploy/DOCKER.md)。

需要 Node.js 24 和 pnpm。没有内置管理密码、开放注册或游客播放。浏览器先登录，再请求服务端片库；邀请码只能核销一次。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
```

在自己的终端/服务配置中设好下列环境变量（不要把管理员密码或带签名的 URL 放进 Git、前端环境变量或聊天）：

| 变量 | 用途 |
| --- | --- |
| `MINIREEL_ORIGIN` | 网站 HTTPS origin，例如 `https://cinema.example.test`；仅本机可用 HTTP |
| `MINIREEL_ADMIN_USER` / `MINIREEL_ADMIN_PASSWORD` | 首次启动创建管理员，密码至少 12 字符；已创建后去掉 |
| `MINIREEL_DB` | 放在服务持久卷里的 SQLite 路径 |
| `MINIREEL_CORE_URL` | Core HTTP 地址，目录、播放和弹幕共用，例如 `http://127.0.0.1:8780` |
| `MINIREEL_COVER_ORIGINS` | 可选，允许浏览器直连加载封面的 HTTPS origins，逗号分隔。Core 模式默认仅允许 https://p3-novel.byteimg.com，显式配置会覆盖默认值 |

```sh
pnpm start
```

打开 `/admin`，由管理员生成邀请码；朋友到根页面使用邀请码注册。反向代理需保留 Range 请求头和 206 响应。生产构建不包含预览样片；私有 Sites 预览只展示样片和后台界面，不接收真实账号或密码。详见 [自部署说明](server/SELF-HOST.md)。

## 片库和播放

- `GET /api/catalog` 只返回已登录用户可浏览的元数据。章节地址不出现在目录里。
- 播放时通过 Core 的 detail 匹配集号。浏览器经登录保护的同源 `/api/catalog/stream` 读取 Core MP4。视频流量经过 Web 服务器。请将 Core 端口留在内网。
- 弹幕通过 `/api/catalog/danmaku` 只读加载，按上游时间轴显示。D 键开关弹幕，控制栏可设置密度、区域、不透明度、速度、字号和去重。
- 弹幕渲染器和表情资源改编自 [lvguo-core 3.3.5](https://github.com/Amor5207/lvguo-core) 的 web-ui/shared，保留 [GPL-3.0 许可](src/vendor/lvguo/LICENSE)。

### 本机 Core 试播

构建后先停止旧的 8787 服务，再执行 `pnpm start:core`。脚本优先复用 127.0.0.1:8780 的 Core。若未运行，Windows 下会使用本机已构建的 %LOCALAPPDATA%/MiniReelWeb/lvguo-core/target/debug/lvguo-web.exe 和已安装的 LvguoPC DLL，数据独立放在 %LOCALAPPDATA%/MiniReelWeb/core-data。访问 http://127.0.0.1:8787 ，沿用原 MiniReel 账号。

## 本地验收

安装依赖后，先构建生产前端，再跑单测及生产入口测试。请勿启用 `VITE_MINIREEL_DEMO`。

```sh
pnpm build
pnpm test
node --test scripts/test-production.mjs
```

- `pnpm test` 含独立管理员流程。生产入口测试需先有 `dist/index.html`。
- `scripts/test-production.mjs` 运行真实的 `server/start.mjs`，使用临时 SQLite、回环模拟 Core 和本地字节样本，不下载媒体。它覆盖匿名访问限制、邀请码、分类/榜单选集、搜索收藏、观看进度、旧留言接口关闭、清空历史、取消收藏、注销及重新登录。仅在一次性测试子进程中模拟 24 小时后复访：复用原会话，验证《星河夜航》第 12 集 37.5% 的记录，并写入 82% 的新进度。这里验证的是取址和进度接口，不代表 12 集视频实际解码或线上 Core 已验收。
- 详情和播放器展示上游整剧剧评及回复，仅供阅读。本站不再提供留言接口，不发送剧评、点赞或删除请求。现有 SQLite 留言数据保留。榜单与分类使用 Core 返回的类型、榜单与筛选项。播放次数来自 plays，本站统计独立计算。

## LD
本项目同时在[LINXUDO](https://linux.do/)社区讨论