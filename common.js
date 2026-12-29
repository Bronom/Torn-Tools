// Helpers any tool can use. Load this file before the tool's own script:
//   <script src="common.js"></script>

/* ---------- Page building ---------- */

const create = (tag, props = {}) => Object.assign(document.createElement(tag), props);

function fillSelect(select, placeholder, choices) {
  select.replaceChildren(
    create('option', { value: '', textContent: placeholder }),
    ...choices.map(([value, textContent]) => create('option', { value, textContent }))
  );
  select.disabled = false;
}

/* ---------- Number display ---------- */

const wholeNumber = n => Math.round(n).toLocaleString('en-US');
const oneDecimal = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
const money = n => '$' + wholeNumber(n);

/* ---------- Number inputs ---------- */

// 5300000 -> 5,300,000 (keeps a decimal part while it is being typed)
function addCommas(value) {
  const [whole, ...decimals] = String(value).replace(/[^\d.]/g, '').split('.');
  const grouped = whole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, ',');
  return grouped + (decimals.length ? '.' + decimals.join('') : '');
}

const toNumber = text => Number(String(text).replace(/,/g, '')) || 0;

// Adds the commas while typing, without moving the cursor to the end
function formatWhileTyping(input, event) {
  const digitsBeforeCursor = input.value.slice(0, input.selectionStart).replace(/[^\d.]/g, '').length;
  input.value = addCommas(input.value);

  let position = 0;
  for (let seen = 0; seen < digitsBeforeCursor && position < input.value.length; position++) {
    if (input.value[position] != ',') seen++;
  }
  // The Delete key must be able to move past a comma
  if (event.inputType == 'deleteContentForward' && input.value[position] == ',') position++;
  input.setSelectionRange(position, position);
}

// Number inputs accept "e", "+" and "-" unless we block them
function blockSigns(input) {
  input.onkeydown = event => {
    if (['e', 'E', '+', '-'].includes(event.key)) event.preventDefault();
  };
}

/* ---------- Results ---------- */

// Fills a <dl> with [label, value] pairs
function showTotals(list, pairs) {
  list.replaceChildren(...pairs.map(([label, value]) => {
    const row = create('div');
    row.append(create('dt', { textContent: label }), create('dd', { textContent: value }));
    return row;
  }));
}

// Fills a breakdown <ul>
function showBreakdown(list, texts, emptyText) {
  const items = texts.length ? texts : [emptyText];
  list.replaceChildren(...items.map(textContent => create('li', { textContent })));
}

/* ---------- Torn API ---------- */

async function askTorn(section, selection, key) {
  const url = `https://api.torn.com/${section}/?selections=${selection}&key=${encodeURIComponent(key)}`;
  return (await fetch(url)).json();
}
