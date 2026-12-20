"""Turns the downloaded USDA SR Legacy CSV folder and the two Ciqual 2020 XLS files (English and
French) into the compact usda.tsv and ciqual.tsv that build_foods.py reads.

Downloads used:
  https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
  https://zenodo.org/records/4770202 (Ciqual 2020, English) and https://zenodo.org/records/4770600 (French)

usage: python3 -I make_lookup_tables.py <usda csv folder> <ciqual_eng.xls> <ciqual_fr.xls> <folder with xlrd> <output folder>
"""
import csv, sys
base, ciq_en, ciq_fr, pylib, out = sys.argv[1:6]
sys.path.insert(0, pylib)
import xlrd
foods = {}
with open(base + '/food.csv', newline='', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        foods[r['fdc_id']] = {'d': r['description']}
want = {'1008': 'kcal', '1003': 'p', '1004': 'f', '1005': 'c', '1079': 'fib', '1221': 'alc', '1051': 'water'}
with open(base + '/food_nutrient.csv', newline='', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        k = want.get(r['nutrient_id'])
        if k and r['fdc_id'] in foods:
            foods[r['fdc_id']][k] = r['amount']
with open(out + '/usda.tsv', 'w', encoding='utf-8') as o:
    for i, v in foods.items():
        o.write('\t'.join([i, v['d']] + [v.get(k, '') for k in ('kcal', 'p', 'c', 'f', 'fib', 'alc', 'water')]) + '\n')
def num(s):
    s = str(s).strip().replace(',', '.')
    if s in ('', '-'): return ''
    if s.startswith('<'): return '0' if True else s
    if s == 'traces': return '0'
    return s
en = xlrd.open_workbook(ciq_en).sheet_by_index(0)
fr = xlrd.open_workbook(ciq_fr).sheet_by_index(0)
frn = {int(fr.cell_value(i, 6)): fr.cell_value(i, 7) for i in range(1, fr.nrows)}
with open(out + '/ciqual.tsv', 'w', encoding='utf-8') as o:
    for i in range(1, en.nrows):
        r = en.row_values(i)
        code = int(r[6])
        o.write('\t'.join([str(code), r[7], frn.get(code, ''), num(r[10]) or num(r[12]), num(r[14]) or num(r[15]), num(r[16]), num(r[17]), num(r[26]), num(r[29]), num(r[13])]) + '\n')
