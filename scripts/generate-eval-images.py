#!/usr/bin/env python3
"""Generate the three representative AURA evaluation images.

All images are original synthetic illustrations created for this repository
(no personal data, no third-party copyrighted assets). Re-run with:
    python3 scripts/generate-eval-images.py
"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CASES = ROOT / "evaluation" / "cases"
CASES.mkdir(parents=True, exist_ok=True)

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def desk_background(w: int, h: int) -> Image.Image:
    img = Image.new("RGB", (w, h), "#cfc3b2")
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / h
        c = (int(207 - 22 * t), int(195 - 24 * t), int(178 - 26 * t))
        d.line([(0, y), (w, y)], fill=c)
    # soft wood grain
    random.seed(7)
    for _ in range(140):
        y = random.randrange(h)
        x0 = random.randrange(-100, w)
        length = random.randrange(120, 620)
        shade = random.randrange(-10, 11)
        col = (clamp(188 + shade), clamp(176 + shade), clamp(158 + shade))
        d.line([(x0, y), (x0 + length, y + random.randrange(-2, 3))], fill=col, width=1)
    return img.filter(ImageFilter.GaussianBlur(0.4))


def clamp(v: int) -> int:
    return max(0, min(255, v))


def draw_case_a() -> None:
    """Clear product-style photograph of a labelled electronics development board."""
    W, H = 1280, 960
    img = desk_background(W, H).convert("RGBA")

    # soft shadow under the board
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((250, 215, 1070, 815), radius=28, fill=(0, 0, 0, 105))
    shadow = shadow.filter(ImageFilter.GaussianBlur(26))
    img.alpha_composite(shadow, (16, 26))

    d = ImageDraw.Draw(img)
    # blue PCB
    d.rounded_rectangle((240, 190, 1060, 790), radius=24, fill="#0c4f9c", outline="#083a75", width=5)
    # PCB edge highlight
    d.rounded_rectangle((252, 202, 1048, 778), radius=18, outline="#2f78c8", width=3)
    # copper traces
    for offset in range(0, 9):
        y = 585 + offset * 14
        d.line([(320, y), (560, y)], fill="#187a3f", width=4)
        d.line([(560, y), (600, y - 80)], fill="#187a3f", width=4)
    for x in [330, 430, 530, 730, 830, 930]:
        d.ellipse((x - 12, 235, x + 12, 259), fill="#d9b64a", outline="#9c7d20", width=2)
        d.ellipse((x - 5, 242, x + 5, 252), fill="#6d5714")

    # mounting holes
    for cx, cy in [(286, 236), (1014, 236), (286, 744), (1014, 744)]:
        d.ellipse((cx - 24, cy - 24, cx + 24, cy + 24), fill="#d7d9dc", outline="#8c929b", width=3)
        d.ellipse((cx - 14, cy - 14, cx + 14, cy + 14), fill="#4c4f54")

    # top label strip
    d.rounded_rectangle((320, 280, 980, 372), radius=10, fill="#f2f4f0", outline="#0a2f5a", width=3)
    d.text((346, 292), "AURA DEV BOARD", font=font(FONT_BOLD, 44), fill="#102033")
    d.text((348, 342), "MODEL A-850  •  5V DC  •  REV C", font=font(FONT_REG, 22), fill="#24364a")

    # central MCU chip
    d.rounded_rectangle((500, 430, 760, 650), radius=10, fill="#202327", outline="#050607", width=4)
    d.rounded_rectangle((516, 446, 744, 634), radius=6, outline="#3a3f45", width=2)
    d.text((538, 470), "MCU", font=font(FONT_BOLD, 36), fill="#d8dadc")
    d.text((538, 518), "32-BIT", font=font(FONT_REG, 24), fill="#aeb4ba")
    d.text((538, 556), "A850-24", font=font(FONT_MONO, 22), fill="#c9ced3")
    # chip pins
    for i in range(11):
        x = 522 + i * 20
        d.rectangle((x, 412, x + 9, 430), fill="#b9bec4")
        d.rectangle((x, 650, x + 9, 668), fill="#b9bec4")
    for i in range(9):
        y = 444 + i * 20
        d.rectangle((480, y, 500, y + 9), fill="#b9bec4")
        d.rectangle((760, y, 780, y + 9), fill="#b9bec4")

    # USB-C connector
    d.rounded_rectangle((820, 420, 1010, 530), radius=18, fill="#c5c9ce", outline="#7d838b", width=4)
    d.rounded_rectangle((850, 448, 1000, 502), radius=22, fill="#2c3036", outline="#101214", width=3)
    d.rounded_rectangle((865, 464, 985, 486), radius=10, fill="#555c64")
    d.text((842, 545), "USB-C", font=font(FONT_BOLD, 22), fill="#e9eef5")

    # status LEDs
    for i, (color, label) in enumerate([("#35d05a", "PWR"), ("#f5a623", "STAT"), ("#4aa8ff", "LINK")]):
        cx = 340 + i * 78
        cy = 478
        d.ellipse((cx - 16, cy - 16, cx + 16, cy + 16), fill=color, outline="#0a2f5a", width=3)
        d.ellipse((cx - 6, cy - 8, cx + 2, cy), fill="#ffffff")
        d.text((cx - 20, cy + 24), label, font=font(FONT_REG, 16), fill="#e7eef7")

    # pin header rows
    for row_y in (660, 704):
        for i in range(18):
            x = 330 + i * 34
            d.rectangle((x, row_y, x + 20, row_y + 22), fill="#d7b64b", outline="#8f7422", width=2)
            d.rectangle((x + 6, row_y + 6, x + 14, row_y + 16), fill="#5f4b10")

    # push button
    d.ellipse((842, 620, 924, 702), fill="#2a2d31", outline="#111", width=3)
    d.ellipse((858, 636, 908, 686), fill="#d23c3c", outline="#7e1d1d", width=3)
    d.text((820, 712), "RESET", font=font(FONT_BOLD, 18), fill="#e9eef5")

    # certification mark
    d.text((930, 718), "CE", font=font(FONT_BOLD, 30), fill="#e9eef5")

    # subtle photographic vignette + highlight
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.ellipse((-300, -380, 900, 500), fill=(255, 244, 220, 28))
    img = Image.alpha_composite(img, overlay).convert("RGB")
    img.save(CASES / "case-a-clear-component.png", optimize=True)


def draw_case_b() -> None:
    """Blurry, partly cropped product label with only some text readable."""
    W, H = 1200, 900
    base = Image.new("RGB", (W, H), "#e9e4da")
    bd = ImageDraw.Draw(base)
    # curved bottle / jar surface
    bd.rectangle((0, 0, 260, H), fill="#d6d0c4")
    bd.rectangle((930, 0, W, H), fill="#c7c0b2")
    bd.rounded_rectangle((190, -120, 1020, 1040), radius=260, fill="#f4f1ea", outline="#d3ccc0", width=8)

    label = Image.new("RGB", (760, 560), "#fbfaf4")
    ld = ImageDraw.Draw(label)
    ld.rectangle((0, 0, 760, 560), outline="#23324b", width=10)
    ld.rectangle((26, 26, 734, 120), fill="#1f5fa8")
    ld.text((52, 42), "NOVA ELECTROLYTICS", font=font(FONT_BOLD, 52), fill="#ffffff")
    ld.text((58, 156), "ALUMINIUM ELECTROLYTIC CAPACITOR", font=font(FONT_BOLD, 30), fill="#1b2a3f")
    ld.text((58, 228), "220 µF   25 V", font=font(FONT_BOLD, 58), fill="#111827")
    ld.text((58, 320), "LOT 4471-B", font=font(FONT_MONO, 38), fill="#273449")
    ld.text((58, 380), "EXP 09/2027", font=font(FONT_MONO, 38), fill="#273449")
    ld.text((58, 462), "Temperature range: -40 to +105 °C", font=font(FONT_REG, 28), fill="#273449")
    ld.text((58, 504), "www.nova-example.invalid", font=font(FONT_REG, 24), fill="#4b5563")

    # place label, slightly rotated on the curved surface
    rotated = label.rotate(-3.5, expand=True, resample=Image.BICUBIC, fillcolor="#f4f1ea")
    base.paste(rotated, (235, 170))

    # Crop off part of the label on the right, then apply realistic band-specific blur:
    # upper-left stays readable, lower-right is heavily out of focus.
    base = base.crop((0, 40, 980, 870))
    sharp = base.filter(ImageFilter.GaussianBlur(0.6))
    blurry = base.filter(ImageFilter.GaussianBlur(5.5))
    mask = Image.new("L", base.size, 0)
    md = ImageDraw.Draw(mask)
    md.ellipse((40, 40, 760, 620), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(120))
    result = Image.composite(sharp, blurry, mask)
    # lower contrast and add slight sensor noise
    result = Image.blend(result, Image.new("RGB", result.size, "#bdb7ab"), 0.10)
    random.seed(11)
    px = result.load()
    for _ in range(12000):
        x = random.randrange(result.width)
        y = random.randrange(result.height)
        r, g, b = px[x, y]
        n = random.randrange(-16, 17)
        px[x, y] = (clamp(r + n), clamp(g + n), clamp(b + n))
    blur_tail = Image.new("L", result.size, 0)
    bd2 = ImageDraw.Draw(blur_tail)
    bd2.polygon([(0, result.height - 190), (result.width, result.height - 260), (result.width, result.height), (0, result.height)], fill=255)
    blur_tail = blur_tail.filter(ImageFilter.GaussianBlur(40))
    result = Image.composite(blurry, result, blur_tail)
    result.save(CASES / "case-b-blurry-label.png", optimize=True)


def draw_case_c() -> None:
    """Cropped, partially obscured desktop error screenshot."""
    W, H = 1280, 800
    img = Image.new("RGB", (W, H), "#1c2430")
    d = ImageDraw.Draw(img)

    # app window chrome
    d.rectangle((0, 0, W, 46), fill="#111821")
    for i, c in enumerate(["#ff5f57", "#febc2e", "#28c840"]):
        d.ellipse((22 + i * 30, 16, 38 + i * 30, 32), fill=c)
    d.text((140, 13), "Atlas Sync — Workspace", font=font(FONT_REG, 20), fill="#aab6c6")

    # sidebar
    d.rectangle((0, 46, 300, H), fill="#151d28")
    for i, label in enumerate(["Overview", "Files", "Devices", "Activity", "Settings"]):
        y = 100 + i * 58
        d.rounded_rectangle((20, y, 280, y + 42), radius=8, fill="#1f2b3a" if i == 1 else "#151d28")
        d.ellipse((40, y + 13, 56, y + 29), fill="#4f7fb5")
        d.text((72, y + 10), label, font=font(FONT_REG, 20), fill="#d3dbe6")

    # background file list, deliberately partly hidden
    d.text((350, 92), "Project Files", font=font(FONT_BOLD, 34), fill="#eef3f9")
    d.text((350, 140), "Q4 Planning", font=font(FONT_REG, 20), fill="#8fa0b4")
    for i in range(6):
        y = 200 + i * 68
        d.rounded_rectangle((350, y, 1210, y + 52), radius=8, fill="#222e3e")
        d.rounded_rectangle((374, y + 14, 408, y + 38), radius=4, fill="#4b7fb8")
        d.text((430, y + 14), ["notes.txt", "budget-q4.csv", "design.pdf", "roadmap.md", "upload-queue.json", "summary.docx"][i], font=font(FONT_REG, 20), fill="#cbd5e1")
        d.text((1040, y + 14), ["12 KB", "4 KB", "2.1 MB", "8 KB", "3 KB", "44 KB"][i], font=font(FONT_REG, 18), fill="#7f90a5")

    # error dialog, positioned so its right side is cut off by the image edge and
    # its bottom is partly covered by a toast/overlay.
    d.rounded_rectangle((500, 250, 1420, 650), radius=18, fill="#f7f8fa", outline="#c7ced8", width=3)
    d.ellipse((540, 292, 604, 356), fill="#fde2e1", outline="#d64545", width=4)
    d.text((562, 300), "!", font=font(FONT_BOLD, 40), fill="#c53030")
    d.text((630, 296), "Upload failed", font=font(FONT_BOLD, 38), fill="#17212e")
    d.text((630, 360), "Error code: E_NETWORK_TIMEOUT", font=font(FONT_MONO, 26), fill="#b42318")
    d.text((630, 410), "The connection to the sync service timed out", font=font(FONT_REG, 23), fill="#2f3b4c")
    d.text((630, 444), "while sending upload-queue.json.", font=font(FONT_REG, 23), fill="#2f3b4c")
    d.rounded_rectangle((630, 512, 770, 566), radius=10, fill="#1f5fa8")
    d.text((666, 525), "Retry", font=font(FONT_BOLD, 22), fill="#ffffff")
    d.rounded_rectangle((790, 512, 940, 566), radius=10, fill="#eef1f5", outline="#b8c1cd", width=2)
    d.text((824, 525), "Cancel", font=font(FONT_BOLD, 22), fill="#2b3645")
    d.text((630, 592), "Details ▸  (cut off — check network diagnostics)", font=font(FONT_REG, 18), fill="#6b7789")

    # bottom-right overlay covers part of dialog
    d.rounded_rectangle((820, 650, 1280, 800), radius=0, fill="#0f1722")
    d.rounded_rectangle((860, 686, 1230, 758), radius=12, fill="#1d2a3a", outline="#30455f", width=2)
    d.text((884, 704), "3 files waiting to upload", font=font(FONT_REG, 22), fill="#c8d5e5")

    # crop the right/bottom edge: the dialog clearly extends beyond the screenshot
    img = img.crop((0, 0, 1180, 760))
    # slight screen-photo softening
    img = img.filter(ImageFilter.GaussianBlur(0.5))
    img.save(CASES / "case-c-cropped-error.png", optimize=True)


if __name__ == "__main__":
    draw_case_a()
    draw_case_b()
    draw_case_c()
    for path in sorted(CASES.glob("*.png")):
        print(path.relative_to(ROOT), path.stat().st_size)
