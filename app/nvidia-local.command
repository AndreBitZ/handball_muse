#!/usr/bin/env python3
"""Ajudante local handball_muse -> Nvidia.

Corre apenas neste Mac, em 127.0.0.1. A chave e pedida escondida no
Terminal, fica so na memoria deste processo e nunca e escrita em ficheiro,
mostrada, sincronizada ou registada. A app emparelha com um codigo temporario.
"""
import getpass
import hmac
import json
import os
import re
import secrets
import ssl
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = 8765
ORIGIN = "https://andrebitz.github.io"
NVIDIA_CHAT = "https://integrate.api.nvidia.com/v1/chat/completions"
DEFAULT_MODEL = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
MAX_BODY = 9 * 1024 * 1024
MODEL_RE = re.compile(r"^[A-Za-z0-9._/-]{3,120}$")

API_KEY = os.environ.get("NVIDIA_API_KEY", "").strip()
PAIR_CODE = os.environ.get("HANDBALL_NVIDIA_PAIR", "").strip()


def nvidia_request(payload, timeout=70):
    body = json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        NVIDIA_CHAT,
        data=body,
        method="POST",
        headers={
            "Authorization": "Bearer " + API_KEY,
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


class Handler(BaseHTTPRequestHandler):
    server_version = "handball-muse-nvidia-local/1"

    def log_message(self, _format, *_args):
        # Nunca registar pedidos: podem conter frames. A chave tambem nao.
        pass

    def cors_headers(self):
        origin = self.headers.get("Origin", "")
        if origin == ORIGIN:
            self.send_header("Access-Control-Allow-Origin", ORIGIN)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header(
                "Access-Control-Allow-Headers", "Content-Type, X-HM-Pair"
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

    def paired(self):
        supplied = self.headers.get("X-HM-Pair", "")
        return bool(PAIR_CODE) and hmac.compare_digest(supplied, PAIR_CODE)

    def do_OPTIONS(self):
        if self.headers.get("Origin", "") != ORIGIN:
            self.send_json(403, {"error": "origem nao autorizada"})
            return
        self.send_response(204)
        self.cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        if self.path != "/health":
            self.send_json(404, {"error": "nao encontrado"})
            return
        self.send_json(200, {"ok": True, "helper": "handball-muse-nvidia-local",
                             "model": DEFAULT_MODEL})

    def do_POST(self):
        if self.headers.get("Origin", "") != ORIGIN:
            self.send_json(403, {"error": "origem nao autorizada"})
            return
        if not self.paired():
            self.send_json(401, {"error": "codigo de emparelhamento errado"})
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
                "model": model,
                "message": ("Chave e modelo aceites pela Nvidia." if ok else
                            "Nvidia respondeu HTTP %s ao teste minimo." % status),
            })
            return

        if self.path != "/chat":
            self.send_json(404, {"error": "nao encontrado"})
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


def main():
    global API_KEY, PAIR_CODE
    print("handball_muse — ajudante local Nvidia")
    print("A chave fica escondida e so na memoria deste Terminal.")
    if not API_KEY:
        API_KEY = getpass.getpass("Cola a chave Nvidia (nao aparece): ").strip()
    if len(API_KEY) < 12:
        print("Chave incompleta. Nada foi guardado.")
        return 2
    if not PAIR_CODE:
        PAIR_CODE = "-".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789")
                              for _ in range(2)) + "-" + "".join(
            secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(4))
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError as error:
        print("Nao consegui abrir 127.0.0.1:%s (%s)." % (PORT, error))
        print("Fecha outro ajudante antigo e tenta outra vez.")
        return 2
    print("\nAjudante activo neste Mac.")
    print("Codigo para meter na app, em Definições -> API Nvidia:")
    print("\n    " + PAIR_CODE + "\n")
    print("Mantem esta janela aberta enquanto usas a Nvidia.")
    print("Para parar: Ctrl+C. Ao fechar, chave e codigo desaparecem.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nAjudante parado. Chave e codigo apagados da memoria.")
    finally:
        API_KEY = ""
        PAIR_CODE = ""
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
