# Extract the X5 rows from EPA MY2019 using the Python standard library.
import os;os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import csv
output=[]
with ZipFile('docs/x5-reference/19epa.xlsx') as book:
    strings = [''.join(s.itertext()) for s in ET.fromstring(book.read('xl/sharedStrings.xml'))]
    rows = ET.fromstring(book.read('xl/worksheets/sheet1.xml')).find('{*}sheetData')
    for i,row in enumerate(rows):
        data = {}
        for c in row:
            value=c.findtext('{*}v')
            if value:
                data[c.get('r').rstrip('0123456789')] = strings[int(value)] if c.get('t')=='s' else value
        if not i:
            header=data
        row_data={header.get(k,k):v for k,v in data.items()}
        if row_data.get('Represented Test Veh Model')=='X5 xDrive40i':
            output.append({k:v for k,v in row_data.items() if k in (
                'Model Year','Represented Test Veh Model','Test Vehicle ID','Test Number',
                'Test Category','Equivalent Test Weight (lbs.)','Axle Ratio','N/V Ratio',
                'Test Originator','Analytically Derived FE?') or k.startswith('Target Coef')})
with open('docs/x5-reference/epa-x5.csv','w',newline='') as file:
    writer=csv.DictWriter(file,fieldnames=output[0])
    writer.writeheader()
    writer.writerows(output)
