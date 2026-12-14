# Professor Pappy

Learning adventures for Adaya and Selah, guided by Professor Pappy the owl.

- **App:** React + Vite + Tailwind, hosted free on Cloudflare Workers (static assets).
- **Server bits:** a Cloudflare Worker in `worker/` (handles `/api/*`), data in Cloudflare D1.
- **Lessons:** pre-written JSON modules in `library/`.

## Deploying
Cloudflare Workers Builds deploys this repo on every push to `main`:
- Build command: `npm run build` · Deploy command: `npx wrangler deploy`
- `wrangler.toml` sets the static files (`dist/`), the API worker and the D1 binding.
