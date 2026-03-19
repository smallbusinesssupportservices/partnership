import cssutils
import re
from collections import Counter


GENERIC_FONTS = ["serif", "sans-serif", "monospace"]


def css_parser(css_text: str):

    colors = []
    fonts = []
    variables = {}

    sheet = cssutils.parseString(css_text)

    for rule in sheet:

        if rule.type == rule.STYLE_RULE:

            for prop in rule.style:

                value = prop.value

                # HEX colors
                hex_colors = re.findall(r'#[0-9a-fA-F]{3,6}', value)

                colors.extend([c.lower() for c in hex_colors])

                # RGB colors
                rgb_colors = re.findall(r'rgb[a]?\([^)]+\)', value)

                colors.extend(rgb_colors)

                # CSS variables
                if prop.name.startswith("--"):
                    variables[prop.name] = value

                # Fonts
                if prop.name == "font-family":

                    for f in value.split(","):

                        font = f.strip().replace('"', '').replace("'", "")

                        if font.lower() not in GENERIC_FONTS:
                            fonts.append(font)

    color_counts = Counter(colors)

    primary_color = None

    if color_counts:
        primary_color = color_counts.most_common(1)[0][0]

    return {

        "unique_colors": list(set(colors)),

        "primary_color": primary_color,

        "color_frequency": dict(color_counts),

        "fonts": list(set(fonts)),

        "css_variables": variables
    }