import { Icon } from "./icon";
import type { SiteCard } from "./site.logic";

// A listing card from the design: photo with a save heart, title, when, price, distance and labels.
export function ListingCard({ card }: { card: SiteCard }) {
  return (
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
  );
}
