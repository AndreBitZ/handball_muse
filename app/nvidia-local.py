#!/usr/bin/env python3
"""Ajudante local handball_muse -> Nvidia.

Corre apenas neste Mac, em 127.0.0.1. A chave e pedida escondida no
Terminal, fica so na memoria deste processo e nunca e escrita em ficheiro,
mostrada, sincronizada ou registada.

Safari bloqueia uma pagina HTTPS de chamar directamente
http://127.0.0.1 (mixed content). Por isso o ajudante tambem serve uma
ponte local: http://127.0.0.1:8765/ mostra a app HTTPS dentro de um
iframe e reencaminha apenas pedidos /health, /test e /chat validados.
A chave nunca entra na pagina nem nas mensagens da ponte.
"""
import getpass
import hmac
import json
import os
import re
import secrets
import ssl
import sys
import threading
import urllib.error
import urllib.request
import webbrowser
from urllib.parse import parse_qs, urlparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = 8765
ORIGIN = "https://andrebitz.github.io"
APP_URL = ORIGIN + "/handball_muse/app/?hmNvidiaBridge=1"
BRIDGE_ORIGINS = {
    "http://127.0.0.1:%s" % PORT,
    "http://localhost:%s" % PORT,
}
ALLOWED_HOSTS = {"127.0.0.1:%s" % PORT, "localhost:%s" % PORT}
NVIDIA_CHAT = "https://integrate.api.nvidia.com/v1/chat/completions"
DEFAULT_MODEL = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
MAX_BODY = 9 * 1024 * 1024
MODEL_RE = re.compile(r"^[A-Za-z0-9._/-]{3,120}$")

API_KEY = os.environ.get("NVIDIA_API_KEY", "").strip()
PAIR_CODE = os.environ.get("HANDBALL_NVIDIA_PAIR", "").strip().upper()
KEY_READY = len(API_KEY) >= 12
STATE_LOCK = threading.Lock()


def helper_state():
    with STATE_LOCK:
        return "active" if KEY_READY and len(API_KEY) >= 12 else "waiting_key"


def nvidia_request(payload, timeout=70):
    with STATE_LOCK:
        key = API_KEY
    body = json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        NVIDIA_CHAT,
        data=body,
        method="POST",
        headers={
            "Authorization": "Bearer " + key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.read()
    except (urllib.error.URLError, TimeoutError, ssl.SSLError) as error:
        detail = str(getattr(error, "reason", error))[:180]
        return 0, json.dumps({"error": {"message": detail}}).encode("utf-8")


BRIDGE_HTML = """<!doctype html>
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="origin">
<title>handball_muse — ponte local Nvidia</title>
<style>
  html,body{margin:0;height:100%;font-family:system-ui,-apple-system,sans-serif;background:#0f172a}
  #bar{min-height:46px;box-sizing:border-box;display:flex;align-items:center;gap:12px;
       padding:8px 14px;color:#fff;background:#111827;border-bottom:3px solid #f59e0b}
  #bar.active{border-bottom-color:#22c55e}
  #dot{width:12px;height:12px;border-radius:50%;background:#f59e0b;flex:none}
  #bar.active #dot{background:#22c55e}
  #text{font-size:15px;line-height:1.3}
  #text b{font-size:16px}
  iframe{display:block;width:100%;height:calc(100% - 49px);border:0;background:#fff}
</style>
</head>
<body>
<div id="bar" role="status"><span id="dot"></span><span id="text">
<b>Ajudante Nvidia activo — à espera da chave.</b>
Volta ao Terminal, cola a chave escondida e prime Enter. Mantém esta janela aberta.
</span></div>
<iframe id="app" title="handball_muse" src="__APP_URL__"></iframe>
<script>
(function(){
  "use strict";
  var appOrigin = "https://andrebitz.github.io";
  var frame = document.getElementById("app");
  var bar = document.getElementById("bar");
  var text = document.getElementById("text");
  var allowed = {"/health":1, "/test":1, "/chat":1};
  if(location.hash.indexOf("test=1") >= 0 &&
     frame.src.indexOf("hmNvidiaAutoTest=1") < 0){
    frame.src += (frame.src.indexOf("?") >= 0 ? "&" : "?") +
      "hmNvidiaAutoTest=1";
  }

  function setState(state){
    var active = state === "active";
    bar.className = active ? "active" : "";
    text.innerHTML = active
      ? "<b>Ponte local Nvidia activa.</b> A chave está só na memória do Terminal. " +
        "O teste comeca automaticamente nas Definicoes. Mantém esta janela aberta."
      : "<b>Ajudante Nvidia activo — à espera da chave.</b> " +
        "Volta ao Terminal, cola a chave escondida e prime Enter. Mantém esta janela aberta.";
  }
  function poll(){
    fetch("/health", {headers:{"X-HM-Bridge":"1"}, cache:"no-store"})
      .then(function(r){ return r.json(); })
      .then(function(p){ setState(p && p.state); })
      .catch(function(){
        bar.className = "";
        text.innerHTML = "<b>Ajudante Nvidia parado.</b> Volta ao Terminal e corre o comando outra vez.";
      });
  }
  poll(); setInterval(poll, 2000);

  window.addEventListener("message", function(event){
    var data = event.data || {};
    if(event.origin !== appOrigin || event.source !== frame.contentWindow) return;
    if(data.type !== "hm-nvidia-bridge-request" || !allowed[data.path]) return;
    if(typeof data.id !== "string" || data.id.length > 80) return;
    var payload = data.payload && typeof data.payload === "object" ? data.payload : {};
    var body = JSON.stringify(payload);
    if(body.length > 9 * 1024 * 1024){
      frame.contentWindow.postMessage({type:"hm-nvidia-bridge-response", id:data.id,
        status:413, payload:{ok:false,kind:"demasiado-grande",
        message:"Pedido demasiado grande para o ajudante local."}}, appOrigin);
      return;
    }
    fetch(data.path, {
      method: data.path === "/health" ? "GET" : "POST",
      headers: {"Content-Type":"application/json", "X-HM-Bridge":"1"},
      body: data.path === "/health" ? undefined : body,
      cache: "no-store"
    }).then(function(response){
      return response.text().then(function(raw){
        var parsed = null;
        try { parsed = JSON.parse(raw); } catch(e) { parsed = {error:"resposta invalida"}; }
        frame.contentWindow.postMessage({type:"hm-nvidia-bridge-response", id:data.id,
          status:response.status, payload:parsed}, appOrigin);
      });
    }).catch(function(){
      frame.contentWindow.postMessage({type:"hm-nvidia-bridge-response", id:data.id,
        status:0, payload:{ok:false,kind:"ajudante-parado",
        message:"A ponte local nao conseguiu falar com o ajudante. Mantem o Terminal aberto."}}, appOrigin);
    });
  });
})();
</script>
</body>
</html>
""".replace("__APP_URL__", APP_URL)


class Handler(BaseHTTPRequestHandler):
    server_version = "handball-muse-nvidia-local/2"

    def log_message(self, _format, *_args):
        # Nunca registar pedidos: podem conter frames. A chave tambem nao.
        pass

    def valid_host(self):
        return self.headers.get("Host", "") in ALLOWED_HOSTS

    def cors_headers(self):
        origin = self.headers.get("Origin", "")
        if origin == ORIGIN or origin in BRIDGE_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin, Access-Control-Request-Private-Network")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header(
                "Access-Control-Allow-Headers", "Content-Type, X-HM-Pair, X-HM-Bridge"
            )
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Max-Age", "600")

    def send_json(self, status, payload):
        body = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
        self.send_response(status)
        self.cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_bridge(self, head=False, auto_test=False):
        app_url = APP_URL + ("&hmNvidiaAutoTest=1" if auto_test else "")
        body = BRIDGE_HTML.replace(APP_URL, app_url).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "origin")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'none'; script-src 'unsafe-inline'; "
            "style-src 'unsafe-inline'; frame-src %s; connect-src 'self'; "
            "base-uri 'none'; frame-ancestors 'none'" % ORIGIN,
        )
        self.end_headers()
        if not head:
            self.wfile.write(body)

    def do_HEAD(self):
        if not self.valid_host():
            self.send_response(403); self.end_headers(); return
        parsed = urlparse(self.path)
        if parsed.path in ("/", "/ponte", "/health"):
            self.send_bridge(head=True,
                             auto_test=parse_qs(parsed.query).get("test") == ["1"])
        else:
            self.send_response(404); self.end_headers()

    def paired(self):
        supplied = self.headers.get("X-HM-Pair", "").strip().upper()
        return bool(PAIR_CODE) and hmac.compare_digest(supplied, PAIR_CODE)

    def bridge_authorized(self):
        return (
            self.headers.get("Origin", "") in BRIDGE_ORIGINS
            and self.headers.get("X-HM-Bridge", "") == "1"
        )

    def do_OPTIONS(self):
        if not self.valid_host():
            self.send_json(403, {"error": "host nao autorizado"})
            return
        origin = self.headers.get("Origin", "")
        if origin != ORIGIN and origin not in BRIDGE_ORIGINS:
            self.send_json(403, {"error": "origem nao autorizada"})
            return
        self.send_response(204)
        self.cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        if not self.valid_host():
            self.send_json(403, {"error": "host nao autorizado"})
            return
        parsed = urlparse(self.path)
        if parsed.path in ("/", "/ponte"):
            self.send_bridge(auto_test=parse_qs(parsed.query).get("test") == ["1"])
            return
        if parsed.path != "/health":
            self.send_json(404, {"error": "nao encontrado"})
            return
        state = helper_state()
        self.send_json(200, {
            "ok": True,
            "helper": "handball-muse-nvidia-local",
            "version": 2,
            "state": state,
            "keyReady": state == "active",
            "bridge": True,
            "model": DEFAULT_MODEL,
        })

    def do_POST(self):
        if not self.valid_host():
            self.send_json(403, {"error": "host nao autorizado"})
            return
        origin = self.headers.get("Origin", "")
        if origin != ORIGIN and origin not in BRIDGE_ORIGINS:
            self.send_json(403, {"error": "origem nao autorizada"})
            return
        if not self.bridge_authorized() and not self.paired():
            self.send_json(401, {
                "ok": False,
                "kind": "emparelhamento",
                "error": "codigo de emparelhamento errado",
            })
            return
        length = int(self.headers.get("Content-Length") or 0)
        if length < 0 or length > MAX_BODY:
            self.send_json(413, {"error": "pedido demasiado grande"})
            return
        raw = self.rfile.read(length) if length else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            self.send_json(400, {"error": "JSON invalido"})
            return

        if self.path not in ("/test", "/chat"):
            self.send_json(404, {"error": "nao encontrado"})
            return
        if helper_state() != "active":
            self.send_json(409, {
                "ok": False,
                "kind": "waiting_key",
                "status": 0,
                "state": "waiting_key",
                "message": (
                    "Ajudante activo, mas o Terminal ainda esta a espera da chave. "
                    "Cola a chave escondida no Terminal e prime Enter."
                ),
            })
            return

        if self.path == "/test":
            model = str(payload.get("model") or DEFAULT_MODEL).strip()
            if not MODEL_RE.match(model):
                self.send_json(400, {"error": "modelo invalido"})
                return
            # /v1/models e publico e nao valida a chave. Este pedido minimo
            # de texto valida chave+modelo; nao envia frames nem dados do jogo.
            status, body = nvidia_request({
                "model": model,
                "messages": [{"role": "user", "content": "Reply only OK."}],
                "max_tokens": 8,
                "temperature": 0,
                "stream": False,
            }, timeout=45)
            if status == 0:
                self.send_json(502, {"ok": False, "kind": "rede", "status": 0,
                                     "model": model,
                                     "message": "Ajudante local nao conseguiu falar com a Nvidia."})
                return
            try:
                parsed = json.loads(body.decode("utf-8", "replace"))
            except Exception:
                parsed = {}
            ok = 200 <= status < 300 and bool(parsed.get("choices"))
            self.send_json(200 if ok or status in (401, 403, 404, 429) else 502, {
                "ok": ok,
                "kind": "aceite" if ok else "recusado",
                "status": status,
                "state": "active",
                "model": model,
                "message": ("Chave e modelo aceites pela Nvidia." if ok else
                            "Nvidia respondeu HTTP %s ao teste minimo." % status),
            })
            return

        model = str(payload.get("model") or "").strip()
        messages = payload.get("messages")
        if not MODEL_RE.match(model) or not isinstance(messages, list) or not messages:
            self.send_json(400, {"error": "modelo ou mensagens invalidas"})
            return
        # Limites duros: sem stream, resposta curta, so o pedido da app.
        payload = {
            "model": model,
            "messages": messages,
            "max_tokens": max(1, min(1000, int(payload.get("max_tokens") or 500))),
            "temperature": 0.1,
            "stream": False,
        }
        status, body = nvidia_request(payload)
        if status == 0:
            self.send_json(502, {"error": {"message":
                "Ajudante local nao conseguiu falar com a Nvidia."}})
            return
        self.send_json(status, body)


def existing_helper_state():
    try:
        request = urllib.request.Request(
            "http://%s:%s/health" % (HOST, PORT),
            headers={"X-HM-Bridge": "1"},
        )
        with urllib.request.urlopen(request, timeout=2) as response:
            payload = json.loads(response.read().decode("utf-8", "replace"))
        if payload.get("helper") == "handball-muse-nvidia-local":
            return str(payload.get("state") or "active")
    except Exception:
        pass
    return ""


def open_bridge():
    url = "http://%s:%s/" % (HOST, PORT)
    if os.environ.get("HANDBALL_NVIDIA_NO_OPEN") == "1":
        print("Ponte local: " + url)
        return
    try:
        if not webbrowser.open(url):
            print("Abre no Safari: " + url)
    except Exception:
        print("Abre no Safari: " + url)


def main():
    global API_KEY, PAIR_CODE, KEY_READY
    print("handball_muse — ajudante local Nvidia", flush=True)
    if not PAIR_CODE:
        alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        PAIR_CODE = (
            "".join(secrets.choice(alphabet) for _ in range(4))
            + "-"
            + "".join(secrets.choice(alphabet) for _ in range(4))
        )
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError as error:
        state = existing_helper_state()
        if state:
            print("Ja ha um ajudante handball_muse activo em 127.0.0.1:%s." % PORT)
            print("Estado: " + ("a espera da chave no outro Terminal."
                                if state == "waiting_key" else "chave pronta."))
            print("Usa a janela/codigo desse ajudante; nao corras um segundo.")
            open_bridge()
            return 0
        print("Nao consegui abrir 127.0.0.1:%s (%s)." % (PORT, error))
        print("Outra aplicacao esta a usar a porta. Fecha-a e tenta outra vez.")
        return 2

    server.daemon_threads = True
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        print("\n1/3 Ajudante activo em http://127.0.0.1:%s/" % PORT, flush=True)
        if helper_state() != "active":
            print("2/3 Terminal a espera da chave.", flush=True)
            print("Cola a chave Nvidia e prime Enter. Ela nao aparece no ecra.",
                  flush=True)
            API_KEY = getpass.getpass("Chave Nvidia (escondida): ").strip()
            if len(API_KEY) < 12:
                print("Chave incompleta. Nada foi guardado.")
                return 2
            with STATE_LOCK:
                KEY_READY = True
        print("\n3/3 Chave pronta, so na memoria deste Terminal.", flush=True)
        print("Codigo alternativo para Chrome/Firefox: " + PAIR_CODE, flush=True)
        print("No Safari usa a ponte local que vou abrir; nao precisas do codigo.",
              flush=True)
        print("Mantem esta janela aberta enquanto usas a Nvidia.", flush=True)
        print("Para parar: Ctrl+C. Ao fechar, chave e codigo desaparecem.",
              flush=True)
        open_bridge()
        thread.join()
    except (KeyboardInterrupt, EOFError):
        print("\nAjudante parado. Chave e codigo apagados da memoria.")
    finally:
        with STATE_LOCK:
            API_KEY = ""
            PAIR_CODE = ""
            KEY_READY = False
        server.shutdown()
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
