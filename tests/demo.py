"""Exercita o mesmo pacote isolado entregue à bancada, servido por HTTP."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
import sys

with TemporaryDirectory(dir=".") as tmp:
    run(["node","build.mjs","--demo",tmp],check=True)
    pasta=Path(tmp)
    assert not list((pasta/"assets").glob("*supabase*.js"))
    assert "supabase" not in (pasta/"sw.js").read_text()
    assert "supabase" not in (pasta/"index.html").read_text()
    print("OK · demonstração isolada sem SDK no HTML, cache ou arquivos", flush=True)
    run([sys.executable,"tests/app.py",tmp],check=True)
