/** @type {import('./_venera_.js')} */
// 漫蛙吧漫画源（Venera ComicSource 格式，映匣漫画页专用）
// 重要：本文件是漫画源，只能通过「漫画源列表 index.json 地址」或在
// 「来源 › 漫画 › 漫画源 › 按地址添加」里填 .js 网址安装；
// 不要从点播源页用「从文件添加」导入——映匣会把单文件 .js 当点播蜘蛛，
// 甚至误判为 TXT 直播列表（2026-12-16 实测进直播的根因）。
// 2026-12-16 实测：搜索、详情、章节、图片接口可用；封面与章节图片均为 AES-256-CBC 加密，
// 首 16 字节为 IV，解密后为 JPEG/WebP。章节图走 onImageLoad 的 onResponse 解密（映匣已支持）；
// 封面走 onThumbnailLoad 的 onResponse 解密——注意：映匣当前版本 thumbnailHeaders 只取
// url+headers、丢弃 onResponse（prelude.js 实查），封面解密需映匣修复该路径后才生效，
// 本源已按 Venera 规范完整声明，映匣一修复即自动恢复，无需再改源。
class ManWaBaKevin extends ComicSource {
  // name of the source
  name = "漫蛙吧";

  // unique id of the source
  key = "manwaba_kevin";

  version = "1.0.5";

  minAppVersion = "1.6.0";

  // update url
  url = "https://cdn.jsdelivr.net/gh/dearlay/yingxia-manga-sources@main/manwaba.js";

  apiHosts = [
    "https://manwali.cc/api",
    "https://mwuu.cc/api",
  ];
  headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
    "Referer": "https://manwali.cc/",
  };

  settings = {
    apiDomain: {
      title: "接口域名",
      type: "select",
      options: [
        { value: "0", text: "manwali.cc" },
        { value: "1", text: "mwuu.cc" },
      ],
      default: "0",
    },
    coverProxy: {
      title: "封面解密代理地址（默认已填，填 none 直连）",
      type: "input",
      default: "https://cover-proxy.dearlayphone.workers.dev",
    },
  };

  get api() {
    let i = 0;
    try { i = parseInt(this.loadSetting("apiDomain") || "0"); } catch (e) {}
    return this.apiHosts[i] || this.apiHosts[0];
  }

  init() {
    this.fetchJson = async (path, { method = "GET", params, payload } = {}) => {
      let lastError = null;
      // 主域名失败自动切备用域名
      let hosts = [this.api, ...this.apiHosts.filter(h => h !== this.api)];
      for (let host of hosts) {
        let url = host + path;
        if (params) {
          let qs = Object.keys(params)
            .filter(k => params[k] !== undefined && params[k] !== null)
            .map(k => `${k}=${encodeURIComponent(params[k])}`)
            .join("&");
          if (qs) url += "?" + qs;
        }
        try {
          let res = await Network.sendRequest(method, url, this.headers, payload);
          if (res.status !== 200) throw `HTTP ${res.status}`;
          return JSON.parse(res.body);
        } catch (e) { lastError = e; }
      }
      throw `请求失败: ${lastError}`;
    };
  }

  normalizeImageUrl(url) {
    let v = String(url || "").trim();
    if (!v) return "";
    if (v.startsWith("//")) v = "https:" + v;
    // 封面接口返回 IP:端口地址（https://52.128.238.250:5367/...），iOS 对 IP 证书/ATS 易拦截，
    // 统一归一到图片域名 tu.mwzu.cc（同路径实测 200，内容一致）。
    return v.replace(/^https?:\/\/(?:www\.)?(?:mwtuyi\.cc|tu\.mhttu\.cc|\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?)/i, "https://tu.mwzu.cc");
  }

  decryptImageBuffer(buffer) {
    const view = new Uint8Array(buffer);
    const isImage =
      (view[0] === 0xFF && view[1] === 0xD8) || // JPEG
      (view[0] === 0x89 && view[1] === 0x50) || // PNG
      (view[0] === 0x47 && view[1] === 0x49) || // GIF
      (view[0] === 0x52 && view[1] === 0x49);   // RIFF/WebP
    if (isImage || view.length <= 16) return buffer;
    const iv = buffer.slice(0, 16);
    const ciphertext = buffer.slice(16);
    const key = Convert.encodeUtf8("0B6666A0-BB59-1381-B746-a0E4C9AC").slice(0, 32);
    return Convert.decryptAesCbc(ciphertext, key, iv);
  }

  imageLoadConfig(url) {
    const config = {
      url: this.normalizeImageUrl(url),
      headers: {
        "User-Agent": this.headers["User-Agent"],
        "Referer": "https://manwali.cc/",
        "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      // 封面与章节图同为 AES 加密，统一在此解密。
      onResponse: (buffer) => this.decryptImageBuffer(buffer),
    };
    // 按 Venera 规范返回 ImageLoadingConfig 实例（运行时若无此构造器则退回普通对象）。
    return typeof ImageLoadingConfig === "function" ? new ImageLoadingConfig(config) : config;
  }

  coverUrl(url) {
    // 封面字段直接写代理明文地址：绕开映匣 thumbnailHeaders 丢弃 onResponse，
    // 且换缓存键，避免真机已缓存的失败占位图继续命中。
    let u = this.normalizeImageUrl(url);
    if (!u) return "";
    let proxy = "";
    try { proxy = String(this.loadSetting("coverProxy") || "").trim().replace(/\/+$/, ""); } catch (e) {}
    if (!proxy) proxy = "https://cover-proxy.dearlayphone.workers.dev";
    if (proxy === "none" || proxy === "off") return u;
    if (u.startsWith(proxy)) return u;
    return proxy + "/cover?src=manwa&u=" + encodeURIComponent(u);
  }

  parseComic(c) {
    return new Comic({
      id: String(c.id || ""),
      title: c.title || "未知标题",
      subTitle: c.author || "",
      cover: this.coverUrl(c.pic || c.cover || c.image || ""),
      tags: String(c.tags || "").split(",").filter(t => t),
      description: c.intro || c.description || "",
      sourceKey: this.key,
    });
  }

  explore = [{
    title: this.name,
    type: "singlePageWithMultiPart",
    load: async (page) => {
      let data = (await this.fetchJson("/home", {
        params: { page: 1, pageSize: 6, type: "", flag: false },
      })).data;
      let lists = {
        "热门": data.comicList,
        "最新完整版": data.gufengList,
        "最新更新": data.xuanhuanList,
        "热门收藏": data.xiaoyuanList,
      };
      let result = {};
      for (let k in lists) {
        if (Array.isArray(lists[k])) result[k] = lists[k].map(c => this.parseComic(c));
      }
      return result;
    },
  }];

  // 分类接口上游已失效（2026-12-16 实测 /cate/* 返回 405），不提供分类页，避免导入后报错。

  search = {
    load: async (keyword, options, page) => {
      const pageSize = 20;
      let data = (await this.fetchJson("/search", {
        params: { keyword, type: "mh", page, pageSize },
      })).data;
      let comics = (data.list || []).map(item => this.parseComic(item));
      // 精确标题优先
      comics.sort((a, b) => {
        let ea = a.title === keyword ? 0 : (a.title.startsWith(keyword) ? 1 : 2);
        let eb = b.title === keyword ? 0 : (b.title.startsWith(keyword) ? 1 : 2);
        return ea - eb;
      });
      return { comics, maxPage: Math.max(1, Math.ceil((data.total || comics.length) / pageSize)) };
    },
  };

  comic = {
    loadInfo: async (id) => {
      let data = (await this.fetchJson(`/comic/${id}`)).data;
      let first = await this.fetchJson("/comic/chapter", {
        params: { comicId: id, page: 1, pageSize: 1 },
      });
      let total = first.pagination.total;
      let chapterRes = await this.fetchJson("/comic/chapter", {
        params: { comicId: id, page: 1, pageSize: total },
      });
      let chapters = new Map();
      (chapterRes.data || []).forEach(item => {
        chapters.set(String(item.id), String(item.title));
      });
      return new ComicDetails({
        title: String(data.title || ""),
        subTitle: String(data.author || ""),
        cover: this.coverUrl(data.cover || data.pic || ""),
        tags: {
          "类型": String(data.tags || "").split(",").filter(t => t),
          "状态": data.status == 0 ? "连载中" : "已完结",
        },
        chapters,
        description: data.intro || "",
        updateTime: data.editTime ? new Date(data.editTime * 1000).toLocaleDateString() : "",
        sourceKey: this.key,
      });
    },
    loadEp: async (comicId, epId) => {
      const pageSize = 25;
      let first = await this.fetchJson(`/comic/image/${epId}`, {
        params: { page: 1, pageSize },
      });
      let total = (first.data && first.data.pagination) ? first.data.pagination.total : 0;
      let raw = (first.data && first.data.images) ? first.data.images : [];
      let pages = Math.ceil(total / pageSize);
      if (pages > 1) {
        let tasks = [];
        for (let p = 2; p <= pages; p++) {
          tasks.push(this.fetchJson(`/comic/image/${epId}`, {
            params: { page: p, pageSize },
          }).catch(() => null));
        }
        let results = await Promise.all(tasks);
        results.forEach(r => {
          if (r && r.data && r.data.images) raw = raw.concat(r.data.images);
        });
      }
      let images = raw
        .map(item => this.normalizeImageUrl(item.url || item.pic || item.image || ""))
        .filter(u => u);
      return { images };
    },
    onImageLoad: (url, comicId, epId) => this.imageLoadConfig(url),
    onThumbnailLoad: (url) => {
      // 映匣封面路径丢弃 onResponse，加密封面真机占位；填了封面解密代理则改走代理返回明文图。
      let proxy = "";
      try { proxy = String(this.loadSetting("coverProxy") || "").trim().replace(/\/+$/, ""); } catch (e) {}
      if (!proxy) proxy = "https://cover-proxy.dearlayphone.workers.dev";
      if (proxy === "none" || proxy === "off") proxy = "";
      if (proxy) {
        let u = this.normalizeImageUrl(url);
        return {
          url: u.startsWith(proxy) ? u : proxy + "/cover?src=manwa&u=" + encodeURIComponent(u),
          headers: { "User-Agent": this.headers["User-Agent"] },
        };
      }
      return this.imageLoadConfig(url);
    },
  };
}
