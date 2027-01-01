"""Checks for deploy/goatdash-favicons.py. Run by favicons.test.mjs."""
import contextlib
import importlib.util
import io
import json
import os
import sqlite3
import sys
import tempfile

sys.dont_write_bytecode = True
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("fav", os.path.join(here, "../deploy/goatdash-favicons.py"))
fav = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fav)

PNG = b"\x89PNG\r\n\x1a\nrest"
SVG = b'<?xml version="1.0"?><!-- c --><svg xmlns="http://www.w3.org/2000/svg"/>'


def fails(fn, *args):
    try:
        fn(*args)
    except Exception:
        return True
    return False


# Type comes from the content, so an HTML page is never taken for an icon.
assert fav.image_type(PNG) == "image/png"
assert fav.image_type(SVG) == "image/svg+xml"
assert fav.image_type(b"<!DOCTYPE html><svg>") is None
assert fails(fav.fetch, "file:///etc/hostname", 100)
assert fav.load_icon("data:image/svg+xml,%3Csvg/%3E") == "data:image/svg+xml;base64,PHN2Zy8+"
assert fails(fav.load_icon, "data:image/png,hello")

# The declared icon wins, resolved against the final URL. /favicon.ico is last.
pages = {
    "https://a.com/": (b'<link rel="apple-touch-icon" href="/no.png"><link rel="shortcut icon" href="i/x.svg">', "https://www.a.com/en/"),
    "https://www.a.com/en/i/x.svg": (SVG, ""),
    "https://b.com/": (b'<link rel="icon" href="/gone.png">', "https://b.com/"),
    "https://b.com/favicon.ico": (PNG, ""),
}
fav.fetch = lambda url, limit: pages[url]
assert fav.site_icon("a.com").startswith("data:image/svg+xml;base64,")
assert fav.site_icon("b.com").startswith("data:image/png;base64,")

with tempfile.TemporaryDirectory() as d:
    db = os.path.join(d, "gc.sqlite3")
    c = sqlite3.connect(db)
    c.execute("create table sites (cname, link_domain, state)")
    c.executemany("insert into sites values (?,?,?)", [
        ("stats.a.com", "", "a"), ("stats.b.com", "https://www.b.com/x", "a"), ("stats.c.com", "", "d"), (None, "", "a")])
    c.commit()
    c.close()
    assert fav.sites_from_db(db) == {"stats.a.com": "a.com", "stats.b.com": "www.b.com"}

    out = os.path.join(d, "favicons.json")
    icons = {"a.com": "one", "b.com": "two"}
    sites = {"stats.a.com": "a.com", "stats.b.com": "b.com"}
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        assert fav.refresh(sites, out, icons.__getitem__) is True
        assert fav.refresh(sites, out, icons.__getitem__) is False
        # a.com changes its icon while b.com is down: b.com keeps the old one.
        assert fav.refresh(sites, out, {"a.com": "new"}.__getitem__) is True
    with open(out) as f:
        assert json.load(f) == {"stats.a.com": "new", "stats.b.com": "two"}
    assert sorted(os.listdir(d)) == ["favicons.json", "gc.sqlite3"]
