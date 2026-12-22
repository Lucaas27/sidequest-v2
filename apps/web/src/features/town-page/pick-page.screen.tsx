import type { Town } from "@app/shared";
import type { ReactNode } from "react";
import { Icon } from "../../site/icon";
import { LoopMark } from "../../site/loop-mark";
import { SiteFooter } from "../../site/site-footer";
import { appName } from "../../store-links";
import type { PickPageState, PickPageView } from "./pick-page.logic";
import { pickPageCss } from "./pick-page.styles";

const css = pickPageCss();

// The header and footer around every pick page. `barred` leaves room for the button bar at the bottom of a phone.
function Frame({ name, barred = false, children }: { name: string; barred?: boolean; children: ReactNode }) {
  return (
    <div className={barred ? "site pp barred" : "site pp"}>
      <style>{css}</style>
      <header className="wtop">
        <a className="brandw" href="/">
          <LoopMark name={name} />
          <span className="wordmark">{name}</span>
        </a>
        <a className="link" href="/#get-the-app">
          Get the app
        </a>
      </header>
      <main>{children}</main>
      <SiteFooter name={name}>
        <p>
          <a href="/">Back to the front page</a>
        </p>
      </SiteFooter>
    </div>
  );
}

function Fact({ icon, title, children }: { icon: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="fact">
      <Icon>{icon}</Icon>
      <div>
        <b>{title}</b>
        {children ? <small>{children}</small> : null}
      </div>
    </div>
  );
}

// One pick, laid out as Details in the app, with a button that opens it there and a quieter link to book it.
// No hooks, so a server can render it with renderToString.
export function PickPage({ view, name = appName }: { view: PickPageView; name?: string }) {
  return (
    <Frame name={name} barred>
      <div className="wrap">
        <div className="photo">
          <img src={view.photo} alt="" />
        </div>
        <div className="info">
          {view.labels.length > 0 ? (
            <div className="tags">
              {view.labels.map((label) => (
                <span key={label.text} className={label.tone === "free" ? "tag free" : "tag"}>
                  {label.text}
                </span>
              ))}
            </div>
          ) : null}
          <h1>{view.title}</h1>
          <p className="from">{view.from}</p>
          <div className="facts">
            <Fact
              icon={
                <>
                  <rect x="4" y="5" width="16" height="15" rx="2" />
                  <path d="M4 10h16M9 3v4M15 3v4" />
                </>
              }
              title={view.when}
            />
            <Fact
              icon={<path d="M16 6.5A4 4 0 0 0 9 9v9M6 13h7M6 18h11" />}
              title={view.priceNote ? `${view.price} ${view.priceNote}` : view.price}
            >
              {view.ages}
            </Fact>
            <Fact
              icon={
                <>
                  <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
                  <circle cx="12" cy="9" r="2.5" />
                </>
              }
              title={view.place}
            >
              {view.venue}
            </Fact>
          </div>
          <div className="bookbar">
            <div className="p">
              <b>{view.price}</b>
              {view.priceNote ? <small>{view.priceNote}</small> : null}
            </div>
            <a className="btn primary" href={view.appUrl}>
              Open in the app
            </a>
          </div>
          <p className="about">{view.description}</p>
          <a className="link" href={view.bookUrl}>
            {view.bookLabel}
            <Icon>
              <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
            </Icon>
          </a>
          <p className="note">
            <Icon size="sm">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5M12 8h.01" />
            </Icon>
            <span>{view.feeNote}</span>
          </p>
        </div>
      </div>
    </Frame>
  );
}

// The page for a pick that is no longer listed ("gone"), or whose listings could not all be read ("error").
export function PickUnavailable({
  kind,
  town,
  retryUrl,
  name = appName,
}: {
  kind: Exclude<PickPageState["kind"], "full">;
  town: Town;
  retryUrl: string;
  name?: string;
}) {
  const gone = kind === "gone";
  return (
    <Frame name={name}>
      <div className="empty">
        <div className="art">
          <Icon>
            {gone ? (
              <>
                <rect x="4" y="5" width="16" height="15" rx="2" />
                <path d="M4 10h16M9 3v4M15 3v4" />
              </>
            ) : (
              <>
                <path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" />
                <path d="M12 19.5h.01M3 3l18 18" />
              </>
            )}
          </Icon>
        </div>
        <h1>{gone ? "This one has gone" : "We couldn’t load this"}</h1>
        <p>
          {gone
            ? "It is no longer listed. It may be over, sold out or cancelled."
            : "Something went wrong on our side. Please try again soon."}
        </p>
        <div className="actions">
          {gone ? null : (
            <a className="btn primary" href={retryUrl}>
              Try again
            </a>
          )}
          <a className={gone ? "btn primary" : "btn"} href={`/whats-on/${town.slug}`}>
            See what’s on in {town.name}
          </a>
        </div>
      </div>
    </Frame>
  );
}
