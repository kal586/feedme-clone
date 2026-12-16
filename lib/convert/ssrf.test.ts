import { expect, test } from "vitest";
import { isBlockedIp } from "@/lib/convert/ssrf";

test.each([
  "127.0.0.1", "127.8.8.8", "10.0.0.1", "172.16.0.1", "172.31.255.255",
  "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1",
  "::1", "::", "fe80::1", "fc00::1", "fd12::1", "::ffff:127.0.0.1", "::ffff:192.168.0.1",
])("내부 주소 %s는 차단한다 (인수 기준 12)", (ip) => {
  expect(isBlockedIp(ip)).toBe(true);
});

test.each(["8.8.8.8", "172.15.0.1", "172.32.0.1", "93.184.216.34", "2606:4700::1111", "::ffff:8.8.8.8"])(
  "공개 주소 %s는 허용한다",
  (ip) => {
    expect(isBlockedIp(ip)).toBe(false);
  },
);

test("IP 형식이 아니면 차단한다", () => {
  expect(isBlockedIp("not-an-ip")).toBe(true);
});
