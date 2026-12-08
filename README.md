# Double E dashboard

Private page for Josh Dees, Double E Investment Properties LLC (dba North Texas Homebuyers). GitHub Pages serves this folder from `main`. There is no server.

The password gate is unchanged. The browser still derives a key with PBKDF2-SHA256 and decrypts `payload.enc.json` (AES-GCM). Remembered devices keep that key in `localStorage` under `dee_k1`. Do not replace `payload.enc.json` unless you encrypt it with the same password. The password is not stored in this repo.

After the gate opens, the page fetches `data.json` and shows only what Josh has to act on: Waiting on Josh, each deal's next step, and the Call List. It ignores `updates`, `callsIntro`, `tony`, and `pulls` when those keys are present. A refresh is an edit to `data.json` only.

## data.json

`updated` is the timestamp shown at the top, including the `CT` zone label.

Each list item is short: `title`, then `detail` (one or two lines). Optional `date`, `href` (http or https only), and `link` (the link label). Leave a list as `[]` and the page shows "Nothing yet".

| Field | What it is |
| --- | --- |
| `updates` | Company updates. |
| `waiting` | Questions for Josh. This section's anchor is `#waiting`. |
| `callsIntro` | Optional line. The page does not show it. |
| `calls` | Who to call. `title` is the address, `detail` is why it's distressed, `name` and `phone` only when you have them, `status` when you have one. Rendered only after the gate opens. |
| `tony` | One email summary per item. `title` is the subject, `date` is the date. |
| `pulls` | Lead pulls. One object per chip, in the order they should appear. |
| `deals` | One deal per item. `next` is the next step. The page shows that next step with the deal title. |

Waiting items, deals, and call rows may include an optional `id`. Checked-off items are stored on this device as those ids only. With no `id`, the page hashes the section name plus the title (the call row's title is the address), so a rewrite that keeps the same title stays checked off.

A pull object:

| Field | What it is |
| --- | --- |
| `id` | Chip id. Use `foreclosures`, `probate`, `permits`, `green-pools`, `estate-sales`, or `other`. |
| `label` | Chip and heading text. |
| `count` | Number, when the count is known. Otherwise omit it. |
| `countLabel` | Short count text when there is no single number, such as `part of the 147`. |
| `status` | `HOLD`, `vetted`, or `loaded`. |
| `source` | Bot or person the pull came from. |
| `items` | Short lines inside the collapsible list. `title`, optional `detail`. `[]` shows "Nothing yet". |
