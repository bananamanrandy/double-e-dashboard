# Double E dashboard

Private page for Josh Dees, Double E Investment Properties LLC (dba North Texas Homebuyers). GitHub Pages serves this folder from `main`. There is no server.

The password gate is unchanged. The browser still derives a key with PBKDF2-SHA256 and decrypts `payload.enc.json` (AES-GCM). Remembered devices keep that key in `localStorage` under `dee_k1`. Do not replace `payload.enc.json` unless you encrypt it with the same password. The password is not stored in this repo.

After the gate opens, the page decrypts `data.enc.json` with that same key and shows only what Josh has to act on: Waiting on Josh, Leads, each deal's next step, and the Call List. It ignores `updates`, `callsIntro`, `tony`, and `pulls` when those keys are present. A remembered device uses the stored `dee_k1` key for both files.

Pipeline: RECORD means no contact yet. PROSPECT means contacted, with no positive reply. LEAD means they said yes and are interested in selling. A LEAD becomes a DEAL once the seller signs.

## How to update

Edit the dashboard as a local plaintext JSON file. Never commit that file. `data.json` and `*.plain.json` are gitignored.

From the repo root, with `payload.enc.json` in this folder:

```
DEE_DASH_PASSWORD=... node scripts/encrypt-data.mjs <plaintext.json>
```

The script checks the password by decrypting `payload.enc.json` (PBKDF2-SHA256, that file's salt and iteration count, AES-GCM). A wrong password prints `wrong password`, exits non-zero, and writes nothing. A good password writes `data.enc.json` in the same envelope, with a new random IV each run. Commit `data.enc.json` only.

`updated` is the timestamp shown at the top, including the `CT` zone label.

Each list item is short: `title`, then `detail` (one or two lines). Optional `date`, `href` (http or https only), and `link` (the link label). Leave a list as `[]` and the page shows "Nothing yet".

| Field | What it is |
| --- | --- |
| `updates` | Company updates. |
| `waiting` | Questions for Josh. This section's anchor is `#waiting`. |
| `callsIntro` | Optional line. The page does not show it. |
| `calls` | Who to call. `title` is the address, `detail` is why it's distressed, `name` and `phone` only when you have them, `status` when you have one. Optional `stage` is `RECORD` or `PROSPECT`, shown as a tag. Rendered only after the gate opens. |
| `tony` | One email summary per item. `title` is the subject, `date` is the date. |
| `pulls` | Lead pulls. One object per chip, in the order they should appear. |
| `leads` | Sellers who said yes. `owner`, `address`, `temp` (`HOT`, `WARM`, or `COLD`; blank shows "not set"), `status` (`NEW LEAD`, `APPOINTMENT-RECON`, or `CONTRACT`, shown as a tag), `next`, and `phone` only when you have it. A blank owner shows as an em dash. This section's anchor is `#leads`. |
| `deals` | One deal per item. `next` is the next step. The page shows that next step with the deal title. Optional `stage` is `DISPO`, `TITLE WORK`, `C2C`, or `CLOSED`, shown as a tag. |

Waiting items, leads, deals, and call rows may include an optional `id`. Checked-off items are stored on this device as those ids only. With no `id`, the page hashes the section name plus the title, or the address when there is no title (the call row's title is the address), so a rewrite that keeps the same title or address stays checked off.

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
