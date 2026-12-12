import { Link } from "react-router-dom";

import { TransactionFormModal } from "../../transactions/components/TransactionFormModal";
import { getCategoriesByType } from "../../transactions/constants/transactionConstants";

export const ReceiptDraftModal = ({
  draft,
  receipt,
  accountsQuery,
  onClose,
  onSubmit,
  isSubmitting,
}) => {
  const transaction = draft?.transactionDraft;
  const accounts = accountsQuery.data?.accounts ?? [];

  if (!transaction || !accounts.length) {
    const message = !transaction
      ? "Could not prepare transaction details from this receipt."
      : accountsQuery.isLoading
        ? "Loading accounts..."
        : accountsQuery.isError
          ? "Could not load your accounts."
          : "Add an account before confirming this receipt.";

    return (
      <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-950/45 px-4 py-6 backdrop-blur-sm">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-draft-title"
          className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
        >
          <h2
            id="receipt-draft-title"
            className="text-lg font-semibold text-slate-950"
          >
            {transaction ? "Review receipt transaction" : "Draft not available"}
          </h2>
          <p role="status" className="mt-2 text-sm text-slate-600">
            {message}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm font-medium">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2"
            >
              Close
            </button>
            {transaction && accountsQuery.isError && (
              <button
                type="button"
                onClick={() => accountsQuery.refetch()}
                className="text-emerald-700"
              >
                Retry
              </button>
            )}
            {transaction &&
              !accountsQuery.isLoading &&
              !accountsQuery.isError && (
                <Link to="/accounts?create=true" className="text-emerald-700">
                  Add account
                </Link>
              )}
          </div>
        </section>
      </div>
    );
  }

  const type = transaction.type || "EXPENSE";
  const category = getCategoriesByType(type).some(
    ({ value }) => value === transaction.category,
  )
    ? transaction.category
    : type === "INCOME"
      ? "other-income"
      : "other-expense";

  return (
    <TransactionFormModal
      open
      receipt={receipt}
      transaction={{
        ...transaction,
        category,
        accountId:
          transaction.accountId ||
          accounts.find((account) => account.isDefault)?._id ||
          "",
      }}
      accounts={accounts}
      onClose={onClose}
      onSubmit={onSubmit}
      isSubmitting={isSubmitting}
    />
  );
};
