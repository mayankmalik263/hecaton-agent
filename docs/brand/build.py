"""Draws the Hecaton logo files in this folder. Run: python build.py (no packages needed)."""

from pathlib import Path

HERE = Path(__file__).parent
PINK, INK, LIGHT = "#F078BE", "#17171C", "#ECECF1"

# The hand: 256 grid, fingers 40 wide, gaps 8, all angles 45 degrees.
TOPS, X0, W, GAP = [52, 20, 32, 68], 60, 40, 8
HAND = f"M{X0} {TOPS[0] + 20}"
for i, top in enumerate(TOPS):
    a = X0 + i * (W + GAP)
    HAND += (f"V{top + 20}" if i else "") + f"A20 20 0 0 1 {a + W} {top + 20}V136"
    HAND += f"A4 4 0 0 0 {a + W + GAP} 136" if i < 3 else ""
HAND += "V192A48 48 0 0 1 196 240H128A56 56 0 0 1 88.4 223.6L18 153.1A20 20 0 0 1 46.3 124.8L60 138.5Z"
PROMPT = "M104 156H126.6L150.6 180L126.6 204H104L128 180ZM156 188H196V204H156Z"
SYMBOL = HAND + PROMPT
SMALL = HAND + "M96 152H130L162 184L130 216H96L128 184Z"  # 20 to 48 px: only the ">"

# 16 px: drawn by pixel.
PIXELS = """
................
.......XX.......
.......XX.XX....
....XX.XX.XX....
....XX.XX.XX.XX.
....XX.XX.XX.XX.
....XX.XX.XX.XX.
.XX.XX.XX.XX.XX.
.XXXXXXXXXXXXXX.
..XXX.XXXXXXXXX.
...XXX.XXXXXXXX.
....X.XXX...XXX.
....XXXXXXXXXXX.
.....XXXXXXXXX..
......XXXXXXX...
................""".split()
PIXEL = ""
for y, row in enumerate(PIXELS):
    x = 0
    while x < 16:
        n = 0
        while x + n < 16 and row[x + n] == "X":
            n += 1
        PIXEL += f"M{x} {y}h{n}v1h-{n}z" if n else ""
        x += n or 1

# The letters: one stroke (28), one corner (52 outside, 24 inside), x-height 140.
S, R, Q, T, B = 28, 52, 24, 60, 200


def num(v: float) -> str:
    return f"{v:.2f}".rstrip("0").rstrip(".")


def arc(r: int, sweep: int, x: float, y: float) -> str:
    return f"A{r} {r} 0 0 {sweep} {num(x)} {num(y)}"


def arch(x: float, w: int, top: int) -> str:
    d = f"M{x} {B}V{top}" + (f"H{x + S}V{T}" if top < T else "")
    d += f"H{x + w - R}{arc(R, 1, x + w, T + R)}V{B}H{x + w - S}V{T + R}{arc(Q, 0, x + w - R, T + S)}H{x + S}V{B}Z"
    return d


def letter(c: str, x: float) -> tuple[str, int, int]:
    """The path, the width, and the space after it."""
    if c == "h":
        return arch(x, 120, 0), 120, 20
    if c == "n":
        return arch(x, 120, T), 120, 20
    if c == "e":
        w = 120
        d = f"M{x + w} {B}H{x + R}{arc(R, 1, x, B - R)}V{T + R}{arc(R, 1, x + R, T)}H{x + w - R}{arc(R, 1, x + w, T + R)}V{T + 84}"
        d += f"H{x + S}V{B - R}{arc(Q, 0, x + R, B - S)}H{x + w}ZM{x + S} {T + 56}V{T + R}{arc(Q, 1, x + R, T + S)}"
        return d + f"H{x + w - R}{arc(Q, 1, x + w - S, T + R)}V{T + 56}Z", w, 20
    if c == "c":
        w = 100
        d = f"M{x + w} {T}H{x + R}{arc(R, 0, x, T + R)}V{B - R}{arc(R, 0, x + R, B)}H{x + w}V{B - S}H{x + R}"
        return d + f"{arc(Q, 1, x + S, B - R)}V{T + R}{arc(Q, 1, x + R, T + S)}H{x + w}Z", w, 18
    if c in "ag":
        w, low = 120, B + 56
        bowl = f"H{x + R}{arc(R, 1, x, B - R)}V{T + R}{arc(R, 1, x + R, T)}Z"
        hole = f"M{x + w - S} {T + S}H{x + R}{arc(Q, 0, x + S, T + R)}V{B - R}{arc(Q, 0, x + R, B - S)}H{x + w - S}Z"
        if c == "a":
            return f"M{x + w} {T}V{B}{bowl}{hole}", w, 16
        tail = f"V{low - R}{arc(R, 1, x + w - R, low)}H{x + 12}V{low - S}H{x + w - R}{arc(Q, 0, x + w - S, low - R)}V{B}"
        return f"M{x + w} {T}{tail}{bowl}{hole}", w, 20
    if c == "t":
        d = f"M{x + 22} 20H{x + 50}V{T}H{x + 88}V{T + S}H{x + 50}V{B - R}{arc(Q, 0, x + 74, B - S)}H{x + 88}V{B}H{x + 74}"
        return d + f"{arc(R, 1, x + 22, B - R)}V{T + S}H{x}V{T}H{x + 22}Z", 88, 16
    if c == "o":
        w = 124
        d = f"M{x + R} {T}H{x + w - R}{arc(R, 1, x + w, T + R)}V{B - R}{arc(R, 1, x + w - R, B)}H{x + R}{arc(R, 1, x, B - R)}"
        d += f"V{T + R}{arc(R, 1, x + R, T)}ZM{x + R} {T + S}{arc(Q, 0, x + S, T + R)}V{B - R}{arc(Q, 0, x + R, B - S)}"
        return d + f"H{x + w - R}{arc(Q, 0, x + w - S, B - R)}V{T + R}{arc(Q, 0, x + w - R, T + S)}Z", w, 20
    raise ValueError(c)


def word(text: str) -> tuple[str, int]:
    d, x, space = "", 0, 0
    for c in text:
        part, w, space = letter(c, x)
        d, x = d + part, x + w + space
    return d, x - space


def path(d: str, color: str, move: str = "") -> str:
    place = f' transform="{move}"' if move else ""
    return f'<path fill="{color}" fill-rule="evenodd"{place} d="{d}"/>'


def save(name: str, w: int, h: int, body: str) -> None:
    head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img"><title>Hecaton Agent</title>'
    (HERE / name).write_text(f"{head}{body}</svg>\n", encoding="utf-8", newline="\n")


HECATON, WIDE = word("hecaton")
AGENT, SHORT = word("agent")
for tone, hand, text, second in (
    ("color-dark", PINK, LIGHT, "#9292A0"),  # for dark backgrounds
    ("color-light", INK, INK, "#6B6B7A"),  # for light backgrounds
    ("black", "#000000", "#000000", "#000000"),
    ("white", "#FFFFFF", "#FFFFFF", "#FFFFFF"),
):
    save(f"symbol-{tone}.svg", 256, 256, path(SYMBOL, hand))
    save(f"small-{tone}.svg", 256, 256, path(SMALL, hand))
    both = path(SYMBOL, hand) + path(HECATON, text, "translate(304 28)")
    save(f"logo-{tone}.svg", 304 + WIDE + 8, 256, both)
    save(f"logo-full-{tone}.svg", 304 + WIDE + 76 + SHORT + 8, 288, both + path(AGENT, second, f"translate({304 + WIDE + 76} 28)"))
    save(f"logo-stacked-{tone}.svg", WIDE, 512, path(SYMBOL, hand, f"translate({WIDE / 2 - 128:g} 0)") + path(HECATON, text, "translate(0 304)"))
tile = f'<rect width="256" height="256" rx="56" fill="{INK}"/>'
save("app-icon.svg", 256, 256, tile + path(SYMBOL, PINK, "translate(36.5 38) scale(.7)"))
save("apple-icon.svg", 256, 256, tile.replace(' rx="56"', "") + path(SYMBOL, PINK, "translate(36.5 38) scale(.7)"))
save("app-icon-small.svg", 256, 256, tile + path(SMALL, PINK, "translate(22 24) scale(.82)"))
save("favicon-16.svg", 16, 16, f'<rect width="16" height="16" rx="3" fill="{INK}"/>' + path(PIXEL, PINK))
save("pixel.svg", 16, 16, path(PIXEL, PINK))
