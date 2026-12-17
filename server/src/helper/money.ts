export function formatTicketRevenue(ticketPrice: string, attendeeCount: number) {
  const [whole, fraction = ""] = ticketPrice.split(".");
  const ticketPriceInCents =
    BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  const totalInCents = ticketPriceInCents * BigInt(attendeeCount);
  const wholeAmount = totalInCents / 100n;
  const fractionalAmount = (totalInCents % 100n).toString().padStart(2, "0");

  return `${wholeAmount}.${fractionalAmount}`;
}
