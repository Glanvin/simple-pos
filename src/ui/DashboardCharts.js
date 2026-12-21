import { format } from '../domain/products.js';
import { esc } from './markup.js';
const colors = ['#0d6efd', '#198754', '#ffc107', '#6f42c1', '#fd7e14', '#0dcaf0'];
const blue = colors[0],
  gray = '#adb5bd';
const short = new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 });
const compact = (value) => '₱' + short.format(value / 100);
const label = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
// Group long tails so new inventory categories never crowd the graph.
function segments(r) {
  const groups = r.categories;
  return groups.length <= 6
    ? groups
    : [
        ...groups.slice(0, 5),
        {
          name: 'Other',
          total: groups.slice(5).reduce((n, g) => n + g.total, 0),
        },
      ];
}

export class DashboardCharts {
  #charts = [];
  #data;

  destroy() {
    for (const chart of this.#charts) chart.destroy();
    this.#charts = [];
    this.#data = null;
  }
  markup(r, prev) {
    this.#data = [r, prev];
    const groups = segments(r);
    const rows = r.dates
      .map(
        (d, i) =>
          `<tr><th scope="row">${label(d)}</th><td>${format(r.daily[i])}</td><td>${format(
            prev.daily[i]
          )}</td></tr>`
      )
      .join('');
    const legend = groups
      .map(
        ({ name, total }, i) =>
          `<li title="${format(total)}"><span class="swatch" style="background:${
            colors[i]
          }"></span><span>${esc(name)}</span><strong>${((100 * total) / r.total).toFixed(
            1
          )}%</strong><span class="visually-hidden">${format(total)}</span></li>`
      )
      .join('');
    return `<section class="panel trend-chart">
    <div class="panel-title"><h2>Sales overview</h2>
    <div class="key"><span><i></i>This period</span><span><i></i>Previous period</span></div></div>
    <div class="plot" id="trend" aria-hidden="true"></div>
    <table class="visually-hidden"><caption>Daily sales comparison</caption><thead><tr><th scope="col">Day</th><th scope="col">This period</th><th scope="col">Previous period</th></tr></thead><tbody>${rows}</tbody></table>
  </section>
  <section class="panel category-chart">
    <div class="panel-title"><h2>Sales by category</h2></div>
    <div class="breakdown"><div class="ring">
      <div id="donut" aria-hidden="true"></div>
      <div class="ring-label"><span>Total sales</span><strong>${compact(r.total)}</strong></div>
    </div>${
      groups.length ? `<ul class="chart-legend">${legend}</ul>` : '<p>No sales in this period</p>'
    }</div>
  </section>`;
  }
  draw(document) {
    if (!this.#data) return;
    const [r, prev] = this.#data;
    const Chart = document.defaultView.Chart;
    const trend = document.querySelector('#trend');
    const donut = document.querySelector('#donut');
    if (!trend) return;
    const groups = segments(r);
    const labels = r.dates.map(label);
    const peak = Math.max(...r.daily, ...prev.daily, 10000);
    const unit = 10 ** Math.floor(Math.log10(peak / 4));
    const step = Math.ceil(peak / 4 / unit) * unit;
    const max = step * 4;
    if (!Chart) {
      staticPlot(trend, labels, r.daily, prev.daily, max);
      let pos = 0;
      const parts = groups.map((g, i) => {
        const from = pos;
        pos += (g.total * 100) / r.total;
        return colors[i] + ' ' + from + '% ' + (pos - 0.38) + '%, white ' + (pos - 0.38) + '% ' + pos + '%';
      });
      donut.className = 'static-ring';
      if (groups.length) donut.style.background = 'conic-gradient(' + parts.join(',') + ')';
      return;
    }
    const canvas = (el) => {
      const node = document.createElement('canvas');
      el.className = el.id === 'trend' ? 'plot' : '';
      el.removeAttribute('style');
      el.replaceChildren(node);
      return node;
    };
    const ticks = { color: '#6c757d', font: { size: 12, family: 'system-ui' }, padding: 9 };
    const base = {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          padding: 11,
          cornerRadius: 7,
          callbacks: { label: (ctx) => (ctx.dataset.label || ctx.label) + '  ' + format(ctx.raw) },
        },
      },
    };
    this.#charts.push(
      new Chart(canvas(trend), {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'This period',
              data: r.daily,
              borderColor: blue,
              borderWidth: 3,
              fill: true,
              pointBackgroundColor: 'white',
              pointBorderWidth: 2.5,
              pointRadius: labels.length > 14 ? 2 : 4,
              pointHoverRadius: 5,
              tension: 0.36,
              backgroundColor: ({ chart }) => {
                const area = chart.chartArea;
                if (!area) return 'transparent';
                const gradient = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
                gradient.addColorStop(0, 'rgba(13,110,253,0.21)');
                gradient.addColorStop(1, 'rgba(13,110,253,0.01)');
                return gradient;
              },
            },
            {
              label: 'Previous period',
              data: prev.daily,
              borderColor: gray,
              borderWidth: 2,
              pointRadius: 0,
              pointHoverRadius: 3,
              borderDash: [6, 5],
              tension: 0.36,
            },
          ],
        },
        options: {
          ...base,
          interaction: { mode: 'index', intersect: false },
          scales: {
            x: {
              grid: { display: false },
              border: { display: false },
              ticks: { ...ticks, maxRotation: 0, maxTicksLimit: 7 },
            },
            y: {
              beginAtZero: true,
              max,
              border: { display: false, dash: [4, 4] },
              grid: { color: '#e9ecef', drawTicks: false },
              ticks: { ...ticks, stepSize: step, callback: compact },
            },
          },
        },
      })
    );
    this.#charts.push(
      new Chart(canvas(donut), {
        type: 'doughnut',
        data: {
          labels: groups.map((g) => g.name),
          datasets: [
            {
              data: r.total ? groups.map((g) => g.total) : [0],
              backgroundColor: colors,
              borderWidth: 2,
              borderColor: 'white',
              hoverOffset: 2,
            },
          ],
        },
        options: { ...base, cutout: '72%', layout: { padding: 3 } },
      })
    );
  }
}

// Offline rendering uses the same series and scales as the interactive charts.
function staticPlot(el, labels, current, previous, max) {
  const x = (i) => (600 * i) / (labels.length - 1);
  const y = (value) => 200 * (1 - value / max);
  function series(data) {
    let path = 'M0 ' + y(data[0]);
    for (let i = 1; i < data.length; i++) {
      const mid = (x(i - 1) + x(i)) / 2;
      path += ` C${mid} ${y(data[i - 1])},${mid} ${y(data[i])},${x(i)} ${y(data[i])}`;
    }
    return path;
  }
  const grid = Array.from(
    { length: 5 },
    (_, i) => `<div style="top:${i * 25}%"><span>${compact((max * (4 - i)) / 4)}</span></div>`
  ).join('');
  const dates = Array.from({ length: 7 }, (_, tick) => {
    const i = Math.round((tick * (labels.length - 1)) / 6);
    return `<span class="plot-date" style="left:${x(i) / 6}%">${labels[i]}</span>`;
  }).join('');
  const dots = current
    .map(
      (v, i) =>
        `<span class="plot-point" style="top:${y(v) / 2}%;left:${x(i) / 6}%" title="${labels[i]} · ${format(
          v
        )}"></span>`
    )
    .join('');
  el.innerHTML = `<div class="static-plot">${grid}${dates}
    <svg viewBox="0 0 600 200" preserveAspectRatio="none" fill="none">
      <defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${blue}" stop-opacity=".2"/><stop offset="1" stop-color="${blue}" stop-opacity=".01"/></linearGradient></defs>
      <path d="${series(current)} L600 200 L0 200Z" fill="url(#shade)"/>
      <path d="${series(
        previous
      )}" stroke="${gray}" stroke-dasharray="6 5" stroke-width="2" vector-effect="non-scaling-stroke"/>
      <path d="${series(current)}" stroke="${blue}" stroke-width="3" vector-effect="non-scaling-stroke"/>
    </svg>${dots}</div>`;
}
