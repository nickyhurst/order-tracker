export const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};

export const formatMoney = (amount: string | null, currency: string) =>
  amount === null || amount === ""
    ? "—"
    : new Intl.NumberFormat(undefined, { style: "currency", currency }).format(
        Number(amount),
      );

export const formatDate = (date: string | null) =>
  date
    ? new Date(date + "T00:00:00").toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
