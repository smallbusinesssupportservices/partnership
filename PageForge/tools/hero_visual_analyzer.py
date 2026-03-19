import cv2
import numpy as np
from PIL import Image
from sklearn.cluster import KMeans
import base64
import io


def decode_base64_image(base64_image):

    image_data = base64.b64decode(base64_image)
    image = Image.open(io.BytesIO(image_data)).convert("RGB")

    return np.array(image)


def extract_hero_region(image):

    height = image.shape[0]

    # assume hero is top 40% of page
    hero = image[0:int(height * 0.4), :]

    return hero


def dominant_colors(image, k=3):

    pixels = image.reshape((-1, 3))

    kmeans = KMeans(n_clusters=k, n_init=10)
    kmeans.fit(pixels)

    centers = kmeans.cluster_centers_.astype(int)

    colors = []

    for c in centers:
        colors.append("#%02x%02x%02x" % tuple(c))

    return colors


def brightness_level(image):

    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)

    brightness = np.mean(gray)

    if brightness < 85:
        return "dark"

    if brightness < 170:
        return "medium"

    return "light"


def detect_gradient(image):

    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)

    sobelx = cv2.Sobel(gray, cv2.CV_64F, 1, 0)
    sobely = cv2.Sobel(gray, cv2.CV_64F, 0, 1)

    edges = np.mean(np.abs(sobelx) + np.abs(sobely))

    if edges < 5:
        return "solid"

    if edges < 20:
        return "gradient"

    return "image"


def hero_visual_analyzer(base64_png):

    img = decode_base64_image(base64_png)

    hero = extract_hero_region(img)

    colors = dominant_colors(hero)

    brightness = brightness_level(hero)

    background_type = detect_gradient(hero)

    return {

        "hero_background_type": background_type,

        "hero_dominant_colors": colors,

        "hero_brightness": brightness
    }