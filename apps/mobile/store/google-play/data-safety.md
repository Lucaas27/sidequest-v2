# Google Play: Data safety answers

Copy these answers into Play Console, under App content, Data safety. They describe the app as it was on 22 December 2026,
with sign-in, the weekly email and the street map switched on. They match the privacy page. Change both when the app
starts to keep or send something new.

Google shows the form only after sign-in, so its wording may differ a little. Answer by meaning. Read "For the owner to
decide" at the end before you press Submit.

## Data collection and security

| Question                                                                                                             | Answer                                 | Why                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Does your app collect or share any of the required user data types?                                                  | **Yes**                                | See the table below.                                                                                                                        |
| Is all of the user data collected by your app encrypted in transit?                                                  | **Yes**                                | The app talks to our server, Expo, the map and the photo servers over https only.                                                           |
| Which methods of account creation does your app support?                                                             | **Username and other authentication**  | On Android people sign in with their email address and a code we send. There are no passwords. Apple and Google sign-in are only on iPhone. |
| Add a link that users can use to request that their account and associated data is deleted                           | `<API address>/support#delete-account` | It works without the app. In the app: Profile, then Delete my account.                                                                      |
| Do you provide a way for users to request that some or all of their data is deleted, without deleting their account? | **Yes**                                | People can remove saved things and turn off the weekly email in the app. They can also write to us, as the privacy page says.               |
| Delete data link (shown after Yes)                                                                                   | `<API address>/privacy`                | See Your rights and Deleting your data on that page.                                                                                        |
| Has your app had an independent security review? (you can skip this)                                                 | **No**                                 | Nobody has done one.                                                                                                                        |
| Play Families Policy badge                                                                                           | **No**                                 | The app is for ages 18 and over.                                                                                                            |
| UPI payments badge (India)                                                                                           | **No**                                 | The app takes no payments.                                                                                                                  |

`<API address>` is the live server's address, starting with `https://`. Open both links before you submit: the help page
must show a support email address, or people have no way to ask.

An older version of the form asks only "Do you provide a way for users to request that their data is deleted?" The answer
is **Yes**.

## Data the app collects or shares

Tick these nine types. "Shared" means given to another company for its own use. Companies that work for us, such as
Cloudflare, Resend and Expo, do not count as sharing. "Kept only briefly" is Google's question "Is this data processed
ephemerally?", which means held in memory and never written down.

| Google's data type                           | What it is in Sidequest                                                                                                        | Collected | Shared                            | Kept only briefly | Optional or required | Why collected (tick these)                                               | Why shared        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------- | --------------------------------- | ----------------- | -------------------- | ------------------------------------------------------------------------ | ----------------- |
| Location: **Approximate location**           | A rough place, if the phone gives only that. Also the town kept for the weekly email, which can be the town nearest the phone. | Yes       | Yes, with Skiddle                 | No                | Optional             | App functionality, Personalization, Advertising or marketing             | App functionality |
| Location: **Precise location**               | Where the phone is, sent to find listings nearby. Only when Use my location is on. In the hosting logs for up to 7 days.       | Yes       | Yes, with Skiddle                 | No                | Optional             | App functionality, Personalization                                       | App functionality |
| Personal info: **Email address**             | The address someone signs in with. The weekly email goes to it if they turn that on.                                           | Yes       | No                                | No                | Optional             | App functionality, Account management, Advertising or marketing          | Not shared        |
| Personal info: **User IDs**                  | The account number we make.                                                                                                    | Yes       | No                                | No                | Optional             | App functionality, Account management                                    | Not shared        |
| App activity: **In-app search history**      | The middle of a town or map area someone looks at. In the hosting logs for up to 7 days.                                       | Yes       | Yes, with Skiddle and OpenFreeMap | No                | Required             | App functionality                                                        | App functionality |
| App activity: **Other actions**              | Saved things and choices (town, filters, moods, family picks first, reminder time, weekly email). Only after sign-in.          | Yes       | No                                | No                | Optional             | App functionality, Personalization, Account management                   | Not shared        |
| App info and performance: **Crash logs**     | Reports sent when an error closes the app. Expo also hears when an update will not start.                                      | Yes       | No                                | No                | Required             | Analytics                                                                | Not shared        |
| App info and performance: **Diagnostics**    | Reports of errors that do not close the app, with the app's version.                                                           | Yes       | No                                | No                | Required             | Analytics                                                                | Not shared        |
| Device or other IDs: **Device or other IDs** | The random number Expo uses to send updates. For each sign-in, the time, internet address and type of phone.                   | Yes       | No                                | No                | Required             | App functionality, Analytics, Fraud prevention, security, and compliance | Not shared        |

Why some answers are the way they are:

- **Location is shared.** Our server gives Skiddle the point to search around. We do not say who is asking, but Skiddle is
  a separate company and does not work for us. Viator gets only the name of a nearby destination.
- **Optional or required.** Google allows Optional only when everyone can use the app without giving it. Location and an
  account are choices. A town to search, error reports and app updates cannot be turned off. Sign-in details are kept only
  after sign-in, but they share a row with the update number, which everyone sends.
- **Analytics** here means finding and fixing errors and counting updates. That is how Google describes it. We do not
  measure what people do in the app.
- **Advertising or marketing** is ticked because of the weekly email. It suggests things to book, and a booking may earn a
  fee. The app shows no adverts, so the answer about ads in `content-rating.md` stays No.

## Data the app does not collect or share

Leave all of these unticked.

| Google's data type                                                                                | Why not                                                                          |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Personal info: Name, Address, Phone number                                                        | Never asked for.                                                                 |
| Personal info: Race and ethnicity, Political or religious beliefs, Sexual orientation, Other info | Never asked for.                                                                 |
| Financial info: User payment info, Purchase history, Credit score, Other financial info           | People pay on Skiddle's or Viator's site, outside the app.                       |
| Health and fitness: Health info, Fitness info                                                     | Not used.                                                                        |
| Messages: Emails, SMS or MMS, Other in-app messages                                               | The app does not read messages, and people cannot write to each other in it.     |
| Photos and videos: Photos, Videos                                                                 | The app does not use the camera or the person's photos.                          |
| Audio files: Voice or sound recordings, Music files, Other audio files                            | Not used.                                                                        |
| Files and docs                                                                                    | Not used.                                                                        |
| Calendar: Calendar events                                                                         | Not used. Reminders are set by the phone itself.                                 |
| Contacts                                                                                          | The app does not read them.                                                      |
| App activity: App interactions                                                                    | Which picks someone opened stays on the phone. Taps and visits are not recorded. |
| App activity: Installed apps                                                                      | The app does not look.                                                           |
| App activity: Other user-generated content                                                        | People cannot write or upload anything.                                          |
| Web browsing: Web browsing history                                                                | Booking pages open in the phone's browser. We do not see what happens there.     |
| App info and performance: Other app performance data                                              | Not measured.                                                                    |

## For the owner to decide

1. **Say that location is shared with Skiddle?** These answers say yes, which is the careful choice. The store page will
   then say that location may be shared with other companies. Google has an exception for something the person asked for
   and would expect, but Use my location does not mention Skiddle, so we did not lean on it.
2. **Is the weekly email marketing?** These answers say yes. If you see it only as a feature people ask for, untick
   Advertising or marketing on Email address and Approximate location. Do the same in the App Store answers.
3. **Offer deletion without closing the account?** The answer is Yes because the privacy page promises it. Someone has to
   do it by hand when a person writes. If Google does not accept the privacy page as the link, this needs a short section
   of its own on the help page.
4. **Three details the privacy page does not spell out.** They are listed at the end of `../app-privacy.md`.

## Where the questions come from

Read on 22 December 2026:

- Data types, meanings and steps: support.google.com/googleplay/android-developer/answer/10787469
- Account deletion: support.google.com/googleplay/android-developer/answer/13327111
- What Expo's updates send: docs.expo.dev/eas-update/store-privacy-declarations

Google's help pages do not show the exact words of the account creation question. Those came from copies of the form that
other app makers have published.
