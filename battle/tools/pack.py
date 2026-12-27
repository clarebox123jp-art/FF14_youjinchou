"""重做 battle/pack-list.js（下載畫面用的檔案清單）。用法：python3 pack.py <網站資料夾>/battle"""
import hashlib, json, pathlib, sys
root = pathlib.Path(sys.argv[1]); rows = []
for d in ("fx", "snd", "foe", "map"):
    for p in sorted((root / d).rglob("*")):
        if p.suffix in (".webp", ".png", ".mp3", ".m4a"):
            b = p.read_bytes(); rows.append([p.relative_to(root).as_posix(), len(b), hashlib.sha256(b).hexdigest()[:24]])
(root / "pack-list.js").write_text("// tools/pack.py 產生，不要手改\nself.BT_PACK = [\n" + ",\n".join(json.dumps(r) for r in rows) + "\n];\n", newline="\n")
print(len(rows), "檔", round(sum(r[1] for r in rows) / 1e6, 1), "MB")
