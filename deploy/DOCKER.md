# 在 Ubuntu 上部署 MiniReel Web

适用于 Linux amd64 和 arm64、Docker Engine 和 Docker Compose v2。使用一个容器和一个命名卷。宿主机只开放回环地址 127.0.0.1:8787，Core 和更新服务都留在容器内。请在同机配置 HTTPS 反向代理。视频流经服务器，会占用出口带宽。

## 1. 下载与启动

从 GitHub Release 下载 `compose.yaml` 和 `env.example`，存放到同一个新目录。使用仓库有权访问的账号也可以执行以下命令。

~~~sh
mkdir -p ~/minireel-web && cd ~/minireel-web
gh release download --repo Minireel/minireel-web --pattern compose.yaml --pattern env.example
umask 077
cp env.example .env
openssl rand -hex 24
nano .env
~~~

把生成的密码保存到密码管理器并写入 `MINIREEL_ADMIN_PASSWORD`，首次启动至少需要 12 个字符。把 `MINIREEL_ORIGIN` 设为最终用户访问的 HTTPS 地址，包含非标准端口，不带路径或结尾斜杠。只在本机试用时可填 `http://127.0.0.1:8787`。端口冲突可调整 `MINIREEL_PORT` 和代理配置。

| 配置 | 用途 |
| --- | --- |
| MINIREEL_VERSION | Docker 镜像标签，保留 v 前缀。可固定在具体 Release |
| MINIREEL_GITHUB_TOKEN | 可选。仓库私有时，Web 在线检查与下载需要仅授权该仓库 Contents 只读的 fine-grained PAT。Core 使用公开上游，离线 ZIP 也不需要该值 |
| MINIREEL_TRUSTED_PROXY | 可选。只填容器实际看到的受信代理单个 IP。代理必须重写 X-Forwarded-For。未配置时限流会按连接来源合并计算 |

私有 GHCR 镜像需要有包读取权限的 GitHub 用户。用 `read:packages` 权限的 classic PAT 登录，提示输入密码时粘贴令牌。该令牌只供 Docker 使用。若镜像已经公开，可跳过登录。

~~~sh
docker login ghcr.io -u YOUR_GITHUB_USER
docker compose pull
docker compose up -d
docker compose ps
curl -fsS http://127.0.0.1:8787/admin -o /dev/null
~~~

等待 healthy。用浏览器访问站点的 `/admin` 登录，打开「关于」确认版本。创建邀请码后亲友可注册。首次成功登录后清空 .env 中的管理员用户名和密码两行的值，执行 `docker compose up -d`，已有账号保存在卷里。改变这两个值无法重设已有密码。请限制 .env 的读取权限。

如果没有 GHCR 权限，可以从已下载的完整源码目录执行 `docker build -t ghcr.io/minireel/minireel-web:v1.0.0 .`，使标签匹配 .env，然后执行 `docker compose up -d --pull never`。此方式需要能访问 npm、Debian 和 GitHub。

## 2. HTTPS 反向代理

把下列片段放入已有证书的 Nginx HTTPS server 块。若使用代理容器，需按该代理的网络环境修改连接地址。避免将数据库、Core RPC 和更新服务直接暴露给外网。

~~~nginx
location / {
    client_max_body_size 25m;
    proxy_pass http://127.0.0.1:8787;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header Range $http_range;
    proxy_read_timeout 120s;
    proxy_buffering off;
}
~~~

登录提示来源不匹配时，检查浏览器地址与 MINIREEL_ORIGIN 是否一致。上传出现 HTTP 413 时，检查代理上传上限。

## 3. 在管理后台升级

1. 先备份卷。在「关于」点击「检查更新」。Web 来自 Minireel/minireel-web 最新稳定 Release，Core 来自 Amor5207/lvguo-core 最新稳定 Release 的 lvguo-web Linux 包，包含配套动态库。Core 采用发行版本号，可能和 SDK 内核版本不同。
2. 点击对应组件的「在线更新」并确认。下载时重新检查版本和 GitHub SHA-256。Web 额外验证 Ed25519 签名。GitHub 返回 404 时请检查仓库权限与 Release，403 也可能是 API 限流。
3. 离线时从 MiniReel Web 发布页下载对应组件的签名 ZIP，选择「上传 ZIP」，确认版本后安装。Web 包为 `minireel-web-版本-linux.zip`，Core 包为 `lvguo-core-版本-linux-amd64.zip` 或 `lvguo-core-版本-linux-arm64.zip`。不要解压、重打包或上传 GitHub Source code。只接受高于当前版本的包，最大 24 MiB。
4. 安装期间目标进程会短暂重启，正在播放的视频可能断开。管理进程检测 Web 的 /admin 或 Core 的 /api/capabilities，启动失败会恢复上一版程序。检查完成后 Web 自动刷新。遇到断网请重新进入「关于」查看实际版本及上次结果。

程序版本、SQLite、Core 配置都保存在 /data。已安装的较新版本在容器重建后继续使用。镜像自带版本更高时优先使用镜像版本。站内更新不改动基础系统、Node 或管理进程。升级这些依赖时，请更新 .env 内镜像标签，再执行 `docker compose pull && docker compose up -d`。请保持单实例，不要挂载 docker.sock。

## 4. 备份与恢复

在 compose.yaml 所在目录执行。服务暂停时复制完整数据，包括 SQLite WAL。保管好备份和对应镜像标签，另行保管 .env。不要运行 `docker compose down -v`。

~~~sh
umask 077
mkdir -p backups
docker compose stop
docker compose cp minireel-web:/data/. - | gzip > "backups/data-$(date +%Y%m%d-%H%M%S).tar.gz"
docker compose start
gzip -t "$(ls -t backups/data-*.tar.gz | head -1)"
~~~

恢复时先在单独的空目录放入原 compose.yaml 和 .env，使用不同项目名和可用端口，确保原卷仍然保留。使用与备份匹配的镜像版本，避免启动时自动选用更高版本。以下命令只用于全新的恢复卷。

~~~sh
docker compose -p recovered create
gzip -dc /path/to/data.tar.gz | docker compose -p recovered run --rm -T --no-deps --entrypoint tar minireel-web -xf - -C /data
docker compose -p recovered up -d
docker compose -p recovered ps
~~~

若容器反复重启，执行 `docker compose logs --tail 60`。应用启动检查不能撤销数据库格式迁移，数据问题应使用完整备份恢复。

## 5. 发布维护

main 推送执行测试和 Linux 镜像冒烟验证。发布时同步 package.json 和 env.example 的版本，先推送 main，再推送相同版本的附注标签（例如 v1.0.0）。工作流使用 MINIREEL_RELEASE_KEY 仓库 Secret 签名，镜像只含公钥。更新内置 Core 时同步修改 deploy/packages.py 中的版本、两种架构的官方 SHA-256 和发布说明。请保护签名密钥，轮换公钥需要先升级镜像。
