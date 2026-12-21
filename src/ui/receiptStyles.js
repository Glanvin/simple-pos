// The register and the standalone HTML download share the same receipt layout.
export const receiptStyles = `
.receipt {
  color: #212529;
  font: 14px/1.4 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  text-align: left;
  overflow-wrap: anywhere;
}
.receipt header, .receipt footer { text-align: center; }
.receipt h2 { margin: 0; font-size: 1.4em; font-weight: 700; line-height: 1.25; }
.receipt header p {
  white-space: pre-line;
  margin: .3em 0 0;
  color: #495057;
  font-size: .95em;
  line-height: 1.4;
}
.receipt header strong {
  display: block;
  font-size: .86em;
  text-transform: uppercase;
  letter-spacing: .12em;
  margin-top: .7em;
}
.receipt hr {
  border: 0;
  border-top: 1px dashed #6c757d;
  margin: .72em 0;
  opacity: 1;
  break-after: avoid;
}
.receipt dl, .receipt dd, .receipt dt { margin: 0; }
.receipt dl > div {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: .75em;
  break-inside: avoid;
}
.receipt dl > div + div { margin-top: .3em; }
.receipt .receipt-details > div, .receipt .receipt-payment > div {
  grid-template-columns: auto minmax(0, 1fr);
}
.receipt dt { font-weight: 400; color: #495057; }
.receipt dd { text-align: right; font-weight: 550; }
.receipt table { width: 100%; border-collapse: collapse; color: inherit; }
.receipt tr { break-inside: avoid; }
.receipt th, .receipt td {
  vertical-align: top;
  padding: 0;
  font-weight: 550;
  text-align: left;
}
.receipt thead th { font-size: .9em; color: #495057; }
.receipt tbody th, .receipt td { padding-top: .45em; }
.receipt th:last-child, .receipt td { text-align: right; white-space: nowrap; padding-left: .6em; }
.receipt th:first-child { width: 100%; }
.receipt small { display: block; color: #495057; font-size: .92em; font-weight: 400; }
.receipt .receipt-totals, .receipt .receipt-payment, .receipt header { break-inside: avoid; }
.receipt .receipt-totals > div:last-child {
  margin-top: .4em;
  font-size: 1.2em;
}
.receipt .receipt-totals > div:last-child > * { color: inherit; font-weight: 750; }
.receipt footer { font-size: .86em; color: #495057; }
@media print {
  .receipt { max-width: 76mm; margin: auto; font-size: 10pt; line-height: 1.3; }
  .receipt, .receipt * { color: black !important; }
  .receipt hr { border-color: black; margin-block: .55em; }
}
`;
