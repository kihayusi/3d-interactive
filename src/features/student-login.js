export function setupStudentLogin(campusReady){
  const screen=document.querySelector('#login-screen');
  const form=document.querySelector('#student-login');
  const error=document.querySelector('#login-error');
  const errorText=document.querySelector('#login-error-text')??error;
  const account=document.querySelector('#student-account');
  const status=document.querySelector('#account-status');
  const list=document.querySelector('#class-list');
  const world=document.querySelector('#world');
  const header=document.querySelector('header');
  const submit=form.querySelector('[type=submit]');
  const submitLabel=submit.querySelector('.btn-label');
  const togglePassword=form.querySelector('#toggle-password');
  const idInput=form.elements.id;
  const passwordInput=form.elements.password;
  const accountBtn=document.querySelector('#account-button');
  const headerLogout=document.querySelector('#header-logout');
  const guestBtn=document.querySelector('#guest-login');
  let currentStudent=null;
  let campus;
  let campusFailed=false;

  function setPasswordVisible(visible){
    passwordInput.type=visible?'text':'password';
    if(!togglePassword)return;
    togglePassword.setAttribute('aria-pressed',String(visible));
    togglePassword.setAttribute('aria-label',visible?'Hide password':'Show password');
    togglePassword.classList.toggle('is-visible',visible);
  }
  function setLoading(loading,label='Sign in'){
    if(campusFailed){
      loading=false;
      label='Campus unavailable';
    }else if(currentStudent && !campus){
      loading=true;
      label='Opening campus…';
    }
    submit.disabled=guestBtn.disabled=loading || campusFailed;
    submit.classList.toggle('is-loading',loading);
    submit.setAttribute('aria-busy',String(loading));
    if(submitLabel)submitLabel.textContent=label;
  }
  function setStudent(student){
    currentStudent=student;
    setLoading(false);
    if(student && !campus){
      return;
    }
    const active=Boolean(student);
    const isGuest=Boolean(student?.guest);
    document.body.classList.toggle('signed-out',!active);
    world.inert=header.inert=!active;
    screen.hidden=active;
    campus?.setStudent(student,verifySession);
    document.querySelector('#student-name').textContent=student?.name??'';
    if(accountBtn)accountBtn.hidden=isGuest;
    if(headerLogout){
      const label=isGuest?'Sign in':'Log out';
      const span=headerLogout.querySelector('span');
      if(span)span.textContent=label;
      headerLogout.setAttribute('aria-label',label);
    }
    setPasswordVisible(false);
    if(!active){
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      list.replaceChildren();
      campus?.resetCampus();
      idInput.focus();
    }else{
      form.reset();
      (isGuest?document.querySelector('#finder-button'):accountBtn)?.focus();
    }
    window.dispatchEvent(new Event('resize'));
  }
  function loginError(message){
    if(campusFailed)message='Could not load the 3D campus. Reload the page to try again.';
    errorText.textContent=message;
    error.hidden=!message;
    form.classList.toggle('has-error',Boolean(message));
    if(message){
      error.classList.remove('shake');
      void error.offsetWidth;
      error.classList.add('shake');
    }
  }
  async function checkSession(verifyExisting=false){
    const previous=currentStudent;
    if(verifyExisting && (!previous || previous.guest))return false;
    const response=await fetch('/api/student/session');
    const student=response.ok?await response.json():null;
    if(previous!==currentStudent)return false;
    if(student){
      if(previous?.id!==student.id)setStudent(student);
      return true;
    }
    if(response.status===401){
      setStudent(null);
      if(verifyExisting)loginError('Your session ended. Sign in again.');
      return false;
    }
    throw new Error('Session lookup failed');
  }

  const verifySession=()=>checkSession(true);
  campusReady.then(module=>{
    campus=module;
    if(currentStudent)setStudent(currentStudent);
  },()=>{
    campusFailed=true;
    setLoading(false);
    loginError();
  });

  submit.disabled=true;
  checkSession().catch(()=>loginError('Could not reach the campus server. Try signing in again.'))
    .finally(()=>{if(!currentStudent)setLoading(false);});

  if(togglePassword){
    togglePassword.onclick=()=>{
      setPasswordVisible(passwordInput.type==='password');
      passwordInput.focus();
    };
  }
  for(const input of [idInput,passwordInput]){
    input.addEventListener('input',()=>{
      if(!error.hidden)loginError('');
    });
  }
  if(guestBtn){
    guestBtn.onclick=()=>{
      loginError('');
      setStudent({id:'GUEST',name:'Guest Visitor',guest:true});
    };
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled)return;
    const id=idInput.value.trim();
    const password=passwordInput.value;
    if(!id){
      loginError('Please enter your Student ID.');
      idInput.focus();
      return;
    }
    if(!password){
      loginError('Please enter your password.');
      passwordInput.focus();
      return;
    }
    setLoading(true,'Signing in…');
    loginError('');
    try{
      const response=await fetch('/api/student/login',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id,password})
      });
      if(response.status===429){
        const payload=await response.json().catch(()=>({}));
        loginError(payload.error||'Too many failed attempts. Please wait and try again.');
        return;
      }
      if(response.status===401){
        loginError('Incorrect Student ID or password. Please try again.');
        passwordInput.focus();
        passwordInput.select();
        return;
      }
      if(!response.ok)throw new Error();
      const accountData=await response.json();
      if(accountData?.role==='admin'){
        window.location.assign(accountData.redirect||'/admin');
        return;
      }
      setStudent(accountData);
    }catch{loginError('Could not reach the campus server. Try again.');}
    finally{setLoading(false);}
  };
  document.querySelector('#account-button').onclick=async ()=>{
    list.replaceChildren();
    status.textContent='Loading timetable…';
    account.showModal();
    try{
      const response=await fetch('/api/student/schedule');
      if(response.status===401){setStudent(null);return;}
      if(!response.ok)throw new Error();
      const entries=await response.json();
      if(!currentStudent || !account.open)return;
      for(const entry of entries){
        const row=document.createElement('li');
        const info=document.createElement('div');
        info.className='class-info';
        const title=document.createElement('strong');
        const detail=document.createElement('small');
        title.textContent=entry.subject;
        detail.textContent=[entry.day,entry.time,entry.room].join(' · ');
        info.append(title,detail);
        row.append(info);
        if(entry.room){
          const navBtn=document.createElement('button');
          navBtn.type='button';
          navBtn.className='schedule-locate';
          navBtn.textContent='Locate';
          navBtn.setAttribute('aria-label',`Set ${entry.room} as destination`);
          navBtn.onclick=()=>{
            account.close();
            campus.selectRoom(entry.room);
          };
          row.append(navBtn);
        }
        list.append(row);
      }
      status.textContent='';
    }catch{status.textContent='Could not load your timetable. Reopen Schedule to retry.';}
  };
  async function handleLogout(triggerBtn){
    if(currentStudent?.guest){
      loginError('');
      setStudent(null);
      return;
    }
    if(triggerBtn)triggerBtn.disabled=true;
    try{
      const response=await fetch('/api/student/logout',{method:'POST'});
      if(!response.ok)throw new Error();
      loginError('');
      setStudent(null);
    }catch{
      if(account.open)status.textContent='Could not log out. Please try again.';
    }finally{
      if(triggerBtn)triggerBtn.disabled=false;
    }
  }
  for(const btn of [document.querySelector('#logout'),headerLogout]){
    if(btn)btn.onclick=()=>handleLogout(btn);
  }
  window.addEventListener('focus',()=>verifySession().catch(()=>{}));
}
