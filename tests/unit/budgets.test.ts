import { describe, expect, it } from "vitest";
import {
  addMonths,
  isMonthKey,
  monthKey,
  monthLabel,
  monthRange,
  monthsEndingAt,
} from "@/lib/budgets/month";
import { budgetStatus, computeBudgetProgress, netSpendingByCategory } from "@/lib/budgets/progress";

describe("month helpers", () => {
  it("validates month keys", () => {
    expect(isMonthKey("2026-11")).toBe(true);
    expect(isMonthKey("2026-13")).toBe(false);
    expect(isMonthKey("26-11")).toBe(false);
    expect(isMonthKey(undefined)).toBe(false);
  });

  it("adds months across year boundaries", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });

  it("builds a half-open UTC range for queries", () => {
    const { gte, lt } = monthRange("2026-11");
    expect(gte.toISOString()).toBe("2026-11-01T00:00:00.000Z");
    expect(lt.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });

  it("keys a date by its UTC month (Nov 30 stays in November)", () => {
    expect(monthKey(new Date(Date.UTC(2026, 10, 30)))).toBe("2026-11");
  });

  it("lists the last N months oldest first", () => {
    expect(monthsEndingAt("2027-02", 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });

  it("labels months", () => {
    expect(monthLabel("2026-11")).toBe("November 2026");
    expect(monthLabel("2026-11", "short")).toBe("Nov");
  });
});

describe("netSpendingByCategory", () => {
  it("turns negative sums into spending, and nets refunds", () => {
    const map = netSpendingByCategory([
      { categoryId: "shopping", amountCents: -5999 + 2000 }, // jacket minus a refund
      { categoryId: "income", amountCents: 121055 }, // positive -> no spending
      { categoryId: null, amountCents: -1450 },
    ]);
    expect(map.get("shopping")).toBe(3999);
    expect(map.get("income")).toBe(0);
    expect(map.get(null)).toBe(1450);
  });
});

describe("budgetStatus", () => {
  it("is ok under 80%, warning from 80% to 100%, over above the limit", () => {
    expect(budgetStatus(7999, 10000)).toBe("ok");
    expect(budgetStatus(8000, 10000)).toBe("warning");
    expect(budgetStatus(10000, 10000)).toBe("warning");
    expect(budgetStatus(10001, 10000)).toBe("over");
  });
});

describe("computeBudgetProgress", () => {
  it("joins budgets to spending and sorts by how much is used", () => {
    const spending = new Map<string | null, number>([
      ["food", 9000],
      ["fun", 1000],
    ]);
    const result = computeBudgetProgress(
      [
        {
          id: "b1",
          categoryId: "fun",
          limitCents: 5000,
          category: { name: "Fun", color: "#000000" },
        },
        {
          id: "b2",
          categoryId: "food",
          limitCents: 8000,
          category: { name: "Food", color: "#111111" },
        },
        {
          id: "b3",
          categoryId: "books",
          limitCents: 3000,
          category: { name: "Books", color: "#222222" },
        },
      ],
      spending,
    );
    expect(result.map((r) => r.categoryId)).toEqual(["food", "fun", "books"]);
    expect(result[0]).toMatchObject({ spentCents: 9000, remainingCents: -1000, status: "over" });
    expect(result[2]).toMatchObject({ spentCents: 0, ratio: 0, status: "ok" });
  });
});
