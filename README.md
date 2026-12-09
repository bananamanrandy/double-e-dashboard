# Double E dashboard

Private page for Josh Dees, Double E Investment Properties LLC (dba North Texas Homebuyers). GitHub Pages serves this folder from `main`. There is no server.

The password gate is a screen. The browser still derives a key with PBKDF2-SHA256 and checks it by decrypting `payload.enc.json` (AES-GCM) before showing the page. Remembered devices keep that key in `localStorage` under `dee_k1`. Lock clears it. The password is not stored in this repo. Replace `payload.enc.json` only when it is encrypted with the same password. `data.json` is plain JSON. The Ideas Parking Lot (`ideas.js` / `ideas.enc.json`) still uses that gate-derived key.

After the gate opens, the page reads `data.json` and shows Waiting on Josh, Leads, each deal's next step, and the Call List. `updates`, `callsIntro`, `tony`, and `pulls` stay in the file for the sync and are not drawn on the page.

Pipeline: RECORD means no contact yet. PROSPECT means contacted, with no positive reply. LEAD means they said yes and are interested in selling. A LEAD becomes a DEAL once the seller signs.

## Updating the data

The page reads `data.json` (plain JSON). Any agent, including Dave's daily call-list sync, edits `data.json` directly and commits to `main`. No password or script is needed.

`updated` is the timestamp shown at the top, including the `CT` zone label. Leave a list as `[]` and the page shows "Nothing yet".

Checked-off rows are stored on this device under `dee_done` and key on each item's `id`. Ids must stay stable across edits. A changed id shows up unchecked.

| Key | What it is |
| --- | --- |
| `updated` | Timestamp string shown at the top. |
| `updates` | Company updates. Stored only. |
| `waiting` | Questions for Josh. Anchor `#waiting`. |
| `callsIntro` | Optional line above the call list. Stored only. |
| `calls` | Who to call. Anchor `#calls`. |
| `tony` | Email summaries. Stored only. |
| `pulls` | Lead pulls. Stored only. |
| `leads` | Sellers who said yes. Anchor `#leads`. |
| `deals` | One deal per item. Anchor `#deals`. |

`waiting` items: `id`, `title`, `detail`. Optional `date`, `href` (http or https only), and `link` (the link label).

`calls` items: `id`, `title` (the address), `detail` (why it is distressed), `name`, `phone` when you have it, and `status` when you have one. `stage` is `RECORD` or `PROSPECT`, shown as a tag.

`leads` items: `id`, `owner`, `address`, `temp` (`HOT`, `WARM`, or `COLD`; blank shows "not set"), `status` (`NEW LEAD`, `APPOINTMENT-RECON`, or `CONTRACT`, shown as a tag), `next`, and `phone` when you have it. A blank owner shows as an em dash.

`deals` items: `id`, `title`, and `next` (the next step; the page shows that next step with the deal title). `stage` is `DISPO`, `TITLE WORK`, `C2C`, or `CLOSED`, shown as a tag. A deal with no `next` is omitted.

`updates` and `tony` items, when present: `title` and `detail`. Optional `date`, `href`, and `link`. A `tony` item's `title` is the subject and `date` is the date.

`pulls` items, when present: `id` (`foreclosures`, `probate`, `permits`, `green-pools`, `estate-sales`, or `other`), `label`, optional `count`, optional `countLabel`, `status` (`HOLD`, `vetted`, or `loaded`), `source`, and `items` (`title`, optional `detail`).
