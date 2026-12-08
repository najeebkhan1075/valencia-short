# SS Valencia picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 65.735 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 3.832, 2: 8.201, 3: 12.089, 4: 15.978, 5: 20.177, 6: 23.217, 7: 27.558, 8: 30.373, 9: 32.819, 10: 36.538, 11: 40.653, 12: 44.626, 13: 49.08, 14: 51.159, 15: 53.21, 16: 56.562, 17: 60.563, 18: 64.819}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]  # setting
SETTING_END = SENT[3]  # storm
HOOP = SENT[2]
SLIP = SENT[2]  # routine
BURST = SENT[10]                         # Luckily, men reached land
BURST_SENT = SENT[11]                    # Unluckily
BLAST = SENT[11]  # rescue ships
WALL = 44.626                            # forty hours, ship breaking (gentle)
GALLONS = SENT[3]  # storm surf
WAVE = SENT[8]  # empty lifeboats surf
TEA = 39.588                             # telegraph line
WAKE = SENT[13]  # lost plainly
SNAP = 49.08                             # loss moment, soft then quiet
DIED2 = SENT[14]
LUCKILY = SENT[10]
UNLUCKY = SENT[11]
VAT = SENT[15]  # analogy
HOOPS = SENT[15]
STRAIN = 54.005                          # surf wider than ocean
BALLOON = SENT[14]                       # thirty-seven survived (gentle swell)
POP = 58.178                             # lighthouse lit (soft chime-pop)
AFTER = SENT[16]  # lighthouse+trail
CENTURY = SENT[18]
THEATRE = SENT[18]  # today hikers
STILL = SENT[18]
END = DUR

# music dropout: silent through reef strike; second dead stop at the
# plainly stated loss in music.py. Respectful.
QUAKE = 17.407                           # struck the reef
DROPOUT_START = QUAKE
RETURN = SENT[6]  # fifty metres
CRASH = SNAP
BOWL_ANALOGY = SENT[15]
LAKE = SENT[18]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
