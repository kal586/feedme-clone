import http from "node:http";
import zlib from "node:zlib";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { fetchPage } from "@/lib/convert/fetch-page";

let server: http.Server;
let base: string;
const allowLoopback = { isBlockedIp: () => false };

beforeAll(async () => {
  server = http.createServer((req, res) => {
    switch (req.url) {
      case "/ok":
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.end("<p>안녕</p>");
        break;
      case "/pdf":
        res.setHeader("content-type", "application/pdf");
        res.end("%PDF");
        break;
      case "/404":
        res.statusCode = 404;
        res.setHeader("content-type", "text/html");
        res.end("nope");
        break;
      case "/redirect-ok":
        res.statusCode = 302;
        res.setHeader("location", "/ok");
        res.end();
        break;
      case "/redirect-private":
        res.statusCode = 302;
        res.setHeader("location", "http://169.254.169.254/latest/meta-data");
        res.end();
        break;
      case "/loop":
        res.statusCode = 302;
        res.setHeader("location", "/loop");
        res.end();
        break;
      case "/slow":
        setTimeout(() => res.end("late"), 2000);
        break;
      case "/stall-gzip":
        res.setHeader("content-type", "text/html");
        res.setHeader("content-encoding", "gzip");
        res.write(zlib.gzipSync("<p>".repeat(1000)).subarray(0, 10));
        break; // 본문을 보내다 멈춘다
      case "/big":
        res.setHeader("content-type", "text/html");
        res.end("x".repeat(5000));
        break;
      default:
        res.statusCode = 500;
        res.end();
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

test("HTML을 가져온다", async () => {
  const r = await fetchPage(`${base}/ok`, allowLoopback);
  expect(r.html).toBe("<p>안녕</p>");
});

test("리다이렉트를 따라간다", async () => {
  const r = await fetchPage(`${base}/redirect-ok`, allowLoopback);
  expect(r.html).toBe("<p>안녕</p>");
  expect(r.finalUrl).toBe(`${base}/ok`);
});

test("http·https가 아니면 invalid-url", async () => {
  await expect(fetchPage("ftp://example.com/a", allowLoopback)).rejects.toMatchObject({ code: "invalid-url" });
  await expect(fetchPage("nonsense", allowLoopback)).rejects.toMatchObject({ code: "invalid-url" });
});

test("기본 설정에서 localhost와 사설 IP는 요청 없이 차단한다 (인수 기준 12)", async () => {
  for (const u of ["http://localhost:1/", "http://127.0.0.1:1/", "http://169.254.169.254/", "http://10.0.0.1/", "http://192.168.0.1/", "http://172.16.0.1/", "http://[::1]/"]) {
    await expect(fetchPage(u)).rejects.toMatchObject({ code: "blocked-address" });
  }
});

test("사설 주소로의 리다이렉트를 차단한다 (인수 기준 12)", async () => {
  await expect(
    fetchPage(`${base}/redirect-private`, { isBlockedIp: (ip) => ip.startsWith("169.254.") }),
  ).rejects.toMatchObject({ code: "blocked-address" });
});

test("사설 주소로 해석되는 호스트 이름을 차단한다", async () => {
  await expect(fetchPage(`http://localhost:${new URL(base).port}/ok`)).rejects.toMatchObject({ code: "blocked-address" });
});

test("4xx·5xx는 fetch-failed", async () => {
  await expect(fetchPage(`${base}/404`, allowLoopback)).rejects.toMatchObject({ code: "fetch-failed" });
});

test("리다이렉트 루프는 fetch-failed", async () => {
  await expect(fetchPage(`${base}/loop`, allowLoopback)).rejects.toMatchObject({ code: "fetch-failed" });
});

test("시간 초과는 fetch-failed", async () => {
  await expect(fetchPage(`${base}/slow`, { ...allowLoopback, timeoutMs: 200 })).rejects.toMatchObject({ code: "fetch-failed" });
});

test("압축 본문을 보내다 멈추는 서버도 제한 시간 뒤 fetch-failed", async () => {
  await expect(fetchPage(`${base}/stall-gzip`, { ...allowLoopback, timeoutMs: 300 })).rejects.toMatchObject({ code: "fetch-failed" });
}, 3000);

test("HTML이 아닌 응답은 not-html", async () => {
  await expect(fetchPage(`${base}/pdf`, allowLoopback)).rejects.toMatchObject({ code: "not-html" });
});

test("응답 크기 제한을 넘으면 fetch-failed", async () => {
  await expect(fetchPage(`${base}/big`, { ...allowLoopback, maxBytes: 1000 })).rejects.toMatchObject({ code: "fetch-failed" });
});

test("연결 실패는 fetch-failed", async () => {
  await expect(fetchPage("http://127.0.0.1:1/", allowLoopback)).rejects.toMatchObject({ code: "fetch-failed" });
});
