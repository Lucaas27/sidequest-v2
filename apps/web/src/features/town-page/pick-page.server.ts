import { pickPageUrl, ukTowns } from "@app/shared";
import { createElement, type ReactElement } from "react";
import { PageDocument } from "../../site/page-document";
import { pickPageState, pickPageView } from "./pick-page.logic";
import { PickPage, PickUnavailable } from "./pick-page.screen";
import { pickFromPath, townFromSlug } from "./town-page.logic";
import { askListings, htmlResponse, type ServiceBinding, townNotFound } from "./town-page.server";

// Serves /whats-on/<slug>/<listing id>: one pick, looked up in its town's listings on every visit. The API keeps
// those for half an hour, so the page itself is never kept. Search engines are asked to leave it out.

function pickResponse(page: ReactElement, status: number): Response {
  const response = htmlResponse(page, status, "no-store");
  response.headers.set("x-robots-tag", "noindex");
  return response;
}

export async function handlePickPage(
  request: Request,
  { api, now }: { api: ServiceBinding; now: Date },
): Promise<Response> {
  const address = new URL(request.url);
  const pick = pickFromPath(address.pathname);
  const town = pick && townFromSlug(pick.townSlug, ukTowns());
  if (!town) return townNotFound();

  const state = pickPageState(await askListings(api, town.lat, town.lng), pick.id);
  if (state.kind === "full") {
    const view = pickPageView(state.listing, town, now);
    const share = { url: pickPageUrl(address.origin, town.slug, pick.id), image: view.photo, jsonLd: null };
    const head = { title: view.title, description: view.summary, share };
    return pickResponse(createElement(PageDocument, head, createElement(PickPage, { view })), 200);
  }
  const gone = state.kind === "gone";
  const page = createElement(
    PageDocument,
    { title: gone ? "This one has gone" : "We couldn’t load this" },
    createElement(PickUnavailable, { kind: state.kind, town, retryUrl: pickPageUrl("", town.slug, pick.id) }),
  );
  return pickResponse(page, gone ? 404 : 503);
}
