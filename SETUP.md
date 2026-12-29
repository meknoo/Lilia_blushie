# Connect the menu to Supabase

The site is a static front end hosted on Vercel. Supabase stores products and photos. The public page reads the shared product list; the private admin page signs in and changes it. Stock changes are saved to Supabase and visitor pages refresh within about 20 seconds. Products have separate product types and collections, and you can optionally set an original price to show a sale. Product and stock edits do not require a GitHub commit or Vercel deployment.

## 1. Create a Supabase project

1. Create a project in your Supabase account.
2. In **Project Settings → API**, copy the **Project URL** and **Publishable key** (older projects may call this the `anon` key).
3. Keep the `service_role` or secret key private. Never put it in website files.

## 2. Create the database and photo bucket

1. In Supabase, open **SQL Editor → New query**.
2. Open `supabase/schema.sql` from this folder, copy all of it into the query, and run it.
3. This creates the products table, access policies, admin check, and public product-photo bucket. Visitors can read products; only user IDs you add as menu admins can change products or upload photos.

If you already ran an earlier version of the setup SQL, run `supabase/add-collection-and-sale-price.sql`, `supabase/add-product-code.sql`, `supabase/add-collection-photos.sql`, `supabase/add-product-gallery.sql`, and `supabase/add-preorder-availability.sql`, `supabase/add-collection-order.sql` in separate SQL Editor queries as needed. These add optional fields and photo support without deleting existing products. The preorder migration changes existing **Unavailable** products to **Out of stock**.

## 3. Create your admin login

1. In Supabase, open **Authentication → Users → Add user** and create your email/password login. Turn off email confirmation for this account if Supabase asks and you want password sign-in to work immediately.
2. Copy that user's UUID from the Users list.
3. In **SQL Editor**, run this statement with your own UUID substituted:

```sql
insert into public.menu_admins (user_id)
values ('PASTE-YOUR-USER-UUID-HERE');
```

Only add people you trust to this table. They can manage all products and photos.

## 4. Connect the website

Open `config.js` and fill in the values from Project Settings → API:

```js
export const config = {
  supabaseUrl: "https://YOUR-PROJECT.supabase.co",
  supabasePublishableKey: "YOUR-PUBLISHABLE-KEY",
  shopName: "Lilia Blushie",
  tagline: "Your short message here.",
  currency: "USD",
  telegramUsername: "your-shop-username"
};
```

The URL and publishable/anon key are intended for browser use. The database security policies protect edits. Do not use the secret or service role key here.

## 5. Preview locally

From this folder, start a local web server:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000` for the menu and `http://localhost:8000/admin.html` for stock management. Stop the server with **Control+C** in Terminal.

If the site is not connected yet, the public menu displays sample products in preview mode. The admin page will explain that it needs a Supabase connection.

## 6. Publish on Vercel

Push this folder to the GitHub repository connected to Vercel. Commit the site files including `config.js` (it contains only the public Supabase URL/key, never the secret key). Vercel automatically deploys commits to the connected production branch. After the first deploy, use the Vercel URL to visit the menu and add `/admin.html` for the admin login.

After that, normal menu updates happen in the admin page: sign in, change availability to **Available**, **Out of stock**, **Pre-order**, or **Restocking Soon**, add/edit a product, or upload photos. Preorder products stay bright and show a **PRE-ORDER** badge; opening one explains that it is available to order in advance. The product cover photo appears on its card; any extra photos appear in the click-to-view product gallery. Collection covers are managed under **Collection photos**. Product codes are optional; enter the item code (for example, `2000469`) and it will appear on the public product card for customers to quote. Product, stock, and photo updates go straight to Supabase, so there is no code edit, GitHub commit, or Vercel redeploy for these changes. Existing databases need the one-time `supabase/add-collection-photos.sql`, `supabase/add-product-gallery.sql`, and `supabase/add-preorder-availability.sql` migrations for photo and preorder support.

## Customer orders

Customers can open a product, add it to their bag, and complete the checkout form with their name, phone number, location, optional love note, delivery method (VET / វិរៈប៊ុនថាំ or Metfone), and an optional order note. Checkout accepts ABA KHQR transfer only; the customer continues to the Telegram username in `config.js` to send the order first, then pays after the shop confirms availability and delivery total. Telegram opens a prepared order message with these details; the customer must tap **Send**. The delivery fee is US$2.00 for either VET or Metfone when the item subtotal is below US$60.00, and free from US$60.00; the shop confirms item availability in Telegram before payment. The bag is stored only in the customer's browser; checkout does not save customer details or orders in Supabase.

ABA payment is manual in this launch flow. The checkout displays `assets/aba-khqr.jpg`; customers should send their order first and pay after the shop confirms availability and delivery total. Confirm the payment manually in Telegram. Automatic ABA PayWay checkout needs an ABA PayWay merchant setup and server-side credentials; never put ABA secret/API keys in `config.js` or other browser files.

### Restocking Soon

For an existing database, run `supabase/add-restocking-availability.sql` once in the Supabase SQL Editor after the earlier availability migrations. Products marked Restocking Soon remain visible and cannot be added to the bag until their availability changes to Available or Pre-order.
