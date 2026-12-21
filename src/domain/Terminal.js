// This local demo never handles card data or initiates a charge.
export class Terminal {
  static record(approval, sales, id) {
    if (approval?.approved !== true || !['demo', 'external'].includes(approval.mode))
      throw Error('Terminal approval is required before completing the sale.');
    if (approval.mode === 'demo') return { terminal: 'demo', reference: 'DEMO-' + id };
    const reference = String(approval.reference ?? '')
      .trim()
      .toUpperCase();
    if (
      !/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(reference) ||
      /^DEMO-/.test(reference) ||
      reference.replace(/\D/g, '').length > 12
    )
      throw Error(
        'Enter a terminal reference with 3–32 letters, digits, dashes or underscores and at most 12 digits.'
      );
    if (sales.some((sale) => sale.reference === reference))
      throw Error('This terminal reference has already been recorded.');
    return { terminal: 'external', reference };
  }
}
