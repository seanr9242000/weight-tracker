# Restaurant orders: design

*2027-01-01. Status: approved by Sean, not built. Replaces step E
(restaurant database test) of feedback batch 1.*

## Why

Sean eats at the same few chains and wants to log his real order there
quickly, with real numbers. A restaurant search service isn't needed for
that. As their docs were summarised on 2027-01-01, Spoonacular and
FatSecret's free plans don't allow keeping nutrition values long term,
which the food log does, and FatSecret Basic refused the open IP setting
Supabase would need. The test was dropped before any call was made.

## Goals

- One button per usual order, opening it ready to adjust and log.
- Easy to log water instead of soda, since he's trying to switch.
- Each item also found on its own in food search.

**Not in this:** online restaurant search, full menus, server changes.
**Would make it a failure:** logging an order takes longer than it does
now, or estimates look like official numbers.

## Approaches

1. **Quick check first (Sean's pick).** Tap opens the order filled in;
   change what's different; log. Two taps when nothing changed.
2. **Log instantly.** Fastest, but always logs the same drink and side.
3. **Main food only.** Simple, but sides and drinks get forgotten.

## The quick check

    Raising Cane's Box Combo                1,790 kcal
      4 chicken fingers          -  1  +
      Fries                      -  1  +
      Texas toast                -  2  +
      Cane's Sauce               -  3  +
      Drink   [Sprite]  Coke  Water
                                  [ Log it ]

(The total above is a placeholder, not a looked-up number.)

- Each part has - and +; 0 leaves it out of this log only.
- Choices are chips, one picked. They open on the order's default every
  time. The total updates as he changes things.
- "Log it" makes one food-log entry, counted as one meal out, with the
  same Undo as today. Its numbers are the adjusted ones.
- Water counts toward the day's water: picking it also logs the drink's
  ounces (30, or 20 at Chipotle) the way the app's own water logging
  does, so the ring and water checks follow. Undo takes back both. Soda
  adds calories and no water. In the food sheet, the water is added when
  the tray is logged, not when the order goes into it.
- Every go-to opens this way from Today and from the food sheet. In the
  food sheet the button adds to the tray instead of logging. Orders he
  saved himself have parts but no choices.
- No limit on go-tos (was three). Lunch and dinner on Today show the
  three used most recently, then "All orders". The food sheet lists all.

## The orders

| Order | Always | Choice (first is the default) |
|---|---|---|
| Chipotle chicken bowl | chicken, white rice, fajitas, green salsa, corn salsa, half cheese, half sour cream, lettuce, vinaigrette; a full chili lime chips; a full side queso | Sprite, Coke, Water (20 oz) |
| Chick-fil-A | 12 ct nuggets, large waffle fries, 2 ranch, 2 Chick-fil-A Sauce | Cherry Coke, Water |
| Raising Cane's Box Combo | 4 chicken fingers, fries, 2 Texas toast, 3 Cane's Sauce | Sprite, Coke, Water |
| Taco Bell (all in one visit) | Chalupa no tomatoes, Doritos Locos Taco, Beefy 5-Layer Burrito no beans, Grilled Cheese Burrito | Nachos with cheese sauce, Cinnamon Twists; and Baja Blast, Water |
| Subway | footlong on white, grilled-style chicken strips, American cheese, onions, lettuce, double ranch; Cool Ranch Doritos | Sprite, Pepsi, Water |
| Potbelly | pizza sandwich (Original size), barbecue chips, Triple Chocolate Chip Cookie | Sprite, Coke, Water |
| Jimmy John's | 8" Turkey Tom no tomato, double mayo; barbecue chips | Powerade, Water |

- All sauces are finished. Chips are the single-serve bag.
- Drinks are 30 oz everywhere except Chipotle (20 oz), logged as that
  many fluid ounces of soda with nothing taken off for ice.
- The existing "My Chipotle bowl" (pollo asado) and "My Chipotle order"
  stay as they are. This one is a new order.

## Where numbers come from

- Each chain's own nutrition page or PDF, with the source and the date
  read in a comment, as Chick-fil-A's are now.
- "exact" only for a value copied as published. Anything summed, halved,
  doubled or adjusted ("no beans", "extra mayo") is "estimate", and so
  are drinks.
- If a chain doesn't publish an item, use the closest published item or
  another source, mark it "estimate" and tell Sean which ones.
- Added sugar follows the existing Chick-fil-A rule in `food-data.js`.
- Sean sees the full numbers table before it ships.

## Left to the builder

- New foods and meals go in `food-data.js`; `mergeSeed` carries them to
  installed phones. Chick-fil-A's food items already exist.
- The phone already has a saved go-to list, so the new orders must be
  added to it once. One he later takes off must stay off.
- One set of fountain drinks shared by all chains, scaled by ounces.
- Tests for the order math, choices, the one-time add and recent-first
  order. Check at phone width. Bump `version.js` and `sw.js`.
