#!/usr/bin/env python3
"""Refresh the site icons goatdash shows.

Reads the icon each site declares in its HTML (or /favicon.ico) and writes
them all to favicons.json in the web root, as data: URIs keyed by cname. The
file is only rewritten when an icon changed. If a site cannot be read, its
previous icon is kept.

The browser cannot do this itself: it may not read another site's HTML.

Usage: goatdash-favicons.py --out DIR [--db goatcounter.sqlite3] [cname ...]
"""
import argparse
import base64
import json
import os
import re
import sqlite3
import sys
import tempfile
from html.parser import HTMLParser
from urllib.parse import quote, unquote_to_bytes, urljoin, urlsplit
from urllib.request import Request, build_opener, HTTPHandler, HTTPSHandler, HTTPRedirectHandler

MAX_ICON = 64 * 1024
MAX_HTML = 1024 * 1024
TIMEOUT = 15
# Same list as SERVICE_SUBDOMAINS in src/sites.ts.
SERVICE_SUBDOMAINS = {"stats", "analytics", "goatcounter", "count"}


class IconLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.icons = []
        self.base = None

    def handle_starttag(self, tag, attrs):
        a = {k: v or "" for k, v in attrs}
        if tag == "base" and self.base is None and a.get("href"):
            self.base = a["href"]
        if tag == "link" and a.get("href") and "icon" in a.get("rel", "").lower().split():
            self.icons.append(a["href"].strip())


def fetch(url, limit):
    if urlsplit(url).scheme not in ("http", "https"):
        raise ValueError("unsupported URL scheme")
    opener = build_opener(HTTPHandler, HTTPSHandler, HTTPRedirectHandler)
    req = Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; goatdash-favicons)"})
    with opener.open(req, timeout=TIMEOUT) as res:
        body = res.read(limit + 1)
        if len(body) > limit:
            raise ValueError("response too large")
        return body, res.geturl()


def image_type(body):
    """Type from the content: servers often answer 200 with an HTML page."""
    if body.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if body.startswith(b"\x00\x00\x01\x00"):
        return "image/x-icon"
    if body.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if body.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if body[:4] == b"RIFF" and body[8:12] == b"WEBP":
        return "image/webp"
    head = re.sub(rb"<\?xml.*?\?>|<!--.*?-->|<!DOCTYPE svg.*?>", b"", body, flags=re.S | re.I)
    if head.lstrip(b"\xef\xbb\xbf \t\r\n").startswith(b"<svg"):
        return "image/svg+xml"
    return None


def decode_data_uri(uri):
    meta, sep, data = uri[5:].partition(",")
    if not sep:
        raise ValueError("bad data: URI")
    raw = unquote_to_bytes(data)
    return base64.b64decode(raw) if meta.lower().endswith(";base64") else raw


def load_icon(url):
    body = decode_data_uri(url) if url.lower().startswith("data:") else fetch(url, MAX_ICON)[0]
    kind = image_type(body)
    if not kind or len(body) > MAX_ICON:
        raise ValueError("not a usable image")
    return "data:%s;base64,%s" % (kind, base64.b64encode(body).decode())


def site_icon(domain):
    html, base = fetch("https://%s/" % quote(domain, safe=".:-"), MAX_HTML)
    links = IconLinks()
    links.feed(html.decode("utf-8", "replace"))
    root = urljoin(base, links.base) if links.base else base
    candidates = [u if u.lower().startswith("data:") else urljoin(root, u) for u in links.icons]
    error = None
    for url in candidates + [urljoin(base, "/favicon.ico")]:
        try:
            return load_icon(url)
        except Exception as e:  # try the next candidate
            error = e
    raise error


def display_domain(cname):
    parts = cname.split(".")
    if len(parts) > 2 and parts[0].lower() in SERVICE_SUBDOMAINS:
        return ".".join(parts[1:])
    return cname


def sites_from_db(path):
    db = sqlite3.connect("file:%s?mode=ro" % quote(os.path.abspath(path)), uri=True, timeout=10)
    try:
        rows = db.execute("select cname, link_domain from sites where state = 'a' and cname is not null")
        # link_domain may be stored with a scheme or a path.
        return {c: re.sub(r"^https?://", "", d or "").split("/")[0] or display_domain(c) for c, d in rows}
    finally:
        db.close()


def read_previous(path):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def refresh(sites, path, get=site_icon):
    old = read_previous(path)
    new = {}
    for cname, domain in sorted(sites.items()):
        try:
            new[cname] = get(domain)
            if new[cname] != old.get(cname):
                print("%s: icon updated" % cname)
        except Exception as e:
            if cname in old:
                new[cname] = old[cname]
            print("%s: %s (%s)" % (cname, e, "kept the previous icon" if cname in old else "no icon"), file=sys.stderr)
    if new == old:
        return False
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path) or ".", prefix=".favicons-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(new, f, separators=(",", ":"))
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    except BaseException:
        os.unlink(tmp)
        raise
    return True


def main():
    p = argparse.ArgumentParser(description="Refresh the site icons goatdash shows.")
    p.add_argument("--out", required=True, help="goatdash web root")
    p.add_argument("--db", help="GoatCounter SQLite database to read the sites from")
    p.add_argument("cname", nargs="*", help="sites to read, as named in GoatCounter")
    a = p.parse_args()
    sites = {c: display_domain(c) for c in a.cname}
    if a.db:
        sites.update(sites_from_db(a.db))
    if not sites:
        p.error("no sites: pass --db or at least one cname")
    changed = refresh(sites, os.path.join(a.out, "favicons.json"))
    print("favicons.json written" if changed else "no changes")


if __name__ == "__main__":
    main()
