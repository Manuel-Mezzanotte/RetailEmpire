"""Il guardaroba: che cosa c'è in people.glb oltre al corpo (docs/tecnica/modelli.md, 8.2). Ogni pezzo si chiama come la sua forma in
src/shared/wardrobe.json; `first`, `second` e `third` sono i colori della sua voce, in ordine.
"""
from people import bottoms, extras, gear, hair, shoes, tops

PIECES = (tops.hoodie, tops.tee, tops.sweater, tops.shirt, tops.jacket, tops.vest,
          bottoms.jeans, bottoms.chinos, bottoms.shorts, bottoms.skirt,
          shoes.sneakers, shoes.boots, shoes.flats,
          hair.quiff, hair.ponytail, hair.bob, hair.loose, hair.curls, hair.bun, hair.crop, hair.crown,
          extras.cap, extras.beanie, extras.round_glasses, extras.square_glasses,
          tops.cardigan, tops.coat, extras.sun_hat, gear.backpack, gear.satchel, gear.purse, gear.camera)
