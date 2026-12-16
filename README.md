# Grant Radar

[Browse the funding list](https://chikuang.github.io/grant-radar-public/) · [Personal website mirror](https://chikuang.github.io/grant-radar/)

The green **Ongoing & watchlist** section includes upcoming and rolling opportunities plus undated entries marked for confirmation. The rose **Past due & closed** section keeps expired calls and confirmed closures separate, even when sorting or searching. Use `#ongoing` and `#past-due` for direct links. Last Update is the build date in New York. Each programme retains its own source review date.

Both addresses serve the same public list of grants, fellowships, research awards and computing resources. Search by funder, programme or topic. Filter by deadline status, topic, support type and audience. Select a heading to sort, a programme title to visit the official page or the row arrow for eligibility, award terms and timing. A link ending in `#grant=PROGRAM_ID` opens the corresponding row.

Dates with a known time zone use the funder's local clock. Dates without a verified time remain visible through the indicated day. For institution-local deadlines, check the time zone of the submitting institution. Review batches, paused programmes and routes requiring an inquiry do not receive artificial deadlines.

## Privacy

The list does not require a login, profile, cookies, API keys or browser storage. Search and filters run on the device. The entry point does not read, change or publish any previous workspace data. Legacy workspace modules remain outside the published app. Outbound links open the official provider's website.

## Development and publication

Use Node.js 22.13 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
```

The list uses `main.tsx`, `app/list.css`, `lib/list.ts` and the independent public directory in `lib/catalog.ts`. Update programme facts from official sources. Keep each optional short `amountLabel` consistent with the full `amount`. Update verification dates only for substantive checks. Preserve stable IDs. Never include profiles, personal research-fit explanations, campus shortlists, notes, exports, credentials or backend files.

Commit the source and generated `docs/` together. GitHub Pages serves `main:/docs`. The same relative-path build supplies the personal website's `static/grant-radar/` and the generated site's `grant-radar/`. Copy the generated index, referenced assets, `funders/` directory, favicon and mascot. Keep the list public and read-only on both URLs.

## Funder logos

The list reads local files in `public/funders/`. Add verified logo files there, register exact catalogue labels in `lib/funders.ts` and record sources in [FUNDER_LOGOS.md](FUNDER_LOGOS.md). Unknown funders and unavailable images show only the funder name.

## License and attribution

Original application code is available under the MIT license. Third-party dependencies retain their licenses. See `THIRD_PARTY_NOTICES.md`. Funding-program names and linked content belong to their respective providers. This independent tool is not endorsed by any funder.
