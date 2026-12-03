# Peach Mango Pie Management System

**Important:** Extract the ZIP, then open `index.html` (or double-click `OPEN SYSTEM.bat`). Do not double-click `app.js`; it is a browser script and Windows Script Host will report a syntax error if you run it directly. Edit `config.js` with your Supabase URL and anon/publishable key before signing in.


A responsive web app for managing customers (Grades 7–12), products, orders, payments, and grade-level sales reports. Currency is Philippine Peso (PHP). Access is limited to authenticated admin and staff accounts.

## Included
- Email/password sign-in
- Customer records: create, edit, delete, search, grade and section filtering
- Product and price management
- Order recording with quantity and amount paid
- Payment status: Paid, Partial, Unpaid
- Dashboard totals and recent orders
- Grade 7–12 customer/order/sales reports
- CSV export of grade-level reports
- Supabase database with Row Level Security (RLS)

## 1. Create the Supabase database
1. Create a project at https://supabase.com/.
2. Open **SQL Editor** in your Supabase project.
3. Open `supabase/schema.sql` from this project, copy its full contents, and run it.
4. Go to **Project Settings → API** (or **Data API**) and copy:
   - Project URL
   - anon/public key (or publishable key)
5. Never use the `service_role` key in the website.

## 2. Create the administrator account
1. In Supabase, open **Authentication → Users → Add user**.
2. Create the administrator email and password (confirm the user if Supabase asks).
3. Open **SQL Editor** and run the following, replacing the email:
   ```sql
   update public.profiles
   set role = 'admin', display_name = 'System Administrator'
   where id = (select id from auth.users where email = 'YOUR-ADMIN-EMAIL');
   ```
4. Sign in to the website using that account.

## 3. Add authorized staff
1. In Supabase, open **Authentication → Users**.
2. Add or invite each authorized staff member. Do not enable public sign-ups for this project.
3. The database trigger automatically creates a `staff` profile for each new Auth user.
4. Share the website URL and their individual login details securely. Staff can manage customers, products, orders, and payments. Only an admin can change profile roles through the database.

## 4. Configure the website
1. Copy `config.js.example` and name the copy `config.js`.
2. Edit `config.js` and enter your Supabase Project URL and anon/public key.
3. Keep `config.js` beside `index.html` and `app.js`.
4. Do not commit passwords, private keys, or the Supabase service-role key. The anon key is designed for browser use when RLS is correctly enabled.

## 5. Test locally
Because the app loads Supabase and fonts from the internet, run it through a local web server rather than opening the HTML file directly.
- With Python installed, open a terminal in the project folder and run: `python -m http.server 8000`
- Visit `http://localhost:8000`
- Sign in, add a product, add a customer, then record a test order.
- Confirm the customer grade, totals, payment status, and reports are correct.

## 6. Publish with GitHub Pages
1. Create a GitHub repository, for example `peach-mango-pie-system`.
2. Upload the project files and folders (`index.html`, `styles.css`, `app.js`, `config.js`, `supabase/`, and this README).
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
5. Wait for GitHub Pages to publish and open the URL shown in the Pages section.

### Important configuration note
For a school/business prototype, you can publish the frontend on GitHub Pages. Anyone who knows the public website URL can load the login screen, but only authenticated users with an authorized Supabase profile can read or change data. RLS policies protect the database. Keep public sign-up disabled and only create accounts for approved staff.

## 7. Important data and privacy practices
- Collect only information needed for orders. Avoid recording sensitive personal details about students.
- If customers are minors, obtain the appropriate school/parental permission before collecting personal/contact information and follow your school's privacy rules and the Philippine Data Privacy Act.
- Use unique staff accounts; do not share one common password.
- Use strong passwords and remove access for staff who leave.
- Back up/export data regularly.
- This starter system records one product per order. For mixed-product orders, extend the order model with an `order_items` table before using it for live operations.
- Deleting customers with existing orders is blocked by the database to preserve sales history. Delete or reassign related orders first.
- The current system updates the total amount paid on an order; it does not keep a separate itemized payment ledger.

## Troubleshooting
- **Setup required message:** check that `config.js` exists and contains the correct URL and anon key.
- **Invalid login:** confirm the user exists in Supabase Authentication and the password is correct.
- **No staff profile:** check that the `on_auth_user_created` trigger exists and that the user was created after the SQL script ran.
- **Permission/RLS error:** confirm the schema script ran successfully and that the signed-in user has a profile with role `admin` or `staff`.
- **Website loads but data does not:** check browser internet access and Supabase project status.
