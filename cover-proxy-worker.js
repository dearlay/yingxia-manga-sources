// 映匣漫画封面解密代理（Cloudflare Worker）
// 背景：映匣封面路径丢弃 onResponse，加密封面（漫蛙 AES-256-CBC / SM XOR 前100字节）
// 在真机显示占位。本代理拉取加密封面、解密、返回明文图片。
// 用法：GET /cover?src=manwa|sm&u=<urlencoded 原封面URL>
// 安全：域名白名单防 SSRF；只转发图片；不记录用户数据；带长缓存头。
const ALLOW = [
  (h) => h === "tu.mwzu.cc" || h.endsWith(".mwzu.cc"),
  (h) => h === "mwtuyi.cc" || h.endsWith(".mwtuyi.cc"),
  (h) => h === "mhttu.cc" || h.endsWith(".mhttu.cc"),
  (h) => h === "bahfn.cn" || h.endsWith(".bahfn.cn"),
];
const MANWA_KEY = "0B6666A0-BB59-1381-B746-a0E4C9AC";
const SM_KEY = "2019ysapp7527";

function isImage(b) {
  return (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50) ||
         (b[0] === 0x47 && b[1] === 0x49) || (b[0] === 0x52 && b[1] === 0x49);
}
function contentType(b) {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49) return "image/gif";
  if (b[0] === 0x52 && b[1] === 0x49) return "image/webp";
  return "application/octet-stream";
}

async function decryptManwa(buf) {
  const view = new Uint8Array(buf);
  if (isImage(view) || view.length <= 16) return buf;
  const iv = view.slice(0, 16);
  const ct = view.slice(16);
  const keyBytes = new TextEncoder().encode(MANWA_KEY).slice(0, 32);
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-CBC" }, false, ["decrypt"]);
  return crypto.subtle.decrypt({ name: "AES-CBC", iv }, key, ct);
}
function decryptSm(buf) {
  const view = new Uint8Array(buf);
  if (isImage(view) || view.length < 4) return buf;
  const out = new Uint8Array(view);
  const limit = Math.min(100, out.length);
  for (let i = 0; i < limit; i++) out[i] = view[i] ^ SM_KEY.charCodeAt(i % SM_KEY.length);
  return out.buffer;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/cover") return new Response("ok", { status: 200 });
    const src = url.searchParams.get("src") || "";
    const target = url.searchParams.get("u") || "";
    if (!["manwa", "sm"].includes(src) || !target) return new Response("bad request", { status: 400 });
    let t;
    try { t = new URL(target); } catch { return new Response("bad url", { status: 400 }); }
    if (t.protocol !== "https:" || !ALLOW.some((f) => f(t.hostname))) {
      return new Response("host not allowed", { status: 403 });
    }
    const upstream = await fetch(t.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
        "Referer": src === "manwa" ? "https://manwali.cc/" : "https://smmm.bahfn.cn/",
        "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
    });
    if (!upstream.ok) return new Response("upstream " + upstream.status, { status: 502 });
    const raw = await upstream.arrayBuffer();
    if (raw.byteLength > 8 * 1024 * 1024) return new Response("too large", { status: 502 });
    let plain;
    try { plain = src === "manwa" ? await decryptManwa(raw) : decryptSm(raw); }
    catch { return new Response("decrypt failed", { status: 502 }); }
    const bytes = new Uint8Array(plain);
    if (!isImage(bytes)) return new Response("not an image", { status: 502 });
    return new Response(plain, {
      headers: {
        "Content-Type": contentType(bytes),
        "Cache-Control": "public, max-age=604800, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  },
};
