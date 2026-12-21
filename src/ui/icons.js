const paths = {
  'grid-fill': 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  cart3: 'M2 3h3l3 13h11l3-10H6M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0M20 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  receipt: 'M4 3l2 1 3-1 3 1 3-1 3 1 2-1v18l-2-1-3 1-3-1-3 1-3-1-2 1zM8 8h8m-8 4h8m-8 4h5',
  'box-seam': 'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10M7 4.5l10 5V13',
  'bar-chart-line': 'M3 3v18h19M7 17v-5h2v5zm5 0V9h2v8zm5 0V4h2v13z',
  people:
    'M14 8a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0M2 20a8 6 0 0 1 16 0zM16 5a3 3 0 0 1 0 6m2 3q4 1 4 6h-1',
  gear: 'M10 2h4l1 3 2 1 3-.5 2 3-2 2v3l2 2-2 3-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5-2-3 2-2v-3l-2-2 2-3 3 .5 2-1zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  'box-arrow-right': 'M11 4H3v16h8M8 12h14M17 7l5 5-5 5',
  list: 'M3 5h18M3 12h18M3 19h18',
  shop: 'M4 12v9h16v-9M2 9l2-6h16l2 6a3.3 3.3 0 0 1-6.7 0 3.3 3.3 0 0 1-6.6 0A3.3 3.3 0 0 1 2 9M8.7 9l1-6m5.6 6-1-6M8 21v-6h5v6',
  bell: 'M4 17q2-2 2-8a6 6 0 0 1 12 0q0 6 2 8zM10 20q2 3 4 0M12 2V1',
  'chevron-down': 'M5 9l7 7 7-7',
  'chevron-right': 'M9 5l7 7-7 7',
  'chevron-left': 'M15 5l-7 7 7 7',
  calendar3: 'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M7 14h1m4 0h1m4 0h1M7 17h1m4 0h1',
  plus: 'M4 12h16M12 4v16',
  dash: 'M4 12h16',
  x: 'M5 5l14 14M19 5 5 19',
  'cash-stack': 'M2 5h20v12H2zM5 20h14M15 11a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 11h.3m13.4 0h.3',
  bag: 'M4 7h16l1 14H3zM8 9V6a4 4 0 0 1 8 0v3',
  'credit-card': 'M2 5h20v14H2zM2 10h20M5 15h4',
  wallet2: 'M20 9V6H4a2 2 0 0 1 0-4h13v4M2 4v16h18v-5m2-6h-7a3 3 0 0 0 0 6h7z',
  'arrow-up-right': 'M5 19 19 5M6 5h13v13',
  'arrow-down-right': 'M5 5l14 14M6 19h13V6',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
  upload: 'M3 15v6h18v-6M12 16V3M6 9l6-6 6 6',
  download: 'M3 16v5h18v-5M12 3v13m-6-6 6 6 6-6',
  pencil: 'M3 17 17 3l4 4L7 21H3zM14 6l4 4',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4 0v-7',
  wifi: 'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20h.1',
  tag: 'M3 3h9l10 10-9 9L3 12zM8 8h.1',
  backspace: 'M9 5h13v14H9L2 12zM12 9l6 6M18 9l-6 6',
  share:
    'M3 12a3 3 0 1 1 6 0a3 3 0 1 1-6 0M15 5a3 3 0 1 1 6 0a3 3 0 1 1-6 0M15 19a3 3 0 1 1 6 0a3 3 0 1 1-6 0M9 10l6-4M9 14l6 4',
  envelope: 'M2 5h20v14H2zM2 6l10 7 10-7',
  printer: 'M6 8V3h12v5M6 17H2V8h20v9h-4M6 13h12v8H6z',
  check2: 'M4 12l6 6 10-12',
  'arrow-repeat': 'M4 12A8 8 0 0 1 18 6l2 3M20 3v6h-6M20 12a8 8 0 0 1-14 6l-2-3M4 21v-6h6',
  database: 'M3 6a9 4 0 1 1 18 0 9 4 0 1 1-18 0M3 6v12a9 4 0 0 0 18 0V6M3 12a9 4 0 0 0 18 0',
  'file-earmark-spreadsheet': 'M5 2h10l5 5v15H5zM14 2v6h6M8 12h9v6H8zM8 15h9m-5-3v6',
};
export function loadIcons(document) {
  document.fonts
    ?.load('1em bootstrap-icons')
    .then((list) => {
      if (list.length) document.documentElement.classList.add('has-icons');
    })
    .catch(() => {});
}
export const icon = (name) =>
  `<i class="bi bi-${name}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="${
    name === 'grid-fill' ? 'currentColor' : 'none'
  }" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${
    paths[name] || paths.bag
  }"/></svg></i>`;
