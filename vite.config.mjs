import {randomBytes} from 'node:crypto';

const student = {id:'BCC-DEMO', name:'Demo Student'};
const timetable = [
  {day:'Monday', time:'08:00–09:30', subject:'Introduction to Computing', room:'DEMO-101'},
  {day:'Monday', time:'10:00–11:30', subject:'Purposive Communication', room:'DEMO-102'},
  {day:'Wednesday', time:'09:00–11:00', subject:'Computer Programming', room:'DEMO-LAB'},
  {day:'Friday', time:'13:00–14:30', subject:'Mathematics in the Modern World', room:'DEMO-103'}
];
const schedules = new Map([[student.id,timetable]]);

function studentApi(){
  const sessions=new Map();
  return async function handle(req,res,next){
    const path=req.url?.split('?')[0];
    if(!path?.startsWith('/api/student/'))return next();
    const token=/(?:^|;\s*)bcc_session=([\da-f]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
    const session=sessions.get(token);
    const now=Date.now();
    if(session && session.until<=now)sessions.delete(token);
    const account=sessions.get(token)?.id;
    const cookie=(value,age)=>'bcc_session='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age+(req.socket.encrypted?'; Secure':'');
    function reply(code,data){
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(data));
    }
    if(req.method==='POST' && path==='/api/student/login'){
      if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(415,{});
      let body='';
      for await(const chunk of req){
        body+=chunk;
        if(body.length>2048)return reply(413,{});
      }
      let credentials;
      try{credentials=JSON.parse(body);}catch{return reply(400,{});}
      if(credentials?.id?.toString().trim().toUpperCase()!==student.id || credentials?.password!=='CampusDemo1')
        return reply(401,{});
      for(const [key,item] of sessions)if(item.until<=now)sessions.delete(key);
      const key=randomBytes(32).toString('hex');
      sessions.delete(token);
      sessions.set(key,{id:student.id,until:now+8*3600000});
      res.setHeader('Set-Cookie',cookie(key,8*3600));
      return reply(200,student);
    }
    if(req.method==='POST' && path==='/api/student/logout'){
      sessions.delete(token);
      res.setHeader('Set-Cookie',cookie('',0));
      return reply(200,{});
    }
    if(!account)return reply(401,{});
    if(req.method==='GET' && path==='/api/student/session')return reply(200,student);
    if(req.method==='GET' && path==='/api/student/schedule')return reply(200,schedules.get(account));
    return reply(404,{});
  };
}

export default {
  plugins:[{
    name:'campus-student-api',
    configureServer(server){server.middlewares.use(studentApi());},
    configurePreviewServer(server){server.middlewares.use(studentApi());}
  }]
};
