# West of England International Open 2027

Event page, entry form, Stripe payments, thank-you page and organiser admin page.
Set up as its own Netlify site, separate from the other competition sites.

## 1. Put it on GitHub and Netlify

1. Upload everything in this folder to the `west-of-england-open-2027` GitHub repository. Keep the `netlify` and `public` folders as they are.
2. In the new Netlify account, import that repository as a new project. The settings are already in `netlify.toml`, so leave the build command empty.

After that, every change on GitHub updates the site by itself.

Or, from a terminal, as with the Peninsula site:

    npm install -g netlify-cli     (only if you don't have it)
    cd west-of-england-open-2027
    npm install
    netlify login
    netlify init                   (choose to create a NEW site)
    netlify deploy --prod

## 2. Add the settings

In Netlify, open this site's environment variables and add the ones you need.
Then deploy again. Never put these values in a file or on GitHub.

| Name | What it is |
|---|---|
| `ADMIN_SECRET` | Required. A long password you make up for `admin.html` |
| `STRIPE_SECRET_KEY` | Required. Starts `sk_test_` for testing, and `sk_live_` for real payments |
| `FREE_PLAYER_CODES` | Optional. Codes that take the price of one single entry off, separated by commas, for example `CODE1,CODE2`. The same code can be used on any number of entries, once on each form. To stop a code, remove it and deploy again. The code box only shows on the form when this is set |
| `ORGANISER_EMAIL` | Optional. Where new entry notices go. Without it they go to events@wajudo.org.uk |
| `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`, `EMAILJS_SERVICE_ID`, `EMAILJS_ENTRANT_TEMPLATE`, `EMAILJS_ORGANISER_TEMPLATE` | Needed for confirmation emails, which spectators show at the door. See step 4 |
| `NETLIFY_SITE_ID`, `NETLIFY_API_TOKEN` | Only if entries fail to save and the function log says `MissingBlobsEnvironmentError` |

**The entry form opens by itself once `STRIPE_SECRET_KEY` is in.** Until then it says online entry is not open yet, and nothing is sent or saved.

## 3. Stripe webhook

This marks an entry as paid even if the person closes the page straight after paying.

In Stripe, add a webhook endpoint (also called an event destination):

- Address: `https://YOUR-SITE.netlify.app/.netlify/functions/stripe-webhook`
- Event: `checkout.session.completed`

Do this in test mode, and again in live mode. You don't need the signing secret, because the site checks every payment with Stripe directly.

## 4. Confirmation emails (EmailJS)

1. Create two templates, one for entrants and one for the organiser. Set "To email" to `{{to_email}}` in both.
2. Use any of: `{{event_name}}` `{{entry_id}}` `{{parent_name}}` `{{parent_email}}` `{{parent_phone}}` `{{club}}` `{{county}}` `{{country}}` `{{club_coach}}`
   `{{player_count}}` `{{player_lines}}` `{{spectators}}` `{{coach_request}}` `{{total_paid}}` `{{payment_info}}` `{{support_request}}`.
   Also `{{confirmation_title}}` `{{order_lines}}` `{{ticket_note}}`. Use these three in the entrant template, because it is also sent to people who only buy spectator tickets. For example:

       Subject:  {{confirmation_title}}: {{event_name}} ({{entry_id}})

       Hi {{parent_name}},
       Reference: {{entry_id}}
       {{order_lines}}
       Total: {{total_paid}}. {{payment_info}}
       {{ticket_note}}

   A template copied from another site needs these added, or it will not mention the tickets properly.
   `parent_name`, `parent_email` and `parent_phone` are the contact on the entry form. They keep the same names as the Closed and Peninsula sites so those templates can be copied.
   The organiser is emailed about entries, but not about orders for spectator tickets only. Those are in admin.
   Check your EmailJS plan allows enough emails a month for every entry (two emails) and ticket order (one email).
3. In EmailJS under Account > Security, allow API requests from non-browser applications.
4. Add the five EmailJS settings above. Organiser emails go to `ORGANISER_EMAIL`, or to events@wajudo.org.uk if that is not set.

If an email doesn't arrive, open the entry in admin. It shows any error from EmailJS, and "Send emails again" retries both.

Emails go out once an entry is paid, or when you mark it as paid in admin. EmailJS allows one a second, so the site sends them one at a time.

## 5. Test before sharing the link

- With the `sk_test_` key in, make an entry with two players in one event each and pay with Stripe's test card `4242 4242 4242 4242`, any future expiry date and any CVC. The total should be £70 up to 21 May 2027, and £78 after that.
- Put one player in two events. Their price should be £55.
- Try a free player code. The total should drop by the price of one single entry.
- Buy spectator tickets on `/tickets.html` and check the email reads properly as a ticket.
- Check the entry shows as paid in `admin.html`, the emails arrive and the spreadsheet opens.
- Cancel the test entries in admin. Then switch to the `sk_live_` key, deploy again and add the live webhook.

While the test key is in, anyone with the link can make an entry without really paying. Don't share the link until the live key is in.

## 6. Running the event

- **Spectators at the door:** the spreadsheet has a "Spectators" sheet with paid tickets by surname. Check the reference on each person's email against it and tick them off, as an email can be forwarded. You can also search a name or reference in admin.
- **Training camp:** players can be added on the entry form, or later on `/camp.html`, until the end of Thursday 1 July 2027. The fee is `CAMP_FEE` in `public/site.js`, and is also written on the pages. The spreadsheet has a "Training camp" sheet with every paid place. Camp-only bookings are on that sheet and not on "Entries".
- **Finding an earlier entry for the camp** needs the reference and the email address used on it. Only names are shown. If a parent cannot match them, search for them in admin, or they can type the details in.
- **Ticket sales** online end at midnight UK time at the end of Friday 16 July 2027, because the price goes up on the day. The adult price is `ADULT_TICKET` in `public/site.js`. The wording on the pages is ordinary text, so change both.
- **Entries:** open `/admin.html`, enter the admin key and choose "Show entries". You can edit, mark as paid, cancel, or download the spreadsheet (one row for each event a player enters, so you can filter by event for the draw).
- **Cancelling** an entry here does not refund it. Do refunds in Stripe.
- **Closing:** entries close by themselves at midnight UK time at the end of 1 July 2027. Someone already on the payment page at midnight has up to an hour from when it opened to finish paying.
- **Early bird:** the price changes by itself after 21 May 2027. An entry saved before then but paid for later is charged the new price.
- **Close early:** in `public/site.js` change `CLOSE_ENTRIES_NOW = false` to `true`, then deploy.
- **Weigh-in times:** if they change, edit `public/index.html` and `public/thankyou.html`, then deploy.
- **Fees, dates and categories:** the rules are in `public/site.js`. The wording on the pages is ordinary text, so change both.
- **After the event:** entries hold children's personal details. When they are no longer needed, delete the `west-of-england-open-2027` store under Blobs in Netlify, along with downloaded spreadsheets and emails.
