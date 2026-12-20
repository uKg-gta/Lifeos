'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const calendarModule=require('../calendar-page');

test('computeYearProgress aggregates study consistency, tasks done, and habit check-ins inside the 1-year window',()=>{
  const workspace={
    sessions:[
      {id:1,subject:'Polity',topic:'Rights',date:'2026-01-01',minutes:180},
      {id:2,subject:'History',topic:'Modern',date:'2026-01-02',minutes:90},
      {id:3,subject:'Old',topic:'Skip',date:'2025-12-31',minutes:120}
    ],
    tasks:[
      {id:1,title:'Revise notes',due:'2026-01-02',status:'done'},
      {id:2,title:'Pending',due:'2026-01-03',status:'todo'},
      {id:3,title:'Before window',due:'2025-12-20',status:'done'}
    ],
    habits:[
      {id:1,name:'Read',frequency:'daily',history:['2026-01-01','2026-01-02','2025-12-31'],doneDate:'2026-01-02'}
    ]
  };
  const summary=calendarModule.computeYearProgress(workspace,180,'2026-01-01',new Date(2026,0,3,12,0,0));
  assert.equal(summary.elapsedDays,3);
  assert.equal(summary.totalDays,365);
  assert.equal(summary.totalStudyMins,270);
  assert.equal(summary.expectedStudyMins,540);
  assert.equal(summary.consistencyPct,50);
  assert.equal(summary.avgDailyMins,90);
  assert.equal(summary.activeStudyDays,2);
  assert.equal(summary.tasksDone,1);
  assert.equal(summary.habitCheckIns,2);
});

test('buildMonthGrid computes Monday-first grid with study heat levels and activity dots',()=>{
  const workspace={
    sessions:[
      {id:1,date:'2026-12-01',minutes:30},
      {id:2,date:'2026-12-02',minutes:90},
      {id:3,date:'2026-12-03',minutes:180}
    ],
    tasks:[{id:1,title:'Mock test',due:'2026-12-02',status:'todo'}],
    habits:[{id:1,name:'Walk',frequency:'daily',history:['2026-12-03']}]
  };
  const cells=calendarModule.buildMonthGrid(workspace,180,2026,11,'2026-12-20');
  assert.equal(cells.length%7,0);
  const d1=cells.find(c=>c.key==='2026-12-01');
  const d2=cells.find(c=>c.key==='2026-12-02');
  const d3=cells.find(c=>c.key==='2026-12-03');
  const today=cells.find(c=>c.key==='2026-12-20');
  assert.equal(d1.studyLevel,1);
  assert.equal(d2.studyLevel,2);
  assert.equal(d2.hasTasks,true);
  assert.equal(d3.studyLevel,3);
  assert.equal(d3.hasHabits,true);
  assert.equal(today.isToday,true);
});

test('buildDaySnapshot filters sessions, tasks, and weekday-scheduled habits for a date',()=>{
  const workspace={
    sessions:[{id:1,subject:'Economy',topic:'Budget',date:'2026-12-20',minutes:60}],
    tasks:[
      {id:1,title:'Read Hindu',due:'2026-12-20',status:'done'},
      {id:2,title:'Write essay',due:'2026-12-20',status:'todo'}
    ],
    habits:[
      {id:1,name:'Daily walk',frequency:'daily',history:['2026-12-20']},
      {id:2,name:'Monday only',frequency:'selected',days:[0],history:[]}
    ]
  };
  // 2026-12-20 is Sunday (weekday 6 in Monday=0)
  const snap=calendarModule.buildDaySnapshot(workspace,'2026-12-20','2026-12-20');
  assert.equal(snap.studyMins,60);
  assert.equal(snap.completedTasks,1);
  assert.equal(snap.tasks.length,2);
  assert.equal(snap.habits.length,1);
  assert.equal(snap.completedHabits,1);
});

test('renders Progress overview and switches into day inspector when a date is selected',()=>{
  const els={
    '#progressPageRoot':{innerHTML:''},
    '#progressYearBar':{style:{}},
    '#progressDayBar':{style:{}},
    '#progressPrevMonth':{},
    '#progressTodayMonth':{},
    '#progressNextMonth':{},
    '#progressBackBtn':{},
    '#progressPrevDay':{},
    '#progressNextDay':{}
  };
  const controller=calendarModule.create({
    $:sel=>els[sel]||null,
    queryAll:()=>[],
    getState:()=>({
      sessions:[{id:1,subject:'GS2',topic:'Polity',date:'2026-12-20',minutes:120}],
      tasks:[{id:1,title:'Answer writing',due:'2026-12-20',status:'done',category:'Study'}],
      habits:[{id:1,name:'Exercise',icon:'◉',frequency:'daily',history:['2026-12-20']}]
    }),
    getPrefs:()=>({dateFormat:'dmy',progressStartDate:'2026-01-01'}),
    dateLabel:()=>'01 Jan 2026',
    studyTargetMins:()=>180,
    formatMinutes:m=>m+'m',
    safe:String
  });
  controller.calendarPage();
  assert.match(els['#progressPageRoot'].innerHTML,/1-YEAR TREND/);
  assert.match(els['#progressPageRoot'].innerHTML,/study consistency/);
  assert.match(els['#progressPageRoot'].innerHTML,/Click any date to inspect/);

  controller.setSelectedDay('2026-12-20');
  assert.equal(controller.getSelectedDay(),'2026-12-20');
  assert.match(els['#progressPageRoot'].innerHTML,/GS2 · Polity/);
  assert.match(els['#progressPageRoot'].innerHTML,/Answer writing/);
  assert.match(els['#progressPageRoot'].innerHTML,/Exercise/);
  assert.equal(els['#progressDayBar'].style.width,'67%');

  els['#progressBackBtn'].onclick();
  assert.equal(controller.getSelectedDay(),null);
  assert.match(els['#progressPageRoot'].innerHTML,/1-YEAR TREND/);
});
