"""Local SAM server for the Solar Solution Finder.

Start it (Windows: double-click start-sam-server.bat), keep the window open, and use the web page
as usual. The results page then shows "SAM simulation on this computer" with a button that sends
the school's hourly cooking load and equipment here, runs the simulations and shows the result.

Only this computer can reach it (127.0.0.1). Every run is saved in the runs folder.
"""

import json
import os
import sys
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import ssf_sam

PORT = 8765
HERE = os.path.dirname(os.path.abspath(__file__))
RUNS = os.path.join(HERE, "runs")


class Handler(BaseHTTPRequestHandler):
    def cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        # Chrome asks before a web page may call a server on this computer
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def reply(self, code, body):
        data = json.dumps(body).encode("utf-8")
        self.send_response(code)
        self.cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/health"):
            import PySAM
            self.reply(200, {"ok": True, "pysam": PySAM.__version__, "version": 1})
        else:
            self.reply(404, {"error": "not found"})

    def do_POST(self):
        if not self.path.startswith("/simulate"):
            self.reply(404, {"error": "not found"})
            return
        try:
            n = int(self.headers.get("Content-Length", 0))
            payload = json.loads(self.rfile.read(n).decode("utf-8"))
            name = time.strftime("%Y-%m-%d_%H%M%S")
            print(f"\n{name}: simulating {payload.get('school') or 'school'}...")
            result = ssf_sam.optimise(payload)
            os.makedirs(RUNS, exist_ok=True)
            with open(os.path.join(RUNS, name + "-input.json"), "w", encoding="utf-8") as f:
                json.dump(payload, f)
            with open(os.path.join(RUNS, name + "-result.json"), "w", encoding="utf-8") as f:
                json.dump(result, f, indent=1)
            print(f"  done: {result['simulations']} simulations in {result['seconds']} s, saved in runs\\{name}-result.json")
            self.reply(200, result)
        except Exception as e:
            traceback.print_exc()
            self.reply(500, {"error": str(e)})

    def log_message(self, *args):
        pass  # keep the window readable


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"SAM server for the Solar Solution Finder is running on http://127.0.0.1:{port}")
    print("Keep this window open while you use the web page. Close it to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
