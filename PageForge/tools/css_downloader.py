from bs4 import BeautifulSoup
from urllib.parse import urljoin
import requests


def css_downloader(base_url: str, html: str, network_css=None):

    soup = BeautifulSoup(html, "html.parser")

    css_urls = set(network_css or [])
    inline_css = []

    # find stylesheet links
    for link in soup.find_all("link", rel="stylesheet"):

        href = link.get("href")

        if href:
            css_urls.add(urljoin(base_url, href))

    # collect inline style blocks
    for style in soup.find_all("style"):
        inline_css.append(style.text)

    css_text = ""

    for url in css_urls:

        try:
            r = requests.get(url, timeout=5)

            if r.status_code == 200:
                css_text += r.text + "\n"

        except Exception:
            pass

    css_text += "\n".join(inline_css)

    return {
        "css_urls": list(css_urls),
        "css_text": css_text
    }