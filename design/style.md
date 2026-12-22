# Sidequest: style

Warm and editorial. Cards led by photos. Pill-shaped filters and buttons. Cards have 20 px corners and are told
apart by tone and 1 px lines, never shadows. One primary action per screen, in the primary colour.

## Colours
| Role | Light | Dark |
|---|---|---|
| Primary (main button, active tab) | #B6201B | #FFB4AA |
| Text on primary | #FFFFFF | #561E19 |
| Secondary (distance, "Free") | #006A63 | #80D5CB |
| Filter chip when on | #99EFE5 | #007068 |
| Text on chip when on | #00201D | #FFFFFF |
| Background | #FFF8F7 | #1E100E |
| Cards | #FFFFFF | #271816 |
| Quiet panels | #FFF0EE | #3B2623 |
| Text | #271816 | #F9DCD8 |
| Secondary text | #5B403D | #E3BEB9 |
| Lines | #E3BEB9 | #5B403D |

Dark quiet panels, dark lines and the text-on colours were filled in by us. All text pairs pass 4.5 to 1.

Logo: the Sidequest Loop mark (cobalt #2347C9 square, white winding route, orange #FF8A3D sun) next to the
"Sidequest" wordmark set in the heading serif. Logo colours stay the same in dark mode.

## Type
- Headings: the system serif (New York on iPhone, Noto Serif on Android), semibold.
- Text: the system sans (SF Pro, Roboto).
- Scale: 12, 14, 16, 20, 24, 32 (40 and 64 only on the website hero). All sizes follow the phone's text size setting.

## Spacing and shape
- Spacing scale: 4, 8, 12, 16, 24, 32, 48. Screen edges 16 on phones, 32 on wide screens.
- Corners: cards and panels 20, thumbnails 12, chips and buttons fully round.
- Touch targets at least 44 pt (48 dp on Android). Buttons 48 tall, chips 44.

## Map
- Streets use the map colours in tokens.json: mapLand, mapPark, mapWater, mapRoad for streets, mapMajorRoad for main
  roads with a mapRoad edge, line for railways. Place names are 12, in secondary text with a mapLand outline.
  No shops, bus stops or other icons, so the price pins stand out.
- Exact place: a price pill with a small tip that touches the spot.
- Approximate place: a price pill with a 2 px dashed edge and no tip, centred on the area. When chosen, the pill is
  solid and a dashed circle 128 wide sits around it.
- Group: a 44 px circle with a number, in the "chip when on" colours with a 2 px edge in the card colour.
- Chosen pin or group: primary colour, on top of the others.
- Credit: size 12, on a card-coloured pill just above the bottom card. It stays visible in every state.

## Icons
Line icons, 1.8 stroke, round ends, 20 or 24 size, drawn in the text colour. Same set on every platform
(Lucide-style shapes).

## Layout
- Phone: tab bar at the bottom, main action in the lower half (the floating "Help me choose", "Book on Viator",
  "Search this area").
- Wide screens (900 and up): the tabs move to a top bar beside the logo, cards go 3 or 4 across, Details goes two
  columns and the Map gets a list panel on the left.
