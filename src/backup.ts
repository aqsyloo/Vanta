const enc = new TextEncoder();
function bytes(s: string) {
  return Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
}
function base(b: Uint8Array) {
  let out = "";
  for (let i = 0; i < b.length; i += 16000)
    out += String.fromCharCode(...b.subarray(i, i + 16000));
  return btoa(out);
}
async function key(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (password.length < 12) throw Error();
  const secret = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    secret,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(value: unknown, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(password, salt),
    enc.encode(JSON.stringify(value)),
  );
  return JSON.stringify({
    format: "vanta.1",
    iv: base(iv),
    salt: base(salt),
    data: base(new Uint8Array(data)),
  });
}
export async function unlock(raw: string, password: string) {
  const x = JSON.parse(raw);
  if (x.format !== "vanta.1") throw Error();
  const data = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes(x.iv) },
    await key(password, bytes(x.salt)),
    bytes(x.data),
  );
  return JSON.parse(new TextDecoder().decode(data));
}
export function addresses(items: any[], max = 3000) {
  const seen = new Set<string>(),
    out: {
      title: string;
      url: string;
      time?: number;
      favorite?: boolean;
      later?: boolean;
      collection?: string;
      quote?: string;
    }[] = [];
  for (const x of items) {
    try {
      const u = new URL(x.url ?? x.uri);
      if (
        !/^https?:$/.test(u.protocol) ||
        u.username ||
        u.password ||
        seen.has(u.href) ||
        u.href.length > 4096
      )
        continue;
      seen.add(u.href);
      const t = Number(x.time ?? x.lastVisitTime ?? x.time_usec / 1000);
      out.push({
        url: u.href,
        title: String(x.title || u.hostname).slice(0, 200),
        time: t > 0 && t <= Date.now() ? t : undefined,
        quote: typeof x.quote === "string" ? x.quote.slice(0, 1500) : undefined,
        favorite: x.favorite === true,
        later: x.later === true,
        collection:
          typeof x.collection === "string"
            ? x.collection.slice(0, 100)
            : undefined,
      });
      if (out.length >= max) break;
    } catch {}
  }
  return out;
}
export function historyFile(raw: string) {
  if (/^\s*[\[{]/.test(raw)) {
    const data = JSON.parse(raw);
    return addresses(data["Browser History"] ?? data.history ?? data, 200);
  }
  const rows = raw
    .split(/\r?\n/)
    .map((line) =>
      Array.from(
        (line + ",").matchAll(/(?:"((?:[^"]|"")*)"|([^,]*)),/g),
        (x) => x[1]?.replaceAll('""', '"') ?? x[2],
      ),
    );
  const header = rows.shift()!.map((x) => x.toLowerCase().trim());
  return addresses(
    rows.map((r) => ({
      url: r[header.indexOf("url")],
      title: r[header.indexOf("title")],
      time: Date.parse(r[header.indexOf("time")]),
    })),
    200,
  );
}
