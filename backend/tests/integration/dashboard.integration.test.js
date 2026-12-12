import { Transaction } from "../../src/modules/transaction/transaction.model.js";
import { createAccount, registerAndLoginUser } from "../helpers/testHelpers.js";

const dashboardPath = "/api/v1/analytics/dashboard";

test("dashboard returns live figures and refreshes after budget and schedule changes", async () => {
  const { agent, user } = await registerAndLoginUser();
  const accountResponse = await createAccount(agent);
  const account = accountResponse.body.data.account;
  const now = new Date();
  const month = now.getUTCMonth() + 1;
  const year = now.getUTCFullYear();
  const monthStart = new Date(Date.UTC(year, month - 1, 1));

  const payment = await Transaction.create({
    userId: user._id,
    accountId: account._id,
    type: "EXPENSE",
    category: "bills",
    amount: 500,
    date: monthStart,
    description: "Internet bill",
    isRecurring: true,
    recurringInterval: "MONTHLY",
    nextRecurringDate: new Date(Date.UTC(year, month, 1)),
  });

  const before = await agent.get(dashboardPath);
  expect(before.statusCode).toBe(200);
  expect(before.body.data.summary.totalExpenses).toBe(500);
  expect(before.body.data.accounts[0].account.balance).toBe(10000);
  expect(before.body.data.categories[0].totalSpent).toBe(500);
  expect(before.body.data.recentTransactions[0]._id).toBe(String(payment._id));
  expect(before.body.data.healthScore.score).toEqual(expect.any(Number));
  expect(before.body.data.upcomingPayments[0]._id).toBe(String(payment._id));
  expect(before.body.data.budgetProgress.progress).toBeNull();

  const created = await agent.post("/api/v1/budgets").send({
    accountId: account._id,
    amount: 2000,
    month,
    year,
    alertThreshold: 80,
  });
  expect(created.statusCode).toBe(201);

  const afterBudget = await agent.get(dashboardPath);
  expect(afterBudget.statusCode).toBe(200);
  expect(afterBudget.body.data.budgetProgress.progress.percentageUsed).toBe(25);

  const paused = await agent.patch(`/api/v1/recurring/${payment._id}/pause`);
  expect(paused.statusCode).toBe(200);
  const afterPause = await agent.get(dashboardPath);
  expect(afterPause.statusCode).toBe(200);
  expect(afterPause.body.data.upcomingPayments).toEqual([]);
}, 60000);
