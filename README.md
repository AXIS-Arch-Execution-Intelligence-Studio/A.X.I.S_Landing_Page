# A.X.I.S. landing page

Vite + TypeScript, GSAP (ScrollTrigger, SplitText, DrawSVG), Lenis smooth scroll, Supabase waitlist.
Dark theme by default, light theme on toggle (choice is remembered).

```bash
npm install
npm run dev        # http://localhost:5174
npm run build      # typecheck + production build into dist/
npm run preview
```

## Waitlist (Supabase)

1. Create a Supabase project.
2. Open **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql), run it.
3. Copy `.env.example` to `.env` and fill in the two values from **Project Settings → API**:

   ```
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key (or the legacy anon key as VITE_SUPABASE_ANON_KEY)>
   ```
4. Restart `npm run dev`. Submit an email, then check **Table Editor → waitlist**.

How it is locked down: the `waitlist` table has RLS enabled and no policies, and all table
privileges are revoked from `anon`/`authenticated`. The browser can only call the
`join_waitlist(email, source)` function, which validates and lower-cases the address and
inserts it. It answers the same for new and existing emails, so it can't be used to check who
is on the list. The anon key is safe to ship in the bundle.

Without the env vars: `npm run dev` simulates a successful signup (and logs a warning) so you
can work on the UI. A production build without them shows an honest error instead of
pretending to save.

Spam: a hidden honeypot field and a minimum time-on-page are checked client-side. For real
abuse protection add Cloudflare Turnstile / hCaptcha, or rate-limit at the edge.

## Structure

```
index.html              markup, theme bootstrap script
src/main.ts             boot order
src/styles/             tokens (the app's own palette, both themes) · base · components · sections
src/lib/theme.ts        theme toggle + zoom-out view transition
src/lib/waitlist.ts     form UX      src/lib/supabase.ts   rpc call (lazy-loaded)
src/anim/intro.ts       loader + hero reveal
src/anim/hero.ts        headline split, axis crosshair, dot-grid spotlight, app-window tilt
src/anim/how.ts         pinned 3-step sequence (graph draw, terminal typing)
src/anim/reveal.ts      headings, statement scrub, feature cards, FAQ, CTA card
src/anim/marquee.ts     scroll-velocity ticker
src/anim/nav.ts         hide/show nav, progress bar, mobile menu
```

## Notes

- Theme toggle uses the View Transitions API (Chromium, Safari 18+, Firefox 144+). Elsewhere it swaps instantly.
- `prefers-reduced-motion` disables smooth scroll, the loader, pinning and scroll animations; the page stays fully readable.
- The look follows the app (`Fyp_Frontend/src/index.css`): emerald `#10B981` on `#0A0F0D`, Inter + JetBrains Mono, bordered panels, mono eyebrows. If the app's tokens change, update `src/styles/tokens.css` to match.
- The rules, sources and prompt in the "How it works" panels come from the app's sample data (D-014, #arch-decisions…) and are labelled "Illustrative example" on the page.

## Scroll tour

The hero is a pinned scroll tour (`src/anim/tour.ts`). At >=960x640 with motion allowed, the headline lifts away as the app window rises and grows into a big display, then cycles six screens (Knowledge Hub, Structural, Developmental, Integrations, Developer & MCP, Audit) with captions and progress. Smaller screens and reduced motion get a flat preview plus the six feature cards. Screens use sample data only. Pills are not used anywhere; keep to the app's square `.badge` and 4-8px radii.
