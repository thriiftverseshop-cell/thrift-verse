// Inventory gates that decide whether a generated landing page is indexable.
//
// The catalogue is small (a few hundred verified products), and city x category
// combinations fragment it further. Publishing near-empty pages across a large
// generated URL space is the doorway-page pattern Google demotes whole domains
// for - the classification is sitewide, not per-URL. So every generated page
// checks its own inventory and downgrades itself rather than shipping thin.
//
// Each decision is a function, not a bare comparison at the call site: a page's
// `robots` tag, its links from other pages, and its sitemap entry all have to
// agree, and they only agree by construction if they ask the same question.
// Raise the numbers as the catalogue grows and all three follow.

const CATEGORY_INDEX_MIN = 10
/** Any inventory at all. Below this a city page is seller-acquisition only. */
const CITY_INDEX_MIN = 1
const COMBO_INDEX_MIN = 8

export const isCategoryIndexable = (productCount: number) =>
  productCount >= CATEGORY_INDEX_MIN

export const isCityIndexable = (productCount: number) =>
  productCount >= CITY_INDEX_MIN

export const isComboIndexable = (productCount: number) =>
  productCount >= COMBO_INDEX_MIN

// There is deliberately no render gate. A combo below COMBO_INDEX_MIN still
// renders - it just does so noindex. The previous shouldRedirectCombo() sent
// thin combos to their city page via permanentRedirect(), which silently did
// not work: these routes are ISR, so Next baked the redirect into the cached
// payload and served an HTTP 200 with an empty body. 82 of 96 combos were
// answering 200 with zero words. Rendering noindex is both honest to crawlers
// and useful to the reader who landed there.
