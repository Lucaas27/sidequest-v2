import { bookingFeeText, dailyFreePicks, reminderChoices } from "@app/shared";
import { escapeHtml, page, section } from "./page.ts";

// Any Monday and any Saturday: the number of free picks depends only on the day of the week.
const weekdayPicks = dailyFreePicks("2026-12-21T12:00:00Z");
const weekendPicks = dailyFreePicks("2026-12-26T12:00:00Z");

const reminderHours = `${reminderChoices.slice(0, -1).join(", ")} or ${reminderChoices.at(-1)}`;

// The app's Help row opens this page, so it must never send people back to the app to find out how to write to us.
const noAddressYet = "Our support address will be on this page soon.";

function deleteByEmail(address: string | null): string {
  const to = address
    ? `<a href="mailto:${address}?subject=Delete%20my%20Sidequest%20account">${address}</a>`
    : "our support address";
  return `
<p>Send an email to ${to} from the email address of your account. Ask us to delete your Sidequest account.${address ? "" : ` ${noAddressYet}`}</p>
<p>If you signed in with Apple and hid your email address, we know only the private address Apple made for you. Put that address in your message. Your iPhone’s settings show it under Sign in with Apple.</p>
<p>We’ll delete your account within one month and write back when it’s done. This deletes your email address, sign-ins, saved things, choices and weekly email settings. Copies in our backups go within 30 days after that.</p>`;
}

export function supportPage(email: string | undefined): string {
  const address = email ? escapeHtml(email) : null;
  return page({
    title: "Help",
    intro: `
<p>Something not working, or a question about your data?</p>
<p>${address ? `Write to <a href="mailto:${address}">${address}</a>.` : noAddressYet}</p>`,
    sections: [
      section(
        "Finding your town",
        `
<p>Tap the town name at the top of Explore, then pick a town. You can also change it in Profile.</p>
<p>To see the nearest towns first, turn on Use my location. If your town isn’t in the list, pick the one closest to you.</p>`,
      ),
      section(
        "Reminders",
        `
<p>Tap the heart on something to save it. Your phone reminds you before it starts. Choose ${reminderHours} hours before in Profile, under Saved reminders.</p>
<p>If that would be before 8am, the reminder comes at 8pm the evening before. Things with no confirmed date have no reminder.</p>
<p>No reminders? Check that notifications for Sidequest are allowed in your phone’s settings.</p>`,
      ),
      section(
        "Free picks each day",
        `
<p>Without an account you can open ${weekdayPicks} picks a day, or ${weekendPicks} a day on Saturdays and Sundays. The count starts again at midnight.</p>
<p>You can always open the things you’ve saved, and anything you already opened that day. A free account lets you open every pick.</p>`,
      ),
      section(
        "The weekly email",
        `
<p>Every Thursday we can email you picks for your town. Sign in, then turn on Weekly email in Profile. It’s off until you do.</p>
<p>To stop it, tap Unsubscribe in the email or turn it off in Profile.</p>`,
      ),
      section(
        "Booking and refunds",
        `
<p>You book and pay on Skiddle’s or Viator’s site. To change or cancel a booking, or to ask for a refund, contact the one you booked with. We can’t see or change your booking.</p>
<ul>
<li>${bookingFeeText("skiddle")}</li>
<li>${bookingFeeText("viator")}</li>
</ul>`,
      ),
      section(
        "Delete your account in the app",
        `
<p>Open Profile, sign in and tap Delete my account. Your account is deleted straight away, and you can’t undo it. The things you’ve saved and chosen stay on your phone.</p>`,
      ),
      section("Delete your account without the app", deleteByEmail(address), "delete-account"),
    ],
    other: { href: "/privacy", text: "Privacy policy" },
  });
}
