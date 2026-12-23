# Contributing

Use Node.js 22 or newer. Run `npm ci --ignore-scripts`, `npm run check` and `npm test`.
Changes must preserve native DSH authentication, Host/Origin checks, peer IPs and listener cleanup.
Do not commit real tokens, cookies, logs or machine-specific paths. Use synthetic credentials in tests.
The listener uses a private DSH API: confirm compatibility before expanding `engines.dsh`.
