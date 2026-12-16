# yingxia-manga-sources

映匣（Yingxia）/ Venera 漫画源。

## 漫蛙吧 manwaba.js（1.0.3）/ SM涩漫 sm.js（1.0.1）

- 漫蛙：图片 AES-256-CBC 解密、双域名自动切换，免登录。
- SM涩漫：由 SM.py 转换，游客自动 token，图片 XOR 解密，23 分类。
- 2026-12-16 实测 6 本书两源均可搜、可开章节、图片可读。

## 封面不显示？部署封面解密代理

映匣封面路径丢弃 onResponse，加密封面在真机占位（章节图正常）。
解决：把 `cover-proxy-worker.js` 部署为 Cloudflare Worker（免费额度足够），
然后在两个源的设置里把「封面解密代理地址」填为 Worker 地址
（如 `https://yingxia-cover.xxx.workers.dev`），封面即走代理解密显示。
映匣修复封面解密后可清空该设置直连。

Worker 部署：Cloudflare 控制台 → Workers → 创建 → 粘贴 cover-proxy-worker.js 全部内容 → 部署。
代理只做白名单域名图片解密转发，不记录用户数据。

## 导入（映匣 Pro）

添加源列表 index.json 地址后从列表安装两个源；
或来源 › 漫画 › 漫画源 › 按地址添加，粘贴单源 .js 地址安装。

注意：不要从点播源页用「从文件添加」导入漫画源，会被误判为直播列表。
官方源列表里的漫蛙吧缺图片解密看不了，建议先删/停用官方坏源避免混淆。
