// Torn Budget Calculator. The shared helpers are in common.js.
// Elements with an id (title, rows, period...) are used directly by that name.

/* =====================================================
   1. Settings
   ===================================================== */

// Where things are saved in the browser
const SAVE_KEY = 'torn-goal-v1';
const JOB_KEY = 'torn-job-v1';
const API_KEY = 'torn-api-v1';

// Starting values of the stat goal.
// cp/tp/dp = primary current, target, daily gain. cs/ts/ds = same for secondary.
// co = current value of the third stat. n = trains bought per day, price = price per train.
const GOAL_DEFAULTS = { cp: 0, tp: 0, cs: 0, ts: 0, n: 0, price: 500000, dp: 0, ds: 0, co: 0 };

// Work stats: [name in Torn's API, short name]
const STATS = [['manual_labor', 'MAN'], ['intelligence', 'INT'], ['endurance', 'END']];

// The fields shown in "Your stat goal"
const GOAL_GROUPS = [
  ['Primary stat', { cp: 'Current', tp: 'Target', dp: 'Daily job gain' }],
  ['Secondary stat', { cs: 'Current', ts: 'Target (optional)', ds: 'Daily job gain' }],
  ['Third stat', { co: 'Current' }],
  ['Trains', { n: 'Trains you buy per day', price: 'Price per train ($)' }]
];

// Each type of income:
//   fields   = what the user fills in
//   defaults = values of a new line ("every" adds a Recurrence list)
//   amount   = money earned each time it is paid
const INCOME_TYPES = {
  job: {
    fields: { name: 'Item', stars: 'Company stars', cost: 'Points per item', price: 'Sale price ($)' },
    defaults: { name: 'Erotic DVD', stars: 10, cost: 20, price: 4000000 },
    amount: line => line.cost > 0 ? line.stars / line.cost * line.price : 0
  },
  travel: {
    fields: { name: 'Item', profit: 'Profit per item ($)', qty: 'Items per trip', trips: 'Trips per day' },
    defaults: { name: 'Plushies or flowers', profit: 0, qty: 19, trips: 1 },
    amount: line => line.profit * line.qty * line.trips
  },
  market: {
    fields: { name: 'Item', price: 'Sale price ($)', qty: 'Qty sold' },
    defaults: { name: '', price: 0, qty: 1, every: 0 },
    amount: line => line.price * line.qty
  },
  war: {
    fields: { name: 'Name', amount: 'Payout per war ($)' },
    defaults: { name: 'Ranked war', amount: 0, every: 7 },
    amount: line => line.amount
  },
  other: {
    fields: { name: 'Name', amount: 'Amount ($)' },
    defaults: { name: '', amount: 0, every: 1 },
    amount: line => line.amount
  }
};

// Recurrence choices: [days between payments, label]. 0 = paid once.
const RECURRENCES = [
  [1, 'Per day'],
  [7, 'Per week'],
  [14, 'Every 2 weeks'],
  [30, 'Per month (30 days)'],
  [0, 'One time']
];

// -1 = 2 weeks on, 1 week break
const WAR_RECURRENCES = [
  [7, 'Every week'],
  [14, 'Every 2 weeks'],
  [30, 'Every month (30 days)'],
  [-1, '2 weeks on, 1 week break'],
  [0, 'One time']
];

// Number fields that are whole counts. Other numbers are shown like 5,300,000.
const COUNT_FIELDS = ['stars', 'cost', 'qty', 'trips', 'n'];

/* =====================================================
   2. Saved data
   ===================================================== */

// g = stat goal, rows = income lines, costs = outcome lines.
// These are for the Train goal tab; "budget" has its own lines.
let state = { g: { ...GOAL_DEFAULTS }, rows: [], costs: [] };

try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved && saved.g && saved.rows) state = saved;
} catch (e) {}

// Update data saved by older versions
state.g.co ??= 0;
state.costs = state.costs || [];
state.budget = state.budget || { rows: [], costs: [] };
[state, state.budget].forEach(tab => tab.rows.forEach(line => {
  if (line.type == 'other') line.every ??= 1;
  if (line.type == 'war' && line.every == 1) line.every = 7;
}));

// The income and outcome lines of the open tab
const activeTab = () => state.tab == 'budget' ? state.budget : state;

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
}

/* =====================================================
   3. Calculations
   ===================================================== */

// How many times a line is paid over a number of days
function timesPaid(line, days) {
  // 2 wars every 21 days = one every 10.5 days. No recurrence = daily.
  const every = line.every == -1 ? 10.5 : line.every ?? 1;
  if (every) return days / every;
  return days > 0 ? 1 : 0;
}

const earned = (line, days) => INCOME_TYPES[line.type].amount(line) * timesPaid(line, days);
const spent = (line, days) => line.price * line.qty * timesPaid(line, days);

// Unchecked lines are left out of every total
const counted = lines => lines.filter(line => !line.off);

const totalIncome = (lines, days) => counted(lines).reduce((sum, line) => sum + earned(line, days), 0);
const totalOutcome = (lines, days) => counted(lines).reduce((sum, line) => sum + spent(line, days), 0);

// Days and trains needed to reach the goal, or a message when that can't be worked out
function planGoal() {
  const g = state.g;
  const primaryLeft = Math.max(0, g.tp - g.cp);
  const secondaryLeft = Math.max(0, g.ts - g.cs);
  if (!primaryLeft && !secondaryLeft) return { message: 'Enter a target higher than your current stat' };

  // A train gives 50 primary and 25 secondary
  const primaryPerDay = g.n * 50 + g.dp;
  const secondaryPerDay = g.n * 25 + g.ds;
  const days = Math.max(
    primaryLeft ? Math.ceil(primaryLeft / primaryPerDay) : 0,
    secondaryLeft ? Math.ceil(secondaryLeft / secondaryPerDay) : 0
  );
  if (!isFinite(days)) return { message: 'Set trains per day above 0 to reach this goal' };

  const trainsForPrimary = Math.ceil((primaryLeft - g.dp * days) / 50);
  const trainsForSecondary = Math.ceil((secondaryLeft - g.ds * days) / 25);
  const trains = Math.min(days * g.n, Math.max(0, trainsForPrimary, trainsForSecondary));
  return { days, trains };
}

// The work stats you should have once the goal is reached
function estimatedStats({ days, trains }) {
  const g = state.g;
  return {
    primary: g.cp + trains * 50 + g.dp * days,
    secondary: g.cs + trains * 25 + g.ds * days
  };
}

/* =====================================================
   4. Showing the results
   ===================================================== */

// Colors the last total: green when money is left over, red when it costs money.
// net is what you still have to pay, so below 0 means you make money.
function colorResult(list, net) {
  const amount = Math.round(net);
  list.lastElementChild.className = amount < 0 ? 'gain' : amount > 0 ? 'loss' : '';
}

const statName = key => [...pri.options].find(option => option.value == key).text;
const thirdStat = () => STATS.find(([key]) => key != pri.value && key != sec.value)[0];

let statsOpen = false;   // stays as the user left it while the totals refresh

// One summary row that opens to show all three stats
function createStatsRow(stats) {
  const valueOf = key => key == pri.value ? stats.primary : key == sec.value ? stats.secondary : state.g.co;
  const short = key => STATS.find(stat => stat[0] == key)[1];
  const line = (tag, label, value, className = '') => {
    const element = create(tag, { className });
    element.append(create('span', { textContent: label }), create('b', { textContent: value }));
    return element;
  };

  const headline = [pri.value, sec.value].map(key => `${short(key)} : ${wholeNumber(valueOf(key))}`).join(', ');
  const total = STATS.reduce((sum, [key]) => sum + valueOf(key), 0);

  const details = create('details', { className: 'stats', open: statsOpen });
  details.ontoggle = () => { statsOpen = details.open; };
  details.append(
    line('summary', 'Estimated work stats', headline),
    ...STATS.map(([key]) => line('p', statName(key), wholeNumber(valueOf(key)))),
    line('p', 'Total', wholeNumber(total), 'total'));
  return details;
}

// "Summary for the whole goal"
function showSummary(plan) {
  if (plan.message) return showTotals(sum, [[plan.message, '']]);

  const trainCost = plan.trains * state.g.price;
  const income = totalIncome(state.rows, plan.days);
  const outcome = totalOutcome(state.costs, plan.days);
  const net = trainCost + outcome - income;
  const stats = estimatedStats(plan);

  showTotals(sum, [
    ['Days to reach goal', wholeNumber(plan.days)],
    ['Trains needed', wholeNumber(plan.trains)],
    ['Estimated work stats', ''],
    ['Train cost', money(trainCost)],
    ['Outcome over those days', money(outcome)],
    ['Income over those days', money(income)],
    [net < 0 ? 'Left over' : 'Final cost', money(Math.abs(net))]
  ]);
  sum.children[2].replaceWith(createStatsRow(stats));
  colorResult(sum, net);
}

// The quantity shown in the income breakdown (null = none)
function incomeQuantity(line, days) {
  if (line.type == 'job') return line.cost > 0 ? line.stars / line.cost * days : 0;
  if (line.type == 'travel') return line.qty * line.trips * days;
  if (line.type == 'market') return line.qty * timesPaid(line, days);
  if (line.type == 'war') return timesPaid(line, days);
  return null;
}

// "Cost over a period" / "Budget over a period"
function showPeriod(plan) {
  const isBudget = state.tab == 'budget';
  const wholeGoal = period.value == 'all';
  const goalPlan = !isBudget && !plan.message ? plan : null;
  const lines = activeTab();

  customwrap.hidden = period.value != 'custom';

  let days = Number(period.value);
  if (wholeGoal) days = goalPlan ? goalPlan.days : 0;
  if (period.value == 'custom') days = Math.max(1, Math.floor(toNumber(custom.value) || 1));
  // Don't count past the day the goal is reached
  if (goalPlan) days = Math.min(days, goalPlan.days);

  let trains = days * state.g.n;
  if (goalPlan) trains = Math.min(trains, goalPlan.trains);

  showBreakdown(parts, counted(lines.rows).map(line => {
    const quantity = incomeQuantity(line, days);
    const times = quantity === null ? '' : ' ' + oneDecimal(quantity) + 'x';
    return (line.name || 'Unnamed') + times + ' = ' + money(earned(line, days));
  }), 'No income is counted.');

  showBreakdown(costparts, counted(lines.costs).map(line => {
    const quantity = oneDecimal(line.qty * timesPaid(line, days));
    return (line.name || 'Unnamed') + ' ' + quantity + 'x = ' + money(spent(line, days));
  }), 'No outcome is counted.');

  const income = totalIncome(lines.rows, days);
  const outcome = totalOutcome(lines.costs, days);

  if (isBudget) {
    const short = outcome - income;
    showTotals(psum, [
      ['Days counted', oneDecimal(days)],
      ['Income', money(income)],
      ['Outcome', money(outcome)],
      [short > 0 ? 'Short' : 'Left over', money(Math.abs(short))]
    ]);
    return colorResult(psum, short);
  }

  if (wholeGoal && !goalPlan) return showTotals(psum, [['Set a goal to see its total', '']]);

  const trainCost = trains * state.g.price;
  const net = trainCost + outcome - income;
  showTotals(psum, [
    ['Days counted', oneDecimal(days)],
    ['Trains', oneDecimal(trains)],
    ['Train cost', money(trainCost)],
    ['Outcome', money(outcome)],
    ['Income', money(income)],
    [net < 0 ? 'Left over' : 'Final cost', money(Math.abs(net))]
  ]);
  colorResult(psum, net);
}

// Save, then refresh every total. Called after any change.
function update() {
  save();
  const plan = planGoal();
  showSummary(plan);
  showPeriod(plan);
}

/* =====================================================
   5. Input fields
   ===================================================== */

// A labelled input bound to target[key]
function createField(target, key, text) {
  const isName = key == 'name';
  const isCount = COUNT_FIELDS.includes(key);
  const input = create('input', { type: isCount ? 'number' : 'text' });

  if (isCount) {
    input.min = 0;
    input.step = 'any';
    blockSigns(input);
  } else if (!isName) {
    input.inputMode = 'decimal';
  }
  input.value = isName || isCount ? target[key] : addCommas(target[key]);

  input.oninput = event => {
    if (!isName && !isCount) formatWhileTyping(input, event);
    target[key] = isName ? input.value : Math.max(0, toNumber(input.value));
    update();
  };

  const label = create('label');
  label.append(create('span', { textContent: text }), input);
  return label;
}

function createRecurrence(line) {
  const choices = line.type == 'war' ? WAR_RECURRENCES : RECURRENCES;
  const select = create('select');
  select.append(...choices.map(([value, textContent]) => create('option', { value, textContent })));
  select.value = line.every;
  select.onchange = () => {
    line.every = Number(select.value);
    update();
  };

  const label = create('label');
  label.append(create('span', { textContent: 'Recurrence' }), select);
  return label;
}

/* =====================================================
   6. Income and outcome lines
   ===================================================== */

// The column names above a group of lines
function createHeader(names) {
  const header = create('div', { className: 'item head' });
  header.style.setProperty('--n', names.length - 1);
  header.append(...['Count', ...names, ''].map(textContent => create('span', { textContent })));
  return header;
}

// One line: the Count checkbox, its fields and the Remove button
function createLine(lines, line, fields) {
  const row = create('div', { className: line.off ? 'item off' : 'item' });
  row.style.setProperty('--n', fields.length - 1);

  const checkbox = create('input', { type: 'checkbox', checked: !line.off });
  checkbox.onchange = () => {
    line.off = !checkbox.checked;
    row.classList.toggle('off', line.off);
    update();
  };
  const countLabel = create('label', { className: 'count' });
  countLabel.append(checkbox, create('span', { textContent: 'Count' }));

  const remove = create('button', { textContent: 'Remove' });
  remove.onclick = () => {
    lines.splice(lines.indexOf(line), 1);
    drawLines();
  };

  row.append(countLabel, ...fields, remove);
  return row;
}

// Each income type has its own fields, so each gets its own header
function drawIncome(lines) {
  rows.replaceChildren(...Object.entries(INCOME_TYPES).flatMap(([type, settings]) => {
    const ofThisType = lines.filter(line => line.type == type);
    if (!ofThisType.length) return [];

    const repeats = 'every' in settings.defaults;
    const names = Object.values(settings.fields);
    if (repeats) names.push('Recurrence');

    return [createHeader(names), ...ofThisType.map(line => {
      const fields = Object.entries(settings.fields).map(([key, text]) => createField(line, key, text));
      if (repeats) fields.push(createRecurrence(line));
      return createLine(lines, line, fields);
    })];
  }));
}

function drawOutcome(lines) {
  const header = lines.length ? [createHeader(['Name', 'Unit price ($)', 'Qty', 'Recurrence'])] : [];
  costrows.replaceChildren(...header, ...lines.map(line => createLine(lines, line, [
    createField(line, 'name', 'Name'),
    createField(line, 'price', 'Unit price ($)'),
    createField(line, 'qty', 'Qty'),
    createRecurrence(line)
  ])));
}

function drawLines() {
  drawIncome(activeTab().rows);
  drawOutcome(activeTab().costs);
  update();
}

// The "Your stat goal" fields
function drawGoal() {
  showRecommendation();   // the selected stats may have changed
  goal.replaceChildren(...GOAL_GROUPS.flatMap(([title, fields], index) => {
    const stat = [pri.value, sec.value, thirdStat()][index];   // undefined for "Trains"
    const heading = stat ? title + ': ' + statName(stat) : title;

    const row = create('div', { className: 'line' });
    row.append(...Object.entries(fields).map(([key, text]) => createField(state.g, key, text)));
    return [create('h3', { textContent: heading }), row];
  }));
}

/* =====================================================
   7. Torn API
   ===================================================== */

let companies;

// The stats of a position, highest first
const rankGains = (position, names) => [
  [names[0], position.man_gain],
  [names[1], position.int_gain],
  [names[2], position.end_gain]
].sort((a, b) => b[1] - a[1]);

const byName = (a, b) => a.localeCompare(b);

function fillPositions() {
  const positions = Object.entries(companies[company.value]?.positions || {})
    .sort(([a], [b]) => byName(a, b));
  fillSelect(position, 'Choose a position', positions.map(([name, details]) => {
    const [main, second] = rankGains(details, ['Man', 'Int', 'End']);
    return [name, `${name} (Primary: ${main[0]}, Secondary: ${second[0]})`];
  }));
}

const GAIN_KEYS = { manual_labor: 'man_gain', intelligence: 'int_gain', endurance: 'end_gain' };

// The jobs that give the most in the two selected stats together.
// The primary stat must be the larger of the two gains.
function bestJobs() {
  const jobs = Object.values(companies).flatMap(c =>
    Object.entries(c.positions || {}).map(([role, details]) => ({
      company: c.name,
      role,
      primary: details[GAIN_KEYS[pri.value]],
      secondary: details[GAIN_KEYS[sec.value]]
    })));

  const fitting = jobs.filter(job => job.primary > 0 && job.primary >= job.secondary);
  fitting.sort((a, b) => b.primary + b.secondary - (a.primary + a.secondary) ||
    b.primary - a.primary || byName(a.company, b.company) || byName(a.role, b.role));

  const top = fitting[0];
  return fitting.filter(job => job.primary == top.primary && job.secondary == top.secondary);
}

// The recommendation under the API key
function showRecommendation() {
  if (!companies) return best.replaceChildren('Load your stats to see the recommended job.');
  if (pri.value == sec.value) return best.replaceChildren('Pick two different stats to see the recommended job.');

  const [job, ...others] = bestJobs();
  if (!job) return best.replaceChildren('No job found for these stats.');

  const more = others.slice(0, 3).map(other => `${other.company} (${other.role})`).join(', ');
  const rest = others.length > 3 ? ` and ${others.length - 3} more` : '';

  best.replaceChildren(
    'Recommended job: ',
    create('strong', { textContent: `${job.company}, ${job.role}` }),
    `. Daily gain: ${statName(pri.value)} +${job.primary}, ${statName(sec.value)} +${job.secondary}.`,
    others.length ? ` Just as good: ${more}${rest}.` : '');
}

async function loadJobs(key) {
  if (companies) return;
  try {
    const data = await askTorn('torn', 'companies', key);
    if (!data.companies) {
      const reason = data.error ? ': ' + data.error.error : '';
      jobnote.textContent = `Could not load the job list${reason}. Enter daily gains by hand.`;
      return;
    }
    companies = data.companies;
    fillSelect(company, 'Choose a company type', Object.entries(companies)
      .map(([id, c]) => [id, c.name])
      .sort((a, b) => byName(a[1], b[1])));
    fillPositions();
    showRecommendation();

    // Restore the job picked last time
    try {
      const savedJob = JSON.parse(localStorage.getItem(JOB_KEY));
      if (savedJob) {
        company.value = savedJob[0];
        fillPositions();
        position.value = savedJob[1];
      }
    } catch (e) {}
  } catch (e) {
    jobnote.textContent = 'Could not load the job list. Enter daily gains by hand.';
  }
}

async function loadStats() {
  const key = apikey.value.trim();
  if (!key) {
    status.textContent = 'Enter your API key first.';
    return;
  }
  status.textContent = 'Loading your stats…';
  loadJobs(key);

  try {
    const data = await askTorn('user', 'workstats', key);
    if (data.error) {
      status.textContent = 'Torn refused the request: ' + data.error.error;
      return;
    }
    if (!Number.isFinite(data[pri.value]) || !Number.isFinite(data[sec.value])) {
      status.textContent = 'Torn’s reply had no work stats. Enter them by hand.';
      return;
    }
    state.g.cp = data[pri.value];
    state.g.cs = data[sec.value];
    state.g.co = Number(data[thirdStat()]) || 0;
    drawGoal();
    update();
    status.textContent = 'Stats loaded.';
    try { localStorage.setItem(API_KEY, JSON.stringify([key, pri.value, sec.value])); } catch (e) {}
  } catch (e) {
    status.textContent = 'Could not reach Torn from this page. Loading works from your own hosted copy, such as on Netlify.';
  }
}

// Removes the daily gains filled in by a job position
function clearGains() {
  state.g.dp = state.g.ds = 0;
  try { localStorage.removeItem(JOB_KEY); } catch (e) {}
  drawGoal();
  update();
}

/* =====================================================
   8. Tabs and reset
   ===================================================== */

function showTab(name) {
  const isBudget = name == 'budget';
  cancelReset();
  state.tab = name;

  title.textContent = document.title = isBudget ? 'Torn Budget Calculator' : 'Torn Train Goal Calculator';
  tabbudget.ariaPressed = String(isBudget);
  tabtrain.ariaPressed = String(!isBudget);
  document.querySelectorAll('.trainonly').forEach(section => section.hidden = isBudget);
  inchead.textContent = isBudget ? 'Income' : 'Income to offset the cost';
  periodhead.textContent = isBudget ? 'Budget over a period' : 'Cost over a period';

  // A budget has no goal, so no "Whole goal" period
  wholeopt.hidden = wholeopt.disabled = isBudget;
  if (isBudget && period.value == 'all') period.value = '30';

  drawLines();
}

// The first click arms the button; a second one within 4 seconds resets the open tab
let resetTimer = 0;

function cancelReset() {
  clearTimeout(resetTimer);
  resetTimer = 0;
  reset.textContent = 'Reset tab';
  reset.classList.remove('armed');
}

function resetTab() {
  period.value = '1';
  custom.value = '14';

  if (state.tab == 'budget') {
    state.budget = { rows: [], costs: [] };
  } else {
    // The saved API key is kept: "Forget key" removes it
    state.g = { ...GOAL_DEFAULTS };
    state.rows = [];
    state.costs = [];
    pri.value = 'manual_labor';
    sec.value = 'intelligence';
    if (companies) {
      company.value = '';
      fillPositions();
    }
    clearGains();
  }
  showTab(state.tab);
}

/* =====================================================
   9. Events
   ===================================================== */

tabbudget.onclick = () => showTab('budget');
tabtrain.onclick = () => showTab('train');

reset.onclick = () => {
  if (!resetTimer) {
    reset.textContent = 'Click again to reset';
    reset.classList.add('armed');
    resetTimer = setTimeout(cancelReset, 4000);
    return;
  }
  cancelReset();
  resetTab();
};

add.onclick = () => {
  activeTab().rows.push({ type: type.value, ...INCOME_TYPES[type.value].defaults });
  drawLines();
};
addcost.onclick = () => {
  activeTab().costs.push({ name: '', price: 0, qty: 1, every: 1 });
  drawLines();
};

period.onchange = update;
custom.oninput = update;
blockSigns(custom);

load.onclick = loadStats;
forget.onclick = () => {
  try { localStorage.removeItem(API_KEY); } catch (e) {}
  apikey.value = '';
  status.textContent = 'Key removed from this browser.';
};
pri.onchange = sec.onchange = () => {
  drawGoal();
  if (apikey.value) loadStats();
};

company.onchange = () => {
  fillPositions();
  clearGains();
};
position.onchange = () => {
  const details = companies[company.value]?.positions[position.value];
  if (!details) {
    clearGains();
    return;
  }
  const [main, second] = rankGains(details, ['manual_labor', 'intelligence', 'endurance']);
  pri.value = main[0];
  sec.value = second[0];
  state.g.dp = main[1];
  state.g.ds = second[1];
  try { localStorage.setItem(JOB_KEY, JSON.stringify([company.value, position.value])); } catch (e) {}
  drawGoal();
  update();
  loadStats();
};

/* =====================================================
   10. Start
   ===================================================== */

drawGoal();

// Load stats right away when a key was saved
try {
  const savedKey = JSON.parse(localStorage.getItem(API_KEY));
  if (savedKey) {
    [apikey.value, pri.value, sec.value] = savedKey;
    loadStats();
  }
} catch (e) {}

showTab('budget');
