import type { Town } from "./listing.ts";

// The biggest towns and cities in the UK, with the centre of each.
// The eight sample towns come first, with the same slugs and centres as sampleTowns().
export function ukTowns(): Town[] {
  return [
    { slug: "london", name: "London", lat: 51.5074, lng: -0.1278 },
    { slug: "manchester", name: "Manchester", lat: 53.4808, lng: -2.2426 },
    { slug: "leeds", name: "Leeds", lat: 53.7997, lng: -1.5492 },
    { slug: "birmingham", name: "Birmingham", lat: 52.4862, lng: -1.8904 },
    { slug: "glasgow", name: "Glasgow", lat: 55.8642, lng: -4.2518 },
    { slug: "bristol", name: "Bristol", lat: 51.4545, lng: -2.5879 },
    { slug: "edinburgh", name: "Edinburgh", lat: 55.9533, lng: -3.1883 },
    { slug: "liverpool", name: "Liverpool", lat: 53.4084, lng: -2.9916 },
    { slug: "sheffield", name: "Sheffield", lat: 53.3811, lng: -1.4701 },
    { slug: "cardiff", name: "Cardiff", lat: 51.4816, lng: -3.1791 },
    { slug: "belfast", name: "Belfast", lat: 54.5973, lng: -5.9301 },
    { slug: "newcastle", name: "Newcastle", lat: 54.9783, lng: -1.6178 },
    { slug: "nottingham", name: "Nottingham", lat: 52.9548, lng: -1.1581 },
    { slug: "leicester", name: "Leicester", lat: 52.6369, lng: -1.1398 },
    { slug: "coventry", name: "Coventry", lat: 52.4068, lng: -1.5197 },
    { slug: "bradford", name: "Bradford", lat: 53.795, lng: -1.7594 },
    { slug: "hull", name: "Hull", lat: 53.7676, lng: -0.3274 },
    { slug: "stoke-on-trent", name: "Stoke-on-Trent", lat: 53.0027, lng: -2.1794 },
    { slug: "wolverhampton", name: "Wolverhampton", lat: 52.587, lng: -2.1288 },
    { slug: "plymouth", name: "Plymouth", lat: 50.3755, lng: -4.1427 },
    { slug: "southampton", name: "Southampton", lat: 50.9097, lng: -1.4044 },
    { slug: "portsmouth", name: "Portsmouth", lat: 50.8198, lng: -1.088 },
    { slug: "reading", name: "Reading", lat: 51.4543, lng: -0.9781 },
    { slug: "derby", name: "Derby", lat: 52.9225, lng: -1.4746 },
    { slug: "brighton", name: "Brighton", lat: 50.8225, lng: -0.1372 },
    { slug: "aberdeen", name: "Aberdeen", lat: 57.1497, lng: -2.0943 },
    { slug: "swansea", name: "Swansea", lat: 51.6214, lng: -3.9436 },
    { slug: "milton-keynes", name: "Milton Keynes", lat: 52.0406, lng: -0.7594 },
    { slug: "sunderland", name: "Sunderland", lat: 54.9069, lng: -1.3838 },
    { slug: "norwich", name: "Norwich", lat: 52.6309, lng: 1.2974 },
    { slug: "york", name: "York", lat: 53.959, lng: -1.0815 },
    { slug: "oxford", name: "Oxford", lat: 51.752, lng: -1.2577 },
    { slug: "cambridge", name: "Cambridge", lat: 52.2053, lng: 0.1218 },
    { slug: "exeter", name: "Exeter", lat: 50.7184, lng: -3.5339 },
    { slug: "dundee", name: "Dundee", lat: 56.462, lng: -2.9707 },
  ];
}
