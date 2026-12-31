#!/usr/bin/env python3
"""Генерация PNG-иконок КБЖУ без внешних зависимостей (только stdlib).

Рисует белую надпись «КБЖУ» bitmap-шрифтом 5x7 на зелёном фоне.
Запуск: python3 generate_icons.py  (кладёт PNG рядом со скриптом).
"""
import struct
import zlib
import os

# ---------- минимальный PNG-энкодер (RGBA, filter 0) ----------

def png_chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: str, width: int, height: int, pixels: bytearray):
    """pixels: RGB-байты (ширина*высота*3)."""
    raw = bytearray()
    stride = width * 3
    for y in range(height):
        raw.append(0)  # filter type 0 (None)
        raw.extend(pixels[y * stride:(y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)  # 8-bit RGB
    png = (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + png_chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


# ---------- bitmap-шрифт 5x7 для К, Б, Ж, У ----------

GLYPHS = {
    "К": [
        "10001",
        "10010",
        "10100",
        "11000",
        "10100",
        "10010",
        "10001",
    ],
    "Б": [
        "11111",
        "10000",
        "10000",
        "11110",
        "10001",
        "10001",
        "01110",
    ],
    "Ж": [
        "10101",
        "10101",
        "11111",
        "10101",
        "11111",
        "10101",
        "10101",
    ],
    "У": [
        "10001",
        "10001",
        "01010",
        "00100",
        "00100",
        "01000",
        "10000",
    ],
}
TEXT = "КБЖУ"
GLYPH_W, GLYPH_H, GAP = 5, 7, 1


def draw_icon(size: int, safe_zone: float = 1.0) -> bytearray:
    """Возвращает RGB-буфер size*size. safe_zone<1 — уменьшает текст (maskable)."""
    bg = (0x2E, 0x7D, 0x32)   # зелёный Material
    fg = (255, 255, 255)

    px = bytearray(bg * (size * size))

    # ширина текста в «пикселях» сетки
    text_w_units = len(TEXT) * GLYPH_W + (len(TEXT) - 1) * GAP
    text_h_units = GLYPH_H
    # целевая ширина текста — доля от размера с учётом safe zone
    target_w = size * 0.78 * safe_zone
    scale = target_w / text_w_units
    # округляем до целого, чтобы линии были чёткими
    cell = max(1, round(scale))
    draw_w = text_w_units * cell
    draw_h = text_h_units * cell
    x0 = (size - draw_w) // 2
    y0 = (size - draw_h) // 2

    def set_px(x, y, color):
        if 0 <= x < size and 0 <= y < size:
            i = (y * size + x) * 3
            px[i:i + 3] = bytes(color)

    gx = x0
    for ch in TEXT:
        glyph = GLYPHS[ch]
        for row, line in enumerate(glyph):
            for col, bit in enumerate(line):
                if bit == "1":
                    # заполняем квадрат cell x cell
                    for dy in range(cell):
                        for dx in range(cell):
                            set_px(gx + col * cell + dx, y0 + row * cell + dy, fg)
        gx += (GLYPH_W + GAP) * cell

    # тонкая белая рамка-кольцо для небезопасной зоны (не для maskable)
    if safe_zone >= 1.0:
        t = max(2, size // 64)
        inset = size // 16
        for i in range(inset, size - inset):
            for d in range(t):
                set_px(i, inset + d, fg)
                set_px(i, size - inset - 1 - d, fg)
                set_px(inset + d, i, fg)
                set_px(size - inset - 1 - d, i, fg)

    return px


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    targets = [
        ("icon-192.png", 192, 1.0),
        ("icon-512.png", 512, 1.0),
        ("icon-maskable-512.png", 512, 0.8),
        ("apple-touch-icon.png", 180, 1.0),
    ]
    for name, size, safe in targets:
        write_png(os.path.join(here, name), size, size, draw_icon(size, safe))
        print(f"написан {name} ({size}x{size})")


if __name__ == "__main__":
    main()
