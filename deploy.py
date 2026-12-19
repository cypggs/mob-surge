#!/usr/bin/env python3
"""Deploy Mob Surge to Cloudflare Pages + custom domain mob.cypggs.loc.cc.
Multi-file static deploy via Pages Direct Upload API. DNS CNAME must exist
(mob -> mob-surge.pages.dev, proxied); created once via dashboard/API if token allows.
"""
import base64, json, os, secrets, sys
import urllib.error, urllib.request

sys.path.insert(0, "/home/hatch/.local/lib/python3.12/site-packages")
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from blake3 import blake3
from dynamic_credentials import add_surrogate_to_request, read_response_body

ACCOUNT = "c232bba474bb89adb97cf8540a43235d"
BASE = "https://api.cloudflare.com/client/v4"
PROJECT = "mob-surge"
DOMAIN = "mob.cypggs.loc.cc"
HERE = os.path.dirname(os.path.abspath(__file__))
FILES = {
    "/index.html": ("index.html", "text/html"),
    "/src/main.js": ("src/main.js", "text/javascript"),
    "/src/world.js": ("src/world.js", "text/javascript"),
    "/src/audio.js": ("src/audio.js", "text/javascript"),
    "/vendor/three.module.min.js": ("vendor/three.module.min.js", "text/javascript"),
    "/vendor/addons/utils/BufferGeometryUtils.js": ("vendor/addons/utils/BufferGeometryUtils.js", "text/javascript"),
}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a):
        raise RuntimeError("redirect refused")


def request(method, path, body=None, content_type="application/json", jwt=None):
    data = json.dumps(body).encode() if isinstance(body, (dict, list)) else body
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Accept", "application/json")
    if data is not None:
        req.add_header("Content-Type", content_type)
    if jwt:
        req.add_header("Authorization", f"Bearer {jwt}")
    else:
        add_surrogate_to_request(req, "custom.cloudflare-api", allowed_hosts=["api.cloudflare.com"])
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=90) as r:
            raw = read_response_body(r)
            return r.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"raw": raw[:500].decode("utf-8", "replace")}


def multipart(parts):
    boundary = "----muse" + secrets.token_hex(16)
    out = b""
    for name, filename, ctype, data in parts:
        out += f"--{boundary}\r\n".encode()
        disp = f'Content-Disposition: form-data; name="{name}"'
        if filename:
            disp += f'; filename="{filename}"'
        out += (disp + "\r\n").encode()
        out += f"Content-Type: {ctype}\r\n\r\n".encode()
        out += data + b"\r\n"
    out += f"--{boundary}--\r\n".encode()
    return out, f"multipart/form-data; boundary={boundary}"


def main():
    status, payload = request("GET", f"/accounts/{ACCOUNT}/pages/projects/{PROJECT}")
    if not payload.get("success"):
        cfg = {"compatibility_date": "2025-12-01", "compatibility_flags": []}
        status, payload = request("POST", f"/accounts/{ACCOUNT}/pages/projects", {
            "name": PROJECT, "production_branch": "main",
            "deployment_configs": {"production": cfg, "preview": cfg}})
        if not payload.get("success"):
            print("create project failed", status, json.dumps(payload)[:800]); return 1
        print("project created")
    print("subdomain", payload["result"].get("subdomain"))

    status, payload = request("GET", f"/accounts/{ACCOUNT}/pages/projects/{PROJECT}/upload-token")
    if not payload.get("success"):
        print("upload-token failed", status, json.dumps(payload)[:800]); return 1
    jwt = payload["result"]["jwt"]

    manifest, assets = {}, {}
    for url_path, (rel, ctype) in FILES.items():
        data = open(os.path.join(HERE, rel), "rb").read()
        ext = rel.rsplit(".", 1)[-1]
        h = blake3(base64.b64encode(data) + ext.encode()).hexdigest()[:32]
        manifest[url_path] = h
        assets[h] = (data, ctype)
        print(url_path, len(data), h)
    status, payload = request("POST", "/pages/assets/check-missing",
                              {"hashes": list(assets)}, jwt=jwt)
    missing = payload.get("result") or []
    if missing:
        upload = [{"key": h, "value": base64.b64encode(assets[h][0]).decode(),
                   "metadata": {"contentType": assets[h][1]}, "base64": True} for h in missing]
        status, payload = request("POST", "/pages/assets/upload", upload, jwt=jwt)
        if not payload.get("success"):
            print("asset upload failed", status, json.dumps(payload)[:800]); return 1
    request("POST", "/pages/assets/upsert-hashes", {"hashes": list(assets)}, jwt=jwt)

    body, ctype = multipart([
        ("branch", None, "text/plain", b"main"),
        ("manifest", None, "application/json", json.dumps(manifest).encode()),
    ])
    status, payload = request("POST", f"/accounts/{ACCOUNT}/pages/projects/{PROJECT}/deployments",
                              body, content_type=ctype)
    if not payload.get("success"):
        print("deployment failed", status, json.dumps(payload)[:1000]); return 1
    dep = payload["result"]
    print("deployment", dep.get("id"), dep.get("url"), dep.get("latest_stage"))

    status, payload = request("POST", f"/accounts/{ACCOUNT}/pages/projects/{PROJECT}/domains",
                              {"name": DOMAIN})
    print("add domain", status, json.dumps(payload)[:600])
    return 0


if __name__ == "__main__":
    sys.exit(main())
