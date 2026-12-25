"""Draw the icons that phones and browsers ask for, from the university's emblem. Needs Playwright and Chrome:
   python3 scripts/app-icons.py"""

import re
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent.parent
OUT = HERE / "public" / "icons"
EMBLEM = (HERE / "public" / "brand" / "emblem.svg").read_text()
PATHS = EMBLEM[EMBLEM.index("<path") : EMBLEM.index("</svg>")]
SIDE = 774


def tile(share: float, round_: int = 0) -> str:
    """The university's emblem in its own colours on white, as it stands among other apps."""
    at = 50 - 50 * share
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="{round_}" fill="#fff"/>'
        f'<g transform="translate({at} {at}) scale({100 * share / SIDE})">{PATHS}</g></svg>'
    )


def cut(share: float) -> str:
    """The same in white alone, for the small mark beside a notification."""
    at = 50 - 50 * share
    white = re.sub(r'fill="#[0-9a-f]+"', 'fill="#fff"', PATHS)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        f'<g transform="translate({at} {at}) scale({100 * share / SIDE})">{white}</g></svg>'
    )


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "icon.svg").write_text(EMBLEM)
    apple = HERE.parent / "mobile" / "ios" / "App" / "App" / "Assets.xcassets" / "AppIcon.appiconset"
    jobs = [
        (OUT / "icon-192.png", tile(0.6, round_=22), 192),
        (OUT / "icon-512.png", tile(0.6, round_=22), 512),
        (OUT / "maskable-512.png", tile(0.5), 512),
        (OUT / "apple.png", tile(0.58), 180),
        (OUT / "badge.png", cut(0.9), 96),
        (apple / "AppIcon-512@2x.png", tile(0.58), 1024),
    ]
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        for path, svg, size in jobs:
            page = browser.new_page(viewport={"width": size, "height": size})
            page.set_content(f'<style>*{{margin:0}}svg{{display:block;width:{size}px}}</style>{svg}')
            page.screenshot(path=str(path), omit_background=True)
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
