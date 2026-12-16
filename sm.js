/** @type {import('./_venera_.js')} */
// SM涩漫漫画源（Venera ComicSource 格式，映匣漫画页专用）
// 由 Kevin 提供的 SM.py（SM涩漫 FongMi 爬虫 v1.0.0）转换，2026-12-16 实测接口可用。
// 只能通过源列表 index.json 或「来源 › 漫画 › 漫画源 › 按地址添加」填 .js 网址安装，
// 不要从点播源页文件导入（会被误判直播）。
// token：游客自动获取（/user/autoUser），无需登录；设置里可填自备 token 覆盖。
// 图片：前 100 字节 XOR 加密，onImageLoad/onThumbnailLoad 的 onResponse 解密
//（映匣封面路径丢弃 onResponse 的已知 bug 修复前，封面可能占位，章节图正常）。
class SMSemanKevin extends ComicSource {
  name = "SM涩漫";
  key = "sm_seman_kevin";
  version = "1.0.3";
  minAppVersion = "1.6.0";
  url = "https://cdn.jsdelivr.net/gh/dearlay/yingxia-manga-sources@main/sm.js";

  defaultHost = "https://smmm.bahfn.cn/jbapi";
  ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
  imgKey = "2019ysapp7527";
  categories = [
    ["58", "推荐"], ["59", "最新"], ["60", "同人"], ["61", "AI"],
    ["62", "韩漫"], ["63", "主题"], ["64", "国漫"], ["65", "本子"],
    ["66", "全彩"], ["67", "中文"], ["68", "C107"], ["69", "CM"],
    ["70", "3D"], ["71", "CG"], ["72", "PIXIV"], ["73", "COS"],
    ["74", "无修正"], ["75", "连载中"], ["76", "非H"], ["77", "女性向"],
    ["78", "單本"], ["79", "短篇"], ["80", "yoai"],
  ];
  onetabIds = ["58", "63", "65", "69"];
  blockWords = ["未成年", "幼女", "萝莉", "蘿莉", "loli", "正太", "小学生", "小學生", "初中生", "儿童", "兒童", "child", "幼齿", "幼齒", "shota", "lolicon"];
  token = "";

  settings = {
    host: {
      title: "接口地址（留空用默认）",
      type: "input",
      default: "",
    },
    token: {
      title: "自备 token（留空自动游客获取）",
      type: "input",
      default: "",
    },
    coverProxy: {
      title: "封面解密代理地址（默认已填，填 none 直连）",
      type: "input",
      default: "https://cover-proxy.dearlayphone.workers.dev",
    },
  };

  get host() {
    let h = "";
    try { h = String(this.loadSetting("host") || "").trim().replace(/\/+$/, ""); } catch (e) {}
    return h || this.defaultHost;
  }

  // ---- base64 / utf8 工具（QuickJS 无 atob/btoa 保证，自带实现）----
  b64Chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  b64DecodeToBytes(s) {
    s = String(s).replace(/[^A-Za-z0-9+/=]/g, "");
    let out = [];
    for (let i = 0; i < s.length; i += 4) {
      let a = this.b64Chars.indexOf(s[i]);
      let b = this.b64Chars.indexOf(s[i + 1]);
      let c = s[i + 2] === "=" ? -1 : this.b64Chars.indexOf(s[i + 2]);
      let d = s[i + 3] === "=" ? -1 : this.b64Chars.indexOf(s[i + 3]);
      out.push((a << 2) | (b >> 4));
      if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
      if (d >= 0) out.push(((c & 3) << 6) | d);
    }
    return out;
  }
  utf8Decode(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length;) {
      let c = bytes[i];
      if (c < 0x80) { s += String.fromCharCode(c); i++; }
      else if (c < 0xE0) { s += String.fromCharCode(((c & 0x1F) << 6) | (bytes[i + 1] & 0x3F)); i += 2; }
      else if (c < 0xF0) { s += String.fromCharCode(((c & 0x0F) << 12) | ((bytes[i + 1] & 0x3F) << 6) | (bytes[i + 2] & 0x3F)); i += 3; }
      else {
        let cp = ((c & 0x07) << 18) | ((bytes[i + 1] & 0x3F) << 12) | ((bytes[i + 2] & 0x3F) << 6) | (bytes[i + 3] & 0x3F);
        cp -= 0x10000;
        s += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF));
        i += 4;
      }
    }
    return s;
  }
  utf8Encode(str) {
    let bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
        let c2 = str.charCodeAt(i + 1);
        if (c2 >= 0xDC00 && c2 <= 0xDFFF) { c = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00); i++; }
      }
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      else if (c < 0x10000) bytes.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
      else bytes.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 0x3F), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
    }
    return bytes;
  }
  b64Encode(str) {
    let bytes = this.utf8Encode(str);
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      let a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
      out += this.b64Chars[a >> 2];
      out += this.b64Chars[((a & 3) << 4) | ((b || 0) >> 4)];
      out += b === undefined ? "=" : this.b64Chars[((b & 15) << 2) | ((c || 0) >> 6)];
      out += c === undefined ? "=" : this.b64Chars[c & 63];
    }
    return out;
  }

  decodeData(payload) {
    let data = payload.data;
    if (payload.enc && typeof data === "string" && data) {
      let step = this.utf8Decode(this.b64DecodeToBytes(data));
      let reversed = step.split("").reverse().join("");
      return JSON.parse(this.utf8Decode(this.b64DecodeToBytes(reversed)));
    }
    return data;
  }

  async requestJson(path, { withToken = true, body = null } = {}) {
    let headers = {
      "User-Agent": this.ua,
      "Accept": "application/json, text/plain, */*",
      "Accept-Language": "zh-CN,zh;q=0.9",
    };
    if (withToken && this.token) headers["token"] = this.token;
    let method = "GET", payload = null;
    if (body !== null) {
      method = "POST";
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    let res = await Network.sendRequest(method, this.host + path, headers, payload);
    if (res.status === 400) throw "没有该漫画数据~";
    if (res.status < 200 || res.status >= 300) throw `HTTP ${res.status}`;
    return JSON.parse(res.body);
  }

  async ensureToken() {
    if (this.token) return;
    let custom = "";
    try { custom = String(this.loadSetting("token") || "").trim(); } catch (e) {}
    if (custom) { this.token = custom; return; }
    try {
      let cached = this.loadData("smseman_token");
      if (cached) { this.token = String(cached); return; }
    } catch (e) {}
    let payload = await this.requestJson("/user/autoUser/null/null/null", { withToken: false });
    if (payload.code !== 200) throw `auth failed: ${payload.msg || payload.code}`;
    let data = this.decodeData(payload);
    let token = data && data.token ? String(data.token) : "";
    if (!token) throw "auth token missing";
    this.token = token;
    try { this.saveData("smseman_token", token); } catch (e) {}
  }

  async api(path, body = null, retried = false) {
    await this.ensureToken();
    let payload = await this.requestJson(path, { body });
    if (payload.code !== 200) {
      let msg = String(payload.msg || "api failed");
      let tokenDead = msg.includes("token") || msg.includes("Token") || msg.includes("登录") || msg.includes("登陆");
      let custom = "";
      try { custom = String(this.loadSetting("token") || "").trim(); } catch (e) {}
      if (!retried && !custom && payload.code !== 201 && tokenDead) {
        this.token = "";
        try { this.deleteData("smseman_token"); } catch (e) {}
        return this.api(path, body, true);
      }
      let err = new Error(msg);
      err.code = payload.code;
      throw err;
    }
    return this.decodeData(payload);
  }

  marks(item) {
    let raw = item.marks || "";
    let list = [];
    if (Array.isArray(raw)) list = raw.map(String);
    else if (typeof raw === "string" && raw.trim()) {
      try {
        let parsed = JSON.parse(raw);
        list = Array.isArray(parsed) ? parsed.map(String) : [raw];
      } catch (e) { list = [raw]; }
    }
    return list.map(m => m.trim()).filter(m => m);
  }
  blocked(item) {
    let title = String(item.title || "").toLowerCase();
    let marks = this.marks(item).map(m => m.toLowerCase());
    return this.blockWords.some(w => title.includes(w) || marks.some(m => m.includes(w)));
  }
  cleanMarks(item) {
    return this.marks(item).filter(m => !this.blockWords.some(w => m.toLowerCase().includes(w)));
  }

  coverUrl(url) {
    let u = String(url || "").trim();
    if (!u) return "";
    if (u.startsWith("//")) u = "https:" + u;
    let proxy = "";
    try { proxy = String(this.loadSetting("coverProxy") || "").trim().replace(/\/+$/, ""); } catch (e) {}
    if (!proxy) proxy = "https://cover-proxy.dearlayphone.workers.dev";
    if (proxy === "none" || proxy === "off") return u;
    if (u.startsWith(proxy)) return u;
    return proxy + "/cover?src=sm&u=" + encodeURIComponent(u);
  }

  parseComic(item) {
    let count = parseInt(item.zhangjieNum) || 0;
    return new Comic({
      id: String(item.id || ""),
      title: String(item.title || "未知标题"),
      subTitle: count > 0 ? `${count}话` : "",
      cover: this.coverUrl(item.imgurl || ""),
      tags: this.cleanMarks(item),
      description: String(item.miaoshu || ""),
      sourceKey: this.key,
    });
  }

  flatten(groups) {
    let items = [], seen = new Set();
    if (!Array.isArray(groups)) return items;
    for (let group of groups) {
      for (let item of (group.list || [])) {
        let id = String(item.id || "");
        if (!id || seen.has(id) || this.blocked(item)) continue;
        seen.add(id);
        items.push(item);
      }
    }
    return items;
  }

  async searchApi(keyword, page) {
    let pageSize = 20;
    let data;
    try {
      data = await this.api(`/manhua/searchv2/${page}/${pageSize}/hjm.ojbk`, { name: this.b64Encode(keyword) });
    } catch (e) {
      if (e && e.code === 201) return { comics: [], maxPage: 1 };
      throw e;
    }
    let seen = new Set(), comics = [];
    for (let item of (data.records || [])) {
      let id = String(item.id || "");
      if (!id || seen.has(id) || this.blocked(item)) continue;
      seen.add(id);
      comics.push(this.parseComic(item));
    }
    comics.sort((a, b) => {
      let ea = a.title.trim() === keyword ? 0 : (a.title.startsWith(keyword) ? 1 : 2);
      let eb = b.title.trim() === keyword ? 0 : (b.title.startsWith(keyword) ? 1 : 2);
      return ea - eb;
    });
    return { comics, maxPage: Math.max(1, parseInt(data.pages) || 1) };
  }

  decryptImageBuffer(buffer) {
    const view = new Uint8Array(buffer);
    const isImage =
      (view[0] === 0xFF && view[1] === 0xD8) ||
      (view[0] === 0x89 && view[1] === 0x50) ||
      (view[0] === 0x47 && view[1] === 0x49) ||
      (view[0] === 0x52 && view[1] === 0x49);
    if (isImage || view.length < 4) return buffer;
    const out = new Uint8Array(view);
    const limit = Math.min(100, out.length);
    for (let i = 0; i < limit; i++) {
      out[i] = view[i] ^ this.imgKey.charCodeAt(i % this.imgKey.length);
    }
    return out.buffer;
  }

  imageLoadConfig(url) {
    const config = {
      url: String(url || ""),
      headers: {
        "User-Agent": this.ua,
        "Referer": this.host + "/",
        "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      onResponse: (buffer) => this.decryptImageBuffer(buffer),
    };
    return typeof ImageLoadingConfig === "function" ? new ImageLoadingConfig(config) : config;
  }

  explore = [{
    title: this.name,
    type: "singlePageWithMultiPart",
    load: async (page) => {
      let data = await this.api("/manhua/fengleidata/58/hjm.ojbk");
      let result = {};
      if (Array.isArray(data)) {
        for (let group of data.slice(0, 8)) {
          let items = this.flatten([group]).slice(0, 12);
          let name = group.zhuti && typeof group.zhuti === "object" ? group.zhuti.name : group.zhuti;
          if (items.length) result[String(name || "推荐")] = items.map(i => this.parseComic(i));
        }
      }
      return result;
    },
  }];

  category = {
    title: "SM涩漫分类",
    parts: [{
      name: "分类",
      type: "fixed",
      categories: this.categories.map(c => c[1]),
      itemType: "category",
      categoryParams: this.categories.map(c => c[0]),
    }],
    enableRankingPage: false,
  };

  categoryComics = {
    load: async (category, param, options, page) => {
      let tid = String(param || "58");
      if (this.onetabIds.includes(tid)) {
        let data = await this.api(`/manhua/fengleidata/${tid}/hjm.ojbk`);
        let items = this.flatten(data);
        let pageSize = 24;
        let maxPage = Math.max(1, Math.ceil(items.length / pageSize));
        let chunk = items.slice((page - 1) * pageSize, page * pageSize);
        return { comics: chunk.map(i => this.parseComic(i)), maxPage };
      }
      let name = (this.categories.find(c => c[0] === tid) || [])[1] || category;
      let keyword = tid === "78" ? "单行本" : name;
      return this.searchApi(keyword, page);
    },
  };

  search = {
    load: async (keyword, options, page) => this.searchApi(String(keyword || "").trim(), page),
  };

  comic = {
    loadInfo: async (id) => {
      let data = await this.api(`/manhua/datav2/1/${encodeURIComponent(id)}/hjm.ojbk`);
      let item = (data && data.manhua) || {};
      if (!item.id || this.blocked(item)) throw "没有该漫画数据~";
      let chapterList = (data.zhangjie || []).slice().sort((a, b) => (parseInt(a.sort) || 0) - (parseInt(b.sort) || 0));
      let chapters = new Map();
      for (let ch of chapterList) chapters.set(String(ch.id), String(ch.name || "章节"));
      let intro = String(item.miaoshu || "").replace(/\s+/g, " ").trim();
      for (let w of this.blockWords) intro = intro.split(w).join("");
      return new ComicDetails({
        title: String(item.title || ""),
        subTitle: `${chapterList.length}话`,
        cover: this.coverUrl(item.imgurl || ""),
        tags: {
          "标签": this.cleanMarks(item),
          "状态": item.manhuaState ? [String(item.manhuaState)] : [],
        },
        chapters,
        description: intro,
        updateTime: String(item.creatTime || "").slice(0, 10),
        sourceKey: this.key,
      });
    },
    loadEp: async (comicId, epId) => {
      let data = await this.api(`/manhua/data/zjv2/${encodeURIComponent(epId)}/hjm.ojbk`);
      let images = String((data && data.imgurl) || "").split(",").map(u => u.trim()).filter(u => u);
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
        let u = String(url || "");
        return {
          url: u.startsWith(proxy) ? u : proxy + "/cover?src=sm&u=" + encodeURIComponent(u),
          headers: { "User-Agent": this.ua },
        };
      }
      return this.imageLoadConfig(url);
    },
  };
}
