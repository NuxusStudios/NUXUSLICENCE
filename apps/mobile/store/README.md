# App Store submission

Checked against Apple's [review guidelines](https://developer.apple.com/app-store/review/guidelines/)
on 28 December 2026. Read them again before submitting: they change.

## What still stops a public release

Nothing in the code can fix these. Apple would reject the app today.

| Rule | Why | What clears it |
|---|---|---|
| 2.2 Beta testing | Demos and test versions aren't allowed on the App Store. Everything in the app is sample data under a PROTOTYPE banner. | Real services. Use TestFlight until then. |
| 5.1.1(ix) Regulated fields | Apps that need sensitive personal information should come from the legal entity that provides the service, not an individual. | An **organization** Apple Developer account, in the name of the publisher. |
| 4.1(b), 5.2.1 Impersonation and trademarks | The cards use Ontario's name and look like its documents. | Written permission from Ontario, attached in App Review Information. |
| 2.1(a) Completeness | Identity check, payments, tickets and services are simulated. | Contracts with those providers, then the real connections. |

Don't remove the PROTOTYPE banner or the SPECIMEN mark to get through review. That
would present sample documents as real ones (2.3.1), and can end the developer account.

## TestFlight (possible now)

How to send one: [`../RELEASE.md`](../RELEASE.md). A `testflight-*` tag is the built-in demo and
needs no server; `testflight-live-*` uses the real server once it is running.

- **Internal testers** (up to 100 people on your App Store Connect team): no review.
- **External testers:** Apple reviews the first build against the same rules, so the
  points above can come up there too.

Text for *What to Test*:

> Polis Pass is a prototype of a digital wallet for government documents. It isn't a
> government service. Every document, ticket and payment is made up, and no card is
> charged. Please don't enter your own licence or card. Try opening a document, showing
> its QR code, paying a sample ticket and booking a visit.

## Ready to use at release

| Item | Where |
|---|---|
| Name, subtitle, description, keywords, links, categories (English and French) | `../store.config.json`, copied into App Store Connect |
| Screenshots, iPhone 6.9", five per language | `screenshots/`, uploaded by hand |
| Icon, launch screen, permission texts, privacy manifest | in the build |
| Account deletion, privacy policy and terms inside the app | in the build |

The screenshots are drawn from the web version, and picture 3 shows the Ontario licence.
Take them again on an iPhone from the final app, once Ontario has agreed.

## Answers for App Store Connect

**App privacy** (for the live version; keep in step with `privacyManifests` in `app.json` and
the [privacy policy](https://polispass.com/privacy.html)). No tracking. Everything is linked
to the user and used only for *App functionality*:

| Type | What it is |
|---|---|
| Email address | Sign-in |
| User ID | Account |
| Device ID | Notification address, if allowed |
| Other financial info | Last four digits, brand and expiry of a saved card |
| Other user content | Requests, bookings, signature |
| Customer support | Suggestions and complaints |

Once real documents and payments are connected, add name, address, phone number, payment
info, photos (identity check) and sensitive info (government ID numbers).

**Age rating:** no to everything. Apple's newer questions aren't in `store.config.json`;
answer them in App Store Connect.

**Encryption:** standard only (already declared in the build).

**Review notes** (type your contact name, email and phone in App Store Connect, not here):

> Sign-in uses a code sent by email. Use the test mailbox given above to receive it.
> When asked for a licence, enter T7654-32109-80514, born 1990-05-14.
> Browsing services, help and checking a QR code work without an account.
> Delete the account under Account → Delete account.
> Payments are for government fees and fines, services used outside the app (3.1.3(e)).
> The camera is used only on the "Verify an ID" screen.
> The Apple and Google sign-in buttons are switched on by our server.

Before submitting the live version: make a mailbox for the reviewer, switch Apple and Google
sign-in to their final state (2.5.19 forbids hidden features), add a public contact address
to the support page (1.5), and have the draft privacy policy and terms finished by a lawyer.
