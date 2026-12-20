'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LifeOSCalendarPage=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const DAY_KEY_RE=/^\d{4}-\d{2}-\d{2}$/;
  const WEEKDAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

  function fallbackDayKey(d=new Date()){
    const x=d instanceof Date?d:new Date(d);
    const y=x.getFullYear(),m=String(x.getMonth()+1).padStart(2,'0'),day=String(x.getDate()).padStart(2,'0');
    return y+'-'+m+'-'+day;
  }
  function fallbackAddDays(n,from=new Date()){
    const x=new Date(from);x.setHours(12,0,0,0);x.setDate(x.getDate()+n);return x;
  }
  function fallbackWeekdayKey(key){
    const d=parseDayKey(key)||new Date();
    return (d.getDay()+6)%7;
  }
  function parseDayKey(value){
    if(typeof value!=='string'||!DAY_KEY_RE.test(value))return null;
    const parts=value.split('-').map(Number);
    const y=parts[0],m=parts[1],d=parts[2];
    if(!y||!m||!d)return null;
    const parsed=new Date(y,m-1,d,12,0,0,0);
    if(Number.isNaN(parsed.getTime())||parsed.getFullYear()!==y||parsed.getMonth()!==m-1||parsed.getDate()!==d)return null;
    return parsed;
  }
  function resolveProgressWindowStart(progressStartDate,now=new Date()){
    const parsed=progressStartDate?parseDayKey(progressStartDate):null;
    if(parsed)return parsed;
    return new Date(now.getFullYear(),0,1,12,0,0,0);
  }
  function normalizedStudyTarget(studyTargetMins){
    const n=Math.round(Number(studyTargetMins)||180);
    return Math.max(5,Math.min(1440,n));
  }
  function completedHabitDateSet(habit){
    const list=[];
    if(Array.isArray(habit&&habit.history))list.push(...habit.history);
    if(habit&&habit.doneDate)list.push(habit.doneDate);
    return new Set(list);
  }
  function studyHeatLevel(studyMins,targetMins){
    if(studyMins<=0)return 0;
    if(studyMins>=targetMins)return 3;
    if(studyMins>=targetMins*0.5)return 2;
    return 1;
  }
  function computeYearProgress(workspace,studyTargetMins,progressStartDate,now=new Date(),helpers={}){
    const dk=helpers.dayKey||fallbackDayKey;
    const ad=helpers.addDays||fallbackAddDays;
    const targetMins=normalizedStudyTarget(studyTargetMins);
    const startDate=resolveProgressWindowStart(progressStartDate,now);
    const endDate=ad(364,startDate);
    const startKey=dk(startDate);
    const endKey=dk(endDate);
    const todayDate=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12,0,0,0);
    const todayKey=dk(todayDate);

    const rawElapsed=Math.floor((todayDate.getTime()-startDate.getTime())/86400000)+1;
    const elapsedDays=Math.max(0,Math.min(365,rawElapsed));
    const cutoffKey=todayKey<endKey?todayKey:endKey;

    const studyDaySet=new Set();
    let totalStudyMins=0;
    for(const session of (workspace&&workspace.sessions)||[]){
      if(!session||!session.date||session.date<startKey||session.date>cutoffKey)continue;
      const m=Number(session.minutes)||0;
      if(m>0){totalStudyMins+=m;studyDaySet.add(session.date)}
    }

    let tasksDone=0;
    for(const task of (workspace&&workspace.tasks)||[]){
      if(!task||task.status!=='done')continue;
      const effectiveDate=task.due||(task.date==='today'?todayKey:'');
      if(effectiveDate&&effectiveDate>=startKey&&effectiveDate<=cutoffKey)tasksDone+=1;
    }

    let habitCheckIns=0;
    for(const habit of (workspace&&workspace.habits)||[]){
      for(const date of completedHabitDateSet(habit)){
        if(date>=startKey&&date<=cutoffKey)habitCheckIns+=1;
      }
    }

    const expectedStudyMins=elapsedDays*targetMins;
    const consistencyPct=expectedStudyMins>0?Math.min(100,Math.round((totalStudyMins/expectedStudyMins)*100)):0;
    const avgDailyMins=elapsedDays>0?Math.round(totalStudyMins/elapsedDays):0;

    return {
      startDate,endDate,startKey,endKey,elapsedDays,totalDays:365,
      totalStudyMins,expectedStudyMins,consistencyPct,avgDailyMins,
      activeStudyDays:studyDaySet.size,tasksDone,habitCheckIns,targetMins
    };
  }
  function buildMonthGrid(workspace,studyTargetMins,year,month,todayKey,helpers={}){
    const dk=helpers.dayKey||fallbackDayKey;
    const targetMins=normalizedStudyTarget(studyTargetMins);
    const firstOfMonth=new Date(year,month,1,12,0,0,0);
    const startWeekday=(firstOfMonth.getDay()+6)%7;
    const daysInMonth=new Date(year,month+1,0).getDate();
    const totalCells=Math.ceil((startWeekday+daysInMonth)/7)*7;

    const studyByDay=new Map();
    for(const session of (workspace&&workspace.sessions)||[]){
      if(!session||!session.date)continue;
      studyByDay.set(session.date,(studyByDay.get(session.date)||0)+(Number(session.minutes)||0));
    }

    const taskDays=new Set();
    for(const task of (workspace&&workspace.tasks)||[]){
      if(!task)continue;
      const effectiveDate=task.due||(task.date==='today'?todayKey:'');
      if(effectiveDate)taskDays.add(effectiveDate);
    }

    const habitDays=new Set();
    for(const habit of (workspace&&workspace.habits)||[]){
      for(const date of completedHabitDateSet(habit))habitDays.add(date);
    }

    const cells=[];
    for(let index=0;index<totalCells;index+=1){
      const cellDate=new Date(year,month,1+index-startWeekday,12,0,0,0);
      const isOutside=cellDate.getMonth()!==month;
      const key=dk(cellDate);
      const studyMins=isOutside?0:(studyByDay.get(key)||0);
      cells.push({
        key,date:cellDate,dayNumber:cellDate.getDate(),
        isOutside,isToday:key===todayKey,isFuture:!isOutside&&key>todayKey,
        studyMins,studyLevel:isOutside?0:studyHeatLevel(studyMins,targetMins),
        hasTasks:!isOutside&&taskDays.has(key),
        hasHabits:!isOutside&&habitDays.has(key)
      });
    }
    return cells;
  }
  function buildDaySnapshot(workspace,dateKey,todayKey,helpers={}){
    const wk=helpers.weekdayKey||fallbackWeekdayKey;
    const date=parseDayKey(dateKey)||new Date();
    const sessions=((workspace&&workspace.sessions)||[]).filter(session=>session&&session.date===dateKey);
    const studyMins=sessions.reduce((sum,session)=>sum+(Number(session.minutes)||0),0);

    const tasks=((workspace&&workspace.tasks)||[]).filter(task=>task&&(task.due===dateKey||(!task.due&&task.date==='today'&&dateKey===todayKey)));
    const completedTasks=tasks.filter(task=>task.status==='done').length;

    const weekday=wk(dateKey);
    const habits=((workspace&&workspace.habits)||[])
      .filter(habit=>habit&&(habit.frequency!=='selected'||(Array.isArray(habit.days)&&habit.days.includes(weekday))))
      .map(habit=>({habit,completed:completedHabitDateSet(habit).has(dateKey)}));
    const completedHabits=habits.filter(item=>item.completed).length;

    return {key:dateKey,date,sessions,studyMins,tasks,completedTasks,habits,completedHabits};
  }
  function sessionLabel(session){
    if(session&&session.subject)return session.topic?session.subject+' · '+session.topic:session.subject;
    return (session&&session.topic)||'Study session';
  }
  function formatMonthHeading(year,month){
    return new Date(year,month,1,12,0,0).toLocaleDateString('en-US',{month:'long',year:'numeric'});
  }
  function formatLongDayHeading(date,dateFormat,dk){
    if(dateFormat==='iso'){
      const weekday=date.toLocaleDateString('en-US',{weekday:'long'});
      return weekday+', '+(dk||fallbackDayKey)(date);
    }
    return date.toLocaleDateString(dateFormat==='mdy'?'en-US':'en-IN',{
      weekday:'long',day:'numeric',month:'short',year:'numeric'
    });
  }

  function create(deps){
    const {
      $,
      queryAll=()=>[],
      getState,
      getPrefs=()=>({}),
      dateLabel=(d)=>fallbackDayKey(d),
      addDays=fallbackAddDays,
      dayKey=fallbackDayKey,
      weekdayKey=fallbackWeekdayKey,
      studyTargetMins=()=>180,
      formatMinutes=(m)=>String(Math.round(Number(m)||0))+'m',
      safe=String
    }=deps;

    const initialNow=new Date();
    let viewYear=initialNow.getFullYear();
    let viewMonth=initialNow.getMonth();
    let selectedDayKey=null;

    function stepMonth(delta){
      const next=new Date(viewYear,viewMonth+delta,1,12,0,0);
      viewYear=next.getFullYear();
      viewMonth=next.getMonth();
      calendarPage();
    }
    function jumpToday(){
      const now=new Date();
      viewYear=now.getFullYear();
      viewMonth=now.getMonth();
      calendarPage();
    }
    function stepSelectedDay(delta){
      if(!selectedDayKey)return;
      const base=parseDayKey(selectedDayKey)||new Date();
      selectedDayKey=dayKey(addDays(delta,base));
      calendarPage();
    }
    function setSelectedDay(key){
      selectedDayKey=key||null;
      calendarPage();
    }

    function renderDayView(root,workspace,prefs,todayKey,targetMins){
      const snapshot=buildDaySnapshot(workspace,selectedDayKey,todayKey,{weekdayKey});
      const studyPct=Math.min(100,Math.round((snapshot.studyMins/targetMins)*100));
      const isFutureDay=selectedDayKey>todayKey;
      const dayEyebrow=selectedDayKey===todayKey?'Today · Daily record':isFutureDay?'Upcoming · Daily plan':'Daily record';
      const heading=formatLongDayHeading(snapshot.date,prefs.dateFormat||'dmy',dayKey);
      const studyBadgeClass=snapshot.studyMins>=targetMins?'status done':'status active';

      const sessionsHtml=snapshot.sessions.length
        ? snapshot.sessions.map(session=>'<div class="row"><div class="rowmain"><div class="rowtitle">'+safe(sessionLabel(session))+'</div><div class="rowsub">'+safe(session.type||'Study')+'</div></div><span class="status active">'+safe(formatMinutes(session.minutes))+'</span></div>').join('')
        : '<div class="empty">No study sessions logged on this date.</div>';

      const tasksHtml=snapshot.tasks.length
        ? snapshot.tasks.map(task=>{
            const done=task.status==='done';
            const sub=[task.category,task.estimate?task.estimate+'m':''].filter(Boolean).join(' · ');
            return '<div class="row'+(done?' done':'')+'"><span class="progress-check'+(done?' is-done':'')+'" aria-hidden="true">'+(done?'✓':'')+'</span><div class="rowmain"><div class="rowtitle">'+safe(task.title)+'</div>'+(sub?'<div class="rowsub">'+safe(sub)+'</div>':'')+'</div><span class="status '+(done?'done':'active')+'">'+(done?'Completed':'Planned')+'</span></div>';
          }).join('')
        : '<div class="empty">No tasks scheduled for this date.</div>';

      const habitsHtml=snapshot.habits.length
        ? snapshot.habits.map(item=>{
            const habit=item.habit,done=item.completed;
            const statusText=done?'Completed':isFutureDay?'Scheduled':'Not completed';
            return '<div class="row"><span class="progress-check'+(done?' is-done is-mint':'')+'" aria-hidden="true">'+(done?'✓':'')+'</span><div class="rowmain"><div class="rowtitle">'+safe((habit.icon||'◉')+'  '+habit.name)+'</div><div class="rowsub">'+safe(statusText)+'</div></div><span class="status '+(done?'done':'')+'">'+safe(statusText)+'</span></div>';
          }).join('')
        : '<div class="empty">No habits scheduled for this date.</div>';

      root.innerHTML=
        '<div class="progress-day-top">'+
          '<button type="button" class="btn" id="progressBackBtn">← Progress</button>'+
          '<div class="progress-nav-group">'+
            '<button type="button" class="btn progress-nav-btn" id="progressPrevDay" aria-label="Previous day">←</button>'+
            '<button type="button" class="btn progress-nav-btn" id="progressNextDay" aria-label="Next day">→</button>'+
          '</div>'+
        '</div>'+
        '<div class="heading"><div><div class="eyebrow">'+safe(dayEyebrow)+'</div><h1>'+safe(heading)+'</h1></div></div>'+
        '<div class="tags progress-summary-pills">'+
          '<span class="'+studyBadgeClass+'">'+safe(formatMinutes(snapshot.studyMins))+' studied</span>'+
          '<span class="status">'+snapshot.completedTasks+'/'+snapshot.tasks.length+' tasks</span>'+
          '<span class="status done">'+snapshot.completedHabits+'/'+snapshot.habits.length+' habits</span>'+
        '</div>'+
        '<div class="card u-mt-15"><div class="head"><div class="cardtitle">Study sessions</div><span class="status active">'+safe(formatMinutes(snapshot.studyMins))+' / '+safe(formatMinutes(targetMins))+'</span></div><div class="bar"><div id="progressDayBar"></div></div><div class="table u-mt-12">'+sessionsHtml+'</div></div>'+
        '<div class="card u-mt-15"><div class="head"><div class="cardtitle">Tasks</div><span class="status">'+snapshot.completedTasks+' / '+snapshot.tasks.length+'</span></div><div class="table">'+tasksHtml+'</div></div>'+
        '<div class="card u-mt-15"><div class="head"><div class="cardtitle">Habits</div><span class="status done">'+snapshot.completedHabits+' / '+snapshot.habits.length+'</span></div><div class="table">'+habitsHtml+'</div></div>';

      const dayBar=$('#progressDayBar');
      if(dayBar&&dayBar.style)dayBar.style.width=studyPct+'%';
      const backBtn=$('#progressBackBtn');if(backBtn)backBtn.onclick=()=>setSelectedDay(null);
      const prevBtn=$('#progressPrevDay');if(prevBtn)prevBtn.onclick=()=>stepSelectedDay(-1);
      const nextBtn=$('#progressNextDay');if(nextBtn)nextBtn.onclick=()=>stepSelectedDay(1);
    }

    function renderOverview(root,workspace,prefs,now,todayKey,targetMins){
      const summary=computeYearProgress(workspace,targetMins,prefs.progressStartDate,now,{dayKey,addDays});
      const cells=buildMonthGrid(workspace,targetMins,viewYear,viewMonth,todayKey,{dayKey});

      const weekdaysHtml=WEEKDAYS.map(day=>'<div class="progress-weekday">'+day+'</div>').join('');
      const cellsHtml=cells.map(cell=>{
        const classes=['progress-day'];
        if(cell.isOutside)classes.push('is-outside');
        else if(cell.studyLevel>0)classes.push('heat-'+cell.studyLevel);
        if(cell.isToday)classes.push('is-today');
        if(cell.isFuture)classes.push('is-future');
        const dots=
          (cell.studyMins>0?'<span class="progress-dot progress-dot-study"></span>':'')+
          (cell.hasTasks?'<span class="progress-dot progress-dot-task"></span>':'')+
          (cell.hasHabits?'<span class="progress-dot progress-dot-habit"></span>':'');
        return '<button type="button" class="'+classes.join(' ')+'"'+(cell.isOutside?' disabled':' data-progress-day="'+safe(cell.key)+'"')+' aria-label="Inspect '+safe(cell.key)+'"><span class="progress-day-num">'+cell.dayNumber+'</span><span class="progress-dots">'+dots+'</span></button>';
      }).join('');

      root.innerHTML=
        '<div class="heading"><div><div class="eyebrow">Personal · Progress</div><h1>Progress</h1><p>Small, steady hours compound into an entire year.</p></div><span class="pill">Day '+summary.elapsedDays+' of '+summary.totalDays+'</span></div>'+
        '<div class="card">'+
          '<div class="head"><div class="eyebrow">1-YEAR TREND · '+safe(dateLabel(summary.startDate))+' – '+safe(dateLabel(summary.endDate))+'</div><span class="status done">Target · '+safe(formatMinutes(summary.targetMins))+'/day</span></div>'+
          '<div class="progress-hero"><div class="progress-big-stat"><strong class="progress-big-num">'+summary.consistencyPct+'%</strong><span class="small muted">study consistency</span></div><span class="small muted">'+safe(formatMinutes(summary.avgDailyMins))+' / day</span></div>'+
          '<div class="bar"><div id="progressYearBar"></div></div>'+
          '<div class="progress-bar-caption"><span class="tiny muted">'+safe(formatMinutes(summary.totalStudyMins))+' logged</span><span class="tiny muted">'+safe(formatMinutes(summary.expectedStudyMins))+' target to date</span></div>'+
          '<div class="metrics progress-metrics">'+
            '<div class="metric"><small>Study days</small><strong>'+summary.activeStudyDays+'</strong><p>active days</p></div>'+
            '<div class="metric"><small>Tasks done</small><strong>'+summary.tasksDone+'</strong><p>in window</p></div>'+
            '<div class="metric"><small>Habits</small><strong>'+summary.habitCheckIns+'</strong><p>check-ins</p></div>'+
          '</div>'+
        '</div>'+
        '<div class="card u-mt-15">'+
          '<div class="head"><div class="cardtitle">'+safe(formatMonthHeading(viewYear,viewMonth))+'</div><div class="progress-nav-group"><button type="button" class="btn progress-nav-btn" id="progressPrevMonth" aria-label="Previous month">←</button><button type="button" class="btn progress-nav-btn" id="progressTodayMonth">Today</button><button type="button" class="btn progress-nav-btn" id="progressNextMonth" aria-label="Next month">→</button></div></div>'+
          '<div class="progress-weekdays">'+weekdaysHtml+'</div>'+
          '<div class="progress-cal-grid">'+cellsHtml+'</div>'+
          '<div class="progress-legend"><div class="progress-legend-items"><span class="progress-legend-item"><span class="progress-dot progress-dot-study"></span>Study</span><span class="progress-legend-item"><span class="progress-dot progress-dot-task"></span>Tasks</span><span class="progress-legend-item"><span class="progress-dot progress-dot-habit"></span>Habits</span></div><span class="tiny muted">Click any date to inspect</span></div>'+
        '</div>';

      const yearBar=$('#progressYearBar');
      if(yearBar&&yearBar.style)yearBar.style.width=summary.consistencyPct+'%';
      const prevBtn=$('#progressPrevMonth');if(prevBtn)prevBtn.onclick=()=>stepMonth(-1);
      const todayBtn=$('#progressTodayMonth');if(todayBtn)todayBtn.onclick=jumpToday;
      const nextBtn=$('#progressNextMonth');if(nextBtn)nextBtn.onclick=()=>stepMonth(1);
      queryAll('#progressPageRoot [data-progress-day]').forEach(btn=>{
        btn.onclick=()=>setSelectedDay(btn.dataset.progressDay);
      });
    }

    function calendarPage(){
      const root=$('#progressPageRoot');
      if(!root)return;
      const workspace=getState()||{};
      const prefs=getPrefs()||{};
      const now=new Date();
      const todayKey=dayKey(now);
      const targetMins=normalizedStudyTarget(studyTargetMins());
      if(selectedDayKey)renderDayView(root,workspace,prefs,todayKey,targetMins);
      else renderOverview(root,workspace,prefs,now,todayKey,targetMins);
    }

    return Object.freeze({
      calendarPage,
      progressPage:calendarPage,
      setSelectedDay,
      getSelectedDay:()=>selectedDayKey,
      stepMonth,
      jumpToday
    });
  }

  return Object.freeze({
    create,
    parseDayKey,
    resolveProgressWindowStart,
    computeYearProgress,
    buildMonthGrid,
    buildDaySnapshot
  });
});
