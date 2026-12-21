# Counterpoint POS

A café point of sale built with object-oriented JavaScript, Bootstrap 5.3, Bootstrap Icons and Chart.js. Each browser starts with 16 photographed products and 60 days of example sales in Philippine pesos.

## Quick start

Use Node.js 26 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [the development server](http://127.0.0.1:5173). The page opens on the admin dashboard. After editing JavaScript, refresh the page to see esbuild's rebuilt bundle.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Serve the app on port 5173 and watch the JavaScript source |
| `npm test` | Build the application and run the domain, spreadsheet and interface tests |
| `npm run build` | Produce a standalone static site in `dist/` |
| `npm run preview` | Serve the most recent production build on [port 4173](http://127.0.0.1:4173) |

## Deploy to Vercel

1. Push the project to GitHub and import the repository in Vercel.
2. Set the Root Directory to the folder containing [package.json](package.json) and [vercel.json](vercel.json). Leave it at the repository root if Counterpoint has its own repository.
3. Deploy. The [project configuration](https://vercel.com/docs/project-configuration/vercel-json) selects the Other preset, runs `npm ci` and `npm run build`, and publishes `dist/`. No environment variables or database connection are needed.

Each deployment origin gets its own browser storage. Local development, preview URLs and the production URL will have separate records. For other static hosts including GitHub Pages, publish the contents of `dist/` after building.

## Try the demo

The first visit opens the admin dashboard. Select the profile in the top bar to switch accounts. Sign out to try the PIN form.

| Role | Username | Demo PIN | Access |
| --- | --- | --- | --- |
| Admin | `admin` | `1234` | Store-wide dashboard, checkout, inventory, refunds, reports, accounts and settings |
| Manager | `manager` | `2468` | Cashier features plus Senior and PWD discount settings |
| Cashier | `cashier` | `5678` | Personal dashboard, checkout, personal transaction history, printing and e-receipts |

1. Switch to the cashier and open **Point of Sale**. Add two iced caramel lattes and pay ₱500 in cash. The receipt shows ₱170 in change.
2. Open **Transactions** to reprint the receipt. Switch back to the admin and open the same transaction to issue a full refund. The two lattes return to stock.
3. Compare the last 7, 14 or 30 days with the preceding period. Refunded sales remain in transaction history and drop out of revenue, units and sales counts.
4. Use **Settings → Reset demo data** to restore the original products and regenerate sample receipts up to the current time.

## Tablet and desktop checkout

On a tablet, tap product pictures to add items. The blue counter shows how many are in the order. Use the plus and minus controls to adjust quantities. In a narrow window, **View order** jumps to the cart. Cash checkout offers exact payment, common peso amounts and a numeric keypad with live change or shortfall.

| Keyboard | Action |
| --- | --- |
| F2 | Open the register and focus product search |
| / | Focus search when outside a form field |
| Enter in product search | Add an exact SKU or the only match |
| F4 | Open checkout with the cash amount selected |
| Esc | Close the current dialog |

### Discounts and VAT

Select **Add discount** in the current order. Choose one option per order. **Change discount** lets you replace or remove it.

| Option | Calculation |
| --- | --- |
| `SAVE10` | Take 10% off the listed subtotal |
| `LESS50` | Take up to ₱50 off the listed subtotal |
| Senior or PWD | Remove included VAT and apply the selected rate to the eligible amount, up to the configured discount limit |

**Admin and Manager** can open **Settings → Senior & PWD discounts** and set each percentage and maximum discount per order independently. Choose **Save discounts** to apply the new rules to open and future orders in this browser. Both rates start at 20% with no cap. Leave a limit blank to remove it. Entering zero limits the discount to ₱0. Cashiers can select a discount at checkout. Receipts and sales exports keep the settings used at the time of sale.

The live example uses a ₱600 VAT-free subtotal. At 20%, a ₱50 cap reduces the discount from ₱120 to ₱50, leaving ₱550 due. On a ₱600 price that includes 12% VAT, the register removes ₱64.29 VAT separately and applies the ₱50 discount, leaving ₱485.71 due.

**Custom caps and percentages are for the portfolio simulation only.** [BIR RMC 38-2012, Q3](https://bir-cdn.bir.gov.ph/BIR/pdf/64655RMC%20No%2038-2012.pdf#page=2) explicitly prohibits a fixed cap that reduces the required senior discount below 20%. The [BIR’s PWD calculation](https://bir-cdn.bir.gov.ph/BIR/pdf/RR%20No.%205-2017.pdf#page=3) also uses a 20% discount on the eligible VAT-free amount.

The café starts with 12% VAT included in listed prices. Admins can change the rate or switch to VAT-exclusive prices in **Settings**. In exclusive mode, VAT is added after a voucher discount. Completed receipts retain their calculations. Older receipts without a VAT breakdown remain readable and the app leaves their tax fields blank.

Use a separate order for one eligible diner. In the default demo, a ₱112 VAT-inclusive purchase becomes ₱100 before the 20% concession, leaving ₱80 due. The demo assumes every item in that order qualifies. It does not verify eligibility, collect identity documents, split mixed groups or issue tax invoices.

### Payments and receipts

Open the [sample e-receipt](examples/receipt.html) to see a cash sale with a voucher, VAT and change. Admins can edit the sample address under **Settings → Store details → Store address on receipts**. Use separate lines for the street and city, or clear the field to hide it.

New sales save the store name, address and cashier name at checkout. Reprints keep those values. Older sales without these details use the current store address and cashier profile. Cash receipts show the amount given and change when recorded. Electronic payments show the amount paid and any terminal reference.

- **Cash** validates the amount received. **Card** and **GCash** simulate full payment.
- **Tap to Pay → Demo** lets you decline or simulate a tap. A decline leaves stock and the cart unchanged. After approval, choose **Complete sale**.
- **Tap to Pay → External terminal** records an approval from a separate reader. For the showcase, use a fictional reference such as `TAP-234`, check the approval box and choose **Record sale**. References must be unique. Find them in **Transactions**. Never enter card details.
- **Print** opens the browser print dialog with a receipt layout up to 80 mm wide. **E-receipt** downloads a standalone HTML file. **Share** opens the device share sheet where supported. **Email** opens a draft in the configured email app on other devices. Open a receipt in **Transactions** to repeat these actions.
- The app has no NFC reader, payment gateway or connection to a physical terminal. External approvals are recorded manually. Refunds affect only the local stock and sales history. A live implementation would require a payment provider and supported hardware, as described in [Apple’s Tap to Pay integration guide](https://developer.apple.com/tap-to-pay/).

### Best sellers and sales reports

The dashboard ranks products by quantity sold, then sales amount. **This week** starts on Monday, **This month** starts on the first day, and **All time** includes all saved history. Periods use the device’s local calendar and are independent of the dashboard chart range. **View all** expands the ranking. Cashiers and managers see their own sales. Admins see the whole store.

Reports exclude refunds and show discounts, VAT removed and VAT collected. Product and category amounts share the final total proportionally. Centavo rounding keeps the sum of line amounts equal to the receipt total.

## Excel workbooks

**Inventory → Export XLSX** downloads the catalog. Edit it and use **Import XLSX** to preview the number of additions and updates before confirming. A blank template is available in the import dialog. The [sample workbook](examples/products.xlsx) adds vanilla cold brew and lemon loaf, and changes the croissant stock to 37.

| SKU | Name | Category | Price | Stock |
| --- | --- | --- | ---: | ---: |
| CP-117 | Vanilla Cold Brew | Coffee | 149.50 | 15 |

- Use a sheet named `Products` or put the inventory on the first sheet. Use each of the five headers once, in any order.
- Keep SKUs as text. They are matched without regard to case. Products missing from the sheet stay in the catalog.
- Enter positive prices with up to two decimal places and nonnegative whole stock counts. Use values only. Duplicate SKUs, invalid rows and formulas stop the import before any changes are saved.
- Use a standard unencrypted `.xlsx` file up to 2 MB with at most 2,000 product rows. The importer reads common spreadsheet cells, including shared and inline strings.
- **Transactions → Export XLSX** exports all matching receipts across pages. **Sales Reports → Export XLSX** exports the selected period. Each workbook includes transaction and line-item sheets with discount, VAT, terminal reference and net amount columns. Refunded transactions have zero net revenue. Sales exports are for reporting. Only product inventory can be imported.

## JavaScript design

[The entry point](src/main.js) connects the browser's storage and XML parser to the store, spreadsheet handler and interface. ES modules keep the application's state out of global variables.

| Class | Responsibility |
| --- | --- |
| [Store](src/domain/Store.js) | Applies account permissions and coordinates checkout, refunds, inventory changes and settings. A failed write leaves the previous state and cart intact. |
| [Cart](src/domain/Cart.js) | Tracks quantities by SKU, checks stock and snapshots line items for receipts. Monetary amounts use integer centavos. |
| [Pricing](src/domain/Pricing.js) | Computes discounts and VAT and allocates the amount due to product lines. |
| [Terminal](src/domain/Terminal.js) | Validates demo approvals and external payment references. |
| [DiscountSettings](src/ui/DiscountSettings.js) | Previews each rule against a ₱600 example and reads the saved amounts in centavos. |
| [Checkout](src/ui/Checkout.js) | Controls discounts, payment selection, the touch keypad and approval state. |
| [Receipt](src/ui/Receipt.js) | Renders the printable receipt, downloadable HTML and share text from the saved sale. |
| [SalesReport](src/domain/SalesReport.js) | Calculates daily revenue, payment totals, product rankings and category shares from the receipts visible to the active account. |
| [LocalStore](src/data/LocalStore.js) | Reads and writes the versioned localStorage records and detects changes from another tab. |
| [Spreadsheets](src/data/Spreadsheets.js) | Uses JSZip and the browser XML parser to validate inventory previews and export XLSX files. |
| [App](src/App.js) | Handles navigation, form submissions and browser events. The [view classes](src/ui/) render the catalog, reports, charts and dialogs. |

For example, selecting a product calls `Store.adjust(sku, quantityChange)`. On payment, `Store.checkout(method, paid)` checks the amount, takes a price snapshot and saves the receipt and new stock levels together. The cart clears only after the write succeeds.

The build copies [public](public/) and bundles [src/main.js](src/main.js) and JSZip with esbuild. Bootstrap, Bootstrap Icons and Chart.js load from pinned CDN URLs. Local styles, inline icons and data-driven static charts provide fallbacks. The [JSZip license](public/assets/JSZip-LICENSE.txt) ships with the build.

## Tests

The Node test runner exercises the store classes directly. The [register tests](tests/register.test.js) cover inclusive and exclusive VAT, discount replacement, terminal approval, refunds and calendar boundaries. The [interface tests](tests/ui.test.js) run the production bundle in jsdom, including a full checkout, profile switching, saved receipts and XLSX previews. The [architecture tests](tests/architecture.test.js) also exercise old saved records, independent cart instances and stale writes. Use a browser for visual layout, Chart.js interactions and print previews.

## Demo limits

Data lives in the current browser's localStorage. Clearing site data removes it. The active order is held in memory and clears when you reload, change profiles, or finish a sale. Demo PINs are visible in the client. The app simulates payments or records an external approval. Use fictional data only. There is no server authentication, payment processing, server backup or cross-device synchronization.
