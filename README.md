# [My Torn Tools](https://bronom.github.io/Torn-Tools)

Small browser tools for [Torn](https://www.torn.com). Plain HTML, CSS and JavaScript: there is nothing to install or build, and no server.

This is an unofficial project, not affiliated with Torn.

## Files

| File | What it is |
|---|---|
| `index.html` | Homepage: lists the tools and other projects |
| `budget.html` | Torn Budget Calculator |
| `styles.css` | Styles shared by every page |
| `common.js` | JavaScript helpers any tool can use |
| `budget.js` | JavaScript of the calculator |
| `merger.html` | Christmas Town Finds Merger |
| `merger.js` | JavaScript of the merger |

Keep these names. The pages link to each other with them.

## Torn Budget Calculator

The calculator opens on the **Budget** tab. Each tab has its own income and outcome lines.

### Budget tab

Add income and outcome lines, then pick a period: per day, per week, per 2 weeks, per month (30 days) or a custom number of days.

### Train goal tab

Enter your current and target work stats, the trains you buy per day and the price per train. The page shows the days and trains needed, the train cost and the final cost after income and outcome.

A train counts as 50 primary and 25 secondary stat points, plus any daily job gain.

### Income types

| Type | Amount |
|---|---|
| Job point item | company stars ÷ points per item × sale price, every day |
| Travel items | profit per item × items per trip × trips per day, every day |
| Item sales | sale price × quantity, on the recurrence you pick |
| Ranked war | payout per war, on the recurrence you pick |
| Other | amount, on the recurrence you pick |

An outcome line is unit price × quantity, on its recurrence.

### How recurrence is counted

- Recurring amounts are spread evenly by day. A 14,000,000 amount every 2 weeks counts as 1,000,000 per day.
- A month is 30 days.
- **2 weeks on, 1 week break** (ranked war) is averaged as 2 wars every 21 days.
- **One time** amounts count in full in every period, including per day.

### Other controls

- **Count** checkbox: leaves a line out of the totals without deleting it.
- **Reset tab**: click twice to clear the open tab. There is no undo.

## Christmas Town Finds Merger

Paste one finds string, or two to merge and compare them. The page shows each item with its value, a summary and the merged JSON.

The finds and prices come from the [Christmas Town Helper script](https://www.torn.com/forums.php#/p=threads&f=67&t=16201589&b=0&a=0) by Hardy [2131687]. Item prices are downloaded from the same Google Apps Script address the helper uses, and kept for 4 hours. If that fails, paste the contents of `ct.json` under **Item prices**. No API key is needed.

## Torn API key

The key is optional. It fills in your work stats and the list of companies and positions on the Train goal tab. You can type the numbers by hand instead.

| | |
|---|---|
| Key access level | Limited Access |
| What is read | Your work stats, and Torn's list of companies and positions |
| Where the key is sent | `api.torn.com` only |
| Where the key and your entries are saved | In your own browser (`localStorage`) |

Click **Forget key** to remove the key, especially on a shared computer.

**Never put your own API key in these files.**

## Run it on your computer

Download all the `.html`, `.js` and `.css` files into the same folder and open `index.html` in a browser.

## Publish it

### Cloudflare Pages (works with a private repository)

1. Push these files to a GitHub repository.
2. In Cloudflare, go to **Workers & Pages**, create a **Pages** project and connect the repository.
3. Use branch `main`, no framework preset, an empty build command and output directory `/`.

Each commit to `main` is then published automatically.

### GitHub Pages

On the free plan the repository must be public. Go to **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

A published site can be opened by anyone who has its address, even when the repository is private.

## Add a tool

1. Put the new `.html` file next to `index.html`, with `<link rel="stylesheet" href="styles.css">` in its `<head>`. To use the shared helpers, add `<script src="common.js"></script>` before the tool's own script.
2. In `index.html`, under **Tools**, copy an `<li>…</li>` block and change the name, description and `href`.

## Add a project

In `index.html`, under **My Other Projects**, copy an `<li>…</li>` block, change the name and description, and set each link's `href`.

The icons available are `#icon-github` and `#icon-greasyfork`.

### AI Use

This is basicaly made by AI and i know.
The goal is to make tool for my personnal use without spending absurd amount of time and allowing people using them.

### Author

| | |
|---|---|
| GitHub username | `Bronom` |
| Torn name | `Bronom [3845283]` |

### License

This project is released for **personal and educational use only**.

You are free to:

* Use the project for personal purposes
* Modify the code
* Share improvements

Under the following conditions:

1. **No commercial use**
   This project may **not be sold**, bundled into commercial products, or used for any commercial activity.

2. **Attribution required**
   If you distribute or modify this project, you must **keep the original source reference** and credit the original author.

3. **Source must remain open**
   Any modified versions must **keep the source code publicly available**.
