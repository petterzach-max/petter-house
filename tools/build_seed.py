"""Build private/seed.json: the 25 starter dinners (read live from their sites) plus starter date ideas and countdowns.
Names and anything personal come from private/people.json, which is never committed."""
import importlib.util, json, os, re, sys, uuid
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('imp', os.path.join(ROOT, 'api', 'import.py')); imp = importlib.util.module_from_spec(spec); spec.loader.exec_module(imp)
sys.stdout.reconfigure(encoding='utf-8')
NS = uuid.UUID('6b1f0f2e-52a5-4d0c-9f0e-0c5a7d3e2512')
rid = lambda s: str(uuid.uuid5(NS, s))
TYPE = {'Quick Beef Stir-Fry': 'Asian', 'Easy Fried Rice': 'Asian', 'Sloppy Joes': 'Beef', 'Sheet Pan Chicken Fajitas': 'Mexican', 'Taco Soup': 'Mexican', 'Teriyaki Chicken': 'Asian', 'Beef Stroganoff': 'Beef',
 'Baked Salmon': 'Fish', 'Creamy Tomato Spinach Pasta': 'Pasta', 'Sesame Chicken': 'Asian', 'Cheeseburger Casserole': 'Beef', 'King Ranch Chicken': 'Mexican', 'Baked Chicken Breasts': 'Chicken', 'Breakfast Burritos': 'Breakfast',
 'Chicken Parmesan': 'Pasta', 'Mac and Cheese': 'Pasta', 'Chicken Enchiladas': 'Mexican', 'BBQ Meatballs': 'Beef', 'Stuffed Pepper Soup': 'Beef', 'Spaghetti Bolognese': 'Pasta', 'Easy Meatloaf': 'Beef',
 'Shepherd’s Pie': 'Beef', 'Chicken and Dumplings': 'Chicken', 'Chicken Taco Chili': 'Mexican', 'Lasagna': 'Pasta'}
plan = open(os.path.join(ROOT, 'PLAN.md'), encoding='utf-8').read().split('## Starter dinners')[1]
rows = re.findall(r'^- (.+?): (\d+) min, serves (\d+), (\d+) ingredients\. (https\S+)', plan, re.M)
names = list(TYPE)
assert len(rows) == 25 == len(names)
def one(x):
    (old, mins, serves, n, url), title = x
    try: r = imp.import_recipe(url)
    except imp.Problem as e: return title, url, str(e)
    # Two lines list several serving toppings at once; split them so each can be checked off.
    ing = []
    for x in r['ingredients']:
        if x.startswith('Desired fajita toppings'): ing += ['Sour cream', 'Avocado', 'Salsa']
        elif x.startswith('hot sauce, sour cream'): ing += ['Hot sauce', 'Sour cream', 'Salsa', 'Avocado']
        else: ing.append(x)
    slow = int(mins) >= 200
    return {'id': rid(url), 'kind': 'recipe', 'data': {'title': title, 'url': r['url'], 'site': r['site'], 'mins': int(mins), 'serves': int(serves), 'ingredients': ing, 'type': TYPE[title], 'slow': slow, 'likes': {}}}
with ThreadPoolExecutor(6) as p: got = list(p.map(one, zip(rows, names)))
bad = [g for g in got if isinstance(g, tuple)]
DATES = [('Cook a new recipe together after bedtime', 1), ('Living room picnic with a movie', 1), ('Board game and dessert night', 1), ('Stargaze from the back yard with hot cocoa', 1), ('Look through old photos and tell the stories', 1), ('Build a playlist from the year you met', 1),
 ('Paint each other’s portrait, no peeking', 1), ('Breakfast for dinner by candlelight', 1), ('Plan a dream trip with no budget', 1), ('Tacos somewhere you have never tried', 0), ('Coffee and a bookstore, pick a book for each other', 0), ('Bowling or mini golf, loser buys dessert', 0),
 ('Sunset walk and ice cream', 0), ('Live music in a small place', 0), ('Farmers market, then cook what you find', 0), ('Dessert only, dressed up', 0), ('Day trip to a small Texas town', 0), ('Redo your first date', 0)]
out = [g for g in got if isinstance(g, dict)]
out += [{'id': rid('date' + t), 'kind': 'dateidea', 'data': {'text': t, 'home': bool(h)}} for t, h in DATES]
out += [{'id': rid('cd' + t), 'kind': 'countdown', 'data': {'title': t, 'date': d, 'yearly': True}} for t, d in [('Christmas', '2026-12-25'), ('Valentine’s Day', '2027-02-14')]]
people = os.path.join(ROOT, 'private', 'people.json')
if os.path.exists(people): out.append({'id': '3a52a76f-07ef-8311-adb4-048ab00900f4', 'kind': 'settings', 'data': json.load(open(people, encoding='utf-8'))})
json.dump(out, open(os.path.join(ROOT, 'private', 'seed.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(out) , 'items;', sum(len(o['data']['ingredients']) for o in out if o['kind'] == 'recipe'), 'ingredient lines; failed:', bad)
