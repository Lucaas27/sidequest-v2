import { page, section } from "./page.ts";

// Every sentence here describes what the code does. When something new about a person is kept or sent, change this
// page, its tests and the date of the last change in the same job.
const lastChanged = "22 December 2026";

export const privacyPage = page({
  title: "Privacy policy",
  intro: `
<p>This page says what the Sidequest app keeps about you, who else gets it and how to delete it.</p>
<ul>
<li>You can use Sidequest without an account. What you save and choose then stays on your phone.</li>
<li>We use your location only when you turn it on.</li>
<li>We do not sell your data, show adverts or track you in other apps.</li>
<li>You can delete your account at any time.</li>
</ul>`,
  sections: [
    section(
      "What stays on your phone",
      `
<p>The app works without an account. It keeps these on your phone:</p>
<ul>
<li>the things you’ve saved, your town, your filters and your other choices</li>
<li>which picks you opened today, to count your free picks</li>
<li>the last listings it loaded, so it still works with a poor connection</li>
<li>your reminders, which your phone sets itself</li>
<li>if you sign in, your email address and a key that keeps you signed in.</li>
</ul>
<p>Deleting the app deletes these from your phone. The sign-in key can stay on an iPhone, so sign out first. If you back up your phone, the backup may hold a copy.</p>`,
    ),
    section(
      "Your location",
      `
<p>The app asks for your location only when you turn on Use my location. It uses it only while the app is open. You can turn it off again in Profile.</p>
<p>When it is on, the app sends where you are to our server to find listings near you. If you’re looking at another town, it sends the middle of that town instead. If you search an area on the map, it sends the middle of that area.</p>
<p>Our server passes that point to Skiddle to search for events. It does not tell Skiddle who you are. Viator gets only the name of a nearby destination.</p>
<p>We do not save your location in our database or with your account. The point is part of the request, so it is also in our hosting company’s logs for up to 7 days.</p>`,
    ),
    section(
      "Your account",
      `
<p>You need an account only if you want one. When you sign in, we keep:</p>
<ul>
<li>your email address, and when you joined</li>
<li>for each sign-in, the time, your internet address and the type of phone or browser you used</li>
<li>if you use Apple or Google to sign in, your account number with them and the proof of sign-in they send us. We ask them for your email address and not your name.</li>
</ul>
<p>There are no passwords. If you sign in by email, we send you a code that works for 5 minutes.</p>
<p>We also count sign-in requests from each internet address. This stops anyone sending too many sign-in requests.</p>`,
    ),
    section(
      "Your saved things and choices",
      `
<p>We keep a copy of these only when you sign in, so you can see them on all your devices:</p>
<ul>
<li>the things you’ve saved</li>
<li>your town, filters and moods</li>
<li>whether you want family picks first, and your reminder time.</li>
</ul>
<p>The copy does not include your location or which picks you opened.</p>`,
    ),
    section(
      "The weekly email",
      `
<p>We send the weekly email of picks for your town only if you turn it on. It starts switched off.</p>
<p>To send it, we keep your choice, your town and the week we last sent it. We also keep when you last changed your choice, and a private code that makes your unsubscribe link work.</p>
<p>An email delivery service sends it for us. It gets your email address and the email itself.</p>
<p>You can stop it at any time. Tap the unsubscribe link in the email, or turn off Weekly email in Profile in the app.</p>
<p>Deleting your account deletes everything we keep for the weekly email.</p>`,
    ),
    section(
      "The map",
      `
<p>OpenFreeMap supplies the streets on the Map tab. Loading them tells OpenFreeMap which area is being looked at and your phone’s internet address.</p>`,
    ),
    section(
      "Error reports",
      `
<p>If something breaks in the app, it sends us a short report so we can fix it. The report says what went wrong, where in the app’s code it happened, whether the app had to close, and which version of the app you have.</p>
<p>We do not add your name, email address or location to it.</p>`,
    ),
    section(
      "Who sees it",
      `
<p>We do not sell your data. These companies get some of it so that the app can work:</p>
<ul>
<li><strong>Hosting.</strong> Cloudflare runs our server and database. It also logs requests to our server, with the internet address they came from.</li>
<li><strong>Email delivery.</strong> Resend sends the sign-in emails and the weekly email. It gets your email address and the email.</li>
<li><strong>App updates.</strong> Expo sends updates to the app. It gets your internet address, the type of phone, the version of the app and a random number for your copy of the app.</li>
<li><strong>Apple or Google.</strong> They know you signed in to Sidequest, but only if you use them to sign in.</li>
<li><strong>Skiddle and Viator.</strong> Their photos load from their servers, or from companies that store photos for them. Those servers see your internet address. This also happens when you open the weekly email.</li>
<li><strong>Maps.</strong> OpenFreeMap is the map supplier. The section about the map says what it gets.</li>
</ul>
<p>Some of these companies are outside the UK, for example in the United States. Each one has its own privacy policy.</p>`,
    ),
    section(
      "Booking links",
      `
<p>You book on Skiddle’s or Viator’s own site, not in Sidequest. What you type there goes to them, and their privacy policy applies.</p>
<p>A booking link can tell them that you came from Sidequest. It does not tell them who you are. We may earn a small fee if you book. Your price stays the same.</p>`,
    ),
    section(
      "How long we keep things",
      `
<ul>
<li><strong>Your account, saved things, choices and weekly email settings:</strong> until you delete your account.</li>
<li><strong>Sign-ins:</strong> you stay signed in until you sign out or don’t use the app for 7 days. Signing out deletes the record of that sign-in. If you don’t sign out, the record can stay until you delete your account.</li>
<li><strong>Sign-in codes:</strong> they stop working after 5 minutes. We clear out old ones as new ones are used.</li>
<li><strong>Counts of sign-in requests:</strong> they matter for 10 minutes, or for one day for emailed codes. We delete old ones when later sign-in requests come in.</li>
<li><strong>Error reports and hosting logs:</strong> up to 7 days in our hosting company’s logs.</li>
<li><strong>Database backups:</strong> up to 30 days. Something you delete can stay in a backup until then.</li>
</ul>`,
    ),
    section(
      "Deleting your data",
      `
<p>You can delete your account at any time in Profile in the app. Sign in, then tap Delete my account. This deletes your account and the data we keep with it for good. The things you’ve saved and chosen stay on your phone.</p>
<p>No longer have the app? <a href="/support#delete-account">Delete your account without the app</a>.</p>`,
    ),
    section(
      "Your rights",
      `
<p>UK law lets you ask us to:</p>
<ul>
<li>show you what we keep about you, and give you a copy</li>
<li>correct it</li>
<li>delete it</li>
<li>stop using it, or use it for less.</li>
</ul>
<p>It’s free, and we answer within one month. The <a href="/support">help page</a> says how to reach us.</p>
<p>The law also asks us to say why we may use your data. We keep your account and saved things to give you the service you asked for. We use your location and send the weekly email because you agreed, and you can change your mind at any time. We keep sign-in counts, logs and error reports because we need them to keep the app safe and working.</p>
<p>If you’re unhappy with how we use your data, please tell us first so we can put it right. You can also complain to the Information Commissioner’s Office (ICO) at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk/make-a-complaint</a> or on 0303 123 1113.</p>`,
    ),
    section(
      "Children",
      `
<p>Sidequest is made for people aged 18 and over. The app does not ask your age. If you think a child has made an account, tell us and we’ll delete it.</p>`,
    ),
    section(
      "Changes to this page",
      `
<p>We’ll change this page when the app starts to keep or share something different.</p>
<p>Last changed: ${lastChanged}.</p>`,
    ),
  ],
  other: { href: "/support", text: "Help" },
});
