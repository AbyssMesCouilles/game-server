const {matchMaker}=require("colyseus");
const {rooms}=require("./registry");

// Unanimité des participants encore connectés. La nouvelle salle reprend
// les règles uniquement, jamais les identifiants de session ni l'état du combat.
module.exports=function rematch(room,options){
  const rules={};
  for(const k of ["map","mode","format","mutator","nearNames","variant","rounds","teams","spectators",
    "loseInv","startPistol","city","dlvl","dinf","dextra","dmut","ultimate","weapons","privacy"])
    if(Object.hasOwn(options,k))rules[k]=options[k];
  const votes=new Set();
  let starting=false;
  room.onMessage("rematch",async client=>{
    if(starting || !(room.state.phase==="end" || room.horde?.ended))return;
    const ids=room.clients.filter(c=>room.state.players.get(c.sessionId)?.spec===false).map(c=>c.sessionId);
    if(!ids.includes(client.sessionId) || !room.ready(client.sessionId,"rematch",400))return;
    votes.add(client.sessionId);
    const n=ids.filter(id=>votes.has(id)).length;
    room.broadcast("ballot",{n,total:ids.length});
    if(n!==ids.length || (room.expected && ids.length<room.expected))return;
    starting=true;
    try{
      const next=await matchMaker.createRoom("playground",rules);
      const game=rooms.get(next.roomId);
      if(!game)throw Error("Salle indisponible");
      game.owner=room.owner;
      for(const acc of room.accs.values())game.allow(acc.id);
      room.broadcast("encore",{id:next.roomId});
    }catch(err){
      starting=false;votes.clear();
      room.broadcast("ballot",{n:0,total:ids.length,retry:true});
      console.warn("Revanche indisponible",err.message);
    }
  });
};
