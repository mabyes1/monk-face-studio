"""Local-only uploader for the atelier. Worker results go to the calling tab only."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock
import json, os, shutil, subprocess, sys, webbrowser
from PIL import Image

ROOT = Path(__file__).resolve().parent
SITE = ROOT / "web"
MIME = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".bin": "application/octet-stream",
    ".gz": "model/gltf-binary",
}
FILES = {
    "/" + p.relative_to(SITE).as_posix(): p
    for p in SITE.rglob("*")
    if p.suffix in MIME and p.is_file() and p.resolve().is_relative_to(SITE)
    and (p.suffix not in {".jpg", ".bin"} or p.relative_to(SITE).as_posix()
         in {"pores.jpg", "roughness.jpg", "relief.bin"})
}
FILES["/"] = SITE / "index.html"
BUSY = Lock()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"

    def log_message(self, *args):
        pass

    def headers_for(self, mime):
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")

    def do_GET(self):
        file_path = FILES.get(self.path)
        if self.headers.get("Host") != self.server.address or not file_path:
            return self.send_error(404)
        with file_path.open("rb") as file:
            self.headers_for(MIME[file_path.suffix])
            if file_path.suffix == ".gz":
                self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(os.fstat(file.fileno()).st_size))
            self.end_headers()
            try:
                shutil.copyfileobj(file, self.wfile, 256 * 1024)
            except ConnectionError:
                pass

    def event(self, **kw):
        self.wfile.write(json.dumps(kw).encode() + b"\n")

    def do_POST(self):
        if (
            self.path not in ("/fit", "/identity")
            or self.headers.get("Host") != self.server.address
            or self.headers.get("Origin") != "http://" + self.server.address
            or self.headers.get("X-Atelier") != "portrait"
        ):
            return self.send_error(403)
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = 0
        code = self.path == "/identity"
        if not 0 < n <= (16384 if code else 32 * 1024 * 1024):
            return self.send_error(413)
        self.headers_for("application/x-ndjson")
        self.end_headers()
        if not BUSY.acquire(blocking=False):
            return self.event(error="本機正在處理另一張臉，請稍後再試。")
        try:
            with TemporaryDirectory(prefix="GNMPortrait-") as folder:
                src = Path(folder) / ("shape.json" if code else "photo")
                src.write_bytes(self.rfile.read(n))
                if not code:
                    try:
                        with Image.open(src) as im:
                            if (
                                im.format not in ("PNG", "JPEG")
                                or im.width * im.height > 40000000
                            ):
                                raise ValueError()
                            ext = ".png" if im.format == "PNG" else ".jpg"
                            im.verify()
                        src = src.rename(src.with_suffix(ext))
                    except (
                        ValueError,
                        OSError,
                        Image.DecompressionBombError,
                        SyntaxError,
                    ):
                        return self.event(
                            error="請選擇清晰的單人 JPG 或 PNG，勿超過 4000 萬像素。"
                        )
                args = [
                    sys.executable,
                    "-X",
                    "utf8",
                    "-B",
                    "-u",
                    str(ROOT / "photo_shape.py"),
                    str(src),
                ]
                with subprocess.Popen(
                    args,
                    cwd=ROOT,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                ) as proc:
                    try:
                        final = False
                        for line in proc.stdout:
                            if line.startswith(b"Loading GNM"):
                                self.event(
                                    message="載入 GNM，首次使用需下載模型，請保持連線"
                                )
                            elif line.startswith(b"@{"):
                                final = b'"stage": "final"' in line[:64]
                                self.wfile.write(line[1:])
                            elif line.startswith(b"Predicting"):
                                self.event(message="正在定位五官與估算頭部角度")
                            elif line.startswith(b"Building Sculpt"):
                                self.event(message="正在建構頭型、眼球與眉睫")
                            elif line.startswith(b"Refining"):
                                self.event(message="初版已可微調，正在精修骨相")
                            else:
                                print(line.decode("utf8", "replace")[:240], flush=True)
                        if proc.wait() != 0 or not final:
                            self.event(
                                error="建模失敗，請檢查模型下載、記憶體和照片，詳見終端機。"
                                if not code
                                else "無法還原這組骨相，請確認臉碼完整。"
                            )
                    finally:
                        if proc.poll() is None:
                            proc.kill()
        except ConnectionError:
            pass
        finally:
            BUSY.release()


class AtelierServer(ThreadingHTTPServer):
    # A cold browser load requests the module graph and skin maps together.
    request_queue_size = 64


def main():
    with AtelierServer(("127.0.0.1", 0), Handler) as s:
        s.address = f"127.0.0.1:{s.server_port}"
        url = "http://" + s.address + "/"
        print("照片捏臉  " + url + "\n關閉這個視窗就會停止本機服務。", flush=True)
        if "--no-open" not in sys.argv:
            webbrowser.open(url)
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
