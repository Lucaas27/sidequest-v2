import type { Town } from "@app/shared";
import { ListingCard } from "../../site/listing-card";
import { LoopMark } from "../../site/loop-mark";
import type { SiteCard, StoreLinks } from "../../site/site.logic";
import { SiteFooter } from "../../site/site-footer";
import { StoreButtons } from "../../site/store-buttons";
import { appName } from "../../store-links";
import type { TownPageText } from "./town-page.logic";
import { townPageCss } from "./town-page.styles";

export type TownPageState = "full" | "empty" | "error";

const css = townPageCss();

// A town page, "What's on in Leeds this weekend", in the website's look: heading, the weekend's dates, store
// buttons, then the weekend's cards, or a message when nothing is listed or the listings could not be loaded.
// No hooks, so a server can render it with renderToString.
export function TownPage({
  town,
  cards,
  text,
  links,
  state,
  name = appName,
}: {
  town: Town;
  cards: readonly SiteCard[];
  text: TownPageText;
  links: StoreLinks;
  state: TownPageState;
  name?: string;
}) {
  return (
    <div className="site tp">
      <style>{css}</style>
      <header className="wtop">
        <a className="brandw" href="/">
          <LoopMark name={name} />
          <span className="wordmark">{name}</span>
        </a>
        <a className="link" href="#get-the-app">
          Get the app
        </a>
      </header>
      <main>
        <section className="intro">
          <h1>{text.title}</h1>
          <p className="dates">{text.dates}</p>
          <StoreButtons links={links} id="get-the-app" />
        </section>
        <section className="listings" aria-label={`This weekend in ${town.name}`}>
          <div className="inner">
            {state === "full" ? (
              <ul className="cards">
                {cards.map((card) => (
                  <li key={card.id}>
                    <ListingCard card={card} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="notice" role={state === "error" ? "alert" : undefined}>
                {state === "error"
                  ? "We could not load this weekend's listings. Please try again soon."
                  : "Nothing listed for this weekend yet. The app shows what is on every day."}
              </p>
            )}
          </div>
        </section>
      </main>
      <SiteFooter name={name}>
        <p>
          <a href="/">Back to the front page</a>
        </p>
      </SiteFooter>
    </div>
  );
}

// The page for a /whats-on/ address that is not one of our towns.
export function TownNotFound({ name = appName }: { name?: string }) {
  return (
    <div className="site tp">
      <style>{css}</style>
      <header className="wtop">
        <a className="brandw" href="/">
          <LoopMark name={name} />
          <span className="wordmark">{name}</span>
        </a>
      </header>
      <main>
        <section className="intro">
          <h1>We could not find that town</h1>
          <p className="dates">Check the address, or start again from the front page.</p>
        </section>
      </main>
      <SiteFooter name={name}>
        <p>
          <a href="/">Back to the front page</a>
        </p>
      </SiteFooter>
    </div>
  );
}
