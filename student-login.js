export function setupStudentLogin(resetCampus){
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
  let active=false;

  function setPasswordVisible(visible){
    passwordInput.type=visible?'text':'password';
    if(!togglePassword)return;
    togglePassword.setAttribute('aria-pressed',String(visible));
    togglePassword.setAttribute('aria-label',visible?'Hide password':'Show password');
    togglePassword.classList.toggle('is-visible',visible);
  }
  function setLoading(loading,label='Sign in'){
    submit.disabled=loading;
    submit.classList.toggle('is-loading',loading);
    submit.setAttribute('aria-busy',String(loading));
    if(submitLabel)submitLabel.textContent=label;
  }
  function setStudent(student){
    active=Boolean(student);
    document.body.classList.toggle('signed-out',!active);
    world.inert=header.inert=!active;
    screen.hidden=active;
    document.querySelector('#student-name').textContent=student?.name??'';
    setPasswordVisible(false);
    if(!active){
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      list.replaceChildren();
      resetCampus();
      idInput.focus();
    }else{
      form.reset();
      document.querySelector('#account-button').focus();
    }
    window.dispatchEvent(new Event('resize'));
  }
  function loginError(message){
    errorText.textContent=message;
    error.hidden=!message;
    form.classList.toggle('has-error',Boolean(message));
    if(message){
      error.classList.remove('shake');
      void error.offsetWidth;
      error.classList.add('shake');
    }
  }
  async function checkSession(){
    const response=await fetch('/api/student/session');
    if(response.ok)setStudent(await response.json());
    else if(response.status===401)setStudent(null);
    else throw new Error('Session lookup failed');
  }

  submit.disabled=true;
  checkSession().catch(()=>loginError('Could not reach the campus server. Try signing in again.'))
    .finally(()=>{submit.disabled=false;});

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
  document.querySelector('#fill-demo').onclick=()=>{
    idInput.value='BCC-DEMO';
    passwordInput.value='CampusDemo1';
    loginError('');
    for(const input of [idInput,passwordInput]){
      input.classList.remove('prefilled');
      void input.offsetWidth;
      input.classList.add('prefilled');
    }
    submit.focus();
  };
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
      if(response.status===401){
        loginError('Incorrect Student ID or password. Try the demo credentials below.');
        passwordInput.focus();
        passwordInput.select();
        return;
      }
      if(!response.ok)throw new Error();
      setStudent(await response.json());
    }catch{loginError('Could not reach the campus server. Try again.');}
    finally{setLoading(false,'Sign in');}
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
      if(!active || !account.open)return;
      for(const entry of entries){
        const row=document.createElement('li');
        const title=document.createElement('strong');
        const detail=document.createElement('small');
        title.textContent=entry.subject;
        detail.textContent=[entry.day,entry.time,entry.room].join(' · ');
        row.append(title,detail);
        list.append(row);
      }
      status.textContent='';
    }catch{status.textContent='Could not load your timetable. Reopen Schedule to retry.';}
  };
  document.querySelector('#logout').onclick=async ()=>{
    try{
      const response=await fetch('/api/student/logout',{method:'POST'});
      if(!response.ok)throw new Error();
      loginError('');
      setStudent(null);
    }catch{status.textContent='Could not sign out. Please try again.';}
  };
  window.addEventListener('focus',()=>{
    if(active)fetch('/api/student/session').then(response=>{
      if(response.status===401)setStudent(null);
    }).catch(()=>{});
  });
}
