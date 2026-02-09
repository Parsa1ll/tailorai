# Uploading suits to MongoDB

You **don’t need to run the app** to add items. Use MongoDB Atlas in the browser (no backend launch).

The app uses the **Silhouette** cluster, database **`silhouette`**, and collection **`items`**. Each document should use this shape:

- **`name`** (string) – e.g. `"Shawl Burgundy Tonal Tuxedo"`
- **`type`** (string) – e.g. `"tuxedo"` or `"suit"`
- **`productUrl`** (string) – URL to buy the item
- **`imageUrl`** (string) – URL of the product image (can be `""` if no image yet)
- **`color`** (string, optional) – e.g. `"burgundy"`

---

## Add items in MongoDB Atlas (no app running)

1. Open [MongoDB Atlas](https://cloud.mongodb.com) → your project → **Database** → **Browse Collections**.
2. Use the **silhouette** database and **items** collection (create them if needed).
3. Click **Add document** and paste a JSON object, for example:
   ```json
   {
     "name": "Shawl Burgundy Tonal Tuxedo",
     "type": "tuxedo",
     "color": "burgundy",
     "imageUrl": "",
     "productUrl": "https://example.com/product/shawl-burgundy-tonal-tuxedo"
   }
   ```
4. Save. Repeat for more items.

---

## Optional: Add via API (app must be running)

If the app is running (`npm run dev`), you can POST to `/api/products` with: **`name`**, **`type`**, **`productUrl`**. Optional: **`imageUrl`**, **`color`**.

---

## Optional: Store product images in the repo

Easier and more reliable than external URLs:

1. Add images under **`frontend/public/images/products/`** (e.g. `navy-suit.jpg`, `burgundy-tuxedo.png`).
2. In MongoDB (or when posting to the API), set **`imageUrl`** to the path: `"/images/products/navy-suit.jpg"`.

The app loads these from the repo; no dependency on external image hosts.
