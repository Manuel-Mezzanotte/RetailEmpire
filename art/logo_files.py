"""Dalle fotografie grandi di art/logo.py ai file del gioco, ognuno al suo posto: il logo e l'icona per le pagine, l'icona della scheda del
browser, quella del telefono, e le due immagini da tenere. Lo chiama art/logo.py; da solo: python3 art/logo_files.py. Vuole Pillow."""
import os
import struct
from io import BytesIO

from PIL import Image, ImageChops, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EDGE = (0xa9, 0xc4, 0xe2)                                      # il filo azzurro delle parti bianche
PHONE = ((0x1f, 0x6f, 0xe0), (0x0f, 0x4a, 0xa8))               # il fondo dell'icona del telefono, dall'alto in basso
place = lambda path: os.path.join(ROOT, path)
shot = lambda name: Image.open(place(f'art/logo/shots/{name}.png')).convert('RGBA')


def edged(im, radius, strength=0.95):
    """Dove l'oggetto finisce ed è bianco, il bianco va verso l'azzurro: se no su un fondo bianco sparirebbe. Il resto non cambia."""
    wide = Image.new('L', (im.width + 200, im.height + 200))
    wide.paste(im.getchannel('A'), (100, 100))
    near = wide.filter(ImageFilter.GaussianBlur(radius)).crop((100, 100, 100 + im.width, 100 + im.height))
    rim = near.point(lambda v: round(min(1, (1 - v / 255) * 2) ** 0.8 * 255 * strength))
    r, g, b, a = im.split()
    white = ImageChops.darker(ImageChops.darker(r, g), b).point(lambda v: round(min(1, max(0, (v - 200) / 35)) * 255))
    out = Image.composite(Image.new('RGB', im.size, EDGE), im.convert('RGB'), ImageChops.multiply(rim, white))
    out.putalpha(a)
    return out


def small(im, wide):
    """Rimpicciolita senza aloni: i colori pesano quanto si vedono."""
    return im.convert('RGBa').resize((wide, round(im.height * wide / im.width)), Image.LANCZOS).convert('RGBA')


def icon(bag, points):
    return small(edged(bag, bag.width / points * (0.8 if points < 100 else 1.6)), points)


def phone(bag, points):
    """Piena fino agli angoli: dove è trasparente il telefono mette il nero. Gli angoli li arrotonda lui."""
    n = points * 4
    column = Image.new('RGBA', (1, n))
    for y in range(n):
        column.putpixel((0, y), tuple(round(p + (q - p) * y / (n - 1)) for p, q in zip(*PHONE)) + (255,))
    ground, side = column.resize((n, n)), round(n * 0.86)
    thing = small(edged(bag, bag.width / (points * 0.86) * 1.2), side)
    x, y = (n - side) // 2, round((n - side) * 0.46)
    alpha = Image.new('L', (n, n))
    alpha.paste(thing.getchannel('A').point(lambda v: round(v * 0.34)), (x, y + round(n * 0.030)))
    shade = Image.new('RGBA', (n, n), (12, 34, 84, 0))
    shade.putalpha(alpha.filter(ImageFilter.GaussianBlur(n * 0.022)))
    ground.alpha_composite(shade)
    ground.alpha_composite(thing, (x, y))
    return ground.convert('RGB').resize((points, points), Image.LANCZOS)


def favicon(pictures, out):
    """Un'icona con dentro più misure, ognuna fatta per conto suo: il browser prende quella che gli serve."""
    files = []
    for picture in pictures:
        file = BytesIO()
        picture.save(file, 'PNG', optimize=True)
        files.append(file.getvalue())
    at = 6 + 16 * len(files)
    with open(out, 'wb') as f:
        f.write(struct.pack('<HHH', 0, 1, len(files)))
        for picture, data in zip(pictures, files):
            f.write(struct.pack('<BBBBHHII', picture.width, picture.height, 0, 0, 1, 32, len(data), at))
            at += len(data)
        f.write(b''.join(files))


if __name__ == '__main__':
    os.makedirs(place('public/logo'), exist_ok=True)
    sign, bag, crown = shot('sign'), shot('bag'), shot('crown')
    # nel gioco l'insegna è larga al massimo 480, la busta alta 58: qui è il doppio o più, per gli schermi fitti
    small(edged(sign, sign.width / 170), 1000).save(place('public/logo/sign.webp'), quality=90, method=6)
    small(edged(bag, bag.width / 150), 192).save(place('public/logo/bag.webp'), quality=92, method=6)
    small(edged(sign, sign.width / 170), 1024).save(place('art/logo/sign.png'), optimize=True)
    small(edged(bag, bag.width / 150), 1024).save(place('art/logo/bag.png'), optimize=True)
    favicon([small(crown, 16), icon(bag, 32), icon(bag, 48)], place('src/app/favicon.ico'))
    phone(bag, 180).save(place('src/app/apple-icon.png'), optimize=True)
