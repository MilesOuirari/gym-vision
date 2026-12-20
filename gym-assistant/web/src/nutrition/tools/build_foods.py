"""Builds src/data/foods.json from open food-composition tables.

Sources (all consulted as downloaded files, nothing typed in from memory):
  * USDA FoodData Central, SR Legacy release 2018-04 (public domain), CSV download.
  * ANSES-Ciqual 2020 French food composition table (Etalab Open Licence / CC BY 4.0), XLS download.
  * Open Food Facts (ODbL), a handful of products, values copied from the product records.
Mixed dishes with no open entry are computed from a stated recipe of table ingredients
and flagged `estimate: true`.

Carbohydrate convention: `carbs` is AVAILABLE carbohydrate (EU labelling style). USDA
reports carbohydrate "by difference" including fibre, so fibre is subtracted for USDA rows.

usage: python3 -I build_foods.py usda.tsv ciqual.tsv out.json
"""
import json
import sys

usda_path, ciq_path, out_path = sys.argv[1:4]


def fnum(s):
    return float(s) if s not in ('', None) else None


USDA = {}
with open(usda_path, encoding='utf-8') as f:
    for line in f:
        p = line.rstrip('\n').split('\t')
        USDA[p[0]] = dict(desc=p[1], kcal=fnum(p[2]), p=fnum(p[3]), c=fnum(p[4]), f=fnum(p[5]), fib=fnum(p[6]), alc=fnum(p[7]))
CIQ = {}
with open(ciq_path, encoding='utf-8') as f:
    for line in f:
        p = line.rstrip('\n').split('\t')
        CIQ[p[0]] = dict(desc=p[1], fr=p[2], kcal=fnum(p[3]), p=fnum(p[4]), c=fnum(p[5]), f=fnum(p[6]), fib=fnum(p[7]), alc=fnum(p[8]))


def eu_energy(p, c, f, fib, alc=0.0):
    return 4 * p + 4 * c + 9 * f + 2 * fib + 7 * alc


class Src:
    """Nutrients per 100 g plus a provenance string."""

    def __init__(self, kcal, p, c, f, fib, text, estimate=False, alc=0.0):
        self.kcal, self.p, self.c, self.f, self.fib, self.text, self.estimate, self.alc = kcal, p, c, f, fib, text, estimate, alc


def U(fdc, key):
    r = USDA[str(fdc)]
    assert key.lower() in r['desc'].lower(), (fdc, key, r['desc'])
    fib = r['fib'] or 0.0
    carbs = max(0.0, (r['c'] or 0.0) - fib)
    return Src(r['kcal'], r['p'], carbs, r['f'], fib,
               f"USDA FoodData Central, SR Legacy, FDC ID {fdc}: {r['desc']}", alc=r['alc'] or 0.0)


def C(code, key):
    r = CIQ[str(code)]
    assert key.lower() in r['desc'].lower(), (code, key, r['desc'])
    assert r['p'] is not None and r['c'] is not None and r['f'] is not None, (code, r)
    fib = r['fib'] or 0.0
    alc = r['alc'] or 0.0
    text = f"ANSES-Ciqual 2020 (open licence), code {code}: {r['desc']}"
    kcal = r['kcal']
    if kcal is None:
        kcal = eu_energy(r['p'], r['c'], r['f'], fib, alc)
        text += ' (energy not listed; computed with EU factors 4/4/9, fibre 2, alcohol 7 kcal/g)'
    return Src(kcal, r['p'], r['c'], r['f'], fib, text, alc=alc)


def O(code, name, kcal, p, c, f, fib=0.0):
    return Src(kcal, p, c, f, fib, f"Open Food Facts (ODbL), product {code}: {name}")


WATER = Src(0, 0, 0, 0, 0, 'water')


def R(desc, parts, yield_g):
    """Recipe: parts = [(label, Src, grams)], yield_g = weight of the finished dish."""
    tot = dict(kcal=0.0, p=0.0, c=0.0, f=0.0, fib=0.0)
    for _label, s, g in parts:
        tot['kcal'] += s.kcal * g / 100
        tot['p'] += s.p * g / 100
        tot['c'] += s.c * g / 100
        tot['f'] += s.f * g / 100
        tot['fib'] += s.fib * g / 100
    k = 100.0 / yield_g
    listing = ', '.join(f"{g:g} g {label}" for label, _s, g in parts)
    return Src(tot['kcal'] * k, tot['p'] * k, tot['c'] * k, tot['f'] * k, tot['fib'] * k,
               f"estimate from recipe: {desc}: {listing}; finished weight {yield_g:g} g; ingredient values from USDA SR Legacy / Ciqual 2020 / Open Food Facts",
               estimate=True)


FOODS = []
IDS = set()


def F(id, en, group, tags, grams, label, src, de=None, fr=None, ar=None):
    assert id not in IDS, id
    IDS.add(id)
    name = {'en': en}
    if de: name['de'] = de
    if fr: name['fr'] = fr
    if ar: name['ar'] = ar
    per = {'kcal': round(src.kcal), 'protein': round(src.p, 1), 'carbs': round(src.c, 1), 'fat': round(src.f, 1), 'fibre': round(src.fib, 1)}
    item = {'id': id, 'name': name, 'group': group, 'tags': tags.split(), 'per100g': per,
            'portion': {'grams': grams, 'label': label}, 'source': src.text}
    if src.estimate:
        item['estimate'] = True
    FOODS.append(item)


# Shared ingredients for recipes -------------------------------------------------------------
olive_oil = U(171413, 'Oil, olive')
sunflower_oil = U(171025, 'Oil, sunflower')
canola_oil = U(172336, 'Oil, canola')
butter = U(173410, 'Butter, salted')
tomato_raw = U(170457, 'Tomatoes, red, ripe, raw')
green_pepper_raw = U(170427, 'Peppers, sweet, green, raw')
onion_raw = U(170000, 'Onions, raw')
garlic_raw = U(169230, 'Garlic, raw')
cucumber_raw = U(168409, 'Cucumber, with peel, raw')
egg_raw = U(171287, 'Egg, whole, raw')
potato_raw = U(170026, 'Potatoes, flesh and skin, raw')
potato_boiled = U(170440, 'Potatoes, boiled')
carrot_raw = U(170393, 'Carrots, raw')
squash_raw = U(170489, 'Squash, winter')
semolina = U(168933, 'Semolina')
flour = U(168894, 'Wheat flour, white')
crumbs = U(174928, 'Bread, crumbs')
chickpeas_cooked = U(173757, 'Chickpeas')
lentils_raw = U(172420, 'Lentils, raw')
french_bread = U(172675, 'Bread, french')
dates = U(171726, 'Dates, deglet noor')
honey = U(169640, 'Honey')
sugar = U(169655, 'Sugars, granulated')
tea = U(173227, 'tea, black, brewed')
apple_juice = U(173933, 'Apple juice')
swiss = U(171251, 'Cheese, swiss')
parsley = U(170416, 'Parsley')
chicken_breast = U(171477, 'breast, meat only, cooked, roasted')
pork_loin_raw = U(168251, 'Pork, fresh, loin, top loin')
merguez = C(30155, 'Merguez')
harissa = O('6194049100013', 'Harissa Paste, Le Phare du Cap Bon', 72, 2.9, 11, 1, 2.5)
spaetzle = O('4001337925703', 'Eierspätzle, Willms Cuisine (chilled, ready to heat)', 169, 6.2, 29, 2.7, 0)

# ---- Meat and poultry ----------------------------------------------------------------------
F('chicken_breast', 'Chicken breast, roasted', 'protein', 'meat', 120, '1 fillet', chicken_breast, de='Hähnchenbrust, gebraten', fr='Blanc de poulet rôti', ar='صدر دجاج مشوي')
F('chicken_thigh', 'Chicken thigh, roasted, no skin', 'protein', 'meat', 110, '2 small thighs', U(172388, 'thigh, meat only, cooked, roasted'), de='Hähnchenschenkel, gebraten, ohne Haut', fr='Cuisse de poulet rôtie, sans peau', ar='فخذ دجاج مشوي')
F('turkey_breast', 'Turkey breast, roasted', 'protein', 'meat', 120, '1 fillet', U(171496, 'Turkey, whole, breast, meat only'), de='Putenbrust, gebraten', fr='Blanc de dinde rôti', ar='صدر ديك رومي')
F('turkey_mince', 'Minced turkey, cooked', 'protein', 'meat', 100, '1 serving', U(171506, 'Turkey, Ground, cooked'), de='Putenhackfleisch, gebraten', fr='Dinde hachée cuite')
F('turkey_schnitzel', 'Breaded turkey or veal escalope', 'protein', 'meat gluten egg german fried', 150, '1 escalope', C(36318, 'Milanese-style turkey escalope'), de='Putenschnitzel, paniert', fr='Escalope de dinde panée')
F('turkey_breast_slices', 'Turkey breast slices (cold cut)', 'protein', 'meat coldcut breakfast', 40, '2 slices', U(172941, 'Turkey breast, sliced'), de='Putenbrust-Aufschnitt', fr='Blanc de dinde en tranches')
F('beef_mince_lean', 'Lean minced beef patty (10% fat), cooked', 'protein', 'meat', 100, '1 patty', U(171793, 'Beef, ground, 90% lean'), de='Rinderhackfleisch, mager, gebraten', fr='Steak haché 10% MG, cuit', ar='لحم بقري مفروم')
F('beef_steak_sirloin', 'Beef sirloin steak, grilled, lean', 'protein', 'meat', 150, '1 steak', U(168634, 'Beef, top sirloin, steak'), de='Rindersteak, gegrillt', fr='Steak de bœuf grillé', ar='شريحة لحم بقري مشوية')
F('beef_braised', 'Braised beef, lean', 'protein', 'meat', 120, '1 serving', U(169444, 'Beef, chuck, under blade pot roast'), de='Rinderschmorbraten, mager', fr='Bœuf braisé maigre', ar='لحم بقري مطهو')
F('lamb_leg', 'Roast leg of lamb', 'protein', 'meat tunisian', 120, '1 serving', C(21503, 'Lamb, leg, roasted'), de='Lammkeule, gebraten', fr="Gigot d'agneau rôti", ar='فخذ خروف مشوي')
F('merguez', 'Merguez sausage (beef and mutton), cooked', 'protein', 'meat tunisian', 100, '2 sausages', merguez, de='Merguez (Rind und Lamm), gebraten', fr='Merguez (bœuf et mouton), cuite', ar='مرقاز')
F('pork_tenderloin', 'Pork tenderloin, roasted', 'protein', 'meat pork', 120, '1 serving', U(168250, 'Pork, fresh, loin, tenderloin'), de='Schweinefilet, gebraten', fr='Filet mignon de porc rôti')
F('pork_schnitzel', 'Pork schnitzel, breaded and pan-fried', 'protein', 'meat pork gluten egg german fried', 175, '1 schnitzel',
  R('breaded pork schnitzel', [('raw pork loin', pork_loin_raw, 150), ('wheat flour', flour, 10), ('egg', egg_raw, 15), ('dry breadcrumbs', crumbs, 25), ('absorbed frying oil', canola_oil, 15)], 175),
  de='Schweineschnitzel, paniert', fr='Escalope de porc panée')
F('bratwurst', 'Bratwurst (pork), cooked', 'protein', 'meat pork german', 85, '1 sausage', U(171620, 'Bratwurst, pork, cooked'), de='Bratwurst', fr='Saucisse à griller (Bratwurst)')
F('frankfurter', 'Frankfurter / Wiener sausage (pork)', 'protein', 'meat pork german', 50, '1 sausage', U(172964, 'Frankfurter, pork'), de='Wiener Würstchen', fr='Saucisse de Francfort')
F('ham_cooked', 'Cooked ham, sliced', 'protein', 'meat pork coldcut breakfast german', 30, '1 slice', U(173864, 'Ham, sliced, regular'), de='Kochschinken', fr='Jambon cuit')
F('salami', 'Salami (beef and pork)', 'protein', 'meat pork coldcut breakfast', 30, '3 slices', U(172936, 'Salami, cooked, beef and pork'), de='Salami', fr='Salami')
F('bacon', 'Bacon, pan-fried', 'protein', 'meat pork coldcut breakfast', 20, '2 rashers', U(168322, 'bacon'), de='Frühstücksspeck, gebraten', fr='Bacon poêlé')

# ---- Fish and seafood ----------------------------------------------------------------------
F('salmon', 'Salmon fillet, baked', 'protein', 'fish', 125, '1 fillet', U(175168, 'salmon, Atlantic, farmed, cooked'), de='Lachsfilet, gebacken', fr='Pavé de saumon cuit', ar='سلمون')
F('tuna_canned_water', 'Tuna, canned in water, drained', 'protein', 'fish', 100, '1 small tin', U(173709, 'tuna, light, canned in water'), de='Thunfisch im eigenen Saft', fr='Thon au naturel', ar='تونة معلبة بالماء')
F('tuna_canned_oil', 'Tuna, canned in oil, drained', 'protein', 'fish tunisian', 80, '1 small tin', U(173708, 'tuna, light, canned in oil'), de='Thunfisch in Öl', fr="Thon à l'huile", ar='تونة بالزيت')
F('cod', 'Cod fillet, baked', 'protein', 'fish', 150, '1 fillet', U(171956, 'cod, Atlantic, cooked'), de='Kabeljaufilet, gebacken', fr='Filet de cabillaud cuit', ar='سمك القد')
F('sea_bass', 'Sea bass, baked', 'protein', 'fish tunisian', 150, '1 fillet', U(173694, 'sea bass'), de='Wolfsbarsch, gebacken', fr='Loup de mer (bar) au four', ar='قاروص مشوي')
F('dorade', 'Sea bream (dorade), baked', 'protein', 'fish tunisian', 150, '1 small fish, flesh', C(27031, 'Gilthead seabream, roasted'), de='Dorade, gebacken', fr='Daurade au four', ar='سمك الدنيس المشوي')
F('sardines_grilled', 'Sardines, grilled', 'protein', 'fish tunisian', 120, '4 sardines', C(26136, 'sardine, grilled'), de='Sardinen, gegrillt', fr='Sardines grillées', ar='سردين مشوي')
F('sardines_canned', 'Sardines, canned in oil, drained', 'protein', 'fish', 90, '1 tin', U(175139, 'sardine, Atlantic, canned in oil'), de='Ölsardinen', fr="Sardines à l'huile", ar='سردين معلب')
F('mackerel', 'Mackerel, baked', 'protein', 'fish', 120, '1 fillet', U(175120, 'mackerel, Atlantic, cooked'), de='Makrele, gebacken', fr='Maquereau au four', ar='سمك الماكريل')
F('trout', 'Rainbow trout, baked', 'protein', 'fish german', 130, '1 fillet', U(173718, 'trout, rainbow, farmed, cooked'), de='Forelle, gebacken', fr='Truite au four')
F('herring_pickled', 'Pickled herring (Bismarck herring, rollmops)', 'protein', 'fish german', 80, '1 fillet', U(175118, 'herring, Atlantic, pickled'), de='Bismarckhering / Rollmops', fr='Hareng mariné')
F('shrimp', 'Shrimp / prawns, cooked', 'protein', 'fish shellfish', 100, '1 serving', U(175180, 'shrimp, cooked'), de='Garnelen, gekocht', fr='Crevettes cuites', ar='قمرون')
F('octopus', 'Octopus, cooked', 'protein', 'fish shellfish tunisian', 100, '1 serving', U(174249, 'octopus'), de='Oktopus, gekocht', fr='Poulpe cuit', ar='أخطبوط')
F('fish_sticks', 'Fish fingers, baked', 'protein', 'fish gluten fried', 100, '4 pieces', U(174195, 'fish sticks'), de='Fischstäbchen', fr='Bâtonnets de poisson panés')

# ---- Eggs ---------------------------------------------------------------------------------
F('egg_boiled', 'Egg, hard-boiled', 'protein', 'egg breakfast snack countable', 50, '1 egg', U(173424, 'Egg, whole, cooked, hard-boiled'), de='Ei, hart gekocht', fr='Œuf dur', ar='بيضة مسلوقة')
F('egg_fried', 'Egg, fried', 'protein', 'egg breakfast countable', 46, '1 egg', U(173423, 'Egg, whole, cooked, fried'), de='Spiegelei', fr='Œuf au plat', ar='بيضة مقلية')
F('egg_scrambled', 'Scrambled eggs', 'protein', 'egg dairy breakfast german', 120, '2 eggs', U(172187, 'Egg, whole, cooked, scrambled'), de='Rührei', fr='Œufs brouillés', ar='بيض مخفوق')
F('omelette', 'Omelette, plain', 'protein', 'egg breakfast', 120, '2-egg omelette', U(172185, 'Egg, whole, cooked, omelet'), de='Omelett', fr='Omelette nature', ar='عجة بيض')
F('egg_white', 'Egg white', 'protein', 'egg breakfast', 100, '3 egg whites', U(172183, 'Egg, white, raw'), de='Eiklar', fr="Blanc d'œuf", ar='بياض البيض')

# ---- Plant proteins -----------------------------------------------------------------------
F('tofu_firm', 'Tofu, firm', 'protein', 'soy breakfast substitute', 125, '1/2 block', U(172475, 'Tofu, raw, firm'), de='Tofu, fest', fr='Tofu ferme', ar='توفو')
F('tempeh', 'Tempeh, cooked', 'protein', 'soy substitute', 100, '1 serving', U(172467, 'Tempeh, cooked'), de='Tempeh', fr='Tempeh')
F('seitan', 'Seitan', 'protein', 'gluten substitute', 100, '1 serving', C(25598, 'Seitan'), de='Seitan', fr='Seitan')
F('seitan_sausage', 'Plant-based sausage (wheat protein / seitan)', 'protein', 'gluten substitute egg', 80, '1 sausage', C(25232, 'Plant-based sausage with wheat or seitan'), de='Vegane Wurst auf Weizenbasis', fr='Saucisse végétale au seitan')
F('vegan_schnitzel', 'Vegan schnitzel (soy and wheat)', 'protein', 'soy gluten german fried substitute', 100, '1 schnitzel', C(25229, 'Schnitzel, soybean and wheat-based (vegan)'), de='Veganes Schnitzel', fr='Escalope végétale panée')
F('protein_powder_whey', 'Whey protein powder', 'protein', 'dairy supplement breakfast snack', 30, '1 scoop', U(173180, 'Protein powder whey based'), de='Whey-Proteinpulver', fr='Protéine de lactosérum en poudre', ar='مسحوق بروتين مصل اللبن')
F('protein_powder_soy', 'Soy protein powder', 'protein', 'soy supplement breakfast snack substitute', 30, '1 scoop', U(173181, 'Protein powder soy based'), de='Soja-Proteinpulver', fr='Protéine de soja en poudre', ar='مسحوق بروتين الصويا')

# ---- Legumes ------------------------------------------------------------------------------
F('lentils', 'Lentils, boiled', 'legume', '', 150, '1 ladle', U(172421, 'Lentils, mature seeds, cooked'), de='Linsen, gekocht', fr='Lentilles cuites', ar='عدس مطبوخ')
F('lentils_red', 'Red lentils, boiled', 'legume', '', 150, '1 ladle', C(20589, 'Lentil, pink or red, boiled'), de='Rote Linsen, gekocht', fr='Lentilles corail cuites', ar='عدس أحمر مطبوخ')
F('chickpeas', 'Chickpeas, boiled', 'legume', 'tunisian', 150, '1 ladle', chickpeas_cooked, de='Kichererbsen, gekocht', fr='Pois chiches cuits', ar='حمص مسلوق')
F('kidney_beans', 'Red kidney beans, boiled', 'legume', '', 150, '1 ladle', U(175194, 'Beans, kidney, red'), de='Kidneybohnen, gekocht', fr='Haricots rouges cuits', ar='فاصولياء حمراء')
F('white_beans', 'White beans, boiled', 'legume', 'tunisian', 150, '1 ladle', U(175203, 'Beans, white'), de='Weiße Bohnen, gekocht', fr='Haricots blancs cuits', ar='لوبيا بيضاء')
F('fava_beans', 'Broad beans (fava), boiled', 'legume', 'tunisian', 150, '1 ladle', U(173753, 'Broadbeans'), de='Dicke Bohnen, gekocht', fr='Fèves cuites', ar='فول مطبوخ')
F('split_peas', 'Split peas, boiled', 'legume', 'german', 150, '1 ladle', U(172429, 'Peas, split'), de='Schälerbsen, gekocht', fr='Pois cassés cuits')
F('edamame', 'Edamame (green soybeans), cooked', 'legume', 'soy snack', 100, '1 small bowl', U(168411, 'Edamame, frozen, prepared'), de='Edamame', fr='Edamame')
F('hummus', 'Hummus', 'legume', 'sesame spread breakfast snack', 50, '2 tbsp', U(174289, 'Hummus, commercial'), de='Hummus', fr='Houmous', ar='حمص بالطحينة')
F('falafel', 'Falafel', 'legume', 'fried', 100, '5 balls', C(25571, 'Falafel'), de='Falafel', fr='Falafels', ar='فلافل')

# ---- Dairy --------------------------------------------------------------------------------
F('milk_whole', 'Milk, whole (3.5% fat)', 'dairy', 'dairy breakfast snack', 250, '1 glass', U(171265, 'Milk, whole'), de='Vollmilch', fr='Lait entier', ar='حليب كامل الدسم')
F('milk_semi', 'Milk, semi-skimmed (1.5% fat)', 'dairy', 'dairy breakfast snack', 250, '1 glass', C(19041, 'Milk, semi-skimmed, UHT'), de='Fettarme Milch (1,5 %)', fr='Lait demi-écrémé', ar='حليب نصف دسم')
F('yogurt_plain_whole', 'Yogurt, plain, whole milk', 'dairy', 'dairy breakfast snack', 150, '1 pot', U(171284, 'Yogurt, plain, whole milk'), de='Naturjoghurt (3,5 %)', fr='Yaourt nature au lait entier', ar='ياغورت طبيعي')
F('yogurt_plain_lowfat', 'Yogurt, plain, low fat', 'dairy', 'dairy breakfast snack', 150, '1 pot', U(170886, 'Yogurt, plain, low fat'), de='Naturjoghurt, fettarm', fr='Yaourt nature maigre', ar='ياغورت قليل الدسم')
F('greek_yogurt_nonfat', 'Greek yogurt, plain, fat-free', 'dairy', 'dairy breakfast snack', 170, '1 pot', U(170894, 'Yogurt, Greek, plain, nonfat'), de='Griechischer Joghurt, 0 %', fr='Yaourt grec 0 %')
F('quark_lowfat', 'Quark, low fat (Magerquark)', 'dairy', 'dairy breakfast snack german', 250, '1/2 tub', O('4311501317600', 'Edeka Bio Speise-Quark Magerstufe', 68, 12, 4.1, 0.2, 0), de='Magerquark', fr='Fromage blanc maigre (quark)')
F('skyr', 'Skyr, plain', 'dairy', 'dairy breakfast snack german', 200, '1 pot', O('4016241030603', 'Arla Skyr Natur', 60, 10, 4, 0.2, 0), de='Skyr natur', fr='Skyr nature')
F('cottage_cheese', 'Cottage cheese, low fat', 'dairy', 'dairy breakfast snack', 150, '1 small tub', U(172182, 'Cheese, cottage, lowfat'), de='Hüttenkäse', fr='Cottage cheese', ar='جبن قريش')
F('ricotta', 'Ricotta, part-skim (similar to rigouta)', 'dairy', 'dairy breakfast tunisian', 60, '2 tbsp', U(171248, 'Cheese, ricotta, part skim'), de='Ricotta', fr='Ricotta (rigouta)', ar='ريقوطة')
F('mozzarella', 'Mozzarella', 'dairy', 'dairy', 60, '1/2 ball', U(170845, 'Cheese, mozzarella, whole milk'), de='Mozzarella', fr='Mozzarella', ar='موزاريلا')
F('feta', 'Feta cheese', 'dairy', 'dairy breakfast', 40, '1 thick slice', U(173420, 'Cheese, feta'), de='Feta', fr='Feta', ar='جبنة فيتا')
F('gouda', 'Gouda cheese', 'dairy', 'dairy breakfast german', 30, '1 slice', U(171241, 'Cheese, gouda'), de='Gouda', fr='Gouda', ar='جبنة قودة')
F('emmental', 'Emmental (Swiss) cheese', 'dairy', 'dairy breakfast german', 30, '1 slice', swiss, de='Emmentaler', fr='Emmental')
F('camembert', 'Camembert', 'dairy', 'dairy breakfast', 30, '1 wedge', U(172178, 'Cheese, camembert'), de='Camembert', fr='Camembert')
F('cream_cheese', 'Cream cheese', 'dairy', 'dairy breakfast spread', 30, '1 portion for bread', U(173418, 'Cheese, cream'), de='Frischkäse', fr='Fromage à tartiner')
F('buttermilk', 'Buttermilk (lben)', 'dairy', 'dairy snack tunisian german', 250, '1 glass', U(170874, 'buttermilk, fluid, cultured, lowfat'), de='Buttermilch', fr='Lait fermenté (lben)', ar='لبن')
F('kefir', 'Kefir, low fat, plain', 'dairy', 'dairy snack breakfast', 250, '1 glass', U(170904, 'Kefir, lowfat, plain'), de='Kefir', fr='Kéfir')
F('soy_drink', 'Soy drink, plain', 'dairy', 'soy breakfast snack substitute', 250, '1 glass', C(18900, 'Soy drink, plain'), de='Sojadrink natur', fr='Boisson au soja nature', ar='حليب الصويا')
F('soy_yogurt', 'Soy yogurt alternative, plain', 'dairy', 'soy breakfast snack substitute', 150, '1 pot', C(19693, 'Soy dessert, plain'), de='Sojajoghurt natur', fr='Dessert au soja nature')

# ---- Grains, bread and starchy staples -----------------------------------------------------
F('rice_white', 'White rice, cooked', 'grain', 'starch', 180, '1 cup cooked', U(169757, 'Rice, white, long-grain'), de='Reis, gekocht', fr='Riz blanc cuit', ar='أرز أبيض مطبوخ')
F('rice_brown', 'Brown rice, cooked', 'grain', 'starch wholegrain', 180, '1 cup cooked', U(169704, 'Rice, brown, long-grain, cooked'), de='Naturreis, gekocht', fr='Riz complet cuit', ar='أرز بني مطبوخ')
F('pasta', 'Pasta, cooked', 'grain', 'starch gluten', 200, '1 plate', U(168928, 'Pasta, cooked, unenriched'), de='Nudeln, gekocht', fr='Pâtes cuites', ar='مقرونة مطبوخة')
F('pasta_wholewheat', 'Whole-wheat pasta, cooked', 'grain', 'starch gluten wholegrain', 200, '1 plate', U(168910, 'Pasta, whole-wheat, cooked'), de='Vollkornnudeln, gekocht', fr='Pâtes complètes cuites')
F('couscous_grain', 'Couscous (grain only), cooked', 'grain', 'starch gluten tunisian', 180, '1 cup cooked', U(169700, 'Couscous, cooked'), de='Couscous, gekocht', fr='Semoule de couscous cuite', ar='كسكسي')
F('bulgur', 'Bulgur, cooked', 'grain', 'starch gluten wholegrain', 180, '1 cup cooked', U(170287, 'Bulgur, cooked'), de='Bulgur, gekocht', fr='Boulgour cuit', ar='برغل مطبوخ')
F('quinoa', 'Quinoa, cooked', 'grain', 'starch wholegrain', 180, '1 cup cooked', U(168917, 'Quinoa, cooked'), de='Quinoa, gekocht', fr='Quinoa cuit', ar='كينوا')
F('spaetzle', 'Spätzle (egg noodles)', 'grain', 'starch gluten egg german', 200, '1 plate', spaetzle, de='Eierspätzle', fr='Spätzle (pâtes aux œufs)')
F('potatoes_boiled', 'Potatoes, boiled', 'grain', 'starch german', 200, '3 medium potatoes', potato_boiled, de='Salzkartoffeln', fr="Pommes de terre à l'eau", ar='بطاطا مسلوقة')
F('potatoes_mashed', 'Mashed potatoes with milk and butter', 'grain', 'starch dairy german', 200, '1 serving', U(168555, 'Potatoes, mashed, home-prepared, whole milk and butter'), de='Kartoffelpüree', fr='Purée de pommes de terre')
F('potatoes_fried', 'Pan-fried potatoes', 'grain', 'starch german fried', 200, '1 serving', C(4015, 'Potato, sautéed/pan-fried'), de='Bratkartoffeln', fr='Pommes de terre sautées')
F('french_fries', 'French fries, oven-baked', 'grain', 'starch fried', 150, '1 serving', U(169264, 'Potatoes, french fried, all types'), de='Pommes frites (Backofen)', fr='Frites au four', ar='بطاطا مقلية')
F('potato_salad', 'Potato salad with mayonnaise and egg', 'grain', 'starch egg german', 200, '1 serving', U(169269, 'Potato salad, home-prepared'), de='Kartoffelsalat mit Mayonnaise', fr='Salade de pommes de terre')
F('sweet_potato', 'Sweet potato, baked', 'grain', 'starch', 180, '1 medium', U(168483, 'Sweet potato, cooked, baked'), de='Süßkartoffel, gebacken', fr='Patate douce au four', ar='بطاطا حلوة')
F('tabbouleh', 'Tabbouleh (couscous salad)', 'grain', 'starch gluten', 150, '1 small bowl', C(25608, 'Tabbouleh, prepacked'), de='Taboulé (Couscous-Salat)', fr='Taboulé', ar='تبولة')
F('bread_white', 'White bread', 'grain', 'starch gluten breakfast', 60, '2 slices', U(174924, 'Bread, white, commercially prepared'), de='Weißbrot / Toastbrot', fr='Pain de mie', ar='خبز أبيض')
F('baguette', 'Baguette / French bread (khobz)', 'grain', 'starch gluten breakfast tunisian', 60, '1/4 baguette', french_bread, de='Baguette', fr='Baguette', ar='خبز باقات')
F('tabouna', 'Tabouna (Tunisian semolina flatbread)', 'grain', 'starch gluten breakfast tunisian', 80, '1/4 loaf',
  R('tabouna bread', [('durum semolina', semolina, 300), ('wheat flour', flour, 200), ('olive oil', olive_oil, 15)], 690),
  de='Tabouna (tunesisches Fladenbrot)', fr='Pain tabouna', ar='خبز طابونة')
F('bread_wholewheat', 'Whole-wheat bread', 'grain', 'starch gluten breakfast wholegrain', 70, '2 slices', U(172688, 'Bread, whole-wheat'), de='Weizenvollkornbrot', fr='Pain complet', ar='خبز كامل')
F('vollkornbrot', 'Whole-grain rye bread (Vollkornbrot)', 'grain', 'starch gluten breakfast wholegrain german', 100, '2 slices', O('20006105', 'Roggenvollkornbrot, Grafschafter', 210, 5.8, 38, 1.8, 9.3), de='Roggenvollkornbrot', fr='Pain complet de seigle')
F('bread_rye', 'Rye-wheat bread (Mischbrot)', 'grain', 'starch gluten breakfast german', 90, '2 slices', U(172684, 'Bread, rye'), de='Roggenmischbrot', fr='Pain de seigle')
F('pumpernickel', 'Pumpernickel', 'grain', 'starch gluten breakfast wholegrain german', 60, '2 slices', U(174918, 'Bread, pumpernickel'), de='Pumpernickel', fr='Pumpernickel')
F('multigrain_bread', 'Multigrain bread', 'grain', 'starch gluten breakfast wholegrain german', 80, '2 slices', U(168013, 'Bread, multi-grain'), de='Mehrkornbrot', fr='Pain aux céréales')
F('broetchen', 'Bread roll (Brötchen)', 'grain', 'starch gluten breakfast german countable', 60, '1 roll', U(175031, 'Rolls, hard'), de='Brötchen', fr='Petit pain')
F('pretzel_soft', 'Soft pretzel (Laugenbrezel)', 'grain', 'starch gluten breakfast german countable', 85, '1 pretzel', U(169064, 'Pretzels, soft'), de='Laugenbrezel', fr='Bretzel')
F('pita', 'Pita bread, white', 'grain', 'starch gluten breakfast countable', 60, '1 pita', U(174915, 'Bread, pita, white'), de='Pitabrot', fr='Pain pita', ar='خبز عربي')
F('crispbread', 'Rye crispbread', 'grain', 'starch gluten breakfast wholegrain german', 30, '3 slices', U(172739, 'crispbread, rye'), de='Knäckebrot', fr='Pain croustillant au seigle')
F('croissant', 'Butter croissant', 'grain', 'gluten dairy breakfast sweet countable egg', 60, '1 croissant', U(174987, 'Croissants, butter'), de='Buttercroissant', fr='Croissant au beurre', ar='كرواسون')
F('oats', 'Rolled oats, dry', 'grain', 'gluten breakfast wholegrain german', 50, '5 tbsp', U(173904, 'oats, regular and quick, not fortified, dry'), de='Haferflocken', fr="Flocons d'avoine", ar='شوفان')
F('porridge', 'Porridge, cooked with water', 'grain', 'gluten breakfast wholegrain', 250, '1 bowl', U(173905, 'oats, regular and quick, unenriched, cooked with water'), de='Haferbrei (mit Wasser)', fr="Porridge à l'eau", ar='عصيدة شوفان')
F('muesli', 'Muesli with fruit (Bircher style)', 'grain', 'gluten breakfast wholegrain german', 60, '1 small bowl', C(32110, 'Muesli, flakes (Bircher-style)'), de='Früchtemüsli', fr='Muesli floconneux aux fruits')
F('granola', 'Granola (crunchy muesli)', 'grain', 'gluten nuts breakfast honey', 50, '1 small bowl', U(171646, 'granola, homemade'), de='Knuspermüsli', fr='Granola')
F('cornflakes', 'Corn flakes', 'grain', 'breakfast', 30, '1 bowl', U(174648, 'Corn Flakes'), de='Cornflakes', fr='Corn flakes', ar='رقائق الذرة')
F('rice_cakes', 'Rice cakes', 'grain', 'snack breakfast wholegrain', 20, '2 cakes', U(170250, 'rice cakes, brown rice, plain'), de='Reiswaffeln', fr='Galettes de riz')

# ---- Vegetables ---------------------------------------------------------------------------
F('tomato', 'Tomato, raw', 'vegetable', '', 150, '1 large tomato', tomato_raw, de='Tomate', fr='Tomate', ar='طماطم')
F('cucumber', 'Cucumber', 'vegetable', '', 150, '1/2 cucumber', cucumber_raw, de='Gurke', fr='Concombre', ar='خيار')
F('carrots_raw', 'Carrots, raw', 'vegetable', 'snack', 100, '1 large carrot', carrot_raw, de='Karotten, roh', fr='Carottes crues', ar='جزر')
F('carrots_cooked', 'Carrots, boiled', 'vegetable', '', 150, '1 serving', U(170394, 'Carrots, cooked, boiled'), de='Karotten, gekocht', fr='Carottes cuites', ar='جزر مطبوخ')
F('broccoli', 'Broccoli, boiled', 'vegetable', '', 150, '1 serving', U(169967, 'Broccoli, cooked'), de='Brokkoli, gekocht', fr='Brocoli cuit', ar='بروكلي')
F('spinach', 'Spinach, cooked', 'vegetable', '', 150, '1 serving', U(168463, 'Spinach, cooked'), de='Spinat, gekocht', fr='Épinards cuits', ar='سبانخ مطبوخة')
F('lettuce', 'Lettuce (romaine)', 'vegetable', '', 80, '1 bowl', U(169247, 'Lettuce, cos or romaine'), de='Blattsalat', fr='Salade verte', ar='خس')
F('pepper_red', 'Sweet red pepper, raw', 'vegetable', '', 150, '1 pepper', U(170108, 'Peppers, sweet, red, raw'), de='Rote Paprika', fr='Poivron rouge', ar='فلفل أحمر حلو')
F('pepper_green', 'Sweet green pepper, raw', 'vegetable', 'tunisian', 120, '1 pepper', green_pepper_raw, de='Grüne Paprika', fr='Poivron vert', ar='فلفل أخضر')
F('onion', 'Onion, raw', 'vegetable', 'garnish', 50, '1/2 onion', onion_raw, de='Zwiebel', fr='Oignon', ar='بصل')
F('zucchini', 'Courgette (zucchini), cooked', 'vegetable', '', 150, '1 serving', U(169292, 'zucchini, includes skin, cooked'), de='Zucchini, gekocht', fr='Courgette cuite', ar='قرع أخضر')
F('aubergine', 'Aubergine (eggplant), cooked', 'vegetable', '', 150, '1 serving', U(169229, 'Eggplant, cooked'), de='Aubergine, gekocht', fr='Aubergine cuite', ar='باذنجان')
F('cauliflower', 'Cauliflower, boiled', 'vegetable', '', 150, '1 serving', U(170397, 'Cauliflower, cooked'), de='Blumenkohl, gekocht', fr='Chou-fleur cuit', ar='قرنبيط')
F('green_beans', 'Green beans, boiled', 'vegetable', '', 150, '1 serving', U(169141, 'Beans, snap, green, cooked'), de='Grüne Bohnen, gekocht', fr='Haricots verts cuits', ar='فاصولياء خضراء')
F('green_peas', 'Green peas, boiled', 'vegetable', '', 120, '1 serving', U(170420, 'Peas, green, cooked'), de='Erbsen, gekocht', fr='Petits pois cuits', ar='جلبانة')
F('white_cabbage', 'White cabbage, raw', 'vegetable', 'german', 100, '1 serving', U(169975, 'Cabbage, raw'), de='Weißkohl', fr='Chou blanc', ar='كرنب')
F('sauerkraut', 'Sauerkraut', 'vegetable', 'german', 150, '1 serving', U(169279, 'Sauerkraut'), de='Sauerkraut', fr='Choucroute (chou seul)')
F('red_cabbage_braised', 'Red cabbage, braised (Rotkohl)', 'vegetable', 'german', 150, '1 serving', C(20310, 'Red cabbage, braised'), de='Rotkohl', fr='Chou rouge braisé')
F('mushrooms', 'Mushrooms, cooked', 'vegetable', '', 100, '1 serving', U(169252, 'Mushrooms, white, cooked'), de='Champignons, gegart', fr='Champignons cuits', ar='فطر')
F('sweetcorn', 'Sweetcorn, cooked', 'vegetable', '', 100, '1 small cob', U(169999, 'Corn, sweet, yellow, cooked'), de='Mais, gekocht', fr='Maïs doux cuit', ar='ذرة')
F('pumpkin', 'Pumpkin, cooked', 'vegetable', 'tunisian', 150, '1 serving', U(168449, 'Pumpkin, cooked'), de='Kürbis, gekocht', fr='Potiron cuit', ar='قرع')
F('beetroot', 'Beetroot, cooked', 'vegetable', 'german', 100, '2 small beets', U(169146, 'Beets, cooked'), de='Rote Bete, gekocht', fr='Betterave cuite', ar='بنجر')
F('asparagus', 'Asparagus, boiled', 'vegetable', 'german', 150, '6 spears', U(168390, 'Asparagus, cooked'), de='Spargel, gekocht', fr='Asperges cuites')
F('brussels_sprouts', 'Brussels sprouts, boiled', 'vegetable', 'german', 150, '1 serving', U(169971, 'Brussels sprouts, cooked'), de='Rosenkohl, gekocht', fr='Choux de Bruxelles cuits')
F('leek', 'Leek, cooked', 'vegetable', 'german', 120, '1 serving', U(168426, 'Leeks'), de='Lauch, gekocht', fr='Poireau cuit')
F('kohlrabi', 'Kohlrabi, raw', 'vegetable', 'german snack', 150, '1 small kohlrabi', U(168424, 'Kohlrabi, raw'), de='Kohlrabi', fr='Chou-rave')
F('radishes', 'Radishes', 'vegetable', 'german', 80, '8 radishes', U(169276, 'Radishes, raw'), de='Radieschen', fr='Radis', ar='فجل')
F('fennel', 'Fennel, raw', 'vegetable', 'tunisian', 120, '1/2 bulb', U(169385, 'Fennel, bulb, raw'), de='Fenchel', fr='Fenouil', ar='بسباس')
F('artichoke', 'Artichoke, boiled', 'vegetable', 'tunisian', 120, '1 medium artichoke', U(168386, 'Artichokes'), de='Artischocke, gekocht', fr='Artichaut cuit', ar='قنارية')
F('mixed_vegetables', 'Mixed vegetables, cooked from frozen', 'vegetable', '', 150, '1 serving', U(170472, 'Vegetables, mixed, frozen, cooked'), de='Mischgemüse, gekocht', fr='Macédoine de légumes cuite', ar='خضر مشكلة')
F('ratatouille', 'Ratatouille', 'vegetable', '', 200, '1 serving', C(25018, 'Ratatouille cooked'), de='Ratatouille', fr='Ratatouille')
F('salade_mechouia', 'Salade mechouia (grilled pepper and tomato salad)', 'vegetable', 'tunisian', 150, '1 small plate',
  R('salade mechouia, grilled and peeled vegetables crushed with olive oil, no tuna or egg garnish', [('green peppers', green_pepper_raw, 400), ('tomatoes', tomato_raw, 300), ('onion', onion_raw, 80), ('garlic', garlic_raw, 10), ('olive oil', olive_oil, 30)], 560),
  de='Salade Mechouia (gegrillter Paprika-Tomaten-Salat)', fr='Salade méchouia', ar='سلاطة مشوية')
F('slata_tounsia', 'Tunisian salad (tomato, cucumber, onion, olive oil)', 'vegetable', 'tunisian', 200, '1 plate',
  R('Tunisian chopped salad', [('tomatoes', tomato_raw, 250), ('cucumber', cucumber_raw, 200), ('onion', onion_raw, 60), ('green pepper', green_pepper_raw, 60), ('olive oil', olive_oil, 20)], 590),
  de='Tunesischer Salat', fr='Salade tunisienne', ar='سلاطة تونسية')

# ---- Fruit --------------------------------------------------------------------------------
F('apple', 'Apple', 'fruit', 'snack countable', 180, '1 medium apple', U(171688, 'Apples, raw, with skin'), de='Apfel', fr='Pomme', ar='تفاح')
F('banana', 'Banana', 'fruit', 'snack countable breakfast', 120, '1 medium banana', U(173944, 'Bananas, raw'), de='Banane', fr='Banane', ar='موز')
F('orange', 'Orange', 'fruit', 'snack countable tunisian', 150, '1 orange', U(169097, 'Oranges, raw'), de='Orange', fr='Orange', ar='برتقال')
F('mandarin', 'Mandarin / clementine', 'fruit', 'snack tunisian', 120, '2 mandarins', U(169105, 'Tangerines'), de='Mandarine', fr='Mandarine', ar='مندلينة')
F('strawberries', 'Strawberries', 'fruit', 'snack breakfast', 150, '1 bowl', U(167762, 'Strawberries, raw'), de='Erdbeeren', fr='Fraises', ar='فراولة')
F('blueberries', 'Blueberries', 'fruit', 'snack breakfast', 100, '1 small bowl', U(171711, 'Blueberries, raw'), de='Heidelbeeren', fr='Myrtilles')
F('raspberries', 'Raspberries', 'fruit', 'snack breakfast', 100, '1 small bowl', U(167755, 'Raspberries, raw'), de='Himbeeren', fr='Framboises')
F('grapes', 'Grapes', 'fruit', 'snack', 120, '1 small bunch', U(174683, 'Grapes, red or green'), de='Weintrauben', fr='Raisin', ar='عنب')
F('pear', 'Pear', 'fruit', 'snack countable', 170, '1 pear', U(169118, 'Pears, raw'), de='Birne', fr='Poire', ar='إجاص')
F('peach', 'Peach', 'fruit', 'snack countable tunisian', 150, '1 peach', U(169928, 'Peaches, yellow, raw'), de='Pfirsich', fr='Pêche', ar='خوخ')
F('apricots', 'Apricots', 'fruit', 'snack tunisian', 105, '3 apricots', U(171697, 'Apricots, raw'), de='Aprikosen', fr='Abricots', ar='مشمش')
F('plums', 'Plums', 'fruit', 'snack german', 130, '2 plums', U(169949, 'Plums, raw'), de='Pflaumen', fr='Prunes', ar='عوينة')
F('watermelon', 'Watermelon', 'fruit', 'snack tunisian', 250, '1 slice', U(167765, 'Watermelon, raw'), de='Wassermelone', fr='Pastèque', ar='دلاع')
F('melon', 'Cantaloupe melon', 'fruit', 'snack tunisian', 200, '1 slice', U(169092, 'Melons, cantaloupe'), de='Zuckermelone', fr='Melon', ar='بطيخ')
F('pineapple', 'Pineapple', 'fruit', 'snack', 150, '2 slices', U(169124, 'Pineapple, raw'), de='Ananas', fr='Ananas', ar='أناناس')
F('mango', 'Mango', 'fruit', 'snack', 150, '1/2 mango', U(169910, 'Mangos, raw'), de='Mango', fr='Mangue', ar='مانجو')
F('kiwi', 'Kiwi', 'fruit', 'snack countable', 75, '1 kiwi', U(168153, 'Kiwifruit, green'), de='Kiwi', fr='Kiwi', ar='كيوي')
F('pomegranate', 'Pomegranate seeds', 'fruit', 'snack tunisian', 120, '1/2 pomegranate', U(169134, 'Pomegranates, raw'), de='Granatapfelkerne', fr='Grenade', ar='رمان')
F('figs_fresh', 'Figs, fresh', 'fruit', 'snack tunisian', 100, '2 figs', U(173021, 'Figs, raw'), de='Feigen, frisch', fr='Figues fraîches', ar='كرموس')
F('prickly_pear', 'Prickly pear (hindi)', 'fruit', 'snack tunisian', 150, '2 fruits', U(167750, 'Prickly pears'), de='Kaktusfeige', fr='Figue de Barbarie', ar='هندي')
F('dates', 'Dates, deglet nour', 'fruit', 'snack dried tunisian', 30, '4 dates', dates, de='Datteln (Deglet Nour)', fr='Dattes deglet nour', ar='تمر دقلة نور')
F('figs_dried', 'Figs, dried', 'fruit', 'snack dried tunisian', 40, '2 figs', U(174665, 'Figs, dried'), de='Getrocknete Feigen', fr='Figues sèches', ar='تين مجفف')
F('raisins', 'Raisins', 'fruit', 'snack dried', 30, '1 small handful', U(168165, 'Raisins, dark, seedless'), de='Rosinen', fr='Raisins secs', ar='زبيب')
F('applesauce', 'Apple purée, unsweetened', 'fruit', 'snack german', 125, '1 small pot', U(171695, 'Applesauce, canned, unsweetened'), de='Apfelmus, ungesüßt', fr='Compote de pommes sans sucre ajouté')

# ---- Fats, nuts and seeds -----------------------------------------------------------------
F('olive_oil', 'Olive oil', 'fat', 'oil tunisian', 10, '1 tbsp', olive_oil, de='Olivenöl', fr="Huile d'olive", ar='زيت زيتون')
F('sunflower_oil', 'Sunflower oil', 'fat', 'oil', 10, '1 tbsp', sunflower_oil, de='Sonnenblumenöl', fr='Huile de tournesol', ar='زيت عباد الشمس')
F('rapeseed_oil', 'Rapeseed (canola) oil', 'fat', 'oil german', 10, '1 tbsp', canola_oil, de='Rapsöl', fr='Huile de colza')
F('butter', 'Butter', 'fat', 'dairy spread breakfast', 10, '1 portion for bread', butter, de='Butter', fr='Beurre', ar='زبدة')
F('mayonnaise', 'Mayonnaise', 'fat', 'egg', 15, '1 tbsp', U(171009, 'mayonnaise, regular'), de='Mayonnaise', fr='Mayonnaise', ar='مايونيز')
F('cream', 'Whipping cream', 'fat', 'dairy', 30, '2 tbsp', U(170859, 'Cream, fluid, heavy whipping'), de='Schlagsahne', fr='Crème entière')
F('avocado', 'Avocado', 'fat', 'breakfast', 70, '1/2 avocado', U(171705, 'Avocados, raw'), de='Avocado', fr='Avocat', ar='أفوكادو')
F('olives_green', 'Green olives', 'fat', 'tunisian', 30, '8 olives', U(169096, 'Olives, pickled, canned or bottled, green'), de='Grüne Oliven', fr='Olives vertes', ar='زيتون أخضر')
F('olives_black', 'Black olives', 'fat', 'tunisian', 30, '8 olives', U(169094, 'Olives, ripe, canned'), de='Schwarze Oliven', fr='Olives noires', ar='زيتون أسود')
F('almonds', 'Almonds', 'fat', 'nuts snack breakfast tunisian', 25, '1 small handful', U(170567, 'Nuts, almonds'), de='Mandeln', fr='Amandes', ar='لوز')
F('walnuts', 'Walnuts', 'fat', 'nuts snack breakfast', 25, '1 small handful', U(170187, 'Nuts, walnuts, english'), de='Walnüsse', fr='Noix', ar='جوز')
F('hazelnuts', 'Hazelnuts', 'fat', 'nuts snack breakfast german', 25, '1 small handful', U(170581, 'Nuts, hazelnuts'), de='Haselnüsse', fr='Noisettes', ar='بندق')
F('cashews', 'Cashew nuts', 'fat', 'nuts snack', 25, '1 small handful', U(170162, 'Nuts, cashew nuts, raw'), de='Cashewkerne', fr='Noix de cajou', ar='كاجو')
F('pistachios', 'Pistachios', 'fat', 'nuts snack tunisian', 25, '1 small handful', U(170184, 'Nuts, pistachio nuts, raw'), de='Pistazien', fr='Pistaches', ar='فستق')
F('peanuts', 'Peanuts, dry-roasted', 'fat', 'peanut snack', 25, '1 small handful', U(173806, 'Peanuts, all types, dry-roasted'), de='Erdnüsse, geröstet', fr='Cacahuètes grillées', ar='كاكاوية')
F('peanut_butter', 'Peanut butter', 'fat', 'peanut spread breakfast', 15, '1 tbsp', U(172470, 'Peanut butter, smooth'), de='Erdnussmus', fr='Beurre de cacahuète', ar='زبدة الفول السوداني')
F('tahini', 'Tahini (sesame paste)', 'fat', 'sesame spread', 15, '1 tbsp', U(168604, 'tahini'), de='Tahin (Sesammus)', fr='Tahin (purée de sésame)', ar='طحينة')
F('sunflower_seeds', 'Sunflower seeds', 'fat', 'seeds snack breakfast german', 15, '1 tbsp', U(170562, 'sunflower seed kernels, dried'), de='Sonnenblumenkerne', fr='Graines de tournesol', ar='قلوب عباد الشمس')
F('pumpkin_seeds', 'Pumpkin seeds', 'fat', 'seeds snack breakfast', 15, '1 tbsp', U(170556, 'pumpkin and squash seed kernels, dried'), de='Kürbiskerne', fr='Graines de courge', ar='قلوب القرع')
F('chia_seeds', 'Chia seeds', 'fat', 'seeds breakfast', 10, '1 tbsp', U(170554, 'chia seeds'), de='Chiasamen', fr='Graines de chia')
F('flaxseed', 'Linseed (flaxseed)', 'fat', 'seeds breakfast german', 10, '1 tbsp', U(169414, 'flaxseed'), de='Leinsamen', fr='Graines de lin', ar='بذور الكتان')

# ---- Condiments and spreads ---------------------------------------------------------------
F('harissa', 'Harissa', 'condiment', 'tunisian', 10, '1 tsp', harissa, de='Harissa', fr='Harissa', ar='هريسة')
F('ketchup', 'Ketchup', 'condiment', '', 15, '1 tbsp', U(168556, 'Catsup'), de='Ketchup', fr='Ketchup', ar='كاتشب')
F('mustard', 'Mustard', 'condiment', 'german', 10, '1 tsp', U(172234, 'Mustard, prepared'), de='Senf', fr='Moutarde', ar='خردل')
F('honey', 'Honey', 'condiment', 'honey spread breakfast sweet', 15, '1 tbsp', honey, de='Honig', fr='Miel', ar='عسل')
F('jam', 'Jam', 'condiment', 'spread breakfast sweet', 20, '1 tbsp', U(169641, 'Jams and preserves'), de='Marmelade / Konfitüre', fr='Confiture', ar='معجون فواكه')
F('hazelnut_spread', 'Chocolate hazelnut spread', 'condiment', 'nuts dairy spread breakfast sweet', 15, '1 tbsp', U(168000, 'Chocolate-flavored hazelnut spread'), de='Nuss-Nougat-Creme', fr='Pâte à tartiner chocolat-noisette', ar='شوكولاتة للدهن')
F('sugar', 'Sugar', 'condiment', 'sweet', 5, '1 tsp', sugar, de='Zucker', fr='Sucre', ar='سكر')
F('tomato_sauce', 'Tomato pasta sauce', 'condiment', '', 125, '1 serving', U(171192, 'Sauce, pasta, spaghetti/marinara'), de='Tomatensauce', fr='Sauce tomate', ar='صلصة طماطم')

# ---- Tunisian dishes ----------------------------------------------------------------------
F('couscous_lamb', 'Couscous with lamb and vegetables', 'dish', 'main meat gluten tunisian', 350, '1 plate', C(25029, 'Couscous w mutton'), de='Couscous mit Lamm und Gemüse', fr="Couscous à l'agneau", ar='كسكسي بالعلوش')
F('couscous_chicken', 'Couscous with chicken and vegetables', 'dish', 'main meat gluten tunisian', 350, '1 plate', C(25138, 'Couscous w chicken'), de='Couscous mit Hähnchen und Gemüse', fr='Couscous au poulet', ar='كسكسي بالدجاج')
F('couscous_fish', 'Couscous with fish', 'dish', 'main fish gluten tunisian', 350, '1 plate', C(25107, 'Couscous w fish'), de='Couscous mit Fisch', fr='Couscous au poisson', ar='كسكسي بالحوت')
F('couscous_vegetables', 'Couscous with vegetables', 'dish', 'main gluten tunisian', 350, '1 plate', C(25150, 'Couscous with vegetables'), de='Couscous mit Gemüse', fr='Couscous aux légumes', ar='كسكسي بالخضرة')
F('brik_egg', 'Brik with egg', 'dish', 'main egg gluten tunisian fried countable', 110, '1 brik', C(25557, 'Fritter, filled with eggs (filo pastry)'), de='Brik mit Ei', fr="Brik à l'œuf", ar='بريك بالعظم')
F('lablabi', 'Lablabi (chickpea soup with bread)', 'dish', 'main soup breakfast gluten tunisian', 400, '1 bowl',
  R('lablabi without egg or tuna', [('boiled chickpeas', chickpeas_cooked, 200), ('cooking water', WATER, 250), ('stale French bread', french_bread, 60), ('olive oil', olive_oil, 10), ('harissa', harissa, 10)], 530),
  de='Lablabi (Kichererbsensuppe mit Brot)', fr='Lablabi (soupe de pois chiches)', ar='لبلابي')
F('ojja_merguez', 'Ojja with merguez (eggs in spicy tomato sauce)', 'dish', 'main meat egg tunisian', 300, '1 plate',
  R('ojja merguez, simmered', [('tomatoes', tomato_raw, 300), ('green peppers', green_pepper_raw, 100), ('cooked merguez', merguez, 100), ('eggs', egg_raw, 100), ('olive oil', olive_oil, 15), ('harissa', harissa, 10), ('garlic', garlic_raw, 5)], 520),
  de='Ojja mit Merguez', fr='Ojja aux merguez', ar='عجة بالمرقاز')
F('chakchouka', 'Chakchouka (eggs poached in tomato and pepper sauce)', 'dish', 'main egg tunisian', 300, '1 plate',
  R('chakchouka, simmered', [('tomatoes', tomato_raw, 300), ('green peppers', green_pepper_raw, 150), ('onion', onion_raw, 80), ('eggs', egg_raw, 100), ('olive oil', olive_oil, 15), ('harissa', harissa, 5)], 540),
  de='Schakschuka', fr='Chakchouka', ar='شكشوكة')
F('mloukhia', 'Mloukhia (jute-leaf stew with beef)', 'dish', 'main meat tunisian', 250, '1 plate', C(25175, 'Molokhia, jute and beef-based meal'), de='Mloukhia (Jutekraut-Eintopf mit Rind)', fr='Mloukhia au bœuf', ar='ملوخية')
F('kafteji', 'Kafteji (fried vegetables with egg)', 'dish', 'main egg tunisian fried', 250, '1 plate',
  R('kafteji, vegetables fried then chopped with egg', [('potatoes', potato_raw, 300), ('green peppers', green_pepper_raw, 150), ('tomatoes', tomato_raw, 150), ('pumpkin', squash_raw, 150), ('eggs', egg_raw, 100), ('absorbed frying oil', sunflower_oil, 45)], 640),
  de='Kafteji (frittiertes Gemüse mit Ei)', fr='Kafteji', ar='كفتاجي')
F('tajine_tunisian', 'Tunisian tajine (baked egg, chicken and cheese)', 'dish', 'main meat egg dairy tunisian', 200, '1 thick slice',
  R('Tunisian baked tajine', [('eggs', egg_raw, 300), ('roasted chicken breast', chicken_breast, 200), ('boiled potatoes', potato_boiled, 150), ('Emmental-type cheese', swiss, 80), ('parsley', parsley, 20), ('olive oil', olive_oil, 15)], 690),
  de='Tunesische Tajine (Eier-Hähnchen-Auflauf)', fr='Tajine tunisien', ar='طاجين تونسي')
F('chorba_frik', 'Chorba frik (soup with meat and green wheat)', 'dish', 'main soup meat gluten tunisian', 350, '1 bowl', C(25915, 'Soup, chorba frik'), de='Chorba Frik (Suppe mit Fleisch und Grünkern)', fr='Chorba frik', ar='شربة فريك')
F('makroudh', 'Makroudh (semolina and date pastry)', 'snack', 'sweet gluten honey tunisian fried countable', 40, '1 piece',
  R('makroudh, fried and dipped in honey syrup', [('durum semolina', semolina, 500), ('date paste', dates, 250), ('oil in the dough', olive_oil, 120), ('absorbed frying oil', sunflower_oil, 40), ('absorbed honey syrup', honey, 120), ('water', WATER, 50)], 1050),
  de='Makroudh (Grieß-Dattel-Gebäck)', fr='Makroud', ar='مقروض')
F('baklava', 'Baklava', 'snack', 'sweet gluten nuts tunisian countable dairy honey', 40, '1 piece', C(23300, 'Baklava'), de='Baklava', fr='Baklava', ar='بقلاوة')
F('halva', 'Halva (chamia)', 'snack', 'sweet sesame tunisian', 30, '1 slice', U(167996, 'halavah, plain'), de='Halva', fr='Halva (chamia)', ar='شامية')
F('mint_tea', 'Mint tea, sweetened', 'drink', 'tunisian sweet', 100, '1 small glass',
  R('sweet mint tea', [('brewed tea', tea, 92), ('sugar', sugar, 8)], 100),
  de='Minztee, gesüßt', fr='Thé à la menthe sucré', ar='تاي بالنعناع')

# ---- German dishes ------------------------------------------------------------------------
F('linseneintopf', 'Lentil stew with potatoes (Linseneintopf, meat-free)', 'dish', 'main soup german', 400, '1 bowl',
  R('meat-free lentil stew', [('dry lentils', lentils_raw, 250), ('potatoes', potato_raw, 300), ('carrots', carrot_raw, 150), ('onion', onion_raw, 100), ('rapeseed oil', canola_oil, 15), ('water', WATER, 1100)], 1700),
  de='Linseneintopf (ohne Fleisch)', fr='Potée de lentilles (sans viande)', ar='شربة عدس')
F('erbseneintopf', 'Split pea stew with ham (Erbseneintopf)', 'dish', 'main soup meat pork german', 400, '1 bowl', U(171555, 'Soup, pea, split with ham, canned, chunky'), de='Erbseneintopf mit Schinken', fr='Potée de pois cassés au jambon')
F('kaesespaetzle', 'Käsespätzle (egg noodles with cheese and onions)', 'dish', 'main gluten egg dairy german', 300, '1 plate',
  R('Käsespätzle', [('Spätzle', spaetzle, 400), ('Emmental', swiss, 150), ('onions', onion_raw, 100), ('butter', butter, 20)], 630),
  de='Käsespätzle', fr='Spätzle au fromage')
F('doner_kebab', 'Döner kebab in pita with salad', 'dish', 'main meat gluten german', 300, '1 döner', C(25428, 'Sandwich made with pita bread, kebab'), de='Döner Kebab', fr='Kebab en pain pita', ar='كباب / شاورما')
F('gulasch', 'Beef stew (Gulasch / Eintopf)', 'dish', 'main meat german', 300, '1 bowl', U(173330, 'Beef stew, canned'), de='Rindergulasch / Eintopf', fr='Ragoût de bœuf')
F('apfelschorle', 'Apple spritzer (Apfelschorle)', 'drink', 'german', 300, '1 glass',
  R('apple juice mixed half and half with sparkling water', [('apple juice', apple_juice, 50), ('sparkling water', WATER, 50)], 100),
  de='Apfelschorle', fr='Jus de pomme coupé à l\'eau gazeuse')
F('apple_strudel', 'Apple strudel', 'snack', 'sweet gluten german dairy', 100, '1 slice', U(175032, 'Strudel, apple'), de='Apfelstrudel', fr='Strudel aux pommes')
F('lebkuchen', 'Gingerbread (Lebkuchen)', 'snack', 'sweet gluten honey german egg', 40, '1 piece', C(23200, 'Gingerbread'), de='Lebkuchen', fr="Pain d'épices")
F('rice_pudding', 'Rice pudding (Milchreis)', 'snack', 'sweet dairy german', 150, '1 pot', U(168782, 'Puddings, rice, ready-to-eat'), de='Milchreis', fr='Riz au lait', ar='أرز بالحليب')

# ---- Other common dishes ------------------------------------------------------------------
F('pizza_cheese', 'Cheese pizza', 'dish', 'main gluten dairy', 200, '2 slices', U(170317, 'Pizza, cheese topping, regular crust'), de='Pizza Margherita', fr='Pizza au fromage', ar='بيتزا')
F('hamburger', 'Hamburger, plain', 'dish', 'main meat gluten', 110, '1 burger', U(170693, 'hamburger; single, regular patty; plain'), de='Hamburger', fr='Hamburger', ar='همبرغر')
F('lasagne', 'Lasagne with meat sauce', 'dish', 'main meat gluten dairy', 300, '1 portion', U(172114, 'Lasagna with meat sauce, frozen, prepared'), de='Lasagne Bolognese', fr='Lasagnes à la bolognaise', ar='لازانيا')
F('spaghetti_bolognese', 'Spaghetti bolognese', 'dish', 'main meat gluten', 350, '1 plate', C(25085, 'Bolognese-style pasta'), de='Spaghetti Bolognese', fr='Spaghetti bolognaise', ar='مقرونة بالصلصة واللحم')
F('chili_con_carne', 'Chili con carne', 'dish', 'main meat', 300, '1 bowl', C(25111, 'Chili con carne'), de='Chili con Carne', fr='Chili con carne')
F('minestrone', 'Minestrone (vegetable soup)', 'dish', 'soup gluten', 300, '1 bowl', U(171550, 'Soup, minestrone, canned, chunky'), de='Minestrone', fr='Minestrone', ar='شربة خضرة')
F('tomato_soup', 'Tomato soup', 'dish', 'soup', 300, '1 bowl', U(171176, 'Soup, tomato, canned, prepared with equal volume water'), de='Tomatensuppe', fr='Soupe de tomates')

# ---- Snacks and sweets --------------------------------------------------------------------
F('dark_chocolate', 'Dark chocolate (70-85% cocoa)', 'snack', 'sweet', 20, '2 squares', U(170273, 'Chocolate, dark, 70-85%'), de='Zartbitterschokolade', fr='Chocolat noir', ar='شوكولاتة داكنة')
F('milk_chocolate', 'Milk chocolate', 'snack', 'sweet dairy', 20, '2 squares', U(167587, 'Candies, milk chocolate'), de='Milchschokolade', fr='Chocolat au lait', ar='شوكولاتة بالحليب')
F('butter_biscuits', 'Butter biscuits', 'snack', 'sweet gluten dairy german', 25, '4 biscuits', U(174950, 'Cookies, butter'), de='Butterkekse', fr='Petits-beurre', ar='بسكويت')
F('granola_bar', 'Granola bar', 'snack', 'gluten honey', 25, '1 bar', U(167542, 'granola bars, hard, plain'), de='Müsliriegel', fr='Barre de céréales')
F('potato_crisps', 'Potato crisps', 'snack', 'salty', 30, '1 small bag', U(169677, 'potato chips, plain, salted'), de='Kartoffelchips', fr='Chips', ar='شيبس')
F('pretzel_sticks', 'Pretzel sticks', 'snack', 'salty gluten german', 30, '1 handful', U(167555, 'pretzels, hard, plain, salted'), de='Salzstangen', fr='Sticks bretzel')
F('popcorn', 'Popcorn, air-popped', 'snack', 'wholegrain', 20, '1 bowl', U(167959, 'popcorn, air-popped'), de='Popcorn (ohne Fett)', fr='Pop-corn nature', ar='فشار')
F('ice_cream', 'Vanilla ice cream', 'snack', 'sweet dairy', 70, '1 scoop', U(167575, 'Ice creams, vanilla'), de='Vanilleeis', fr='Glace à la vanille', ar='مثلجات')
F('pound_cake', 'Butter cake (Rührkuchen)', 'snack', 'sweet gluten egg dairy', 60, '1 slice', U(172704, 'Cake, pound'), de='Rührkuchen', fr='Quatre-quarts', ar='كعك')
F('vanilla_pudding', 'Vanilla pudding', 'snack', 'sweet dairy german', 125, '1 pot', U(169608, 'Puddings, vanilla, ready-to-eat'), de='Vanillepudding', fr='Crème dessert à la vanille')

# ---- Drinks worth counting ----------------------------------------------------------------
F('orange_juice', 'Orange juice', 'drink', 'breakfast', 200, '1 glass', U(169098, 'Orange juice, raw'), de='Orangensaft', fr="Jus d'orange", ar='عصير برتقال')
F('apple_juice', 'Apple juice', 'drink', '', 200, '1 glass', apple_juice, de='Apfelsaft', fr='Jus de pomme', ar='عصير تفاح')
F('cola', 'Cola', 'drink', 'sweet', 330, '1 can', U(174852, 'carbonated, cola, regular'), de='Cola', fr='Cola', ar='كولا')
F('lemonade', 'Lemonade', 'drink', 'sweet tunisian', 250, '1 glass', U(173217, 'Lemonade, frozen concentrate, white, prepared with water'), de='Zitronenlimonade', fr='Citronnade', ar='سيترونادة')
F('chocolate_milk', 'Chocolate milk, reduced fat', 'drink', 'dairy sweet', 250, '1 glass', U(170880, 'Milk, chocolate, fluid, commercial, reduced fat'), de='Kakao / Schokomilch', fr='Lait chocolaté', ar='حليب بالشوكولاتة')
F('almond_drink', 'Almond drink, unsweetened', 'drink', 'nuts', 250, '1 glass', U(174832, 'almond milk, unsweetened'), de='Mandeldrink, ungesüßt', fr="Boisson à l'amande sans sucre")
F('beer', 'Beer', 'drink', 'alcohol gluten german', 330, '1 small bottle', U(168746, 'Alcoholic beverage, beer, regular'), de='Bier', fr='Bière')
F('wine_red', 'Red wine', 'drink', 'alcohol', 125, '1 glass', U(173190, 'wine, table, red'), de='Rotwein', fr='Vin rouge')

# ---- Output -------------------------------------------------------------------------------
with open(out_path, 'w', encoding='utf-8') as f:
    f.write('[\n')
    f.write(',\n'.join('  ' + json.dumps(x, ensure_ascii=False) for x in FOODS))
    f.write('\n]\n')

est = sum(1 for x in FOODS if x.get('estimate'))
print(len(FOODS), 'foods;', est, 'estimates;',
      'de', sum('de' in x['name'] for x in FOODS), 'fr', sum('fr' in x['name'] for x in FOODS), 'ar', sum('ar' in x['name'] for x in FOODS))
bad = 0
for x in FOODS:
    n = x['per100g']
    e = 4 * n['protein'] + 4 * n['carbs'] + 9 * n['fat'] + 2 * n['fibre']
    if abs(e - n['kcal']) > max(0.15 * n['kcal'], 8):
        bad += 1
        print('ENERGY MISMATCH', x['id'], n, round(e))
print('energy mismatches:', bad)
groups = {}
for x in FOODS:
    groups[x['group']] = groups.get(x['group'], 0) + 1
print(groups)
