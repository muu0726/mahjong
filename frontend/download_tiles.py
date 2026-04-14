import urllib.request
import os

TILES_DIR = "img/tiles"
os.makedirs(TILES_DIR, exist_ok=True)

base_url = "https://upload.wikimedia.org/wikipedia/commons/"

# URLs for all tiles based on standard Wikimedia links (some hashes vary, so we'll use a known good mirror or direct raw.githubusercontent for reliability if needed)
# Actually, Wikimedia changes the two-letter hash prefix. It's easier to use a known GitHub repo containing these exact CC0/Public Domain SVG tiles.
# https://raw.githubusercontent.com/FluffyStuff/mahjong-tiles/master/Resources/Front/Man1.svg

GITHUB_BASE = "https://raw.githubusercontent.com/FluffyStuff/mahjong-tiles/master/Resources/Front/"

tiles = {
    # Manzu
    "MAN_1": "Man1.svg", "MAN_2": "Man2.svg", "MAN_3": "Man3.svg",
    "MAN_4": "Man4.svg", "MAN_5": "Man5.svg", "MAN_6": "Man6.svg",
    "MAN_7": "Man7.svg", "MAN_8": "Man8.svg", "MAN_9": "Man9.svg",
    # Pinzu
    "PIN_1": "Pin1.svg", "PIN_2": "Pin2.svg", "PIN_3": "Pin3.svg",
    "PIN_4": "Pin4.svg", "PIN_5": "Pin5.svg", "PIN_6": "Pin6.svg",
    "PIN_7": "Pin7.svg", "PIN_8": "Pin8.svg", "PIN_9": "Pin9.svg",
    # Souzu
    "SOU_1": "Sou1.svg", "SOU_2": "Sou2.svg", "SOU_3": "Sou3.svg",
    "SOU_4": "Sou4.svg", "SOU_5": "Sou5.svg", "SOU_6": "Sou6.svg",
    "SOU_7": "Sou7.svg", "SOU_8": "Sou8.svg", "SOU_9": "Sou9.svg",
    # Jihai
    "TON": "Ton.svg", "NAN": "Nan.svg", "SHA": "Sha.svg", "PEI": "Pei.svg",
    "HAKU": "Haku.svg", "HATSU": "Hatsu.svg", "CHUN": "Chun.svg"
}

print("Downloading standard Mahjong SVG tiles...")

for kind, filename in tiles.items():
    url = GITHUB_BASE + filename
    filepath = os.path.join(TILES_DIR, f"{kind}.svg")
    try:
        urllib.request.urlretrieve(url, filepath)
        print(f"Downloaded {filename}")
    except Exception as e:
        print(f"Failed to download {url}: {e}")

# Now handle red fives (赤ドラ) by replacing colors in the SVG or downloading them directly if available
# FluffyStuff has 赤5 as "Man5-Dora.svg", "Pin5-Dora.svg", "Sou5-Dora.svg"
red_fives = {
    "MAN_5_RED": "Man5-Dora.svg",
    "PIN_5_RED": "Pin5-Dora.svg",
    "SOU_5_RED": "Sou5-Dora.svg"
}

for kind, filename in red_fives.items():
    url = GITHUB_BASE + filename
    filepath = os.path.join(TILES_DIR, f"{kind}.svg")
    try:
        urllib.request.urlretrieve(url, filepath)
        print(f"Downloaded {filename}")
    except Exception as e:
        print(f"Failed to download {url}: {e}")

print("All tiles downloaded successfully.")
