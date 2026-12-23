# The unit workbook

One row per unit, in the workbook for your project type (`workbooks/`).

1. **Keep the headers** as they are, and the Units sheet first.
2. **Unit ID** first: the ID used in your file names (and API). No two rows share one.
3. **Where it is:** a column per level, such as Building, Floor and Residence. Write
   the same name the same way on every row.
4. **Status, type** and other choices: pick from the dropdown (the Options sheet).
5. **Areas and prices:** plain numbers, no currency or unit in the cell. Leave a price
   empty when it isn't public.
6. **Your own columns** go after ours: View, Furnishing, Service charge… Each can become
   a filter, a number range or a line on the unit's card.

The sheet "How to fill it in" explains every column.

**Sending an update:** the same workbook with the same Unit IDs. Only filled cells
change anything, and no unit is ever deleted by an update.

## Landmarks and colours (optional sheets)

- **Landmarks:** a row per place nearby. *Group* is what visitors show and hide (Shopping,
  Schools…). *X %* and *Y %* are its place on the picture from the left and top; leave them
  empty to place it by hand. For a route to it, fill *From* (a place on the same picture),
  *Travel* (Car, Walk, Bike, Public transport), *Distance* and *Time*. Repeat the row for
  another way there.
- **Colours:** the colour of each filter option, as `#2563eb` or a name such as blue. With
  `Amenities` under *Filter*, the row is for a group of pins, and *Icon*, *Style* (Label,
  Badge, Glyph, Dot) and *Size* count too.
- The sheet *Lists* has the built-in icons' names.
