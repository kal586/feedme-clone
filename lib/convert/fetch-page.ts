import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import zlib from "node:zlib";
import { ConvertError } from "@/lib/convert/errors";
import { isBlockedIp as defaultIsBlockedIp } from "@/lib/convert/ssrf";

export type FetchOptions = {
  /** 테스트에서만 바꾼다. 기본값은 내부망·사설 주소 차단. */
  isBlockedIp?: (ip: string) => boolean;
  timeoutMs?: number;
  maxBytes?: number;
};

const MAX_REDIRECTS = 5;
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

function parseHttpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ConvertError("invalid-url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new ConvertError("invalid-url");
  return url;
}

function decodeBody(buffer: Buffer, contentType: string): string {
  const header = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  const sniff = /<meta[^>]+charset=["']?([\w-]+)/i.exec(buffer.subarray(0, 2048).toString("latin1"))?.[1];
  for (const label of [header, sniff, "utf-8"]) {
    if (!label) continue;
    try {
      return new TextDecoder(label).decode(buffer);
    } catch {
      // 알 수 없는 인코딩 이름이면 다음 후보로 넘어간다.
    }
  }
  return buffer.toString("utf8");
}

type Hop = { status: number; location?: string; contentType: string; body: Buffer };

function requestOnce(
  url: URL,
  isBlockedIp: (ip: string) => boolean,
  maxBytes: number,
  signal: AbortSignal,
): Promise<Hop> {
  return new Promise((resolve, reject) => {
    // 연결 시점에 해석된 주소를 검사하므로, 검사 뒤에 주소가 바뀌는 DNS 재바인딩도 막는다.
    const lookup = ((hostname: string, options: dns.LookupOptions, cb: (...args: unknown[]) => void) => {
      dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
        if (err) return cb(err);
        if (addresses.some((a) => isBlockedIp(a.address))) return cb(new ConvertError("blocked-address"));
        if (options.all) return cb(null, addresses);
        return cb(null, addresses[0].address, addresses[0].family);
      });
    }) as unknown as net_Lookup;

    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method: "GET",
        lookup,
        signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "ko,en;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;
        const contentType = String(res.headers["content-type"] ?? "");
        if (status >= 300 && status < 400 && location) {
          res.resume();
          return resolve({ status, location, contentType, body: Buffer.alloc(0) });
        }
        if (status >= 400) {
          res.resume();
          return reject(new ConvertError("fetch-failed"));
        }
        if (contentType && !/html|xml/i.test(contentType)) {
          res.resume();
          return reject(new ConvertError("not-html"));
        }
        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const decoder =
          encoding === "gzip" ? zlib.createGunzip()
          : encoding === "deflate" ? zlib.createInflate()
          : encoding === "br" ? zlib.createBrotliDecompress()
          : null;
        const stream: NodeJS.ReadableStream = decoder ? res.pipe(decoder) : res;
        const chunks: Buffer[] = [];
        let size = 0;
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            reject(new ConvertError("fetch-failed"));
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", () => resolve({ status, contentType, body: Buffer.concat(chunks) }));
        stream.on("error", () => reject(new ConvertError("fetch-failed")));
      },
    );
    req.on("error", (err) => reject(err instanceof ConvertError ? err : new ConvertError("fetch-failed")));
    req.end();
  });
}

type net_Lookup = NonNullable<http.RequestOptions["lookup"]>;

export async function fetchPage(
  rawUrl: string,
  options: FetchOptions = {},
): Promise<{ html: string; finalUrl: string }> {
  const isBlockedIp = options.isBlockedIp ?? defaultIsBlockedIp;
  const maxBytes = options.maxBytes ?? 5 * 1024 * 1024;
  const controller = new AbortController();
  // 리다이렉트를 모두 합쳐 제한 시간 하나를 적용한다.
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
  try {
    let url = parseHttpUrl(rawUrl);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      // 숫자 주소는 lookup을 거치지 않으므로 먼저 직접 검사한다.
      const host = url.hostname.replace(/^\[|\]$/g, "");
      if (isIP(host) && isBlockedIp(host)) throw new ConvertError("blocked-address");

      const res = await requestOnce(url, isBlockedIp, maxBytes, controller.signal);
      if (res.location) {
        url = parseHttpUrl(new URL(res.location, url).toString());
        continue;
      }
      return { html: decodeBody(res.body, res.contentType), finalUrl: url.toString() };
    }
    throw new ConvertError("fetch-failed");
  } finally {
    clearTimeout(timer);
  }
}
