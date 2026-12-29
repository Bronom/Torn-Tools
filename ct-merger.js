// Christmas Town Finds Merger, by Bronom [3845283]. The shared helpers are in common.js.
// Elements with an id (first, prices, results...) are used directly by that name.

// The same price list the Christmas Town Helper (by Hardy [2131687]) downloads
const PRICES_URL = 'https://script.google.com/macros/s/AKfycbyRfg1Cx2Jm3IuCWASUu8czKeP3wm5jKsie4T4bxwZHzXTmPbaw4ybPRA/exec?key=getItems';
const PRICES_MAX_AGE = 4 * 60 * 60 * 1000;   // the helper also refreshes every 4 hours

const PRICES_KEY = 'torn-ct-prices-v1';          // prices pasted by hand
const LOADED_KEY = 'torn-ct-prices-loaded-v1';   // prices downloaded from PRICES_URL

// Groups are set by item ID; anything not listed counts as "Other"
const GROUPS = {
  'Energy drinks': [553, 554, 555, 985, 986, 987],
  'Alcohol': [550, 551, 552, 638, 817],
  'Candy': [527, 528, 529, 556],
  'Packs & boosters': [365, 366, 369, 370]
};
const groupOf = id => Object.keys(GROUPS).find(name => GROUPS[name].includes(Number(id))) || 'Other';

// Accepts {"items":{...}} or just {...}
function parseItems(text, label) {
  let data;
  try { data = JSON.parse(text.trim()); }
  catch (e) { throw new Error(`${label} is not valid JSON. Copy the string again.`); }
  const items = data && (data.items || data);
  if (!items || typeof items !== 'object' || Array.isArray(items)) throw new Error(`${label} has no item list.`);
  return items;
}

/* ---------- Item prices ---------- */

// The download is a list of [id, name, value]; ct.json is already {id: {name, value}}
function toPriceMap(items) {
  if (!Array.isArray(items)) return items;
  return Object.fromEntries(items.map(([id, name, value]) => [id, { name, value }]));
}

// Reads prices pasted by hand, in either form
function parsePrices(text) {
  let data;
  try { data = JSON.parse(text); }
  catch (e) { throw new Error('Item prices are not valid JSON. Copy them again.'); }
  const items = data && (data.items || data);
  if (!items || typeof items !== 'object') throw new Error('Item prices have no item list.');
  return toPriceMap(items);
}

function savedPrices() {
  try { return JSON.parse(localStorage.getItem(LOADED_KEY)); }
  catch (e) { return null; }
}

async function downloadPrices() {
  const data = await (await fetch(PRICES_URL, { signal: AbortSignal.timeout(20000) })).json();
  if (!data || !Array.isArray(data.items) || !data.items.length) throw new Error('No prices in the reply');
  const loaded = { time: Date.now(), items: toPriceMap(data.items) };
  try { localStorage.setItem(LOADED_KEY, JSON.stringify(loaded)); } catch (e) {}
  return loaded;
}

// Uses the saved copy while it is recent, or when the download fails
async function loadPrices() {
  let loaded = savedPrices();
  if (!loaded || Date.now() - loaded.time > PRICES_MAX_AGE) {
    pricestatus.textContent = 'Loading item prices…';
    try {
      loaded = await downloadPrices();
    } catch (e) {
      if (!loaded) {
        pricestatus.textContent = 'Item prices could not be loaded.';
        pricebox.open = true;
        throw new Error('Item prices could not be loaded. Paste them under "Item prices".');
      }
    }
  }
  pricestatus.textContent = `Item prices from ${new Date(loaded.time).toLocaleString()}.`;
  return loaded.items;
}

/* ---------- Calculations ---------- */

// Adds up the finds and prices each list
function mergeFinds(sources, info) {
  const merged = {};
  const totals = sources.map(source => {
    let count = 0, value = 0;
    for (const [id, quantity] of Object.entries(source)) {
      const n = Number(quantity);
      if (!Number.isInteger(n) || n < 0) throw new Error(`Item ${id} has a bad quantity: ${quantity}`);
      merged[id] = (merged[id] || 0) + n;
      count += n;
      value += n * (Number(info[id]?.value) || 0);
    }
    return { count, value };
  });

  // Most valuable first
  const rows = Object.entries(merged).map(([id, qty]) => {
    const price = Number(info[id]?.value) || 0;
    return { id, name: info[id]?.name || `Unknown item #${id}`, qty, price, total: qty * price };
  }).sort((a, b) => b.total - a.total);

  return { merged, totals, rows };
}

/* ---------- Results ---------- */

function createSection(title, ...content) {
  const section = create('section');
  section.append(create('h2', { textContent: title }), ...content);
  return section;
}

// The first row is the header
function createTable(rows) {
  const table = create('table', { className: 'data' });
  rows.forEach((cells, index) => {
    const row = table.insertRow();
    row.append(...cells.map(textContent => create(index ? 'td' : 'th', { textContent })));
  });
  // Wide tables scroll inside this box on a phone
  const box = create('div', { className: 'scroll' });
  box.append(table);
  return box;
}

function createJsonBox(title, text) {
  const button = create('button', { textContent: 'Copy' });
  button.onclick = () => copyText(button, text);
  const label = create('label', { textContent: title });
  label.append(create('textarea', { value: text, readOnly: true }));
  const box = create('div');
  box.append(label, button);
  return box;
}

function showResults({ merged, totals, rows }) {
  const two = totals.length == 2;
  const count = totals.reduce((sum, total) => sum + total.count, 0);
  const value = totals.reduce((sum, total) => sum + total.value, 0);

  const groups = {};
  for (const row of rows) groups[groupOf(row.id)] = (groups[groupOf(row.id)] || 0) + row.total;
  const [best, bestValue] = Object.entries(groups).sort((a, b) => b[1] - a[1])[0];

  const summary = create('dl');
  showTotals(summary, [
    ['Items found', wholeNumber(count)],
    ['Different items', wholeNumber(rows.length)],
    ['Average price', money(count ? value / count : 0)],
    ['Most valuable group', `${best} (${money(bestValue)})`],
    ['Total estimated value', money(value)]
  ]);

  const items = createTable([
    ['Item', 'Qty', 'Unit price', 'Total'],
    ...rows.map(row => [row.name, row.qty, money(row.price), money(row.total)])
  ]);
  const unpriced = rows.filter(row => !row.price).map(row => row.name);
  const sections = [
    createSection('Summary', summary),
    createSection('Items', items,
      create('p', { textContent: `Biggest total: ${rows[0].name} (${money(rows[0].total)}).` }),
      create('p', { textContent: unpriced.length ? `No price (counted as $0): ${unpriced.join(', ')}` : '' }))
  ];

  if (two) {
    sections.push(createSection('First and second JSON comparison', createTable([
      ['', 'Items', 'Value'],
      ['First JSON', totals[0].count, money(totals[0].value)],
      ['Second JSON', totals[1].count, money(totals[1].value)],
      ['Combined', count, money(value)]
    ])));
  }

  const data = { items: merged };
  const prefix = two ? 'Merged JSON' : 'JSON';
  sections.push(createSection('Export',
    createJsonBox(`${prefix}, minified`, JSON.stringify(data)),
    createJsonBox(`${prefix}, readable`, JSON.stringify(data, null, 2))));

  results.replaceChildren(...sections);
}

/* ---------- Events ---------- */

go.onclick = async () => {
  go.disabled = true;
  problem.textContent = '';
  results.replaceChildren();
  try {
    // Prices pasted by hand come first
    const pasted = prices.value.trim();
    const info = pasted ? parsePrices(pasted) : await loadPrices();
    try { localStorage.setItem(PRICES_KEY, pasted); } catch (e) {}

    if (!first.value.trim()) throw new Error('First JSON is missing. Paste your finds string.');
    const sources = [parseItems(first.value, 'First JSON')];
    if (second.value.trim()) sources.push(parseItems(second.value, 'Second JSON'));

    const found = mergeFinds(sources, info);
    if (!found.rows.length) throw new Error('No finds to show: the list is empty.');
    showResults(found);
  } catch (e) {
    problem.textContent = e.message;
  }
  go.disabled = false;
};

try { prices.value = localStorage.getItem(PRICES_KEY) || ''; } catch (e) {}
if (prices.value) pricestatus.textContent = 'Using the prices you pasted. Empty the box to load them automatically.';
else loadPrices().catch(() => {});
