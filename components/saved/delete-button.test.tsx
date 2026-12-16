import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
const deleteSavedArticle = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/app/saved/actions", () => ({ deleteSavedArticle }));

import { DeleteButton } from "@/components/saved/delete-button";

beforeEach(() => {
  deleteSavedArticle.mockReset();
  toast.success.mockClear(); toast.error.mockClear(); nav.push.mockClear(); nav.refresh.mockClear();
});

test("삭제를 누르면 확인 창이 뜨고 취소하면 아무것도 지우지 않는다 (인수 기준 6)", async () => {
  render(<DeleteButton id="row-1" title="Postgres만으로 작업 큐를" />);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "삭제: Postgres만으로 작업 큐를" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent("이 글을 삭제할까요?");
  expect(dialog).toHaveTextContent("Postgres만으로 작업 큐를");
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(deleteSavedArticle).not.toHaveBeenCalled();
});

test("확인하면 지우고 목록을 새로 고친다", async () => {
  deleteSavedArticle.mockResolvedValue({ ok: true });
  render(<DeleteButton id="row-1" title="글" />);
  fireEvent.click(screen.getByRole("button", { name: "삭제: 글" }));
  fireEvent.click(await screen.findByRole("button", { name: "삭제" }));
  await waitFor(() => expect(deleteSavedArticle).toHaveBeenCalledWith("row-1"));
  await waitFor(() => expect(nav.refresh).toHaveBeenCalled());
  expect(toast.success).toHaveBeenCalledWith("삭제했습니다", expect.anything());
  expect(nav.push).not.toHaveBeenCalled();
});

test("보기 화면에서는 지운 뒤 목록으로 돌아간다", async () => {
  deleteSavedArticle.mockResolvedValue({ ok: true });
  render(<DeleteButton id="row-1" title="글" redirectTo="/saved" label="삭제" />);
  fireEvent.click(screen.getByRole("button", { name: "삭제: 글" }));
  fireEvent.click(await screen.findByRole("button", { name: "삭제" }));
  await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/saved"));
});

test("지우지 못하면 오류를 알리고 화면은 그대로다", async () => {
  deleteSavedArticle.mockResolvedValue({ ok: false });
  render(<DeleteButton id="row-1" title="글" redirectTo="/saved" />);
  fireEvent.click(screen.getByRole("button", { name: "삭제: 글" }));
  fireEvent.click(await screen.findByRole("button", { name: "삭제" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("삭제하지 못했습니다", expect.anything()));
  expect(nav.push).not.toHaveBeenCalled();
});

test("서버 액션이 예외로 끝나도 오류를 알리고 확인 창을 닫는다", async () => {
  deleteSavedArticle.mockRejectedValue(new Error("network"));
  render(<DeleteButton id="row-1" title="글" />);
  fireEvent.click(screen.getByRole("button", { name: "삭제: 글" }));
  fireEvent.click(await screen.findByRole("button", { name: "삭제" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("삭제하지 못했습니다", expect.anything()));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(nav.refresh).not.toHaveBeenCalled();
});
