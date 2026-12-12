import base64
import json
import os
import pathlib
import sys
import urllib.error
import urllib.request

MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image")
ENDPOINT = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
OUTPUT_DIRECTORY = pathlib.Path(__file__).resolve().parent.parent / "images"

BEFORE_STYLE = (
    "Realistic amateur real-estate photo, wide angle, eye level, natural daylight, no people, no text, no watermark. "
    "Interior of an old, unrenovated apartment in a Romanian communist-era concrete block from the 1970s, empty of furniture. "
)
AFTER_INSTRUCTION = (
    "Show exactly the same room from exactly the same camera position and angle, with the same walls and the window and door openings in the same places, "
    "after a simple, clean, affordable renovation. The room is completely empty and clean: no furniture, no decorations, no people, no text. "
    "Smooth white painted walls and ceiling, new white interior doors, new white sockets and switches, simple modern ceiling light. "
    "The old window is replaced with a brand new modern white PVC double-glazed window with clean glass and a new white sill. "
)

ROOMS = [
    {
        "name": "hero",
        "aspect": "16:9",
        "before": "Large living room seen from the doorway: yellowed walls with stains and long cracks, worn dark herringbone parquet with gaps, old cast-iron radiator under a wide old wooden window, bare bulb hanging from the ceiling, old brown door on the right wall.",
        "after": "New light oak flooring with white skirting boards, clean white panel radiator under the window.",
    },
    {
        "name": "living",
        "before": "Living room: yellowed walls with stains and cracks, worn herringbone parquet with gaps, old cast-iron radiator under the window, old wooden double window, bare bulb hanging from the ceiling, old brown door.",
        "after": "New light oak SPC click flooring with white skirting boards, clean white panel radiator.",
    },
    {
        "name": "baie",
        "before": "Small narrow bathroom: old pale blue and white square tiles with missing and cracked pieces, rusty exposed pipes, stained old bathtub, old toilet with high cistern, peeling paint on the ceiling.",
        "after": "Light grey large-format tiles in the shower area and on the floor, white painted walls elsewhere, new walk-in shower with glass panel, new white toilet and small white washbasin with chrome tap.",
    },
    {
        "name": "bucatarie",
        "before": "Small kitchen: greasy oil-painted walls in two tones, old linoleum floor curling at the edges, old enamel sink on a metal stand, exposed gas and water pipes, old wooden window.",
        "after": "The old patterned linoleum is completely removed and replaced with new light oak wood-look plank flooring with white skirting boards. The window is a brand new white PVC window. Water and drain connections neatly capped on the left wall where the old sink was, ready for a kitchen, no kitchen furniture installed. Both side walls stay solid walls: do not add any door, doorway, opening or second window.",
    },
]


def request_image(parts, aspect):
    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect}},
    }
    request = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]},
    )
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            body = json.load(response)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"Gemini a răspuns cu {error.code}: {error.read().decode('utf-8')[:500]}")
    for part in body["candidates"][0]["content"]["parts"]:
        inline = part.get("inlineData")
        if inline:
            return base64.b64decode(inline["data"]), inline.get("mimeType", "image/png")
    raise SystemExit(f"Gemini nu a întors nicio imagine: {json.dumps(body)[:500]}")


def main():
    if not os.environ.get("GEMINI_API_KEY"):
        raise SystemExit("Lipsește variabila de mediu GEMINI_API_KEY.")
    selected = sys.argv[1:] or [room["name"] for room in ROOMS]
    OUTPUT_DIRECTORY.mkdir(exist_ok=True)
    for room in ROOMS:
        if room["name"] not in selected:
            continue
        before_path = OUTPUT_DIRECTORY / f"{room['name']}-inainte.png"
        after_path = OUTPUT_DIRECTORY / f"{room['name']}-dupa.png"
        aspect = room.get("aspect", "4:3")
        if after_path.exists() and not os.environ.get("REGENERATE_AFTER"):
            continue
        if before_path.exists():
            before_bytes, before_type = before_path.read_bytes(), "image/png"
        else:
            before_bytes, before_type = request_image([{"text": BEFORE_STYLE + room["before"]}], aspect)
            before_path.write_bytes(before_bytes)
            print(f"scris {before_path}")
        after_bytes, _ = request_image([
            {"inlineData": {"mimeType": before_type, "data": base64.b64encode(before_bytes).decode("ascii")}},
            {"text": AFTER_INSTRUCTION + room["after"]},
        ], aspect)
        after_path.write_bytes(after_bytes)
        print(f"scris {after_path}")


if __name__ == "__main__":
    main()
