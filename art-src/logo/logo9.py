# Generates 술자리 logo (잔 속 공산) from Gemini-approved geometry (2048 grid).
import sys
BG="#17171b"; RED="#c8372d"; HANJI="#f2ece1"; INK="#151412"
def build(wall=68, rim=50, bottom=100, gap=52, base=102, pad_scale=1.0, bg=True, rx=0, size=2048, cy_shift=0):
    k=0.1667  # side slope dx/dy
    cx=1024
    top=409; bot=1483
    half_top=(1612-434)/2
    ot_l=cx-half_top; ot_r=cx+half_top
    ob_l=ot_l+k*(bot-top); ob_r=ot_r-k*(bot-top)
    it=top+rim; ib=bot-bottom
    # inner wall: offset horizontally by wall
    il=lambda y: ot_l+k*(y-top)+wall
    ir=lambda y: ot_r-k*(y-top)-wall
    by0=bot+gap; by1=by0+base
    outer=f"M{ot_l:.1f},{top} L{ot_r:.1f},{top} L{ob_r:.1f},{bot} L{ob_l:.1f},{bot} Z"
    inner=f"M{il(it):.1f},{it} L{ir(it):.1f},{it} L{ir(ib):.1f},{ib} L{il(ib):.1f},{ib} Z"
    # moon & hill relative to inner box
    ih=ib-it
    moon_cy=it+(767.5-460)/922*ih; moon_r=153/922*ih
    hy=lambda y: it+(y-460)/922*ih
    hill=(f"M{il(ib)-200:.1f},{hy(1225):.1f} L{il(hy(1215)):.1f},{hy(1215):.1f} "
          f"C{820},{hy(1200):.1f} {880},{hy(1076):.1f} {cx},{hy(1076):.1f} "
          f"C{1168},{hy(1076):.1f} {1228},{hy(1200):.1f} {ir(hy(1215)):.1f},{hy(1215):.1f} "
          f"L{ir(ib)+200:.1f},{hy(1225):.1f} L{ir(ib)+200:.1f},{ib+10} L{il(ib)-200:.1f},{ib+10} Z")
    # fit: content spans top..by1 ; center vertically
    content_h=by1-top; content_w=ot_r-ot_l
    s=pad_scale
    ty=(2048-content_h*s)/2 - top*s + cy_shift
    tx=cx*(1-s)
    g=(f'<g transform="translate({tx:.2f},{ty:.2f}) scale({s})">'
       f'<defs><clipPath id="in"><path d="{inner}"/></clipPath></defs>'
       f'<path d="{outer}" fill="{HANJI}"/>'
       f'<g clip-path="url(#in)"><rect x="0" y="0" width="2048" height="2048" fill="{RED}"/>'
       f'<circle cx="{cx}" cy="{moon_cy:.1f}" r="{moon_r:.1f}" fill="{HANJI}"/>'
       f'<path d="{hill}" fill="{INK}"/></g>'
       f'<rect x="{ob_l:.1f}" y="{by0}" width="{ob_r-ob_l:.1f}" height="{base}" fill="{HANJI}"/></g>')
    b=f'<rect width="2048" height="2048" rx="{rx}" fill="{BG}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 2048">{b}{g}</svg>'
if __name__=="__main__":
    out=sys.argv[1]
    open(out+"/logo.svg","w").write(build())
    # favicon: bigger mark, thicker walls, rounded tile
    open(out+"/favicon.svg","w").write(build(wall=120, rim=95, bottom=150, gap=80, base=140, pad_scale=1.3, rx=400))
    # maskable: mark inside 80% safe zone, full-bleed bg
    open(out+"/maskable.svg","w").write(build(pad_scale=1.05, rx=0))

def export(pub):
    import cairosvg, io
    from PIL import Image
    v={'logo':build(), 'fav':build(wall=120, rim=95, bottom=150, gap=80, base=140, pad_scale=1.3, rx=400),
       'tile':build(pad_scale=1.25, rx=400), 'apple':build(pad_scale=1.2, rx=0), 'mask':build(pad_scale=0.9, rx=0)}
    def png(key,size,path):
        cairosvg.svg2png(bytestring=v[key].encode(),output_width=size,output_height=size,write_to=path)
    png('fav',16,pub+'/favicon-16x16.png'); png('fav',32,pub+'/favicon-32x32.png'); png('fav',96,pub+'/favicon-96x96.png')
    png('apple',180,pub+'/apple-touch-icon.png')
    png('tile',192,pub+'/icon-192.png'); png('tile',512,pub+'/icon-512.png')
    png('mask',192,pub+'/icon-192-maskable.png'); png('mask',512,pub+'/icon-512-maskable.png')
    ims=[Image.open(io.BytesIO(cairosvg.svg2png(bytestring=v['fav'].encode(),output_width=s,output_height=s))).convert('RGBA') for s in (48,32,16)]
    ims[0].save(pub+'/favicon.ico',format='ICO',sizes=[(16,16),(32,32),(48,48)],append_images=ims[1:])
    open(pub+'/favicon.svg','w').write(v['fav'])
    open(pub+'/logo.svg','w').write(v['logo'])
