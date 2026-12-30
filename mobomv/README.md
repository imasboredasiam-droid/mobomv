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

- `lib/parts.ts`: the parts the site starts with, and the compatibility checks
- `app/admin/parts`, `lib/partsStore.ts`: add, change and remove parts and prices on the site,
  without touching code. `lib/partForm.ts` has the questions asked for each kind of part
- `app/admin/paste`, `lib/pasteBuild.ts`: paste the text of a whole PC, and the site adds its parts and the
  ready-made build. "Copy the form for Claude" makes that text from the same questions as Admin > Parts
- `components/Scene.tsx`: the 3D view (camera, lights, dragging)
- `lib/pc3d`: the 3D PC itself, drawn in code with no downloaded models.
  `layout.ts` decides where every part goes, and each part has its own file
  (`case.ts`, `board.ts`, `gpu.ts`, `cooling.ts`, `fans.ts`). `light.ts` and `studio.ts` are the light
- `app/admin/photos`, `lib/photos.ts`: real product photos on every kind of part.
  Until a part has a photo it shows the MoboMV look. `lib/pc3d/wear.ts` decides where each photo goes.
  A case can have a photo on every side
- `app/admin/partners`, `lib/logos.ts`: the moving "Partners" and "Trusted by" logos on the
  homepage. The speed is `SPEED` in `components/LogoStream.tsx`
- `app/shop`, `lib/shop.ts`: the shop
- `app/improve`, `components/ImprovePanel.tsx`: people send their PC and read your reply there.
  You reply in `app/admin/improve`. `lib/improve.ts` saves it all, and `components/BeforeAfter.tsx`
  is the now and after 3D view
- `app/rankings`, `components/Rankings.tsx`: the PC rankings. You manage them, and open them to everyone,
  in `app/admin/rankings`. You also add, change and remove the categories there. `lib/rankBoard.ts` has the sorting
- `app/rankings/submit`, `components/SubmitBuild.tsx`, `lib/submissions.ts`: people become a
  member and submit their build. `lib/members.ts` and `lib/memberFee.ts` are the membership and its price.
  You confirm payments, build the PCs in 3D and set the price in `app/admin/rankings`. Only confirmed members
  can send a build: the page and `firestore.rules` both check it. `payCode` makes the code for the transfer remark
- `components/Profile.tsx`: the menu people see in Account
- `public/logos`: the official WhatsApp and Viber logos go here
- `components/LivePc.tsx`: puts a PC in 3D anywhere on the site
- `app/admin`: admin pages
- `firestore.rules`: database rules. Changing this file does nothing by itself:
  paste it into Firebase console > Firestore > Rules and press Publish.

## Coming soon page

Admin > Coming soon page turns the whole site into one page with "Coming soon" and the 3D PC.
Admin and Account stay open: go to /admin to turn it off again. The page is
`components/ComingSoon.tsx`. A new page that should close too needs `SiteGate` around it,
like `app/shop/layout.tsx`.

## Alerts on your phone (Telegram)

New builds, orders, items to sell, PCs to improve and builds for the rankings send you a Telegram message, and so do new accounts, new members and cancelled orders. Add these on Vercel under
Settings > Environment Variables, then redeploy:

- `TELEGRAM_BOT_TOKEN`: from @BotFather in Telegram. Keep it secret
- `TELEGRAM_CHAT_ID`: press "Send a test alert" in Admin and it shows you the number

`app/api/notify/route.ts` sends them and `lib/alertText.ts` has the words.

## Tests

    npm test

## Make someone an admin

In the Firebase console, add a document to the `admins` collection. Its ID is the
person's user ID, which the /admin page shows them after they sign in.
