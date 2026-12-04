// These files remain in the public archive after they rotate out of the date menu.
export const earlier = 'captures/2026-11-23T08-34-30-697Z.json';
export const later = 'captures/2026-11-23T09-07-16-077Z.json';
export const archive = [
  {path:earlier, capturedAt:'2026-11-23T08:34:30.697Z'},
  {path:later, capturedAt:'2026-11-23T09:07:16.077Z'}
];
const stream = 'https://coolcode.ca/streamatlas/';
export const examples = {
  contrast: {
    page:stream, view:'violations', rule:'color-contrast',
    lesson:'Stream Atlas repeated a station number on each card. The checker flagged the contrast at 34 locations. A shared text style could explain the repetition. Check one station number against its background, then verify the others.'
  },
  buttons: {
    page:stream, view:'violations', rule:'label-content-name-mismatch',
    lesson:'The checker flagged 34 save controls on Stream Atlas. Someone using voice commands may say the words printed on a button. The name exposed to assistive technology should include those same words so the command can find it.'
  },
  changes: {
    page:stream, view:'changes', rule:'',
    lesson:'The earlier Stream Atlas check flagged 34 station numbers and 34 save controls. None of those 68 findings appeared in the next check. The reports cannot tell us whether a fix, a layout change or different content explains the difference.'
  },
  review: {
    page:'https://coolcode.ca/civiclookup/', view:'incomplete', rule:'color-contrast',
    lesson:'On Civic Lookup, the checker could not decide whether this item had enough contrast. First see whether it conveys information or is purely decorative. If it carries meaning, check the actual colours against the background.'
  }
};
export function nextStep(row) {
  if (row.change === 'No longer observed') return 'Check the equivalent element on the newer page. Its location in the page code may have changed.';
  if (row.rule === 'color-contrast') return 'If this is meaningful text, measure its colour against the background where it appears. Check hover and keyboard focus states too.';
  if (row.rule === 'label-content-name-mismatch') return 'Compare the visible words with the accessible name in the browser’s accessibility inspector. Try activating the control by voice using the visible words.';
  if (row.rule === 'aria-prohibited-attr') return 'Inspect the element’s role and check whether it supports the accessibility attributes used here.';
  return 'Inspect this location on the matching page version. Use the rule guidance when available and test the interaction yourself.';
}
