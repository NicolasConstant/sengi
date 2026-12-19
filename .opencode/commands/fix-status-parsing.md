---
description: Fix status-content HTML parsing for a problematic status (write anonymized test, fix the parser, validate)
---

The following Mastodon status content is breaking Sengi's status-content parsing:

```html
$ARGUMENTS
```

Perform the full parsing-fix workflow, exactly as follows. **Never write the raw content above, or any close paraphrase of its prose, into any file in this repository — including scratch files.**

## 1. Reproduce

The display parser is `DatabindedTextComponent` in `src/app/components/stream/status/databinded-text/databinded-text.component.ts` (parsing entry point is the `text` setter; helpers are `processUser`, `processHashtag`, `processLink`). Its tests live in the adjacent `databinded-text.component.spec.ts`.

- Create a temporary scratch spec (e.g. `repro.spec.ts` next to the component) that sets `component.text` to the raw content and asserts `expect(component.processedText()).toBe('DELIBERATE-MISMATCH')` so the failure output prints the actual processed HTML (the test reporter swallows `console.log`).
- Run it: `npx ng test --include='**/databinded-text/repro.spec.ts' --watch=false`
- Identify what is corrupted (doubled `@`, duplicated domain, wrong title/class, dropped or mangled text, swallowed `<i>`/quotes, etc.) and which branch produced it. If the corruption is actually in a different parser path (e.g. `CreateStatusComponent.tranformHtmlRepliesToReplies` for replies, `ToolsService.checkContentWarning`), trace the flow first and confirm before editing anything.

## 2. Anonymize the test data

Build the permanent test sample from the raw content with the same HTML structure but fully anonymized data:

- Replace usernames with neutral names (`testaccount`), instances with `example.social` / `example.com` / `domain.name`, hashtags and URLs likewise.
- **Replace the prose with completely unrelated text so the original intent, topic, sentiment and sentence structure are no longer recognizable.**
- Preserve exactly, because they exercise the parser: the anchor structure (`href` format, `class`, `rel`, `target` attributes), any `<span class="h-card">` / `<span>` wrappers, double-quoted words, apostrophes, double spaces after sentences, inline tags such as `<i>`/`<b>`, parentheses, and the surrounding `<p>` / `<br>` wrappers.
- The anonymized sample must keep the same HTML shape, but be as short as possible: trim filler prose and keep only the structural markup that exercises the parser (a couple of short paragraphs beat full-length statuses). The only length that matters is staying above the 600-char collapse threshold, and only when the tested behavior depends on it.

## 3. Add the permanent test

Add a test to `databinded-text.component.spec.ts` following the existing style (`component.text = sample; expect(component.processedText()).toContain(...)`). Name it after the detected format and server flavor (e.g. `should parse remote mention with full handle as anchor text - Mastodon`). Assert:

- the rebuilt `<a>` (href, generated class, `title="@user@domain"`, anchor text without duplication),
- the surrounding text fragments survived,
- negative guards (`not.toContain`) against the exact corruption observed in step 1 (e.g. `'@@testaccount'`, a doubled domain in the handle).

## 4. Fix the parser

Fix the parsing code minimally, staying consistent with the existing string-sniffing branch style in `processUser` / `processHashtag` / `processLink` (each branch carries a short server-flavor comment like `//Misskey` / `//GNU social`). Order branch checks so existing branches and their tests keep passing — run the spec after the change. Do not alter existing test expectations for other server flavors.

## 5. Validate

- `npx ng test --include='**/databinded-text.component.spec.ts' --watch=false` — all parsing tests pass.
- `npm run test-nowatch` — full suite green.
- Delete the scratch `repro.spec.ts`.
- Review `git diff`: it must contain no trace of the original user data or intent.
