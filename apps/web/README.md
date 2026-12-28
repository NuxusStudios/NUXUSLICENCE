# Polis Pass marketing website

A standalone, framework-free consumer site for Polis Pass — where residents learn
about the app and get it. No build step: it's static HTML + one stylesheet block +
image assets, so it deploys anywhere.

## Structure

- `index.html` — the whole page (inline CSS, self-contained).
- `privacy.html`, `terms.html`, `support.html` (and `-fr` versions) with `page.css` — drafts for the
  test version. Before launch: legal review, the operator's name, a support address.
- `assets/` — app screenshots used as the phone previews.

## Run locally

Any static server, e.g.:

```bash
cd apps/web && python3 -m http.server 8090
# open http://localhost:8090
```

## Deploy

Point any static host at this folder (`apps/web`):

- **Netlify / Vercel / Cloudflare Pages** — set the project/publish directory to `apps/web`, no build command.
- **GitHub Pages** — publish the folder, or copy its contents to the Pages branch.
- Custom domain (e.g. `polispass.com`) — add it in the host's domain settings.

## Notes

- The App Store / Google Play buttons are marked **Soon** — the apps aren't
  published yet. There is no public demo, so the buttons lead to the screens on the page.
- The footer carries the prototype disclaimer (not affiliated with the
  Government of Ontario; screens use demo data). Keep it until the product ships.
- Bilingual: `index.html` (English) and `fr.html` (French), with a language switch
  in the nav and footer of each. Both share `assets/`. Keep the two in sync when
  editing copy.
