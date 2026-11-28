# Isolated Sales browser verification

This harness runs on localhost:8091 with a disposable, in-memory PGlite API on localhost:8092. It never connects to the shared application database. Only this test Vite configuration replaces auth, RPC and database imports; the application route tree never imports the harness.

Start from the project root in two terminals:

```sh
bun tests/sales-harness/server.ts
bunx vite --config tests/sales-harness/vite.config.ts
```

Run `python3 tests/browser/sales_flow.py` against a fresh API process. Then run `sales_mobile_public.py`; its localhost:8080 checks are signed-out reads and unauthorized RPC denials only. Restart the API with fresh fixtures before `sales_errors_accessibility.py`. Screenshots and CSV evidence go under `/tmp/browser/sales-audit/`.

Stop the API with SIGTERM; it closes and removes all disposable fixture data. Do not connect this API to a deployed site or import its aliases into the main Vite configuration.
