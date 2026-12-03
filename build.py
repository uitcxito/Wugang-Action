from pathlib import Path
import base64, sys
root=Path(__file__).resolve().parent / 'src'
target=Path(sys.argv[1])
def inline_image(name):
    image=root/name
    return ('data:image/webp;base64,'+base64.b64encode(image.read_bytes()).decode()) if image.exists() else ''
shell=(root/'shell.html').read_text().replace('</style>',(root/'film.css').read_text()+'</style>')
assets='const battleArt = new Image();\n'
if data:=inline_image('battle.webp'):
    assets+='battleArt.src = "'+data+'";\n'
assets+='const terrainArt = {};\n'
for key in ('field','raid'):
    if data:=inline_image(key+'.webp'):
        assets+=f'terrainArt.{key}=new Image();terrainArt.{key}.src="{data}";\n'
assets+='const supportStills = '+str({key:inline_image(key+'.webp') for key in ('light','fighter','heli','bomber','rush','troops')})+';\n'
assets+='const filmStills = '+str([inline_image(x+'.webp') for x in ('infantry','tank','jet')])+';\n'
parts=[shell, assets]+[(root/x).read_text() for x in ['command.js','controls.js','models.js','campaign.js','fronts.js','front-ui.js','city.js','cinema.js']]
parts.append('''
const requestedMission=missions.find(item=>item.id===new URLSearchParams(location.search).get('mission'));
if (!loadGame()) {
  if (requestedMission) mission=requestedMission;
  reset();
} else if (requestedMission && mission.id!==requestedMission.id) {
  if (byId('reportDialog').open) byId('reportDialog').close();
  markMission(requestedMission);
  byId('missionDialog').showModal();
}
requestAnimationFrame(renderCity);
</script></body></html>''')
tmp=target.with_suffix('.tmp')
tmp.write_text('\n'.join(parts))
tmp.replace(target)
