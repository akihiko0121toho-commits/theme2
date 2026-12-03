import { world, places, obstacles } from './data.js';

export function canStand(x,y) {
  const r = 11;
  return x >= r && x <= world.width-r && y >= r && y <= world.height-r
    && !obstacles.some(([left,top,w,h]) => x+r > left && x-r < left+w && y+r > top && y-r < top+h);
}

export function findPlace(point) {
  return places.find(({ lot:[x,y,w,h] }) => point.x >= x && point.x < x+w && point.y >= y && point.y < y+h);
}

export function drawWorld(ctx, point, time, progress, nearby) {
  const box = (x,y,w,h,color) => { ctx.fillStyle=color; ctx.fillRect(x,y,w,h); };
  const tree = (x,y) => {
    box(x-10,y+8,29,12,'#55715040');
    box(x-4,y+1,8,20,'#6c5d4a');
    box(x-14,y-12,28,24,'#567755');
    box(x-10,y-17,20,29,'#64875d');
    box(x-8,y-15,14,17,'#799761');
  };
  box(0,0,960,540,'#98ab76');
  for (let y=12;y<540;y+=19) {
    for (let x=(y%3)*9;x<960;x+=31) {
      const offset=(x*13+y*7)%22;
      box(x+offset,y,3,2,'#849762');
      if ((x+y)%4 === 0) box(x+offset+4,y+2,2,3,'#aabc84');
    }
  }
  box(0,210,960,91,'#b7a886');
  box(0,220,960,70,'#dbca9d');
  box(250,0,81,540,'#b7a886');
  box(260,0,60,540,'#d6c69b');
  box(536,0,61,540,'#b7a886');
  box(544,0,45,540,'#d6c69b');
  box(0,232,960,46,'#d9c49b');
  for (let x=8;x<956;x+=33) box(x,255,11,2,'#e6d6af');
  for (const place of places) {
    const [x,y,w,h] = place.lot;
    if (place.hidden) continue;
    box(x+3,y+6,w,h,'#65744b55');
    box(x,y,w,h,place.id==='park'?'#a7b381':'#c8ba93');
    for (let row=y+8;row<y+h;row+=18) box(x+4,row,w-8,1,'#f5e5b937');
    if (place.building) {
      const [bx,by,bw,bh] = place.building;
      const doorTop = place.id==='home';
      box(bx+7,by+6,bw,bh+4,'#4a49403f');
      box(bx,by+23,bw,bh-23,'#e3cba4');
      box(bx-5,by,bw+10,36,place.color);
      box(bx-5,by+31,bw+10,5,'#30333735');
      for (let col=bx+4;col<bx+bw;col+=10) box(col,by+4,2,24,'#fff8e225');
      for (const wx of [bx+16,bx+bw-37]) {
        box(wx,by+43,20,14,'#745d4d');
        box(wx+2,by+45,16,10,'#f2d895');
        box(wx+9,by+45,2,10,'#987c61');
      }
      box(place.x-9,doorTop?by:by+bh-18,18,18,'#624d43');
      box(place.x-6,doorTop?by+1:by+bh-17,12,15,'#926f59');
    }
    ctx.font='bold 15px "Yu Gothic", sans-serif';
    ctx.textAlign='center';
    const labelY=place.building ? (place.id==='home'?431:119) : place.y-17;
    const labelWidth=ctx.measureText(place.name).width+20;
    box(place.x-labelWidth/2,labelY-15,labelWidth,22,'#343b32ee');
    ctx.fillStyle='#fff3d4'; ctx.fillText(place.name,place.x,labelY);
  }
  for (const [x,y] of [[52,60],[220,50],[357,43],[495,47],[625,47],[788,45],[837,104],[884,151],[45,328],
                       [42,442],[62,483],[218,488],[352,484],[509,500],[627,427],[782,419],[799,454],[914,404],[888,480]]) tree(x,y);
  box(675,397,86,25,'#7f986959'); box(682,398,72,17,'#957351'); box(682,399,72,3,'#c29768');
  box(412,399,53,34,'#97a195'); box(417,403,43,24,'#749c9d'); box(422,407,31,2,'#acc4ba');
  box(869,240,18,17,'#735b48'); box(872,242,12,10,'#e4d3a7');
  for (const [x,y] of [[67,236],[327,233],[531,281],[803,277],[587,324]]) {
    box(x,y,3,16,'#5a614b'); box(x-3,y-2,9,6,'#ffe9a2');
  }
  if (progress > .56) box(0,0,960,540,`rgba(34,40,76,${(progress-.56)*.58})`);
  if (nearby) {
    const offset=Math.round(Math.sin(time/200)*2);
    box(nearby.x-4,nearby.y-5+offset,8,8,'#fff0a9');
    box(nearby.x-2,nearby.y-3+offset,4,4,'#9e6a42');
  }
  const { x,y }=point;
  box(x-10,y+5,20,6,'#4d544779');
  box(x-7,y-16,14,12,'#38362f');
  box(x-5,y-13,10,8,'#efd6ac');
  box(x-8,y-6,16,12,'#f6e8b5');
  box(x-8,y-6,4,12,'#c99c65');
  box(x-5,y+6,4,5,'#3f4b45'); box(x+1,y+6,4,5,'#3f4b45');
  box(x+4,y-3,6,6,'#a65e45');
}
