"""Edit helper that preserves each file's own line endings.

The project has a mix of LF and CRLF files. Reading with universal newlines
gives plain \\n to match against; writing back with the ending the file
already had keeps the diff to the lines actually changed.
"""
import io


def _read(path):
    raw = io.open(path, 'rb').read().decode('utf-8')
    crlf = '\r\n' in raw
    return raw.replace('\r\n', '\n'), crlf


def _write(path, text, crlf):
    out = text.replace('\n', '\r\n') if crlf else text
    io.open(path, 'wb').write(out.encode('utf-8'))


def edit(path, pairs, expect=1):
    text, crlf = _read(path)
    for old, new in pairs:
        n = text.count(old)
        assert n == expect, (path, old[:70], n)
        text = text.replace(old, new)
    _write(path, text, crlf)
    print('ok', path)


def sub(path, pairs):
    """Replace every occurrence, reporting how many."""
    text, crlf = _read(path)
    total = 0
    for old, new in pairs:
        n = text.count(old)
        total += n
        text = text.replace(old, new)
    _write(path, text, crlf)
    print('%4d  %s' % (total, path))
    return total


def mirror(src, dst, pairs=()):
    """Copy a shared file across the boundary, swapping its pointer comment."""
    text, crlf = _read(src)
    for old, new in pairs:
        assert text.count(old) == 1, (src, old[:60])
        text = text.replace(old, new)
    _write(dst, text, crlf)
    print('mirrored', src, '->', dst)
