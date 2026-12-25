import { describe, it, expect } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FourTaskPanel } from "../src/components/FourTaskPanel";
import { makeFourTask } from "./fixtures/fourTask";

const renderPanel = () => render(<FourTaskPanel data={makeFourTask()} />);

describe("FourTaskPanel", () => {
  it("标题与协议说明来自数据，不写死", () => {
    renderPanel();
    expect(screen.getByRole("heading", { name: "四题竞技场" })).toBeInTheDocument();
    // 轮次与题数取 data.round，上游换轮次时文案要跟着动
    expect(screen.getAllByText(/2026-11-16/).length).toBeGreaterThan(0);
    expect(screen.getByText(/184\/184 题全部评分/)).toBeInTheDocument();
  });

  it("四个任务的中文名与权重都渲染出来", () => {
    renderPanel();
    const table = screen.getByRole("table", { name: /四题排名/ });
    for (const title of ["秦始皇", "庞贝", "鹈鹕", "糖果"]) {
      expect(within(table).getAllByRole("columnheader", { name: title }).length).toBeGreaterThan(0);
    }
    // 权重和写在概览里，是读者判断「总分怎么来的」的唯一线索
    expect(screen.getByText(/秦始皇 60/)).toBeInTheDocument();
    expect(screen.getByText(/糖果 22.5/)).toBeInTheDocument();
  });

  it("排名表按总分降序，而不是按数据里的原始顺序", () => {
    renderPanel();
    const rows = within(screen.getByRole("table", { name: /四题排名/ })).getAllByRole("row").slice(1);
    // fixture 里 A=120、B=90，A 必须在前
    expect(rows[0]).toHaveTextContent("A");
    expect(rows[0]).toHaveTextContent("120");
    expect(rows[1]).toHaveTextContent("B");
    expect(rows[1]).toHaveTextContent("90");
  });

  it("封顶的行标出「封顶」，不把被规则压过的分当成本事", () => {
    renderPanel();
    const rows = within(screen.getByRole("table", { name: /四题排名/ })).getAllByRole("row").slice(1);
    expect(rows[1]).toHaveTextContent("封顶");
    expect(rows[0]).not.toHaveTextContent("封顶");
  });

  it("糖果列在明细里显示对/错，不是 100/0", () => {
    renderPanel();
    return userEvent.click(screen.getByText("A", { selector: "td *" })).then(() => {
      const detail = screen.getByRole("table", { name: "任务明细" });
      const candyRow = within(detail).getAllByRole("row").find((r) => r.textContent?.includes("糖果"))!;
      expect(candyRow).toHaveTextContent("对");
    });
  });

  it("点行展开明细，再点一次收起", async () => {
    const user = userEvent.setup();
    renderPanel();
    expect(screen.queryByRole("table", { name: "任务明细" })).not.toBeInTheDocument();

    const rows = within(screen.getByRole("table", { name: /四题排名/ })).getAllByRole("row").slice(1);
    await user.click(rows[0]);
    const detail = screen.getByRole("table", { name: "任务明细" });
    // 单项得分 + 计入总分的加权值都要在
    expect(within(detail).getAllByRole("row").length).toBe(5);

    await user.click(rows[0]);
    expect(screen.queryByRole("table", { name: "任务明细" })).not.toBeInTheDocument();
  });

  it("默认聚焦高档，可切换到其他档位或显示全部曲线", async () => {
    const data = makeFourTask();
    data.candidates.push({
      ...data.candidates[0],
      effort: "medium",
      score: 105,
      history: data.candidates[0].history.map((point) => ({ ...point, score: point.score - 10 })),
    });
    const { container } = render(<FourTaskPanel data={data} />);

    expect(screen.getByRole("button", { name: "高" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("显示 2 / 2 条曲线")).toBeInTheDocument();
    expect(container.querySelectorAll(".four-task__point")).toHaveLength(4);

    await userEvent.click(screen.getByRole("button", { name: "中" }));
    expect(screen.getByText("显示 1 / 1 条曲线")).toBeInTheDocument();
    expect(container.querySelectorAll(".four-task__point")).toHaveLength(2);

    await userEvent.click(screen.getByRole("button", { name: "全部" }));
    expect(screen.getByText("显示 3 / 3 条曲线")).toBeInTheDocument();
    expect(container.querySelectorAll(".four-task__point")).toHaveLength(6);
  });

  it("模型图例提供独立的显隐开关", () => {
    renderPanel();
    const modelToggle = screen.getByRole("button", { name: /^A，隐藏模型曲线$/ });
    expect(modelToggle).toHaveAttribute("aria-pressed", "true");
  });

  it("点击任意历史批次点，显示模型、批次、时间和总分", async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "A 高，2026-11-14，总分 110.0" }));
    const readout = screen.getByRole("status", { name: "选中批次数值" });
    expect(readout).toHaveTextContent("A");
    expect(readout).toHaveTextContent("2026-11-14");
    expect(readout).toHaveTextContent("110.0 / 150");
    expect(readout).toHaveTextContent("2026-11-14 08:00");

    await user.click(screen.getByRole("button", { name: "B 高，2026-11-16，总分 90.0" }));
    expect(readout).toHaveTextContent("B");
    expect(readout).toHaveTextContent("90.0 / 150");
    await user.click(screen.getByRole("button", { name: "清除选中批次" }));
    expect(screen.queryByRole("status", { name: "选中批次数值" })).not.toBeInTheDocument();
  });

  it("图表只保留一个 Tab 入口，支持方向键、Enter 与 Esc", async () => {
    const user = userEvent.setup();
    renderPanel();
    const points = screen.getAllByRole("button").filter((element) => element.tagName.toLowerCase() === "g");
    expect(points.length).toBe(4);
    expect(points.filter((point) => point.tabIndex === 0)).toHaveLength(1);

    const entry = points.find((point) => point.tabIndex === 0)!;
    act(() => entry.focus());
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("status", { name: "选中批次数值" })).toHaveTextContent("110.0 / 150");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("status", { name: "选中批次数值" })).toHaveTextContent("120.0 / 150");
    await user.keyboard("{Enter}");
    expect(screen.getByRole("status", { name: "选中批次数值" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("status", { name: "选中批次数值" })).not.toBeInTheDocument();
  });

  it("明细里的加权分与总分刻度一致（得分 × 权重 ÷ 100）", async () => {
    const user = userEvent.setup();
    renderPanel();
    const rows = within(screen.getByRole("table", { name: /四题排名/ })).getAllByRole("row").slice(1);
    await user.click(rows[0]);
    const detail = screen.getByRole("table", { name: "任务明细" });
    // A 的 combined = 80 分 × 60% = 48.000
    const combinedRow = within(detail).getAllByRole("row").find((r) => r.textContent?.includes("秦始皇"))!;
    expect(combinedRow).toHaveTextContent("48.000");
  });
});
