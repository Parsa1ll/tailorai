# TailorAI – Project Brief

## Vision (in your words)

- **Frontend**: Suit/formalwear site (already in `frontend/`).
- **Data**: Suits live in a **MongoDB** database (each suit has image URL, buy link, etc.).
- **Flow**:
  1. User **selects a suit** they like (from data coming from MongoDB).
  2. User provides:
     - A **full-body photo** of themselves.
     - Their **height** (as a scale reference for measurements).
  3. **Gemini** is used to:
     - Take the **suit image URL** (from the selected suit’s JSON) and the **user’s photo**.
     - **Generate an image** of the person “wearing” the suit (virtual try-on).
     - Use the **height** to infer **measurements** (shoulders, etc.) from the full-body image and map them for suit fitting.
     - **Recommend a suit size** based on those measurements.
  4. Show the **try-on result**, **recommended size**, and the **buy link** from the suit’s JSON.

---

## Current state

- **Frontend** (Next.js 16, React 19, Tailwind, shadcn-style UI):
  - Hero with “AI Tailoring” CTA.
  - Product section with **hardcoded** products (Classic Suits, Tuxedos, Bespoke) — no DB connection yet.
- **Backend**: None yet.
- **Database**: No MongoDB yet.
- **Gemini**: Not integrated.

---

## Proposed architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Frontend (Next.js)                                              │
│  • Browse suits (from API)  • Select suit  • Upload photo        │
│  • Enter height            • See try-on + size + buy link        │
└───────────────────────────────┬─────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│  Backend (Node/Next API routes or separate service)              │
│  • GET /api/suits        → list suits from MongoDB              │
│  • POST /api/try-on      → call Gemini with suit + user photo   │
│  • (optional) POST /api/size → height + image → size recommendation │
└───────────────────────────────┬─────────────────────────────────┘
                                 │
              ┌──────────────────┼──────────────────┐
              ▼                  ▼                  ▼
       ┌────────────┐    ┌────────────┐    ┌────────────┐
       │  MongoDB   │    │  Gemini    │    │  Gemini    │
       │  (suits)   │    │  (vision + │    │  (image    │
       │            │    │   sizing)  │    │  gen/try-on)│
       └────────────┘    └────────────┘    └────────────┘
```

---

## MongoDB – suit document (example)

Each suit could look like:

```json
{
  "_id": "...",
  "name": "Classic Navy Suit",
  "description": "...",
  "imageUrl": "https://...",
  "buyLink": "https://...",
  "category": "Business",
  "sizes": ["S", "M", "L", "XL"],
  "sizeChart": {
    "S": { "chestMin": 86, "chestMax": 91, "heightMin": 165, "heightMax": 175 },
    "M": { "chestMin": 91, "chestMax": 96, "heightMin": 170, "heightMax": 180 },
    ...
  }
}
```

You can add fields like `shoulderWidth`, `sleeveLength`, etc., if you want Gemini to map to a structured size chart.

---

## Gemini usage (high level)

| Step | What Gemini does | API / approach |
|------|-------------------|----------------|
| **1. Virtual try-on** | Combine suit image (from URL) + user full-body photo → “person in suit” image | **Image generation** (e.g. Imagen 3 or Gemini’s image gen, if available). May need a dedicated try-on API or a prompt that describes “place this suit on this person” and returns an image. |
| **2. Measurements from photo** | Given full-body photo + **height**, infer shoulder width, chest, sleeve length, etc. (as ratios or cm) | **Multimodal (vision)**: send image + height; ask for structured JSON (e.g. shoulder width in cm, chest in cm) using height as scale. |
| **3. Size recommendation** | Map inferred measurements (+ optional size chart) → recommended size | **Text/structured**: can be same Gemini call as step 2, or a follow-up with measurements + your size chart. |
| **4. Buy link** | No AI needed — already in the suit JSON from MongoDB; backend just returns it with the recommended size and try-on image. |

Important: “Put the suit on the person” is **image generation**, not just vision. You’ll need to confirm which Gemini/Google API supports this (e.g. Imagen 3 for product-on-person style generation) and any usage limits.

---

## Constraints and decisions

1. **Full-body photo**  
   Frontend should state that the photo must be full-body (head to feet) so height can be used as a reliable scale for measurements.

2. **Image generation**  
   True “try-on” (suit on person) depends on Google’s image-generation APIs (e.g. Imagen). We’ll need to wire the **suit image URL** + **user photo** into that API; exact endpoint and payload will follow from the API you choose.

3. **Height as scale**  
   Gemini vision can use “this person is 180 cm” to estimate proportions (e.g. shoulder width in cm) from the image. You can then map these to your size chart or to standard sizes (S/M/L/XL).

4. **Where the backend lives**  
   - **Option A**: Next.js API routes in `frontend/app/api/` (simplest; same repo).  
   - **Option B**: Separate Node/Express (or other) service.  
   For speed, Option A is a good start; we can add env vars for MongoDB and Gemini API keys.

---

## Suggested build order

1. **MongoDB**
   - Create a cluster and a `suits` (or `products`) collection.
   - Define the suit schema (name, imageUrl, buyLink, sizeChart, etc.).
   - Seed a few suits for development.

2. **Backend API**
   - `GET /api/suits` (or `/api/products`) that reads from MongoDB and returns suits (e.g. JSON list).
   - Keep API key and MongoDB URL in env (e.g. `.env.local`), not in code.

3. **Frontend – suit selection**
   - Replace hardcoded products in `ProductSection` (or a new “AI Try-On” page) with data from `GET /api/suits`.
   - When user clicks a suit, store selected suit (id, imageUrl, buyLink, name, sizeChart) for the next step.

4. **Try-on flow (UI)**
   - New page or modal: “Upload full-body photo” + “Enter height (cm/in)”.
   - Call `POST /api/try-on` (and optionally a dedicated size endpoint) with: selected suit id (or imageUrl), user photo, height.
   - Backend calls Gemini for (a) try-on image, (b) measurements from photo + height, (c) size recommendation; returns try-on image URL, recommended size, and buy link from the suit JSON.

5. **Gemini integration**
   - Implement the two parts: (1) image generation (try-on), (2) vision + text (measurements + size recommendation).
   - Use height in the prompt so the model returns measurements in real units (e.g. cm) and then map to your size chart.

6. **Result screen**
   - Show: generated try-on image, recommended size, and a button/link using the suit’s `buyLink` from MongoDB.

---

## Summary

- **Frontend**: Already a suit/formalwear site; we’ll add data from MongoDB and a try-on flow (photo + height → result + buy link).
- **MongoDB**: Single source of truth for suits (imageUrl, buyLink, size chart, etc.).
- **Gemini**: (1) Generate try-on image from suit image + user photo; (2) Use full-body photo + height to infer measurements and recommend size; (3) Buy link comes from the suit document, not from Gemini.

If you tell me your preferred stack (e.g. “backend inside this repo with Next.js API routes” or “separate backend”), I can outline the exact file structure and next code steps (e.g. `app/api/suits/route.ts`, `app/api/try-on/route.ts`, and env vars).
