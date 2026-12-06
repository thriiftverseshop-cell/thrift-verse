"""Split a SQL file into its top-level statements, NUL-separated on stdout.

Understands -- and /* */ comments, 'strings' (with '' escapes), "identifiers"
and $tag$ dollar quotes, so a function body's semicolons never split it.
Statements that are only comments are dropped. Used by run.sh to apply a
migration one statement per connection, like the Supabase SQL editor may.
"""
import re
import sys

src = open(sys.argv[1], encoding="utf-8").read()
out, buf, i, n = [], [], 0, len(src)
dollar = re.compile(r"\$([A-Za-z_][A-Za-z_0-9]*)?\$")
while i < n:
    c = src[i]
    if src.startswith("--", i):
        j = src.find("\n", i)
        j = n if j < 0 else j
        buf.append(src[i:j]); i = j
    elif src.startswith("/*", i):
        j = src.index("*/", i) + 2
        buf.append(src[i:j]); i = j
    elif c in ("'", '"'):
        j = i + 1
        while True:
            j = src.index(c, j)
            if src.startswith(c * 2, j):
                j += 2
                continue
            break
        buf.append(src[i:j + 1]); i = j + 1
    elif c == "$" and dollar.match(src, i):
        tag = dollar.match(src, i).group(0)
        j = src.index(tag, i + len(tag)) + len(tag)
        buf.append(src[i:j]); i = j
    elif c == ";":
        buf.append(";"); out.append("".join(buf)); buf = []; i += 1
    else:
        buf.append(c); i += 1
out.append("".join(buf))


def has_code(stmt):
    s = re.sub(r"--[^\n]*", "", stmt)
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    return s.strip() not in ("", ";")


for stmt in out:
    if has_code(stmt):
        sys.stdout.write(stmt.strip() + "\0")
