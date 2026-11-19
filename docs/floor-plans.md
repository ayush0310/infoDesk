# Preparing floor plans

Patients use the floor plan on a small phone screen to find a room. A clear, simple plan matters
more than an accurate architectural drawing.

## What a good plan looks like

- **One image per floor**, the whole floor, with north (or the main entrance) always on the same
  side for every floor.
- **Simple shapes:** rooms as rectangles, corridors as white space. Leave out furniture,
  dimensions, wall thickness, electrical/IT markings and legends.
- **Big, short labels:** room name and number as on the door sign ("22 Pharmacy"). Use at least
  14 pt text at the size you export.
- **Mark** entrances, lifts, stairs, ramps, toilets and waiting areas. Patients use these as
  landmarks.
- **High contrast:** black lines and text on white. Use colour only lightly, e.g. light fills for
  OPDs.

## Making the plan

Any of these free tools works. Trace over a photo or scan of the architect's drawing.

- **draw.io / diagrams.net** (https://app.diagrams.net): rectangles + text, File → Export as → PNG.
- **Figma** (free plan): frames and text, Export → PNG at 2x.
- **Inkscape** (desktop): File → Export → PNG Image.

Export as **PNG, about 2000 px wide**. The admin converts it to a small WebP automatically.
If you only have a PDF, open it in any of the tools above and export a PNG, or ask the developer
to render it as was done for `docs/floor-plans/ground-floor.pdf`.

Keep the source file (`.drawio`, Figma link, `.svg`) in `docs/floor-plans/` so the plan can be
updated later.

## After uploading

1. Upload in **Map editor** (see [content-guide.md](content-guide.md)).
2. Place a pin on each room's **door** (not the middle of the room).
3. Draw routes along corridors, from door to door.
4. Walk each route on site with a phone and fix anything confusing.

Pins and routes are stored as percentages of the image. A sharper or recoloured export of the
**same drawing** (same framing) keeps them in place. If the layout or framing changes, re-check
the pins.

## Pictograms and signage

The app uses one pictogram per kind of place (registration, pharmacy, lab, X-ray, toilet, lift, …).
The list is in `packages/shared/src/pictograms.ts`; each icon is available as
`https://<your-site>/pictograms/<key>.svg` (for example `/pictograms/pharmacy.svg`).

- Use **the same pictograms on the physical signs** at each counter, so patients can match the
  picture on their phone with the sign on the wall.
- Print signs large (at least 15 cm), black or dark green on white, with the Hinglish name and room
  number under the icon.
- Put the **"you are here" QR code** next to the sign (see the QR codes page in the admin).

The icons come from Health Icons (https://healthicons.org, CC0 public domain) and Material Symbols
(Apache 2.0), so they can be printed freely.
