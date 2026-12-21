import { Icon } from "./icon";
import { downloadButtons, type StoreLinks } from "./site.logic";

// The App Store and Google Play buttons: links once the app is in a store, "coming soon" buttons until then.
export function StoreButtons({ links, id }: { links: StoreLinks; id?: string }) {
  return (
    <div className="stores" id={id}>
      {downloadButtons(links).map((button, index) => {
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
  );
}
