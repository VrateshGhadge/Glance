# Glance Part 4 visual verification

The source is [design/Main.dc.html](design/Main.dc.html). The implementation is the [local Glance dashboard](http://127.0.0.1:5173/), started with the root development command.

## Comparison

The in-app browser captured both pages in the default dark theme, with all services, the full dataset range, the request-volume chart, and collapsed data quality. Desktop captures used a 1440 × 1100 CSS-pixel viewport at 1× density. Full-page captures covered the table and data quality panel. Matched 1290 × 770 crops starting at (75, 20) captured the header, cards, insights, and plot after corrections. The browser captures appear together in the visual verification tool results.

| Surface | Result |
| --- | --- |
| Typography | Bundled Inter and JetBrains Mono match the reference hierarchy and numerals. |
| Layout | Content width, control row, three-column overview, insight panel, plot, table, and disclosure follow the reference. The desktop chart retains its 240 px plot height. |
| Color | Both palettes use the original background, panel, border, text, and alert colors. |
| Assets | Reused source theme icons. Recharts renders the chart and sparklines from API data with matching bar widths, muted fills, and a dashed average line. |
| Copy and data | Overview values match the API. Insight copy describes the API's immediately preceding seven-day baseline. Daily latency uses the API's mean of available daily p95 observations. Missing metrics display as unavailable. |

The first comparison exposed a 32 px inset from the reference on each desktop side, narrow chart bars, a missing bottom-axis label, an extra gap above data quality, and a fallback square for the theme icon. The final desktop comparison confirmed the corrected content bounds, plot spacing and labels, section gaps, and original icons. Recharts also received initial dimensions to avoid measurement warnings on first render.

At 390 × 844 CSS pixels the filters wrap, cards stack, and the table scrolls inside its panel. The document has no horizontal overflow. Light and dark themes were tested.

## Interaction checks

- Verified service selection, case-insensitive search, combined filters, inclusive dates, reset, and an empty view.
- Verified the search insight and its Inspect action. Verified ascending and descending request sorting and the data quality disclosure.
- Switched chart metrics and opened a daily tooltip with the keyboard. The October 9 search result shows 248 ms and unavailable cost as returned by the API.
- Verified loading, an intentional HTTP 503, and successful Retry against the production build.
- The final development session and the recovered production session reported no browser console errors or warnings. The TypeScript build and 14 backend tests passed.

final result: passed
