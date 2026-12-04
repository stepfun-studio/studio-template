"""Make review sheets from actual browser screenshots; no fabricated scene frames."""
from pathlib import Path
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parent.parent/'验收/室内精修'
for weather in ['sun','rain','snow']:
    sheet=Image.new('RGB',(1440,1560),'#ece6d8');d=ImageDraw.Draw(sheet)
    for index,shop in enumerate(['mart','coffee','diner','bar','room']):
        image=Image.open(root/f'07-web-{shop}-{weather}.png').convert('RGB');image.thumbnail((720,500))
        x=index%2*720;y=index//2*520;sheet.paste(image,(x,y));d.text((x+16,y+501),f'{shop} / {weather}',fill='#24352f')
    sheet.save(root/f'08-review-{weather}.jpg',quality=91)
