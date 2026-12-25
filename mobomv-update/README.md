# MoboMV

A PC builder for the Maldives. Pick parts, see the build in 3D, check that it all fits,
then send it for review. It also has a small shop, ads and an admin panel.

Live site: https://mobomv.vercel.app

## Run it

    npm install
    npm run dev

Copy `.env.example` to `.env.local` and fill in the Firebase web app values.
On Vercel, add the same names under Settings > Environment Variables.

## Where things are

- `lib/parts.ts`: the parts, sample prices and compatibility checks
- `components/Scene.tsx`: the 3D PC (drawn in code, no downloaded models)
- `app/shop`, `lib/shop.ts`: the shop
- `app/admin`: admin pages
- `firestore.rules`: database rules. Changing this file does nothing by itself:
  paste it into Firebase console > Firestore > Rules and press Publish.

## Tests

    npm test

## Make someone an admin

In the Firebase console, add a document to the `admins` collection. Its ID is the
person's user ID, which the /admin page shows them after they sign in.
