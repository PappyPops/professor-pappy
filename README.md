# Professor Pappy

Learning adventures for Adaya and Selah, guided by Professor Pappy the owl.

- **App:** React + Vite + Tailwind, hosted free on Cloudflare Pages.
- **Server bits:** Cloudflare Pages Functions in `functions/`, data in Cloudflare D1.
- **Lessons:** pre-written JSON modules in `library/`.

## Deploying
Cloudflare Pages builds this repo on every push to `main`:
- Framework preset: Vite · Build command: `npm run build` · Output directory: `dist`
- The D1 database binding comes from `wrangler.toml`.
