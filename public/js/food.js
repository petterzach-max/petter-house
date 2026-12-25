// Kitchen logic with no screen code: read ingredient lines, combine them, sort by aisle,
// write the line for Siri, and suggest dinners. Tested in tests/index.html.

const UNITS = {
  c: 'cup', cup: 'cup', cups: 'cup', tablespoon: 'tbsp', tablespoons: 'tbsp', tbsp: 'tbsp', tbsps: 'tbsp', tbs: 'tbsp', teaspoon: 'tsp', teaspoons: 'tsp', tsp: 'tsp', tsps: 'tsp',
  pound: 'lb', pounds: 'lb', lb: 'lb', lbs: 'lb', ounce: 'oz', ounces: 'oz', oz: 'oz', quart: 'quart', quarts: 'quart', pint: 'pint', pints: 'pint', g: 'g', grams: 'g', kg: 'kg', ml: 'ml',
  can: 'can', cans: 'can', jar: 'jar', jars: 'jar', package: 'pack', packages: 'pack', pkg: 'pack', packet: 'pack', packets: 'pack', bag: 'bag', bags: 'bag', box: 'box', boxes: 'box',
  carton: 'carton', cartons: 'carton', container: 'tub', tub: 'tub', bottle: 'bottle', clove: 'clove', cloves: 'clove', bunch: 'bunch', bunches: 'bunch', head: 'head', heads: 'head',
  stalk: 'stalk', stalks: 'stalk', rib: 'stalk', ribs: 'stalk', sprig: 'sprig', sprigs: 'sprig', slice: 'slice', slices: 'slice', stick: 'stick', sticks: 'stick', pinch: 'pinch', dash: 'pinch', handful: 'handful', batch: 'batch',
};
const CONTAINERS = 'cans?|jars?|packages?|pkgs?|packets?|bags?|boxes|box|cartons?|containers?|tubs?|bottles?';
const DROP = new Set(('chopped diced minced sliced shredded grated fresh pitted freshly squeezed freshly-squeezed peeled drained rinsed softened melted boneless skinless bone-in skin-on uncooked cooked thinly thickly finely '
  + 'roughly coarsely very a an the plus more extra for to into taste serving serve garnish divided optional about approximately and packed lean low sodium low-sodium reduced reduced-sodium lightly beaten '
  + 'cubed torn halved quartered trimmed ripe organic unsalted salted good quality large medium small size extra-large heaping scant level warm cold hot uncut condensed room temperature toasted crumbled crushed mashed homemade '
  + 'store-bought bulk prepared pre-cooked precooked leftover each big inch x').split(' '));
const ADJ = new Set('dry dried fresh white red yellow green black brown flour corn plain vietnamese thai italian mexican beef chicken vegetable turkey mild hot sweet light dark whole heavy frozen smoked'.split(' '));
const PLURAL = [
  [/\btomatoes\b/g, 'tomato'], [/\bpotatoes\b/g, 'potato'], [/\bleaves\b/g, 'leaf'],
  [/\b(onion|carrot|egg|breast|thigh|drumstick|bean|tortilla|pepper|mushroom|lime|lemon|avocado|noodle|bun|roll|chile|chili|apple|banana|cube|sausage|liver|fillet|shell|crumb|breadcrumb|pea|olive|scallion|shallot|pickle|clove)s\b/g, '$1'],
];
const SAME = [
  [/^(yellow|brown|white|sweet|sweet yellow) onion$/, 'onion'], [/^(kosher|sea|table|fine|cooking|coarse|fine sea|coarse kosher) salt$/, 'salt'],
  [/^(freshly-ground |ground |cracked )?(black )?pepper$/, 'black pepper'], [/^(extra-virgin|virgin) olive oil$/, 'olive oil'],
  [/^(all-purpose|plain|ap) flour$/, 'flour'], [/^(white|granulated) sugar$/, 'sugar'], [/^beef mince$/, 'ground beef'], [/^(garlic clove|clove garlic)$/, 'garlic'],
  [/^(scallion|spring onion)$/, 'green onion'], [/^(heavy whipping|heavy|whipping|double|thickened) cream$/, 'heavy cream'], [/^whole milk$/, 'milk'], [/^parmesan$/, 'parmesan cheese'],
  [/^(dried |dry |unseasoned |plain )?bread ?crumb$/, 'breadcrumb'], [/^(chicken|beef) stock$/, '$1 broth'], [/^(part-skim |whole-milk )?mozzarella( cheese)?$/, 'mozzarella cheese'],
  [/^(dried )?bay leaf$/, 'bay leaf'], [/^cumin$/, 'ground cumin'], [/^(cilantro|parsley|basil|sage|thyme) leaf$/, '$1'],
  [/^whole green onion$/, 'green onion'], [/^celery (ribs?|stalks?|hearts?)$/, 'celery'], [/^(lime|lemon|tomato|onion) wedges?$/, '$1'], [/^(rosemary|thyme|sage|dill|mint) sprigs?$/, '$1'], [/^garlic (bulb|head)s?$/, 'garlic'], [/^feta$/, 'feta cheese'], [/^monterey jack$/, 'monterey jack cheese'], [/^jalape[nñ]o$/, 'jalapeño pepper'], [/^jalapeno pepper$/, 'jalapeño pepper'], [/^(fine grain sea|fine-grain sea) salt$/, 'salt'], [/^parmes\S* reg+i\S*$/, 'parmesan cheese'], [/^(sharp )?cheddar$/, 'cheddar cheese'], [/^salt pepper$/, 'salt'], [/^canned tomato sauce$/, 'tomato sauce'], [/^panko( bread ?crumb)?$/, 'panko breadcrumb'], [/^tomato with .*chil\S*$/, 'tomato with green chile'],
];
const SHOW = { breadcrumb: 'breadcrumbs', 'panko breadcrumb': 'panko breadcrumbs', 'bay leaf': 'bay leaves', 'tomato with green chile': 'canned tomatoes with green chiles' };
const PANTRY = [
  /^salt$/, /^black pepper$/, /\b(olive|vegetable|canola|avocado|coconut|sesame|cooking) oil\b(?! mayo)/, /^tamari/, /^oil$/, /cooking spray/, /^((light |dark )?brown |powdered )?sugar$/, /^flour$/, /corn ?starch/, /baking (soda|powder)/,
  /vinegar/, /\bpowder$/, /^(dried|ground) (?!beef|pork|turkey|chicken|lamb|bread|egg|lentil|\S* ?(?:bean|chile|chili)$)/, /paprika/, /oregano/, /cinnamon/, /nutmeg/, /cayenne/, /bay leaf/, /red pepper flake/,
  /^(italian|cajun|poultry) seasoning/, /vanilla/, /^honey$/, /^soy sauce$/, /worcestershire/, /^ketchup$/, /^((yellow|dijon) )?mustard$/, /fennel seed/, /sesame seed/,
];
export const AISLES = ['Produce', 'Meat & seafood', 'Dairy & eggs', 'Bread & tortillas', 'Frozen', 'Pantry', 'Everything else'];
const AISLE_RULES = [
  ['Frozen', /frozen/],
  ['Bread & tortillas', /^(?!.*(crumb|chip)).*(tortilla|\bbread\b|\bbun\b|\broll\b|bagel|pita\b|biscuit|baguette|muffin)/],
  ['Pantry', /coconut milk|orzo|tamari|nutritional yeast|tomato with|broth|stock\b|bouillon|soup|sauce|paste|canned|noodle|pasta|spaghetti|penne|macaroni|rice\b|(black|kidney|pinto|white|cannellini|garbanzo|refried|baked|chili) bean|lentil|seasoning|powder|salsa|breadcrumb|cracker|oil\b|vinegar|sugar|flour|starch|honey|ketchup|mustard|mayo|peanut|chip|oat|quinoa|wine|gelatin|spray|dried|ground (cumin|cinnamon|nutmeg|ginger)|paprika|cayenne|salt|black pepper|flake|seed|olive\b|vanilla|bay leaf|green (chile|chili)|syrup|relish|pickle|sherry|hoisin|sriracha|rotel/],
  ['Dairy & eggs', /milk|cheese|butter|cream|yogurt|\begg\b|half (and|&) half|parmesan|mozzarella|cheddar|ricotta|feta|queso|monterey/],
  ['Meat & seafood', /beef|chicken|pork|turkey|sausage|bacon|ham\b|steak|sirloin|salmon|shrimp|fish|tilapia|cod\b|lamb|meatball|pancetta|brisket|roast|tuna|liver|prosciutto|chorizo|pepperoni/],
  ['Produce', /onion|garlic|tomato|potato|carrot|celery|pepper|lettuce|spinach|kale|cilantro|parsley|basil|thyme|rosemary|sage|mint|dill|lime|lemon|avocado|mushroom|broccoli|cauliflower|zucchini|squash|corn|cabbage|cucumber|apple|banana|berr|ginger|jalape|shallot|green bean|asparagus|\bpea\b|fruit|orange|grape|salad|guacamole|chive|slaw|arugula|leek|parsnip|tarragon|pico de gallo/],
];

const FRAC = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅙': '1/6', '⅚': '5/6', '⅕': '1/5' };
const toNum = (s) => s.trim().split(/[\s-]+/).reduce((t, p) => { if (p.includes('/')) { const [a, b] = p.split('/'); return t + (+b ? a / b : 0); } return t + (+p || 0); }, 0);
const NUM = '(?:\\d+[ -]+\\d+/\\d+|\\d+/\\d+|\\d*\\.\\d+|\\d+)';
const UNIT_WORDS = Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|');
const words = (s, keep = false) => (s.match(/[\p{L}&][\p{L}'&-]*/gu) || []).map((w) => w.replace(/^-|-$/g, '')).filter((w) => w && (keep || !DROP.has(w)));

/** "1 1/2 lb boneless chicken breasts, cubed" -> { qty: 1.5, unit: 'lb', name: 'chicken breasts', key: 'chicken breast' } */
export function parseLine(line) {
  const orig = String(line);
  let s = orig.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#0?39;|&rsquo;|’/g, "'");
  s = s.replace(/[½⅓⅔¼¾⅛⅜⅝⅞⅙⅚⅕]/g, (c) => ` ${FRAC[c]}`).replace(/⁄/g, '/').replace(/[–—]/g, '-').toLowerCase();
  for (let i = 0; i < 5 && /\([^()]*\)/.test(s); i++) s = s.replace(/\([^()]*\)/g, ' ');
  s = s.replace(/[()]/g, ' , ').replace(/\$[\d.]+\*?/g, ' ').replace(/[*•▢]/g, ' ').replace(/(\d)- (?=to \d)/g, '$1 ').replace(/(\d)-(?=(?:lb|lbs|pound|pounds)\b)/g, '$1 ').replace(/\bextra virgin\b/g, 'extra-virgin').replace(/\ball purpose\b/g, 'all-purpose').replace(/\bhalf (?:and|&|n|'n'?) half\b/g, 'half-&-half').replace(/\b(?:juice|zest)(?: and (?:juice|zest))? (?:of|from) /g, '').replace(/\bof (?:your )?choice\b/g, ' ').replace(/\bworcestershire sauce\b/g, 'worcestershire').replace(/\bhot sauce\b/g, 'hot-sauce').replace(/\bw\/ ?(?=[a-z])/g, 'with ').replace(/^[^:]*toppings?:/, '').replace(/ \+ .*/, '').replace(/\s+/g, ' ').trim().replace(/^[-,. ]+/, '');
  s = s.replace(/^(?:heaping|scant|generous|about|approximately|approx\.?) (?=\d)/, '');
  // "800g / 28 oz" keeps the ounces, "1 lb / 500g" keeps the pounds
  s = s.replace(/^\d+(?:\.\d+)?(?:\s*(?:-|to)\s*\d+(?:\.\d+)?)?\s*(?:g|kg|ml|l)\s*\/\s*/, '').replace(/^([\d/. ]+\s*[a-z]+)\s*\/\s*\d+(?:\.\d+)?\s*(?:g|kg|ml|l)\b/, '$1');
  let qty = null, unit = '', m;
  if ((m = s.match(new RegExp(`^${NUM}[ -]*(?:oz|ounces?)\\.? (${CONTAINERS})\\b`)))) { // "15 oz can black beans" is one can
    qty = 1; unit = UNITS[m[1]] || 'can'; s = s.slice(m[0].length);
  } else if ((m = s.match(new RegExp(`^(${NUM})(?:\\s*(?:-|to|or)\\s*(${NUM}))?\\s*`)))) {
    qty = toNum(m[1]); if (m[2]) qty = Math.max(qty, toNum(m[2])); // a range: buy enough
    s = s.slice(m[0].length);
  } else if ((m = s.match(/^half (?:of )?(?:an? |the )/))) { qty = 0.5; s = s.slice(m[0].length); }
  else if (/^an? /.test(s)) { qty = 1; s = s.replace(/^an? /, ''); }
  s = s.trim();
  if (/^(large|medium|small|heaping|level|scant|whole) /.test(s)) { const rest = s.replace(/^\w+ /, ''); if (UNITS[(rest.match(/^[a-z]+/) || [''])[0]]) s = rest; }
  m = s.match(/^([a-z]+)\.?(?=\s|$)/);
  if (m && Object.hasOwn(UNITS, m[1]) && s.slice(m[0].length).trim()) { unit = unit || UNITS[m[1]]; s = s.slice(m[0].length).trim(); }
  s = s.replace(new RegExp(`^(?:plus|\\+|and) ${NUM} (?:${UNIT_WORDS})\\.? `), '').replace(/^of /, '');
  if ((m = s.match(new RegExp(`^${NUM} ?(${UNIT_WORDS})\\.? `)))) { s = s.slice(m[0].length); m = s.match(/^([a-z]+)\b/); if (m && new RegExp(`^(${CONTAINERS})$`).test(m[1])) { unit = UNITS[m[1]]; s = s.slice(m[0].length).trim(); } } // "1 20oz. can pineapple"
  s = s.replace(new RegExp(`^${NUM} `), '');
  const canned = unit === 'can' || /\bcan(s|ned)?\b/.test(orig.toLowerCase().replace(/\bcan (?:also|sub|use|be|add|swap|replace|omit|skip|leave|do|make|buy)\w*/g, ''));
  s = s.split(/;| - | such as | preferably | with juice| w\/ ?juice/)[0];
  // Keep reading past commas while there is nothing but describing words so far ("boneless, skinless chicken")
  const bits = s.split(','); s = bits[0];
  for (let i = 1; i < bits.length && !words(s).length; i++) s += ` ${bits[i]}`;
  if (/crushed red pepper|red pepper flake/.test(s)) return { qty, unit, name: 'red pepper flakes', key: 'red pepper flake', canned: false };
  if (/^salt (and|&) /.test(s) || /^(?:(?:kosher|sea|fine|coarse|flaky|grain) ){1,3}salt (and|&) /.test(s)) return { qty: null, unit: '', name: 'salt', key: 'salt', canned: false };
  const parts = s.split(/ or |\s*\/\s*(?=[a-z])/);
  if (parts.length > 1) { const left = words(parts[0]); s = !left.length || left.every((w) => ADJ.has(w)) ? parts[parts.length - 1] : parts[0]; }
  s = s.split(/ for (?!sale)| to taste| at room| cut into| from a| plus /)[0];
  let name = words(s).join(' ').replace(/^(?:& )+|(?: &)+$/g, '').replace('hot-sauce', 'hot sauce').replace('half-&-half', 'half & half');
  if (/\btomato(es)?$/.test(name) && !/sun-dried|cherry|grape|roma/.test(name) && (canned || (unit === 'oz' && qty >= 8) || /crushed|stewed/.test(s))) {
    if (unit === 'oz') { qty = 1; unit = 'can'; }
    const style = (s.match(/diced|crushed|whole|stewed|fire-roasted/) || [''])[0];
    name = `canned ${style ? `${style} ` : ''}tomatoes`;
  }
  if (!name) name = words(s, true).join(' ') || orig.trim().toLowerCase().slice(0, 60);
  let key = name;
  for (const [re, to] of PLURAL) key = key.replace(re, to);
  for (const [re, to] of SAME) if (re.test(key)) { key = key.replace(re, to); name = SHOW[key] || key; break; }
  if (canned && !/^canned/.test(key) && aisleOf(key) === 'Produce') { key = `canned ${key}`; name = `canned ${name}`; }
  if (key === 'garlic' && !unit) unit = 'clove';
  return { qty, unit, name, key, canned };
}

export const isPantry = (key) => PANTRY.some((re) => re.test(key));
export const aisleOf = (key) => (AISLE_RULES.find(([, re]) => re.test(key)) || ['Everything else'])[0];
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

const NICE = [[0.125, '⅛'], [0.25, '¼'], [0.333, '⅓'], [0.5, '½'], [0.667, '⅔'], [0.75, '¾'], [1, '']];
export function niceNum(n) {
  let w = Math.floor(n + 0.04); const f = n - w;
  let frac = '';
  if (f > 0.06) { const hit = NICE.reduce((a, b) => (Math.abs(b[0] - f) < Math.abs(a[0] - f) ? b : a)); if (hit[0] === 1) w += 1; else frac = hit[1]; }
  return `${w || !frac ? w : ''}${frac}`;
}
/** Amounts in the same family add up; different kinds are listed side by side. */
export function amountText(list) {
  const sum = {};
  for (const { qty, unit } of list) if (qty) {
    const [u, k] = unit === 'tsp' ? ['tbsp', 1 / 3] : unit === 'lb' ? ['oz', 16] : [unit, 1];
    sum[u] = (sum[u] || 0) + qty * k;
  }
  if (sum.tbsp && (sum.tbsp >= 4 || sum.cup)) { sum.cup = (sum.cup || 0) + sum.tbsp / 16; delete sum.tbsp; }
  return Object.entries(sum).map(([u, n]) => {
    if (u === 'oz' && n >= 16) return `${niceNum(n / 16)} lb`;
    if (u === 'tbsp' && n < 1) return `${niceNum(n * 3)} tsp`;
    const plural = n > 1 && !['tbsp', 'oz', 'g', 'kg', 'ml'].includes(u) ? (/(ch|sh|x)$/.test(u) ? 'es' : 's') : '';
    return u ? `${niceNum(n)} ${u}${plural}` : niceNum(n);
  }).join(' + ');
}

/** recipes: [{title, ingredients}], fixes: {key: {name?, pantry?, aisle?, skip?}} -> shopping rows, in aisle order */
export function combine(recipes, fixes = {}) {
  const rows = new Map();
  for (const r of recipes) for (const line of r.ingredients || []) {
    if (/^\W*or /i.test(line)) continue; // "or replace the milk with cream" is a tip, not something to buy
    const p = parseLine(line); if (!p.key || /^((hot|warm|cold|ice) )?water$/.test(p.key)) continue;
    const fix = fixes[p.key] || {}; if (fix.skip) continue;
    const key = fix.name ? fix.name.toLowerCase() : p.key;
    if (!rows.has(key)) rows.set(key, { key, raw: p.key, name: cap(fix.name || p.name), aisle: fix.aisle || aisleOf(p.key), pantry: fix.pantry ?? isPantry(p.key), amounts: [], from: [], lines: [] });
    const row = rows.get(key); row.amounts.push({ qty: p.qty, unit: p.unit }); row.lines.push(line);
    if (!row.from.includes(r.title)) row.from.push(r.title);
  }
  return [...rows.values()].map((r) => ({ ...r, amount: amountText(r.amounts) }))
    .sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || a.name.localeCompare(b.name));
}

/** The one My H-E-B list this app uses, named in the steps. */
export const HEB_LIST = 'Petter House';
/** Lines to paste into Siri. Leave the list name out: "to Petter House list in My H-E-B" failed on the real iPhone, this wording worked. Eight items is the most Siri took in one line there. Commas and "and" separate items for Siri, so names can't contain them. */
export function siriLines(names, size = 8) {
  const clean = [...new Set(names.map((n) => n.toLowerCase().replace(/ and /g, ' & ').replace(/[,.;:"“”()[\]/\\*]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean))];
  const out = [];
  for (let i = 0; i < clean.length; i += size) {
    const g = clean.slice(i, i + size);
    out.push({ count: g.length, text: `Add ${g.length > 1 ? `${g.slice(0, -1).join(', ')} and ${g[g.length - 1]}` : g[0]} in My H-E-B` });
  }
  return out;
}
export const hebSearch = (name) => `https://www.heb.com/search?q=${encodeURIComponent(name)}`;

// ---------- suggestions ----------
export const love = (r) => Object.values(r.likes || {}).reduce((a, b) => a + (b || 0), 0);
/** Higher is better. Loved dinners and ones you haven't had lately rise; long cooks sink on weeknights. */
export function score(r, { date, last = {}, usedTypes = [], rand = Math.random } = {}) {
  if (Object.values(r.likes || {}).some((v) => v < 0)) return -Infinity;
  const day = date ? new Date(`${date}T12:00`).getDay() : 0, weekend = day === 0 || day === 6;
  const ago = last[r.id] && date ? Math.abs(Date.parse(date) - Date.parse(last[r.id])) / 864e5 : 60;
  let s = love(r) * 1.5 + Math.min(ago, 45) / 9;
  if (ago < 8) s -= 12;
  if (!weekend && (r.mins || 0) > 60 && !r.slow) s -= 5;
  if (!weekend && r.mins && r.mins <= 35) s += 1.5;
  s -= 3 * usedTypes.filter((t) => t && t === r.type).length;
  return s + rand() * 4;
}
export function pick(recipes, opts = {}) {
  const skip = new Set(opts.exclude || []);
  let best = null, top = -Infinity;
  for (const r of recipes) { if (skip.has(r.id)) continue; const s = score(r, opts); if (s > top) { top = s; best = r; } }
  return best;
}

/** A starting name from a recipe link: ".../recipe/16354/easy-meatloaf/" gives "Easy Meatloaf". */
export function titleFromUrl(url) {
  let parts = []; try { parts = decodeURIComponent(new URL(url).pathname).split('/'); } catch { return ''; }
  const slug = parts.filter((p) => /[a-z]{3}/i.test(p) && !/^(recipes?|food|cooking)$/i.test(p)).pop() || '';
  return slug.replace(/\.\w+$/, '').replace(/[-_](recipe)?[-_]?\d{4,}$/i, '').replace(/[-_]recipe$/i, '').replace(/[-_]+/g, ' ').trim().replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase()).slice(0, 80);
}
