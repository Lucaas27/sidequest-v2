import type { Listing } from "@app/shared";
import { brandColors } from "@app/ui";
import type { ReactNode } from "react";
import { downloadButtons, type StoreLinks } from "./landing.logic";
import { useLanding } from "./use-landing";

// The front page, built to design/website.html: logo, tagline, store buttons, sample cards, towns, three steps.
export function LandingScreen({
  name,
  bundleId,
  links,
  country = "gb",
  listings,
  fetcher,
}: {
  name: string;
  bundleId: string;
  links: StoreLinks;
  // The App Store country asked about, as Apple spells it: "gb" is the UK.
  country?: string;
  listings?: Listing[];
  fetcher?: typeof fetch;
}) {
  const page = useLanding({ listings, bundleId, links, country, fetcher });

  return (
    <div className="lp">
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
            <div className="stores" id="get-the-app">
              {downloadButtons(page.links).map((button, index) => {
                const className = index === 0 ? "btn primary" : "btn";
                const content = (
                  <>
                    <Icon size="lg">
                      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
                      <path d="M11 18.5h2" />
                    </Icon>
                    <span className="s">
                      <small>{button.lead}</small> {button.store}
                    </span>
                  </>
                );
                return button.href ? (
                  <a key={button.store} className={className} href={button.href}>
                    {content}
                  </a>
                ) : (
                  <button key={button.store} type="button" className={className} disabled>
                    {content}
                  </button>
                );
              })}
            </div>
          </div>
          <section aria-label="Sample sidequests">
            <ul className="collage">
              {page.cards.map((card) => (
                <li key={card.id}>
                  <article className="card">
                    <div className="photo">
                      <img
                        src={card.photo}
                        alt=""
                        onError={(event) => {
                          event.currentTarget.hidden = true;
                        }}
                      />
                      <span className="save" aria-hidden="true">
                        <Icon>
                          <path d="M12 20s-7-4.4-9-9a4.5 4.5 0 0 1 9-2.5A4.5 4.5 0 0 1 21 11c-2 4.6-9 9-9 9z" />
                        </Icon>
                      </span>
                    </div>
                    <div className="card-body">
                      <div className="card-title">{card.title}</div>
                      <div className="meta">
                        {card.when ? (
                          <span>
                            <Icon size="sm">
                              <circle cx="12" cy="12" r="9" />
                              <path d="M12 7v5l3 2" />
                            </Icon>
                            {card.when}
                          </span>
                        ) : null}
                        <span className="price">{card.price}</span>
                        <span className="dist">
                          <Icon size="sm">
                            <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
                            <circle cx="12" cy="9" r="2.5" />
                          </Icon>
                          {card.distance}
                        </span>
                      </div>
                      {card.labels.length > 0 ? (
                        <div className="tags">
                          {card.labels.map((label) => (
                            <span key={label.text} className={label.tone === "free" ? "tag free" : "tag"}>
                              {label.text}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </article>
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
                <li key={town.slug} className="town">
                  <b>{town.name}</b>
                  <small>{town.text}</small>
                </li>
              ))}
            </ul>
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
      <footer>
        <div className="inner">
          <p>{name} may earn a fee when you book through our links. Your price stays the same.</p>
          <p>Listings from Skiddle and Viator. © 2026 {name}</p>
        </div>
      </footer>
    </div>
  );
}

const steps = [
  { title: "Pick your town", text: "We list towns nearest first. No location? We start with London." },
  { title: "Say how you feel", text: "Time, budget and mood. Or take the three-question quiz." },
  { title: "Book with the organiser", text: "One button opens their site. We never take your payment." },
];

function Icon({ size, children }: { size?: "sm" | "lg"; children: ReactNode }) {
  return (
    <svg className={size ? `i ${size}` : "i"} viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

// The Loop mark from the design, in the brand colours.
function LoopMark({ name }: { name: string }) {
  return (
    <svg width="36" height="36" viewBox="0 0 32 32" role="img" aria-label={`${name} Loop mark`}>
      <rect width="32" height="32" rx="8" fill={brandColors.cobalt} />
      <circle cx="23" cy="9.5" r="4" fill={brandColors.sun} />
      <path
        d="M7 25c5 0 3-7 9-7s4-6 9-5"
        stroke={brandColors.route}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="7" cy="25" r="2" fill={brandColors.route} />
    </svg>
  );
}
