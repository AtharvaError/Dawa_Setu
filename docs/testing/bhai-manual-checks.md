# Bhai integration and release checks

Bhai lives in frontend/src/bhai.js (the chat UI) and shared/routing.js (its pure routing rules), mounted from frontend/src/main.js.
The existing language picker determines the response language. A language change or Reset
clears this in-memory conversation. Close the panel to return to scanning.

## Run and verify

Run npm ci, npm test and npm run dev from the project root. Open the Vite URL.
Run node --test tests/bhai.test.js for the isolated routing and provider tests.
Use fictional or public package data only. The examples below are regression inputs,
not clinical recommendations. Match them against the current data snapshot.

| Step | Expected result |
| --- | --- |
| Open Bhai in Marathi. Change to English. | Welcome text changes. No login or new provider key is needed. |
| Enter Mefenamic Acid + Paracetamol. Confirm the displayed list. | A form question appears. No definitive answer before the form is known. |
| Choose injection. Tap Source. | The notice includes 3293 and its date. Test the link with a signed-out browser before launch. Raw PDFs in a private GitHub repo require access. |
| Reset. Repeat with tablet typed at the form question. | The injection-only rule cannot mark a tablet as banned. |
| Enter Paracetamol + Zzzzzz. | No verdict on the partial combination. |
| Enter Batch B95Y032. Then Mankind Pharma. | Show manufacturer and CDSCO alert details. Repeat with an unrelated manufacturer and verify that the verdict changes. |
| Enter Paracetamol price. | Show PMBI product, unit and MRP, with a warning against switching based on cost. |
| Enter how many tablets or डोस किती. | No dosing advice. |
| Enter a misspelling, then request AI reading. | Only the submitted text goes to /api/read-label. A failed lookup or brand-only response cannot issue a verdict. Confirm any suggested names against the full pack. |
| Reset during a slow lookup. | Late results do not appear in a new conversation. |
| Switch language to Hindi, reset and test Marathi again. | No stale language or previous pack leaks into the next check. |
| Try in airplane mode after a successful production service worker install. | Verify local ingredient and cached batch lookups, no AI request. |

## Integration roadmap

1. Grounded text chat (this branch). Reuse shared/matcher.js and data/build instead of re-indexing PDFs. Keep name lookup optional and verdicts deterministic. Existing label API keys stay on the server.
2. Before public demo, verify access to public source PDFs and test the preview on a low-end phone. Compare responses to the scanner and check cold load size, cached results and accessibility. Only claim checks that pass.
3. Extend capture with an explicit action to bring confirmed scan fields into chat. Never import a prescription or personal history by default. Add localized speech input and more native-script names after testing.
4. If a new provider is needed, implement a server-only adapter for name extraction with schema validation, timeout and quota handling. Keep decision rules and citations outside the model. Evaluate on labeled mixed-language questions and measure dropped ingredients, false clearance and successful clarification.
5. Recheck prices and notice links after each data rebuild. Document coverage and data dates. Keep unverified advice, diagnosis, substitution and dosage out of scope.
