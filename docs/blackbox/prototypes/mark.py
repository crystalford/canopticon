"""The Canopticon logomark (chosen 2026-11-29): the full stop. A Geist Black c and a round
full stop of the same weight, one colour, on a rounded tile. 64-unit box."""
C_PATH="M26.59 45.54Q22.37 45.54 19.23 43.86Q16.08 42.18 14.33 39.13Q12.58 36.08 12.58 32Q12.58 27.92 14.33 24.9Q16.08 21.87 19.23 20.17Q22.37 18.46 26.59 18.46Q30.34 18.46 33.31 19.78Q36.29 21.1 38.14 23.53Q39.99 25.95 40.32 29.36L30.77 29.74Q30.48 27.44 29.38 26.31Q28.27 25.18 26.59 25.18Q24.43 25.18 23.28 26.96Q22.13 28.74 22.13 32Q22.13 35.31 23.28 37.09Q24.43 38.86 26.59 38.86Q28.32 38.86 29.45 37.74Q30.58 36.61 30.77 34.16L40.32 34.45Q40.03 37.86 38.23 40.35Q36.43 42.85 33.46 44.19Q30.48 45.54 26.59 45.54Z"
DOT=(46.62,40.45,4.8)
K='#0b0c0f'; W='#ffffff'
def glyph(fg): return f'<path d="{C_PATH}" fill="{fg}"/><circle cx="{DOT[0]}" cy="{DOT[1]}" r="{DOT[2]}" fill="{fg}"/>'
def tile(dark=True,rx=14.5):
    bg,fg=(K,W) if dark else (W,K)
    return f'<rect width="64" height="64" rx="{rx}" fill="{bg}"/>'+glyph(fg)
def svg(size,dark=True,cls=''): return f'<svg class="{cls}" width="{size}" height="{size}" viewBox="0 0 64 64">{tile(dark)}</svg>'
def at(x,y,size,dark=True): return f'<g transform="translate({x} {y}) scale({size/64:.4f})">{tile(dark)}</g>'
def file(dark=True): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{tile(dark)}</svg>\n'
