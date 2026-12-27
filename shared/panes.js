// Même ordre des vitres pour les collisions, le maillage et les arrivées en cours de partie.
function panes(m) {
  const window = b=>b.look==="glass" && b.min && b.max;
  let i=0;
  const pane = b=>({...b, id:"pane"+i++,mat:"glass",pass:false,brk:true,climbable:false});
  const boxes=(m.boxes||[]).map(b=>window(b)?pane(b):b), decor=[];
  for(const d of m.decor||[]) if(window(d))boxes.push(pane(d));else decor.push(d);
  return i?{...m,boxes,decor}:m;
}
module.exports=panes;