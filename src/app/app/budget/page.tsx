import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentMonth } from "@/lib/money";
import { BudgetClient } from "./BudgetClient";

export const dynamic = "force-dynamic";

export default async function BudgetPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const month = currentMonth();
  const [year, monthNumber] = month.split("-").map(Number);

  // Philippine calendar month boundaries (UTC+8)
  const startDate = new Date(
    Date.UTC(year, monthNumber - 1, 1, -8, 0, 0),
  );
  const endDate = new Date(
    Date.UTC(year, monthNumber, 1, -8, 0, 0),
  );

  const [budget, expenses] = await Promise.all([
    prisma.budget.findUnique({
      where: {
        userId_month: {
          userId: user.id,
          month,
        },
      },
    }),
    prisma.expense.findMany({
      where: {
        userId: user.id,
        date: {
          gte: startDate,
          lt: endDate,
        },
      },
      orderBy: {
        date: "desc",
      },
      take: 80,
    }),
  ]);

  return (
    <BudgetClient
      month={month}
      initialBudget={budget?.amount ?? 0}
      initialExpenses={expenses.map((expense) => ({
        id: expense.id,
        amount: expense.amount,
        category: expense.category,
        note: expense.note,
        date: expense.date.toISOString(),
      }))}
    />
  );
}