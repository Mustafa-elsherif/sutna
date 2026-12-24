"""Draw the icons that phones and browsers ask for, from the mark itself. Needs Playwright and Chrome:
   python3 scripts/app-icons.py"""

from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent.parent
OUT = HERE / "public" / "icons"
BUBBLE = "M50 0A50 50 0 0 1 100 50V100H50A50 50 0 0 1 50 0Z"


def bars(a: str, b: str, c: str) -> str:
    return (
        '<g stroke-width="12" stroke-linecap="round" fill="none">'
        f'<path d="M29 42V58" stroke="{a}"/><path d="M50 28V72" stroke="{b}"/><path d="M71 37V63" stroke="{c}"/></g>'
    )


def mark() -> str:
    """As it stands in the page: the bubble in the university's purple."""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="{BUBBLE}" fill="#58286e"/>{bars("#fff", "#f08d72", "#63c3d3")}</svg>'


def tile(share: float, ground: str = "#58286e", round_: int = 0) -> str:
    """As it stands among other apps: white on purple, with the three colours speaking inside."""
    at = 50 - 50 * share
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="{round_}" fill="{ground}"/>'
        f'<g transform="translate({at} {at}) scale({share})"><path d="{BUBBLE}" fill="#fff"/>{bars("#cf644b", "#58286e", "#257988")}</g></svg>'
    )


def cut(share: float) -> str:
    """The bubble in white with its voices cut out of it, for the small mark beside a notification."""
    at = 50 - 50 * share
    mask = f'<mask id="m"><path d="{BUBBLE}" fill="#fff"/>{bars("#000", "#000", "#000")}</mask>'
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        f'<g transform="translate({at} {at}) scale({share})">{mask}<rect width="100" height="100" fill="#fff" mask="url(#m)"/></g></svg>'
    )


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "icon.svg").write_text(mark() + "\n")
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
