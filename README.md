# TrackBase

A shared React collection for Polytrack maps and profiles, stored in JSONBin.

## JSONBin setup

1. Create a JSONBin account and create a bin.
2. Set the initial bin JSON to:

```json
{
  "maps": [],
  "profiles": []
}
```

3. Copy the Bin ID.
4. Create a write-capable Access Key that is permitted to read and update the bin. Do not use a Master Key in the React app.
5. Copy `.env.example` to `.env.local` and configure:

```text
VITE_JSONBIN_BIN_ID=your_bin_id
VITE_JSONBIN_ACCESS_KEY=your_access_key
```

Vite variables beginning with `VITE_` are bundled into browser JavaScript and are public. A frontend Access Key cannot provide secure authorization: visitors can extract it and may modify or delete the bin. JSONBin alone cannot provide protected public writes or per-user permissions. For spam-proof moderation, use a small server-side endpoint on Vercel and keep privileged credentials server-only.

## Vercel

Add these project environment variables:

- `VITE_JSONBIN_BIN_ID`
- `VITE_JSONBIN_ACCESS_KEY`

Redeploy after changing environment variables.

## Development

```bash
npm install
npm run dev
```

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
