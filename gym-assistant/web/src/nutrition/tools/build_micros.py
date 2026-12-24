"""Builds src/data/micros.json: vitamins, minerals and special fats per 100 g of every food in foods.json
that has a sensible record in the ANSES-Ciqual 2020 table (Etalab Open Licence). No other table is used.

A value the table does not know is left out, never written as 0. The exceptions: B12, retinol, vitamin D,
EPA and DHA of a plant food are 0 (D not for mushrooms), and so are traces of B12, EPA and DHA that the
table reports for an unfortified one. '<x' counts as x/2 only when x is small against
a day's need, otherwise it is unknown. Recipe dishes are summed from raw or cooked ingredient records and
divided by the finished weight; cooking losses of vitamins are NOT taken off.

usage: python3 -I build_micros.py ciqual_eng.xls [directory holding the xlrd module]
Prints the records whose kcal, protein or fat differ from foods.json.
"""
import json
import re
import sys
from pathlib import Path

if len(sys.argv) > 2:
    sys.path.insert(0, sys.argv[2])
import xlrd

DATA = Path(__file__).resolve().parents[2] / 'data'

# food id -> Ciqual code. A trailing '~' marks a near relative. Foods whose `source` in foods.json
# already names a Ciqual code are not listed here: that code is used.
MAP = '''
chicken_breast 36018
chicken_thigh 36006~
turkey_breast 36308
turkey_mince 36302~
turkey_breast_slices 28964
beef_mince_lean 6253
beef_steak_sirloin 6110
beef_braised 6271
pork_tenderloin 28202
bratwurst 30011~
frankfurter 30134
ham_cooked 28900
salami 30352
salmon 26038
tuna_canned_water 26039~
tuna_canned_oil 26180~
cod 26023
sea_bass 27030
sardines_canned 26034
mackerel 26019
trout 27014
herring_pickled 26010
shrimp 10007
octopus 10079
fish_sticks 26030~
egg_boiled 22010
egg_fried 22501
egg_scrambled 22502
omelette 22509~
egg_white 22001
tofu_firm 20904~
tempeh 20917
lentils 20505
chickpeas 20507
kidney_beans 20503
white_beans 20502
fava_beans 20500
split_peas 20506
hummus 25621
milk_whole 19024
yogurt_plain_whole 19593~
yogurt_plain_lowfat 19593
greek_yogurt_nonfat 19644~
quark_lowfat 19644~
skyr 19644~
cottage_cheese 19646~
ricotta 19585
mozzarella 19590
feta 12066
gouda 12736
emmental 12115
camembert 12001
cream_cheese 19530~
buttermilk 19801~
kefir 19865~
rice_white 9104
rice_brown 9103
pasta 9811
pasta_wholewheat 9871
couscous_grain 9683
bulgur 9691
quinoa 9341
spaetzle 9816~
potatoes_boiled 4003
potatoes_mashed 4018
french_fries 4030
potato_salad 25609~
sweet_potato 4102~
bread_white 7200
baguette 7001
bread_wholewheat 7110
vollkornbrot 7125~
bread_rye 7125
multigrain_bread 7255
broetchen 7001~
pita 7180
crispbread 7410~
croissant 7620
oats 9311
porridge 9313
granola 32113~
cornflakes 32014
rice_cakes 7352~
tomato 20047
cucumber 20019
carrots_raw 20009
carrots_cooked 20008
broccoli 20006
spinach 20027
lettuce 20031~
pepper_red 20087
pepper_green 20085
onion 20034
zucchini 20021
aubergine 20002
cauliflower 20017
green_beans 20030
green_peas 20326
white_cabbage 20116
sauerkraut 25220~
mushrooms 20102
sweetcorn 20066~
pumpkin 20096
beetroot 20003
asparagus 20001
brussels_sprouts 20013
leek 20040
kohlrabi 20065
radishes 20045
fennel 20028
artichoke 20000
mixed_vegetables 20051~
apple 13039
banana 13005
orange 13034
mandarin 13024
strawberries 13014
blueberries 13028
raspberries 13015
grapes 13112
pear 13037
peach 13043
apricots 13000
plums 13100
watermelon 13036
melon 13026
pineapple 13002
mango 13025
kiwi 13021
pomegranate 13018
figs_fresh 13012
prickly_pear 13063
dates 13011
figs_dried 13013
raisins 13046
applesauce 13151~
olive_oil 17270
sunflower_oil 17440
rapeseed_oil 17130
butter 16403
mayonnaise 11054
cream 19415
avocado 13004
olives_green 13033
olives_black 13032~
almonds 15000
walnuts 15005
hazelnuts 15004
cashews 15055~
pistachios 15044~
peanuts 15053
peanut_butter 15202
tahini 15203
sunflower_seeds 15011
pumpkin_seeds 15028
chia_seeds 15047
flaxseed 15052
harissa 11112
ketchup 11008
mustard 11013~
honey 31008
jam 31006
hazelnut_spread 31032
sugar 31016
tomato_sauce 11107~
erbseneintopf 25965~
gulasch 25033~
apple_strudel 23490~
rice_pudding 39212
pizza_cheese 25404
hamburger 25413
lasagne 25081
minestrone 25916
tomato_soup 25914
dark_chocolate 31074
milk_chocolate 31004
butter_biscuits 24015
granola_bar 31114~
potato_crisps 4004
pretzel_sticks 38107
popcorn 9231
ice_cream 39515~
pound_cake 23081
vanilla_pudding 39214
orange_juice 2070
apple_juice 2074
cola 18018
lemonade 18010
chocolate_milk 18104~
almond_drink 18107
beer 5001
wine_red 5214
'''

# Recipe dishes: (Ciqual code, grams) as in the dish's `source` text, and the finished weight.
RECIPES = {
    'pork_schnitzel': ([(28201, 150), (9436, 10), (22000, 15), (7500, 25), (17440, 15)], 175),
    'tabouna': ([(9610, 300), (9436, 200), (17270, 15)], 690),
    'salade_mechouia': ([(20085, 400), (20047, 300), (20034, 80), (11000, 10), (17270, 30)], 560),
    'slata_tounsia': ([(20047, 250), (20019, 200), (20034, 60), (20085, 60), (17270, 20)], 590),
    'lablabi': ([(20507, 200), (18066, 250), (7001, 60), (17270, 10), (11112, 10)], 530),
    'ojja_merguez': ([(20047, 300), (20085, 100), (30155, 100), (22000, 100), (17270, 15), (11112, 10), (11000, 5)], 520),
    'chakchouka': ([(20047, 300), (20085, 150), (20034, 80), (22000, 100), (17270, 15), (11112, 5)], 540),
    'kafteji': ([(4008, 300), (20085, 150), (20047, 150), (20044, 150), (22000, 100), (17440, 45)], 640),
    'tajine_tunisian': ([(22000, 300), (36018, 200), (4003, 150), (12115, 80), (11014, 20), (17270, 15)], 690),
    'makroudh': ([(9610, 500), (13011, 250), (17440, 160), (31008, 120), (18066, 50)], 1050),
    'mint_tea': ([(18155, 92), (31016, 8)], 100),
    'linseneintopf': ([(20504, 250), (4008, 300), (20009, 150), (20034, 100), (17130, 15), (18066, 1100)], 1700),
    'kaesespaetzle': ([(9816, 400), (12115, 150), (20034, 100), (16400, 20)], 630),
    'apfelschorle': ([(2074, 50), (18066, 50)], 100),
}

# Ciqual column of each nutrient, and roughly a day's need (to judge a '<x').
COLUMNS = {
    'vit_b1': (69, 1.2), 'vit_b2': (70, 1.6), 'vit_b3': (71, 16), 'vit_b5': (72, 5), 'vit_b6': (73, 1.7),
    'vit_b9': (74, 330), 'vit_b12': (75, 4), 'vit_c': (68, 110), 'vit_d': (64, 15), 'vit_e': (65, 12),
    'vit_k': (66, 70), 'calcium': (50, 950), 'copper': (52, 1.5), 'iodine': (54, 150), 'iron': (53, 11),
    'magnesium': (55, 350), 'manganese': (56, 3), 'phosphorus': (57, 550), 'potassium': (58, 3500),
    'selenium': (59, 70), 'sodium': (60, 2000), 'zinc': (61, 10), 'saturated': (31, 20), 'sugars': (18, 90),
    'retinol': (62, 750), 'beta': (63, 4500), 'epa': (46, 0.25), 'dha': (47, 0.25),
}
ORDER = ['vit_a', 'vit_b1', 'vit_b2', 'vit_b3', 'vit_b5', 'vit_b6', 'vit_b9', 'vit_b12', 'vit_c', 'vit_d', 'vit_e',
         'vit_k', 'calcium', 'copper', 'iodine', 'iron', 'magnesium', 'manganese', 'phosphorus', 'potassium',
         'selenium', 'sodium', 'zinc', 'omega3', 'saturated', 'sugars']
ANIMAL_TAGS = {'meat', 'fish', 'shellfish', 'egg', 'dairy'}
# Ingredients that are animal food; all other recipe ingredients are plants (honey and water included).
ANIMAL_CODES = {28201, 22000, 30155, 36018, 12115, 9816, 16400}
MUSHROOMS = {'mushrooms'}


def number(cell, need):
    s = str(cell).strip().replace(',', '.')
    if s in ('', '-'):
        return None
    if s == 'traces':
        return 0.0
    if s.startswith('<'):
        x = float(s[1:])
        return x / 2 if x <= 0.04 * need else None
    return float(s)


def plain(cell):
    """kcal, protein, fat for the check only."""
    s = str(cell).strip().lstrip('<').strip().replace(',', '.')
    try:
        return float(s)
    except ValueError:
        return None


def load(path):
    sheet = xlrd.open_workbook(path).sheet_by_index(0)
    records = {}
    for r in range(1, sheet.nrows):
        row = sheet.row_values(r)
        records[int(float(row[6]))] = row
    return records


def values(row, plant, mushroom=False):
    """The values of one record, still with retinol, beta, epa and dha apart."""
    out = {k: number(row[col], need) for k, (col, need) in COLUMNS.items()}
    if plant:
        for k in ('vit_b12', 'retinol', 'vit_d', 'epa', 'dha'):
            if k == 'vit_d' and mushroom:
                continue
            # A '<x' in a plant is a detection limit, not an amount.
            if out[k] is None or str(row[COLUMNS[k][0]]).strip().startswith('<'):
                out[k] = 0.0
    return out


def finish(v, plant):
    retinol, beta, epa, dha = (v.pop(k) for k in ('retinol', 'beta', 'epa', 'dha'))
    # Beta-carotene hardly counts in animal food; retinol of a plant is already 0.
    if retinol is not None and (beta is not None or not plant):
        v['vit_a'] = retinol + (beta or 0) / 6
    if epa is not None and dha is not None:
        v['omega3'] = (epa + dha) * 1000
    return {k: float(f'{v[k]:.3g}') for k in ORDER if v.get(k) is not None}


def mix(parts, finished, records):
    dry = sum(g for c, g in parts if c != 18066)
    out = {}
    rows = [(values(records[c], c not in ANIMAL_CODES), c, g) for c, g in parts]
    for k in COLUMNS:
        unknown = sum(g for v, c, g in rows if v[k] is None and c != 18066)
        # Seasonings (at most 3 % of the ingredients) may be unknown; anything more leaves the dish unknown.
        out[k] = None if unknown > 0.03 * dry else sum((v[k] or 0) * g for v, c, g in rows) / finished
    return out


WATER = {'couscous_grain', 'bulgur', 'sweet_potato', 'melon'}


def main():
    records = load(sys.argv[1])
    foods = json.loads((DATA / 'foods.json').read_text(encoding='utf-8'))
    chosen = dict(line.split() for line in MAP.split('\n') if line)
    ids = {f['id'] for f in foods}
    assert not (set(chosen) | set(RECIPES)) - ids, (set(chosen) | set(RECIPES)) - ids

    out, odd, left = {}, [], []
    for food in foods:
        i = food['id']
        plant = not ANIMAL_TAGS & set(food['tags'])
        given = re.search(r'Ciqual 2020[^:]*?code (\d+)', food['source'])
        if i in RECIPES:
            parts, finished = RECIPES[i]
            v = mix(parts, finished, records)
            entry = {'from': 'Recipe computed from Ciqual 2020 ingredients, codes ' + ', '.join(str(c) for c, _ in parts)}
            have = []
            for col in (10, 14, 17):
                got = [(plain(records[c][col]), g) for c, g in parts]
                have.append(None if any(x is None for x, _ in got) else sum(x * g for x, g in got) / finished)
        else:
            if given:
                code, near = int(given.group(1)), False
            elif i in chosen:
                code, near = int(chosen[i].rstrip('~')), chosen[i].endswith('~')
            else:
                left.append(i)
                continue
            row = records[code]
            v = values(row, plant, i in MUSHROOMS)
            name = str(row[7]).strip()
            fortified = 'fortified' in name and 'not fortified' not in name
            if plant and not fortified and v['vit_b12']:
                # No unfortified plant makes B12: a trace is noise; more than that hints at milk in the
                # product, so the amount is treated as unknown.
                v['vit_b12'] = 0.0 if v['vit_b12'] < 0.1 else None
            if plant and not fortified:
                # Likewise EPA and DHA: only algae make them.
                for k in ('epa', 'dha'):
                    if v[k]:
                        v[k] = 0.0 if v[k] < 0.1 else None
            entry = {'from': f'{str(row[7]).replace("-> ARCHIVE", "").strip()} (Ciqual 2020, code {code})'}
            if near:
                entry['near'] = True
            have = [plain(row[col]) for col in (10, 14, 17)]
        if i == 'sauerkraut':
            v['saturated'] = None  # the record is cooked with fat, the food is not
        if i in WATER and have[0]:
            # The same food with more or less water: bring the values to the energy the app uses.
            k = food['per100g']['kcal'] / have[0]
            v = {n: (x * k if x is not None else None) for n, x in v.items()}
            entry['near'] = True
        entry['per100g'] = finish(v, plant)
        out[i] = entry

        want = [food['per100g'][k] for k in ('kcal', 'protein', 'fat')]
        for name, a, b, slack in zip(('kcal', 'protein', 'fat'), have, want, (20, 2, 2)):
            if a is not None and abs(a - b) > max(slack, 0.3 * b):
                odd.append(f'{i}: {name} {a:.1f} in Ciqual, {b} in foods.json  <- {entry["from"]}')

    lines = [f'{json.dumps(k)}:{json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in out.items()]
    (DATA / 'micros.json').write_text('{\n' + ',\n'.join(lines) + '\n}\n', encoding='utf-8')

    print(f'{len(out)} of {len(foods)} foods, {sum("near" in e for e in out.values())} near')
    print('left out:', ', '.join(left))
    print('differences:', *odd, sep='\n  ')


if __name__ == '__main__':
    main()
