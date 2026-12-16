Linux Docker 支持 amd64 与 arm64。镜像内置 Web、lvguo-core 和更新管理服务。

- 首次部署请下载 `compose.yaml`、`env.example`，按照附件 `DOCKER.md` 配置。
- 管理员进入「关于」即可检查和安装 Web 与 Core 更新。也可以上传本页签名 ZIP，Core 请选择对应架构。
- 安装会短暂中断服务，请先备份数据。Web 与 Core 均会在启动检查通过后才启用新版本。
- 离线更新请勿选择 GitHub 自动生成的 Source code 源码包。

Core 上游项目和对应源码见 https://github.com/Amor5207/lvguo-core/tree/v3.3.5 。
