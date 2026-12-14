# VANTA Beauty

A React and Vite beauty storefront with account profiles and photo uploads.
Checkout requires an account and saves each order with the signed-in customer's delivery address and phone number.

## Local development

```sh
npm install
npm run dev
```

Local accounts and orders are stored in the ignored `data/` directory. Run the authentication and checkout tests with:

```sh
npm run test:auth
```

## Deploying the full app

The local server uses SQLite for development. Netlify deployments use Supabase for persistent accounts, sessions, and private profile-photo storage.

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in its SQL Editor. If the project already exists, run the updated schema to create the orders table.
2. Import this repository into Netlify and use the `main` branch.
3. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the Netlify site's environment variables. Keep the service-role key private; never commit it.
4. Deploy the production branch. Netlify builds the Vite site and serves the authentication API through a Netlify Function.

Accounts in the local SQLite database are not copied to Supabase. People will create new accounts on the deployed site.
