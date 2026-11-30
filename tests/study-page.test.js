'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const studyPageModule=require('../study-page');

test('creates study page controller with subject and page operations',()=>{
  const controller=studyPageModule.create({$:()=>({}),queryAll:()=>[],getState:()=>({subjects:[],syllabus:[],sessions:[],exams:[]}),getPrefs:()=>({}),safe:String,examDaysLeft:()=>'',formatMinutes:()=>'',studyWeekMins:()=>0,studyTodayMins:()=>0,studyTargetMins:()=>180,studyProgressText:()=>'',formatHoursMinutes:()=>'',save(){},render(){},toast(){},sessionDateLabel:()=>''});
  for(const method of ['subjectNames','subjectOptions','refreshSubjectControls','sessionRow','studyPage','wireSessions'])assert.equal(typeof controller[method],'function');
});
test('subject options include a selected value not yet in the saved subject list',()=>{
  const controller=studyPageModule.create({$:()=>({}),queryAll:()=>[],getState:()=>({subjects:['History'],syllabus:[],sessions:[],exams:[]}),getPrefs:()=>({}),safe:String,examDaysLeft:()=>'',formatMinutes:()=>'',studyWeekMins:()=>0,studyTodayMins:()=>0,studyTargetMins:()=>180,studyProgressText:()=>'',formatHoursMinutes:()=>'',save(){},render(){},toast(){},sessionDateLabel:()=>''});
  assert.equal(controller.subjectOptions('Polity'),'<option >History</option><option selected>Polity</option>');
});


test('selected exam shows its subjects first and opens only that subject topics',()=>{
  const elements={
    '#examSelect':{value:'CSE'},
    '#examDays':{},'#studyWeek':{},'#sessionCount':{},'#syllabus':{},'#studyRecent':{},
    '#addTopic':{},'#manageSubjects':{},'#editExam':{},'#deleteExam':{},
    '#targetDisplay':{},'#targetSummary':{},'#targetH':{value:''},'#targetM':{value:''},'#saveTarget':{}
  };
  const state={
    exams:[{name:'CSE',date:''}],
    subjects:['Polity','History','Ethics'],
    syllabus:[
      {id:1,exam:'CSE',subject:'Polity',topic:'Constitution',status:'Not started',revisions:0},
      {id:2,exam:'CSE',subject:'History',topic:'Ancient India',status:'Completed',revisions:1},
      {id:3,exam:'Other',subject:'Economy',topic:'GDP',status:'Not started',revisions:0},
      {id:4,exam:'CSE',subject:'Geography',topic:'',status:'Not started',revisions:0}
    ],
    sessions:[]
  };
  let openSubjectButton;
  const controller=studyPageModule.create({
    $:selector=>elements[selector]||(elements[selector]={}),
    queryAll:selector=>selector==='[data-open-subject]'?[openSubjectButton={dataset:{openSubject:'Polity'}}]:[],
    getState:()=>state,getPrefs:()=>({}),safe:value=>String(value),
    examDaysLeft:()=>'',formatMinutes:()=>'',studyWeekMins:()=>0,studyTodayMins:()=>0,
    studyTargetMins:()=>180,studyProgressText:()=>'',formatHoursMinutes:()=>'',save(){},render(){},toast(){},sessionDateLabel:()=>''
  });
  const oldDocument=global.document;
  global.document={activeElement:null};
  try{
    controller.studyPage();
    assert.match(elements['#syllabus'].innerHTML,/Polity/);
    assert.match(elements['#syllabus'].innerHTML,/History/);
    assert.match(elements['#syllabus'].innerHTML,/Geography/);
    
    assert.doesNotMatch(elements['#syllabus'].innerHTML,/Constitution|Ancient India|GDP|Ethics/);
    openSubjectButton.onclick();
    assert.match(elements['#syllabus'].innerHTML,/Constitution/);
    assert.doesNotMatch(elements['#syllabus'].innerHTML,/Ancient India|GDP/);
    assert.match(elements['#syllabus'].innerHTML,/data-back-subjects/);
  }finally{
    if(oldDocument===undefined)delete global.document;else global.document=oldDocument;
  }
});

test('restores unassigned legacy subjects to Semester 5 without copying CUET subjects',()=>{
  const elements={
    '#examSelect':{value:'Semester 5'},
    '#examDays':{},'#studyWeek':{},'#sessionCount':{},'#syllabus':{},'#studyRecent':{},
    '#addTopic':{},'#manageSubjects':{},'#editExam':{},'#deleteExam':{},
    '#targetDisplay':{},'#targetSummary':{},'#targetH':{value:''},'#targetM':{value:''},'#saveTarget':{}
  };
  const state={
    exams:[{name:'CUET PG',date:''},{name:'Semester 5',date:''}],
    subjects:['Political Science','Introductory development economics','Intermediate microeconomics ll','Literary Indian thoughts','Introduction to International relations','Understanding ambedkar'],
    syllabus:[{id:1,exam:'CUET PG',subject:'Political Science',topic:'Western Political Philosophy',status:'In progress',revisions:0}],
    sessions:[{id:2,exam:'Semester 5',subject:'Introductory development economics',topic:'HDI',minutes:83,date:'2026-11-30'}]
  };
  let saves=0;
  const controller=studyPageModule.create({
    $:selector=>elements[selector]||(elements[selector]={}),
    queryAll:()=>[],getState:()=>state,getPrefs:()=>({}),safe:value=>String(value),
    examDaysLeft:()=>'',formatMinutes:()=>'',studyWeekMins:()=>0,studyTodayMins:()=>0,
    studyTargetMins:()=>180,studyProgressText:()=>'',formatHoursMinutes:()=>'',save(){saves++},render(){},toast(){},sessionDateLabel:()=>''
  });
  const oldDocument=global.document;
  global.document={activeElement:null};
  try{
    controller.studyPage();
    for(const subject of state.subjects.slice(1))assert.match(elements['#syllabus'].innerHTML,new RegExp(subject.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
    assert.doesNotMatch(elements['#syllabus'].innerHTML,/Political Science/);
    assert.equal(state.syllabus.filter(item=>item.exam==='Semester 5'&&!item.topic).length,5);
    assert.ok(saves>0);
  }finally{
    if(oldDocument===undefined)delete global.document;else global.document=oldDocument;
  }
});

test('custom activity session history uses its label without adding a syllabus subject',()=>{
  const controller=studyPageModule.create({$:()=>({}),queryAll:()=>[],getState:()=>({subjects:[],syllabus:[],sessions:[],exams:[]}),getPrefs:()=>({}),safe:String,examDaysLeft:()=>'',formatMinutes:value=>value+'m',studyWeekMins:()=>0,studyTodayMins:()=>0,studyTargetMins:()=>180,studyProgressText:()=>'',formatHoursMinutes:()=>'',save(){},render(){},toast(){},sessionDateLabel:()=> 'Today'});
  const html=controller.sessionRow({id:1,subject:'',topic:'Reading Atomic Habits',date:'2026-11-20',minutes:60,type:'Reading',exam:''});
  assert.match(html,/Reading Atomic Habits/);
  assert.match(html,/Custom activity/);
  assert.doesNotMatch(html,/No subject/);
});
