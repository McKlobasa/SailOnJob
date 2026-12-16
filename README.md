# Open water

A relaxing 3D sailing simulator that runs in the browser: realistic wind and sea, three boats (cruiser, J-class, aluminium explorer), four waters including the mythic Odyssey route.

- `public/index.html` – the complete site; Cloudflare serves the `public` folder (see `wrangler.jsonc`), no build step needed
- `src/` – the source parts; `src/build.sh` concatenates them into `index.html`
