# How to run the app

1. **Open a terminal** in the project (e.g. in Cursor, or PowerShell/Command Prompt).

2. **Go to the frontend folder:**
   ```bash
   cd frontend
   ```

3. **Install dependencies** (if you haven’t already):
   ```bash
   npm install
   ```

4. **Make sure `.env.local` exists** in the `frontend` folder with:
   - `MONGODB_URI` – your MongoDB Atlas connection string  
   - `MONGODB_DATABASE=silhouette`  
   - `GEMINI_API_KEY` – your Google Gemini API key  

5. **Start the dev server:**
   ```bash
   npm run dev
   ```

6. **Open in the browser:**  
   Go to [http://localhost:3000](http://localhost:3000)

   - Homepage shows the site and products from MongoDB (`silhouette` → `items`).  
   - **AI Tailoring** (header or hero) opens the try-on flow: pick a product, upload a full-body photo, enter height (cm), then get size + try-on.

---

**If you see “No items” or “Could not load products”**

- **Restart the app** after changing `.env.local` (stop with Ctrl+C, then `npm run dev` again).
- **MongoDB Atlas** → **Network Access**: add your current IP, or `0.0.0.0/0` for development, so the app can connect.
- Use database **`silhouette`** and collection **`items`**. Document shape: `name`, `type`, `color`, `imageUrl`, `productUrl` (field names are case-sensitive).

---

**Other commands**

- **Production build:** `npm run build` then `npm run start`  
- **Lint:** `npm run lint`
