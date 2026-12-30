#!/usr/bin/env python3
"""Draws the unbranded numeric displays used by intelligence.ts into meters/."""
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent / 'meters'
SEGMENTS = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd',
            '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd'}
DOTS = {
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '.': ['00', '00', '00', '00', '00', '11', '11'],
    '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
}


def seven(draw, x, y, text, h, colour, ghost=None):
    """Seven-segment digits; returns the x after the last one."""
    w, t = h * 0.55, h * 0.11
    for ch in text:
        if ch == '.':
            draw.rectangle([x - t * 0.4, y + h - t, x + t * 0.6, y + h], fill=colour)
            x += t * 2
            continue
        bars = {
            'a': (x + t, y, x + w - t, y + t), 'g': (x + t, y + (h - t) / 2, x + w - t, y + (h + t) / 2),
            'd': (x + t, y + h - t, x + w - t, y + h), 'f': (x, y + t, x + t, y + h / 2 - t / 2),
            'b': (x + w - t, y + t, x + w, y + h / 2 - t / 2), 'e': (x, y + h / 2 + t / 2, x + t, y + h - t),
            'c': (x + w - t, y + h / 2 + t / 2, x + w, y + h - t),
        }
        for name, box in bars.items():
            if name in SEGMENTS.get(ch, ''):
                draw.rounded_rectangle(box, radius=t / 3, fill=colour)
            elif ghost:
                draw.rounded_rectangle(box, radius=t / 3, fill=ghost)
        x += w + t * 1.8
    return x


def noise(img, amount):
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            n = random.randint(-amount, amount)
            px[x, y] = tuple(max(0, min(255, c + n)) for c in px[x, y])
    return img


def lcd():
    img = Image.new('RGB', (640, 420), (70, 72, 74))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([60, 60, 580, 360], radius=30, fill=(40, 42, 44))
    d.rectangle([100, 100, 540, 320], fill=(158, 174, 146))
    end = seven(d, 150, 140, '24.6', 140, (30, 38, 30), ghost=(148, 164, 137))
    for i, row in enumerate(DOTS['%']):
        for j, bit in enumerate(row):
            if bit == '1':
                d.rectangle([end + j * 9, 230 + i * 7, end + j * 9 + 8, 230 + i * 7 + 6], fill=(30, 38, 30))
    glare = Image.new('L', img.size, 0)
    ImageDraw.Draw(glare).polygon([(330, 100), (420, 100), (300, 320), (210, 320)], fill=60)
    img = Image.composite(Image.new('RGB', img.size, (255, 255, 255)), img, glare.filter(ImageFilter.GaussianBlur(18)))
    return img.rotate(4, resample=Image.BICUBIC, fillcolor=(70, 72, 74))


def led():
    img = Image.new('RGB', (640, 420), (6, 6, 8))
    d = ImageDraw.Draw(img)
    seven(d, 210, 120, '18', 180, (255, 55, 40), ghost=(30, 8, 8))
    glow = img.filter(ImageFilter.GaussianBlur(10))
    img = Image.blend(img, glow, 0.3).filter(ImageFilter.GaussianBlur(1.2))
    return noise(img, 14)


def housing():
    img = Image.new('RGB', (640, 480), (196, 188, 172))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([140, 30, 500, 460], radius=60, fill=(52, 58, 66), outline=(30, 34, 40), width=6)
    d.rectangle([175, 80, 465, 230], fill=(178, 196, 204))
    for x in (240, 400):
        d.ellipse([x - 32, 300, x + 32, 364], fill=(110, 116, 126))
    return img, d


def dots():
    img, d = housing()
    x, size = 196, 11
    for ch in '31.2':
        for i, row in enumerate(DOTS[ch]):
            for j, bit in enumerate(row):
                if bit == '1':
                    d.rectangle([x + j * size, 116 + i * size, x + j * size + 8, 116 + i * size + 8], fill=(22, 30, 40))
        x += (len(DOTS[ch][0]) + 1) * size
    return img.rotate(-9, resample=Image.BICUBIC, fillcolor=(196, 188, 172))


def main():
    random.seed(7)
    OUT.mkdir(exist_ok=True)
    for name, img in [('a-24.6', lcd()), ('b-18', led()), ('c-31.2', dots()), ('blank', housing()[0])]:
        # A limited palette keeps the noisy one well under 200 KB.
        img.quantize(colors=96).save(OUT / f'{name}.png', optimize=True)


if __name__ == '__main__':
    main()
