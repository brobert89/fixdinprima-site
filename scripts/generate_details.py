import os
import sys

from generate_before_after import OUTPUT_DIRECTORY, request_image

STYLE = (
    "Realistic documentary photo taken on a renovation site inside an empty apartment in a Romanian concrete block, "
    "natural daylight, shallow depth of field, clean and tidy, neutral white and light oak tones. "
    "No faces, no people in frame except gloved hands where stated, no text, no logos, no watermark. "
)

DETAILS = [
    {"name": "detaliu-laser", "aspect": "4:3", "prompt": "A red cross-line laser level on a tripod projecting a thin sharp red horizontal line across a freshly plastered white wall."},
    {"name": "detaliu-tablou", "aspect": "4:3", "prompt": "Close-up of a new white residential electrical panel mounted in a white wall, door open, a neat row of circuit breakers, tidy wiring."},
    {"name": "detaliu-faianta", "aspect": "4:3", "prompt": "Close-up of gloved hands setting a large light grey wall tile in a shower corner, tile spacers visible, a spirit level resting on the tile."},
    {"name": "detaliu-vopsea", "aspect": "4:3", "prompt": "Close-up of a paint roller on an extension pole applying white paint to a smooth wall, masking tape along the ceiling edge."},
    {"name": "detaliu-pardoseala", "aspect": "4:3", "prompt": "Close-up of gloved hands clicking a light oak SPC vinyl plank into place on the floor, a rubber mallet beside it, white skirting board in the background."},
    {"name": "detaliu-protectii", "aspect": "4:3", "prompt": "An empty room at the start of a renovation: the floor fully covered with protective cardboard sheets taped at the seams, an old brown interior door taken off its hinges leaning against the wall, tidy rubble bags by the doorway."},
    {"name": "detaliu-sanitare", "aspect": "4:3", "prompt": "Close-up of gloved hands tightening a chrome tap on a new small white washbasin in a freshly tiled light grey bathroom, a new white toilet in the background."},
    {"name": "detaliu-retus", "aspect": "4:3", "prompt": "Close-up of a gloved hand with a small angled brush touching up white paint along the edge of a white door frame, the smooth finished white wall beside it, a paint tray on the protected floor."},
    {"name": "detaliu-usa", "aspect": "4:3", "prompt": "A brand new plain white interior door with a brushed steel handle, just installed in a clean empty renovated room with light oak floor, a gloved hand holding a set of keys in the foreground."},
]


def main():
    if not os.environ.get("GEMINI_API_KEY"):
        raise SystemExit("Lipsește variabila de mediu GEMINI_API_KEY.")
    selected = sys.argv[1:] or [detail["name"] for detail in DETAILS]
    OUTPUT_DIRECTORY.mkdir(exist_ok=True)
    for detail in DETAILS:
        if detail["name"] not in selected:
            continue
        path = OUTPUT_DIRECTORY / f"{detail['name']}.png"
        if path.exists() and not os.environ.get("REGENERATE"):
            continue
        image_bytes, _ = request_image([{"text": STYLE + detail["prompt"]}], detail["aspect"])
        path.write_bytes(image_bytes)
        print(f"scris {path}")


if __name__ == "__main__":
    main()
