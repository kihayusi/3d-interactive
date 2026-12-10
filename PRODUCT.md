# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** Incoming and current BCC Ano students who want to orient themselves around the campus, locate rooms across floors, and check their class schedules.

## Product Purpose

Provide an interactive 3D wayfinding and campus tour experience for BCC Ano Campus in the browser. Success means students can sign in, walk the outdoor grounds and multi-floor building interiors, locate rooms via the directory and destination guide, and view their class timetable smoothly.

## Positioning

A browser-native, walkable 3D digital twin of the actual BCC Ano Campus grounds and building interior (including front entrance, multi-floor rooms, stairwells, courts, and campus details) paired with room wayfinding, avatar customization, campus chat, and a student schedule view — no app download required.

## Operating Context

- Runs in desktop and mobile web browsers (Vite + Three.js WebGL canvas with overlaid HTML UI).
- Supports keyboard walking (`WASD`/arrow keys) and mouse orbit/zoom on desktop, plus a touch walking pad and eye-level indoor look-around on mobile/touchscreens.
- Used as a capstone demonstration of campus exploration and student portal flows.

## Capabilities and Constraints

- **Implemented features:** Student sign-in gate (`/api/student/*` via Vite middleware), 3D campus grounds and multi-floor interiors, outdoor orbit and indoor eye-level camera views, campus directory, room finder, destination guide, avatar wardrobe customizer, campus chat with avatar speech bubbles, and student timetable modal. Campus content, assistant settings, and logs persist in Supabase.
- **Capstone demo scope:** `BCC-DEMO` and `BCC-DEMO-GIRL` share a sample class timetable and the demo password `CampusDemo1`. They are capstone demo accounts.
- **Performance & compatibility:** Must remain responsive over a live Three.js WebGL canvas on both desktop and mobile viewports.
- **Shared campus:** Signed-in students can chat across campus and see each other's names, movements, and current outfits outdoors or on the same indoor floor. Updates refresh about every 1.5 seconds in an active tab. Local development and the live deployment share the same campus when connected to the same Supabase project.

## Brand Commitments

- **Product name:** BCC Ano · Campus Explorer (`BCC Ano Campus`).
- **Campus fidelity:** Layouts, rooms, and grounds represent the BCC Ano Campus environment.

## Evidence on Hand

- Live interactive 3D campus scene and UI in `index.html`, `style.css`, `main.js`, `student-login.js`, `wardrobe.js`, `campus-directory.js`, `room-finder.js`, `destination-guide.js`, and 3D building/scenery modules.
- Sample capstone timetable and demo student profiles in `server/campus-api.mjs`. Mia (`BCC-DEMO-GIRL`) starts with a bob hairstyle and has separate wardrobe settings in the browser.
- **Absences not to fabricate:** No live SIS/enrollment data, real student records, official institutional testimonials, or production deployment SLA claims.

## Product Principles

1. **Wayfinding first:** The 3D campus and room-finding controls are the core utility; overlays and modals should support navigation without crowding the viewport.
2. **Honest demo boundaries:** Keep the capstone demo login and sample timetable effortless to access and transparent about being demo data.
3. **Zero-friction browser access:** Preserve fast loading and clear controls across both desktop keyboard/mouse and mobile touch devices.
4. **Grounded in the real campus:** Keep naming, room references, and spatial orientation anchored to BCC Ano Campus rather than generic virtual-world tropes.

## Backend setup

For a new environment, apply the SQL migration in `supabase/migrations` to the target project. Copy `.env.example` to `.env.local` and set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` using the project's API settings. The server accepts a current secret key or a legacy `service_role` key. Keep `.env.local` private.

Set `BCC_ADMIN_PASSWORD` to enable admin sign-in. The default admin ID is `BCC-ADMIN`. Run `npm run dev` to serve the site and API together. The first request that needs campus data imports `data/campus-store.json` if the Supabase table is empty, or uses the bundled demo data if the file is absent. Subsequent edits save to Supabase.

For Vercel, select the Vite preset and add the variables from `.env.example` to the project settings. Store `SUPABASE_SECRET_KEY` and `BCC_ADMIN_PASSWORD` as secrets. Vercel serves the API through `api/campus.mjs`. Student and administrator sessions are shared through Supabase.
