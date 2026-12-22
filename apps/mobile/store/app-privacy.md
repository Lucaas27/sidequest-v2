# App Store: App Privacy answers

Copy these answers into App Store Connect, under App Privacy. Apple does not take them any other way. They describe the
app as it was on 22 December 2026, with sign-in, the weekly email and the street map switched on. They match the privacy
page. Change both when the app starts to keep or send something new.

Read "For the owner to decide" at the end before you press Publish.

## First questions

| Question                                                        | Answer                                                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Do you or your third-party partners collect data from this app? | **Yes, we collect data from this app**                                                      |
| Privacy Policy URL                                              | `<API address>/privacy`. The launch job fills this in.                                      |
| User Privacy Choices URL (you can leave it empty)               | `<API address>/support#delete-account`                                                      |
| Is any data used to track people?                               | **No**, for every type below. There are no adverts, no advert software and no sale of data. |

`<API address>` is the live server's address, starting with `https://`.

## Data the app collects

Tick these ten types. For each one, Apple asks what it is used for, whether it is linked to the person, and whether it is
used for tracking. "Linked" means it can be tied to a person, an account or a device.

| Apple's data type                      | Collected | What it is in Sidequest                                                                                                               | Why (tick these)                                                                 | Linked | Tracking | On the privacy page             |
| -------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------ | -------- | ------------------------------- |
| Contact Info: **Email Address**        | Yes       | The address someone signs in with. The weekly email goes to it if they turn that on.                                                  | App Functionality, Developer's Advertising or Marketing                          | Yes    | No       | Your account, The weekly email  |
| Identifiers: **User ID**               | Yes       | The account number we make, and the person's account number with Apple or Google if they sign in that way.                            | App Functionality                                                                | Yes    | No       | Your account                    |
| Identifiers: **Device ID**             | Yes       | Sign-in details: the time, internet address and type of phone. Also the random number Expo uses to send updates to a copy of the app. | App Functionality, Analytics                                                     | Yes    | No       | Your account, Who sees it       |
| Location: **Precise Location**         | Yes       | Where the phone is, sent to find listings nearby. Only when Use my location is on. It stays in the hosting logs for up to 7 days.     | App Functionality, Product Personalization                                       | Yes    | No       | Your location                   |
| Location: **Coarse Location**          | Yes       | The same, when the iPhone gives only a rough place. Also the town kept for the weekly email, which can be the town nearest the phone. | App Functionality, Product Personalization, Developer's Advertising or Marketing | Yes    | No       | Your location, The weekly email |
| Search History: **Search History**     | Yes       | The middle of a town or map area someone looks at. It stays in the hosting logs for up to 7 days.                                     | App Functionality                                                                | Yes    | No       | Your location, The map          |
| Usage Data: **Other Usage Data**       | Yes       | Saved things and choices (town, filters, moods, family picks first, reminder time, weekly email). Only copied to us after sign-in.    | App Functionality, Product Personalization                                       | Yes    | No       | Your saved things and choices   |
| Diagnostics: **Crash Data**            | Yes       | Reports sent when an error closes the app. Expo also hears when an update will not start.                                             | App Functionality                                                                | Yes    | No       | Error reports                   |
| Diagnostics: **Other Diagnostic Data** | Yes       | Reports of errors that do not close the app, with the app's version.                                                                  | App Functionality                                                                | Yes    | No       | Error reports                   |
| Other Data: **Other Data Types**       | Yes       | The proof of sign-in that Apple or Google sends, when the account was made and when choices last changed.                             | App Functionality                                                                | Yes    | No       | Your account, The weekly email  |

Why some answers are Yes:

- **Location, searches and error reports are linked.** We add no name or email address to them. But the hosting logs keep
  each request with the internet address it came from, and sign-ins keep an internet address too. Apple counts data as
  linked unless such details are removed first.
- **Location counts as collected.** We do not put it in the database, but Apple counts anything kept for longer than it
  takes to answer the request. The logs keep it for up to 7 days.
- **The weekly email counts as marketing.** Apple's words are "sending marketing communications directly to your users".
  The email suggests things to book, and a booking may earn a fee.
- **Analytics is ticked for Device ID only.** Expo counts how many copies of the app take each update. We do not measure
  what people do in the app.

## Data the app does not collect

Leave all of these unticked.

| Apple's data type                          | Collected | Why not                                                                          |
| ------------------------------------------ | --------- | -------------------------------------------------------------------------------- |
| Contact Info: Name                         | No        | Apple and Google are asked for the email address only.                           |
| Contact Info: Phone Number                 | No        | Never asked for.                                                                 |
| Contact Info: Physical Address             | No        | Never asked for. A town is not an address.                                       |
| Contact Info: Other User Contact Info      | No        | Never asked for.                                                                 |
| Health & Fitness: Health, Fitness          | No        | Not used.                                                                        |
| Financial Info: Payment, Credit, Other     | No        | People pay on Skiddle's or Viator's site, outside the app.                       |
| Sensitive Info                             | No        | Never asked for.                                                                 |
| Contacts                                   | No        | The app does not read them.                                                      |
| User Content: Emails or Text Messages      | No        | The app does not read messages, and people cannot write to each other in it.     |
| User Content: Photos or Videos, Audio Data | No        | The app does not use the camera, photos or microphone.                           |
| User Content: Gameplay Content             | No        | It is not a game.                                                                |
| User Content: Customer Support             | No        | There is no help form in the app. People write from their own email app.         |
| User Content: Other User Content           | No        | People cannot write or upload anything. Saved things are under Other Usage Data. |
| Browsing History                           | No        | Booking pages open in the phone's browser. We do not see what happens there.     |
| Purchases: Purchase History                | No        | Nothing is sold in the app, and bookings are not kept with an account.           |
| Usage Data: Product Interaction            | No        | Which picks someone opened stays on the phone. Taps and visits are not recorded. |
| Usage Data: Advertising Data               | No        | There are no adverts.                                                            |
| Diagnostics: Performance Data              | No        | Speed and battery use are not measured.                                          |
| Surroundings: Environment Scanning         | No        | Not used.                                                                        |
| Body: Hands, Head                          | No        | Not used.                                                                        |

## For the owner to decide

1. **Is the weekly email marketing?** These answers say yes, which is the careful choice. If you see it only as a feature
   people ask for, untick Developer's Advertising or Marketing on Email Address and Coarse Location. Do the same in the
   Google Play answers.
2. **Should the hosting logs keep every request?** If request logging is switched off, Precise Location and Search History
   may no longer need to be ticked, and the error reports may no longer be linked. The privacy page would change too.
3. **Three details the privacy page does not spell out.** The answers above already cover them. Adding them would make the
   page and the forms tell the same story:
   - The town kept for the weekly email can be the one nearest the phone, if the person never picked a town.
   - Expo gets the text of an error that stops the app from starting, and keeps it for three days.
   - Opening the link in a sign-in email puts the email address in the hosting logs for up to 7 days.

## Where the questions come from

Read on 22 December 2026:

- Apple's data types and meanings: developer.apple.com/app-store/app-privacy-details
- Apple's steps: developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy
- What Expo's updates send: docs.expo.dev/eas-update/store-privacy-declarations
