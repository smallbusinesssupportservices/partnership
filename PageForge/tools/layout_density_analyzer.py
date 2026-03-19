from bs4 import BeautifulSoup


def layout_density_analyzer(html: str):

    soup = BeautifulSoup(html, "lxml")

    # total DOM elements
    dom_nodes = len(soup.find_all())

    # sections
    sections = soup.find_all(["section", "article", "main"])

    section_count = len(sections)

    # buttons / CTAs
    buttons = soup.find_all(["button", "a"])

    button_count = 0

    for b in buttons:
        text = b.get_text(strip=True).lower()

        if any(x in text for x in [
            "call",
            "book",
            "schedule",
            "quote",
            "contact"
        ]):
            button_count += 1

    # images
    images = len(soup.find_all("img"))

    # text density
    text = soup.get_text()
    word_count = len(text.split())

    # determine layout type

    if word_count < 400 and images < 5:
        layout_type = "minimal"

    elif images > 10 and section_count > 5:
        layout_type = "service-grid"

    elif word_count > 1500:
        layout_type = "long-sales"

    else:
        layout_type = "standard-service"

    return {

        "dom_nodes": dom_nodes,

        "sections": section_count,

        "images": images,

        "cta_buttons": button_count,

        "word_count": word_count,

        "layout_type": layout_type
    }