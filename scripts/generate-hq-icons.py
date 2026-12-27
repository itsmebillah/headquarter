"""Regenerate every Headquarter icon from the HQ logo mark.

Source logo: assets/headquarter-logo.png (HQ mark in a dark navy rounded
square, teal HQ). The supplied file is only 140x46, so the square mark is
redrawn crisply at high resolution with the same colours sampled from it:
navy gradient #0A244A -> #0C113B, teal #02B3A0.
Requires: pip install pillow
"""
import base64, glob, io, json, os, re, shutil
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
NAVY_TOP, NAVY_BOT = (10, 36, 74), (12, 17, 59)
TEAL_TOP, TEAL_BOT = (23, 214, 190), (2, 168, 143)

def gradient(w, h, top, bot):
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(h - 1, 1)
        c = tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img

def draw_hq(img, width_frac):
    S = img.width
    target = S * width_frac
    size = 100
    while True:
        f = ImageFont.truetype(FONT, size)
        box = ImageDraw.Draw(img).textbbox((0, 0), "HQ", font=f)
        if box[2] - box[0] >= target or size > S:
            break
        size += 20
    f = ImageFont.truetype(FONT, size)
    box = ImageDraw.Draw(img).textbbox((0, 0), "HQ", font=f)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).text(((S - (box[2] - box[0])) / 2 - box[0], (S - (box[3] - box[1])) / 2 - box[1]), "HQ", font=f, fill=255)
    img.paste(gradient(S, S, TEAL_TOP, TEAL_BOT), (0, 0), mask)
    return img

def make(size, kind="rounded"):
    S = size * 4
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    if kind == "foreground":
        draw_hq(img, 0.54)
    else:
        bg = gradient(S, S, NAVY_TOP, NAVY_BOT).convert("RGBA")
        mask = Image.new("L", (S, S), 0)
        d = ImageDraw.Draw(mask)
        if kind == "rounded":
            d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
        elif kind == "round":
            d.ellipse([0, 0, S - 1, S - 1], fill=255)
        else:
            d.rectangle([0, 0, S, S], fill=255)
        img.paste(bg, (0, 0), mask)
        draw_hq(img, 0.66 if kind == "rounded" else 0.62)
    return img.resize((size, size), Image.LANCZOS)

def save(path, kind="rounded", size=None):
    if size is None and os.path.exists(path):
        size = Image.open(path).width
    size = size or 512
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    img = make(size, kind)
    if "/ios/" in path:
        img = img.convert("RGB")
    img.save(path)
    print(path, size, kind)

def save_svg(path, kind="rounded", size=512):
    buf = io.BytesIO()
    make(size, kind).save(buf, "PNG")
    b64 = base64.b64encode(buf.getvalue()).decode()
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "w") as fh:
        fh.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}"><image width="{size}" height="{size}" href="data:image/png;base64,{b64}"/></svg>\n')
    print(path, "svg", kind)

os.makedirs("assets", exist_ok=True)
if os.path.exists("assets/image-43c7c846.png"):
    shutil.move("assets/image-43c7c846.png", "assets/headquarter-logo.png")
save("assets/hq-mark.png", "rounded", 1024)

for p in sorted(glob.glob("src-tauri/icons/*.png")):
    save(p, "full" if "StoreLogo" in p or "Square" in p else "rounded")
for p in sorted(glob.glob("src-tauri/icons/android/mipmap-*/ic_launcher.png")):
    save(p, "full")
for p in sorted(glob.glob("src-tauri/icons/android/mipmap-*/ic_launcher_round.png")):
    save(p, "round")
for p in sorted(glob.glob("src-tauri/icons/android/mipmap-*/ic_launcher_foreground.png")):
    save(p, "foreground")
for p in sorted(glob.glob("src-tauri/icons/ios/*.png")):
    save(p, "full")
save_svg("src-tauri/icons/android-foreground.svg", "foreground", 432)

for p in sorted(glob.glob("browser-extension/icons/*.png")):
    save(p, "rounded")
for p in sorted(glob.glob("fastlane/**/icon.png", recursive=True)):
    save(p, "full", 512)

save("public/headquarter-logo.png", "rounded", 512)
save("public/headquarter-logo-rounded.png", "rounded", 512)
save("public/apple-touch-icon.png", "full", 180)
save("website/apple-touch-icon.png", "full", 180)
save("website/assets/app-logo.png", "rounded", 512)
save_svg("public/logos/app-logo.svg")
save_svg("website/assets/app-logo.svg")

ico_sizes = [(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)]
for p in ["src-tauri/icons/icon.ico", "public/favicon.ico", "website/favicon.ico", "favicon.ico"]:
    make(256).save(p, sizes=ico_sizes)
    print(p, "ico")
make(1024, "full").save("src-tauri/icons/icon.icns", sizes=[(16,16),(32,32),(64,64),(128,128),(256,256),(512,512),(1024,1024)])
print("src-tauri/icons/icon.icns")

banner = gradient(1200, 630, NAVY_TOP, NAVY_BOT).convert("RGBA")
banner.alpha_composite(make(360), (110, 135))
d = ImageDraw.Draw(banner)
d.text((530, 240), "Headquarter", font=ImageFont.truetype(FONT, 92), fill=(255,255,255))
d.text((534, 360), "HQ", font=ImageFont.truetype(FONT, 54), fill=TEAL_TOP)
banner.convert("RGB").save("public/headquarter-banner.jpg", quality=92)
print("public/headquarter-banner.jpg")

def edit(path, pairs):
    if not os.path.exists(path):
        return
    s = open(path).read()
    for a, b in pairs:
        s = re.sub(a, b, s)
    open(path, "w").write(s)
    print("edited", path)

edit("README.md", [(r'src="website/assets/app-logo\.svg" width="128"', 'src="assets/headquarter-logo.png" width="320"')])
edit("index.html", [(r'<link rel="icon"[^>]*>', '<link rel="icon" href="/favicon.ico" sizes="any" />\n    <link rel="icon" type="image/png" href="/headquarter-logo.png" />\n    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />')])
for p in ["website/index.html", "website/guide.html"]:
    edit(p, [(r'<link rel="icon"[^>]*>', '<link rel="icon" href="favicon.ico" sizes="any" />\n<link rel="icon" type="image/svg+xml" href="assets/app-logo.svg" />\n<link rel="apple-touch-icon" href="apple-touch-icon.png" />')])
edit("src-tauri/icons/android/values/ic_launcher_background.xml", [(r'#[0-9A-Fa-f]{6}', '#0B1B44')])
edit("src-tauri/icons/icon.json", [(r'#[0-9A-Fa-f]{6}', '#0B1B44')])

manifest_path = "scripts/headq-icons.json"
manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
extra = ["public/favicon.ico","public/apple-touch-icon.png","public/headquarter-logo.png","public/headquarter-logo-rounded.png","public/logos/app-logo.svg","website/favicon.ico","website/apple-touch-icon.png","website/assets/app-logo.svg","website/assets/app-logo.png","assets/hq-mark.png","favicon.ico"]
extra += glob.glob("browser-extension/icons/*.png") + glob.glob("fastlane/**/icon.png", recursive=True)
for p in list(manifest) + extra:
    if os.path.exists(p):
        manifest[p] = base64.b64encode(open(p, "rb").read()).decode()
json.dump(manifest, open(manifest_path, "w"), indent=1)
print("manifest entries", len(manifest))
