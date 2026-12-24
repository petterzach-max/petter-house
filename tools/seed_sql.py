"""Turn private/seed.json into private/seed.sql for the Supabase SQL editor. Never overwrites anything already there."""
import json, os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'private')
rows = json.load(open(os.path.join(R, 'seed.json'), encoding='utf-8'))
body = json.dumps(rows, ensure_ascii=True)
assert '$seed$' not in body
open(os.path.join(R, 'seed.sql'), 'w', encoding='utf-8', newline='\n').write(
    "insert into items (id, kind, data) select (r->>'id')::uuid, r->>'kind', r->'data' from jsonb_array_elements($seed$" + body +
    "$seed$::jsonb) r on conflict (id) do nothing;\nselect kind, count(*) from items group by 1 order by 1;\n")
print(len(rows), 'rows,', len(body), 'characters')
