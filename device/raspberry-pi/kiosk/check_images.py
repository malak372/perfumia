"""Read-only check of live image URLs. Does not create orders or download full media."""
import urllib.request
import urllib.error
from urllib.parse import urlsplit
from api_client import catalog_snapshot, api_origin

def main():
    print('API:', api_origin())
    snapshot = catalog_snapshot()
    items = snapshot['allPerfumes']
    print('Active catalog entries:', len(items))
    for item in items:
        url = item.get('imageUrl')
        label = str(item.get('name') or item.get('id') or 'Unnamed')
        if not isinstance(url, str) or not url.startswith('https://'):
            print(label, 'NO HTTPS imageUrl in API response', 'storagePath:', bool(item.get('imageStoragePath')))
            continue
        try:
            req = urllib.request.Request(url, headers={'Range':'bytes=0-1023', 'User-Agent':'PERFUMIA-Diagnostic/1.0'})
            with urllib.request.urlopen(req, timeout=8) as res:
                first_bytes = res.read(1024)
                mime = res.headers.get('Content-Type', '?')
                print(label, 'HTTP', res.status, 'mime:', mime, 'bytes read:', len(first_bytes), 'host:',urlsplit(url).hostname)
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError) as exc:
            print(label, 'IMAGE REQUEST FAILED:', type(exc).__name__, str(exc)[:160])

if __name__ == '__main__':
    main()
