"""Calibrate imported body art in Voyage's stage units, measured at rest."""
from typing import NamedTuple

from PIL import Image

CARD_PIXELS_PER_UNIT = 3.15  # Leaves clearance for Moria's crest at the common optical floor.


class BodyFit(NamedTuple):
    # Head to sole in the first neutral pose, excluding held gear and tall hats.
    source_height: int
    stage_height: int
    sole_offset: int
    half_width: int
    standing_hurt_height: int
    crouching_hurt_height: int
    neck: int
    # Crown and sole landmarks in the 384-square selection illustration.
    card_crown: int | None = None
    card_sole: int | None = None


# Reference cast: Luffy's neutral silhouette is 60 px high, Lucci 71,
# Arlong 81, and Whitebeard's body about 90 without his naginata.
# Bent knees, hairstyles and carried weapons remain part of the authored pose.
FITS = {
    "Kalifa":           BodyFit(61, 65, 2, 11, 61, 39, 52,   3, 381),
    "Arlong":           BodyFit(76, 81, 3, 16, 77, 52, 64,  68, 381),
    "Jozu":             BodyFit(85, 92, 2, 21, 86, 63, 74,   2, 374),
    "Sengoku":          BodyFit(73, 79, 1, 15, 75, 54, 64,  35, 381),
    "Wiper":            BodyFit(69, 69, 2, 12, 64, 38, 53,  38, 378),
    "Tashigi":          BodyFit(56, 57, 2, 11, 54, 37, 45,   6, 381),
    "JesusBurgess":     BodyFit(84, 84, 2, 20, 78, 60, 66,   2, 381),
    "MissDoublefinger": BodyFit(63, 66, 2, 11, 61, 41, 51,   2, 380),
    "Mr1_Daz_Bones":    BodyFit(69, 71, 2, 14, 66, 42, 55,   3, 380),
    "Jabura":           BodyFit(59, 67, 2, 13, 62, 39, 50,   5, 381),
    "Kaku":             BodyFit(54, 66, 2, 12, 62, 41, 51,   7, 377),
}

# Standing crown and sole taken from action 0; the target is the comparable
# posture on Voyage's stage. Width and hurt heights are in target units. The
# axe, drum ring, naginata, afro, parasol and staff do not set body scale.
FITS.update({
    "Luffy_v2":       BodyFit(50, 56, 2, 11, 52, 34, 43),
    "ZoroRoronoa":    BodyFit(55, 60, 2, 12, 56, 36, 48),
    "Sanji":          BodyFit(61, 65, 2, 10, 60, 38, 52),
    "Shirohige":      BodyFit(90, 90, 2, 18, 87, 59, 72),
    "Shanks":         BodyFit(65, 69, 2, 12, 64, 41, 56),
    "Kurohige":       BodyFit(71, 73, 2, 17, 68, 44, 58),
    "Coby":           BodyFit(57, 60, 2, 10, 55, 36, 47),
    "MonkeyDGarp":    BodyFit(70, 77, 2, 15, 72, 47, 61),
    "Usopp":          BodyFit(52, 58, 3, 11, 55, 35, 46),
    "Nami":           BodyFit(53, 58, 4, 10, 53, 34, 45),
    "Chopper":        BodyFit(31, 31, 2, 9, 29, 23, 23),
    "Marco":          BodyFit(63, 67, 2, 12, 62, 39, 52),
    "Ace":            BodyFit(58, 63, 2, 12, 58, 38, 51),
    "Kizaru":         BodyFit(78, 78, 2, 14, 73, 47, 63),
    "Aokiji":         BodyFit(72, 76, 2, 14, 71, 46, 61),
    "Akainu":         BodyFit(74, 77, 2, 15, 72, 47, 62),
    "NicoRobin":      BodyFit(65, 68, 2, 10, 64, 41, 54),
    "Franky":         BodyFit(63, 73, 2, 17, 69, 46, 57),
    "Brook":          BodyFit(73, 81, 3, 11, 76, 47, 65),
    "Crocodile":      BodyFit(69, 72, 2, 14, 67, 42, 57),
    "Mr2_Bon_Kure":   BodyFit(67, 72, 2, 12, 65, 43, 56),
    "Smoker":         BodyFit(60, 70, 3, 14, 66, 48, 55),
    "Magellan":       BodyFit(81, 82, 2, 18, 78, 53, 65),
    "EustassKid":     BodyFit(69, 71, 2, 13, 66, 42, 56),
    "Xdrake":         BodyFit(67, 71, 1, 14, 66, 43, 57),
    "TrafalgarLaw":   BodyFit(57, 65, 2, 11, 61, 40, 52),
    "Mr3_Galdino":    BodyFit(56, 63, 2, 11, 58, 38, 50),
    "Vivi":           BodyFit(62, 63, 2, 10, 59, 38, 51),
    "RobLucci":       BodyFit(60, 68, 2, 12, 64, 40, 54),
    "Buggy":          BodyFit(57, 60, 2, 12, 56, 37, 47),
    "Kuro":           BodyFit(66, 72, 4, 12, 66, 43, 59),
    "DonKrieg":       BodyFit(77, 81, 2, 17, 76, 52, 63),
    "Wapol":          BodyFit(57, 60, 2, 17, 56, 41, 45),
    "Shiki":          BodyFit(79, 81, 2, 15, 74, 48, 63),
    "BartholomewKuma":BodyFit(88, 90, 2, 18, 84, 57, 71),
    "Mihawk":         BodyFit(62, 65, 2, 12, 61, 40, 52),
    "Enel":           BodyFit(66, 72, 2, 13, 67, 42, 57),
    "Jinbei":         BodyFit(69, 76, 3, 19, 71, 55, 60),
    "Ivankov":        BodyFit(83, 85, 2, 15, 79, 51, 65),
    "Perona":         BodyFit(61, 65, 2, 10, 60, 38, 52),
    "GeckoMoria":     BodyFit(99, 99, 3, 22, 94, 62, 78),
    "BoaHancock":     BodyFit(69, 71, 2, 10, 67, 43, 57),
    "Doflamingo":     BodyFit(74, 74, 2, 14, 68, 44, 57),
    "Enel_Amaru":     BodyFit(96, 103, 2, 23, 96, 63, 81),
})

# Different CMD/state sets, but the following editions share the same
# anatomical landmarks and idle posture. This aliases only the immutable fit.
for edition, posture in {
    "Luffy_EastBlue":"Luffy_v2", "Zoro_EastBlue":"ZoroRoronoa",
    "Sanji_EastBlue":"Sanji", "Nami_EastBlue":"Nami",
    "Usopp_EastBlue":"Usopp",
}.items():
    FITS[edition] = FITS[posture]
FITS["Sogeking"] = BodyFit(53, 58, 2, 11, 55, 35, 46)


def units(value, fit):
    return round(value * fit.stage_height / fit.source_height)


def fit_sprite(image, fit):
    size = tuple(max(1, units(length, fit)) for length in image.size)
    return image.resize(size, Image.Resampling.NEAREST)


def fit_box(box, fit):
    x, y, width, height = box
    left = units(x, fit)
    bottom = units(y + fit.sole_offset, fit)
    return [left, bottom, max(1, units(x + width, fit) - left),
            max(1, units(y + height + fit.sole_offset, fit) - bottom)]


def fit_move_geometry(moves, fit):
    for move in moves.values():
        for hit in move["hits"]:
            if isinstance(hit.get("box"), list):
                hit["box"] = fit_box(hit["box"], fit)
            if "frameBoxes" in hit:
                hit["frameBoxes"] = [fit_box(box, fit) for box in hit["frameBoxes"]]
        # Spawn points follow the body. A free projectile retains its own
        # dimensions, damage, speed and collision box after it leaves the hand.
        if "projectile" in move:
            x, y = move["projectile"]["offset"]
            move["projectile"]["offset"] = [units(x, fit), units(y + fit.sole_offset, fit)]
        for effect in move.get("fx", []):
            effect[2] = units(effect[2], fit)
            effect[3] = units(effect[3] + fit.sole_offset, fit)


def fit_card(picture, fit):
    # Keep a shared optical floor. Use the actor's head and foot landmarks,
    # so a sword, cannon or hat cannot set the character's perceived stature.
    side, floor = 384, 369
    if picture.size != (side, side):
        raise ValueError("Expected 384px selection reference for body landmarks")
    factor = CARD_PIXELS_PER_UNIT * fit.stage_height / (fit.card_sole - fit.card_crown)
    length = round(side * factor)
    left = (side - length) // 2
    top = floor - round(fit.card_sole * factor)
    picture = picture.resize((length, length), Image.Resampling.LANCZOS)
    # Ignore sub-visible resampling fringes when checking the authored props.
    bounds = picture.getchannel("A").point(lambda a: 255 if a >= 24 else 0).getbbox()
    if not bounds or min(left + bounds[0], top + bounds[1]) < 0 or max(left + bounds[2], top + bounds[3]) > side:
        raise ValueError("Illustration exceeds the stage; check its landmarks")
    canvas = Image.new("RGBA", (side, side))
    canvas.alpha_composite(picture, (left, top))
    return canvas
