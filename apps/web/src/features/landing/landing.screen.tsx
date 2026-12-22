import type { Listing } from "@app/shared";
import { ListingCard } from "../../site/listing-card";
import { LoopMark } from "../../site/loop-mark";
import type { StoreLinks } from "../../site/site.logic";
import { SiteFooter } from "../../site/site-footer";
import { StoreButtons } from "../../site/store-buttons";
import { useLanding } from "./use-landing";

// The front page, built to design/website.html: logo, tagline, store buttons, sample cards, towns, three steps.
export function LandingScreen({
  name,
  bundleId,
  links,
  country = "gb",
  listings,
  countsUrl,
  linksUrl,
  fetcher,
}: {
  name: string;
  bundleId: string;
  // Store links set by hand, which win; null for a store the page should find itself.
  links: StoreLinks;
  // The App Store country asked about, as Apple spells it: "gb" is the UK.
  country?: string;
  // Listings to count and show; the sample data when left out, and none at all with null.
  listings?: Listing[] | null;
  // Where the real weekend counts are read from (the live site's /town-counts.json); the tiles count the listings
  // above when left out.
  countsUrl?: string;
  // Where the store links the site found are read from; when left out, the page asks Apple itself.
  linksUrl?: string;
  fetcher?: typeof fetch;
}) {
  const page = useLanding({ listings, countsUrl, linksUrl, bundleId, links, country, fetcher });

  return (
    <div className="site lp">
      <style>{page.css}</style>
      <header className="wtop">
        <span className="brandw">
          <LoopMark name={name} />
          <span className="wordmark">{name}</span>
        </span>
        <a className="link" href="#get-the-app">
          Open the app
        </a>
      </header>
      <main>
        <section className="hero">
          <div>
            <h1>Go off script.</h1>
            <p className="lead">
              Find something to do near you, tonight or this weekend. Gigs, tours, markets and days out across the UK.
            </p>
            <StoreButtons links={page.links} id="get-the-app" />
          </div>
          <section aria-label="Sample sidequests">
            <ul className="collage">
              {page.cards.map((card) => (
                <li key={card.id}>
                  <ListingCard card={card} />
                </li>
              ))}
            </ul>
          </section>
        </section>
        <section className="band" aria-labelledby="towns-heading">
          <div className="inner">
            <h2 id="towns-heading">What’s on near you</h2>
            <ul className="towns">
              {page.towns.map((town) => (
                <li key={town.slug}>
                  <a className="town" href={town.href}>
                    <b>{town.name}</b>
                    <small>{town.text}</small>
                  </a>
                </li>
              ))}
            </ul>
            <nav className="all-towns" aria-labelledby="all-towns-heading">
              <h3 id="all-towns-heading">All towns</h3>
              <ul>
                {page.allTowns.map((town) => (
                  <li key={town.slug}>
                    <a href={town.href}>{town.name}</a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </section>
        <section aria-labelledby="steps-heading">
          <div className="inner">
            <h2 id="steps-heading">Three taps to a plan</h2>
            <ol className="steps">
              {steps.map((step, index) => (
                <li key={step.title} className="step">
                  <span className="n" aria-hidden="true">
                    {index + 1}
                  </span>
                  <h3>{step.title}</h3>
                  <p className="sub">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
      <SiteFooter name={name} />
    </div>
  );
}

const steps = [
  { title: "Pick your town", text: "We list towns nearest first. No location? We start with London." },
  { title: "Say how you feel", text: "Time, budget and mood. Or take the three-question quiz." },
  { title: "Book with the organiser", text: "One button opens their site. We never take your payment." },
];
