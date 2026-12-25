"""Reads a recipe page and returns its title, ingredients, time and servings (never the directions; the app links back).

Only the signed-in house account can call this, only public web addresses are fetched, and only parsed
recipe fields are returned, so it can't be used as an open proxy. Standard library only.
"""
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, urljoin
import html, http.client, ipaddress, json, os, re, socket, urllib.request, zlib

MAX_BYTES = 4_000_000
UA = 'Mozilla/5.0 (compatible; RecipeImport/1.0)'


class Problem(Exception):
    def __init__(self, code, text):
        super().__init__(text)
        self.code = code


PUBLIC = {
    'SUPABASE_URL': 'https://zdanmtjgfzhetgcgzkzb.supabase.co',
    'SUPABASE_PUBLISHABLE_KEY': 'sb_publishable_8gemHYBktQtA33URSYsR_Q_hzOwNAdb',  # public by design
    'HOUSE_EMAIL': 'petterhouse@example.com',
}

def config():
    """The public Supabase URL, key and account (the same values as public/config.js)."""
    return tuple(os.environ.get(k) or v for k, v in PUBLIC.items())


def check_signed_in(header):
    if os.environ.get('HOUSE_DEV') == '1':  # set only by tools/dev_server.py
        return
    if not header or not header.startswith('Bearer ') or len(header) > 5000:
        raise Problem(401, 'Please sign in first.')
    url, key, email = config()
    if not (url and key and email):
        raise Problem(500, 'Recipe importing isn’t set up yet. You can paste the ingredients instead.')
    req = urllib.request.Request(url + '/auth/v1/user', headers={'Authorization': header, 'apikey': key})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            user = json.load(r)
    except Exception:
        raise Problem(401, 'Please sign in again.')
    if (user.get('email') or '').lower() != email.lower():
        raise Problem(403, 'This account can’t import recipes.')


def public_ip(host, port):
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except (socket.gaierror, UnicodeError):
        raise Problem(400, 'That web address doesn’t exist. Check the link.')
    ips = [ipaddress.ip_address(i[4][0].split('%')[0]) for i in infos]
    if not ips or not all(ip.is_global and not ip.is_multicast for ip in ips):
        raise Problem(400, 'That link isn’t a public web page.')
    return str(next((ip for ip in ips if ip.version == 4), ips[0]))


def fetch(url, hops=6):
    """Connects to the exact address that was checked, so a name can't switch to a private one in between."""
    for _ in range(hops):
        try:
            u = urlparse(url)
            port = u.port or (443 if u.scheme == 'https' else 80)
        except ValueError:
            raise Problem(400, 'Paste the full link to the recipe page, starting with https.')
        if u.scheme not in ('http', 'https') or not u.hostname or u.username or port not in (80, 443):
            raise Problem(400, 'Paste the full link to the recipe page, starting with https.')
        ip = public_ip(u.hostname, port)
        c = (http.client.HTTPSConnection if u.scheme == 'https' else http.client.HTTPConnection)(u.hostname, port, timeout=9)
        c._create_connection = lambda addr, *a, _ip=ip, **k: socket.create_connection((_ip, addr[1]), *a, **k)
        try:
            c.request('GET', (u.path or '/') + ('?' + u.query if u.query else ''), headers={
                'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en',
                'Accept-Encoding': 'gzip', 'Connection': 'close'})
            r = c.getresponse()
            if r.status in (301, 302, 303, 307, 308) and r.getheader('Location'):
                url = urljoin(url, r.getheader('Location'))
                continue
            if r.status in (401, 402, 403, 429, 451, 503):
                raise Problem(422, 'That site blocks recipe importing. You can paste the ingredients instead.')
            if r.status in (404, 410):
                raise Problem(422, 'That recipe page wasn’t found. Check the link.')
            if r.status >= 400:
                raise Problem(422, 'That site had a problem. Try again later, or paste the ingredients.')
            raw = r.read(MAX_BYTES)
            if (r.getheader('Content-Encoding') or '').lower() == 'gzip':
                raw = zlib.decompressobj(31).decompress(raw, MAX_BYTES * 3)
            m = re.search(r'charset=([\w-]+)', r.getheader('Content-Type') or '')
            try:
                return raw.decode(m[1] if m else 'utf-8', 'replace'), url
            except LookupError:
                return raw.decode('utf-8', 'replace'), url
        finally:
            c.close()
    raise Problem(422, 'That link redirects too many times.')


def walk(o, depth=0):
    if depth > 12:
        return
    if isinstance(o, dict):
        t = o.get('@type')
        if 'Recipe' in (t if isinstance(t, list) else [t]):
            yield o
        for v in o.values():
            yield from walk(v, depth + 1)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v, depth + 1)


def clean(s, n=300):
    s = html.unescape(html.unescape(re.sub(r'<[^>]+>', ' ', str(s or ''))))
    return re.sub(r'\s+', ' ', s).strip()[:n]


def minutes(s):
    m = re.match(r'P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?', str(s or ''))
    return sum(int(x or 0) * k for x, k in zip(m.groups(), (1440, 60, 1))) if m else 0


def parse(page, url):
    found = []
    for block in re.findall(r'<script[^>]*ld\+json[^>]*>(.*?)</script>', page, re.S | re.I):
        try:
            found += list(walk(json.loads(block.strip(), strict=False)))
        except ValueError:
            continue
    found = [r for r in found if r.get('recipeIngredient') or r.get('ingredients')]
    if not found:
        raise Problem(422, 'No recipe was found on that page. You can paste the ingredients instead.')
    r = found[0]
    ing = r.get('recipeIngredient') or r.get('ingredients')
    ing = ing if isinstance(ing, list) else str(ing).split('\n')
    y = r.get('recipeYield')
    serves = re.search(r'\d+', ' '.join(map(str, y)) if isinstance(y, list) else str(y or ''))
    return {'title': clean(r.get('name'), 120) or 'New recipe', 'url': url,
            'site': re.sub(r'^www\.', '', urlparse(url).hostname or ''),
            'mins': minutes(r.get('totalTime')) or minutes(r.get('cookTime')) + minutes(r.get('prepTime')),
            'serves': int(serves[0]) if serves and int(serves[0]) < 100 else None,
            'ingredients': [x for x in (clean(i) for i in ing[:80]) if x]}


def import_recipe(url):
    url = (url or '').strip()
    if len(url) > 2000:
        raise Problem(400, 'That link is too long.')
    if url and '://' not in url:
        url = 'https://' + url
    try:
        page, final = fetch(url)
    except (OSError, http.client.HTTPException, zlib.error, UnicodeError):
        raise Problem(422, 'That site didn’t answer. Try again, or paste the ingredients.')
    return parse(page, final)


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            check_signed_in(self.headers.get('Authorization'))
            code, body = 200, import_recipe(parse_qs(urlparse(self.path).query).get('url', [''])[0])
        except Problem as e:
            code, body = e.code, {'error': str(e)}
        except Exception:
            code, body = 500, {'error': 'Something went wrong reading that page. You can paste the ingredients instead.'}
        out = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def log_message(self, *a):
        pass
