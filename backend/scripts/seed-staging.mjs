import mongoose from "mongoose";

import { User } from "../src/modules/auth/user.model.js";
import { Account } from "../src/modules/account/account.model.js";
import { Budget } from "../src/modules/budget/budget.model.js";
import { Transaction } from "../src/modules/transaction/transaction.model.js";

const { hostname, pathname } = new URL(process.env.MONGO_URI);
if (hostname !== "mongo" || pathname !== "/moneylens_staging") {
  throw new Error("Run this script only inside the local staging API container.");
}

const email = "baseline@example.test";
const expectedCount = 1000;

try {
  await mongoose.connect(process.env.MONGO_URI);
  const existing = await User.findOne({ email });
  if (existing) {
    const count = await Transaction.countDocuments({ userId: existing._id });
    if (count !== expectedCount) {
      throw new Error("The baseline fixture changed. Use a fresh staging database for comparable results.");
    }
    console.log(`Staging fixture already exists: ${count} transactions; created ${existing.createdAt.toISOString()}.`);
  } else {
    const user = await User.create({
      username: "baseline",
      email,
      password: "MoneyLens-local-only!",
      fullName: "Baseline Demo",
    });
    const account = await Account.create({
      userId: user._id,
      name: "Baseline Savings",
      type: "SAVINGS",
      balance: 116000,
      isDefault: true,
    });
    const end = new Date();
    const month = end.getUTCMonth();
    const year = end.getUTCFullYear();
    const start = Date.UTC(year, month - 2, 1);
    const monthStart = Date.UTC(year, month, 1);
    await Budget.create({ userId: user._id, accountId: account._id, month: month + 1, year, amount: 45000 });
    await Transaction.insertMany(Array.from({ length: expectedCount }, (_, index) => {
      const income = index % 5 === 0;
      const rangeStart = index < 250 ? monthStart : start;
      const rangeEnd = index < 250 ? end.getTime() : monthStart;
      const categories = ["food", "transportation", "groceries", "bills"];
      return {
        userId: user._id,
        accountId: account._id,
        type: income ? "INCOME" : "EXPENSE",
        amount: income ? 1000 : 105,
        category: income ? "salary" : categories[index % categories.length],
        status: "COMPLETED",
        date: new Date(rangeStart + Math.floor((rangeEnd - rangeStart) * ((index % 250) / 250))),
        description: `Staging transaction ${index + 1}`,
      };
    }));
    console.log(`Seeded 1 account, 1 budget and ${expectedCount} transactions as of ${end.toISOString()}.`);
  }
} finally {
  await mongoose.disconnect();
}
