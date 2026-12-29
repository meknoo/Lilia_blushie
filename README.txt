GOOD THINGS · DIGITAL MENU

Public storefront: index.html
Private product and stock manager: admin.html
Supabase database and security setup: supabase/schema.sql
Step-by-step setup and publishing: SETUP.md

The public menu shows product photos, regular and sale prices, separate product-type and collection filters, search, and stock labels over the image. Restocking Soon products remain visible and cannot be ordered. Customers can add available or pre-order items to a bag, enter contact and delivery details, choose VET (វិរៈប៊ុនថាំ) or Metfone, and pay by manual ABA KHQR transfer after the shop confirms availability. VET and Metfone delivery cost US$2.00 for item subtotals below US$60.00 and are free at US$60.00 or more. The customer sends the prepared message in Telegram; the shop confirms availability, then manually verifies payment. Admins can add products, upload photos, edit product details, change availability, and remove products. Shared changes are stored in Supabase; visitors see them within about 20 seconds without a code redeploy.

Before setup, the public page shows sample products in preview mode. Follow SETUP.md to connect a Supabase project and create the admin account. Run locally using `python3 -m http.server 8000` from this folder, then visit http://localhost:8000.
